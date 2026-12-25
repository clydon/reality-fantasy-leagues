/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// Channels on a phone that's never been to Home (src/lib/server/sports/first.ts, sent with the home read): never a score in it, for someone who
// holds scores or someone who shows them; only what's kept, whatever its age, and nobody asked for the rest; a week cut at the first day nobody
// has asked for. What the page makes of it is tests/hub-channels.test.js's. The database is stood in for. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(__dirname, "..", "src") } });
const { pool } = jiti("../src/lib/server/pool.ts");
const { firstSport } = jiti("../src/lib/server/sports/first.ts");

const NFL = "football/nfl";
const NOW = Date.parse("2026-10-18T18:26:00Z"); // a Sunday, 2:26 PM in New York
const team = (id, name, abbreviation, home, o) => ({ home, place: null, person: null, score: null, winner: null, record: "3-2", team: { id, name, also: [name.split(" ").at(-1)], abbreviation }, ...o });
const event = (id, at, o = {}, sides = [{}, {}]) => ({
  id, at, league: NFL, leagueName: { name: "National Football League", short: "NFL" }, name: id, short: id, note: null, odds: null, clock: null, final: false, parts: [], stage: "regular", state: "pre", bestOf: null, called: null, season: 2026, networks: ["CBS"],
  competitors: [team("17", "New England Patriots", "NE", true, sides[0]), team("20", "New York Jets", "NYJ", false, sides[1])],
  ...o,
});
const LIVE = event("on", "2026-10-18T17:00Z", { state: "in", clock: { half: false, detail: "0:56 - 2nd", period: 2, display: "0:56" } }, [{ score: "21" }, { score: "7" }]);
const OVER = event("over", "2026-10-17T17:00Z", { state: "post", final: true, note: "Final/OT" }, [{ score: "33", winner: true }, { score: "30", winner: false }]);
const DAYS = Array.from({ length: 9 }, (_, i) => new Date(Date.UTC(2026, 9, 17 + i)).toISOString().slice(0, 10));
const CALENDAR = {
  season: 2026, now: 2, label: "2026", leagueName: { name: "National Football League", short: "NFL" }, days: [],
  stages: [{ type: 2, stage: "regular", name: "Regular Season", from: "2026-09-06T07:00Z", to: "2027-01-13T07:59Z" }, { type: 3, stage: "post", name: "Postseason", from: "2027-01-13T08:00Z", to: "2027-02-16T07:59Z" }],
  weeks: [["Week 6", "2026-10-14T07:00Z", "2026-10-21T06:59Z"], ["Week 7", "2026-10-21T07:00Z", "2026-10-28T06:59Z"]].map(([label, from, to]) => ({ type: 2, label, from, to, detail: null })),
};

/** The database as the read meets it: who I follow, and what's kept (`kept`: by key; an array: [value, when it's past its time]). */
function database(kept) {
  const asked = [];
  pool.query = async (sql, values) => {
    asked.push(sql);
    if (/FROM sports_cache/.test(sql)) return { rows: values[0].flatMap((key) => (key in kept ? [{ key, value: kept[key][0], expires_at: kept[key][1] == null ? null : new Date(kept[key][1]) }] : [])) };
    if (/FROM team_follows/.test(sql)) return { rows: [{ user_id: "me", league: NFL, team_id: "17", name: "New England Patriots", short: "Patriots", abbreviation: "NE", color: "002a5c", my_team: true, who: "Alex", mine: true, created_at: new Date(NOW) }] };
    if (/FROM league_follows/.test(sql)) return { rows: [{ league: NFL, user_id: "me", who: "Alex" }] };
    if (/SELECT 1 FROM couch_members/.test(sql)) return { rows: [{}], rowCount: 1 };
    if (/FROM couch_pictures/.test(sql)) return { rows: [{ key: `team:${NFL}:17`, couch_id: "c", version: 2 }] };
    return { rows: [], rowCount: 0 };
  };
  return asked;
}
const inTime = NOW + 60_000;
const whole = () => ({
  [`espn:calendar:${NFL}`]: [CALENDAR, inTime],
  [`espn:teams:${NFL}`]: [{ teams: [{ id: "17", name: "New England Patriots", color: "002a5c" }, { id: "20", name: "New York Jets", color: "115740" }] }, inTime],
  ...Object.fromEntries(DAYS.map((d) => [`espn:events:${NFL}:${d}`, [d === "2026-10-17" ? [OVER] : d === "2026-10-18" ? [LIVE] : d === "2026-10-25" ? [event("next", "2026-10-25T17:00Z")] : [], inTime]])),
});
const HOLDS = { hides: true, own: { seasons: {}, leagues: {} } };
const ask = (o = {}) => firstSport({ userId: "me", couchId: "c", tz: "America/New_York", games: [], scores: HOLDS, now: NOW, ...o });
const gamesOf = (f) => f.week.days.flatMap((d) => d.games);

