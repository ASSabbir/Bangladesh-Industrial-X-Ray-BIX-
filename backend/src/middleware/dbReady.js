"use strict";

const { connectDB } = require("../config/db");
const { unavailable } = require("../core/errors");

/** Makes sure MongoDB is connected before any API route runs; clean 503 (no internals leaked) otherwise. */
module.exports = async function dbReady(req, res, next) {
  try {
    await connectDB();
    next();
  } catch {
    res.set("Retry-After", "5");
    next(unavailable("The service is starting up or the database is unreachable. Please retry shortly."));
  }
};
