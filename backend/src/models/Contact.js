"use strict";

const mongoose = require("mongoose");

/** Every contact-form submission is stored first, so a lead is never lost if e-mail fails. */
const ContactSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: true, maxlength: 80 },
    lastName: { type: String, required: true, maxlength: 80 },
    email: { type: String, required: true, maxlength: 254 },
    phone: { type: String, required: true, maxlength: 40 },
    companyName: { type: String, maxlength: 150 },
    jobTitle: { type: String, maxlength: 150 },
    district: { type: String, maxlength: 80 },
    industry: { type: String, maxlength: 120 },
    topic: { type: String, maxlength: 150 },
    message: { type: String, required: true, maxlength: 5000 },
    ip: { type: String },
    userAgent: { type: String, maxlength: 200 },
    emailStatus: { type: String, enum: ["pending", "sent", "failed", "skipped"], default: "pending" },
    emailError: { type: String, maxlength: 300 },
    emailAttempts: { type: Number, default: 0 },
    handled: { type: Boolean, default: false },
  },
  { timestamps: true }
);

ContactSchema.index({ createdAt: -1 }, { name: "createdAt" });
ContactSchema.index({ emailStatus: 1 }, { name: "emailStatus" });

module.exports = mongoose.models.Contact || mongoose.model("Contact", ContactSchema);
