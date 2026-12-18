"use strict";

const config = require("../config");
const logger = require("../core/logger");
const { AppError, validationError } = require("../core/errors");

const notFound = (req, res, next) => next(new AppError(404, "Route not found", { code: "NOT_FOUND" }));

/** Turns ANY thrown error into a safe, consistent JSON response. */
function normalize(err) {
  if (err instanceof AppError) return err;

  // Mongoose: schema validation failed
  if (err && err.name === "ValidationError" && err.errors) {
    const errors = Object.values(err.errors).map((e) => ({ field: e.path, message: String(e.message).replace(/^Path `.*?` /, "") }));
    return validationError(errors);
  }
  // Mongoose: malformed ObjectId etc.
  if (err && err.name === "CastError") return new AppError(400, `Invalid value for ${err.path || "field"}`, { code: "BAD_REQUEST" });
  // Mongo: unique index violated
  if (err && (err.code === 11000 || err.code === 11001)) {
    const fields = Object.keys(err.keyPattern || err.keyValue || {});
    return new AppError(409, `A record with the same ${fields.join(", ") || "value"} already exists`, { code: "CONFLICT" });
  }
  // Mongoose: concurrent edit of the same document
  if (err && err.name === "VersionError") return new AppError(409, "This item was changed by someone else. Reload and try again.", { code: "CONFLICT" });
  // JWT
  if (err && (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError" || err.name === "NotBeforeError")) {
    return new AppError(401, "Not authorized, please sign in again", { code: "UNAUTHORIZED" });
  }
  // multer (uploads)
  if (err && err.name === "MulterError") {
    const tooBig = err.code === "LIMIT_FILE_SIZE";
    return new AppError(tooBig ? 413 : 400, tooBig ? `File is too large (max ${Math.round(config.upload.maxBytes / 1048576)} MB)` : "Invalid upload", { code: tooBig ? "FILE_TOO_LARGE" : "BAD_UPLOAD" });
  }
  // body-parser
  if (err && err.type === "entity.too.large") return new AppError(413, "Request body is too large", { code: "PAYLOAD_TOO_LARGE" });
  if (err && (err.type === "entity.parse.failed" || err.type === "encoding.unsupported")) return new AppError(400, "Request body is not valid JSON", { code: "BAD_JSON" });
  if (err && err.type === "charset.unsupported") return new AppError(415, "Unsupported charset", { code: "UNSUPPORTED" });
  // Database unreachable / timing out
  if (
    err &&
    (/^(MongoServerSelectionError|MongooseServerSelectionError|MongoNetworkError|MongoNetworkTimeoutError|MongoTopologyClosedError|MongoNotConnectedError)$/.test(err.name) ||
      /buffering timed out|operation exceeded time limit|before initial connection is complete/i.test(String(err.message)) ||
      err.code === 50) // MaxTimeMSExpired
  ) {
    return new AppError(503, "Service temporarily unavailable", { code: "UNAVAILABLE" });
  }
  return null; // unknown -> 500
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const known = normalize(err);
  const status = known ? known.status : 500;

  if (status >= 500) {
    logger.error("Unhandled error", { err, id: req.id, method: req.method, path: req.originalUrl && req.originalUrl.split("?")[0], user: req.admin && req.admin.email });
  } else if (status === 401 || status === 403) {
    logger.debug("Request denied", { id: req.id, status, path: req.path });
  }

  if (res.headersSent) return res.destroy();

  if (known && known.headers) res.set(known.headers);
  const body = {
    success: false,
    message: known ? known.message : config.isProd ? "Internal server error" : (err && err.message) || "Internal server error",
    code: known ? known.code : "INTERNAL_ERROR",
    requestId: req.id,
  };
  if (known && known.errors) body.errors = known.errors;
  return res.status(status).json(body);
}

module.exports = { notFound, errorHandler, normalize };
