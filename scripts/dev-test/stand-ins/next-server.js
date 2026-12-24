/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: next/server for routes called with no server (in-process.js): the real one, but after() runs its work at once, since there's no
// request for it to come after.
const path = require("path");
const real = require(path.join(__dirname, "..", "..", "..", "node_modules", "next", "server.js"));
const run = (task) =>
  Promise.resolve()
    .then(typeof task === "function" ? task : () => task)
    .catch((e) => console.error("[after]", e));

module.exports = Object.defineProperties({}, { ...Object.getOwnPropertyDescriptors(real), after: { enumerable: true, value: (task) => void run(task) } });
