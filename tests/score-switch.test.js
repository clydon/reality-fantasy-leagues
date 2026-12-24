/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// When a sport's scores show for somebody (BACKLOG 902): their account's switch (Hide sports scores), and the ones of their own that go first, on a
// league ("NFL 2026"), a team's season or one game (a season's options, Scores). One rule on the phone (src/lib/sports/hide.ts scoreWaits, asked in
// src/new/sports/scores.tsx) and the same one in the database (src/lib/server/sports/score-switch.ts scoresWait), held to each other here; what each
// door on the server says, both ways round; and everybody who asks, so a new screen or a new push can't leave it out.
//
// The database half makes a league of its own in the database .env.local names (a local one only) and rolls it back. Run with `npm test`, or
//   AUTH_DATABASE_URL=... node --test tests/score-switch.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src"), "@db": path.join(ROOT, "db") } });
const { scoreWaits, seasonWaits, sumsWait, teamWaits, gameScoreFor, NO_OWN } = jiti("../src/lib/sports/hide.ts");

const NFL = "football/nfl";
const DAY = 86_400_000;
const NOW = Date.parse("2026-12-24T17:00:00Z");
const at = (days) => new Date(NOW + days * DAY).toISOString();

// ---------- the rule ----------

const own = (leagues, seasons = {}) => ({ seasons, leagues });
const g = (id, league = NFL) => ({ id, league });

test("a league's own switch goes before the account's, both ways round", () => {
  const league = (waits) => own({ [NFL]: { waits, games: {} } });
  assert.equal(scoreWaits({ hides: false, own: league(true) }, g("1")), true, "the account shows, the league waits: it waits");
  assert.equal(scoreWaits({ hides: true, own: league(false) }, g("1")), false, "the account waits, the league shows: it shows");
  assert.equal(scoreWaits({ hides: false, own: league(true) }, g("1", "basketball/nba")), false, "another league: the account's");
  assert.equal(scoreWaits({ hides: true, own: league(false) }, g("1", "basketball/nba")), true);
  for (const hides of [true, false]) assert.equal(scoreWaits({ hides, own: NO_OWN }, g("1")), hides, "none of its own: the account's");
});

test("a game's own (its team's, or its alone) goes before its league's", () => {
  const s = { hides: false, own: own({ [NFL]: { waits: false, games: { bills: { waits: true, at: at(-1) } } } }) };
  assert.deepEqual([scoreWaits(s, g("bills")), scoreWaits(s, g("jets")), scoreWaits(s, g(null))], [true, false, false]);
  const some = { hides: true, own: own({ [NFL]: { waits: null, games: { bills: { waits: false, at: at(-1) } } } }) };
  assert.deepEqual([scoreWaits(some, g("bills")), scoreWaits(some, g("jets"))], [false, true], "a league with none of its own: the account's for the rest");
});

test("the whole shield, with the switch each way: a game on, and one that's over", () => {
  const live = { id: "1", league: NFL, at: at(-0.05), state: "in", final: false };
  const over = { ...live, at: at(-1), state: "post", final: true };
  const said = (s, x) => gameScoreFor(x, { hidden: scoreWaits(s, x), shown: false, recording: false, place: null, windowFrom: NOW - 3 * DAY }, NOW);
  const waits = { hides: false, own: own({ [NFL]: { waits: true, games: {} } }) };
  for (const x of [live, over]) {
    assert.equal(said(waits, x).open, false, "held by the league while the account shows");
    assert.match(said(waits, x).when, /^Started /, "and only when it started is said");
    assert.equal(said({ hides: true, own: own({ [NFL]: { waits: false, games: {} } }) }, x).open, true, "shown by the league while the account holds");
  }
  assert.equal(gameScoreFor({ ...over, at: at(-9) }, { hidden: scoreWaits(waits, over), shown: false, recording: false, place: null, windowFrom: NOW - 3 * DAY }, NOW).open, true, "last week's has been seen by its age, as ever");
});

