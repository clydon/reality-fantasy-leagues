/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// The game the party's screens are of (party.js): a real one that's long over (Titans at Bengals, November 1), played as if it were on now, so the room's a live one: its count to the next
// question, how long there is to answer, and what's said as something happens are the app's own. Its plays are in their own order, at times that put its questions where they're wanted: the waits
// between questions are the real ones (call-prompt.ts, five minutes at the least), and only what happens after everybody's answered comes sooner than it did.
//
//   const { game } = require("./party-game"); const g = game("half", at)      `at`: when it begins (ms)
//     "half"    a drive to answer first (which puts the five of them apart), then "A touchdown before halftime?", and there's one. About eight minutes
//     "third"   that one first, then after the half "Who scores next?", in the two teams' colours, and it's the Titans. About eight minutes
//   g.answer(url)      what ESPN says to that address just now;  g.asks: [when, the play it's asked after]: what the app will ask, checked here against its own rules
const fs = require("fs");
const path = require("path");
const replay = require("../../dev-test/espn-replay");
const ROOT = path.join(__dirname, "..", "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src"), "@db": path.join(ROOT, "db") } });
const { football } = jiti("../../../src/play/sports.ts");
const { promptsOf } = jiti("../../../src/lib/sports/call-prompt.ts");
const FILE = path.join(ROOT, "tests", "fixtures", "espn", "nfl-401873031.json");
const S = 1000;
/** Where each evening's plays are pinned, in seconds from its start (the play's place in the game: its time); those between are spread evenly. */
const PINS = {
  half: [[0, -3600], [62, -40], [63, 0], [64, 66], [77, 140], [82, 290], [83, 312], [84, 384], [94, 440], [95, 450], [96, 540], [99, 600], [100, 1400]],
  third: [[0, -3600], [82, -20], [83, 0], [84, 66], [94, 96], [95, 104], [96, 116], [99, 128], [100, 140], [106, 300], [107, 318], [108, 322], [109, 392], [120, 444], [121, 456], [122, 560], [128, 900]],
};
/** ESPN has a play this long after it happened. */
const FEED_MS = 4_000;
const COLOURS = { 4: "fb4f14", 10: "4b92db" };
const NAMES = { 4: "Bengals", 10: "Titans" };

function game(which, start) {
  const s = JSON.parse(fs.readFileSync(FILE, "utf8"));
  for (const c of s.header.competitions[0].competitors) Object.assign(c.team, { color: COLOURS[c.team.id], name: NAMES[c.team.id] });
  // (With no line on the game, as ESPN has it for some: which side scores next is asked, where how many points there'll be would have been.)
  delete s.pickcenter;
  const plays = football.timeline(s).filter((p) => !p.final);
  const pins = PINS[which];
  const at = plays.map((_, i) => {
    const k = pins.findLastIndex(([n]) => n <= i);
    const [[a, t], next] = [pins[k], pins[k + 1]];
    return start + S * (next ? t + ((i - a) / (next[0] - a)) * (next[1] - t) : t + (i - a) * 30);
  });
  const when = new Map(plays.map((p, i) => [String(p.id), new Date(at[i]).toISOString()]));
  let last = new Date(at[0]).toISOString();
  const d = s.drives ?? {};
  // (A play the timeline leaves out goes with the one before it.)
  for (const x of [...(d.previous ?? []), ...(d.current ? [d.current] : [])]) for (const p of x.plays ?? []) if (((last = when.get(String(p.id)) ?? last), p.wallclock)) p.wallclock = last;
  s.header.competitions[0].date = new Date(at[0]).toISOString();
  const event = String(s.header.id ?? s.header.competitions[0].id);
  const now = () => replay.asOf(s, Date.now() - FEED_MS, { sport: football });
  const answer = (u) => {
    if (/\/summary$/.test(u.pathname)) return now();
    if (!/\/scoreboard$/.test(u.pathname)) return { results: [] };
    const x = football.timeline(now()).filter((p) => !p.final).at(-1);
    return {
      season: { year: 2026, type: 2 }, leagues: [{ calendar: [] }],
      events: [{ id: event, date: new Date(at[0]).toISOString(), competitions: [{ status: { period: x?.period ?? 1, clock: 600, displayClock: x?.clock ?? "10:00", type: { name: "STATUS_IN_PROGRESS", state: "in", completed: false } }, broadcasts: [{ names: ["CBS"] }], situation: { lastPlay: { id: x?.id } }, competitors: s.header.competitions[0].competitors.map((c) => ({ homeAway: c.homeAway, score: String(x?.score[String(c.team.id)] ?? 0), team: c.team })) }] }],
    };
  };
  const sides = s.header.competitions[0].competitors.map((c) => ({ id: String(c.team.id), short: c.team.name, abbr: c.team.abbreviation, home: c.homeAway === "home" })).sort((a, b) => Number(a.home) - Number(b.home));
  const moved = football.timeline(s);
  const asks = promptsOf({ league: "football/nfl", plays: moved, sides, total: s.pickcenter?.[0]?.overUnder ?? null, homeBy: s.pickcenter?.[0]?.spread != null ? -s.pickcenter[0].spread : null, projections: [], people: Object.values(football.readBox(s).people), injuries: [], calls: [] })
    .filter((p) => p.at >= start - 5 * S)
    .map((p) => ({ at: Math.round((p.at - start) / S), kind: p.kind, odds: p.odds, ask: p.make.name ?? p.text ?? p.kind }));
  return { event, answer, asks, start };
}
module.exports = { game };
if (require.main === module) for (const w of Object.keys(PINS)) console.log(w, game(w, Date.now()).asks);
