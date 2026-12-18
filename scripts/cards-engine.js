// What makes a card (docs/PLAN-settle-once.md step 3f): a hash of every source file src/lib/server/cards.ts reaches through its imports,
// so a deploy that only touches screens keeps every card, and one that changes anything a card is made with makes each again as it's
// looked at. Taken by the build itself: next.config.ts puts it in CARDS_ENGINE (the release builds in scripts/server/build.sh's
// container, from the commit, so nothing that only one machine runs decides it). A card made by another engine is made again unless
// it's final (cards.ts).
//
//   node scripts/cards-engine.js [--files]     the hash, and with --files every file it covers
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const ROOTS = ["src/lib/server/cards.ts", "src/lib/server/home-cards.ts", "src/lib/server/marks.ts"];
const EXTS = ["", ".ts", ".tsx", ".js", ".cjs", ".mjs", "/index.ts", "/index.js"];
const IMPORT = /(?:import|export)\s[^"'`;]*?from\s*["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)|require\(\s*["']([^"']+)["']\s*\)|^\s*import\s*["']([^"']+)["']/gm;

/** The file `spec` names from `from`, inside src/ (a package or a file outside it isn't followed: the lockfile covers packages). */
function resolve(root, from, spec) {
  let base;
  if (spec.startsWith("@/")) base = path.join(root, "src", spec.slice(2));
  else if (spec.startsWith(".")) base = path.join(path.dirname(from), spec);
  else return null;
  for (const ext of EXTS) {
    const f = base + ext;
    if (fs.existsSync(f) && fs.statSync(f).isFile()) return f;
  }
  return null;
}

/** Every file the roots reach, sorted, relative to `root`. */
function engineFiles(root = path.join(__dirname, "..")) {
  const seen = new Set();
  const todo = ROOTS.map((f) => path.join(root, f)).filter((f) => fs.existsSync(f));
  while (todo.length) {
    const f = todo.pop();
    if (seen.has(f)) continue;
    seen.add(f);
    const text = fs.readFileSync(f, "utf8");
    for (const m of text.matchAll(IMPORT)) {
      const spec = m[1] || m[2] || m[3] || m[4];
      const to = spec && resolve(root, f, spec);
      if (to && to.startsWith(path.join(root, "src")) && !seen.has(to)) todo.push(to);
    }
  }
  return [...seen].map((f) => path.relative(root, f).split(path.sep).join("/")).sort();
}

/** The hash: each file's path and contents (line endings as LF, so a Windows checkout and the build's agree), and the lockfile. */
function engineHash(root = path.join(__dirname, "..")) {
  const h = crypto.createHash("sha256");
  for (const f of [...engineFiles(root), "package-lock.json"]) {
    const file = path.join(root, f);
    if (!fs.existsSync(file)) continue;
    h.update(f).update("\0").update(fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n")).update("\0");
  }
  return h.digest("hex").slice(0, 16);
}

module.exports = { engineHash, engineFiles };

if (require.main === module) {
  console.log(engineHash());
  if (process.argv.includes("--files")) for (const f of engineFiles()) console.log(`  ${f}`);
}
