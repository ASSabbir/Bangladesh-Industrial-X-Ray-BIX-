"use strict";

const Admin = require("../models/Admin");
const tokens = require("../modules/auth/tokens");
const TTLCache = require("../core/cache");
const asyncHandler = require("../core/asyncHandler");
const logger = require("../core/logger");
const { unauthorized, forbidden } = require("../core/errors");

// Looking the admin up on every request is slow; remember the result for 15s.
// Logout / password change clears the entry, so revocation is near-instant.
const adminCache = new TTLCache({ ttlMs: 15000, maxEntries: 50 });
const invalidateAdmin = (id) => adminCache.deleteByPrefix(`${id}:`);

const ROLE_RANK = { editor: 1, admin: 2, superadmin: 3 };
const BEARER = /^Bearer\s+([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i;

/** Returns { id, name, email, role } for a valid access token, otherwise null. Never throws on bad tokens. */
async function authenticate(req) {
  const header = req.headers.authorization;
  if (!header || header.length > 2000) return null;
  const match = BEARER.exec(header);
  if (!match) return null;

  let payload;
  try {
    payload = tokens.verify(match[1], "access");
  } catch (err) {
    logger.debug("Rejected access token", { reason: err.name });
    return null;
  }

  const cacheKey = `${payload.sub}:${payload.ver}`;
  const cached = adminCache.get(cacheKey);
  if (cached) return cached;

  const doc = await Admin.findById(payload.sub).select("name email role tokenVersion").lean().maxTimeMS(5000);
  if (!doc || (doc.tokenVersion || 0) !== payload.ver) return null; // deleted, or logged out everywhere

  const admin = { id: String(doc._id), name: doc.name, email: doc.email, role: doc.role || "admin" };
  adminCache.set(cacheKey, admin);
  return admin;
}

/** Attaches req.admin when a valid token is present; never blocks (used by public routes). */
const optionalAuth = asyncHandler(async (req, res, next) => {
  const admin = await authenticate(req);
  if (admin) req.admin = admin;
  next();
});

/** Blocks the request unless a valid admin token is present. */
const requireAuth = asyncHandler(async (req, res, next) => {
  const admin = await authenticate(req);
  if (!admin) {
    logger.security("auth_required_denied", { ip: req.ip, path: req.path, requestId: req.id });
    throw unauthorized("Not authorized, please sign in again");
  }
  req.admin = admin;
  res.set("Cache-Control", "no-store");
  next();
});

/** requireRole("admin") lets admin and superadmin through; "editor" lets everyone through. */
const requireRole = (minRole) => (req, res, next) => {
  const have = ROLE_RANK[req.admin && req.admin.role] || 0;
  if (have < ROLE_RANK[minRole]) {
    logger.security("forbidden_role", { ip: req.ip, admin: req.admin && req.admin.email, needs: minRole, path: req.path, requestId: req.id });
    return next(forbidden());
  }
  return next();
};

module.exports = { authenticate, optionalAuth, requireAuth, requireRole, invalidateAdmin, ROLE_RANK };
