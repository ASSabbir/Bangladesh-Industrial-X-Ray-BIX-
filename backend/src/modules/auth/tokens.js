"use strict";

const jwt = require("jsonwebtoken");
const config = require("../../config");

const base = { algorithm: "HS256", issuer: config.jwt.issuer, audience: config.jwt.audience };

function sign(admin, typ, expiresIn) {
  return jwt.sign({ typ, ver: admin.tokenVersion || 0 }, config.jwt.secret, {
    ...base,
    expiresIn,
    subject: String(admin._id || admin.id),
  });
}

const signAccess = (admin) => sign(admin, "access", config.jwt.accessExpires);
const signRefresh = (admin) => sign(admin, "refresh", config.jwt.refreshExpires);

/** Verifies signature, algorithm (pinned to HS256), issuer, audience, expiry and token type. */
function verify(token, expectedType) {
  const payload = jwt.verify(token, config.jwt.secret, {
    algorithms: ["HS256"],
    issuer: base.issuer,
    audience: base.audience,
  });
  if (payload.typ !== expectedType) throw new jwt.JsonWebTokenError("wrong token type");
  return payload;
}

module.exports = { signAccess, signRefresh, verify };
