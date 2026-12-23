// The spoiler shield's hold window (src/lib/sports/hold.ts; BACKLOG 427; the user's rule of 2026-12-07): a weekly league holds its
// current week, a daily league its latest day until the next day's first game, anything else three days. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { holdFrom, eastMidnight, eastDay, agedOut } = jiti("../src/lib/sports/hold.ts");

const at = (s) => Date.parse(s);

test("a weekly league holds its current week, from midnight in the East", () => {
  const lnow = { weeks: [{ label: "Week 14", from: "2026-12-09", to: "2026-12-15" }], days: [], from: "2026-12-09" };
  const from = holdFrom(lnow, {}, at("2026-12-14T15:00:00Z"));
  assert.equal(new Date(from).toISOString(), "2026-12-09T05:00:00.000Z", "midnight EST");
  assert.equal(agedOut("2026-12-08T01:15:00Z", from), true, "last week's Monday night game is seen by age");
  assert.equal(agedOut("2026-12-11T01:15:00Z", from), false, "this week's Thursday night game is held");
  // Off-season or between weeks: the last six days.
  const gap = holdFrom({ weeks: lnow.weeks, days: [], from: null }, {}, at("2026-12-14T15:00:00Z"));
  assert.equal(eastDay(gap), "2026-12-08");
});

test("a weekly league's week across a clock change starts at local midnight", () => {
  // Clocks go back Sun 2026-11-01: a week from Wed 2026-10-28 starts at midnight EDT.
  const from = holdFrom({ weeks: [{ label: "Week 8", from: "2026-10-28", to: "2026-11-03" }], days: [], from: "2026-10-28" }, {}, at("2026-11-02T18:00:00Z"));
  assert.equal(new Date(from).toISOString(), "2026-10-28T04:00:00.000Z", "midnight EDT");
  assert.equal(new Date(eastMidnight("2026-11-04")).toISOString(), "2026-11-04T05:00:00.000Z", "midnight EST after it");
});

test("a daily league holds the latest day until the next day's first game begins", () => {
  const lnow = { weeks: [], days: ["2026-07-13", "2026-07-14", "2026-07-15"], from: "2026-07-13" };
  const firstStarts = { "2026-07-14": "2026-07-14T17:05:00Z", "2026-07-15": "2026-07-15T17:05:00Z" };
  // Wednesday 10 AM EDT, before Wednesday's first pitch: Tuesday's games are still held.
  const morning = holdFrom(lnow, firstStarts, at("2026-07-15T14:00:00Z"));
  assert.equal(morning, at("2026-07-14T17:05:00Z"));
  assert.equal(agedOut("2026-07-14T23:05:00Z", morning), false, "Tuesday night's game, held");
  assert.equal(agedOut("2026-07-13T23:05:00Z", morning), true, "Monday's, seen by age");
  // Once Wednesday's first game begins, Tuesday's are seen by age.
  const afternoon = holdFrom(lnow, firstStarts, at("2026-07-15T17:30:00Z"));
  assert.equal(afternoon, at("2026-07-15T17:05:00Z"));
  assert.equal(agedOut("2026-07-14T23:05:00Z", afternoon), true);
});

test("a daily league with no game in three days holds nothing older; a tour holds three days", () => {
  const brk = holdFrom({ weeks: [], days: ["2026-07-10"], from: null }, {}, at("2026-07-15T14:00:00Z"));
  assert.equal(eastDay(brk), "2026-07-13");
  const tour = holdFrom({ weeks: [], days: [], from: null }, {}, at("2026-07-15T14:00:00Z"));
  assert.equal(eastDay(tour), "2026-07-12");
  assert.equal(agedOut(null, tour), false, "a game with no start is never aged");
});

const { gameScoreFor } = jiti("../src/lib/sports/hide.ts");

