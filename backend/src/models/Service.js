"use strict";

const mongoose = require("mongoose");
const { contentPlugin, slugPlugin } = require("./plugins");

const ServiceSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    slug: { type: String, unique: true },
    category: { type: String, default: "Non-Destructive Testing", maxlength: 100 },
    shortDescription: { type: String, maxlength: 500 },
    introduction: { type: String, maxlength: 5000 },
    detailedDescription: { type: String, maxlength: 20000 },
    workingProcess: [{ _id: false, title: { type: String, maxlength: 200 }, description: { type: String, maxlength: 2000 } }],
    features: [{ type: String, maxlength: 500 }],
    benefits: [{ type: String, maxlength: 500 }],
    image: { type: String, maxlength: 500 },
    bannerImage: { type: String, maxlength: 500 },
    relatedEquipment: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "Equipment" }],
      validate: { validator: (arr) => !arr || arr.length <= 4, message: "A service can have at most 4 related equipment items." },
      default: [],
    },
    relatedGallery: [{ type: mongoose.Schema.Types.ObjectId, ref: "Gallery" }],
    published: { type: Boolean, default: true },
  },
  { timestamps: true }
);

ServiceSchema.plugin(contentPlugin);
ServiceSchema.plugin(slugPlugin, { source: "title", fallbackPrefix: "service" });

// Fast public listing (published, newest first) and category filtering.
ServiceSchema.index({ published: 1, createdAt: -1 }, { name: "published_createdAt" });
ServiceSchema.index({ category: 1, published: 1 }, { name: "category_published" });

module.exports = mongoose.models.Service || mongoose.model("Service", ServiceSchema);
