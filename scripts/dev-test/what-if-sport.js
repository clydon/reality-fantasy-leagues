/* eslint-disable @typescript-eslint/no-require-imports */
// Dev-only: a real NBA week by categories for the Play lab: the box scores as ESPN gave them (recorded in .ui-atlas/play/nba, ignored),
// played by the engine a day at a time (tools/gameplay-bench/preview/what-if.cjs playWeek) into .ui-atlas/play/runs/nba-s-cats.json.
//
//   node scripts/dev-test/what-if-sport.js [--people=alex,jordan] [--each=5] [--pool=60] [--seed=51] [--dir=nba2]
//
// The pool is the week's most used players by minutes. Their headshots are fetched once into public/test-art/play (ignored).
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const W = require("../../tools/gameplay-bench/preview/what-if.cjs");
const Bench = require("../../tools/gameplay-bench/sports.cjs");
const DIR = path.join(".ui-atlas", "play", arg("dir", "nba2")), PIC = path.join("public", "test-art", "play");

const { sport } = Bench.resolve("basketball/nba", "categories");
const days = {}, who = {};
for (const f of fs.readdirSync(DIR).filter((x) => x.startsWith("box-")).sort()) {
  const day = f.slice(4, 12), box = sport.readBox(JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8")));
  for (const p of Object.values(box?.people ?? {})) {
    if (!Object.keys(p.stats).length) continue;
    (days[day] ??= {})[p.id] = p.stats;
    const w = (who[p.id] ??= { id: p.id, name: p.name, role: p.position, min: 0, games: 0 });
    w.min += p.stats.MIN || 0;
    w.games++;
  }
}
const pool = Object.values(who).sort((a, b) => b.min - a.min).slice(0, Number(arg("pool", 60)));
fs.mkdirSync(PIC, { recursive: true });
for (const p of pool) {
  const f = path.join(PIC, `nba-${p.id}.png`);
  if (!fs.existsSync(f)) execFileSync("curl", ["-s", `https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/${p.id}.png&w=350&h=254`, "-o", f]);
}
const world = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "world.json"), "utf8"));
const people = arg("people", "alex,jordan").split(",").map((x) => ({ id: x, name: x[0].toUpperCase() + x.slice(1) }));
const each = Number(arg("each", 5));
const row = Bench.resolve("basketball/nba", "categories").row.spec;
const spec = { spec: 1, span: { from: 1, to: null }, get: { by: "draft", each, order: "snake", own: "exclusive" }, count: { start: each }, score: row.score, rank: { by: "matchups" }, closes: "start" };
const ids = new Set(pool.map((p) => p.id));
let g;
try {
  g = W.playWeek(
  { league: "basketball/nba", label: "NBA", airAt: "2026-11-02T19:00:00-05:00", athletes: pool.map((p) => ({ id: p.id, name: p.name, role: p.role, photoUrl: `/test-art/play/nba-${p.id}.png` })), days: Object.keys(days).sort().map((d) => ({ day: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`, lines: Object.fromEntries(Object.entries(days[d]).filter(([id]) => ids.has(id))) })) },
  { people, spec, seed: Number(arg("seed", 51)), gameName: "Categories", userOf: (id) => world.users[id] ?? id, leagueId: "what-if-cats" }
  );
} catch (e) {
  const n = e.report?.analysis?.nodes?.[0]?.engine;
  console.error("Not playable:", n ? JSON.stringify(n.problems).slice(0, 900) : e.message, JSON.stringify(e.report?.gaps ?? e.report?.analysis?.runtimeSupport?.gaps ?? "").slice(0, 600));
  process.exit(1);
}
fs.mkdirSync(path.join(".ui-atlas", "play", "runs"), { recursive: true });
fs.writeFileSync(path.join(".ui-atlas", "play", "runs", "nba-s-cats.json"), JSON.stringify({ key: "nba-s-cats", label: "NBA, last week", seasonId: null, from: 1, ...g }));
const v = g.weeks.at(-1);
console.log(`${g.ms} ms for ${g.weeks.length} looks`, JSON.stringify(v.matchups?.last ?? null).slice(0, 400), v.table.map((r) => `${r.name}: ${r.team.map((id) => v.cast.find((c) => c.id === id)?.name).join(", ")}`));
console.log(JSON.stringify(Object.fromEntries(Object.entries(v).filter(([k]) => /cat|season/i.test(k)).map(([k, x]) => [k, k === "cast" || k === "castWeeks" ? "…" : x]))).slice(0, 1500));
