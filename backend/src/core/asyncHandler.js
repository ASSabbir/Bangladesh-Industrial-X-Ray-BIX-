"use strict";

/** Wraps an async route so rejected promises reach the error handler (no try/catch boilerplate). */
module.exports = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
