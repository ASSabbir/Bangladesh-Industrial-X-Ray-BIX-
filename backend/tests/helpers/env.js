"use strict";

// Must be required BEFORE anything from ../../src. Gives every test process a valid, isolated configuration.
const os = require("os");
const path = require("path");
const crypto = require("crypto");

process.env.NODE_ENV = "test";
process.env.MONGO_URI = "mongodb://127.0.0.1:27017/bix_test_never_used";
process.env.JWT_SECRET = crypto.randomBytes(32).toString("hex");
process.env.CLIENT_URL = "https://site.example";
process.env.TRUST_PROXY = "1";
process.env.UPLOAD_DIR = path.join(os.tmpdir(), `bix-test-uploads-${process.pid}`);
process.env.CACHE_TTL_SECONDS = "60";
delete process.env.SMTP_HOST;
delete process.env.TURNSTILE_SECRET;
