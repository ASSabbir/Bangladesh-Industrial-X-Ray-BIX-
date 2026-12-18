"use strict";

const mongoose = require("mongoose");
const { contentPlugin } = require("./plugins");

const GallerySchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    image: { type: String, required: true, maxlength: 500 },
    description: { type: String, maxlength: 2000 },
    projectName: { type: String, maxlength: 200 },
    category: { type: String, maxlength: 100 },
    date: { type: Date },
    service: { type: mongoose.Schema.Types.ObjectId, ref: "Service" },
    equipment: { type: mongoose.Schema.Types.ObjectId, ref: "Equipment" },
    project: { type: mongoose.Schema.Types.ObjectId, ref: "Project" },
    published: { type: Boolean, default: true },
  },
  { timestamps: true }
);

GallerySchema.plugin(contentPlugin);

GallerySchema.index({ published: 1, createdAt: -1 }, { name: "published_createdAt" });
GallerySchema.index({ category: 1, published: 1, createdAt: -1 }, { name: "category_published_createdAt" });
GallerySchema.index({ service: 1 }, { name: "service", sparse: true });
GallerySchema.index({ equipment: 1 }, { name: "equipment", sparse: true });
GallerySchema.index({ project: 1 }, { name: "project", sparse: true });

module.exports = mongoose.models.Gallery || mongoose.model("Gallery", GallerySchema);
