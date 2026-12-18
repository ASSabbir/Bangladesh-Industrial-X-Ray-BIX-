"use strict";

/**
 * One tested implementation of "public read + admin write" used by services,
 * equipment, gallery, projects and training.
 *
 * Public (no login):  GET /        published items, card fields only, cached
 *                     GET /:ident  one published item, relations populated, cached
 * Admin (token):      GET /?all=true, GET /:ident (drafts visible),
 *                     POST /, PUT /:id, DELETE /:id   -- validated, audited
 */
const express = require("express");
const asyncHandler = require("../../core/asyncHandler");
const { validate, v, OBJECT_ID } = require("../../core/validator");
const { badRequest, notFound, unauthorized } = require("../../core/errors");
const publicCache = require("../../core/publicCache");
const audit = require("../../core/audit");
const { optionalAuth, requireAuth, requireRole } = require("../../middleware/auth");
const { writeLimiter } = require("../../middleware/rateLimit");

const MAX_LIST = 500; // hard ceiling, even when the caller asks for more
const QUERY_TIMEOUT_MS = 8000;
const DETAIL_SELECT = "-__v -createdBy -updatedBy";
const SLUG = /^[\p{L}\p{N}][\p{L}\p{N}-]{0,119}$/u;

function createCrudRouter({
  name, // "services" (used for cache keys and audit actions)
  model,
  identity, // "slug" | "id": what public detail URLs use
  schema, // validator object schema used for create; update = schema.partial()
  listSelect, // projection for PUBLIC list cards
  detailPopulate = [], // [{ path, select }]
  filters = {}, // allowed query filters: { category: v.string(...) }
  refs = [], // [{ field, model: () => Model }] referenced ids must exist
  onDelete, // async (doc) => cleans references in other collections
}) {
  const router = express.Router();
  const createSchema = schema;
  const updateSchema = schema.partial();
  const listQuery = v.object({
    all: v.oneOf(["true", "false"]).optional(),
    limit: v.int({ min: 1, max: MAX_LIST }).optional(),
    page: v.int({ min: 1, max: 100000 }).optional(),
    ...filters,
  });

  const parseId = (value) => {
    if (typeof value !== "string" || !OBJECT_ID.test(value)) throw badRequest("Invalid id");
    return value.toLowerCase();
  };

  async function assertRefsExist(data) {
    for (const ref of refs) {
      const value = data[ref.field];
      if (value === undefined || value === null) continue;
      const ids = [...new Set(Array.isArray(value) ? value : [value])];
      if (ids.length === 0) continue;
      // eslint-disable-next-line no-await-in-loop
      const found = await ref.model().countDocuments({ _id: { $in: ids } }).maxTimeMS(QUERY_TIMEOUT_MS);
      if (found !== ids.length) throw badRequest(`"${ref.field}" refers to an item that does not exist`, [{ field: ref.field, message: "refers to an item that does not exist" }]);
    }
  }

  function sendCached(res, body) {
    res.set("Cache-Control", publicCache.header);
    res.status(200).type("application/json").send(body);
  }

  // ------------------------------------------------------------------ READ
  router.get(
    "/",
    optionalAuth,
    asyncHandler(async (req, res) => {
      const q = validate(listQuery, req.query);
      const wantsAll = q.all === "true";
      if (wantsAll && !req.admin) throw unauthorized("Not authorized, please sign in again"); // drafts are admin-only
      const isAdmin = wantsAll && Boolean(req.admin);

      const filter = isAdmin ? {} : { published: true };
      for (const key of Object.keys(filters)) {
        if (q[key] !== undefined && q[key] !== null && q[key] !== "") filter[key] = q[key];
      }
      const paged = q.limit !== undefined;
      const limit = q.limit ?? MAX_LIST;
      const page = q.page ?? 1;

      const cacheKey = isAdmin ? null : `${name}:list:${JSON.stringify([q.limit, q.page, ...Object.keys(filters).map((k) => q[k] ?? "")])}`;
      if (cacheKey) {
        const hit = publicCache.get(cacheKey);
        if (hit) return sendCached(res, hit);
      }

      let query = model
        .find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .select(isAdmin ? "-__v" : listSelect)
        .lean()
        .maxTimeMS(QUERY_TIMEOUT_MS);
      if (!isAdmin) query = query.setOptions({ sanitizeFilter: true });

      const [data, total] = await Promise.all([query, paged ? model.countDocuments(filter).maxTimeMS(QUERY_TIMEOUT_MS) : null]);

      const payload = { success: true, count: data.length, data };
      if (paged) Object.assign(payload, { total, page, pages: Math.max(1, Math.ceil(total / limit)) });

      if (isAdmin) {
        res.set("Cache-Control", "no-store");
        return res.json(payload);
      }
      const body = JSON.stringify(payload);
      publicCache.set(cacheKey, body);
      return sendCached(res, body);
    })
  );

  router.get(
    "/:ident",
    optionalAuth,
    asyncHandler(async (req, res) => {
      const ident = req.params.ident;
      let filter;
      if (identity === "slug") {
        if (typeof ident !== "string" || !SLUG.test(ident)) throw notFound(`${name} item not found`);
        filter = { slug: ident };
      } else {
        if (typeof ident !== "string" || !OBJECT_ID.test(ident)) throw notFound(`${name} item not found`);
        filter = { _id: ident.toLowerCase() };
      }

      const isAdmin = Boolean(req.admin);
      if (!isAdmin) filter.published = true;

      const cacheKey = isAdmin ? null : `${name}:item:${ident}`;
      if (cacheKey) {
        const hit = publicCache.get(cacheKey);
        if (hit) return sendCached(res, hit);
      }

      let query = model.findOne(filter).select(isAdmin ? "-__v" : DETAIL_SELECT).lean().maxTimeMS(QUERY_TIMEOUT_MS);
      if (!isAdmin) query = query.setOptions({ sanitizeFilter: true });
      for (const pop of detailPopulate) {
        // Visitors only ever see PUBLISHED related items.
        query = query.populate(isAdmin ? { path: pop.path, select: pop.select } : { path: pop.path, select: pop.select, match: { published: true } });
      }
      const item = await query;
      if (!item) throw notFound(`${name} item not found`);

      const payload = { success: true, data: item };
      if (isAdmin) {
        res.set("Cache-Control", "no-store");
        return res.json(payload);
      }
      const body = JSON.stringify(payload);
      publicCache.set(cacheKey, body);
      return sendCached(res, body);
    })
  );

  // ----------------------------------------------------------------- WRITE
  // Authentication is applied ONCE here for every write route below.
  router.use(requireAuth);

  router.post(
    "/",
    writeLimiter,
    requireRole("editor"),
    asyncHandler(async (req, res) => {
      const data = validate(createSchema, req.body);
      await assertRefsExist(data);
      const doc = await model.create({ ...data, createdBy: req.admin.id, updatedBy: req.admin.id });
      publicCache.clear();
      audit.record(req, { action: `${name}.create`, resource: name, resourceId: doc._id, meta: { fields: Object.keys(data) } });
      res.status(201).json({ success: true, data: doc.toJSON() });
    })
  );

  router.put(
    "/:id",
    writeLimiter,
    requireRole("editor"),
    asyncHandler(async (req, res) => {
      const id = parseId(req.params.id);
      const data = validate(updateSchema, req.body);
      await assertRefsExist(data);
      const doc = await model.findById(id).maxTimeMS(QUERY_TIMEOUT_MS);
      if (!doc) throw notFound(`${name} item not found`);
      doc.set(data);
      doc.updatedBy = req.admin.id;
      const changed = doc.modifiedPaths().filter((p) => p !== "updatedBy");
      await doc.save();
      publicCache.clear();
      audit.record(req, { action: `${name}.update`, resource: name, resourceId: doc._id, meta: { changed } });
      res.json({ success: true, data: doc.toJSON() });
    })
  );

  router.delete(
    "/:id",
    writeLimiter,
    requireRole("admin"), // editors can create and edit, but not delete
    asyncHandler(async (req, res) => {
      const id = parseId(req.params.id);
      const doc = await model.findByIdAndDelete(id).lean().maxTimeMS(QUERY_TIMEOUT_MS);
      if (!doc) throw notFound(`${name} item not found`);
      if (onDelete) await onDelete(doc); // remove dangling references elsewhere
      publicCache.clear();
      // The full document is kept in the audit log, so an accidental delete can be restored.
      audit.record(req, { action: `${name}.delete`, resource: name, resourceId: doc._id, snapshot: doc });
      res.json({ success: true, message: "Deleted" });
    })
  );

  return router;
}

module.exports = { createCrudRouter, MAX_LIST };
