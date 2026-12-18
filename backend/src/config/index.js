"use strict";

const path = require("path");
// Load <project>/.env regardless of which folder the process was started from.
require("dotenv").config({ path: path.resolve(__dirname, "..", "..", ".env"), quiet: true });

const { buildConfig } = require("./build");

const { config, errors, warnings } = buildConfig(process.env);

if (errors.length) {
  const err = new Error(
    "Invalid configuration:\n" + errors.map((e) => `  - ${e}`).join("\n") + "\nFix your .env file (see .env.example)."
  );
  err.name = "ConfigError";
  throw err;
}

config.warnings = warnings;

function deepFreeze(o) {
  Object.values(o).forEach((v) => {
    if (v && typeof v === "object" && !Object.isFrozen(v)) deepFreeze(v);
  });
  return Object.freeze(o);
}

module.exports = deepFreeze(config);
