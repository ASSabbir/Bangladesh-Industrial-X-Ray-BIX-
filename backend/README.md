# BIX Backend v2

Hardened, fast REST API for the Bangladesh Industrial X-Ray website.
Node 18.17+ · Express 4 · MongoDB (Mongoose 8). Same URLs and response shapes as before, so the current website keeps working.

---------------------------------------------------------------------------

## 1. Run it (5 steps)

```bash
npm install
cp .env.example .env          # then open .env and fill it in (copy your OLD .env values over)
npm run gen-secret            # prints a strong JWT secret -> paste into JWT_SECRET
npm run admin:create          # creates the admin from ADMIN_EMAIL / ADMIN_PASSWORD
npm start                     # production      (npm run dev = auto-restart while coding)
```

Check that everything works against your **real** database (creates and removes one temporary item, sends no e-mail):

```bash
npm run smoke                              # tests http://localhost:5000
npm run smoke -- https://api.yourdomain.com
```

The server refuses to start (with a readable list of what is wrong) if `.env` is incomplete, for example a missing or short `JWT_SECRET`.

### Things that will surprise you the first time

| You will see | Why / what to do |
|---|---|
| Everyone is logged out after the update | Tokens changed format. Log in once again. |
| `npm run seed` says "Refusing to seed" | Your `.env` has `NODE_ENV=production`; seeding **deletes content**, so it needs `npm run seed -- --force`. |
| The site on `localhost:5173` gets "origin not allowed" | `NODE_ENV=production` blocks localhost. Add `CORS_ALLOW_LOCALHOST=true` to your **local** `.env` only. |
| Admin password rejected | New rule: 10+ characters with a letter and a number (`ChangeMe123!` is fine). |
| Old uploaded `.svg` files no longer show | SVG can contain scripts, so it is never served. Re-upload as PNG/JPG/WEBP. |
| `SMTP_PORT` warning | Your old value had text after the number (`465 (SSL) or 587`). It is read as 465 now; clean the line when convenient. |

---------------------------------------------------------------------------

## 2. Deploy on your VPS (recommended)

```bash
npm install -g pm2
pm2 start server.js --name bix-api       # keep ONE instance (see "Scaling")
pm2 save && pm2 startup
```

nginx in front (HTTPS via `certbot --nginx`):

```nginx
server {
  server_name api.yourdomain.com;
  client_max_body_size 30m;

  location / {
    proxy_pass http://127.0.0.1:5000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
  # Optional but fastest: let nginx serve the images directly (images only).
  location ~* ^/uploads/(.+\.(?:jpg|jpeg|png|gif|webp))$ {
    alias /var/www/bix/uploads/$1;        # = UPLOAD_DIR
    expires 30d;
    add_header Cache-Control "public, immutable";
    add_header X-Content-Type-Options nosniff;
    add_header Cross-Origin-Resource-Policy cross-origin;
  }
}
```

Set `TRUST_PROXY=1` (one proxy: nginx). If Cloudflare sits in front of nginx use `2`. Never set it higher than the real number of proxies, or visitors can fake their IP and dodge rate limits.

**Cookies:** if the website and API share a site (`yourdomain.com` + `api.yourdomain.com`) use `COOKIE_SAMESITE=lax`. If they are on different sites (for example `*.vercel.app` + your domain) use `none` (+ `COOKIE_SECURE=true`); some browsers block such cookies, so same-site is more reliable.

**Images on your images subdomain:** set `PUBLIC_UPLOAD_BASE_URL=https://img.yourdomain.com` and `UPLOAD_DIR` to the folder that subdomain serves. New uploads then return full URLs on that domain.

**Backups** (daily, keep 14 days):

```bash
0 3 * * * mongodump --uri="$MONGO_URI" --gzip --archive=/var/backups/bix-$(date +\%F).gz && find /var/backups -name 'bix-*.gz' -mtime +14 -delete
```

**Vercel** still works (`api/index.js`), but its disk is read-only, so image upload is disabled there (the API says so clearly). Keep Vercel for the site and run the API on the VPS.

---------------------------------------------------------------------------

## 3. Project structure

