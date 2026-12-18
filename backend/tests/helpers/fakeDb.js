"use strict";

/**
 * In-memory stand-in for MongoDB, used ONLY by the tests. It patches the real
 * Mongoose models, so real schemas, validators and hooks still run; only the
 * network calls are replaced. Records every filter so tests can prove that
 * query operators never reach the database layer.
 */
const mongoose = require("mongoose");

const state = { stores: new Map(), audits: [], seenOperators: 0, queries: 0 };

class Q {
  constructor(exec) {
    this.exec = exec;
    this.opts = {};
    this.sel = null;
    this._sort = null;
    this._skip = 0;
    this._limit = Infinity;
    this.isLean = false;
    this.pops = [];
  }
  sort(s) { this._sort = s; return this; }
  skip(n) { this._skip = n; return this; }
  limit(n) { this._limit = n; return this; }
  select(s) { this.sel = s; return this; }
  lean() { this.isLean = true; return this; }
  maxTimeMS() { return this; }
  setOptions(o) { Object.assign(this.opts, o); return this; }
  populate(p) { this.pops.push(p); return this; }
  then(a, b) { state.queries++; return Promise.resolve().then(() => this.exec(this)).then(a, b); }
}

const isId = (v) => v instanceof mongoose.Types.ObjectId;

function matches(doc, filter) {
  for (const [k, v] of Object.entries(filter || {})) {
    if (v && typeof v === "object" && !isId(v) && !(v instanceof Date)) {
      if (Array.isArray(v.$in)) { if (!v.$in.map(String).includes(String(doc[k]))) return false; continue; }
      return false;
    }
    const dv = doc[k];
    if (Array.isArray(dv)) { if (!dv.map(String).includes(String(v))) return false; continue; }
    if (typeof v === "boolean" || typeof dv === "boolean") { if (dv !== v) return false; continue; }
    if (String(dv) !== String(v)) return false;
  }
  return true;
}

function project(doc, sel) {
  const out = { ...doc };
  if (typeof sel === "string") {
    sel.split(/\s+/).filter((f) => f.startsWith("-")).forEach((f) => delete out[f.slice(1)]);
    return out;
  }
  if (sel && typeof sel === "object") {
    const picked = { _id: doc._id };
    for (const [k, val] of Object.entries(sel)) {
      if (doc[k] === undefined) continue;
      picked[k] = val && val.$slice !== undefined ? doc[k].slice(0, val.$slice) : doc[k];
    }
    return picked;
  }
  return out;
}

function storeOf(Model) {
  if (!state.stores.has(Model.modelName)) state.stores.set(Model.modelName, []);
  return state.stores.get(Model.modelName);
}

function patchModel(Model) {
  const store = storeOf(Model);
  const find = (filter) => {
    // Inspect the filter itself (independent of what is in the store): any operator object other than our own $in is a leak.
    for (const val of Object.values(filter || {})) {
      if (val && typeof val === "object" && !isId(val) && !(val instanceof Date) && !Array.isArray(val.$in)) state.seenOperators++;
    }
    return store.filter((d) => matches(d, filter));
  };

  Model.find = (filter) =>
    new Q((q) => {
      let rows = find(filter);
      if (q._sort) rows = [...rows].sort((a, b) => (new Date(b.createdAt) - new Date(a.createdAt)) || String(b._id).localeCompare(String(a._id)));
      rows = rows.slice(q._skip, q._skip + (Number.isFinite(q._limit) ? q._limit : rows.length));
      return rows.map((d) => project(d, q.sel));
    });
  Model.findOne = (filter) => new Q((q) => { const d = find(filter)[0]; return d ? (q.isLean ? project(d, q.sel) : Model.hydrate({ ...d })) : null; });
  Model.findById = (id) => new Q((q) => { const d = store.find((x) => String(x._id) === String(id)); return d ? (q.isLean ? project(d, q.sel) : Model.hydrate({ ...d })) : null; });
  Model.findByIdAndDelete = (id) => new Q(() => { const i = store.findIndex((x) => String(x._id) === String(id)); return i < 0 ? null : store.splice(i, 1)[0]; });
  Model.countDocuments = (filter) => new Q(() => find(filter).length);
  Model.exists = async (filter) => (find(filter)[0] ? { _id: find(filter)[0]._id } : null);
  Model.updateMany = async () => ({ acknowledged: true });
  Model.updateOne = async (filter, update) => {
    const d = find(filter)[0];
    if (!d) return { matchedCount: 0 };
    for (const [k, v] of Object.entries(update.$inc || {})) d[k] = (d[k] || 0) + v;
    Object.assign(d, update.$set || {});
    for (const k of Object.keys(update.$unset || {})) delete d[k];
    return { matchedCount: 1 };
  };
  Model.create = async (data) => {
    const doc = new Model(data);
    await doc.validate();
    const plain = doc.toObject();
    plain.createdAt = new Date(Date.now() + store.length); // strictly increasing, deterministic order
    plain.updatedAt = plain.createdAt;
    store.push(plain);
    return Model.hydrate({ ...plain });
  };
  Model.prototype.save = async function save() {
    await this.validate();
    if (Model.modelName === "Admin" && this.isModified("password") && !/^\$2/.test(this.password)) {
      this.password = await require("../../src/modules/auth/password").hash(this.password);
    }
    const plain = this.toObject();
    const i = store.findIndex((x) => String(x._id) === String(this._id));
    if (i >= 0) store[i] = plain; else store.push(plain);
    return this;
  };
}

function install() {
  for (const name of ["Service", "Equipment", "Gallery", "Project", "Training", "Admin", "Contact"]) {
    patchModel(require(`../../src/models/${name}`));
  }
  const AuditLog = require("../../src/models/AuditLog");
  AuditLog.create = async (entry) => { state.audits.push(entry); return entry; };
  // No real database: pretend the connection is always ready.
  const db = require("../../src/config/db");
  db.connectDB = async () => ({});
  require.cache[require.resolve("../../src/config/db")].exports.connectDB = db.connectDB;
}

module.exports = { install, state, storeOf };
