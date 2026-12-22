// The game-type plan's grid (docs/PLAN-game-types.md): reads tools/game-types/catalog.cjs and
//   node scripts/game-types-grid.js check        every family, base, main, rank, twist and dial value in the gameplay matrix has a home
//                                                (a module, or the rules-only list); every module's statuses are well formed. Exits 1 if not.
//   node scripts/game-types-grid.js md           writes docs/design-round/game-types-catalog.md (the catalog: sizes, benchmarks, the
//                                                modifier map, the status counts)
//   node scripts/game-types-grid.js html --out=<dir>
//                                                writes <dir>/game-types-grid.html and <dir>/img/*.jpg (the catalog's frames, scaled to
//                                                390 wide with Python's Pillow), the private page the user scans; publish it as an
//                                                Artifact. Frames are local renders with real pictures: never commit <dir>. --inline puts
//                                                the pictures in the page itself (how it's published: a version holds 511 files at most).
// The matrix is .ui-atlas/gameplay-matrix.json (`node scripts/gameplay-matrix.js build` makes it). A lane changes a status letter only
// with a frame that shows it; rerun `check`, `md` and `html` and republish.
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const C = require("../tools/game-types/catalog.cjs");

const ROOT = path.join(__dirname, "..");
const args = process.argv.slice(2);
const cmd = args[0] || "check";
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;

const STATUS = {
  B: { name: "Built", say: "built in its own design" },
  P: { name: "Partly", say: "built, but generic or missing part of what this asks" },
  D: { name: "Designed", say: "a recorded decision, not built" },
  M: { name: "Missing", say: "neither designed nor built" },
  "-": { name: "n/a", say: "this view doesn't carry it in this state" },
};

