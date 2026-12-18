"use strict";

const cors = require("cors");
const config = require("../config");
const logger = require("../core/logger");
const { forbidden } = require("../core/errors");

const LOCALHOST = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]):\d{2,5}$/i;

function isAllowedOrigin(origin) {
  if (!origin) return true; // curl, server-to-server, same-origin GETs: CORS is a browser-only rule
  const o = origin.toLowerCase();
  if (config.cors.origins.includes(o)) return true;
  return config.cors.allowLocalhost && LOCALHOST.test(o);
}

const corsMiddleware = cors({
  origin: (origin, cb) => cb(null, isAllowedOrigin(origin)),
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With", "X-Request-Id"],
  exposedHeaders: ["X-Request-Id", "RateLimit", "RateLimit-Policy", "Retry-After"],
  maxAge: 600,
});

/** Rejects browsers calling from an unknown website with a clear 403 (and logs it), then applies CORS headers. */
function corsGate(req, res, next) {
  const origin = req.headers.origin;
  if (origin && !isAllowedOrigin(origin)) {
    logger.security("cors_blocked", { origin: String(origin).slice(0, 200), ip: req.ip, path: req.path, requestId: req.id });
    return next(forbidden("This origin is not allowed"));
  }
  return corsMiddleware(req, res, next);
}

module.exports = { corsGate, isAllowedOrigin };
