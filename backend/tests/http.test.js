"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("http");
const zlib = require("zlib");
const jwt = require("jsonwebtoken");
const { start, ADMIN } = require("./helpers/server");

let s; // test server
let token; // admin access token
let editorToken;
const OID = "507f1f77bcf86cd799439011";

test.before(async () => {
  s = await start();
  await s.createAdmin();
  await s.createAdmin({ email: "editor@bixndt.com", role: "editor" });
  token = (await s.login()).json.token;
  editorToken = (await s.login({ email: "editor@bixndt.com", password: ADMIN.password })).json.token;
});
test.after(() => s.close());

const create = (body, tok = token) => s.call("POST", "/api/services", { token: tok, body });

// =============================================================== AUTHENTICATION
test("login: success returns token + admin (no password), sets an httpOnly refresh cookie", async () => {
  const r = await s.login();
  assert.equal(r.status, 200);
  assert.ok(r.json.token.split(".").length === 3);
  assert.equal(r.json.admin.email, ADMIN.email);
  assert.equal(JSON.stringify(r.json).includes("password"), false);
  assert.match(r.headers.get("set-cookie"), /bix_rt=.+HttpOnly/i);
  assert.equal(r.headers.get("cache-control"), "no-store");
});

test("login: unknown e-mail and wrong password give the IDENTICAL response", async () => {
  const a = await s.login({ email: "nobody@bixndt.com", password: "Whatever123!" });
  const b = await s.login({ email: ADMIN.email, password: "Wrong-Password1" });
  assert.equal(a.status, 401);
  assert.equal(b.status, 401);
  assert.equal(a.json.message, b.json.message);
});

test("login: NoSQL operator / wrong types give a clean 400, never a 500", async () => {
  for (const body of [{ email: { $gt: "" }, password: { $gt: "" } }, { email: ADMIN.email, password: ["x"] }, { email: ADMIN.email }, "nonsense", [], { email: 12345, password: 1 }]) {
    const r = await s.call("POST", "/api/auth/login", { body });
    assert.equal(r.status, 400, JSON.stringify(body));
    assert.equal(r.json.success, false);
  }
});

test("login: 5 failures from different IPs lock the account (even for the right password)", async () => {
  await s.createAdmin({ email: "victim@bixndt.com" });
  for (let i = 0; i < 5; i++) {
    const r = await s.login({ email: "victim@bixndt.com", password: "Wrong-Password1" }, { ip: `172.16.0.${i + 1}` });
    assert.equal(r.status, 401);
  }
  const locked = await s.login({ email: "victim@bixndt.com", password: ADMIN.password }, { ip: "172.16.9.9" });
  assert.equal(locked.status, 429);
});

test("login: one IP is throttled to 5 failed tries per account", async () => {
  await s.createAdmin({ email: "target@bixndt.com" });
  const ip = "192.168.50.50";
  const codes = [];
  for (let i = 0; i < 7; i++) codes.push((await s.login({ email: "target@bixndt.com", password: "Wrong-Password1" }, { ip })).status);
  assert.deepEqual(codes.slice(0, 5), [401, 401, 401, 401, 401]);
  assert.equal(codes[5], 429);
});

