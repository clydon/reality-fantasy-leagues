// What makes a card (docs/PLAN-settle-once.md step 3f): a hash of every file cards.ts, home-cards.ts and marks.ts reach through their
// imports, wherever it lives in the repo (src/, db/ through @db/, a fixture in tests/ a game's words read), so a deploy that only
// touches screens keeps every card, and one that changes anything a card is made with makes each again as it's looked at. Packages
// aren't followed: the lockfile covers them. Taken by the build itself: next.config.ts puts it in CARDS_ENGINE (the release builds in
// scripts/server/build.sh's container, from the commit, so nothing that only one machine runs decides it). A card made by another
// engine is made again unless it's final (cards.ts). It never fails quietly: a root or the lockfile missing is an error, so a build
// can't take a hash that stops moving with the engine's code.
//
//   node scripts/cards-engine.js [--files]     the hash, and with --files every file it covers
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const ROOTS = ["src/lib/server/cards.ts", "src/lib/server/home-cards.ts", "src/lib/server/marks.ts"];
const EXTS = ["", ".ts", ".tsx", ".js", ".cjs", ".mjs", "/index.ts", "/index.js"];
const IMPORT = /(?:import|export)\s[^"'`;]*?from\s*["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)|require\(\s*["']([^"']+)["']\s*\)|^\s*import\s*["']([^"']+)["']/gm;
// The files whose imports are read (a JSON file is hashed, and imports nothing).
const CODE = /\.(ts|tsx|js|cjs|mjs)$/;

/** The file `spec` names from `from`, anywhere in the repo but its packages (the tsconfig's aliases: @/ is src/, @db/ is db/). */
function resolve(root, from, spec) {
  let base;
  if (spec.startsWith("@/")) base = path.join(root, "src", spec.slice(2));
  else if (spec.startsWith("@db/")) base = path.join(root, "db", spec.slice(4));
  else if (spec.startsWith(".")) base = path.join(path.dirname(from), spec);
  else return null;
  for (const ext of EXTS) {
    const f = base + ext;
    if (fs.existsSync(f) && fs.statSync(f).isFile()) return f;
  }
  return null;
}

/** Every file the roots reach, sorted, relative to `root` (this repo, wherever the caller runs from). */
function engineFiles(root = path.join(__dirname, "..")) {
  const roots = ROOTS.map((f) => path.join(root, f));
  const missing = ROOTS.filter((f) => !fs.existsSync(path.join(root, f)));
  if (missing.length) throw new Error(`cards-engine: no ${missing.join(", ")} under ${root}: the hash would stop moving with the engine`);
  const inRepo = (f) => {
    const rel = path.relative(root, f);
    return !rel.startsWith("..") && !path.isAbsolute(rel) && !rel.split(path.sep).includes("node_modules");
  };
  const seen = new Set();
  const todo = [...roots];
  while (todo.length) {
    const f = todo.pop();
    if (seen.has(f)) continue;
    seen.add(f);
    if (!CODE.test(f)) continue;
    for (const m of fs.readFileSync(f, "utf8").matchAll(IMPORT)) {
      const spec = m[1] || m[2] || m[3] || m[4];
      const to = spec && resolve(root, f, spec);
      if (to && inRepo(to) && !seen.has(to)) todo.push(to);
    }
  }
  return [...seen].map((f) => path.relative(root, f).split(path.sep).join("/")).sort();
}

/** The hash: each file's path and contents (line endings as LF, so a Windows checkout and the build's agree), and the lockfile. */
function engineHash(root = path.join(__dirname, "..")) {
  if (!fs.existsSync(path.join(root, "package-lock.json"))) throw new Error(`cards-engine: no package-lock.json under ${root}: the hash would stop moving with the packages`);
  const h = crypto.createHash("sha256");
  for (const f of [...engineFiles(root), "package-lock.json"]) {
    h.update(f).update("\0").update(fs.readFileSync(path.join(root, f), "utf8").replace(/\r\n/g, "\n")).update("\0");
  }
  return h.digest("hex").slice(0, 16);
}

module.exports = { engineHash, engineFiles };

if (require.main === module) {
  console.log(engineHash());
  if (process.argv.includes("--files")) for (const f of engineFiles()) console.log(`  ${f}`);
}
