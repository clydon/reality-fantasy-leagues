// Dev-only: the questions lab's game (src/new/dev/questions-lab/world.json): Bills at Patriots, December 6, 2026, which is one of the recorded games in tests/fixtures/espn. Only what the picker and the field
// read of it, and the two sides in the colors they face each other in. Run again only if the picker needs something more; light, no network.
//
//   node scripts/dev-test/questions-lab-world.js --averages=<file>      (each player's season average by its stat, as src/play/espn.ts averagesOf makes them; without it, the ones already in world.json)
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
const EVENT = "401873105";
const OUT = path.join(ROOT, "src", "new", "dev", "questions-lab", "world.json");
const jiti = require("jiti")(path.join(ROOT, "scripts", "dev-test", "x.js"), { alias: { "@": path.join(ROOT, "src") } });
const json = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const given = (process.argv.find((a) => a.startsWith("--averages=")) ?? "").slice(11);
const { factsOf, inputOf } = jiti(path.join(ROOT, "src", "play", "facts.ts"));
const { facing } = jiti(path.join(ROOT, "src", "lib", "team-look", "colours.ts"));

const facts = factsOf(EVENT, json(path.join(ROOT, "tests", "fixtures", "espn", `nfl-${EVENT}.json`)));
const averages = given ? json(given) : json(OUT).averages;
const o = inputOf(facts, facts.plays, averages, []);
const teams = json(path.join(ROOT, "tests", "fixtures", "espn", "nfl-teams.json")).sports[0].leagues[0].teams.map((x) => x.team);
/** What the recorded list of teams left out: a second color. */
const SECOND = { NE: "c60c30", BUF: "d50a0a" };
const sides = facing(...o.sides.map((s, i) => ({ ...s, home: i === 1, color: teams.find((t) => String(t.id) === s.id).color, alt: SECOND[s.abbr] })));
// What a play's drawn or settled from, and nothing else of it.
const plays = facts.plays.map(({ id, at, period, clock, text, kind, team, unit, score, deltas, spot }) => ({ id, at, period, clock, text, kind, team, unit, score, deltas, spot }));
const people = Object.fromEntries(Object.values(facts.people).map((p) => [p.id, { id: p.id, name: p.name, team: p.team, position: p.position }]));
fs.writeFileSync(OUT, `${JSON.stringify({ sides, total: o.total, homeBy: o.homeBy, averages, people, plays })}\n`);
console.log(sides, `${plays.length} plays, ${Math.round(fs.statSync(OUT).size / 1024)} KB`);
