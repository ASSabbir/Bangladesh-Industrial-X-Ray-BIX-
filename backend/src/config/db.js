"use strict";

const mongoose = require("mongoose");
const config = require("./index");
const logger = require("../core/logger");

// Fail fast with the REAL error instead of silently buffering commands.
mongoose.set("bufferCommands", false);
// Unknown fields in filters are dropped instead of matching everything.
mongoose.set("strictQuery", true);

let connecting = null;

/**
 * Connects once and reuses the connection (important on serverless where the
 * same warm instance serves many requests). Concurrent callers share one
 * in-flight connection attempt.
 */
async function connectDB() {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (connecting) return connecting;

  connecting = mongoose
    .connect(config.db.uri, {
      maxPoolSize: config.db.maxPoolSize,
      minPoolSize: config.isServerless ? 0 : 1,
      serverSelectionTimeoutMS: 8000,
      connectTimeoutMS: 10000,
      socketTimeoutMS: 45000,
      autoIndex: true,
    })
    .then((m) => {
      logger.info("MongoDB connected", { host: m.connection.host, db: m.connection.name });
      return m.connection;
    })
    .catch((err) => {
      logger.error("MongoDB connection failed", { err });
      throw err;
    })
    .finally(() => {
      connecting = null;
    });

  return connecting;
}

async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
}

mongoose.connection.on("disconnected", () => logger.warn("MongoDB disconnected"));
mongoose.connection.on("reconnected", () => logger.info("MongoDB reconnected"));

module.exports = { connectDB, disconnectDB };
