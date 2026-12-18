"use strict";

const MAP = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;", "`": "&#96;" };

/** Escapes text for safe use inside HTML (emails, etc.). */
const escapeHtml = (value) => String(value ?? "").replace(/[&<>"'`]/g, (c) => MAP[c]);

// CR, LF and the two Unicode line separators (built from char codes so no invisible characters live in this file).
const LINE_BREAKS = new RegExp("[\\r\\n" + String.fromCharCode(0x2028, 0x2029) + "]+", "g");

/** Removes line breaks so user text can never break out of an email header. */
const singleLine = (value, max = 150) => String(value ?? "").replace(LINE_BREAKS, " ").trim().slice(0, max);

module.exports = { escapeHtml, singleLine };
