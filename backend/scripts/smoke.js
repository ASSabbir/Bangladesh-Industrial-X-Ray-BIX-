"use strict";

/**
 * Live smoke test against a RUNNING server and your REAL database.
 *
 *   npm start                                   (in one terminal)
 *   npm run smoke                               (checks http://localhost:PORT)
 *   npm run smoke -- https://api.yourdomain.com (checks a deployed server)
 *
 * Logs in with ADMIN_EMAIL / ADMIN_PASSWORD from .env, creates ONE temporary
 * "SMOKE TEST" service, edits it, reads it back and deletes it again.
 * It sends no e-mails and leaves no data behind.
 */
const config = require("../src/config");

const base = (process.argv[2] || `http://localhost:${config.port}`).replace(/\/+$/, "");
const results = [];
let token;
let createdId;

async function call(method, path, { body, auth } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (auth && token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(base + path, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15000) });
  let json = null;
  try { json = await res.json(); } catch { /* not JSON */ }
  return { status: res.status, json, headers: res.headers };
}

async function check(name, fn) {
  const started = Date.now();
  try {
    const detail = await fn();
    results.push({ name, ok: true, ms: Date.now() - started, detail });
  } catch (err) {
    results.push({ name, ok: false, ms: Date.now() - started, detail: err.message });
  }
}
const expect = (cond, msg) => { if (!cond) throw new Error(msg); };

(async () => {
  console.log(`Smoke testing ${base}\n`);

  await check("health: liveness", async () => { const r = await call("GET", "/health"); expect(r.status === 200, `status ${r.status}`); });
  await check("health: database ready", async () => { const r = await call("GET", "/health/ready"); expect(r.status === 200, `status ${r.status} (is MONGO_URI right / Atlas IP allowed?)`); });
  await check("public: GET /api/services", async () => {
    const r = await call("GET", "/api/services");
    expect(r.status === 200 && Array.isArray(r.json.data), `status ${r.status}`);
    return `${r.json.count} services`;
  });
  await check("public: GET /api/equipment, /gallery, /projects, /training", async () => {
    for (const p of ["equipment", "gallery", "projects", "training"]) { const r = await call("GET", `/api/${p}`); expect(r.status === 200, `${p} -> ${r.status}`); }
  });
  await check("security: drafts hidden without login (?all=true -> 401)", async () => { const r = await call("GET", "/api/services?all=true"); expect(r.status === 401, `status ${r.status}`); });
  await check("security: operator injection in query is harmless", async () => {
    const r = await call("GET", "/api/gallery?category[$ne]=x&service[$gt]=");
    expect(r.status === 200 || r.status === 400, `status ${r.status}`);
  });
  await check("security: writes without login are refused", async () => { const r = await call("POST", "/api/services", { body: { title: "x" } }); expect(r.status === 401, `status ${r.status}`); });
  await check("security: unknown website origin is blocked", async () => {
    const res = await fetch(`${base}/api/services`, { headers: { Origin: "https://evil.example" } });
    expect(res.status === 403, `status ${res.status}`);
  });

  if (!config.admin.email || !config.admin.password) {
    results.push({ name: "admin flow", ok: false, ms: 0, detail: "ADMIN_EMAIL / ADMIN_PASSWORD missing in .env; skipped" });
  } else {
    await check("auth: login", async () => {
      const r = await call("POST", "/api/auth/login", { body: { email: config.admin.email, password: config.admin.password } });
      expect(r.status === 200 && r.json.token, `status ${r.status}: ${r.json && r.json.message} (run: npm run admin:create)`);
      token = r.json.token;
    });
    if (token) {
      await check("admin: create temporary service", async () => {
        const r = await call("POST", "/api/services", { auth: true, body: { title: "SMOKE TEST service", shortDescription: "temporary", published: true } });
        expect(r.status === 201, `status ${r.status}: ${r.json && r.json.message}`);
        createdId = r.json.data._id;
        return r.json.data.slug;
      });
      await check("admin: edit it", async () => {
        const r = await call("PUT", `/api/services/${createdId}`, { auth: true, body: { shortDescription: "edited" } });
        expect(r.status === 200 && r.json.data.shortDescription === "edited", `status ${r.status}`);
      });
      await check("public: new item is visible immediately (cache cleared)", async () => {
        const r = await call("GET", "/api/services");
        expect(r.json.data.some((s) => s._id === createdId), "not found in public list");
      });
      await check("admin: delete it", async () => {
        const r = await call("DELETE", `/api/services/${createdId}`, { auth: true });
        expect(r.status === 200, `status ${r.status}`);
        createdId = null;
      });
      await check("auth: logout revokes the token", async () => {
        await call("POST", "/api/auth/logout", { auth: true });
        const r = await call("GET", "/api/auth/me", { auth: true });
        expect(r.status === 401, `status ${r.status}`);
      });
    }
  }

  // Never leave the temporary item behind if a step failed halfway.
  if (createdId && token) await call("DELETE", `/api/services/${createdId}`, { auth: true }).catch(() => {});

  const width = Math.max(...results.map((r) => r.name.length));
  for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name.padEnd(width)}  ${String(r.ms).padStart(5)} ms  ${r.detail || ""}`);
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  process.exit(failed ? 1 : 0);
})();
