// The mid-game calls' proof (docs/design-round/midgame-calls.md): what a question maker would have asked in real NFL games, and how each
// came out. Every question with its moment, its line and its result, graded by the app's own windows (final.ts partGame); how many a
// game and the real minutes between them; how evenly each kind's answers split. Reads kept answers only: the week's games
// (midgame-games.js) and its projections (.ui-atlas/midgame), and with --season the 2025 season's summaries (espn-snapshot.js --summaries)
// with its weeks' projections (--fetch-projections asks Sleeper once a week, kept beside the tape). No server, no database.
//
//   node scripts/dev-test/midgame-proof.js [--src=<a worktree's src: whose picker>] [--picker=<file under it>] [--season] [--list] [--json=<out>]
//   node scripts/dev-test/midgame-proof.js --fetch-projections
/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require("fs");
const os = require("os");
const path = require("path");
const zlib = require("zlib");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const has = (k) => process.argv.includes(`--${k}`);
const SRC = path.resolve(arg("src", path.join(__dirname, "../../src")));
const jiti = require("jiti")(__filename, { alias: { "@": SRC, "@db": path.join(SRC, "../db") } });
const at = (f) => jiti(path.join(SRC, f));
const { sportOf } = at("lib/sports/index.ts");
const { storedGame, partGame, keptPlays } = at("lib/sports/final.ts");
const { playersOf, slimSleeper } = at("lib/sports/projections.ts");
const { readInjuries } = at("lib/sports/live-status.ts");
const KEPT = path.join(__dirname, "../../.ui-atlas/midgame");
const TAPES = path.join(os.homedir(), "rfl-tapes/sports");

async function fetchProjections() {
  const pos = ["QB", "RB", "WR", "TE", "K"].map((p) => `position[]=${p}`).join("&");
  const dir = path.join(TAPES, "projections-2025");
  fs.mkdirSync(dir, { recursive: true });
  for (let w = 1; w <= 18; w++) {
    const f = path.join(dir, `${w}.json`);
    if (fs.existsSync(f)) continue;
    const r = await fetch(`https://api.sleeper.app/projections/nfl/2025/${w}?season_type=regular&${pos}`, { headers: { "user-agent": "gameyourshow" } });
    if (!r.ok) throw new Error(`week ${w}: ${r.status}`);
    fs.writeFileSync(f, JSON.stringify(slimSleeper(await r.json())));
    await new Promise((x) => setTimeout(x, 500));
  }
  console.log("kept", fs.readdirSync(dir).length, "weeks");
}

/** The games: `{ id, summary, rows }`, the week's or the season's. */
function* games(season = has("season")) {
  const only = arg("events", "").split(",").filter(Boolean);
  if (!season) {
    const rows = JSON.parse(fs.readFileSync(path.join(KEPT, "sleeper-nfl-2026-15.json"), "utf8"));
    for (const f of fs.readdirSync(path.join(KEPT, "games")).sort()) {
      const id = f.slice(0, -5);
      if (!only.length || only.includes(id)) yield { id, rows, summary: JSON.parse(fs.readFileSync(path.join(KEPT, "games", f), "utf8")) };
    }
    return;
  }
  const tape = JSON.parse(fs.readFileSync(path.join(TAPES, "football-nfl-2025.json"), "utf8"));
  const byWeek = {};
  for (const e of tape.events) {
    if (e.stage !== "regular" || (only.length && !only.includes(e.id))) continue;
    const pf = path.join(TAPES, "projections-2025", `${e.week}.json`);
    const sf = path.join(TAPES, "football-nfl-2025/summaries", `${e.id}.json.gz`);
    if (!fs.existsSync(pf) || !fs.existsSync(sf)) continue;
    byWeek[e.week] ??= JSON.parse(fs.readFileSync(pf, "utf8"));
    yield { id: e.id, rows: byWeek[e.week], summary: JSON.parse(zlib.gunzipSync(fs.readFileSync(sf))) };
  }
}

/** What a question maker is given for a game, whole (`calls`: the couch's own). */
function inputOf(g, calls = []) {
  const sport = sportOf("football/nfl");
  const s = g.summary;
  const box = sport.readBox(s);
  const sides = s.header.competitions[0].competitors
    .map((c) => ({ id: String(c.team.id), short: c.team.name ?? c.team.displayName.split(" ").pop(), abbr: c.team.abbreviation, home: c.homeAway === "home" }))
    .sort((a, b) => Number(a.home) - Number(b.home));
  const pc = s.pickcenter?.[0];
  return {
    league: "football/nfl",
    plays: sport.timeline(s),
    sides,
    total: pc?.overUnder ?? null,
    // The home side's (negative: favored).
    spread: pc?.spread ?? null,
    projections: playersOf(g.rows, sides.map((x) => ({ id: x.id, abbreviation: x.abbr }))),
    people: Object.values(box?.people ?? {}),
    injuries: readInjuries(s),
    calls,
  };
}
/** A game ready to grade against. */
const gradable = (g, plays) => ({ ...storedGame(sportOf("football/nfl"), g.summary), plays: keptPlays(plays) });

