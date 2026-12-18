"use strict";

require("./helpers/env");
const test = require("node:test");
const assert = require("node:assert/strict");

const { v, validate } = require("../src/core/validator");
const { buildConfig } = require("../src/config/build");
const sanitize = require("../src/middleware/sanitize");
const password = require("../src/modules/auth/password");
const { detectImageType } = require("../src/modules/upload/signature");
const { slugify } = require("../src/core/slug");
const TTLCache = require("../src/core/cache");
const logger = require("../src/core/logger");
const { escapeHtml, singleLine } = require("../src/core/escape");
const { normalize } = require("../src/middleware/errorHandler");

const goodEnv = { MONGO_URI: "mongodb://localhost/x", JWT_SECRET: "a".repeat(10) + "Zq9" + "x7".repeat(15), CLIENT_URL: "https://a.example" };

// ------------------------------------------------------------------ validator
test("validator: unknown fields are dropped, types enforced", () => {
  const schema = v.object({ title: v.string({ min: 1, max: 10 }), n: v.int({ max: 5 }).optional() });
  assert.deepEqual(validate(schema, { title: "Hi", evil: "x", $where: "1" }), { title: "Hi" });
  assert.throws(() => validate(schema, { title: ["a"] }), (e) => e.status === 400 && e.errors[0].field === "title");
  assert.throws(() => validate(schema, { title: { $ne: "" } }), (e) => e.status === 400);
  assert.throws(() => validate(schema, { title: "x".repeat(11) }), (e) => e.status === 400);
  assert.throws(() => validate(schema, {}), (e) => e.errors[0].message === "is required");
  assert.throws(() => validate(schema, "string body"), (e) => e.status === 400);
  assert.throws(() => validate(schema, { title: "ok", n: 99 }), (e) => e.status === 400);
});

test("validator: __proto__ / constructor keys never reach the output", () => {
  const schema = v.object({ a: v.string() });
  const out = validate(schema, JSON.parse('{"a":"x","__proto__":{"admin":true},"constructor":{"x":1}}'));
  assert.deepEqual(Object.keys(out), ["a"]);
  assert.equal({}.admin, undefined);
});

test("validator: HTML tag openers are neutralised, ordinary '<' is untouched", () => {
  const s = v.object({ t: v.string({ max: 100 }) });
  assert.equal(validate(s, { t: "<script>alert(1)</script>" }).t, "&lt;script>alert(1)&lt;/script>");
  assert.equal(validate(s, { t: "<img src=x onerror=alert(1)>" }).t.startsWith("&lt;img"), true);
  assert.equal(validate(s, { t: "thickness <5mm and > 2mm" }).t, "thickness <5mm and > 2mm");
});

test("validator: control characters stripped, single-line collapses newlines", () => {
  const s = v.object({ t: v.string({ single: true }) });
  assert.equal(validate(s, { t: "a\u0000b\r\nc" }).t, "ab c");
});

test("validator: assetUrl accepts safe paths/URLs, rejects dangerous ones", () => {
  const s = v.object({ u: v.assetUrl() });
  for (const ok of ["/uploads/1-abc.jpg", "/images/services/x-ray.png", "https://img.example.com/a/b.webp", ""]) {
    assert.equal(validate(s, { u: ok }).u, ok, ok);
  }
  for (const bad of ["javascript:alert(1)", "data:text/html;base64,AAAA", "//evil.example/x.png", "/../etc/passwd", "/uploads/../../x", "ftp://x.example/a", "https://user:pw@x.example/a", "/a b.png", "https://x.example/<script>"]) {
    assert.throws(() => validate(s, { u: bad }), (e) => e.status === 400, bad);
  }
  const strict = v.object({ u: v.assetUrl({ allowEmpty: false }) });
  assert.throws(() => validate(strict, { u: "" }), (e) => e.status === 400);
});

test("validator: objectId is strict (no 12-char strings, no operators)", () => {
  const s = v.object({ id: v.objectId() });
  assert.equal(validate(s, { id: "507F1F77BCF86CD799439011" }).id, "507f1f77bcf86cd799439011");
  assert.equal(validate(s, { id: "" }).id, null);
  assert.equal(validate(s, { id: null }).id, null);
  for (const bad of ["abcdefghijkl", "123", { $ne: "x" }, ["507f1f77bcf86cd799439011"], "507f1f77bcf86cd79943901g"]) {
    assert.throws(() => validate(s, { id: bad }), (e) => e.status === 400);
  }
});

test("validator: arrays are compacted, de-duplicated and size-limited", () => {
  const s = v.object({ tags: v.array(v.string({ max: 10 }), { max: 3, unique: true }) });
  assert.deepEqual(validate(s, { tags: ["a", "", "  ", "a", "b"] }).tags, ["a", "b"]);
  assert.throws(() => validate(s, { tags: ["a", "b", "c", "d"] }), (e) => e.status === 400);
  assert.throws(() => validate(s, { tags: "a" }), (e) => e.status === 400);
  const steps = v.object({ steps: v.array(v.object({ title: v.string().optional(), description: v.string().optional() })) });
  assert.deepEqual(validate(steps, { steps: [{ title: "", description: "" }, { title: "T", description: "" }] }).steps, [{ title: "T", description: "" }]);
});

