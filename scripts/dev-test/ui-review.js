// Dev-only test bank: the UI review stage (docs/UI-REVIEW-RUBRIC.md). Any run that leaves shots in one folder per idea with a results
// file (e2e-create.js today; E3's marks next) is grouped here into review packets, one per kind of game, each with a manifest of what
// every shot is and what the game is in the engine's words. A reviewer (a person, or a Claude reviewer reading the packet) writes one
// verdict file per group in the rubric's shape; `report` merges them into the design list. Nothing here judges: it packs and merges.
//
//   node scripts/dev-test/ui-review.js pack   --run=<name> [--results=.ui-atlas/e2e/create/results.json,...] [--per=6]
//                                             groups by the idea's base (its first tap), up to --per ideas a group (the most different
//                                             paths first), every case's shots for each; writes .ui-atlas/review/<run>/<group>.manifest.json
//                                             and index.json (the groups, largest first)
//   node scripts/dev-test/ui-review.js report --run=<name>    merges .ui-atlas/review/<run>/verdicts/*.json into review.md: the
//                                             verdicts per screen, then each asked-for change with how many groups ask it
//
// A manifest: { group, base, rubric, ideas: [{ id, what, words, tape, cases: { couch|solo|bots: { objective, shots: [{ file, screen }] } } }] }.
// Shots are absolute paths (nothing copied). Needs nothing running.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const path = require("path");

const args = process.argv.slice(2);
const cmd = args[0];
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const RUN = opt("run", "e2e-create");
const OUT = path.resolve(".ui-atlas/review", RUN);
const RUBRIC = path.resolve("docs/UI-REVIEW-RUBRIC.md");

/** What each shot file is, by its name (e2e-create.js's; E3's marks add theirs here). */
const SCREENS = { "1-setup.jpg": "the setup as set (the whole sheet)", "2-made.jpg": "Made, with Undo", "3-game.jpg": "the game page", "4-games-tab.jpg": "its Games tab row", "stopped.jpg": "where a tap stopped" };

function words(row) {
  // The engine's words for the game (the sheet's own check), where the idea's page reads here.
  try {
    const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
    const C = require("../../src/lib/game/start-gallery/index.js");
    const { pageCtx } = jiti("../../src/lib/game/capability-rows.ts");
    const v = C.check(row.spec, C.pageFacts(pageCtx(row.page)));
    return (v.short && v.short.line) || null;
  } catch {
    return null;
  }
}

