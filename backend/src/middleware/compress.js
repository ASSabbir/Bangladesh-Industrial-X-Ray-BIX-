"use strict";

/**
 * Response compression (brotli / gzip) for JSON and text, using Node's built-in
 * zlib. Only buffered responses are compressed (everything res.json/res.send
 * produces); streamed files such as images are left alone.
 */
const zlib = require("zlib");
const config = require("../config");

const MIN_BYTES = 1024;
const COMPRESSIBLE = /^(application\/(json|javascript)|text\/)/i;

function pickEncoding(header) {
  if (typeof header !== "string") return null;
  const h = header.toLowerCase();
  if (/\bbr\b/.test(h)) return "br";
  if (/\bgzip\b/.test(h)) return "gzip";
  return null;
}

module.exports = function compress(req, res, next) {
  if (!config.compression || req.method === "HEAD") return next();
  const encoding = pickEncoding(req.headers["accept-encoding"]);
  if (!encoding) return next();

  const originalEnd = res.end.bind(res);

  res.end = function patchedEnd(chunk, enc, cb) {
    if (typeof chunk === "function") {
      cb = chunk;
      chunk = undefined;
      enc = undefined;
    }
    if (res.headersSent || res.getHeader("Content-Encoding") || res.statusCode === 204 || res.statusCode === 304 || chunk === undefined || chunk === null) {
      return originalEnd(chunk, enc, cb);
    }
    const type = String(res.getHeader("Content-Type") || "");
    const body = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), typeof enc === "string" ? enc : "utf8");
    if (!COMPRESSIBLE.test(type) || body.length < MIN_BYTES) return originalEnd(chunk, enc, cb);

    const done = (err, out) => {
      if (err) return originalEnd(body, cb);
      res.setHeader("Content-Encoding", encoding);
      res.setHeader("Content-Length", out.length);
      res.setHeader("Vary", [].concat(res.getHeader("Vary") || [], "Accept-Encoding").join(", "));
      return originalEnd(out, cb);
    };
    if (encoding === "br") {
      zlib.brotliCompress(body, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: body.length } }, done);
    } else {
      zlib.gzip(body, { level: 6 }, done);
    }
    return res;
  };
  return next();
};
