// db/reminders.js: who gets reminded, when, and never twice. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const Air = require("../src/lib/game/air-schedule.js");
const StateLogic = require("../src/lib/game/state-logic.js");
const { runReminders } = require("../db/reminders.js");

const HOUR = 3600 * 1000;
const EP2_AIRS = Air.zonedToUtc("2026-09-30", "20:00", "America/New_York"); // premiere 09-23, weekly

function league() {
  const s = StateLogic.defaultState();
  Object.assign(s.settings, { leagueTypeId: "active-roster", activeSlots: 2, showId: "survivor", wikiSeason: 49 });
  s.players = [{ id: "p1", name: "A", color: "#f00", active: true, disabled: false }];
  const c = (id) => ({ id, name: id, tribeId: null, ownerIds: ["p1"], status: "active", exitEpisodeId: null });
  s.castaways = [c("a"), c("b"), c("c")];
  s.episodes = [
    { id: "e1", number: 1, events: [{ castawayId: "z", method: "Voted Out" }], scoringEvents: [], bets: [], picks: [], lineups: { p1: ["a", "b"] } },
    { id: "e2", number: 2, events: [], scoringEvents: [], bets: [], picks: [], lineups: { p1: ["a"] } },
  ];
  return s;
}

// Just enough of pg's Pool for runReminders: one airing season, one league, one member.
function fakePool(state, seat = {}) {
  const logged = new Set();
  return {
    logged,
    async query(sql, params) {
      if (sql.includes("FROM show_seasons")) {
        return {
          rows: [{ id: "s49", season_number: 49, slug: "survivor", premiere_date: "2026-09-23", air_time: "20:00", air_tz: "America/New_York",
                   status: "airing", episode_count: 13, finale_date: null, wiki_air_dates: {}, researched: [] }],
        };
      }
      if (sql.includes("FROM leagues")) return { rows: [{ id: "L1", name: "Test League", state }] };
      if (sql.includes("FROM shows")) return { rows: [{ name: "Survivor", episode_term: null }] };
      if (sql.includes("FROM league_memberships")) return { rows: [{ user_id: "u1", player_id: "p1", ...seat }] };
      if (sql.includes("INSERT INTO reminder_log")) {
        const key = params.join("|");
        if (logged.has(key)) return { rowCount: 0 };
        logged.add(key);
        return { rowCount: 1 };
      }
      throw new Error("unexpected query: " + sql);
    },
  };
}

test("a day out with an empty lineup slot: one 24h reminder, and a rerun sends nothing", async () => {
  const pool = fakePool(league());
  const now = new Date(EP2_AIRS.getTime() - 20 * HOUR);
  assert.equal((await runReminders(pool, { now })).sent, 1);
  assert.deepEqual([...pool.logged], ["u1|L1|lineup|2|24h"]);
  assert.equal((await runReminders(pool, { now: new Date(now.getTime() + HOUR) })).sent, 0);
});

test("players are reminded on every airing season, not only one auto-research ran (the user, 2026-10-29)", async () => {
  const base = fakePool(league());
  // A season with auto-research's switch off: only the query for airing seasons finds it.
  const pool = {
    ...base,
    async query(sql, params) {
      if (sql.includes("FROM show_seasons") && !sql.includes("status = 'airing'")) return { rows: [] };
      return base.query(sql, params);
    },
  };
  assert.equal((await runReminders(pool, { now: new Date(EP2_AIRS.getTime() - 20 * HOUR) })).sent, 1);
  assert.deepEqual([...base.logged], ["u1|L1|lineup|2|24h"]);
});

test("two hours out it reminds again, once", async () => {
  const pool = fakePool(league());
  await runReminders(pool, { now: new Date(EP2_AIRS.getTime() - 20 * HOUR) });
  assert.equal((await runReminders(pool, { now: new Date(EP2_AIRS.getTime() - 1.5 * HOUR) })).sent, 1);
  assert.ok(pool.logged.has("u1|L1|lineup|2|2h"));
});

