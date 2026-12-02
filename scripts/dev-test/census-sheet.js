// Dev-only: the game-type census as one contact sheet, for judging each game against its own question (the full pass, 2026-12-02).
// A section per game (each world's games, every viewer the census shot), its kind line and spec, census-check.js's findings, and a row
// of frames: each league tab's first view (linked to the whole page), its Tonight row opened, its Games card. Frames are copied small
// into <census>/sheet/img with the full ones beside them, so the folder can be published as it is (test worlds only: zt-gb- people).
//   node scripts/dev-test/census-sheet.js [--census=.ui-atlas/census/games] [--who=conor] [--worlds=world] [--thumbs] [--out=<dir>]
//        [--judged=<judgements.json>]
// --judged adds a verdict and note per game and surface ({ "<world>/<game>": { "<surface>": { "verdict": "...", "note": "..." } } }).
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const DIR = path.resolve(opt("census", ".ui-atlas/census/games"));
const WHO = opt("who", "");
const WORLDS = opt("worlds", "") ? opt("worlds", "").split(",") : null; // only these worlds
const THUMBS = args.includes("--thumbs"); // small frames only, each linking to itself (a sheet small enough to publish)
const OUT = path.resolve(opt("out", path.join(DIR, "sheet")));
const index = JSON.parse(fs.readFileSync(path.join(DIR, "index.json"), "utf8"));
let findings = [];
try {
  findings = JSON.parse(fs.readFileSync(path.join(DIR, "findings.json"), "utf8"));
} catch {
  findings = [];
}
let judged = {};
try {
  judged = opt("judged", "") ? JSON.parse(fs.readFileSync(path.resolve(opt("judged", "")), "utf8")) : {};
} catch {
  judged = {};
}
fs.mkdirSync(path.join(OUT, "img"), { recursive: true });
const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
// Small copies with Python's PIL (as the stories are made): a thumbnail and the full frame, as JPEGs.
const jobs = [];
const frame = (src, key) => {
  if (!fs.existsSync(src)) return null;
  jobs.push([src, path.join(OUT, "img", `${key}.jpg`), path.join(OUT, "img", `${key}.t.jpg`)]);
  return key;
};
const kindOf = (f) => {
  try {
    return fs.readFileSync(f, "utf8").split("\n").map((l) => l.trim()).find((l) => /^[A-Z][a-z]+( [a-z]+)? · /.test(l)) ?? "";
  } catch {
    return "";
  }
};
const views = index.filter((g) => (!WHO || g.who === WHO) && (!WORLDS || WORLDS.includes(g.world)));
const sections = [];
for (const g of views) {
  const base = path.join(DIR, g.world, g.who);
  const k = `${g.world}-${g.who}-${g.game}`;
  const cells = [];
  for (const t of g.tabs.filter((t) => !t.includes("~"))) cells.push({ surface: t, key: frame(path.join(base, "league", `${g.game}~${t}.jpg`), `${k}-${t}`), full: THUMBS ? null : frame(path.join(base, "league", `${g.game}~${t}.full.jpg`), `${k}-${t}-full`) });
  cells.push({ surface: "tonight", key: frame(path.join(base, "tonight", `${g.game}.jpg`), `${k}-tonight`) });
  cells.push({ surface: "games", key: frame(path.join(base, "games", `${g.game}.jpg`), `${k}-games`) });
  const fs2 = findings.filter((x) => x.world === g.world && x.who === g.who && x.game === g.game);
  const j = judged[`${g.world}/${g.game}`] ?? {};
  sections.push(`<section class="game" id="${E(k)}"><header><h2>${E(g.name)} <small>${E(g.world)} · as ${E(g.who)}</small></h2><p class="kind">${E(kindOf(path.join(base, "league", `${g.game}~mine.txt`)))}</p><p class="spec">${E(g.spec)}</p>${fs2.length ? `<ul class="find">${fs2.map((x) => `<li><b>${E(x.surface)}</b> ${E(x.what)}: “${E(x.words)}”</li>`).join("")}</ul>` : ""}</header><div class="row">${cells
    .filter((c) => c.key)
    .map((c) => `<figure><a href="img/${E(c.full ?? c.key)}${THUMBS ? ".t" : ""}.jpg"><img src="img/${E(c.key)}.t.jpg" alt="${E(g.name)}, ${E(c.surface)}" loading="lazy"></a><figcaption><b>${E(c.surface)}</b>${j[c.surface] ? ` <span class="v v-${E(j[c.surface].verdict)}">${E(j[c.surface].verdict)}</span><br>${E(j[c.surface].note)}` : ""}</figcaption></figure>`)
    .join("")}</div></section>`);
}
// The copies, in one Python run.
fs.writeFileSync(path.join(OUT, "jobs.json"), JSON.stringify(jobs));
execFileSync("python", ["-c", `
import json, sys
from PIL import Image
THUMBS = sys.argv[2] == "1"
for src, full, thumb in json.load(open(sys.argv[1])):
    im = Image.open(src).convert("RGB")
    if not THUMBS: im.save(full, quality=70)
    t = im.copy(); t.thumbnail((240, 2000)); t = t.crop((0, 0, t.width, min(t.height, 520))); t.save(thumb, quality=72)
`, path.join(OUT, "jobs.json"), THUMBS ? "1" : "0"]);
fs.unlinkSync(path.join(OUT, "jobs.json"));
fs.writeFileSync(path.join(OUT, "index.html"), `<title>Game census</title>
<meta name="claude:viewport-fit-sides" content="cover">
<style>
:root{--bg:#f6f5f2;--ink:#18171c;--muted:#5d5a66;--card:#fff;--edge:#dddae3;--bad:#b3261e}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#141318;--ink:#efedf5;--muted:#a6a2b3;--card:#1f1d25;--edge:#34313d;--bad:#ff8a80}}
:root[data-theme="dark"]{--bg:#141318;--ink:#efedf5;--muted:#a6a2b3;--card:#1f1d25;--edge:#34313d;--bad:#ff8a80}
body{background:var(--bg);color:var(--ink);font:15px/1.45 system-ui,sans-serif;margin:0;padding:24px max(5vw,16px)}
h1{font-size:34px;letter-spacing:-.02em;margin:0 0 6px}.lede{color:var(--muted);max-width:70ch;margin:0 0 20px}
.game{background:var(--card);border:1px solid var(--edge);border-radius:12px;padding:14px;margin:0 0 16px}
.game h2{font-size:19px;margin:0}.game h2 small{font-weight:500;color:var(--muted);font-size:13px}
.kind{margin:2px 0 0;font-weight:600}.spec{margin:0;color:var(--muted);font-size:13px}
.find{margin:8px 0 0;padding-left:18px;color:var(--bad);font-size:13.5px}
.row{display:flex;gap:10px;overflow-x:auto;padding:10px 0 2px}
figure{margin:0;flex:none;width:240px}figure img{width:240px;border-radius:8px;border:1px solid var(--edge);display:block}
figcaption{font-size:12.5px;color:var(--muted);margin-top:4px}figcaption b{color:var(--ink)}
.v{display:inline-block;padding:0 6px;border-radius:4px;font-size:11.5px;font-weight:700;background:var(--edge);color:var(--ink)}
</style>
<h1>Game census</h1>
<p class="lede">Every game type on every surface, ${views.length} game views at 390 px, from the test worlds. Each row: the league page's tabs (tap for the whole page), the game's row on Tonight opened in place, and its card on the Games tab. In red, what the standing check found.</p>
${sections.join("\n")}
`);
console.log(`[sheet] ${views.length} game views, ${jobs.length} frames · ${path.join(OUT, "index.html")}`);
