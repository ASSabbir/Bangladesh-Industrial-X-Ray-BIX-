"use strict";

// Vercel / serverless entry point: exports the Express app (no app.listen).
// NOTE: uploads are disabled on serverless unless UPLOAD_DIR points to persistent storage.
module.exports = require("../src/app");