test("what adds games up: held where the league waits, and while a game in it that waits on its own is held", () => {
  const none = { shown: new Set(), windowFrom: NOW - 3 * DAY };
  const sums = (s, o = none) => sumsWait(s, NFL, o, NOW);
  assert.deepEqual([sums({ hides: true, own: NO_OWN }), sums({ hides: false, own: NO_OWN })], [true, false]);
  assert.equal(sums({ hides: false, own: own({ [NFL]: { waits: true, games: {} } }) }), true);
  assert.equal(sums({ hides: true, own: own({ [NFL]: { waits: false, games: {} } }) }), false);
  const one = (days) => ({ hides: false, own: own({ [NFL]: { waits: null, games: { 7: { waits: true, at: at(days) } } } }) });
  assert.equal(sums(one(-0.1)), true, "begun, and not shown: it's in every record");
  assert.equal(sums(one(-0.1), { ...none, shown: new Set(["7"]) }), false, "shown");
  assert.equal(sums(one(-5)), false, "seen by its age");
  assert.equal(sums(one(-5), { ...none, windowFrom: null }), true, "its window not read yet: held");
  assert.equal(sums(one(2)), false, "not begun: nothing in it yet");
  assert.equal(sums({ hides: true, own: own({ [NFL]: { waits: null, games: { 7: { waits: false, at: at(-0.1) } } } }) }), true, "one game shown lets no table out");
});

test("a team's own page: by its games where they all say one thing, else by its league's", () => {
  const bills = [{ id: "a", at: at(-3) }, { id: "b", at: at(4) }];
  const packers = [{ id: "b", at: at(4) }, { id: "c", at: at(-4) }];
  const says = (waits) => own({ [NFL]: { waits: null, games: { a: { waits, at: at(-3) }, b: { waits, at: at(4) } } } });
  assert.equal(teamWaits({ hides: false, own: says(true) }, NFL, bills, NOW), true, "a switch on the team");
  assert.equal(teamWaits({ hides: false, own: says(true) }, NFL, packers, NOW), false, "whom they play one week isn't a switch on them");
  assert.equal(teamWaits({ hides: true, own: says(false) }, NFL, bills, NOW), false);
  assert.equal(teamWaits({ hides: true, own: says(false) }, NFL, packers, NOW), true);
  assert.equal(teamWaits({ hides: true, own: NO_OWN }, NFL, [], NOW), true, "no games: the league's, else the account's");
});

test("a season alone (the guide's cards): its own, else its league's, else the account's", () => {
  const s = { hides: true, own: own({ [NFL]: { waits: false, games: {} } }, { x: true }) };
  assert.deepEqual([seasonWaits(s, { seasonId: "x", league: NFL }), seasonWaits(s, { seasonId: "y", league: NFL }), seasonWaits(s, { seasonId: "y", league: null })], [true, false, true]);
});

// ---------- the database's, and every door on the server ----------

const DB = process.env.AUTH_DATABASE_URL || "";
const LOCAL = /@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB);
const LEAGUE = "football/zt-switch";

