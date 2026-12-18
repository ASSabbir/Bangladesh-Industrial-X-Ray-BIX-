"use strict";

const express = require("express");
const Admin = require("../../models/Admin");
const config = require("../../config");
const logger = require("../../core/logger");
const audit = require("../../core/audit");
const asyncHandler = require("../../core/asyncHandler");
const { validate, v } = require("../../core/validator");
const { unauthorized, forbidden, tooMany, badRequest } = require("../../core/errors");
const { loginIpLimiter, loginAccountLimiter, authLimiter } = require("../../middleware/rateLimit");
const { requireAuth, invalidateAdmin } = require("../../middleware/auth");
const { isAllowedOrigin } = require("../../middleware/cors");
const password = require("./password");
const tokens = require("./tokens");
const totp = require("./totp");

const router = express.Router();

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;
const GENERIC_LOGIN_ERROR = "Invalid credentials";

const loginSchema = v.object({
  email: v.email(),
  password: v.string({ min: 1, max: 200, trim: false, escape: false }),
  otp: v.string({ min: 6, max: 6 }).optional(),
});
const changePasswordSchema = v.object({
  currentPassword: v.string({ min: 1, max: 200, trim: false, escape: false }),
  newPassword: v.string({ min: 1, max: 200, trim: false, escape: false }),
});

// ----- refresh-token cookie (httpOnly: JavaScript on the page can never read it) -----
const cookieOptions = () => ({
  httpOnly: true,
  secure: config.cookie.secure,
  sameSite: config.cookie.sameSite,
  path: "/api", // sent to /api/auth/* only, never to image or page requests
  ...(config.cookie.domain ? { domain: config.cookie.domain } : {}),
});
const setRefreshCookie = (res, admin) => res.cookie(config.cookie.name, tokens.signRefresh(admin), { ...cookieOptions(), maxAge: config.jwt.refreshMaxAgeMs });
const clearRefreshCookie = (res) => res.clearCookie(config.cookie.name, cookieOptions());

