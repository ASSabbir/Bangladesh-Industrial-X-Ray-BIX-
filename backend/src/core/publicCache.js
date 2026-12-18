"use strict";

/**
 * Shared cache for public (published-only) GET responses. Any admin write
 * clears all of it, so visitors never see stale content for longer than the
 * browser/CDN max-age. Values are pre-serialised JSON strings.
 */
const config = require("../config");
const TTLCache = require("./cache");

const publicCache = new TTLCache({ ttlMs: config.cache.ttlSeconds * 1000, maxEntries: 400 });

const enabled = () => config.cache.enabled;

module.exports = {
  get: (key) => (enabled() ? publicCache.get(key) : undefined),
  set: (key, value) => {
    if (enabled()) publicCache.set(key, value);
  },
  clear: () => publicCache.clear(),
  size: () => publicCache.size,
  // Browser: 20s. Shared caches / CDN (Vercel, Cloudflare): 60s, then serve stale while refreshing.
  header: "public, max-age=20, s-maxage=60, stale-while-revalidate=120",
};
