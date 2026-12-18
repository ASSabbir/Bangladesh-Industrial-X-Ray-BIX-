"use strict";

const mongoose = require("mongoose");

const AUDIT_RETENTION_DAYS = 180;

const AuditLogSchema = new mongoose.Schema(
  {
    action: { type: String, required: true, index: true }, // e.g. "services.update", "auth.login_failed"
    resource: { type: String },
    resourceId: { type: String },
    actor: { id: String, email: String, role: String },
    ip: String,
    userAgent: String,
    requestId: String,
    meta: mongoose.Schema.Types.Mixed,
    // Full copy of a deleted document (so deletes can be undone by hand).
    snapshot: mongoose.Schema.Types.Mixed,
  },
  { timestamps: { createdAt: true, updatedAt: false }, minimize: false }
);

// Old entries expire automatically.
AuditLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: AUDIT_RETENTION_DAYS * 86400, name: "ttl_createdAt" });
AuditLogSchema.index({ resource: 1, resourceId: 1 }, { name: "resource_resourceId" });

module.exports = mongoose.models.AuditLog || mongoose.model("AuditLog", AuditLogSchema);