function pack() {
  // Every results file of e2e-create.js's three cases by default, shards included (results-<case>.shard<k>.json).
  const dirs = [".ui-atlas/e2e/create", ".ui-atlas/e2e/create/solo", ".ui-atlas/e2e/create/bots"];
  const files = opt("results", null)
    ? opt("results").split(",")
    : dirs.flatMap((d) => (fs.existsSync(d) ? fs.readdirSync(d).filter((f) => /^results(-[a-z]+)?(\.shard\d+)?\.json$/.test(f)).map((f) => path.join(d, f)) : []));
  const PER = Number(opt("per", 6));
  const Cap = require("../../src/lib/game/game-spec/capabilities.js");
  const rows = new Map(Cap.rowsOf(require("../../tests/fixtures/engine-capabilities.json")).map((r) => [r.id, r]));
  const byId = new Map();
  for (const f of files) {
    if (!fs.existsSync(f)) continue;
    const dir = path.dirname(path.resolve(f));
    for (const r of Object.values(JSON.parse(fs.readFileSync(f, "utf8")))) {
      if (!r.objective || r.objective.verdict === "skip") continue;
      const c = r.case || "couch";
      const folder = path.join(dir, r.id.replace(/[^a-z0-9._-]/gi, "_"));
      const shots = Object.keys(SCREENS)
        .map((n) => path.join(folder, n))
        .filter((p) => fs.existsSync(p) && fs.statSync(p).mtimeMs >= Date.parse(r.at) - 60_000)
        .map((p) => ({ file: p, screen: SCREENS[path.basename(p)] }));
      const e = byId.get(r.id) || { id: r.id, base: String(r.path[0] || "").split("@")[0], path: r.path, what: r.what, tape: r.tape, cases: {} };
      e.cases[c] = { objective: r.objective, shots };
      byId.set(r.id, e);
    }
  }
  const groups = new Map();
  for (const e of byId.values()) groups.set(e.base, [...(groups.get(e.base) || []), e]);
  fs.mkdirSync(path.join(OUT, "verdicts"), { recursive: true });
  const index = [];
  for (const [base, all] of [...groups].sort((a, b) => b[1].length - a[1].length)) {
    // The most different paths first: the bare base, then each new move.
    const seen = new Set();
    const ordered = [...all].sort((a, b) => a.path.length - b.path.length);
    const pick = [];
    for (const e of ordered) {
      const fresh = e.path.slice(1).some((m) => !seen.has(m)) || !pick.length;
      if (fresh && pick.length < PER) {
        pick.push(e);
        e.path.slice(1).forEach((m) => seen.add(m));
      }
    }
    for (const e of pick) e.words = words(rows.get(e.id) || {});
    const m = { group: base, base, rubric: RUBRIC, of: all.length, ideas: pick, verdict: path.join(OUT, "verdicts", `${base}.json`) };
    fs.writeFileSync(path.join(OUT, `${base}.manifest.json`), JSON.stringify(m, null, 1));
    index.push({ group: base, ideas: all.length, packed: pick.length, manifest: path.join(OUT, `${base}.manifest.json`) });
  }
  fs.writeFileSync(path.join(OUT, "index.json"), JSON.stringify(index, null, 1));
  console.log(`${index.length} groups from ${byId.size} ideas into ${OUT}`);
}

function report() {
  const dir = path.join(OUT, "verdicts");
  const vs = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"))) : [];
  const screens = new Map();
  const changes = new Map();
  for (const v of vs)
    for (const s of v.screens || []) {
      const k = s.screen || "?";
      const t = screens.get(k) || { works: {}, finished: {} };
      t.works[s.works] = (t.works[s.works] || 0) + 1;
      t.finished[s.finished] = (t.finished[s.finished] || 0) + 1;
      screens.set(k, t);
      for (const n of s.notes || []) {
        const key = `${k} · ${n.kind}: ${n.change}`;
        const c = changes.get(key) || { screen: k, kind: n.kind, change: n.change, what: n.what, groups: new Set() };
        c.groups.add(v.group);
        changes.set(key, c);
      }
    }
  const fmt = (o) => Object.entries(o).map(([k, n]) => `${n} ${k}`).join(", ");
  const lines = [`# UI review: ${RUN} (${new Date().toISOString().slice(0, 10)})`, "", `${vs.length} groups reviewed against docs/UI-REVIEW-RUBRIC.md.`, "", "## By screen", "", "| Screen | Works for a person | Feels finished |", "|---|---|---|"];
  for (const [k, t] of screens) lines.push(`| ${k} | ${fmt(t.works)} | ${fmt(t.finished)} |`);
  lines.push("", "## The changes asked for (most groups first)", "");
  for (const c of [...changes.values()].sort((a, b) => b.groups.size - a.groups.size)) lines.push(`- **${c.screen}** (${c.kind}, ${c.groups.size} group${c.groups.size === 1 ? "" : "s"}: ${[...c.groups].join(", ")}): ${c.change}. *Seen:* ${c.what}`);
  lines.push("", "## Each group", "");
  for (const v of vs) lines.push(`- **${v.group}:** ${v.summary || ""}`);
  fs.writeFileSync(path.join(OUT, "review.md"), lines.join("\n") + "\n");
  console.log(`${vs.length} verdicts merged: ${path.join(OUT, "review.md")}`);
}

if (cmd === "pack") pack();
else if (cmd === "report") report();
else console.log("Usage: node scripts/dev-test/ui-review.js pack|report --run=<name> (see the header comment)");
