/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts here */
// One file with a season's change, the job that makes it and the app's own code it works with, for the server, whose release has none of that in it as source
// (season-rules.sh sends it up).
//
//   node scripts/server/season-rules/build.js <change> <out file>
"use strict";
const fs = require("fs");
const path = require("path");
const [name, out] = process.argv.slice(2);
if (!/^[a-z0-9-]+$/.test(name || "") || !fs.existsSync(path.join(__dirname, `${name}.js`)) || !out) throw new Error("build.js <a change beside it> <out file>");
require("esbuild")
  .build({
    stdin: { contents: `require("./job.js").run(require("./${name}.js")).catch((e) => { console.error(e); process.exitCode = 1; });`, resolveDir: __dirname },
    bundle: true, platform: "node", target: "node22", external: ["pg"], outfile: out, logLevel: "error",
  })
  .catch(() => (process.exitCode = 1));
