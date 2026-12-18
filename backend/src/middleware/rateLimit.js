"use strict";

/**
 * Rate limiters. Counters live in this process's memory, which is exactly
 * right for a single VPS process (or PM2 fork mode). If you scale to several
 * servers/instances, swap the store for Redis (see README "Scaling").
 */
const { rateLimit } = require("express-rate-limit");
const config = require("../config");
const logger = require("../core/logger");
const { tooMany } = require("../core/errors");

function make({ name, windowMs, limit, keyGenerator, skipSuccessfulRequests = false, message }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    skipSuccessfulRequests,
    keyGenerator: keyGenerator || ((req) => req.ip),
    // Avoid noisy validation warnings when running without a proxy in development.
    validate: { trustProxy: false, xForwardedForHeader: false },
    handler: (req, res, next) => {
      logger.security("rate_limited", { limiter: name, ip: req.ip, path: req.path, method: req.method, requestId: req.id });
      next(tooMany(message));
    },
  });
}

const minutes = (n) => n * 60 * 1000;
const emailKey = (req) => {
  const e = req.body && typeof req.body.email === "string" ? req.body.email.trim().toLowerCase().slice(0, 254) : "";
  return `${req.ip}|${e}`;
};

/** Whole API: generous, protects against floods. */
const globalLimiter = make({ name: "global", windowMs: config.rateLimit.windowMs, limit: config.rateLimit.max });

/** Login: per IP (20 / 15 min) ... */
const loginIpLimiter = make({ name: "login-ip", windowMs: minutes(15), limit: 20, message: "Too many login attempts. Please wait 15 minutes." });
/** ... and per IP + e-mail (5 FAILED tries / 15 min), so one account cannot be brute-forced. */
const loginAccountLimiter = make({
  name: "login-account",
  windowMs: minutes(15),
  limit: 5,
  keyGenerator: emailKey,
  skipSuccessfulRequests: true,
  message: "Too many failed attempts. Please wait 15 minutes.",
});

/** Token refresh / password change / logout. */
const authLimiter = make({ name: "auth", windowMs: minutes(15), limit: 60 });

/** Public contact form: 5 per hour per IP. */
const contactLimiter = make({ name: "contact", windowMs: minutes(60), limit: 5, message: "You have sent several messages recently. Please try again later." });

/** Admin writes (create / update / delete). */
const writeLimiter = make({ name: "write", windowMs: minutes(15), limit: 200 });

/** Image uploads. */
const uploadLimiter = make({ name: "upload", windowMs: minutes(60), limit: 100 });

module.exports = { globalLimiter, loginIpLimiter, loginAccountLimiter, authLimiter, contactLimiter, writeLimiter, uploadLimiter };