test("holding off shows every game, a final you haven't seen too; holding on holds it (the user, 2026-12-20)", () => {
  // "yes, show finished games too when holding is off": a fresh final nobody showed or watched, its week's window still open.
  const now = at("2026-12-20T23:00:00Z");
  const final = { id: "401", league: "football/nfl", at: "2026-12-20T18:00:00Z", state: "post", final: true };
  const off = { hidden: false, shown: false, recording: false, place: null, windowFrom: at("2026-12-16T05:00:00Z") };
  assert.deepEqual([gameScoreFor(final, off, now).open, gameScoreFor(final, off, now).when], [true, "Final"], "holding off: a fresh unseen final shows");
  assert.equal(gameScoreFor({ ...final, state: "in", final: false }, off, now).when, "On now", "holding off: a live game shows");
  const on = { ...off, hidden: true };
  const held = gameScoreFor(final, on, now);
  assert.equal(held.open, false, "holding on: held");
  assert.match(held.when, /^Started /, "held, it says only when it started");
  assert.equal(gameScoreFor(final, { ...on, shown: true }, now).open, true, "holding on, shown: open");
  assert.equal(gameScoreFor(final, { ...on, windowFrom: at("2026-12-21T05:00:00Z") }, now).open, true, "holding on, before the window: seen by its age");
  assert.equal(gameScoreFor(final, { ...on, windowFrom: null }, now).open, false, "holding on, the window not read yet: held");
  // Only the hold changes: your own clock still waits for your moment.
  assert.equal(gameScoreFor(final, { ...off, place: { mode: "synced", words: "Q3 4:12" } }, now).when, "You're at Q3 4:12", "holding off, behind on your own clock: held at your moment");
  assert.equal(gameScoreFor(final, { ...off, recording: true }, now).open, false, "holding off, watching it as if live: held");
  assert.equal(gameScoreFor({ ...final, state: "pre", final: false, at: "2026-12-21T18:00:00Z" }, on, now).open, true, "not begun: its time, either way");
});

const { finishedMoment } = jiti("../src/lib/sports/hide.ts");

test("a finished matchup of a week gone by is held as its game is: a holder behind on their clock never sees its final (release 1)", () => {
  // The NBA live test's game ran past midnight into the next week, so the Games tab's week list no longer had it: its Results row
  // said "132 – 124 Final" to a holder four minutes behind on their own clock, nothing shown (check-holder-moment.js).
  const now = at("2026-12-21T07:30:00Z");
  const result = { id: "401910158", at: "2026-12-21T03:00:00Z", final: true };
  const behind = { hidden: true, shown: false, recording: false, place: { mode: "synced", words: null }, windowFrom: null };
  const g = finishedMoment(null, result, "basketball/nba");
  assert.deepEqual(g, { id: "401910158", league: "basketball/nba", at: "2026-12-21T03:00:00Z", state: "post", final: true }, "the result's own game");
  assert.equal(gameScoreFor(g, behind, now).open, false, "behind on your clock: held");
  assert.equal(gameScoreFor(g, { ...behind, place: null }, now).open, false, "holding, not shown: held");
  assert.equal(gameScoreFor(g, { ...behind, place: null, shown: true }, now).open, true, "shown: its final");
  const week = { id: "401910158", at: "2026-12-21T03:00:00Z", state: "post", final: true, league: "basketball/nba" };
  assert.equal(gameScoreFor(g, { ...behind, place: null, windowFrom: at("2026-12-23T05:00:00Z") }, now).open, true, "its league's week has turned: seen by age, as the week's own page says it");
  assert.equal(finishedMoment(week, result, "basketball/nba"), week, "the week's game while the list has it");
  assert.equal(finishedMoment(null, null, "basketball/nba"), null, "neither known: the caller holds it");
});

const DB = process.env.AUTH_DATABASE_URL || "";
const LOCAL = /@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB);

test("the bell's line at a final, holding off: the result straight away (rolled back)", { skip: !LOCAL && "needs the local database" }, async (t) => {
  // A sports final's push and the bell's held line both ask guard.ts immediateOn (game-pushes.ts `sees`, notify-prefs.ts heldNow):
  // true, and the notice is the result itself, never "Results ready: ... · Your result is hidden".
  const { Pool } = require("pg");
  const { immediateOn } = jiti("../src/lib/server/guard.ts");
  const pool = new Pool({ connectionString: DB, max: 1 });
  let c;
  try {
    c = await pool.connect();
  } catch (e) {
    await pool.end();
    return t.skip(`local database not reachable: ${e.code || e.message}`);
  }
  try {
    await c.query("BEGIN");
    const s = (await c.query(`SELECT x.id FROM show_seasons x JOIN shows sh ON sh.id = x.show_id WHERE sh.kind = 'sport' LIMIT 1`)).rows[0];
    const u = (await c.query(`SELECT id FROM "user" WHERE username LIKE 'zt\_%' LIMIT 1`)).rows[0];
    if (!s || !u) return t.skip("no sport season or zt person here");
    await c.query("DELETE FROM show_follows WHERE user_id = $1 AND season_id = $2", [u.id, s.id]);
    const hold = (on) => c.query("INSERT INTO user_settings (user_id, hide_sports_scores) VALUES ($1, $2) ON CONFLICT (user_id) DO UPDATE SET hide_sports_scores = $2", [u.id, on]);
    await hold(false);
    assert.equal(await immediateOn(u.id, s.id, c), true, "holding off: the result straight away");
    await hold(true);
    assert.equal(await immediateOn(u.id, s.id, c), false, "holding on: held until shown");
  } finally {
    await c.query("ROLLBACK").catch(() => {});
    c.release();
    await pool.end();
  }
});

