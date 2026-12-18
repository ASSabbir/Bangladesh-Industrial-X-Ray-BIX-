"use strict";

/**
 * Audit trail: who changed what, from where, and (for deletes) a full copy of
 * the removed document so it can be restored. Writes are fire-and-forget: a
 * logging failure must never break the user's request.
 */
const logger = require("./logger");

function record(req, { action, resource, resourceId, meta, snapshot, actor }) {
  const who = actor || (req && req.admin) || null;
  const entry = {
    action,
    resource,
    resourceId: resourceId ? String(resourceId) : undefined,
    actor: who ? { id: who.id, email: who.email, role: who.role } : undefined,
    ip: req && req.ip,
    userAgent: req && req.get ? String(req.get("user-agent") || "").slice(0, 200) : undefined,
    requestId: req && req.id,
    meta,
    snapshot,
  };

  logger.info(`AUDIT ${action}`, { audit: true, resource, resourceId: entry.resourceId, actor: entry.actor && entry.actor.email, ip: entry.ip, requestId: entry.requestId });

  try {
    // Required lazily to avoid a circular import at load time.
    const AuditLog = require("../models/AuditLog");
    AuditLog.create(entry).catch((err) => logger.error("Failed to write audit log", { err }));
  } catch (err) {
    logger.error("Failed to write audit log", { err });
  }
}

module.exports = { record };
