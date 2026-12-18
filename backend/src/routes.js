"use strict";

/**
 * The API router. Mounted twice by app.js: at /api (what the website uses
 * today) and at /api/v1 (stable, versioned alias for future clients).
 */
const express = require("express");
const { corsGate } = require("./middleware/cors");
const { globalLimiter } = require("./middleware/rateLimit");
const sanitize = require("./middleware/sanitize");
const dbReady = require("./middleware/dbReady");

const api = express.Router();

// Order matters: cheap rejections first, expensive work (body parsing, database) last.
api.use(corsGate); //            1. unknown websites are refused
api.use(globalLimiter); //       2. floods are cut off before any parsing
api.use(express.json({ limit: "256kb", strict: true })); // 3. small JSON bodies only (uploads use multipart)
api.use(sanitize); //            4. strip $operators / prototype-pollution keys
api.use(dbReady); //             5. database connection

api.get("/", (req, res) => res.json({ success: true, message: "BIX API is running" }));

api.use("/auth", require("./modules/auth/auth.routes"));
api.use("/services", require("./modules/services/services.routes"));
api.use("/equipment", require("./modules/equipment/equipment.routes"));
api.use("/gallery", require("./modules/gallery/gallery.routes"));
api.use("/projects", require("./modules/projects/projects.routes"));
api.use("/training", require("./modules/training/training.routes"));
api.use("/contact", require("./modules/contact/contact.routes"));
api.use("/upload", require("./modules/upload/upload.routes"));

module.exports = api;
