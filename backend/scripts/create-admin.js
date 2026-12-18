"use strict";

/**
 * Creates the first admin, or recovers access. Reads ADMIN_EMAIL / ADMIN_PASSWORD from .env.
 *
 *   npm run admin:create                      create (does nothing if the e-mail already exists)
 *   npm run admin:create -- --reset-password  set the .env password on the existing admin, unlock, sign out everywhere
 *   npm run admin:create -- --unlock          clear a lockout only
 *   npm run admin:create -- --role superadmin (editor | admin | superadmin, default admin)
 */
const config = require("../src/config");
const { connectDB, disconnectDB } = require("../src/config/db");
const Admin = require("../src/models/Admin");
const password = require("../src/modules/auth/password");

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const roleArg = args.includes("--role") ? args[args.indexOf("--role") + 1] : "admin";

async function run() {
  const email = (config.admin.email || "").toLowerCase();
  if (!email) throw new Error("ADMIN_EMAIL is missing in .env");
  if (!Admin.ROLES.includes(roleArg)) throw new Error(`--role must be one of: ${Admin.ROLES.join(", ")}`);

  await connectDB();
  const existing = await Admin.findOne({ email }).select("+password");

  if (flag("unlock") && existing) {
    await Admin.updateOne({ _id: existing._id }, { $set: { failedLoginAttempts: 0 }, $unset: { lockUntil: 1 } });
    console.log(`Unlocked ${email}`);
  } else if (existing && flag("reset-password")) {
    const plain = config.admin.password;
    const problem = password.policyError(plain);
    if (problem) throw new Error(`ADMIN_PASSWORD rejected: ${problem}`);
    existing.password = plain;
    existing.tokenVersion = (existing.tokenVersion || 0) + 1;
    existing.failedLoginAttempts = 0;
    existing.lockUntil = undefined;
    await existing.save();
    console.log(`Password reset for ${email}; all old sessions are now invalid.`);
  } else if (existing) {
    console.log(`Admin ${email} already exists. Use --reset-password or --unlock if you need to recover it.`);
  } else {
    const plain = config.admin.password;
    const problem = password.policyError(plain);
    if (problem) throw new Error(`ADMIN_PASSWORD rejected: ${problem}`);
    await Admin.create({ name: "BIX Administrator", email, password: plain, role: roleArg });
    console.log(`Admin created: ${email} (${roleArg})`);
  }
  await disconnectDB();
}

run().catch(async (err) => {
  console.error("Failed:", err.message);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