function readCookie(req, name) {
  const header = req.headers.cookie;
  if (!header || header.length > 4096) return null;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx > 0 && part.slice(0, idx).trim() === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

// CSRF defence for cookie-based endpoints: a browser always sends Origin on cross-site POSTs.
function requireTrustedOrigin(req, res, next) {
  const origin = req.headers.origin;
  if (origin && !isAllowedOrigin(origin)) {
    logger.security("csrf_origin_blocked", { origin: String(origin).slice(0, 200), ip: req.ip, path: req.path, requestId: req.id });
    return next(forbidden("This origin is not allowed"));
  }
  return next();
}

const publicAdmin = (a) => ({ id: String(a._id), name: a.name, email: a.email, role: a.role || "admin" });
const noStore = (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
};
router.use(noStore);

// =============================================================== POST /login
router.post(
  "/login",
  loginIpLimiter,
  loginAccountLimiter,
  asyncHandler(async (req, res) => {
    const { email, password: plain, otp } = validate(loginSchema, req.body);

    const admin = await Admin.findOne({ email }).select("+password name email role tokenVersion failedLoginAttempts lockUntil +totpSecret totpLastStep").maxTimeMS(8000);

    if (admin && admin.lockUntil && admin.lockUntil > new Date()) {
      logger.security("login_locked_account", { email, ip: req.ip, requestId: req.id });
      throw tooMany("This account is temporarily locked after too many failed attempts. Please try again later.");
    }

    // Always compare against SOME hash, so unknown e-mails cost the same time as wrong passwords.
    let ok = await password.compare(plain, admin ? admin.password : password.dummyHash());

    if (admin && ok && admin.totpSecret) {
      if (!otp) return res.json({ success: true, otpRequired: true });
      const step = totp.match(totp.open(admin.totpSecret), otp, admin.totpLastStep);
      // Conditional update: the same code cannot be used twice, even in parallel.
      ok = step !== null && (await Admin.updateOne({ _id: admin._id, totpLastStep: { $not: { $gte: step } } }, { $set: { totpLastStep: step } })).modifiedCount === 1;
    }

    if (!admin || !ok) {
      if (admin) {
        const attempts = (admin.failedLoginAttempts || 0) + 1;
        const update = { $inc: { failedLoginAttempts: 1 } };
        if (attempts >= MAX_FAILED_ATTEMPTS) {
          update.$set = { lockUntil: new Date(Date.now() + LOCK_MINUTES * 60 * 1000), failedLoginAttempts: 0 };
          delete update.$inc;
        }
        await Admin.updateOne({ _id: admin._id }, update);
        if (attempts >= MAX_FAILED_ATTEMPTS) logger.security("account_locked", { email, ip: req.ip, minutes: LOCK_MINUTES, requestId: req.id });
      }
      logger.security("login_failed", { email, known: Boolean(admin), ip: req.ip, requestId: req.id });
      audit.record(req, { action: "auth.login_failed", resource: "auth", meta: { email, known: Boolean(admin) }, actor: null });
      throw unauthorized(GENERIC_LOGIN_ERROR);
    }

    const set = { lastLoginAt: new Date(), lastLoginIp: req.ip, failedLoginAttempts: 0 };
    // Transparently upgrade old, weaker hashes (cost 10 -> 12) the moment the user proves the password.
    if (password.needsRehash(admin.password)) set.password = await password.hash(plain);
    await Admin.updateOne({ _id: admin._id }, { $set: set, $unset: { lockUntil: 1 } });

    setRefreshCookie(res, admin);
    audit.record(req, { action: "auth.login", resource: "auth", actor: publicAdmin(admin) });
    res.json({ success: true, token: tokens.signAccess(admin), admin: publicAdmin(admin) });
  })
);

// ============================================================== POST /refresh
// Silent session renewal: the httpOnly cookie is exchanged for a fresh short-lived access token.
router.post(
  "/refresh",
  authLimiter,
  requireTrustedOrigin,
  asyncHandler(async (req, res) => {
    const cookie = readCookie(req, config.cookie.name);
    if (!cookie) throw unauthorized("No active session");

    let payload;
    try {
      payload = tokens.verify(cookie, "refresh");
    } catch {
      clearRefreshCookie(res);
      throw unauthorized("Session expired, please sign in again");
    }
    const admin = await Admin.findById(payload.sub).select("name email role tokenVersion lockUntil").maxTimeMS(5000);
    if (!admin || (admin.tokenVersion || 0) !== payload.ver) {
      clearRefreshCookie(res);
      logger.security("refresh_rejected", { ip: req.ip, requestId: req.id });
      throw unauthorized("Session expired, please sign in again");
    }
    setRefreshCookie(res, admin); // rotate: sliding session
    res.json({ success: true, token: tokens.signAccess(admin), admin: publicAdmin(admin) });
  })
);

// =================================================================== GET /me
router.get("/me", requireAuth, (req, res) => {
  res.json({ success: true, admin: req.admin });
});

// ============================================================== POST /logout
// Ends the session everywhere: bumping tokenVersion invalidates every token ever issued to this admin.
router.post(
  "/logout",
  authLimiter,
  requireTrustedOrigin,
  asyncHandler(async (req, res) => {
    let adminId = null;
    const cookie = readCookie(req, config.cookie.name);
    if (cookie) {
      try {
        adminId = tokens.verify(cookie, "refresh").sub;
      } catch {
        /* expired cookie: nothing to revoke */
      }
    }
    if (!adminId && req.headers.authorization) {
      try {
        adminId = tokens.verify(String(req.headers.authorization).replace(/^Bearer\s+/i, ""), "access").sub;
      } catch {
        /* ignore */
      }
    }
    if (adminId) {
      await Admin.updateOne({ _id: adminId }, { $inc: { tokenVersion: 1 } });
      invalidateAdmin(adminId);
      audit.record(req, { action: "auth.logout", resource: "auth", resourceId: adminId, actor: { id: adminId } });
    }
    clearRefreshCookie(res);
    res.json({ success: true, message: "Logged out" });
  })
);

// ================================================== POST /change-password
router.post(
  "/change-password",
  authLimiter,
  requireAuth,
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = validate(changePasswordSchema, req.body);
    const admin = await Admin.findById(req.admin.id).select("+password name email role tokenVersion");
    if (!admin) throw unauthorized();

    if (!(await password.compare(currentPassword, admin.password))) {
      logger.security("change_password_wrong_current", { email: admin.email, ip: req.ip, requestId: req.id });
      throw unauthorized("Current password is incorrect");
    }
    const problem = password.policyError(newPassword);
    if (problem) throw badRequest(problem, [{ field: "newPassword", message: problem }]);
    if (currentPassword === newPassword) throw badRequest("New password must be different", [{ field: "newPassword", message: "must be different from the current password" }]);

    admin.password = newPassword; // hashed by the model's pre-save hook
    admin.tokenVersion = (admin.tokenVersion || 0) + 1; // signs out every other device
    await admin.save();
    invalidateAdmin(admin.id);

    setRefreshCookie(res, admin);
    audit.record(req, { action: "auth.change_password", resource: "auth", resourceId: admin.id });
    res.json({ success: true, message: "Password changed", token: tokens.signAccess(admin), admin: publicAdmin(admin) });
  })
);

