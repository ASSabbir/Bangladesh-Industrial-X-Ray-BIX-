"use strict";

const config = require("../../config");
const logger = require("../../core/logger");

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/**
 * Cloudflare Turnstile verification. Only active when TURNSTILE_SECRET is set.
 * Fails CLOSED: if the check cannot be completed, the submission is rejected.
 * Returns true / false.
 */
async function verifyCaptcha(token, ip) {
  if (!config.mail.turnstileSecret) return true;
  if (!token) return false;
  try {
    const res = await fetch(VERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret: config.mail.turnstileSecret, response: token, ...(ip ? { remoteip: ip } : {}) }),
      signal: AbortSignal.timeout(5000),
    });
    const data = await res.json();
    return data && data.success === true;
  } catch (err) {
    logger.error("Captcha verification failed to run", { err });
    return false;
  }
}

module.exports = { verifyCaptcha };
