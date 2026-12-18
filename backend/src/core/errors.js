"use strict";

/** Operational error that is safe to show to API clients. */
class AppError extends Error {
  constructor(status, message, { code, errors, headers } = {}) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.errors = errors; // [{ field, message }]
    this.headers = headers;
    this.expose = true;
  }
}

const badRequest = (message = "Bad request", errors) => new AppError(400, message, { code: "BAD_REQUEST", errors });
// The message names the first few problems, because the website shows `message` to the user as-is.
const validationError = (errors = []) => {
  const detail = errors.slice(0, 3).map((e) => `${e.field} ${e.message}`).join("; ");
  return new AppError(400, detail ? `Please fix the following: ${detail}` : "Validation failed", { code: "VALIDATION_FAILED", errors });
};
const unauthorized = (message = "Authentication required") => new AppError(401, message, { code: "UNAUTHORIZED" });
const forbidden = (message = "You do not have permission to do this") => new AppError(403, message, { code: "FORBIDDEN" });
const notFound = (message = "Not found") => new AppError(404, message, { code: "NOT_FOUND" });
const conflict = (message = "Conflict") => new AppError(409, message, { code: "CONFLICT" });
const tooMany = (message = "Too many requests, please try again later") => new AppError(429, message, { code: "RATE_LIMITED" });
const unavailable = (message = "Service temporarily unavailable") => new AppError(503, message, { code: "UNAVAILABLE" });

module.exports = { AppError, badRequest, validationError, unauthorized, forbidden, notFound, conflict, tooMany, unavailable };