test("nothing when the lineup is full, too far out, already aired, or the league is catching up", async () => {
  const full = league();
  full.episodes[1].lineups.p1 = ["a", "b"];
  assert.equal((await runReminders(fakePool(full), { now: new Date(EP2_AIRS.getTime() - 3 * HOUR) })).sent, 0);
  assert.equal((await runReminders(fakePool(league()), { now: new Date(EP2_AIRS.getTime() - 30 * HOUR) })).sent, 0);
  assert.equal((await runReminders(fakePool(league()), { now: new Date(EP2_AIRS.getTime() + HOUR) })).sent, 0);
  const catchingUp = league();
  catchingUp.settings.revealedThroughEpisode = 1;
  assert.equal((await runReminders(fakePool(catchingUp), { now: new Date(EP2_AIRS.getTime() - 3 * HOUR) })).sent, 0);
});

// The commissioner's results nudge (the morning after an episode airs with nothing recorded).
const EP2_MORNING = Air.zonedToUtc("2026-10-01", "09:00", "America/New_York");

test("results: the morning after it airs with nothing recorded, no push to fill them in (results settle on their own: settings Round 1, C4)", async () => {
  const pool = fakePool(league());
  assert.equal((await runReminders(pool, { now: new Date(EP2_MORNING.getTime() + HOUR) })).sent, 0);
  assert.ok(!pool.logged.has("u1|L1|2"), [...pool.logged].join(", "));
});

test("results: nothing once results are in, or once that day is over", async () => {
  const done = league();
  done.episodes[1].events = [{ castawayId: "c", method: "Voted Out" }];
  assert.equal((await runReminders(fakePool(done), { now: new Date(EP2_MORNING.getTime() + HOUR) })).sent, 0);
  assert.equal((await runReminders(fakePool(league()), { now: new Date(EP2_MORNING.getTime() + 13 * HOUR) })).sent, 0);
});

test("results: the morning after is 9am at least six hours after airtime", () => {
  const { morningAfter } = require("../db/reminders.js");
  const tz = "America/New_York";
  assert.equal(morningAfter(Air.zonedToUtc("2026-09-30", "20:00", tz), tz).getTime(), Air.zonedToUtc("2026-10-01", "09:00", tz).getTime());
  assert.equal(morningAfter(Air.zonedToUtc("2026-10-01", "05:00", tz), tz).getTime(), Air.zonedToUtc("2026-10-02", "09:00", tz).getTime());
  assert.equal(morningAfter(Air.zonedToUtc("2026-10-01", "01:00", tz), tz).getTime(), Air.zonedToUtc("2026-10-01", "09:00", tz).getTime());
});

test("someone behind isn't told a place is empty: that says one of theirs went home", async () => {
  const now = new Date(EP2_AIRS.getTime() - 20 * HOUR);
  assert.equal((await runReminders(fakePool(league(), { seen: 1 }), { now })).sent, 1);
  assert.equal((await runReminders(fakePool(league(), { seen: 0 }), { now })).sent, 0);
  // Somebody who sees results as they come in is never behind.
  assert.equal((await runReminders(fakePool(league(), { seen: 0, immediate: true }), { now })).sent, 1);
});

test("behind at your own pace: one back hears to watch first, further back nothing (the walk, 2026-12-23)", async () => {
  const now = new Date(EP2_AIRS.getTime() - 20 * HOUR);
  const s = league();
  s.settings.lockAtAir = false;
  const say = [];
  const log = console.log;
  console.log = (l) => say.push(l);
  try {
    // (Nobody's lineup stands at all, so somebody behind is still asked for one.)
    s.episodes.forEach((e) => (e.lineups = {}));
    // Episode 1's own isn't in either: that one's said, and only that one.
    await runReminders(fakePool(structuredClone(s), { seen: 0 }), { now, dry: true });
    assert.equal(say.length, 1);
    assert.match(say[0], /Set your lineup before you watch: .*Ep 1 is out/);
    say.length = 0;
    // Episode 1's pick is in and Episode 2's isn't.
    s.settings.leagueTypeId = "pickem";
    s.episodes[0].picks = [{ playerId: "p1", castawayId: "a" }];
    await runReminders(fakePool(structuredClone(s), { seen: 0 }), { now, dry: true });
    assert.match(say.join(" | "), /Watch Ep 1, then pick who stays/);
    say.length = 0;
    const later = structuredClone(s);
    later.episodes[1].events = [{ castawayId: "z", method: "Voted Out" }];
    later.episodes.push({ id: "e3", number: 3, events: [], scoringEvents: [], bets: [], picks: [], lineups: {} });
    await runReminders(fakePool(later, { seen: 0 }), { now: new Date(now.getTime() + 7 * 24 * HOUR), dry: true });
    assert.ok(!/Ep 3|Watch Ep/.test(say.join(" | ")), say.join(" | "));
  } finally {
    console.log = log;
  }
});

