"use strict";

const mongoose = require("mongoose");
const password = require("../modules/auth/password");

const ROLES = ["editor", "admin", "superadmin"]; // ascending power

const AdminSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    // select:false -> the hash is NEVER returned unless a query asks for it explicitly.
    password: {
      type: String,
      required: true,
      select: false,
      validate: {
        // Runs on the plain-text value before it is hashed (pre-save below).
        validator(value) {
          return !this.isModified("password") || /^\$2[aby]\$/.test(value) || password.policyError(value) === null;
        },
        message: (props) => password.policyError(props.value) || "Invalid password",
      },
    },
    role: { type: String, enum: ROLES, default: "admin" },
    // Bumped on logout / password change: every previously issued token becomes invalid.
    tokenVersion: { type: Number, default: 0 },
    failedLoginAttempts: { type: Number, default: 0 },
    lockUntil: { type: Date },
    totpSecret: { type: String, select: false },
    totpPending: { type: String, select: false },
    totpLastStep: { type: Number, default: 0 },
    lastLoginAt: { type: Date },
    lastLoginIp: { type: String },
  },
  { timestamps: true, toJSON: { versionKey: false, transform: (_d, ret) => { delete ret.password; return ret; } } }
);

AdminSchema.pre("save", async function () {
  if (!this.isModified("password")) return;
  if (/^\$2[aby]\$\d\d\$/.test(this.password)) return; // already a bcrypt hash
  this.password = await password.hash(this.password);
});

AdminSchema.statics.ROLES = ROLES;

module.exports = mongoose.models.Admin || mongoose.model("Admin", AdminSchema);
