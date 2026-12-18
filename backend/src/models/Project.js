"use strict";

const mongoose = require("mongoose");
const { contentPlugin } = require("./plugins");

const ProjectSchema = new mongoose.Schema(
  {
    projectName: { type: String, required: true, trim: true, maxlength: 200 },
    clientName: { type: String, maxlength: 200 },
    contractorName: { type: String, maxlength: 200 },
    contractorLogo: { type: String, maxlength: 500 },
    location: { type: String, maxlength: 200 },
    summary: { type: String, maxlength: 5000 },
    workCategory: { type: String, maxlength: 300 },
    yearOfExecution: { type: String, maxlength: 20 },
    duration: { type: String, maxlength: 100 },
    clientFeedback: { type: String, maxlength: 3000 },
    feedbackAuthor: { type: String, maxlength: 300 },
    images: [{ type: String, maxlength: 500 }],
    videos: [{ type: String, maxlength: 500 }],
    relatedServices: [{ type: mongoose.Schema.Types.ObjectId, ref: "Service" }],
    published: { type: Boolean, default: true },
  },
  { timestamps: true }
);

ProjectSchema.plugin(contentPlugin);
ProjectSchema.index({ published: 1, createdAt: -1 }, { name: "published_createdAt" });

module.exports = mongoose.models.Project || mongoose.model("Project", ProjectSchema);
