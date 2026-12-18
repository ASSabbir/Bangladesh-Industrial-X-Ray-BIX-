"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { start, ADMIN } = require("./helpers/server");

let s;
let token;
let editorToken;
const DIR = process.env.UPLOAD_DIR;

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 1)]);
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 2)]);

/** Builds a multipart/form-data body by hand (no extra dependency needed). */
function multipart(parts) {
  const boundary = "----bixtest" + Math.random().toString(16).slice(2);
  const chunks = [];
  for (const p of parts) {
    chunks.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${p.field}"; filename="${p.filename}"\r\nContent-Type: ${p.type || "image/png"}\r\n\r\n`));
    chunks.push(p.data, Buffer.from("\r\n"));
  }
  chunks.push(Buffer.from(`--${boundary}--\r\n`));
  return { body: Buffer.concat(chunks), headers: { "Content-Type": `multipart/form-data; boundary=${boundary}` } };
}
const upload = (path_, parts, tok = token, ip) => {
  const m = multipart(parts);
  return s.call("POST", path_, { raw: m.body, headers: m.headers, token: tok, ip });
};
const filesOnDisk = () => (fs.existsSync(DIR) ? fs.readdirSync(DIR) : []);

test.before(async () => {
  s = await start();
  await s.createAdmin();
  await s.createAdmin({ email: "editor@bixndt.com", role: "editor" });
  token = (await s.login()).json.token;
  editorToken = (await s.login({ email: "editor@bixndt.com", password: ADMIN.password })).json.token;
});
test.after(async () => {
  await s.close();
  fs.rmSync(DIR, { recursive: true, force: true });
});

test("upload: requires login", async () => {
  assert.equal((await upload("/api/upload", [{ field: "image", filename: "a.png", data: PNG }], null)).status, 401);
  assert.equal(filesOnDisk().length, 0);
});

test("upload: a real PNG is stored under a random name with the DETECTED extension", async () => {
  const r = await upload("/api/upload", [{ field: "image", filename: "../../evil.php", type: "application/x-php", data: PNG }]);
  assert.equal(r.status, 201, r.text);
  assert.match(r.json.filename, /^\d+-[a-f0-9]{16}\.png$/);
  assert.equal(r.json.url, `/uploads/${r.json.filename}`);
  assert.deepEqual(fs.readFileSync(path.join(DIR, r.json.filename)), PNG);
  assert.equal(filesOnDisk().length, 1);
});

test("upload: disguised files are refused (SVG, HTML, script, empty, wrong field)", async () => {
  const before = filesOnDisk().length;
  const cases = [
    { filename: "x.png", type: "image/png", data: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>   ') },
    { filename: "x.svg", type: "image/svg+xml", data: Buffer.from("<svg onload=alert(1)></svg>          ") },
    { filename: "x.jpg", type: "image/jpeg", data: Buffer.from("<html><script>alert(1)</script></html>") },
    { filename: "x.jpg", type: "image/jpeg", data: Buffer.from("<?php system($_GET['c']); ?>          ") },
    { filename: "x.png", type: "image/png", data: Buffer.alloc(3) },
  ];
  for (const c of cases) assert.equal((await upload("/api/upload", [{ field: "image", ...c }])).status, 400, c.filename);
  assert.equal((await upload("/api/upload", [{ field: "wrongfield", filename: "a.png", data: PNG }])).status, 400);
  assert.equal(filesOnDisk().length, before, "nothing may be written for rejected uploads");
});

test("upload: too-large files -> 413", async () => {
  const big = Buffer.concat([PNG, Buffer.alloc(6 * 1024 * 1024)]);
  const r = await upload("/api/upload", [{ field: "image", filename: "big.png", data: big }]);
  assert.equal(r.status, 413);
});

test("upload multiple: one bad file means NOTHING from the batch is stored", async () => {
  const before = filesOnDisk().length;
  const bad = await upload("/api/upload/multiple", [
    { field: "images", filename: "ok.png", data: PNG },
    { field: "images", filename: "bad.png", data: Buffer.from("<script>alert(1)</script>      ") },
  ]);
  assert.equal(bad.status, 400);
  assert.equal(filesOnDisk().length, before);
  const good = await upload("/api/upload/multiple", [{ field: "images", filename: "a.png", data: PNG }, { field: "images", filename: "b.jpg", type: "image/jpeg", data: JPG }]);
  assert.equal(good.status, 201);
  assert.equal(good.json.urls.length, 2);
  assert.equal(filesOnDisk().length, before + 2);
});

test("serving: images get long cache + nosniff + locked-down CSP; non-image files are never served", async () => {
  const up = await upload("/api/upload", [{ field: "image", filename: "a.jpg", type: "image/jpeg", data: JPG }]);
  const r = await s.call("GET", up.json.url);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("content-type"), "image/jpeg");
  assert.match(r.headers.get("cache-control"), /max-age=2592000.*immutable/);
  assert.equal(r.headers.get("x-content-type-options"), "nosniff");
  assert.match(r.headers.get("content-security-policy"), /default-src 'none'/);
  assert.equal(r.headers.get("cross-origin-resource-policy"), "cross-origin");
  // Files that were uploaded by an OLD version (or dropped in by hand) are still not served unless they are real image types.
  fs.writeFileSync(path.join(DIR, "old-upload.svg"), "<svg onload=alert(1)/>");
  fs.writeFileSync(path.join(DIR, "page.html"), "<script>alert(1)</script>");
  fs.writeFileSync(path.join(DIR, ".htaccess"), "x");
  for (const f of ["old-upload.svg", "page.html", ".htaccess", "..%2f..%2fpackage.json", "%2e%2e/%2e%2e/package.json"]) {
    const x = await s.call("GET", `/uploads/${f}`);
    assert.ok(x.status === 404 || x.status === 400 || x.status === 403, `${f} -> ${x.status}`);
    assert.ok(!x.text.includes("alert(1)") && !x.text.includes('"name": "bix-backend"'));
  }
});

test("delete: editor forbidden, traversal / odd names refused, admin can delete, then 404", async () => {
  const up = await upload("/api/upload", [{ field: "image", filename: "a.png", data: PNG }]);
  const name = up.json.filename;
  assert.equal((await s.call("DELETE", `/api/upload/${name}`, { token: editorToken })).status, 403);
  assert.equal((await s.call("DELETE", `/api/upload/${name}`)).status, 401);
  for (const bad of ["..%2F..%2Fpackage.json", "%2e%2e%2fpackage.json", "a.php", "x.svg", ".env", "a%00.png", "x".repeat(200) + ".png"]) {
    const r = await s.call("DELETE", `/api/upload/${bad}`, { token });
    assert.ok([400, 404].includes(r.status), `${bad} -> ${r.status}`);
  }
  assert.ok(fs.existsSync(path.join(DIR, name)));
  assert.equal((await s.call("DELETE", `/api/upload/${name}`, { token })).status, 200);
  assert.equal(fs.existsSync(path.join(DIR, name)), false);
  assert.equal((await s.call("DELETE", `/api/upload/${name}`, { token })).status, 404);
  assert.ok(fs.existsSync(path.resolve(__dirname, "../package.json")), "files outside the upload folder are untouched");
});