test("the database says what the phone does, and every door goes by it (a made-up league, rolled back)", { skip: !LOCAL && "needs the local database" }, async (t) => {
  const { pool } = jiti("../src/lib/server/pool.ts");
  const S = jiti("../src/lib/server/sports/score-switch.ts");
  const { seenThrough, resultsNow, EVERYTHING } = jiti("../src/lib/server/guard.ts");
  const { requestSports } = jiti("../src/lib/server/sports/request-sports.ts");
  let c;
  try {
    c = await pool.connect();
  } catch (e) {
    await pool.end();
    return t.skip(`local database not reachable: ${e.code || e.message}`);
  }
  const real = pool.query;
  // Everything that asks the pool asks this one connection, inside what's rolled back.
  pool.query = (...a) => c.query(...a);
  const one = async (sql, values) => (await c.query(sql, values)).rows[0];
  const id = async (sql, values) => (await one(sql, values)).id;
  try {
    await c.query("BEGIN");
    for (const who of ["me", "riley"]) await c.query(`INSERT INTO "user" (id, name, email, "emailVerified", username) VALUES ($1, $2, $3, true, $1)`, [`zt_sw_${who}`, who, `zt_sw_${who}@zt.invalid`]);
    const [ME, RILEY] = ["zt_sw_me", "zt_sw_riley"];
    const couch = await id("INSERT INTO couches (name) VALUES ('ZT switch') RETURNING id");
    for (const u of [ME, RILEY]) await c.query("INSERT INTO couch_members (couch_id, user_id) VALUES ($1, $2)", [couch, u]);
    const show = await id("INSERT INTO shows (slug, name, kind, sports_league) VALUES ('zt-sw', 'ZT league', 'sport', $1) RETURNING id", [`espn:${LEAGUE}`]);
    const day = (n) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);
    const season = (n, name, from = -90, to = 60) => id("INSERT INTO show_seasons (show_id, season_number, name, status, premiere_date, finale_date) VALUES ($1, $2, $3, 'airing', $4, $5) RETURNING id", [show, n, name, day(from), day(to)]);
    // The league's whole season; a team's; another the same size; and a season of one game.
    const s = { league: await season(1, "ZT 2026"), bills: await season(2, "Bills, 2026 season"), chiefs: await season(3, "Chiefs, 2026 season"), one: await season(4, "Bills at Chiefs"), jets: await season(5, "Jets at Patriots") };
    const slate = (x, key) => c.query("INSERT INTO sports_slates (season_id, provider, league, season, stage, cadence, windows, key) VALUES ($1, 'espn', $2, 2026, 'regular', 'week', '[]', $3)", [x, LEAGUE, key]);
    await slate(s.league, "zt-sw");
    const games = {
      // Two days old and over; yesterday's, over; one to come.
      "zt-1": { days: -2, in: ["league", "bills", "chiefs", "one"] },
      "zt-2": { days: -1, in: ["league", "jets"] },
      "zt-3": { days: 5, in: ["league", "bills"] },
      "zt-4": { days: 6, in: ["chiefs"] },
    };
    for (const [event, x] of Object.entries(games)) {
      const start = new Date(Date.now() + x.days * DAY);
      await c.query("INSERT INTO sports_events (provider, league, event_id, starts_at, state, final, teams) VALUES ('espn', $1, $2, $3, $4, $5, '[]')", [LEAGUE, event, start, x.days < 0 ? "post" : "pre", x.days < 0]);
      for (const k of x.in) {
        const n = x.days < 0 ? 1 : 2;
        await c.query("INSERT INTO season_episodes (season_id, number) VALUES ($1, $2) ON CONFLICT DO NOTHING", [s[k], n]);
        await c.query("INSERT INTO season_events (season_id, episode, provider, league, event_id, starts_at, teams) VALUES ($1, $2, 'espn', $3, $4, $5, '[]')", [s[k], n, LEAGUE, event, start]);
      }
    }
    /** My switches: the account's, and one on any of the seasons above ("wait", "now", or none). */
    const set = async (hides, mine = {}, u = ME) => {
      await c.query("INSERT INTO user_settings (user_id, hide_sports_scores) VALUES ($1, $2) ON CONFLICT (user_id) DO UPDATE SET hide_sports_scores = $2", [u, hides]);
      await c.query("DELETE FROM show_follows WHERE user_id = $1", [u]);
      for (const [k, v] of Object.entries(mine)) if (v) await c.query("INSERT INTO show_follows (user_id, season_id, results) VALUES ($1, $2, $3)", [u, s[k], v]);
    };
    const inside = async (name, fn) =>
      t.test(name, async () => {
        await c.query("SAVEPOINT zt_part");
        try {
          await fn();
        } finally {
          await c.query("ROLLBACK TO SAVEPOINT zt_part");
        }
      });

    await inside("every combination of the four switches: the phone's rule and the database's, on every game and the league", async () => {
      const V = [null, "wait", "now"];
      let asked = 0;
      for (const hides of [true, false])
        for (const league of V)
          for (const bills of V)
            for (const one_ of V) {
              await set(hides, { league, bills, one: one_ });
              const sw = await S.scoreSwitch(ME, c);
              const { rows } = await c.query(`SELECT g.event, ${S.scoresWait("$1", "$2::text", "g.event")} AS waits FROM unnest($3::text[]) AS g(event)`, [ME, LEAGUE, [...Object.keys(games), null]]);
              const want = (...first) => ((v) => (v ? v === "wait" : hides))(first.find((v) => v));
              const right = { "zt-1": want(one_, bills, league), "zt-2": want(league), "zt-3": want(bills, league), "zt-4": want(league), null: want(league) };
              for (const r of rows) {
                const what = JSON.stringify({ hides, league, bills, one: one_, game: r.event });
                assert.equal(r.waits, right[r.event], `the database: ${what}`);
                assert.equal(scoreWaits(sw, { id: r.event, league: LEAGUE }), right[r.event], `the phone: ${what}`);
                asked += 2;
              }
              const alone = (await one(`SELECT NOT ${resultsNow("$1", "$2::uuid")} AS waits`, [ME, s.chiefs])).waits;
              assert.deepEqual([alone, seasonWaits(sw, { seasonId: s.chiefs, league: LEAGUE })], [want(league), want(league)], "a season with none of its own");
              for (const k of ["league", "bills", "one"]) assert.equal(seasonWaits(sw, { seasonId: s[k], league: LEAGUE }), want({ league, bills, one: one_ }[k], league), `the season itself: ${k}`);
            }
      assert.equal(asked, 540);
    });

    await inside("two the same size that differ: it waits; a league's season that's over says nothing of this one", async () => {
      await set(false, { bills: "now", chiefs: "wait" });
      assert.equal((await S.scoresFor(ME, [{ league: LEAGUE, event: "zt-1" }], c)).get("zt-1").waits, true);
      assert.equal(scoreWaits(await S.scoreSwitch(ME, c), { id: "zt-1", league: LEAGUE }), true);
      await set(false, { league: "wait" });
      await c.query("UPDATE show_seasons SET finale_date = $2 WHERE id = $1", [s.league, day(-30)]);
      assert.equal((await S.scoresFor(ME, [{ league: LEAGUE, event: "zt-2" }], c)).get("zt-2").waits, false);
      assert.equal(scoreWaits(await S.scoreSwitch(ME, c), { id: "zt-2", league: LEAGUE }), false);
    });

    const shown = (event) => c.query("INSERT INTO sports_shown (user_id, league, event_id) VALUES ($1, $2, $3)", [ME, LEAGUE, event]);
    const far = async () => Object.fromEntries(await Promise.all(["league", "bills", "one", "jets"].map(async (k) => [k, (await seenThrough(ME, s[k])) === EVERYTHING])));

    await inside("how far I've seen on each season: the league's switch, both ways round (the account's alone did this before)", async () => {
      await set(false);
      assert.deepEqual(await far(), { league: true, bills: true, one: true, jets: true }, "the account shows");
      await set(true);
      assert.deepEqual(await far(), { league: false, bills: false, one: false, jets: false }, "the account waits");
      await set(false, { league: "wait" });
      assert.deepEqual(await far(), { league: false, bills: false, one: false, jets: false }, "the league waits while the account shows: on every season of it");
      await set(true, { league: "now" });
      assert.deepEqual(await far(), { league: true, bills: true, one: true, jets: true }, "the league shows while the account waits");
    });

    await inside("one team's switch: its games' seasons, and a week's picks with its game in them till that one's shown", async () => {
      await set(false, { bills: "wait" });
      assert.deepEqual(await far(), { league: false, bills: false, one: false, jets: true }, "it waits while the rest show");
      await shown("zt-1");
      assert.deepEqual(await far(), { league: true, bills: true, one: true, jets: true }, "shown: nothing's left to hold");
      await c.query("DELETE FROM sports_shown WHERE user_id = $1", [ME]);
      await set(true, { bills: "now" });
      assert.deepEqual(await far(), { league: false, bills: true, one: true, jets: false }, "it shows while the rest wait");
    });

    await inside("a push at a final: the result, or the held line", async () => {
      const sees = (ids) => S.seesScores(ME, LEAGUE, ids, c);
      await set(false, { league: "wait" });
      assert.equal(await sees(["zt-1"]), false, "held by the league while the account shows");
      await shown("zt-1");
      assert.deepEqual([await sees(["zt-1"]), await sees(["zt-1", "zt-2"])], [true, false], "every game it rests on");
      await set(true, { league: "now" });
      assert.equal(await sees(["zt-1", "zt-2"]), true, "shown by the league while the account holds");
      await set(false);
      assert.equal(await sees([]), false, "no game named: nobody's told how it went");
    });

    await inside("the bell's words, as it's read", async () => {
      const { readNotes } = jiti("../src/lib/server/notify-prefs.ts");
      await c.query("INSERT INTO notifications (user_id, type, key, season_id, title, body, link, safe) VALUES ($1, 'finalScores', 'sportsdone:x:1', $2, 'You were right: Bills', 'Bills 31, Chiefs 17', '/x', $3)", [ME, s.jets, JSON.stringify({ title: "Your result is ready", body: "Chiefs game is over", events: ["zt-2"] })]);
      const says = async () => (await readNotes(ME)).notes.map((n) => [n.title, !!n.held]);
      await set(false, { league: "wait" });
      assert.deepEqual(await says(), [["Your result is ready", true]], "held by the league while the account shows");
      await set(true, { league: "now" });
      assert.deepEqual(await says(), [["You were right: Bills", false]], "told by the league while the account holds");
      await set(false, { bills: "wait" });
      assert.deepEqual(await says(), [["You were right: Bills", false]], "another team's switch isn't this game's");
      await set(true);
      await shown("zt-2");
      assert.deepEqual(await says(), [["You were right: Bills", false]], "shown");
    });

    await inside("what's said about a game: in its room, in a push of it, and in the couch's counts", async () => {
      const { gameReaders, LINES_COUNTED } = jiti("../src/lib/server/said.ts");
      const start = new Date(Date.now() - DAY);
      const line = { id: "x", user_id: RILEY, type: "message", created_at: new Date(+start + 3_600_000), author_seen: null, sports_event: "zt-2", sports_event_at: start, sports_moment: null };
      await c.query("INSERT INTO chat_messages (couch_id, user_id, author_name, type, text, sports_league, sports_event, sports_event_at, created_at) VALUES ($1, $2, 'riley', 'message', 'what a finish', $3, 'zt-2', $4, $5)", [couch, RILEY, LEAGUE, start, line.created_at]);
      // (No stand-in and no ESPN: a league nobody has a calendar for is held three days.)
      const hears = () => requestSports.run(null, async () => (await gameReaders([ME], LEAGUE, { event: "zt-2", at: start })).get(ME).game(line));
      const counted = async () => Number((await one(`SELECT count(*) AS n FROM ${LINES_COUNTED("$1", "$2::uuid")} x WHERE x.user_id = $3`, [ME, couch, RILEY])).n);
      for (const [hides, mine, tells, why] of [
        [false, {}, true, "the account shows"],
        [true, {}, false, "the account waits"],
        [false, { league: "wait" }, false, "held by the league while the account shows"],
        [true, { league: "now" }, true, "told by the league while the account holds"],
        [false, { jets: "wait" }, false, "a switch on that game alone"],
      ]) {
        await set(hides, mine);
        assert.deepEqual([await hears(), await counted()], [tells, tells ? 1 : 0], why);
      }
    });

    await inside("the phone's copy comes with the profile; one set to wait where there was no row counts as hidden again", async () => {
      const { readProfile } = jiti("../src/lib/server/profile.ts");
      const { setFollow } = jiti("../src/lib/server/follows.ts");
      await set(false, { league: "wait", one: "now" });
      const p = await readProfile({ id: ME, name: "me" });
      assert.deepEqual({ hides: p.hideSportsScores, own: p.ownScores }, await S.scoreSwitch(ME, c));
      assert.equal(p.ownScores.leagues[LEAGUE].waits, true);
      assert.deepEqual(Object.entries(p.ownScores.leagues[LEAGUE].games).map(([e, x]) => [e, x.waits]), [["zt-1", false]]);
      const hidden = async () => Number((await one("SELECT count(*) AS n FROM user_hidden_again WHERE user_id = $1", [ME])).n);
      await set(false);
      const was = await hidden();
      assert.deepEqual(await setFollow(ME, s.league, { results: "wait" }), { seenThrough: 0, following: true, private: false, keepUp: "off", notYet: null, results: "wait" });
      assert.equal(await hidden(), was + 1, "a new row");
      await setFollow(ME, s.league, { results: "now" });
      assert.equal(await hidden(), was + 1, "showing sooner hides nothing");
      await setFollow(ME, s.league, { results: "wait" });
      assert.equal(await hidden(), was + 2, "a row that changes (0493's own trigger)");
      await setFollow(ME, s.jets, { results: "now" });
      assert.equal(await hidden(), was + 2);
    });
  } finally {
    pool.query = real;
    await c.query("ROLLBACK").catch(() => {});
    c.release();
    await pool.end();
  }
});

