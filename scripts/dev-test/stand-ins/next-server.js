/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: next/server for routes called with no server (in-process.js): the real one, but after() runs its work at once, since there's no
// request for it to come after.
const fs = require("fs");
const path = require("path");
/** Next as this checkout finds it: in its own folder, or in one it stands in. (By its file: by its name it'd be this again.) */
const near = (dir) => {
  const file = path.join(dir, "node_modules", "next", "server.js");
  if (fs.existsSync(file)) return file;
  if (path.dirname(dir) === dir) throw new Error("next isn't installed over this checkout");
  return near(path.dirname(dir));
};
const real = require(near(path.join(__dirname, "..", "..", "..")));
const run = (task) =>
  Promise.resolve()
    .then(typeof task === "function" ? task : () => task)
    .catch((e) => console.error("[after]", e));

module.exports = Object.defineProperties({}, { ...Object.getOwnPropertyDescriptors(real), after: { enumerable: true, value: (task) => void run(task) } });