test("never a score in it, nor how a game stands: for someone who holds them, and for someone who doesn't", async () => {
  for (const scores of [HOLDS, { ...HOLDS, hides: false }]) {
    database(whole());
    const f = await ask({ scores });
    assert.deepEqual(gamesOf(f).map((g) => g.id), ["over", "on", "next"], "the games themselves are there");
    for (const g of gamesOf(f)) {
      assert.deepEqual([g.state, g.final, g.clock, g.note], ["pre", false, null, null], g.id);
      for (const s of g.sides) assert.deepEqual([s.score, s.winner, s.record], [null, null, null], g.id);
    }
    assert.doesNotMatch(JSON.stringify(f), /"(21|33|30)"|0:56|2nd|OT|3-2|"(in|post)"/);
    assert.deepEqual(f.scores, scores, "only when they show");
  }
});

test("what the page asks next, under the days it asks for: my teams, the week from yesterday, each league's now, the couch's pictures", async () => {
  const asked = database(whole());
  const f = await ask();
  assert.deepEqual([f.couchId, f.leagues, f.from, f.to, f.fresh, f.week.down], ["c", [NFL], "2026-10-17", "2026-10-25", true, []]);
  assert.deepEqual([f.follows.teams[0].short, f.follows.teams[0].you, f.nows[0].week, f.nows[0].on], ["Patriots", true, "Week 6", true]);
  assert.deepEqual(gamesOf(f)[1].sides.map((s) => [s.short, s.color]), [["Jets", "115740"], ["Patriots", "002a5c"]], "in their colours, which a day comes without");
  assert.ok(f.pictures[`team:${NFL}:17`]);
  assert.equal(asked.filter((q) => /sports_cache/.test(q)).length, 1, "what's kept, in one read");
  assert.equal((await ask({ tz: "Asia/Tokyo" })).from, "2026-10-18", "from the phone's own yesterday");
});

test("only what's kept: a day past its time is still who plays and when; from the first day nobody's asked for, the week is left to the phone; ESPN is never asked", async () => {
  const real = globalThis.fetch;
  let out = 0;
  globalThis.fetch = async () => (out++, Promise.reject(new Error("asked")));
  try {
    const old = Object.fromEntries(Object.entries(whole()).map(([k, [v]]) => [k, [v, NOW - 5 * 3_600_000]]));
    database(old);
    const past = await ask();
    assert.deepEqual([gamesOf(past).length, past.fresh, past.week.down], [3, false, []]);
    const gap = whole();
    delete gap[`espn:events:${NFL}:2026-10-21`];
    database(gap);
    const cut = await ask();
    assert.deepEqual([gamesOf(cut).map((g) => g.id), cut.fresh, cut.week.down], [["over", "on"], false, [NFL]], "the one after the gap isn't told: it might not be the next");
    database({});
    const none = await ask();
    assert.deepEqual([gamesOf(none), none.nows, none.week.down, none.follows.teams.length], [[], [], [NFL], 1], "nothing kept at all: my team, and no more");
    assert.equal(out, 0);
  } finally {
    globalThis.fetch = real;
  }
});

test("on no couch it's my own follows; a sports game of mine brings its league, and the one real game it's on", async () => {
  database(whole());
  const query = pool.query;
  pool.query = async (sql, values) => (/season_events/.test(sql) ? { rows: [{ leagueId: "l", league: "hockey/nhl", event: "e1" }, { leagueId: "m", league: NFL, event: null }] } : query(sql, values));
  const game = (leagueId, o) => ({ leagueId, seasonId: "s", on: { what: "x", when: null }, archived: false, start: 1, span: null, ...o });
  const f = await ask({ couchId: null, games: [game("l"), game("m"), game("old", { archived: true }), game("show", { on: null })] });
  assert.deepEqual([f.couchId, f.follows.leagues, f.leagues, f.on], [null, [NFL], [NFL, "hockey/nhl"], { l: "e1" }]);
  assert.deepEqual(f.week.down, ["hockey/nhl"]);
});