test("validator: partial() makes every field optional but still validates what is sent", () => {
  const s = v.object({ title: v.string({ min: 1 }), n: v.int() }).partial();
  assert.deepEqual(validate(s, {}), {});
  assert.deepEqual(validate(s, { n: "7" }), { n: 7 });
  assert.throws(() => validate(s, { title: "" }), (e) => e.status === 400);
});

test("validator: email / phone / date / bool", () => {
  const s = v.object({ e: v.email(), p: v.phone(), d: v.date().optional(), b: v.bool().optional() });
  assert.deepEqual(validate(s, { e: " A@B.co ", p: "+880 1712-519316", d: "2024-05-01", b: "true" }).b, true);
  for (const e of ["no-at", "a@b", "a b@c.com", "a@b.com\r\nBcc: x@y.com", "<x>@y.com"]) assert.throws(() => validate(s, { e, p: "+8801712519316" }), (er) => er.status === 400, e);
  assert.throws(() => validate(s, { e: "a@b.com", p: "abc" }), (er) => er.status === 400);
  assert.throws(() => validate(s, { e: "a@b.com", p: "+8801712519316", d: "not a date" }), (er) => er.status === 400);
});

// ------------------------------------------------------------------- sanitize
test("sanitize: strips $operators, dotted keys and prototype keys at any depth", () => {
  const removed = [];
  const out = sanitize.clean(JSON.parse('{"a":{"$ne":"x"},"b.c":1,"__proto__":{"x":1},"ok":[{"$gt":1,"fine":2}],"category[$regex]":".*"}'), removed);
  assert.deepEqual(out, { a: {}, ok: [{ fine: 2 }] });
  assert.ok(removed.includes("$ne") && removed.includes("b.c") && removed.includes("__proto__") && removed.includes("category[$regex]"));
});

// --------------------------------------------------------------------- config
test("config: reads leading digits of a messy SMTP_PORT instead of NaN", () => {
  const { config, errors, warnings } = buildConfig({ ...goodEnv, SMTP_PORT: "465  (SSL)   or   587 (TLS)" });
  assert.deepEqual(errors, []);
  assert.equal(config.mail.port, 465);
  assert.equal(config.mail.secure, true);
  assert.ok(warnings.some((w) => w.includes("SMTP_PORT")));
});

test("config: weak / short / placeholder secrets and bad combos are rejected", () => {
  assert.ok(buildConfig({ ...goodEnv, JWT_SECRET: "short" }).errors.some((e) => e.includes("32")));
  assert.ok(buildConfig({ ...goodEnv, JWT_SECRET: "change_this_to_a_long_random_secret_please_ok" }).errors.some((e) => e.includes("placeholder")));
  assert.ok(buildConfig({ ...goodEnv, JWT_SECRET: undefined }).errors.some((e) => e.includes("JWT_SECRET")));
  assert.ok(buildConfig({ ...goodEnv, MONGO_URI: "http://nope" }).errors.length);
  assert.ok(buildConfig({ ...goodEnv, NODE_ENV: "production", CLIENT_URL: undefined }).errors.some((e) => e.includes("CLIENT_URL")));
  assert.ok(buildConfig({ ...goodEnv, COOKIE_SAMESITE: "none", COOKIE_SECURE: "false" }).errors.some((e) => e.includes("SECURE")));
  assert.ok(buildConfig({ ...goodEnv, JWT_ACCESS_EXPIRES_IN: "forever" }).errors.length);
  assert.ok(buildConfig({ ...goodEnv, CLIENT_URL: "not a url" }).errors.length);
});

test("config: production defaults are the safe ones", () => {
  const { config, errors } = buildConfig({ ...goodEnv, NODE_ENV: "production", CLIENT_URL: "https://A.example/, https://www.a.example" });
  assert.deepEqual(errors, []);
  assert.deepEqual(config.cors.origins, ["https://a.example", "https://www.a.example"]);
  assert.equal(config.cors.allowLocalhost, false);
  assert.equal(config.cookie.secure, true);
  assert.equal(config.cookie.sameSite, "none");
  assert.equal(config.trustProxy, 1);
  assert.equal(config.jwt.accessExpires, "2h");
});

test("config: serverless disables uploads unless UPLOAD_DIR is explicit", () => {
  assert.equal(buildConfig({ ...goodEnv, VERCEL: "1" }).config.upload.enabled, false);
  assert.equal(buildConfig({ ...goodEnv, VERCEL: "1", UPLOAD_DIR: "/data/up" }).config.upload.enabled, true);
  assert.equal(buildConfig({ ...goodEnv }).config.upload.enabled, true);
});

