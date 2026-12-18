"use strict";

/**
 * Defence in depth against NoSQL operator injection and prototype pollution.
 * Removes any key that starts with "$", contains "." or "[$", or is
 * __proto__/constructor/prototype, from req.body, req.query and req.params.
 * Every removal is logged as a security event.
 */
const logger = require("../core/logger");

const BAD_KEY = /^\$|\.|\[\$|^(__proto__|constructor|prototype)$/;
const MAX_DEPTH = 8;

function clean(value, removed, depth = 0) {
  if (value === null || typeof value !== "object") return value;
  if (depth > MAX_DEPTH) return undefined;
  if (Array.isArray(value)) return value.map((v) => clean(v, removed, depth + 1));
  const out = {};
  for (const key of Object.keys(value)) {
    if (BAD_KEY.test(key)) {
      removed.push(key.slice(0, 60));
      continue;
    }
    out[key] = clean(value[key], removed, depth + 1);
  }
  return out;
}

module.exports = function sanitize(req, res, next) {
  const removed = [];
  for (const part of ["body", "query", "params"]) {
    if (req[part] && typeof req[part] === "object") {
      try {
        req[part] = clean(req[part], removed);
      } catch {
        /* req.query may be read-only on some Express versions; validators still allowlist everything */
      }
    }
  }
  if (removed.length) {
    logger.security("injection_attempt_blocked", { ip: req.ip, path: req.path, method: req.method, keys: removed.slice(0, 10), requestId: req.id });
  }
  next();
};

module.exports.clean = clean;