/** How a question came out: the right answer's value ("over", a side's id, "Punt"), null when it doesn't count, with the number. */
function resultOf(p, stored, sides) {
  const w = partGame(stored, p.make.part);
  if (!w?.decided) return { answer: null, why: "never settled" };
  const when = { opensAt: w.opensAt ?? null, decidedAt: w.game.callAt ?? w.decidedAt ?? null };
  if (p.kind === "drive") return { answer: w.game.call ?? null, value: null, ...when };
  if (p.kind === "winner") {
    const [a, b] = sides.map((s) => w.game.sides.find((x) => x.id === s.id));
    return { answer: a.score === b.score ? null : a.score > b.score ? a.id : b.id, value: `${a.score}-${b.score}`, ...when };
  }
  const v = p.kind === "points" ? w.game.sides.reduce((n, x) => n + x.score, 0) : (w.game.lines[p.person]?.[p.make.stat] ?? 0);
  return { answer: v > p.make.line ? "over" : "under", value: v, ...when };
}
module.exports = { games, inputOf, gradable, resultOf, at, KEPT, sportOf };

const mid = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];

function main() {
  const { promptsOf } = at(arg("picker", "lib/sports/call-prompt.ts"));
  const all = [];
  const perGame = [];
  const gaps = [];
  for (const g of games()) {
    const input = inputOf(g);
    const stored = gradable(g, input.plays);
    const asked = promptsOf(input);
    const name = `${input.sides[0].abbr} at ${input.sides[1].abbr}`;
    perGame.push(asked.length);
    if (has("list")) console.log(`\n${name} (${g.id})`);
    asked.forEach((p, i) => {
      const from = input.plays.find((x) => x.id === p.id);
      const r = resultOf(p, stored, input.sides);
      if (i) gaps.push((p.at - asked[i - 1].at) / 60000);
      const x = { game: g.id, name, q: from.period, clock: from.clock, brk: from.kind, ask: p.ask, text: p.text, kind: p.kind, stat: p.make.stat, line: p.make.line ?? null, part: p.make.words?.label, team: p.team, sides: input.sides, spread: input.spread, at: p.at, closesIn: r.opensAt ? Math.round((r.opensAt - p.at) / 1000) : null, ...r };
      all.push(x);
      if (has("list")) console.log(`  Q${x.q} ${String(x.clock).padEnd(6)}${x.brk.padEnd(16)}${(x.text ?? x.ask).padEnd(76)}→ ${x.kind === "winner" ? (input.sides.find((s) => s.id === x.answer)?.short ?? "level") : x.answer}${x.value != null ? ` (${x.value})` : ""}  closes in ${x.closesIn}s`);
    });
  }
  console.log(`\n${all.length} questions in ${perGame.length} games: ${(all.length / perGame.length).toFixed(1)} a game (${Math.min(...perGame)} to ${Math.max(...perGame)}); real minutes between: middle ${mid(gaps)?.toFixed(0)}, shortest ${Math.min(...gaps).toFixed(0)}, longest ${Math.max(...gaps).toFixed(0)}`);
  const key = (x) => (x.kind === "player" ? `${x.stat} · ${x.part}` : x.kind === "drive" ? x.kind : `${x.kind} · ${x.part}`);
  const by = {};
  for (const x of all) (by[key(x)] ??= []).push(x);
  for (const [k, xs] of Object.entries(by).sort((a, b) => b[1].length - a[1].length)) {
    const count = {};
    for (const x of xs) {
      const a = x.kind === "winner" ? (x.answer == null ? "level" : x.answer === x.sides[1].id ? "home" : "away") : (x.answer ?? "doesn't count");
      count[a] = (count[a] ?? 0) + 1;
    }
    console.log(`  ${k.padEnd(34)}${String(xs.length).padStart(5)}  ${Object.entries(count).sort((a, b) => b[1] - a[1]).map(([a, n]) => `${a} ${Math.round((n / xs.length) * 100)}%`).join(", ")}`);
  }
  if (arg("json")) fs.writeFileSync(arg("json"), JSON.stringify(all));
}
if (require.main === module) {
  if (has("fetch-projections")) void fetchProjections();
  else main();
}
