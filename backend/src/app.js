"use strict";

const express = require("express");
const helmet = require("helmet");
const config = require("./config");
const requestContext = require("./middleware/requestContext");
const compress = require("./middleware/compress");
const { notFound, errorHandler } = require("./middleware/errorHandler");

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", config.trustProxy); // needed so rate limits and logs see the REAL visitor IP
// "simple" query parser: ?a[$ne]=1 stays a harmless string instead of becoming { a: { $ne: "1" } }.
app.set("query parser", "simple");

app.use(requestContext);
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" }, // the website (another domain) loads our images
    referrerPolicy: { policy: "no-referrer" },
  })
);

// Health checks (no database, no rate limit): for uptime monitors / load balancers.
app.use("/health", require("./modules/health/health.routes"));

// Uploaded images: static, images only, long cache. (Served before compression: they are already compressed.)
if (config.upload.enabled) app.use("/uploads", require("./modules/upload/upload.routes").staticUploads());

app.use(compress);

app.get("/", (req, res) => res.json({ success: true, message: "BIX API server" }));

const api = require("./routes");
app.use("/api/v1", api);
app.use("/api", api);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
