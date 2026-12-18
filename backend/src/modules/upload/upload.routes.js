"use strict";

const express = require("express");
const multer = require("multer");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const config = require("../../config");
const logger = require("../../core/logger");
const audit = require("../../core/audit");
const asyncHandler = require("../../core/asyncHandler");
const { AppError, badRequest, notFound } = require("../../core/errors");
const { requireAuth, requireRole } = require("../../middleware/auth");
const { uploadLimiter } = require("../../middleware/rateLimit");
const { detectImageType, ALLOWED_EXT } = require("./signature");

const router = express.Router();

// Files are held in memory first so their real content can be checked BEFORE anything touches the disk.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.upload.maxBytes, files: 10, fields: 5, parts: 20 },
});

const publicUrl = (filename) => `${config.upload.publicBaseUrl}/uploads/${filename}`;

function ensureEnabled(req, res, next) {
  if (!config.upload.enabled) {
    return next(new AppError(501, "Image upload is disabled on this host (serverless storage is not persistent). Run the API on your VPS or set UPLOAD_DIR.", { code: "UPLOAD_DISABLED" }));
  }
  return next();
}

/** Verifies and stores one file. The extension comes from the DETECTED type, never from the client. */
async function storeFile(file) {
  const type = detectImageType(file.buffer);
  if (!type) throw badRequest("Only real JPG, PNG, GIF or WEBP images are allowed");
  const filename = `${Date.now()}-${crypto.randomBytes(8).toString("hex")}.${type.ext}`;
  await fs.promises.mkdir(config.upload.dir, { recursive: true });
  // flag "wx": never overwrite an existing file
  await fs.promises.writeFile(path.join(config.upload.dir, filename), file.buffer, { flag: "wx", mode: 0o644 });
  return filename;
}

router.post(
  "/",
  requireAuth,
  requireRole("editor"),
  uploadLimiter,
  ensureEnabled,
  upload.single("image"),
  asyncHandler(async (req, res) => {
    if (!req.file) throw badRequest("No file was uploaded (field name must be \"image\")");
    const filename = await storeFile(req.file);
    audit.record(req, { action: "upload.create", resource: "upload", resourceId: filename });
    res.status(201).json({ success: true, url: config.upload.publicBaseUrl ? publicUrl(filename) : `/uploads/${filename}`, filename });
  })
);

router.post(
  "/multiple",
  requireAuth,
  requireRole("editor"),
  uploadLimiter,
  ensureEnabled,
  upload.array("images", 10),
  asyncHandler(async (req, res) => {
    if (!req.files || req.files.length === 0) throw badRequest("No files were uploaded (field name must be \"images\")");
    // Validate ALL files first, so a bad file does not leave half the batch on disk.
    for (const f of req.files) {
      if (!detectImageType(f.buffer)) throw badRequest("Only real JPG, PNG, GIF or WEBP images are allowed");
    }
    const names = [];
    for (const f of req.files) names.push(await storeFile(f)); // eslint-disable-line no-await-in-loop
    audit.record(req, { action: "upload.create", resource: "upload", meta: { count: names.length } });
    res.status(201).json({ success: true, urls: names.map((n) => (config.upload.publicBaseUrl ? publicUrl(n) : `/uploads/${n}`)), filenames: names });
  })
);

const FILENAME = /^[A-Za-z0-9_-]{5,80}\.(jpg|jpeg|png|gif|webp)$/i;

router.delete(
  "/:filename",
  requireAuth,
  requireRole("admin"),
  uploadLimiter,
  ensureEnabled,
  asyncHandler(async (req, res) => {
    const { filename } = req.params;
    if (!FILENAME.test(filename)) throw badRequest("Invalid file name");
    const target = path.resolve(config.upload.dir, filename);
    if (path.dirname(target) !== path.resolve(config.upload.dir)) throw badRequest("Invalid file name"); // belt and braces
    try {
      await fs.promises.unlink(target);
    } catch (err) {
      if (err.code === "ENOENT") throw notFound("File not found");
      logger.error("Failed to delete upload", { err });
      throw new AppError(500, "Failed to delete file");
    }
    audit.record(req, { action: "upload.delete", resource: "upload", resourceId: filename });
    res.json({ success: true, message: "File deleted" });
  })
);

/** Serves /uploads/* : images only, long cache, no sniffing, no scripts even if something slipped through. */
function staticUploads() {
  const serve = express.static(config.upload.dir, {
    index: false,
    dotfiles: "deny",
    redirect: false,
    fallthrough: true,
    maxAge: "30d",
    immutable: true, // file names are random and never reused
    setHeaders(res) {
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
      res.setHeader("Content-Security-Policy", "default-src 'none'; img-src 'self'; style-src 'none'; sandbox");
    },
  });
  return (req, res, next) => {
    const ext = path.extname(req.path).slice(1).toLowerCase();
    if (!ALLOWED_EXT.includes(ext)) return next(); // .svg, .html, .js ... are never served
    return serve(req, res, next);
  };
}

module.exports = router;
module.exports.staticUploads = staticUploads;
