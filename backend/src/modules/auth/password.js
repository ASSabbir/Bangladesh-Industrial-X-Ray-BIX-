"use strict";

const bcrypt = require("bcryptjs");

const COST = 12; // ~250ms per hash: slow enough to hurt brute force, fast enough for admins
const MIN_LENGTH = 10;
const MAX_BYTES = 72; // bcrypt silently ignores anything after 72 bytes, so refuse longer input

/** Returns an error message, or null when the password is acceptable. */
function policyError(password) {
  if (typeof password !== "string") return "Password must be text";
  if (password.length < MIN_LENGTH) return `Password must be at least ${MIN_LENGTH} characters`;
  if (Buffer.byteLength(password, "utf8") > MAX_BYTES) return `Password must be at most ${MAX_BYTES} bytes`;
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) return "Password must contain at least one letter and one number";
  if (/^(.)\1+$/.test(password)) return "Password is too simple";
  return null;
}

const hash = (plain) => bcrypt.hash(plain, COST);
const compare = (plain, hashed) => bcrypt.compare(plain, hashed);
const needsRehash = (hashed) => {
  try {
    return bcrypt.getRounds(hashed) < COST;
  } catch {
    return true;
  }
};

// A real hash of a random string: compared against when the e-mail does not
// exist, so "unknown user" and "wrong password" take the same time.
let dummy;
const dummyHash = () => {
  if (!dummy) dummy = bcrypt.hashSync(require("crypto").randomBytes(16).toString("hex"), COST);
  return dummy;
};

module.exports = { policyError, hash, compare, needsRehash, dummyHash, COST, MIN_LENGTH, MAX_BYTES };
