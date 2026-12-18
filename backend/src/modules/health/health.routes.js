"use strict";

const express = require("express");
const mongoose = require("mongoose");
const { connectDB } = require("../../config/db");

const router = express.Router();

router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

// Liveness: "is the process up?" (cheap, never touches the database)
router.get("/", (req, res) => {
  res.json({ status: "ok", uptime: Math.round(process.uptime()) });
});

// Readiness: "can it serve real traffic?" (pings MongoDB). Details are logged, not exposed.
router.get("/ready", async (req, res) => {
  try {
    await connectDB();
    await mongoose.connection.db.admin().ping();
    res.json({ status: "ready" });
  } catch {
    res.status(503).json({ status: "unavailable" });
  }
});

module.exports = router;
