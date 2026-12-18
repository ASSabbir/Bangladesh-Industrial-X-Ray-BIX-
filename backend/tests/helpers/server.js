"use strict";

require("./env");
const fakeDb = require("./fakeDb");
fakeDb.install(); // must happen before the app is required (dbReady captures connectDB)
const http = require("http");
const app = require("../../src/app");
const Admin = require("../../src/models/Admin");
const password = require("../../src/modules/auth/password");

const ADMIN = { email: "boss@bixndt.com", password: "Str0ng-Passw0rd!" };

async function start() {
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  let n = 10;

  /** fetch wrapper; every call gets its own fake client IP unless `ip` is given (isolates rate limits). */
  async function call(method, path, { body, token, headers = {}, ip, raw, cookie } = {}) {
    const h = { "X-Forwarded-For": ip || `10.0.0.${n++ % 250}`, ...headers };
    if (token) h.Authorization = `Bearer ${token}`;
    if (cookie) h.Cookie = cookie;
    let payload;
    if (raw !== undefined) payload = raw;
    else if (body !== undefined) { h["Content-Type"] = "application/json"; payload = JSON.stringify(body); }
    const res = await fetch(base + path, { method, headers: h, body: payload });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* not json */ }
    return { status: res.status, headers: res.headers, json, text };
  }

  async function createAdmin(extra = {}) {
    const a = new Admin({ name: "Boss", email: extra.email || ADMIN.email, password: extra.password || ADMIN.password, role: extra.role || "admin" });
    await a.save();
    return a;
  }

  async function login(creds = ADMIN, opts = {}) {
    return call("POST", "/api/auth/login", { body: creds, ...opts });
  }

  return { base, call, createAdmin, login, ADMIN, close: () => new Promise((r) => server.close(r)), fakeDb, password };
}

module.exports = { start, ADMIN };
