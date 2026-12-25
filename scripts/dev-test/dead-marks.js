/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// Dev-only: the checks that ask a page for a mark ([data-...]) the app doesn't have any more, so a check gone stale shows itself before anyone runs it.
// No server, no browser: it reads src and scripts/dev-test.
//
//   node scripts/dev-test/dead-marks.js [--of=check-] [--all]        --of: scripts whose name has this in it; --all: the shot tools and stories too
//
// A mark counts as there if src says it anywhere, whole ("data-game-card") or made up from a part ("data-" + ...). Prints a line a script, its marks and
// where the first is; ends with a count. A check that means a mark to be gone (count() === 0) is listed too: read the line.
const fs = require("fs");
const path = require("path");
const args = process.argv.slice(2);
const OF = args.find((a) => a.startsWith("--of="))?.slice(5) ?? "";
const ROOT = path.join(__dirname, "..", "..");
const files = (dir, re) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name), re) : re.test(e.name) ? [path.join(dir, e.name)] : []));
const app = files(path.join(ROOT, "src"), /\.(tsx?|js|css)$/).map((f) => fs.readFileSync(f, "utf8")).join("\n");
const has = new Set([...app.matchAll(/\bdata-[a-z0-9]+(?:-[a-z0-9]+)*/g)].map((m) => m[0]));
// The marks a script puts on the page itself, or reads off one it made.
const camel = (m) => m.slice(5).replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
let bad = 0;
const mine = files(__dirname, /\.js$/).filter((f) => path.basename(f).includes(OF) && (args.includes("--all") || /^(check|due-check)|-walk\.js$/.test(path.basename(f))));
for (const f of mine) {
  const text = fs.readFileSync(f, "utf8");
  const lines = text.split(/\r?\n/);
  const gone = new Map();
  lines.forEach((l, i) => {
    if (/^\s*(\/\/|\*)/.test(l)) return;
    for (const m of l.matchAll(/\[(data-[a-z0-9]+(?:-[a-z0-9]+)*)/g)) if (!has.has(m[1]) && !app.includes(`dataset.${camel(m[1])}`) && !text.includes(`setAttribute("${m[1]}"`)) gone.set(m[1], gone.get(m[1]) ?? i + 1);
  });
  if (!gone.size) continue;
  bad++;
  console.log(`${path.relative(ROOT, f).split(path.sep).join("/")}: ${[...gone].map(([m, n]) => `${m} (line ${n})`).join(", ")}`);
}
console.log(`\n${bad} of ${mine.length} ask for something that isn't there`);