// ---------- who asks ----------

const bare = (text) => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const sources = (dir, out = []) => {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, f.name);
    if (f.isDirectory()) sources(p, out);
    else if (/\.(ts|tsx|js)$/.test(f.name)) out.push({ name: path.relative(ROOT, p).replace(/\\/g, "/"), text: bare(fs.readFileSync(p, "utf8")) });
  }
  return out;
};
const all = sources(path.join(ROOT, "src"));
const naming = (re) => all.filter((f) => re.test(f.text)).map((f) => f.name).sort();

test("the account's switch is read in one place, and set in Settings", () => {
  assert.deepEqual(naming(/\bhideSportsScores\b/), [
    "src/app/api/me/profile/route.ts", // what may be sent
    "src/lib/server/profile.ts", // says it, and saves it
    "src/new/data.ts", // what may be sent
    "src/new/settings/you.tsx", // the switch
    "src/new/sports/scores.tsx", // everybody else on the phone asks this
  ]);
  assert.deepEqual(naming(/\bhide_sports_scores\b/), [
    "src/app/api/me/home/route.ts", // with my own switches, for Home's first answer
    "src/lib/server/profile.ts",
    "src/lib/server/sports/score-switch.ts", // everybody else on the server asks this
  ]);
});

test("a season's own switch is read for a show, or by the one place that knows a sport's", () => {
  assert.deepEqual(naming(/\bresults\s*=\s*'(now|wait)'/), [
    "src/lib/server/episode-gifs.ts", // never a sport's
    "src/lib/server/guard.ts", // a season's own first, then score-switch.ts; and a seat's mark on its moves (MEMBER_IMMEDIATE_SQL)
    "src/lib/server/sports/score-switch.ts",
    "src/lib/server/waiver-pushes.js", // whether a waivers push names who's left, on a show
  ]);
});

