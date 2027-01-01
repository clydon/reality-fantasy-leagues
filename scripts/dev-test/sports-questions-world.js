// Dev-only: one real game for the other sports' questions lab (src/new/dev/sports-questions-lab/world-<family>.json): only what the picker and the screen read of it, and the two sides in the colors
// they face each other in. From a game sports-season-tape.js has kept; no network.
//
//   node scripts/dev-test/sports-questions-world.js --league=basketball/nba --event=401810788
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
const { read } = require("./sports-questions");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? "").slice(k.length + 3) || d;
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src") } });
const { facing } = jiti(path.join(ROOT, "src", "lib", "team-look", "colours.ts"));
const LEAGUE = arg("league", "basketball/nba");
const FAM = LEAGUE.split("/")[0];
const OUT = path.join(ROOT, "src", "new", "dev", "sports-questions-lab", `world-${FAM}.json`);

const g = read().find((x) => x.id === arg("event"));
const sides = facing(...g.sides.map((s, i) => ({ ...s, name: s.short, home: i === 1 })));
const plays = g.plays.filter((p) => !p.final).map((p) => ({ id: p.id, at: p.at, period: p.period, half: p.half, clock: p.clock, text: p.text, kind: p.kind, team: p.team, people: p.people, score: p.score, deltas: p.deltas, spot: p.spot, shot: p.shot }));
const round = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v * 1000) / 1000]));
const keep = new Set(Object.keys(g.people));
fs.writeFileSync(OUT, `${JSON.stringify({ league: LEAGUE, event: g.id, sides, total: g.total, homeBy: g.homeBy, edge: g.edge == null ? null : Math.round(g.edge * 1000) / 1000, people: g.people, avg: Object.fromEntries(Object.entries(g.avg).filter(([k]) => keep.has(k)).map(([k, v]) => [k, round(v)])), plays })}\n`);
console.log(sides.map((s) => `${s.short} #${s.color}/${s.alt}`).join(", "), `${plays.length} plays, ${Math.round(fs.statSync(OUT).size / 1024)} KB`);
