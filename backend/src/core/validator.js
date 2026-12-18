"use strict";

/**
 * Small, dependency-free schema validator.
 *
 * Philosophy (allowlist): only fields declared in a schema survive. Anything
 * else in the request body is silently dropped, every value must have the
 * right type and size, and failures come back as a 400 with a per-field list.
 *
 *   const schema = v.object({ title: v.string({ min: 1, max: 200 }), tags: v.array(v.string()).optional() });
 *   const data = validate(schema, req.body);      // throws AppError(400) when invalid
 */
const { validationError } = require("./errors");

const SKIP = Symbol("skip");
const OBJECT_ID = /^[a-f0-9]{24}$/i;
// ASCII control characters except \t \n (\r is normalised to \n)
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
// "<" that starts an HTML tag / comment is neutralised ("<5 mm" stays untouched).
const TAG_START = /<(?=[a-zA-Z/!?])/g;

class Field {
  constructor(parseFn, optional = false) {
    this._parse = parseFn;
    this._optional = optional;
  }
  optional() {
    return new Field(this._parse, true);
  }
  parse(value, path, errors) {
    if (value === undefined) {
      if (!this._optional) errors.push({ field: path, message: "is required" });
      return SKIP;
    }
    return this._parse(value, path, errors);
  }
}

const fail = (errors, path, message) => {
  errors.push({ field: path, message });
  return SKIP;
};

const isPlainObject = (x) => {
  if (x === null || typeof x !== "object") return false;
  const proto = Object.getPrototypeOf(x);
  return proto === Object.prototype || proto === null;
};

function cleanText(value, { trim = true, single = false } = {}) {
  let s = value.replace(/\r\n?/g, "\n").replace(CONTROL_CHARS, "");
  if (trim) s = s.trim();
  if (single) s = s.replace(/\s*\n\s*/g, " ");
  return s;
}

/** Free text. Neutralises HTML tag openers; length is checked on the cleaned input. */
function string({ min = 0, max = 1000, single = false, trim = true, escape = true } = {}) {
  return new Field((value, path, errors) => {
    if (typeof value !== "string") return fail(errors, path, "must be text");
    const s = cleanText(value, { trim, single });
    if (s.length < min) return fail(errors, path, min === 1 ? "must not be empty" : `must be at least ${min} characters`);
    if (s.length > max) return fail(errors, path, `must be at most ${max} characters`);
    return escape ? s.replace(TAG_START, "&lt;") : s;
  });
}

function email() {
  return new Field((value, path, errors) => {
    if (typeof value !== "string") return fail(errors, path, "must be text");
    const s = value.trim().toLowerCase();
    if (s.length > 254 || !/^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[a-z]{2,}$/i.test(s)) {
      return fail(errors, path, "must be a valid email address");
    }
    return s;
  });
}

function phone() {
  return new Field((value, path, errors) => {
    if (typeof value !== "string") return fail(errors, path, "must be text");
    const s = value.trim();
    if (!/^\+?[0-9][0-9\s\-()]{5,24}$/.test(s)) return fail(errors, path, "must be a valid phone number");
    return s;
  });
}

function bool() {
  return new Field((value, path, errors) => {
    if (typeof value === "boolean") return value;
    if (value === "true") return true;
    if (value === "false") return false;
    return fail(errors, path, "must be true or false");
  });
}