// ====================================================== two-factor (authenticator app)
const passwordSchema = v.object({
  currentPassword: v.string({ min: 1, max: 200, trim: false, escape: false }),
  otp: v.string({ min: 6, max: 6 }).optional(),
});
async function loadVerified(req) {
  const data = validate(passwordSchema, req.body);
  const admin = await Admin.findById(req.admin.id).select("+password +totpSecret +totpPending totpLastStep");
  if (!admin) throw unauthorized();
  if (!(await password.compare(data.currentPassword, admin.password))) throw badRequest("Current password is incorrect");
  return { admin, otp: data.otp };
}
router.get("/2fa", requireAuth, asyncHandler(async (req, res) => {
  const admin = await Admin.findById(req.admin.id).select("+totpSecret");
  res.json({ success: true, enabled: Boolean(admin && admin.totpSecret) });
}));
router.post("/2fa/setup", authLimiter, requireAuth, asyncHandler(async (req, res) => {
  const { admin } = await loadVerified(req);
  if (admin.totpSecret) throw badRequest("Turn off the current authenticator first");
  const secret = totp.newSecret();
  await Admin.updateOne({ _id: admin._id }, { $set: { totpPending: totp.seal(secret) } });
  const uri = `otpauth://totp/BIX%20Admin:${encodeURIComponent(admin.email)}?secret=${secret}&issuer=BIX%20Admin`;
  res.json({ success: true, secret, uri });
}));
router.post("/2fa/enable", authLimiter, requireAuth, asyncHandler(async (req, res) => {
  const { admin, otp } = await loadVerified(req);
  const step = admin.totpPending ? totp.match(totp.open(admin.totpPending), otp) : null;
  if (step === null) throw badRequest("That code is not correct. Check your phone's time and try the newest code.");
  await Admin.updateOne({ _id: admin._id }, { $set: { totpSecret: admin.totpPending, totpLastStep: step }, $unset: { totpPending: 1 } });
  audit.record(req, { action: "auth.2fa_enabled", resource: "auth", resourceId: admin.id });
  res.json({ success: true });
}));
router.post("/2fa/disable", authLimiter, requireAuth, asyncHandler(async (req, res) => {
  const { admin, otp } = await loadVerified(req);
  if (!admin.totpSecret || totp.match(totp.open(admin.totpSecret), otp, admin.totpLastStep) === null) throw badRequest("That code is not correct");
  await Admin.updateOne({ _id: admin._id }, { $unset: { totpSecret: 1 }, $set: { totpLastStep: 0 } });
  audit.record(req, { action: "auth.2fa_disabled", resource: "auth", resourceId: admin.id });
  res.json({ success: true });
}));

module.exports = router;
module.exports.readCookie = readCookie;