function matrix() {
  const file = path.join(ROOT, ".ui-atlas/gameplay-matrix.json");
  if (!fs.existsSync(file)) spawnSync(process.execPath, [path.join(ROOT, "scripts/gameplay-matrix.js"), "build"], { stdio: "ignore" });
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function homes() {
  const map = new Map();
  for (const m of C.MODULES) for (const id of m.on) map.set(id, [...(map.get(id) || []), m.id]);
  for (const id of C.RULES_ONLY) map.set(id, [...(map.get(id) || []), "rules"]);
  return map;
}

function check() {
  const problems = [];
  const seen = new Set();
  for (const m of C.MODULES) {
    if (seen.has(m.id)) problems.push(`module ${m.id} twice`);
    seen.add(m.id);
    if (!C.GROUPS.some((g) => g.id === m.group)) problems.push(`${m.id}: no group ${m.group}`);
    for (const k of ["G", "C", "E", "F", "grandma", "lover"]) if (!m[k]) problems.push(`${m.id}: no ${k}`);
    if (m.group === "lead") for (const k of ["chip", "watcher"]) if (!m[k]) problems.push(`${m.id}: a lead with no ${k}`);
    for (const v of C.VIEWS) {
      const s = m.s[v.id];
      if (typeof s !== "string" || s.length !== C.STATES.length || /[^BPDM-]/.test(s)) problems.push(`${m.id}.${v.id}: "${s}"`);
    }
  }
  const j = matrix();
  const map = homes();
  const wanted = j.features.filter((f) => /^(family|base|main|rank|twist|dial|auxiliary):/.test(f.id)).map((f) => f.id);
  const homeless = wanted.filter((id) => !map.has(id));
  const unknown = [...map.keys()].filter((id) => !wanted.includes(id));
  for (const id of homeless) problems.push(`no home: ${id}`);
  for (const id of unknown) problems.push(`not in the matrix: ${id}`);
  const life = new Set(C.MODULES.filter((m) => m.group === "life").map((m) => m.id));
  const witnessed = new Set(C.WITNESSES.flatMap((w) => w.modules));
  for (const w of C.WITNESSES) for (const id of w.modules) if (!seen.has(id)) problems.push(`witness ${w.id}: no module ${id}`);
  for (const m of C.MODULES) if (!life.has(m.id) && !witnessed.has(m.id)) problems.push(`no witness shows ${m.id}`);
  for (const f of C.FRAMES) if (!fs.existsSync(path.join(ROOT, ".ui-atlas/stories", f.file))) problems.push(`frame missing: ${f.file}`);
  console.log(JSON.stringify({ ok: !problems.length, modules: C.MODULES.length, modifiers: wanted.length, mapped: wanted.length - homeless.length, problems }, null, 1));
  if (problems.length) process.exitCode = 1;
}

function counts() {
  const by = {};
  for (const v of C.VIEWS) {
    by[v.id] = {};
    C.STATES.forEach((st, i) => {
      const c = { B: 0, P: 0, D: 0, M: 0 };
      for (const m of C.MODULES) { const x = m.s[v.id][i]; if (x !== "-") c[x]++; }
      by[v.id][st.id] = c;
    });
  }
  return by;
}

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const cell = (s) => String(s).replace(/\|/g, "\\|");

function md() {
  const out = [];
  out.push("# The game-type catalog");
  out.push("");
  out.push("> **Status (2026-12-19): the planning session's catalog**, generated from `tools/game-types/catalog.cjs` by");
  out.push("> `node scripts/game-types-grid.js md`; never edit this page by hand. The plan around it: [PLAN-game-types.md](../PLAN-game-types.md).");
  out.push("");
  out.push("Every module a game is drawn from, at its four sizes: **G** the glance line (a chip, the plate, the bell, the push), **C** the card");
  out.push("(the Games tab's closed card, the Games row, the watch along's row), **E** the expander (that card opened, the watch along's door, a card's");
  out.push("open), **F** the full tab on the game page. Each says what a grandma reads first and what a data lover finds one tap down.");
  out.push("");
  for (const g of C.GROUPS) {
    out.push(`## ${g.name}`);
    out.push("");
    out.push(g.say);
    out.push("");
    for (const m of C.MODULES.filter((x) => x.group === g.id)) {
      out.push(`### ${m.name} (\`${m.id}\`)`);
      out.push("");
      out.push(`- **G:** ${m.G}`);
      if (m.chip) out.push(`- **Chip:** ${m.chip}. **A watcher's:** ${m.watcher}`);
      out.push(`- **C:** ${m.C}`);
      out.push(`- **E:** ${m.E}`);
      out.push(`- **F:** ${m.F}`);
      out.push(`- **Grandma:** ${m.grandma} **Data lover:** ${m.lover}`);
      if (m.on.length) out.push(`- **Turned on by:** ${m.on.map((x) => `\`${x}\``).join(", ")}`);
      out.push(`- **Status** (${C.STATES.map((s) => s.id).join(", ")}): ${C.VIEWS.map((v) => `${v.name} \`${m.s[v.id]}\``).join("; ")}`);
      if (m.test) out.push(`- **Its cold-read test:** ${m.test.join(' ')}`);
      for (const n of m.notes || []) out.push(`- ${n}`);
      out.push("");
    }
  }
  out.push("## The rules every module obeys");
  out.push("");
  for (const r of C.RULES) out.push(`- **${r.name}:** ${r.say}`);
  out.push("");
  out.push(`Dial values that change no module (they say themselves in Rules and the move's own control): ${C.RULES_ONLY.map((x) => `\`${x}\``).join(", ")}.`);
  out.push("");
  out.push("## Sideways swiping, by place");
  out.push("");
  out.push("The user, 2026-12-19 ~11:05 PM (relayed): \"I'm open to horizontal swipe scrolling if it's clear that that ability is there. Only if you conclude it's a valuable option.\" Only where it's plain to see (the next card peeking, a pager or dots, arrows).");
  out.push("");
  for (const x of C.SWIPE) out.push(`- **${x.where}:** ${x.verdict}. ${x.why}`);
  out.push("");
  out.push("## Status by view and state");
  out.push("");
  out.push("Counts of modules a view carries in a state: built / partly / designed / missing (n/a left out).");
  out.push("");
  out.push(`| View | ${C.STATES.map((s) => s.name).join(" | ")} |`);
  out.push(`|---|${C.STATES.map(() => "---").join("|")}|`);
  const by = counts();
  for (const v of C.VIEWS) out.push(`| ${cell(v.name)} | ${C.STATES.map((s) => { const c = by[v.id][s.id]; return c.B + c.P + c.D + c.M ? `${c.B} / ${c.P} / ${c.D} / ${c.M}` : "—"; }).join(" | ")} |`);
  out.push("");
  const file = path.join(ROOT, "docs/design-round/game-types-catalog.md");
  fs.writeFileSync(file, out.join("\n"));
  console.log(file);
}

function html() {
  const dir = path.resolve(arg("out", path.join(ROOT, ".ui-atlas/stories/game-types-grid")));
  fs.mkdirSync(path.join(dir, "img"), { recursive: true });
  // A frame is read from this folder's .ui-atlas/stories, else another lane's (--frames-from=<folder,...>; the sports lane's folder by
  // default, whose frames never travel with a merge); one found nowhere is left out of the page and named.
  const roots = [ROOT, ...arg("frames-from", path.join(ROOT, "..", "rfl-sports-l6")).split(",")].map((r) => path.join(path.resolve(r), ".ui-atlas/stories"));
  const all = C.FRAMES.map((f) => ({ ...f, src: roots.map((r) => path.join(r, f.file)).find((p) => fs.existsSync(p)), img: "" }));
  const frames = all.filter((f) => f.src);
  // One picture a frame however many cells it closes, named by what's in it, so a line added or taken out renames nothing and a publish sends
  // only what's new (a version holds 511 files: the counted names had it at 595 for 530 pictures, lane 7 part 16).
  const md5 = (p) => require("crypto").createHash("md5").update(fs.readFileSync(p)).digest("hex").slice(0, 8);
  for (const f of frames) f.img = `img/${path.basename(f.file, ".png").replace(/[^\w-]+/g, "-")}-${md5(f.src)}.jpg`;
  for (const f of all) if (!f.src) console.error(`left out (no frame): ${f.file}`);
  // The list goes on stdin: 190 frames' paths passed Windows' command-line limit and the copy failed with no error (lane 7 part 2).
  const py = `import sys\nfrom PIL import Image\nfor a in sys.stdin.read().splitlines():\n    src, dst = a.split('::')\n    im = Image.open(src).convert('RGB')\n    w = 390\n    im = im.resize((w, round(im.height * w / im.width)))\n    im.save(dst, quality=82)\n`;
  const r = spawnSync("python", ["-c", py], { encoding: "utf8", input: [...new Map(frames.map((f) => [f.img, f])).values()].map((f) => `${f.src}::${path.join(dir, f.img)}`).join("\n") });
  if (r.error || r.status) throw new Error(r.error?.message ?? r.stderr);
  const data = {
    states: C.STATES, views: C.VIEWS, groups: C.GROUPS, status: STATUS, rules: C.RULES,
    modules: C.MODULES.map((m) => ({ id: m.id, group: m.group, name: m.name, G: m.G, chip: m.chip || null, watcher: m.watcher || null, C: m.C, E: m.E, F: m.F, grandma: m.grandma, lover: m.lover, on: m.on, s: m.s, notes: [...(m.test ? [`Its cold-read test: ${m.test.join(' ')}`] : []), ...(m.notes || [])] })),
    witnesses: C.WITNESSES,
    swipe: C.SWIPE,
    frames: frames.map(({ img, view, state, module, game, say }) => ({ img, view, state, module, game, say })),
    counts: counts(),
  };
  // --inline: the pictures in the page itself (WebP, 360 wide), so a republish is one file whatever changed, never hundreds of names.
  if (args.includes("--inline")) {
    const pics = {};
    const names = [...new Set(data.frames.map((f) => f.img))];
    const small = `import sys, io, base64, json
from PIL import Image
out = {}
for a in sys.stdin.read().splitlines():
    im = Image.open(a).convert('RGB')
    im = im.resize((360, round(im.height * 360 / im.width)))
    b = io.BytesIO()
    im.save(b, 'WEBP', quality=50, method=6)
    out[a] = base64.b64encode(b.getvalue()).decode()
print(json.dumps(out))
`;
    const s = spawnSync("python", ["-c", small], { encoding: "utf8", maxBuffer: 1e9, input: names.map((n) => path.join(dir, n)).join("\n") });
    if (s.error || s.status) throw new Error(s.error?.message ?? s.stderr);
    const got = JSON.parse(s.stdout);
    names.forEach((n, i) => (pics[i] = `data:image/webp;base64,${got[path.join(dir, n)]}`));
    data.pics = pics;
    data.frames = data.frames.map((f) => ({ ...f, img: names.indexOf(f.img) }));
  }
  const tpl = fs.readFileSync(path.join(ROOT, "tools/game-types/grid.html"), "utf8");
  const page = tpl.replace("/*DATA*/null", JSON.stringify(data).replace(/</g, "\\u003c"));
  fs.writeFileSync(path.join(dir, "game-types-grid.html"), page);
  console.log(JSON.stringify({ page: path.join(dir, "game-types-grid.html"), files: [...new Set(frames.map((f) => f.img))] }, null, 1));
}

// Lane 7: the open cells (P, D, M) of the fourteen kept tiles (tools/game-types/tiles.cjs), thin views first, then the most played
// tile first. A cell is a module's, so one shared by several tiles is listed once, under the first that draws it, with the others named.
function open() {
  const T = require("../tools/game-types/tiles.cjs");
  const byId = new Map(C.MODULES.map((m) => [m.id, m]));
  const owners = new Map(); // module -> [{ tile, option }]
  const own = (mod, tile, option) => { if (!byId.has(mod)) throw new Error(`tiles.cjs: no module ${mod}`); owners.set(mod, [...(owners.get(mod) || []), { tile, option }]); };
  for (const t of T.TILES) {
    for (const m of [...t.modules, ...T.LIFE, ...(t.drafts ? ["draft-card"] : [])]) own(m, t, null);
    for (const [opt, mods] of Object.entries(t.options)) for (const m of mods) own(m, t, opt);
  }
  const Menu = require("../src/lib/game/start-gallery/menu.js");
  const label = ({ tile, option }) => (option ? `${tile.name} › ${Menu.FOLDS[option] ? Menu.FOLDS[option].as : option}` : tile.name);
  const viewName = Object.fromEntries(C.VIEWS.map((v) => [v.id, v.name]));
  const lines = [];
  const total = { P: 0, D: 0, M: 0 };
  const perView = [];
  for (const v of T.VIEW_ORDER) {
    const rows = [];
    for (const t of T.TILES) {
      for (const [mod, list] of owners) {
        const first = list[0];
        if (first.tile !== t) continue;
        const m = byId.get(mod);
        const open = C.STATES.map((st, i) => ({ st, x: m.s[v][i] })).filter((c) => "PDM".includes(c.x));
        if (!open.length) continue;
        for (const c of open) total[c.x]++;
        const others = [...new Set(list.slice(1).map(label))].filter((n) => n !== label(first));
        rows.push(`| ${cell(label(first))} | ${cell(m.name)} (\`${mod}\`) | ${open.map((c) => `${c.st.id} **${c.x}**`).join(", ")} | ${cell(others.join("; ") || "")} |`);
      }
    }
    perView.push([v, rows.length]);
    lines.push(`## ${viewName[v]}`, "");
    if (!rows.length) { lines.push("Nothing open.", ""); continue; }
    lines.push("| First tile | Module | Open states | Also drawn by |", "|---|---|---|---|", ...rows, "");
  }
  const head = [
    "# Lane 7: the open cells of the 14 kept tiles",
    "",
    "Written by `node scripts/game-types-grid.js open` from tools/game-types/catalog.cjs (the statuses) and tools/game-types/tiles.cjs",
    "(each tile's modules, and the modules its folded options add where they show differently). Shows only: sports cells are the",
    "sports lane's. A cell is a module's at one view and one state; one shared by several tiles is listed once, under the most played",
    "tile that draws it. P partly built, D designed, M missing. The thin views come first, then the tiles most played first.",
    "",
    `Open: ${total.P + total.D + total.M} cells (${total.M} missing, ${total.P} partly, ${total.D} designed). Rerun after every part.`,
    "",
    "| View | Modules with an open cell |",
    "|---|---|",
    ...perView.map(([v, n]) => `| ${viewName[v]} | ${n} |`),
    "",
  ];
  const file = path.join(ROOT, "docs/design-round/l7-open-cells.md");
  const parts = fs.existsSync(file) ? (fs.readFileSync(file, "utf8").split("<!-- parts -->")[1] || "") : "";
  fs.writeFileSync(file, [...head, ...lines].join("\n") + "\n<!-- parts -->" + (parts || "\n## The parts\n\nNone done yet.\n"));
  console.log(`${file}: ${total.P + total.D + total.M} open (M ${total.M}, P ${total.P}, D ${total.D})`);
}

const run = { check, md, html, open }[cmd];
if (run) run();
else console.error(`unknown command ${cmd}: check | md | html --out=<dir> | open`);