test("questions, bets and calls go out in the same push as a lineup; not a later one's, nor one locking game by game (BACKLOG 860)", async () => {
  const s = league();
  // Weekly Calls: nothing of it is in the game's state.
  s.settings.leagueTypeId = "weekly-calls";
  assert.ok(StateLogic.piecesOf(s).hasCalls);
  const now = new Date(EP2_AIRS.getTime() - 20 * HOUR);
  const it = (o) => ({ kind: "questions", text: "Answer 4 questions", leagueId: "L1", leagueName: "Test League", episode: 2, deadline: EP2_AIRS.toISOString(), ...o });
  const run = async (items) => {
    const say = [];
    const log = console.log;
    console.log = (l) => say.push(l);
    try {
      await runReminders(fakePool(structuredClone(s), { league_id: "L1" }), { now, dry: true, sheetDues: async () => items });
    } finally {
      console.log = log;
    }
    return say.join(" | ");
  };
  assert.match(await run([it()]), /Answer 4 questions by 8 PM tonight: Survivor 49 · Test League/);
  assert.match(await run([it(), it({ kind: "calls", text: "Make this week's two calls" })]), /2 things to do by 8 PM tonight: Survivor 49 · Answer 4 questions, then make this week's two calls/);
  const alone = await run([it({ episode: 3 }), it({ late: true }), it({ nextLock: true }), it({ deadline: new Date(EP2_AIRS.getTime() + 7 * 24 * HOUR).toISOString() })]);
  assert.equal(alone, "");
});

test("the app's code not loading in the hourly job, or one person's read failing, never costs a lineup its reminder, and the log says so", async () => {
  const SheetDues = require("../db/sheet-dues.js");
  const now = new Date(EP2_AIRS.getTime() - 20 * HOUR);
  const [lineup, calls] = [league(), league()];
  calls.settings.leagueTypeId = "weekly-calls";
  // Two games: a lineup short of a starter, and Weekly Calls.
  const both = () => {
    const p = fakePool(lineup, { league_id: "L2" });
    const query = p.query.bind(p);
    p.query = async (sql, params) => (sql.includes("FROM leagues") ? { rows: [{ id: "L1", name: "Lineup League", state: structuredClone(lineup) }, { id: "L2", name: "Weekly Calls", state: structuredClone(calls) }] } : query(sql, params));
    return p;
  };
  const run = async (opts) => {
    const out = [], err = [];
    const [log, error] = [console.log, console.error];
    console.log = (l) => out.push(l);
    console.error = (...l) => err.push(l.join(" "));
    try {
      await runReminders(both(), { now, dry: true, ...opts });
    } finally {
      Object.assign(console, { log, error });
    }
    return { out: out.join(" | "), err: err.join(" | ") };
  };
  const was = SheetDues.reader;
  SheetDues.reader = () => {
    throw new Error("Cannot find module 'jiti'");
  };
  try {
    const { out, err } = await run({});
    assert.match(out, /Set your lineup by 8 PM tonight/);
    assert.match(err, /nobody was reminded about questions, bets, trivia or calls this hour \(lineups and picks still were\): Cannot find module 'jiti'/);
  } finally {
    SheetDues.reader = was;
  }
  const one = await run({ sheetDues: async () => Promise.reject(new Error("no such column")) });
  assert.match(one.out, /Set your lineup by 8 PM tonight/);
  assert.match(one.err, /u1's questions and calls couldn't be read: no such column/);
});
