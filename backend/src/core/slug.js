"use strict";

const crypto = require("crypto");

/** Unicode-aware slug: keeps letters/digits of ANY language (Bangla, Arabic...), not just a-z. */
function slugify(input) {
  return String(input || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
}

/** Finds a slug that is not used yet: "x-ray", "x-ray-2", "x-ray-3"... */
async function uniqueSlug(Model, base, fallbackPrefix = "item") {
  let root = slugify(base);
  if (!root) root = `${fallbackPrefix}-${crypto.randomBytes(3).toString("hex")}`;
  let candidate = root;
  for (let i = 2; i < 50; i++) {
    // eslint-disable-next-line no-await-in-loop
    const taken = await Model.exists({ slug: candidate });
    if (!taken) return candidate;
    candidate = `${root}-${i}`;
  }
  return `${root}-${crypto.randomBytes(3).toString("hex")}`;
}

module.exports = { slugify, uniqueSlug };