test("tokens: forged, unsigned, wrong-secret, wrong-type and garbage tokens are all rejected", async () => {
  const id = (await s.call("GET", "/api/auth/me", { token })).json.admin.id;
  const unsigned = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString("base64url")}.${Buffer.from(JSON.stringify({ sub: id, typ: "access", ver: 0 })).toString("base64url")}.`;
  const wrongSecret = jwt.sign({ typ: "access", ver: 0 }, "x".repeat(40), { subject: id, issuer: "bix-api", audience: "bix-admin" });
  const refreshAsAccess = jwt.sign({ typ: "refresh", ver: 0 }, process.env.JWT_SECRET, { subject: id, issuer: "bix-api", audience: "bix-admin" });
  const legacyShape = jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "1h" }); // old backend token: no issuer/audience/typ
  const expired = jwt.sign({ typ: "access", ver: 0 }, process.env.JWT_SECRET, { subject: id, issuer: "bix-api", audience: "bix-admin", expiresIn: -10 });
  for (const t of [unsigned, wrongSecret, refreshAsAccess, legacyShape, expired, "garbage", "a.b.c"]) {
    const r = await s.call("GET", "/api/auth/me", { token: t });
    assert.equal(r.status, 401, t.slice(0, 30));
  }
});

test("tokens: a bad/expired token never breaks PUBLIC pages", async () => {
  const r = await s.call("GET", "/api/services", { token: "expired.token.here" });
  assert.equal(r.status, 200);
});

test("refresh: cookie exchanges for a new access token; foreign origin and missing cookie are refused", async () => {
  const l = await s.login();
  const cookie = l.headers.get("set-cookie").split(";")[0];
  const ok = await s.call("POST", "/api/auth/refresh", { cookie, headers: { Origin: "https://site.example" } });
  assert.equal(ok.status, 200);
  assert.ok(ok.json.token);
  assert.equal((await s.call("GET", "/api/auth/me", { token: ok.json.token })).status, 200);
  assert.equal((await s.call("POST", "/api/auth/refresh", { cookie, headers: { Origin: "https://evil.example" } })).status, 403);
  assert.equal((await s.call("POST", "/api/auth/refresh")).status, 401);
  assert.equal((await s.call("POST", "/api/auth/refresh", { cookie: "bix_rt=not-a-jwt" })).status, 401);
});

test("logout: revokes EVERY token, including the refresh cookie", async () => {
  await s.createAdmin({ email: "temp@bixndt.com" });
  const l = await s.login({ email: "temp@bixndt.com", password: ADMIN.password });
  const cookie = l.headers.get("set-cookie").split(";")[0];
  assert.equal((await s.call("GET", "/api/auth/me", { token: l.json.token })).status, 200);
  assert.equal((await s.call("POST", "/api/auth/logout", { cookie })).status, 200);
  assert.equal((await s.call("GET", "/api/auth/me", { token: l.json.token })).status, 401);
  assert.equal((await s.call("POST", "/api/auth/refresh", { cookie })).status, 401);
});

test("change-password: wrong current, weak new, and success (old sessions die)", async () => {
  await s.createAdmin({ email: "pw@bixndt.com" });
  const l = await s.login({ email: "pw@bixndt.com", password: ADMIN.password });
  const t = l.json.token;
  assert.equal((await s.call("POST", "/api/auth/change-password", { token: t, body: { currentPassword: "nope", newPassword: "New-Passw0rd-123" } })).status, 401);
  assert.equal((await s.call("POST", "/api/auth/change-password", { token: t, body: { currentPassword: ADMIN.password, newPassword: "weak" } })).status, 400);
  assert.equal((await s.call("POST", "/api/auth/change-password", { body: { currentPassword: "a", newPassword: "b" } })).status, 401);
  const ok = await s.call("POST", "/api/auth/change-password", { token: t, body: { currentPassword: ADMIN.password, newPassword: "New-Passw0rd-123" } });
  assert.equal(ok.status, 200);
  assert.equal((await s.call("GET", "/api/auth/me", { token: t })).status, 401); // old token revoked
  assert.equal((await s.login({ email: "pw@bixndt.com", password: ADMIN.password })).status, 401);
  assert.equal((await s.login({ email: "pw@bixndt.com", password: "New-Passw0rd-123" })).status, 200);
});

// ================================================================== PUBLIC READS
test("public list: only published items, only card fields, cacheable headers", async () => {
  await create({ title: "Published A", shortDescription: "short", detailedDescription: "HEAVY TEXT", features: ["f"], published: true });
  await create({ title: "Secret Draft", published: false });
  const r = await s.call("GET", "/api/services");
  assert.equal(r.status, 200);
  const titles = r.json.data.map((x) => x.title);
  assert.ok(titles.includes("Published A"));
  assert.ok(!titles.includes("Secret Draft"));
  const a = r.json.data.find((x) => x.title === "Published A");
  assert.equal(a.detailedDescription, undefined);
  assert.equal(a.features, undefined);
  assert.equal(a.createdBy, undefined);
  assert.equal(a.__v, undefined);
  assert.ok(a.slug && a.shortDescription === "short");
  assert.match(r.headers.get("cache-control"), /s-maxage=60/);
  assert.ok(r.headers.get("etag"));
});

test("public list: second identical request is served from memory (zero DB queries)", async () => {
  await s.call("GET", "/api/equipment");
  const before = s.fakeDb.state.queries;
  const r = await s.call("GET", "/api/equipment");
  assert.equal(r.status, 200);
  assert.equal(s.fakeDb.state.queries, before);
});

test("write invalidates the cache immediately (visitors see new content at once)", async () => {
  const before = (await s.call("GET", "/api/services")).json.count;
  await create({ title: "Fresh After Cache" });
  const after = await s.call("GET", "/api/services");
  assert.equal(after.json.count, before + 1);
});

test("drafts: ?all=true needs a token; the public cannot read unpublished items by slug or id", async () => {
  assert.equal((await s.call("GET", "/api/services?all=true")).status, 401);
  assert.equal((await s.call("GET", "/api/services?all=true", { token: "bad.token.value" })).status, 401);
  const draft = (await create({ title: "Hidden Draft Item", published: false })).json.data;
  const asAdmin = await s.call("GET", "/api/services?all=true", { token });
  assert.ok(asAdmin.json.data.some((x) => x.title === "Hidden Draft Item"));
  assert.equal(asAdmin.headers.get("cache-control"), "no-store");
  assert.ok(asAdmin.json.data.find((x) => x.title === "Hidden Draft Item").title);
  assert.equal((await s.call("GET", `/api/services/${draft.slug}`)).status, 404);
  assert.equal((await s.call("GET", `/api/services/${draft.slug}`, { token })).status, 200);
});

test("detail: unknown slug 404, malformed slug 404 (never 500)", async () => {
  for (const slug of ["does-not-exist", "..%2F..%2Fetc%2Fpasswd", "%24ne", "a%20b", "x".repeat(300)]) {
    const r = await s.call("GET", `/api/services/${slug}`);
    assert.equal(r.status, 404, slug);
    assert.equal(r.json.success, false);
  }
  assert.equal((await s.call("GET", "/api/gallery/not-an-id")).status, 404);
  assert.equal((await s.call("GET", `/api/gallery/${OID}`)).status, 404);
});

test("NoSQL injection through query strings never reaches the database", async () => {
  await s.call("POST", "/api/gallery", { token, body: { title: "Injection target", image: "/uploads/i.jpg", category: "Safe" } });
  const before = s.fakeDb.state.seenOperators;
  for (const qs of ["service[$ne]=x", "category[$regex]=.*", "category[$ne]=", "published[$ne]=true", "$where=1", "service[$gt]=", "all[$ne]=1", "limit[$gt]=1"]) {
    const r = await s.call("GET", `/api/gallery?${qs}`);
    assert.ok(r.status === 200 || r.status === 400, `${qs} -> ${r.status}`);
  }
  assert.equal(s.fakeDb.state.seenOperators, before, "an operator object reached the data layer");
});

test("query validation: bad limit / ids -> 400, limit capped, pagination metadata", async () => {
  assert.equal((await s.call("GET", "/api/services?limit=abc")).status, 400);
  assert.equal((await s.call("GET", "/api/services?limit=0")).status, 400);
  assert.equal((await s.call("GET", "/api/services?limit=100000")).status, 400);
  assert.equal((await s.call("GET", "/api/services?page=-1")).status, 400);
  assert.equal((await s.call("GET", "/api/gallery?service=nope")).status, 400);
  assert.equal((await s.call("GET", "/api/services?category=a&category=b")).status, 400); // parameter pollution
  await create({ title: "P1" }); await create({ title: "P2" });
  const r = await s.call("GET", "/api/services?limit=1&page=2");
  assert.equal(r.status, 200);
  assert.equal(r.json.count, 1);
  assert.ok(r.json.total >= 2 && r.json.pages === r.json.total && r.json.page === 2);
});

test("gallery filtering by a valid id works", async () => {
  const svc = (await create({ title: "For Gallery" })).json.data;
  await s.call("POST", "/api/gallery", { token, body: { title: "G1", image: "/uploads/a.jpg", service: svc._id } });
  await s.call("POST", "/api/gallery", { token, body: { title: "G2", image: "/uploads/b.jpg" } });
  const r = await s.call("GET", `/api/gallery?service=${svc._id}`);
  assert.deepEqual(r.json.data.map((x) => x.title), ["G1"]);
});

// ==================================================================== ADMIN WRITES
test("writes: no token / bad token -> 401", async () => {
  assert.equal((await s.call("POST", "/api/services", { body: { title: "x" } })).status, 401);
  assert.equal((await s.call("PUT", `/api/services/${OID}`, { body: { title: "x" } })).status, 401);
  assert.equal((await s.call("DELETE", `/api/services/${OID}`)).status, 401);
  assert.equal((await s.call("POST", "/api/services", { token: "x.y.z", body: { title: "x" } })).status, 401);
});

test("create: validation errors list each field; unknown fields and mass-assignment are ignored", async () => {
  const bad = await create({ title: "", image: "javascript:alert(1)", relatedEquipment: ["nope"], published: "maybe" });
  assert.equal(bad.status, 400);
  const fields = bad.json.errors.map((e) => e.field);
  for (const f of ["title", "image", "published"]) assert.ok(fields.includes(f), f);
  assert.ok(fields.some((f) => f.startsWith("relatedEquipment")));

  const ok = await create({ title: "Mass Assign", slug: "hacked-slug", _id: OID, createdBy: OID, role: "superadmin", $set: { x: 1 }, "a.b": 1 });
  assert.equal(ok.status, 201);
  assert.notEqual(ok.json.data.slug, "hacked-slug");
  assert.equal(ok.json.data.slug, "mass-assign");
  assert.notEqual(ok.json.data._id, OID);
  assert.equal(ok.json.data.role, undefined);
  assert.equal(ok.json.data.createdBy, undefined); // hidden from output
});

test("create: two items with the same title get unique slugs; Bangla titles get real slugs", async () => {
  const a = (await create({ title: "Same Title" })).json.data.slug;
  const b = (await create({ title: "Same Title" })).json.data.slug;
  assert.equal(a, "same-title");
  assert.equal(b, "same-title-2");
  const bn = (await create({ title: "এক্স-রে পরীক্ষা" })).json.data.slug;
  assert.ok(bn.length > 3 && !bn.startsWith("service-"));
});

test("create: stored text is neutralised against stored XSS", async () => {
  const r = await create({ title: "<img src=x onerror=alert(1)>", shortDescription: "<script>alert(1)</script>" });
  assert.equal(r.status, 201);
  assert.ok(!r.json.data.title.includes("<img"));
  assert.ok(!r.json.data.shortDescription.includes("<script"));
});

test("create: relations must exist", async () => {
  const r = await create({ title: "Bad Relation", relatedEquipment: [OID] });
  assert.equal(r.status, 400);
  const eq = await s.call("POST", "/api/equipment", { token, body: { name: "Camera X" } });
  assert.equal(eq.status, 201);
  const ok = await create({ title: "Good Relation", relatedEquipment: [eq.json.data._id] });
  assert.equal(ok.status, 201);
  const five = await create({ title: "Too Many", relatedEquipment: [eq.json.data._id, "507f1f77bcf86cd799439012", "507f1f77bcf86cd799439013", "507f1f77bcf86cd799439014", "507f1f77bcf86cd799439015"] });
  assert.equal(five.status, 400);
});

test("update: partial update works, slug stays stable, invalid id 400, missing 404", async () => {
  const doc = (await create({ title: "Before Edit", shortDescription: "keep" })).json.data;
  const r = await s.call("PUT", `/api/services/${doc._id}`, { token, body: { title: "After Edit", slug: "evil", _id: OID } });
  assert.equal(r.status, 200);
  assert.equal(r.json.data.title, "After Edit");
  assert.equal(r.json.data.shortDescription, "keep");
  assert.equal(r.json.data.slug, doc.slug);
  assert.equal((await s.call("PUT", "/api/services/not-an-id", { token, body: { title: "x" } })).status, 400);
  assert.equal((await s.call("PUT", `/api/services/${OID}`, { token, body: { title: "x" } })).status, 404);
  assert.equal((await s.call("PUT", `/api/services/${doc._id}`, { token, body: { title: "" } })).status, 400);
});

test("update: an admin form re-submitting a full item (with ids and timestamps) still works", async () => {
  const doc = (await create({ title: "Round Trip", workingProcess: [{ title: "Step", description: "Do" }], features: ["a"] })).json.data;
  const asAdmin = (await s.call("GET", "/api/services?all=true", { token })).json.data.find((x) => x._id === doc._id);
  const { _id, createdAt, updatedAt, __v, slug, ...rest } = asAdmin; // eslint-disable-line no-unused-vars
  const r = await s.call("PUT", `/api/services/${doc._id}`, { token, body: { ...rest, shortDescription: "changed" } });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.equal(r.json.data.shortDescription, "changed");
});

test("roles: editor can create/edit but NOT delete; admin can delete; delete is audited with a full snapshot", async () => {
  const doc = (await create({ title: "Editor Made" }, editorToken)).json.data;
  assert.equal((await s.call("PUT", `/api/services/${doc._id}`, { token: editorToken, body: { title: "Editor Edited" } })).status, 200);
  const denied = await s.call("DELETE", `/api/services/${doc._id}`, { token: editorToken });
  assert.equal(denied.status, 403);
  const ok = await s.call("DELETE", `/api/services/${doc._id}`, { token });
  assert.equal(ok.status, 200);
  assert.equal((await s.call("GET", `/api/services/${doc.slug}`)).status, 404);
  await new Promise((r) => setTimeout(r, 20));
  const entry = s.fakeDb.state.audits.find((a) => a.action === "services.delete" && a.resourceId === doc._id);
  assert.ok(entry, "delete was audited");
  assert.equal(entry.snapshot.title, "Editor Edited");
  assert.equal(entry.actor.email, ADMIN.email);
  assert.ok(s.fakeDb.state.audits.some((a) => a.action === "services.create"));
});

test("other resources: equipment, projects, training, gallery enforce their own schemas", async () => {
  assert.equal((await s.call("POST", "/api/projects", { token, body: {} })).status, 400);
  assert.equal((await s.call("POST", "/api/training", { token, body: { title: "Course", image: "/uploads/a.png" } })).status, 201);
  assert.equal((await s.call("POST", "/api/gallery", { token, body: { title: "No image", image: "" } })).status, 400);
  assert.equal((await s.call("POST", "/api/gallery", { token, body: { title: "x", image: "/uploads/a.png", date: "garbage" } })).status, 400);
  const p = await s.call("POST", "/api/projects", { token, body: { projectName: "Pipeline X", images: ["/uploads/1.jpg", "/uploads/2.jpg"], clientName: "ACME" } });
  assert.equal(p.status, 201);
  const list = (await s.call("GET", "/api/projects")).json.data.find((x) => x.projectName === "Pipeline X");
  assert.deepEqual(list.images, ["/uploads/1.jpg"]); // cards only get the first image
  const detail = (await s.call("GET", `/api/projects/${p.json.data._id}`)).json.data;
  assert.equal(detail.images.length, 2);
});

// ======================================================================= CONTACT
const contactBody = (over = {}) => ({
  firstName: "Rahim", lastName: "Uddin", email: "rahim@example.com", phone: "+880 1712-519316",
  companyName: "ACME Ltd", jobTitle: "Engineer", district: "Dhaka", industry: "Oil & Gas", topic: "NDT Services",
  message: "We need ultrasonic testing for a pipeline.", ...over,
});

test("contact: valid message is stored, answered with 201 immediately; bad input is rejected", async () => {
  const ip = "203.0.113.5";
  const ok = await s.call("POST", "/api/contact", { ip, body: contactBody() });
  assert.equal(ok.status, 201);
  assert.equal(ok.json.success, true);
  await new Promise((r) => setTimeout(r, 50));
  const stored = s.fakeDb.storeOf(require("../src/models/Contact"));
  assert.equal(stored.length >= 1, true);
  assert.equal(stored[0].emailStatus, "skipped"); // SMTP not configured in tests
  assert.equal(stored[0].ip, ip);
  const bads = [contactBody({ email: "nope" }), contactBody({ email: "a@b.com\r\nBcc: spy@evil.com" }), contactBody({ message: "" }), contactBody({ phone: "<script>" }), contactBody({ firstName: "x".repeat(500) }), { firstName: "only" }];
  for (const [i, bad] of bads.entries()) {
    assert.equal((await s.call("POST", "/api/contact", { ip: `203.0.114.${i + 1}`, body: bad })).status, 400, JSON.stringify(bad).slice(0, 60));
  }
});

test("contact: honeypot bots get a fake success and nothing is stored; HTML in message is neutralised", async () => {
  const store = s.fakeDb.storeOf(require("../src/models/Contact"));
  const before = store.length;
  const bot = await s.call("POST", "/api/contact", { ip: "203.0.113.7", body: contactBody({ website: "http://spam.example" }) });
  assert.equal(bot.status, 201);
  assert.equal(store.length, before);
  await s.call("POST", "/api/contact", { ip: "203.0.113.8", body: contactBody({ message: "<script>alert(1)</script> hello" }) });
  assert.ok(!store[store.length - 1].message.includes("<script"));
});

test("contact: rate limited to 5 per hour per IP; other IPs unaffected", async () => {
  const ip = "198.51.100.77";
  const codes = [];
  for (let i = 0; i < 7; i++) codes.push((await s.call("POST", "/api/contact", { ip, body: contactBody() })).status);
  assert.deepEqual(codes, [201, 201, 201, 201, 201, 429, 429]);
  assert.equal((await s.call("POST", "/api/contact", { ip: "198.51.100.78", body: contactBody() })).status, 201);
});

test("contact: reading stored messages requires an admin (not an editor, not the public)", async () => {
  assert.equal((await s.call("GET", "/api/contact")).status, 401);
  assert.equal((await s.call("GET", "/api/contact", { token: editorToken })).status, 403);
  const r = await s.call("GET", "/api/contact", { token });
  assert.equal(r.status, 200);
  assert.ok(r.json.total >= 1);
});

// ===================================================== BROWSER SECURITY / PLUMBING
test("CORS: unknown website -> 403 JSON; allowed website gets headers; preflight works", async () => {
  const evil = await s.call("GET", "/api/services", { headers: { Origin: "https://evil.example" } });
  assert.equal(evil.status, 403);
  assert.equal(evil.headers.get("access-control-allow-origin"), null);
  assert.equal(evil.json.success, false);
  const good = await s.call("GET", "/api/services", { headers: { Origin: "https://site.example" } });
  assert.equal(good.status, 200);
  assert.equal(good.headers.get("access-control-allow-origin"), "https://site.example");
  assert.equal(good.headers.get("access-control-allow-credentials"), "true");
  const pre = await s.call("OPTIONS", "/api/services", { headers: { Origin: "https://site.example", "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "authorization,content-type" } });
  assert.equal(pre.status, 204);
  assert.match(pre.headers.get("access-control-allow-headers"), /authorization/i);
  assert.equal((await s.call("GET", "/api/services", { headers: { Origin: "https://site.example.evil.com" } })).status, 403); // suffix trick
  assert.equal((await s.call("GET", "/api/services", { headers: { Origin: "null" } })).status, 403);
});

test("security headers and request ids", async () => {
  const r = await s.call("GET", "/api/services", { headers: { "X-Request-Id": "abc-12345678" } });
  assert.equal(r.headers.get("x-powered-by"), null);
  assert.equal(r.headers.get("x-content-type-options"), "nosniff");
  assert.ok(r.headers.get("strict-transport-security"));
  assert.equal(r.headers.get("x-request-id"), "abc-12345678");
  const evilId = await s.call("GET", "/api/services", { headers: { "X-Request-Id": "bad id\twith spaces" } });
  assert.notEqual(evilId.headers.get("x-request-id"), "bad id\twith spaces");
});

test("errors: malformed JSON 400, oversized body 413, unknown route 404 - always JSON, never a stack trace", async () => {
  const badJson = await s.call("POST", "/api/auth/login", { raw: "{not json", headers: { "Content-Type": "application/json" } });
  assert.equal(badJson.status, 400);
  assert.equal(badJson.json.code, "BAD_JSON");
  const big = await s.call("POST", "/api/contact", { raw: JSON.stringify({ message: "x".repeat(300 * 1024) }), headers: { "Content-Type": "application/json" } });
  assert.equal(big.status, 413);
  const nf = await s.call("GET", "/api/definitely/not/here");
  assert.equal(nf.status, 404);
  assert.equal(nf.json.success, false);
  for (const r of [badJson, big, nf]) assert.ok(!/node_modules|at \w+ \(|\.js:\d+/.test(r.text), "stack trace leaked");
  assert.equal((await s.call("GET", "/")).status, 200);
  assert.equal((await s.call("GET", "/.env")).status, 404);
});

test("versioned alias /api/v1 serves the same API", async () => {
  assert.equal((await s.call("GET", "/api/v1/services")).status, 200);
  assert.equal((await s.call("POST", "/api/v1/auth/login", { body: ADMIN })).status, 200);
});

test("health: liveness answers without auth or database", async () => {
  const r = await s.call("GET", "/health");
  assert.equal(r.status, 200);
  assert.equal(r.json.status, "ok");
});

test("compression: gzip and brotli for big JSON, small responses untouched", async () => {
  for (let i = 0; i < 12; i++) await create({ title: `Compression filler ${i}`, shortDescription: "lorem ipsum dolor sit amet ".repeat(15) });
  const fetchRaw = (path, enc) =>
    new Promise((resolve, reject) => {
      const u = new URL(s.base + path);
      http.get({ host: u.hostname, port: u.port, path, headers: { "Accept-Encoding": enc, "X-Forwarded-For": "10.9.9.9" } }, (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => resolve({ res, body: Buffer.concat(chunks) }));
      }).on("error", reject);
    });
  const gz = await fetchRaw("/api/services?limit=100", "gzip");
  assert.equal(gz.res.headers["content-encoding"], "gzip");
  assert.match(gz.res.headers.vary, /Accept-Encoding/i);
  const plain = JSON.parse(zlib.gunzipSync(gz.body).toString());
  assert.equal(plain.success, true);
  assert.ok(gz.body.length < JSON.stringify(plain).length / 2, "gzip should shrink repetitive JSON");
  const br = await fetchRaw("/api/services?limit=100", "br, gzip");
  assert.equal(br.res.headers["content-encoding"], "br");
  assert.equal(JSON.parse(zlib.brotliDecompressSync(br.body).toString()).success, true);
  const small = await fetchRaw("/health", "gzip");
  assert.equal(small.res.headers["content-encoding"], undefined);
  const none = await fetchRaw("/api/services?limit=100", "identity");
  assert.equal(none.res.headers["content-encoding"], undefined);
});

test("every authenticated response is marked no-store", async () => {
  const r = await s.call("GET", "/api/auth/me", { token });
  assert.equal(r.headers.get("cache-control"), "no-store");
});
