/* eslint-disable @typescript-eslint/no-require-imports */
// What the Games page's walls and a preview load from disk is what a release ships them (next.config.ts PREVIEW_FILES). From December 24, 2026 the engine
// borrowed four words from an episode's page, which no release carries: every game the site played out stopped at once, and only its log said so.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");

/** Every file of ours read while these load, asked of a process of its own. */
const READ = `
const fs = require("fs"), path = require("path"), Module = require("module");
const root = process.argv[1], seen = new Set();
const note = (f) => { if (typeof f !== "string") return; const a = path.resolve(f); if (a.startsWith(root + path.sep) && !a.includes("node_modules") && /\\.(ts|tsx|js|cjs|mjs|json)$/.test(a) && fs.existsSync(a)) seen.add(path.relative(root, a).split(path.sep).join("/")); };
const read = fs.readFileSync; fs.readFileSync = function (f, ...r) { note(f); return read.call(this, f, ...r); };
const load = Module._load; Module._load = function (request, parent, ...r) { try { note(Module._resolveFilename(request, parent)); } catch {} return load.call(this, request, parent, ...r); };
for (const f of process.argv.slice(2)) require(path.join(root, f));
process.stdout.write(JSON.stringify([...seen]));`;

/** A glob of next.config.ts's as a pattern: any folders, any name, one of a few endings. */
const asRegex = (glob) =>
  new RegExp(
    "^" +
      glob
        .split(/(\*\*\/|\*\*|\*|\{[^}]+\})/)
        .map((x) => (x === "**/" ? "(?:.+/)?" : x === "**" ? ".*" : x === "*" ? "[^/]*" : x.startsWith("{") ? `(?:${x.slice(1, -1).split(",").join("|")})` : x.replace(/[.+^$()|[\]\\]/g, "\\$&")))
        .join("") +
      "$"
  );

test("the engine run aside loads nothing a release leaves out, and nothing of the screens'", () => {
  const config = fs.readFileSync(path.join(ROOT, "next.config.ts"), "utf8");
  const globs = [...config.slice(config.indexOf("const PREVIEW_FILES"), config.indexOf("];", config.indexOf("const PREVIEW_FILES"))).matchAll(/^\s+"\.\/([^"]+)",/gm)].map((m) => m[1]).filter((g) => !g.startsWith("node_modules"));
  assert.ok(globs.length > 4, "the list was read");
  const shipped = globs.map(asRegex);
  const out = execFileSync(process.execPath, ["-e", READ, ROOT, "tools/gameplay-bench/preview/what-if.cjs", "tools/gameplay-bench/preview/what-if-run.cjs", "tools/gameplay-bench/preview/preview.cjs", "tools/gameplay-bench/preview/definition.cjs"], { cwd: ROOT, input: "", encoding: "utf8", maxBuffer: 1 << 26 });
  const files = JSON.parse(out.slice(out.lastIndexOf("[\"")));
  assert.ok(files.length > 60, `only ${files.length} files read`);
  assert.deepEqual(files.filter((f) => /^src\/(new|app)\//.test(f)), [], "the engine leans on the screens");
  assert.deepEqual(files.filter((f) => f !== "package.json" && !shipped.some((r) => r.test(f))), [], "a release would leave these out");
});