test("a week's episode is seen by its age only once every game of it began before the window (rolled back)", { skip: !LOCAL && "needs the local database" }, async (t) => {
  // held.ts ageMarks: a week's Pick'em on a league held by the day had its whole week marked seen (show_follows) once its first day's
  // games were older than the latest day, while a game of it was still on for a holder behind on their own clock (release 1).
  const { Pool } = require("pg");
  const { ageMarks } = jiti("../src/lib/server/sports/held.ts");
  const pool = new Pool({ connectionString: DB, max: 1 });
  let c;
  try {
    c = await pool.connect();
  } catch (e) {
    await pool.end();
    return t.skip(`local database not reachable: ${e.code || e.message}`);
  }
  try {
    await c.query("BEGIN");
    const s = (await c.query(`SELECT x.id FROM show_seasons x JOIN shows sh ON sh.id = x.show_id WHERE sh.kind = 'sport' LIMIT 1`)).rows[0];
    const u = (await c.query(`SELECT id FROM "user" WHERE username LIKE 'zt\_%' LIMIT 1`)).rows[0];
    if (!s || !u) return t.skip("no sport season or zt person here");
    const L = "zt/age-marks";
    const since = Date.parse("2026-12-20T20:00:00Z");
    const game = (ep, id, at) =>
      c.query("INSERT INTO season_episodes (season_id, number) VALUES ($1, $2) ON CONFLICT DO NOTHING", [s.id, ep]).then(() =>
        c.query("INSERT INTO season_events (season_id, episode, provider, league, event_id, starts_at) VALUES ($1, $2, 'espn', $3, $4, $5)", [s.id, ep, L, id, new Date(at)])
      );
    await game(901, "zt-a", since - 3 * 86_400_000);
    await game(902, "zt-b", since - 86_400_000);
    await game(902, "zt-c", since + 7 * 3_600_000);
    await c.query("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, 900) ON CONFLICT (user_id, season_id) DO UPDATE SET seen_through = 900", [u.id, s.id]);
    const mark = async () => (await c.query("SELECT seen_through FROM show_follows WHERE user_id = $1 AND season_id = $2", [u.id, s.id])).rows[0].seen_through;
    await ageMarks(u.id, { [L]: new Date(since).toISOString() }, c);
    assert.equal(await mark(), 901, "the week all before the window: seen; the week with a game still in it: not");
    await c.query("UPDATE season_events SET starts_at = $3 WHERE season_id = $1 AND event_id = $2", [s.id, "zt-c", new Date(since - 3_600_000)]);
    await ageMarks(u.id, { [L]: new Date(since).toISOString() }, c);
    assert.equal(await mark(), 902, "every game of it before the window: seen by its age");
  } finally {
    await c.query("ROLLBACK").catch(() => {});
    c.release();
    await pool.end();
  }
});

const { shownMark } = jiti("../src/lib/sports/hold.ts");

test("showing a game moves the season's mark to its week, never past a week with a game still held (lane 6 part 43)", () => {
  const now = at("2026-12-21T20:00:00Z");
  const windows = { "football/nfl": "2026-12-16T05:00:00.000Z", "baseball/mlb": "2026-12-21T17:00:00.000Z" };
  const g = (episode, league, start, shown = false) => ({ episode, league, at: start, shown });
  // Last week's game, before the window: seen by its age; this week's shown: the mark moves through both.
  assert.equal(shownMark(3, 5, [g(4, "football/nfl", "2026-12-14T18:00:00Z"), g(5, "football/nfl", "2026-12-21T18:00:00Z", true)], windows, now), 5);
  // Thursday's game of the week held, Sunday's shown (one week, a slate): not moved into the week.
  assert.equal(shownMark(4, 5, [g(5, "football/nfl", "2026-12-18T01:15:00Z"), g(5, "football/nfl", "2026-12-21T18:00:00Z", true)], windows, now), 4);
  // A doubleheader's first game held, its second shown: the mark stops before the first.
  assert.equal(shownMark(6, 8, [g(7, "baseball/mlb", "2026-12-21T17:05:00Z"), g(8, "baseball/mlb", "2026-12-21T19:40:00Z", true)], windows, now), 6);
  // A game not begun holds nothing; a league with no window read holds every game begun (the safe side).
  assert.equal(shownMark(4, 5, [g(5, "football/nfl", "2026-12-22T01:15:00Z"), g(5, "football/nfl", "2026-12-21T18:00:00Z", true)], windows, now), 5);
  assert.equal(shownMark(3, 5, [g(4, "hockey/nhl", "2026-12-10T00:00:00Z"), g(5, "hockey/nhl", "2026-12-21T18:00:00Z", true)], windows, now), 3);
  // Never back: a target behind the mark leaves it.
  assert.equal(shownMark(6, 5, [], windows, now), 6);
});
