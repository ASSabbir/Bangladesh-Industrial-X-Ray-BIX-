"use strict";

// Runs the app in NODE_ENV=production to prove nothing internal leaks and the safe defaults are active.
require("./helpers/env");
process.env.NODE_ENV = "production";
process.env.COOKIE_SAMESITE = "none";
process.env.COOKIE_SECURE = "true";
delete process.env.CORS_ALLOW_LOCALHOST;

const test = require("node:test");
const assert = require("node:assert/strict");
const { start, ADMIN } = require("./helpers/server");

let s;
test.before(async () => {
  s = await start();
  await s.createAdmin();
});
test.after(() => s.close());

test("production: unexpected errors return a generic 500 with NO internal detail", async () => {
  const Service = require("../src/models/Service");
  const original = Service.find;
  Service.find = () => { throw new Error("secret detail: mongodb+srv://admin:SuperSecret@cluster0.mongodb.net/prod"); };
  try {
    const r = await s.call("GET", "/api/services");
    assert.equal(r.status, 500);
    assert.equal(r.json.message, "Internal server error");
    assert.ok(!r.text.includes("SuperSecret") && !r.text.includes("mongodb") && !r.text.includes("secret detail"));
    assert.ok(r.json.requestId, "client gets a request id to quote to you");
  } finally {
    Service.find = original;
  }
});

test("production: database outage returns 503 without details", async () => {
  const Service = require("../src/models/Service");
  const original = Service.find;
  const err = new Error("connect ECONNREFUSED 10.1.2.3:27017");
  err.name = "MongoServerSelectionError";
  Service.find = () => { throw err; };
  try {
    const r = await s.call("GET", "/api/services");
    assert.equal(r.status, 503);
    assert.ok(!r.text.includes("10.1.2.3"));
  } finally {
    Service.find = original;
  }
});

test("production: localhost websites are NOT allowed; refresh cookie is Secure + SameSite=None + HttpOnly", async () => {
  const r = await s.call("GET", "/api/services", { headers: { Origin: "http://localhost:5173" } });
  assert.equal(r.status, 403);
  const l = await s.login(ADMIN);
  const cookie = l.headers.get("set-cookie");
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /Secure/i);
  assert.match(cookie, /SameSite=None/i);
  assert.match(cookie, /Path=\/api/);
});

test("production: responses never include stack traces, even for crashes inside routes", async () => {
  const r = await s.call("POST", "/api/auth/login", { raw: "{{{", headers: { "Content-Type": "application/json" } });
  assert.equal(r.status, 400);
  assert.ok(!/\bat\s+\S+\s+\(/.test(r.text));
});
