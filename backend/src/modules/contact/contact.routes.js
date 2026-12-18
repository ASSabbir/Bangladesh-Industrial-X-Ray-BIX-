"use strict";

const express = require("express");
const config = require("../../config");
const logger = require("../../core/logger");
const audit = require("../../core/audit");
const asyncHandler = require("../../core/asyncHandler");
const { validate, v, OBJECT_ID } = require("../../core/validator");
const { badRequest, notFound } = require("../../core/errors");
const Contact = require("../../models/Contact");
const { contactLimiter } = require("../../middleware/rateLimit");
const { requireAuth, requireRole } = require("../../middleware/auth");
const { sendContactEmail, isConfigured } = require("./mailer");
const { verifyCaptcha } = require("./captcha");

const router = express.Router();

const line = (max) => v.string({ min: 1, max, single: true });
const submitSchema = v.object({
  firstName: line(80),
  lastName: line(80),
  email: v.email(),
  phone: v.phone(),
  companyName: line(150),
  jobTitle: line(150),
  district: line(80),
  industry: line(120),
  topic: line(150),
  message: v.string({ min: 5, max: 5000 }),
  // Honeypot: hidden field that real visitors never fill in, bots usually do.
  website: v.string({ max: 200 }).optional(),
  captchaToken: v.string({ max: 2048, escape: false }).optional(),
});

const THANKS = "Thank you, your message has been received. We will get back to you soon.";
const RETRY_DELAYS_MS = [0, 3000, 15000];

/** Sends the e-mail and records the outcome on the stored message. Never throws. */
async function deliver(contactId) {
  if (!isConfigured()) {
    await Contact.updateOne({ _id: contactId }, { $set: { emailStatus: "skipped", emailError: "SMTP not configured" } });
    return;
  }
  // Serverless functions are frozen right after the response, so retries with waiting only make sense on a VPS.
  const delays = config.isServerless ? [0] : RETRY_DELAYS_MS;
  let lastError = "";
  for (let i = 0; i < delays.length; i++) {
    if (delays[i]) await new Promise((r) => setTimeout(r, delays[i]));
    try {
      const doc = await Contact.findById(contactId).lean();
      if (!doc) return;
      await sendContactEmail(doc);
      await Contact.updateOne({ _id: contactId }, { $set: { emailStatus: "sent", emailError: "" }, $inc: { emailAttempts: 1 } });
      return;
    } catch (err) {
      lastError = String(err && err.message ? err.message : err).slice(0, 300);
      logger.warn("Contact e-mail attempt failed", { attempt: i + 1, contactId: String(contactId), error: lastError });
      await Contact.updateOne({ _id: contactId }, { $inc: { emailAttempts: 1 } }).catch(() => {});
    }
  }
  await Contact.updateOne({ _id: contactId }, { $set: { emailStatus: "failed", emailError: lastError } }).catch(() => {});
  logger.error("Contact e-mail could not be sent (message is saved in the database)", { contactId: String(contactId) });
}

// ===================================================== POST /api/contact (public)
router.post(
  "/",
  contactLimiter,
  asyncHandler(async (req, res) => {
    const body = validate(submitSchema, req.body);

    if (body.website) {
      // A bot filled the hidden field: pretend success, store nothing.
      logger.security("contact_honeypot_triggered", { ip: req.ip, requestId: req.id });
      return res.status(201).json({ success: true, message: THANKS });
    }
    if (!(await verifyCaptcha(body.captchaToken, req.ip))) {
      logger.security("contact_captcha_failed", { ip: req.ip, requestId: req.id });
      throw badRequest("Captcha verification failed. Please try again.");
    }

    const { website, captchaToken, ...fields } = body; // eslint-disable-line no-unused-vars
    const doc = await Contact.create({ ...fields, ip: req.ip, userAgent: String(req.get("user-agent") || "").slice(0, 200) });
    // Log WHO wrote, never the message itself (personal data stays out of log files).
    logger.info("Contact message stored", { contactId: String(doc._id), topic: fields.topic, ip: req.ip, requestId: req.id });

    if (config.isServerless) {
      await deliver(doc._id); // must finish before the function is frozen
    } else {
      setImmediate(() => deliver(doc._id).catch((err) => logger.error("deliver crashed", { err })));
    }
    return res.status(201).json({ success: true, message: THANKS });
  })
);

// ============================================== admin: read the stored messages
router.get(
  "/",
  requireAuth,
  requireRole("admin"),
  asyncHandler(async (req, res) => {
    const q = validate(v.object({ limit: v.int({ min: 1, max: 200 }).optional(), page: v.int({ min: 1, max: 100000 }).optional(), handled: v.oneOf(["true", "false"]).optional() }), req.query);
    const limit = q.limit ?? 50;
    const page = q.page ?? 1;
    const filter = q.handled ? { handled: q.handled === "true" } : {};
    const [data, total] = await Promise.all([
      Contact.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).select("-__v").lean().maxTimeMS(8000),
      Contact.countDocuments(filter).maxTimeMS(8000),
    ]);
    res.set("Cache-Control", "no-store");
    res.json({ success: true, count: data.length, total, page, pages: Math.max(1, Math.ceil(total / limit)), data });
  })
);

router.patch(
  "/:id",
  requireAuth,
  requireRole("admin"),
  asyncHandler(async (req, res) => {
    if (!OBJECT_ID.test(req.params.id)) throw badRequest("Invalid id");
    const { handled } = validate(v.object({ handled: v.bool() }), req.body);
    const doc = await Contact.findByIdAndUpdate(req.params.id, { $set: { handled } }, { new: true }).select("-__v").lean();
    if (!doc) throw notFound("Message not found");
    audit.record(req, { action: "contact.update", resource: "contact", resourceId: doc._id, meta: { handled } });
    res.json({ success: true, data: doc });
  })
);

module.exports = router;
