"use strict";
const crypto = require("crypto");
const config = require("../../config");
const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const newSecret = () => Array.from(crypto.randomBytes(32), (b) => A[b % 32]).join("");
function decode(s) {
  const bits = [...s].map((c) => A.indexOf(c).toString(2).padStart(5, "0")).join("");
  return Buffer.from(bits.match(/.{8}/g).map((x) => parseInt(x, 2)));
}
function codeAt(secret, step) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const h = crypto.createHmac("sha1", decode(secret)).update(msg).digest();
  return String((h.readUInt32BE(h[19] & 15) & 0x7fffffff) % 1e6).padStart(6, "0");
}
/** Returns the matched time step (newer than lastStep, so codes work once), else null. */
function match(secret, code, lastStep = 0) {
  const now = Math.floor(Date.now() / 30000);
  return [now - 1, now, now + 1].find((s) => s > lastStep && codeAt(secret, s) === code) ?? null;
}
const key = () => crypto.createHash("sha256").update("totp:" + config.jwt.secret).digest();
function seal(text) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([c.update(text), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), data]).toString("base64");
}
function open(sealed) {
  const b = Buffer.from(sealed, "base64");
  const d = crypto.createDecipheriv("aes-256-gcm", key(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString();
}
module.exports = { newSecret, codeAt, match, seal, open };
