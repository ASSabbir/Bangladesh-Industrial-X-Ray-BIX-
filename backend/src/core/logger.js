"use strict";

/**
 * Tiny structured logger (no dependencies).
 *  - JSON lines in production (easy to grep / ship to a log service)
 *  - readable one-liners in development
 *  - automatic redaction of secrets and passwords
 *  - logger.security(event, ctx): dedicated channel for attack / abuse events
 */
const LEVELS = { debug: 10, info: 20, warn: 30, error: 40, silent: 99 };
const SENSITIVE_KEY = /pass(word)?|secret|token|authorization|cookie|smtp|mongo_?uri|jwt|api[-_]?key|captcha/i;
const MONGO_CREDS = /(mongodb(?:\+srv)?:\/\/)([^:@/\s]+):([^@/\s]+)@/gi;

const isProd = process.env.NODE_ENV === "production";
let threshold = LEVELS[(process.env.LOG_LEVEL || (process.env.NODE_ENV === "test" ? "silent" : "info")).toLowerCase()] ?? LEVELS.info;

function setLevel(name) {
  if (LEVELS[name] !== undefined) threshold = LEVELS[name];
}

function redactString(s) {
  return s.replace(MONGO_CREDS, "$1$2:[REDACTED]@");
}

function sanitize(value, depth = 0) {
  if (value === null || value === undefined) return value;
  if (typeof value === "string") return redactString(value.length > 2000 ? value.slice(0, 2000) + "…" : value);
  if (typeof value !== "object") return value;
  if (value instanceof Error) {
    return { name: value.name, message: redactString(value.message || ""), code: value.code, stack: isProd ? undefined : value.stack };
  }
  if (depth >= 4) return "[Object]";
  if (Array.isArray(value)) return value.slice(0, 20).map((v) => sanitize(v, depth + 1));
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    out[k] = SENSITIVE_KEY.test(k) ? "[REDACTED]" : sanitize(v, depth + 1);
  }
  return out;
}

function write(level, msg, ctx) {
  if (LEVELS[level] < threshold) return;
  const record = { time: new Date().toISOString(), level, msg: redactString(String(msg)), ...sanitize(ctx || {}) };
  const stream = level === "error" || level === "warn" ? process.stderr : process.stdout;
  if (isProd) {
    stream.write(JSON.stringify(record) + "\n");
  } else {
    const { time, level: lv, msg: m, ...rest } = record;
    const extra = Object.keys(rest).length ? " " + JSON.stringify(rest) : "";
    stream.write(`${time.slice(11, 19)} ${lv.toUpperCase().padEnd(5)} ${m}${extra}\n`);
  }
}

const logger = {
  setLevel,
  debug: (m, c) => write("debug", m, c),
  info: (m, c) => write("info", m, c),
  warn: (m, c) => write("warn", m, c),
  error: (m, c) => write("error", m, c),
  /** Security-relevant event: failed logins, blocked injections, rate limits, bad origins... */
  security: (event, ctx) => write("warn", `SECURITY ${event}`, { security: true, event, ...ctx }),
  sanitize,
};

module.exports = logger;
