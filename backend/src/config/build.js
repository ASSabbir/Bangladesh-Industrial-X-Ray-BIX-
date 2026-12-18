"use strict";

/**
 * Pure config builder: takes an env object, returns { config, errors, warnings }.
 * Kept separate from ./index.js so it can be unit-tested with fake env objects.
 */
const path = require("path");

const ROOT = path.resolve(__dirname, "..", "..");

const UNIT_MS = { s: 1000, m: 60 * 1000, h: 3600 * 1000, d: 86400 * 1000 };

function durationToMs(value) {
  const m = /^(\d+)\s*([smhd])$/i.exec(String(value).trim());
  return m ? Number(m[1]) * UNIT_MS[m[2].toLowerCase()] : null;
}

const WEAK_SECRET = /change[_-]?this|changeme|your[_-]?secret|secret[_-]?here|password|example/i;

function buildConfig(env = process.env) {
  const errors = [];
  const warnings = [];

  const str = (key, fallback) => {
    const v = env[key];
    return v === undefined || String(v).trim() === "" ? fallback : String(v).trim();
  };

  // Reads the leading digits only, so a value like "465  (SSL) or 587" still
  // yields 465 instead of NaN.
  const int = (key, fallback, { min = -Infinity, max = Infinity } = {}) => {
    const v = str(key);
    if (v === undefined) return fallback;
    const m = /^\s*(\d+)/.exec(v);
    if (!m) {
      warnings.push(`${key} is not a number; using default ${fallback}`);
      return fallback;
    }
    if (m[0].trim() !== v) warnings.push(`${key} has extra text after the number ("${v}"); using ${m[1]}`);
    const n = parseInt(m[1], 10);
    if (n < min || n > max) {
      warnings.push(`${key}=${n} is out of range (${min}..${max}); using default ${fallback}`);
      return fallback;
    }
    return n;
  };

  const bool = (key, fallback) => {
    const v = str(key);
    if (v === undefined) return fallback;
    return /^(1|true|yes|on)$/i.test(v);
  };

  const list = (key, fallback = []) => {
    const v = str(key);
    if (v === undefined) return fallback;
    return v.split(",").map((s) => s.trim()).filter(Boolean);
  };

  const nodeEnv = str("NODE_ENV", "development");
  const isProd = nodeEnv === "production";
  const isTest = nodeEnv === "test";
  const isServerless = Boolean(env.VERCEL || env.AWS_LAMBDA_FUNCTION_NAME);

  // ---- Database
  const mongoUri = str("MONGO_URI");
  if (!mongoUri) errors.push("MONGO_URI is required");
  else if (!/^mongodb(\+srv)?:\/\//.test(mongoUri)) errors.push("MONGO_URI must start with mongodb:// or mongodb+srv://");

  // ---- JWT
  const jwtSecret = str("JWT_SECRET");
  if (!jwtSecret) errors.push("JWT_SECRET is required (run: npm run gen-secret)");
  else if (jwtSecret.length < 32) errors.push("JWT_SECRET must be at least 32 characters (run: npm run gen-secret)");
  else if (WEAK_SECRET.test(jwtSecret)) errors.push("JWT_SECRET looks like a placeholder; generate a real one (npm run gen-secret)");

  const accessExpires = str("JWT_ACCESS_EXPIRES_IN", "2h");
  const refreshExpires = str("JWT_REFRESH_EXPIRES_IN", "7d");
  if (durationToMs(accessExpires) === null) errors.push("JWT_ACCESS_EXPIRES_IN must look like 15m, 2h or 7d");
  if (durationToMs(refreshExpires) === null) errors.push("JWT_REFRESH_EXPIRES_IN must look like 7d or 24h");
  if (env.JWT_EXPIRES_IN) warnings.push("JWT_EXPIRES_IN is ignored now; use JWT_ACCESS_EXPIRES_IN and JWT_REFRESH_EXPIRES_IN");

  // ---- CORS
  const origins = [];
  for (const raw of list("CLIENT_URL")) {
    try {
      const u = new URL(raw);
      if (!/^https?:$/.test(u.protocol)) throw new Error("bad protocol");
      origins.push(u.origin.toLowerCase());
    } catch {
      errors.push(`CLIENT_URL contains an invalid URL: "${raw}"`);
    }
  }
  if (isProd && origins.length === 0) errors.push("CLIENT_URL is required in production");
  const allowLocalhost = bool("CORS_ALLOW_LOCALHOST", !isProd);

  // ---- Cookies
  const sameSite = (str("COOKIE_SAMESITE", isProd ? "none" : "lax") || "lax").toLowerCase();
  if (!["lax", "strict", "none"].includes(sameSite)) errors.push("COOKIE_SAMESITE must be lax, strict or none");
  const cookieSecure = bool("COOKIE_SECURE", isProd);
  if (sameSite === "none" && !cookieSecure) {
    errors.push("COOKIE_SAMESITE=none requires COOKIE_SECURE=true (browsers reject it otherwise)");
  }

  // ---- Uploads
  const uploadDirEnv = str("UPLOAD_DIR");
  const uploadDir = path.resolve(ROOT, uploadDirEnv || "uploads");
  const publicBase = str("PUBLIC_UPLOAD_BASE_URL");
  if (publicBase && !/^https?:\/\/[^\s]+$/i.test(publicBase)) errors.push("PUBLIC_UPLOAD_BASE_URL must be an http(s) URL");

  // ---- SMTP
  const smtpPort = int("SMTP_PORT", 587, { min: 1, max: 65535 });
  const smtpUser = str("SMTP_USER");
  const recipients = list("CONTACT_RECIPIENTS", ["faiz@bixndt.com", "shuvo@bixndt.com"]);

  const config = {
    env: nodeEnv,
    isProd,
    isTest,
    isServerless,
    root: ROOT,
    port: int("PORT", 5000, { min: 1, max: 65535 }),
    logLevel: str("LOG_LEVEL", isTest ? "silent" : "info"),
    trustProxy: int("TRUST_PROXY", isProd ? 1 : 0, { min: 0, max: 10 }),

    db: {
      uri: mongoUri,
      maxPoolSize: int("DB_MAX_POOL", isServerless ? 3 : 10, { min: 1, max: 100 }),
    },

    jwt: {
      secret: jwtSecret,
      accessExpires,
      refreshExpires,
      refreshMaxAgeMs: durationToMs(refreshExpires) || 7 * UNIT_MS.d,
      issuer: "bix-api",
      audience: "bix-admin",
    },

    cookie: {
      name: "bix_rt",
      secure: cookieSecure,
      sameSite,
      domain: str("COOKIE_DOMAIN"),
    },

    cors: { origins, allowLocalhost },

    rateLimit: {
      windowMs: 15 * 60 * 1000,
      max: int("RATE_LIMIT_MAX", 600, { min: 10, max: 100000 }),
    },

    cache: {
      enabled: bool("CACHE_ENABLED", true),
      ttlSeconds: int("CACHE_TTL_SECONDS", 60, { min: 1, max: 3600 }),
    },

    compression: bool("COMPRESSION", true),

    upload: {
      dir: uploadDir,
      // On serverless hosts the filesystem is read-only/ephemeral, so uploads
      // stay disabled unless a persistent UPLOAD_DIR is set explicitly.
      enabled: !isServerless || Boolean(uploadDirEnv),
      publicBaseUrl: publicBase ? publicBase.replace(/\/+$/, "") : "",
      maxBytes: int("UPLOAD_MAX_MB", 5, { min: 1, max: 25 }) * 1024 * 1024,
    },

    mail: {
      host: str("SMTP_HOST"),
      port: smtpPort,
      secure: bool("SMTP_SECURE", smtpPort === 465),
      user: smtpUser,
      pass: str("SMTP_PASS"),
      from: str("MAIL_FROM", smtpUser),
      recipients,
      turnstileSecret: str("TURNSTILE_SECRET"),
    },

    admin: {
      email: str("ADMIN_EMAIL"),
      password: env.ADMIN_PASSWORD ? String(env.ADMIN_PASSWORD) : undefined,
    },
  };

  if (!config.mail.host || !config.mail.user || !config.mail.pass) {
    warnings.push("SMTP is not fully configured: contact messages will be saved but no email will be sent");
  }

  return { config, errors, warnings };
}

module.exports = { buildConfig, durationToMs };
