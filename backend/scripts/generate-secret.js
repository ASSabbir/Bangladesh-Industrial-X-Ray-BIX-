"use strict";
// Prints a strong random JWT secret:  npm run gen-secret
console.log(require("crypto").randomBytes(48).toString("hex"));