function int({ min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  return new Field((value, path, errors) => {
    const n = typeof value === "number" ? value : typeof value === "string" && /^\d{1,15}$/.test(value) ? Number(value) : NaN;
    if (!Number.isInteger(n) || n < min || n > max) return fail(errors, path, `must be a whole number between ${min} and ${max}`);
    return n;
  });
}

function oneOf(values) {
  return new Field((value, path, errors) => {
    if (typeof value !== "string" || !values.includes(value)) return fail(errors, path, `must be one of: ${values.join(", ")}`);
    return value;
  });
}

/** MongoDB ObjectId as a string. "" / null clear the value (returns null). */
function objectId({ nullable = true } = {}) {
  return new Field((value, path, errors) => {
    if (nullable && (value === null || value === "")) return null;
    if (typeof value !== "string" || !OBJECT_ID.test(value)) return fail(errors, path, "must be a valid id");
    return value.toLowerCase();
  });
}

/** Date (ISO string or yyyy-mm-dd). "" / null clear the value (returns null). */
function date() {
  return new Field((value, path, errors) => {
    if (value === null || value === "") return null;
    if (typeof value !== "string" || value.length > 40) return fail(errors, path, "must be a valid date");
    const d = new Date(value);
    const year = d.getUTCFullYear();
    if (Number.isNaN(d.getTime()) || year < 1970 || year > 2100) return fail(errors, path, "must be a valid date");
    return d;
  });
}

/**
 * Image / file reference stored in the database. Allowed: "" (clear),
 * a site-relative path ("/uploads/x.jpg", "/images/a/b.png") or an http(s) URL.
 * Rejects "..", "javascript:", "data:" and anything else.
 */
function assetUrl({ max = 500, allowEmpty = true } = {}) {
  return new Field((value, path, errors) => {
    if (typeof value !== "string") return fail(errors, path, "must be text");
    const s = value.trim();
    if (s === "") return allowEmpty ? "" : fail(errors, path, "must not be empty");
    if (s.length > max) return fail(errors, path, `must be at most ${max} characters`);
    if (s.startsWith("/")) {
      if (s.startsWith("//") || s.includes("..") || !/^\/[A-Za-z0-9._\-/%]+$/.test(s)) {
        return fail(errors, path, "must be a valid file path or URL");
      }
      return s;
    }
    try {
      const u = new URL(s);
      if (!/^https?:$/.test(u.protocol) || u.username || u.password) throw new Error("bad url");
      if (/[\s<>"'`]/.test(s)) throw new Error("bad chars");
      return s;
    } catch {
      return fail(errors, path, "must be a valid file path or URL");
    }
  });
}

/**
 * Array of validated items. compact:true drops empty strings / all-empty objects
 * (the admin forms submit blank lines); unique:true removes duplicates.
 */
function array(item, { max = 100, min = 0, compact = true, unique = false } = {}) {
  return new Field((value, path, errors) => {
    if (!Array.isArray(value)) return fail(errors, path, "must be a list");
    if (value.length > max * 2 + 20) return fail(errors, path, `must have at most ${max} items`);
    const out = [];
    value.forEach((el, i) => {
      const parsed = item.parse(el, `${path}[${i}]`, errors);
      if (parsed === SKIP) return;
      if (compact && isEmptyValue(parsed)) return;
      out.push(parsed);
    });
    const finalList = unique ? [...new Set(out.map((x) => (typeof x === "string" ? x : JSON.stringify(x))))].map((k) => out.find((x) => (typeof x === "string" ? x : JSON.stringify(x)) === k)) : out;
    if (finalList.length > max) return fail(errors, path, `must have at most ${max} items`);
    if (finalList.length < min) return fail(errors, path, `must have at least ${min} items`);
    return finalList;
  });
}

function isEmptyValue(x) {
  if (x === "" || x === null) return true;
  if (isPlainObject(x)) return Object.values(x).every((val) => val === "" || val === null || val === undefined);
  return false;
}

class ObjectSchema extends Field {
  constructor(shape, optional = false) {
    super(null, optional);
    this.shape = shape;
  }
  optional() {
    return new ObjectSchema(this.shape, true);
  }
  /** Same schema with every field optional (used for PUT/PATCH updates). */
  partial() {
    const shape = {};
    for (const [k, f] of Object.entries(this.shape)) shape[k] = f.optional();
    return new ObjectSchema(shape, this._optional);
  }
  parse(value, path, errors) {
    if (value === undefined) {
      if (!this._optional) errors.push({ field: path || "body", message: "is required" });
      return SKIP;
    }
    if (!isPlainObject(value)) return fail(errors, path || "body", "must be an object");
    const out = {};
    for (const [key, field] of Object.entries(this.shape)) {
      const own = Object.prototype.hasOwnProperty.call(value, key) ? value[key] : undefined;
      const parsed = field.parse(own, path ? `${path}.${key}` : key, errors);
      if (parsed !== SKIP) out[key] = parsed;
    }
    return out;
  }
}

const object = (shape) => new ObjectSchema(shape);

/** Validates `input` against `schema`; returns the cleaned data or throws a 400 AppError. */
function validate(schema, input) {
  const errors = [];
  const data = schema.parse(input === undefined ? {} : input, "", errors);
  if (errors.length) throw validationError(errors.slice(0, 50));
  return data === SKIP ? {} : data;
}

module.exports = {
  v: { string, email, phone, bool, int, oneOf, objectId, date, assetUrl, array, object },
  validate,
  SKIP,
  OBJECT_ID,
};