/** What a phone file asks that comes with scores in it, whoever's asking: the phone holds them. */
const WITH_SCORES = /\buse(SportsWeek|SportsScores|LeagueWeek|WeekWithScores|LeagueStandings|TeamSchedule|SportsResults|LiveNow|MatchupGames?|Matchup|Laps|CallGames|OwnCalls|LeagueTeams|LeaguePlayers|PlayerGames|LiveGame)\(/;
/** How it asks whether they may be told. */
const ASKS = /\buse(GameScores?|HeldFrom|HideSports|SumsWait|ScoreWaits|TeamWaits|HeldGames|HeldRows|OpenLap|Results|MatchupModel)\(/;
/** Those that needn't, each with why. */
const NEEDNT = {
  "src/new/couch/gallery-bold/bold-sheet.tsx": "the teams' letters and colours",
  "src/new/couch/gallery-bold/sport.ts": "how many games a team has left",
  "src/new/hub/channels/team.tsx": "draws what hub/channels/sports.ts says may be told",
  "src/new/sports/best-call.tsx": "in the watch along, at your own moment",
  "src/new/sports/make-model.ts": "at your own moment; make-game.tsx asks before it opens",
  "src/new/sports/watch-stats.tsx": "in the watch along, at your own moment",
  "src/new/sports/week-picks.ts": "who plays, and who picked them",
};
const phone = all.filter((f) => f.name.startsWith("src/new/") && !f.name.startsWith("src/new/dev/"));

test("every screen that's sent scores asks whether they may be told", () => {
  const callers = phone.filter((f) => WITH_SCORES.test(f.text.replace(/export function use\w+\(/g, "")));
  assert.ok(callers.length > 30, "the reads are still called what they were");
  const silent = callers.filter((f) => !ASKS.test(f.text)).map((f) => f.name);
  assert.deepEqual(silent.sort(), Object.keys(NEEDNT).sort(), "a new one asks scores.tsx (its list of what to ask is over useScoreSwitch), or is named here with why it needn't");
});

test("who goes by the switches alone, and which", () => {
  // What a score is told by is useGameScore, which any screen may ask. These ask a switch, for something that isn't one game's score.
  const by = Object.fromEntries(["HideSports", "SumsWait", "TeamWaits", "ScoreWaits", "SeasonWaits", "AccountHides"].map((h) => [h, phone.filter((f) => f.name !== "src/new/sports/scores.tsx" && new RegExp(`\\buse${h}\\(`).test(f.text)).map((f) => f.name.slice("src/new/".length)).sort()]));
  assert.deepEqual(by, {
    // A record, a table, a season series: of one league.
    HideSports: ["couch/gallery-bold/matchup.tsx", "screens/league-scores.tsx", "sports/matchup-panel.tsx", "sports/matchup/screen.tsx", "sports/one-matchup.tsx", "sports/results.tsx", "sports/scorebug.tsx", "sports/sheets.tsx", "sports/us/start-here.tsx"],
    // Of several.
    SumsWait: ["hub/league-cards.tsx", "show/answer-controls.tsx", "sports/week-scores.ts"],
    TeamWaits: ["screens/team-page.tsx"],
    // A game known only by its id (its thread, its watch along), a bug's final, the guide's note, and what a season does with nothing chosen on it.
    ScoreWaits: ["screens/league-chat.tsx", "settings/show-options.tsx", "sports/guide.tsx", "sports/live-view.tsx", "sports/scorebug.tsx"],
    SeasonWaits: ["hub/guide.tsx"],
    // The row that says the account's, and the sentence that names it.
    AccountHides: ["hub/scores-strip.tsx", "sports/results.tsx"],
  });
  for (const f of phone) assert.doesNotMatch(f.text, /\buseHideSports\(\s*\)/, `${f.name}: of which league?`);
});

test("every push and every count about a sport's game goes by the one place", () => {
  assert.deepEqual(naming(/\b(seesScores|scoresFor|scoresWait|scoreOpen|ownSwitches|someDiffer)\(/), [
    "src/app/api/me/home/route.ts", // my switches, for Home's first paint
    "src/lib/server/guard.ts", // how far I've seen on a season: its table, its standings, the feed
    "src/lib/server/notify-prefs.ts", // the bell
    "src/lib/server/profile.ts", // my switches, for the phone
    "src/lib/server/said.ts", // a game's talk: its room, its pushes, the counts
    "src/lib/server/season-games.ts", // a Squares game's pays, and a table at my own moment
    "src/lib/server/sport-pace.ts", // a seat that keeps up as it's played
    "src/lib/server/sports/couch-picks.ts", // the couch's picks, for a league's Games tab
    "src/lib/server/sports/game-pushes.ts", // a final's push, Squares' pays, a call that's come true
    "src/lib/server/sports/score-switch.ts",
  ]);
  // Nothing asks what somebody's been shown without asking whether it waits for them: but the shield's own, and what moves with it.
  assert.deepEqual(naming(/\bsports_shown\b/), [
    "src/lib/server/desk-visits.ts", // when, for the desk's visits
    "src/lib/server/guard.ts",
    "src/lib/server/notify-prefs.ts",
    "src/lib/server/said.ts",
    "src/lib/server/sport-pace.ts",
    "src/lib/server/sports/couch-picks.ts", // asked with the switches, and settled by hide.ts
    "src/lib/server/sports/game-pushes.ts", // the morning's word of one they were behind on, which never says how it went
    "src/lib/server/sports/held.ts",
    "src/lib/server/sports/places.ts",
    "src/lib/server/sports/score-switch.ts",
  ]);
});
