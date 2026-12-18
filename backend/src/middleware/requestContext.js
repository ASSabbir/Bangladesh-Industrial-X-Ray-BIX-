"use strict";

const crypto = require("crypto");
const logger = require("../core/logger");

const SAFE_ID = /^[A-Za-z0-9-]{8,64}$/;

/** Gives every request an id (returned in X-Request-Id and every log line) and logs it when finished. */
module.exports = function requestContext(req, res, next) {
  const incoming = req.headers["x-request-id"];
  req.id = typeof incoming === "string" && SAFE_ID.test(incoming) ? incoming : crypto.randomUUID();
  res.setHeader("X-Request-Id", req.id);
  const started = process.hrtime.bigint();

  res.on("finish", () => {
    if (req.path === "/health" || req.path === "/health/ready") return;
    const ms = Number(process.hrtime.bigint() - started) / 1e6;
    const level = res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info";
    logger[level]("request", {
      id: req.id,
      method: req.method,
      path: req.originalUrl.split("?")[0].slice(0, 200), // never log query strings
      status: res.statusCode,
      ms: Math.round(ms),
      ip: req.ip,
      user: req.admin && req.admin.email,
    });
  });
  next();
};