```
server.js              start (VPS): connect, build indexes, listen, graceful shutdown
api/index.js           start (Vercel)
src/
  config/              env validation (refuses weak/missing settings), database
  core/                logger (redacting), errors, validator, cache, slug, audit
  middleware/          auth+roles, cors, rate limits, sanitize, compress, errors, request id
  models/              Admin Service Equipment Gallery Project Training Contact AuditLog
  modules/             auth  services  equipment  gallery  projects  training
                       contact  upload  health   (+ crud/ : the one shared, tested CRUD engine)
scripts/               seed, create-admin, smoke, gen-secret
tests/                 71 automated tests (npm test)
```

## 4. API (unchanged URLs; also available under `/api/v1`)

| Public | |
|---|---|
| `GET /api/{services,equipment,gallery,projects,training}` | published items, card fields, cached. `?limit=&page=` for pages; gallery also `?category= &service= &equipment= &project=` |
| `GET /api/{services,equipment}/:slug` · `GET /api/{gallery,projects,training}/:id` | one published item with related items |
| `POST /api/contact` | contact form (stored first, e-mailed in the background) |
| `POST /api/auth/login` · `/refresh` · `/logout` | sign in / silent renewal / sign out everywhere |

| Admin (token) | |
|---|---|
| `GET /api/<resource>?all=true`, `GET /api/<resource>/:id-or-slug` | include drafts |
| `POST` · `PUT /:id` | editor, admin, superadmin |
| `DELETE /:id`, `DELETE /api/upload/:file` | admin, superadmin |
| `POST /api/upload`, `/upload/multiple` | editor and up |
| `GET /api/auth/me` · `POST /api/auth/change-password` | |
| `GET /api/contact`, `PATCH /api/contact/:id {handled}` | admin: read stored messages |
| `GET /health` · `GET /health/ready` | monitoring (no auth) |

Roles: `editor` (create/edit) < `admin` (+delete, messages) < `superadmin`. Existing admins count as `admin`. Create others with `npm run admin:create -- --role editor` after changing `ADMIN_EMAIL`.

## 5. Every issue from the audit, and what was done

### Security
| # | Issue | Fix |
|---|---|---|
| 1 | Public demo login | **Left untouched on purpose (you will remove it after testing).** Remember: it logs in with your real admin password. |
| 2 | NoSQL injection in gallery filters | 4 layers: simple query parser, key sanitizer, strict validator (ObjectId/strings only), `sanitizeFilter`. Verified by a test that fails when the layers are removed. |
| 3 | Drafts public via `?all=true` / detail routes | `all=true` needs a token (401 otherwise); drafts return 404 to the public; related items are filtered to published. |
| 4 | No brute-force protection | 5 failed tries / 15 min per IP+e-mail, 20 / IP, account lock after 5 failures (15 min), all logged. |
| 5 | SVG upload = stored XSS | SVG rejected and never served; serving restricted to jpg/png/gif/webp with `nosniff` + CSP. |
| 6 | Seed wipes database | Refuses in production without `--force`; never touches admins/messages/audit. |
| 7 | Hardcoded seed password | No fallback; password must come from `.env` and pass the policy. |
| 8 | No input validation | Allowlist schema on every write: types, sizes, URLs, ids, dates; unknown fields dropped; HTML tag openers neutralised. |
| 9 | Fake file types | Real file content (magic bytes) decides type and extension; random file names; no overwrite. *(Images are not re-encoded: that needs `sharp`, and you said images are processed elsewhere.)* |
| 10 | Contact form abuse | 5 / hour / IP, honeypot, optional Cloudflare Turnstile, stored in DB, background e-mail with retries, SMTP timeouts. |
| 11 | HTML injection in e-mail | Everything HTML-escaped; subject/reply-to stripped of line breaks; e-mail address validated. |
| 12 | Weak JWT | Secret ≥ 32 chars enforced, HS256 pinned, issuer/audience checked, 2 h access token + 7 d httpOnly refresh cookie, versioned so logout / password change revoke everything. |
| 13 | Token in localStorage | Backend side done (refresh cookie). Frontend part is optional: see `docs/FRONTEND_CHANGES.md`. |
| 14 | Login timing leak | Always runs a bcrypt compare; identical response for unknown user / wrong password. |
| 15 | Object login input → 500 | Validated → clean 400. |
| 16 | No roles / audit | Roles (editor/admin/superadmin) and an audit log (who, what, IP; deletes keep a full snapshot). Auto-expires after 180 days. |
| 17-18 | Error leaks / wrong codes | One error handler: correct 400/401/403/404/409/413/429/503, generic 500 text, request id for support, details only in private logs. |
| 19-20 | bcrypt 10 / no policy | Cost 12 (old hashes upgraded automatically at next login); 10+ chars with letter + number. |
| 21 | CORS | Comma-separated allowlist, exact match (no suffix tricks), clean 403 + log for unknown sites. |
| 22 | 10 MB JSON | 256 KB. |
| 23 | No trust proxy | `TRUST_PROXY` setting. |
| 24 | Rate-limit memory per instance | Correct for one VPS process; see Scaling for several servers. |
| 25 | Old multer | `multer` 2.x. |
| 26 | No env validation | Validated at boot with readable errors. |
| 27 | PII in logs | Messages are never logged; passwords/tokens/DB credentials are redacted everywhere. |
| 28 | Dangling references | Deleting an item cleans references in other collections. |
| 29 | Mass assignment | Only schema fields pass; `slug`, `_id`, timestamps, owners cannot be set. |
| 30 | Bangla slugs / duplicates | Unicode slugs, automatic `-2`, `-3` suffixes, stable on edit. |
| 31 | Secrets in zip | **Your action:** rotate Mongo password, JWT secret and SMTP password if the old zips were shared. This package contains no `.env`. |

