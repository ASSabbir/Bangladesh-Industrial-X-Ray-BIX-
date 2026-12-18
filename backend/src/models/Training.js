"use strict";

const mongoose = require("mongoose");
const { contentPlugin } = require("./plugins");

const TrainingSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    image: { type: String, maxlength: 500 },
    courseDescription: { type: String, maxlength: 5000 },
    details: { type: String, maxlength: 20000 },
    schedule: { type: String, maxlength: 2000 },
    duration: { type: String, maxlength: 100 },
    certificationInfo: { type: String, maxlength: 3000 },
    gallery: [{ type: String, maxlength: 500 }],
    contactInfo: { type: String, maxlength: 500 },
    published: { type: Boolean, default: true },
  },
  { timestamps: true }
);

TrainingSchema.plugin(contentPlugin);
TrainingSchema.index({ published: 1, createdAt: -1 }, { name: "published_createdAt" });

module.exports = mongoose.models.Training || mongoose.model("Training", TrainingSchema);
