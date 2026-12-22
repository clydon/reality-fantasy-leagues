// The matchup read's Players sheets (src/lib/server/sports/pick-matchup.ts readPickMatchup): what's asked and when (each team's depth
// chart; the game's own list from an hour before its start; the summary's injury report), the answer said to be changing (`lineups`:
// "due" from then until the list is out, "late" when ESPN was slow), and that a slow ESPN never holds the rest up: the sheet goes without,
// and the next read has it. A made-up provider on the anonymised team (tests/fixtures/espn-players-sheet/nfl-team-2026.json), ESPN's summary and
// the database stood in for: no network, no server.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { pool } = jiti("../src/lib/server/pool.ts");
const { readPickMatchup } = jiti("../src/lib/server/sports/pick-matchup.ts");
const { forgetLive } = jiti("../src/lib/server/sports/live-proxy.ts");
const E = jiti("../src/lib/server/sports/espn.ts");
const NIGHT = require("./fixtures/espn-players-sheet/nfl-team-2026.json");

const LEAGUE = "football/zt-sheet";
const [US, THEM] = ["9017", "9012"];
const MIN = 60_000;
const DEPTH = E.readDepthChart(NIGHT.depth);
const LIST = E.readGameList(LEAGUE, NIGHT.list);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
pool.query = async () => ({ rows: [], rowCount: 0 });

/** A provider whose one game starts at `at`, and what's been asked of it for who plays; `o` answers otherwise. */
function provider(at, o = {}) {
  const asked = [];
  const team = (id) => ({ id, name: `Zt ${id}`, also: [], abbreviation: id });
  const side = (id, home) => ({ team: team(id), person: null, home, score: o.final ? "10" : null, winner: null, place: null });
  const game = { id: "g1", league: LEAGUE, name: "Zt game", short: null, at: new Date(at).toISOString(), state: o.final ? "post" : at <= Date.now() ? "in" : "pre", final: !!o.final, called: null, season: 2026, stage: "regular", note: null, competitors: [side(US, false), side(THEM, true)], parts: [], odds: null };
  return {
    asked,
    p: {
      id: "espn",
      name: "ESPN",
      schedule: async () => [game],
      teams: async () => ({ league: LEAGUE, name: null, teams: [team(US), team(THEM)] }),
      calendar: async () => null,
      roster: async (league, id) => (id === US ? E.readRoster(NIGHT.roster) : []),
      depthChart: async (league, id) => (asked.push(`depth ${id}`), id === US ? (o.depth ? o.depth() : DEPTH) : null),
      gameList: async (league, event, id, go) => (asked.push(`list ${id}${go?.over ? " final" : ""}`), id === US ? (o.list ? o.list() : LIST) : null),
    },
  };
}
const read = async (p, opts = {}) => {
  forgetLive();
  const from = Date.now();
  const m = await readPickMatchup(LEAGUE, "g1", US, THEM, { providers: [p], base: "http://stand-in.invalid", ...opts });
  return { m, us: m.sides[0], took: Date.now() - from };
};
const first = (side) => side.sheet.units[0].groups[0].label;

test.beforeEach((t) => {
  // The game's summary as ESPN has it: its injury report, nothing else a sheet reads.
  t.mock.method(globalThis, "fetch", async () => new Response(JSON.stringify(NIGHT.summary), { status: 200, headers: { "content-type": "application/json" } }));
});

test("days off: the depth charts alone, who's expected to start, and nothing about to change", async () => {
  const { asked, p } = provider(Date.now() + 3 * 24 * 60 * MIN);
  const { m, us } = await read(p);
  assert.deepEqual(asked.sort(), [`depth ${THEM}`, `depth ${US}`], "the game's own list isn't asked for");
  assert.equal(first(us), "Expected to start");
  assert.equal(m.lineups, undefined);
  assert.equal(us.roster.length, 78);
  assert.equal(m.sides[1].sheet.units.length, 0, "a roster with nobody on it");
});

test("from an hour before: the game's list is asked for, due until it says who started", async () => {
  const none = provider(Date.now() + 50 * MIN, { list: () => null });
  const before = await read(none.p);
  assert.ok(none.asked.includes(`list ${US}`));
  assert.deepEqual([before.m.lineups, first(before.us)], ["due", "Expected to start"]);
  const out = provider(Date.now() - 5 * MIN);
  const after = await read(out.p);
  assert.deepEqual([first(after.us), after.us.sheet.starters], ["Starters", 23 - 1], "the one ruled out isn't among them");
  // The other side's list isn't out: still due.
  assert.equal(after.m.lineups, "due");
});

test("the game over: the final's own list, and nothing due", async () => {
  const { asked, p } = provider(Date.parse(NIGHT.summary.header.competitions[0].date), { final: true });
  const { m, us } = await read(p);
  assert.ok(asked.includes(`list ${US} final`));
  assert.deepEqual([us.sheet.starters, us.sheet.out, m.lineups], [22, 13, undefined]);
});

test("a game that isn't on this season's schedule: when it was, from its own summary", async () => {
  const { asked, p } = provider(Date.now() + 3 * 24 * 60 * MIN);
  const { us, m } = await read({ ...p, schedule: async () => (await p.schedule()).map((g) => ({ ...g, id: "another" })) });
  assert.ok(asked.includes(`list ${US} final`), "asked for as the final it is");
  assert.deepEqual([us.sheet.starters, us.sheet.out, m.lineups], [22, 13, undefined]);
  // And with no list of it to be had: nobody's expected to start a game that's over.
  const none = provider(Date.now(), { list: () => null });
  const old = await read({ ...none.p, schedule: async () => (await none.p.schedule()).map((g) => ({ ...g, id: "another" })) });
  assert.deepEqual([first(old.us), old.m.lineups], ["Quarterback", undefined]);
});

test("ESPN slow to say who plays: answered without it, said to be late, and had by the next read", async () => {
  let kept = null;
  const { p } = provider(Date.now() + 3 * 24 * 60 * MIN, { depth: async () => kept ?? (await wait(1500), (kept = DEPTH)) });
  const slow = await read(p);
  assert.ok(slow.took < 1200, `answered in ${slow.took} ms`);
  assert.equal(slow.m.lineups, "late");
  assert.deepEqual([first(slow.us), slow.us.sheet.units[0].groups.at(-1).label], ["Quarterback", "Out"], "by position, who's out last");
  await wait(1200);
  const next = await read(p);
  assert.deepEqual([next.m.lineups, first(next.us)], [undefined, "Expected to start"]);
  // One that fails is no answer, not a late one.
  const broken = await read(provider(Date.now() + 3 * 24 * 60 * MIN, { depth: async () => { throw new Error("ESPN answered 503"); } }).p);
  assert.deepEqual([broken.m.lineups, first(broken.us)], [undefined, "Quarterback"]);
});

test("a question being started reads the matchup without the sheets, and asks nothing for them", async () => {
  const { asked, p } = provider(Date.now() + 50 * MIN);
  const { m, us } = await read(p, { fresh: true });
  assert.deepEqual([asked, us.sheet, m.lineups], [[], null, undefined]);
  assert.equal(us.roster.length, 78);
});
