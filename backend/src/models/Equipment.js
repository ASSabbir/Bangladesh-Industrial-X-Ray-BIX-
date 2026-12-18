"use strict";

const mongoose = require("mongoose");
const { contentPlugin, slugPlugin } = require("./plugins");

const EquipmentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 200 },
    slug: { type: String, unique: true },
    shortDescription: { type: String, maxlength: 500 },
    description: { type: String, maxlength: 10000 },
    image: { type: String, maxlength: 500 },
    images: [{ type: String, maxlength: 500 }],
    specifications: [{ _id: false, label: { type: String, maxlength: 200 }, value: { type: String, maxlength: 500 } }],
    features: [{ type: String, maxlength: 500 }],
    workingPrinciple: { type: String, maxlength: 5000 },
    manufacturer: { type: String, maxlength: 200 },
    model: { type: String, maxlength: 200 },
    quantity: { type: String, maxlength: 100 },
    category: { type: String, maxlength: 100 },
    relatedServices: [{ type: mongoose.Schema.Types.ObjectId, ref: "Service" }],
    published: { type: Boolean, default: true },
  },
  { timestamps: true }
);

EquipmentSchema.plugin(contentPlugin);
EquipmentSchema.plugin(slugPlugin, { source: "name", fallbackPrefix: "equipment" });

EquipmentSchema.index({ published: 1, createdAt: -1 }, { name: "published_createdAt" });
EquipmentSchema.index({ category: 1, published: 1 }, { name: "category_published" });

module.exports = mongoose.models.Equipment || mongoose.model("Equipment", EquipmentSchema);