// ------------------------------------------------------------------- password
test("password policy", () => {
  assert.equal(password.policyError("ChangeMe123!"), null);
  assert.ok(password.policyError("short1"));
  assert.ok(password.policyError("alllettersnonumber"));
  assert.ok(password.policyError("12345678901234"));
  assert.ok(password.policyError("a".repeat(80) + "1"));
  assert.ok(password.policyError(undefined));
});

test("password: hash/compare and rehash detection", async () => {
  const h = await password.hash("Str0ng-Passw0rd!");
  assert.ok(await password.compare("Str0ng-Passw0rd!", h));
  assert.ok(!(await password.compare("wrong", h)));
  assert.equal(password.needsRehash(h), false);
  assert.equal(password.needsRehash(require("bcryptjs").hashSync("x", 10)), true);
});

// ------------------------------------------------------------ upload signature
test("upload signature: real images pass, disguised files fail", () => {
  const pad = Buffer.alloc(20);
  assert.equal(detectImageType(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), pad])).ext, "jpg");
  assert.equal(detectImageType(Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), pad])).ext, "png");
  assert.equal(detectImageType(Buffer.concat([Buffer.from("GIF89a"), pad])).ext, "gif");
  assert.equal(detectImageType(Buffer.concat([Buffer.from("RIFF"), Buffer.from([1, 2, 3, 4]), Buffer.from("WEBP"), pad])).ext, "webp");
  assert.equal(detectImageType(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>')), null);
  assert.equal(detectImageType(Buffer.from("<html><script>alert(1)</script></html>        ")), null);
  assert.equal(detectImageType(Buffer.from("MZ\u0090\u0000 this is an exe disguised as .jpg")), null);
  assert.equal(detectImageType(Buffer.from("tiny")), null);
});

// ---------------------------------------------------------------------- slugs
test("slugify keeps Bangla and other scripts, never returns junk", () => {
  assert.equal(slugify("Radiographic Testing (RT)"), "radiographic-testing-rt");
  assert.equal(slugify("এক্স-রে পরীক্ষা").length > 3, true);
  assert.equal(slugify("---"), "");
  assert.equal(slugify("<script>alert(1)</script>"), "script-alert-1-script");
  assert.ok(slugify("x".repeat(500)).length <= 80);
});

// ---------------------------------------------------------------------- cache
test("TTLCache expires entries and never exceeds its size cap", async () => {
  const c = new TTLCache({ ttlMs: 30, maxEntries: 3 });
  c.set("a", 1); c.set("b", 2); c.set("c", 3); c.set("d", 4);
  assert.equal(c.size, 3);
  assert.equal(c.get("a"), undefined);
  assert.equal(c.get("d"), 4);
  await new Promise((r) => setTimeout(r, 45));
  assert.equal(c.get("d"), undefined);
  c.set("u:1:x", 1); c.set("u:1:y", 1); c.set("u:2:x", 1);
  c.deleteByPrefix("u:1:");
  assert.equal(c.size, 1);
});

// --------------------------------------------------------------------- logger
test("logger redacts passwords, tokens and database credentials", () => {
  const out = logger.sanitize({ password: "hunter2", nested: { token: "abc", Authorization: "Bearer x", fine: "ok" }, uri: "mongodb+srv://user:S3cret@cluster0.mongodb.net/db" });
  assert.equal(out.password, "[REDACTED]");
  assert.equal(out.nested.token, "[REDACTED]");
  assert.equal(out.nested.Authorization, "[REDACTED]");
  assert.equal(out.nested.fine, "ok");
  assert.ok(!out.uri.includes("S3cret"));
});

// --------------------------------------------------------------------- escape
test("escapeHtml / singleLine stop injection into emails", () => {
  assert.equal(escapeHtml('<img src=x onerror="a()">'), "&lt;img src=x onerror=&quot;a()&quot;&gt;");
  assert.equal(singleLine("Hello\r\nBcc: attacker@evil.com"), "Hello Bcc: attacker@evil.com");
});

// --------------------------------------------------------------- error mapping
test("errorHandler maps library errors to safe status codes", () => {
  assert.equal(normalize({ name: "CastError", path: "_id" }).status, 400);
  assert.equal(normalize({ code: 11000, keyPattern: { slug: 1 } }).status, 409);
  assert.equal(normalize({ name: "TokenExpiredError" }).status, 401);
  assert.equal(normalize({ name: "MulterError", code: "LIMIT_FILE_SIZE" }).status, 413);
  assert.equal(normalize({ type: "entity.too.large" }).status, 413);
  assert.equal(normalize({ type: "entity.parse.failed" }).status, 400);
  assert.equal(normalize({ name: "MongoServerSelectionError", message: "x" }).status, 503);
  assert.equal(normalize({ name: "MongoServerError", code: 121, message: "doc failed validation" }), null); // -> generic 500, not 503
  assert.equal(normalize(new Error("boom")), null);
});
