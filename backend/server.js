"use strict";

/**
 * Long-running server entry point (VPS, local development, PM2).
 * Vercel / serverless uses api/index.js instead.
 */
let config;
try {
  config = require("./src/config");
} catch (err) {
  console.error("\n" + err.message + "\n");
  process.exit(1);
}

const logger = require("./src/core/logger");
const app = require("./src/app");
const { connectDB, disconnectDB } = require("./src/config/db");

(config.warnings || []).forEach((w) => logger.warn(`Config: ${w}`));

async function start() {
  // Connect (and build indexes) BEFORE accepting traffic, so the first visitor is not the one who waits.
  await connectDB();
  // Force index creation now so a problem shows up in the log immediately.
  await Promise.all(Object.values(require("mongoose").models).map((m) => m.init().catch((err) => logger.error(`Index build failed for ${m.modelName}`, { err }))));
  
const server = app.listen(config.port, "127.0.0.1", () => {
    logger.info(`BIX API listening on port ${config.port}`, { env: config.env, node: process.version });
  });
  // Slow-loris protection and keep-alive tuned for reverse proxies.
  server.headersTimeout = 20000;
  server.requestTimeout = 30000;
  server.keepAliveTimeout = 65000;

  let closing = false;
  const shutdown = (signal) => {
    if (closing) return;
    closing = true;
    logger.info(`${signal} received, shutting down gracefully`);
    const force = setTimeout(() => process.exit(1), 10000);
    force.unref();
    server.close(async () => {
      await disconnectDB().catch(() => {});
      process.exit(0);
    });
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

process.on("unhandledRejection", (reason) => logger.error("Unhandled promise rejection", { err: reason }));
process.on("uncaughtException", (err) => {
  logger.error("Uncaught exception, exiting", { err });
  process.exit(1); // let PM2 / systemd restart a clean process
});

start().catch((err) => {
  logger.error("Failed to start server", { err });
  process.exit(1);
});
