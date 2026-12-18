"use strict";

const mongoose = require("mongoose");
const { uniqueSlug } = require("../core/slug");

/** Adds createdBy/updatedBy and hides internals from JSON output. */
function contentPlugin(schema) {
  schema.add({
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin" },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin" },
  });
  schema.set("toJSON", {
    versionKey: false,
    transform: (_doc, ret) => {
      delete ret.createdBy;
      delete ret.updatedBy;
      return ret;
    },
  });
}

/** Generates a unique, Unicode-safe slug from `source` the first time a document is validated. */
function slugPlugin(schema, { source, fallbackPrefix = "item" }) {
  schema.pre("validate", async function () {
    if (this.slug || !this[source]) return;
    this.slug = await uniqueSlug(this.constructor, this[source], fallbackPrefix);
  });
}

module.exports = { contentPlugin, slugPlugin };