### Speed
| # | Issue | Fix |
|---|---|---|
| 1-2 | No lean / full documents | `.lean()` everywhere; public lists return only card fields (project cards only the first image). |
| 3 | No pagination | `?limit=&page=` with totals (hard cap 500). Without them the full list is still returned, so nothing breaks. |
| 4 | No indexes | Compound indexes for published+newest, category, gallery relations; built at startup. |
| 5 | No caching | In-memory cache (60 s, auto-cleared on every admin save) + `Cache-Control` / `ETag` for browsers and CDNs. Repeat requests cost **zero** database queries. |
| 6 | No compression | Brotli/gzip for JSON. |
| 7 | Images | 30-day immutable cache headers; or let nginx serve `/uploads` (config above). |
| 8 | DB check before everything | Cheap checks first (CORS, rate limit, body size), database last; health route skips it. |
| 9 | Pool defaults | Pool size by environment; timeouts set; connect + index build before accepting traffic. |
| 11 | Heavy detail page | Related items populated with only the fields the page needs. |
| 12-13 | Slow contact request | Saved, answered instantly, e-mail sent in the background; SMTP timeouts. |
| 14 | `morgan("dev")` | Structured JSON log with request id, status, time; query strings never logged. |
| 10 | Region distance | Not code: put the API (VPS) in the same region as your Atlas cluster. |

### Structure
A **module layout** with one shared, tested CRUD engine instead of five copy-pasted route files, `asyncHandler`, `/health` + `/health/ready`, graceful shutdown, request ids, `/api/v1` alias, stored contact messages, 71 automated tests, smoke script, all settings documented in `.env.example`.

## 6. Security logging

Every attack-shaped event is written to the log as `SECURITY <event>` with IP and request id: `login_failed`, `account_locked`, `rate_limited`, `injection_attempt_blocked`, `cors_blocked`, `csrf_origin_blocked`, `forbidden_role`, `contact_honeypot_triggered`, `refresh_rejected`. Admin actions go to the `auditlogs` collection (and the log as `AUDIT ...`).

```bash
pm2 logs bix-api | grep SECURITY                       # live
# in mongosh:
db.auditlogs.find({ action: /^auth\./ }).sort({ createdAt: -1 }).limit(20)
db.auditlogs.find({ action: "services.delete" })        // includes the full deleted document in "snapshot"
```

Restore an accidentally deleted item: copy the `snapshot` document from its audit entry back into the collection.

## 7. Scaling

Rate-limit counters and the response cache live in process memory. That is exactly right for **one** server process (PM2 fork mode, as above). If you ever run several processes or servers, move the counters to Redis (`rate-limit-redis`) and drop the in-memory cache or add invalidation over Redis pub/sub, otherwise each process counts and caches separately.

## 8. Tests

```bash
npm test
```

Runs 71 tests without needing a database: unit tests (validator, config, passwords, upload signatures, cache, logger, errors) and full HTTP tests (auth attacks, injection, drafts, roles, validation, CORS, uploads, compression, production-mode error hiding). `npm run smoke` is the matching check against your real database.
