// Cards (docs/PLAN-settle-once.md step 3): the versions migration 0480's triggers move, each row of Appendix A written and then rewritten
// unchanged (scripts/dev-test/card-versions.js, which the Neon rehearsal runs too), in one transaction that's rolled back, on the local
// database only (skipped without one). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env.local"), quiet: true });

const DB = process.env.AUTH_DATABASE_URL || "";
const LOCAL = /^postgres(ql)?:\/\/[^@]*@(localhost|127\.0\.0\.1)(:\d+)?\//.test(DB);

test("card versions: what moves a game's, a season's and a person's, and what doesn't (rolled back)", { skip: !LOCAL && "needs the local database" }, async (t) => {
  const { Pool } = require("pg");
  const { checkCards } = require("../scripts/dev-test/card-versions");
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
    const failed = [];
    const ran = await checkCards(c, (ok, what, detail) => ok || failed.push(`${what} (${detail})`), (line) => t.diagnostic(line));
    if (!ran) return t.skip("nothing to check it on here");
    assert.deepEqual(failed, []);
  } finally {
    await c.query("ROLLBACK").catch(() => {});
    c.release();
    await pool.end();
  }
});

const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });

/** `fn(client, world)` inside a transaction on the local database that's rolled back, on the version checks' own zt- world. */
async function inWorld(t, fn) {
  const { Pool } = require("pg");
  const { versionWorld } = require("../scripts/dev-test/version-world");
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
    if (!(await c.query("SELECT to_regclass('game_cards') AS t")).rows[0].t) return t.skip("migration 0480 not applied here");
    await fn(c, await versionWorld(c));
  } finally {
    await c.query("ROLLBACK").catch(() => {});
    c.release();
    await pool.end();
  }
}

test("a kept card holds while its format is this one, final or not, its engine is this one unless it's final and read by Home, and it has the asking screen's part (rolled back)", { skip: !LOCAL && "needs the local database" }, (t) =>
  inWorld(t, async (c, w) => {
    const { keptCards, CARDS_FORMAT, ENGINE } = jiti("../src/lib/server/cards.ts");
    // Each kept as cards.ts keeps one, its versions as they stand: only the format, the engine and whether it's final differ.
    const keep = (seat, format, engine, final) =>
      c.query(
        `INSERT INTO game_cards (league_id, seat, mark, engine, format, season_id, league_v, season_v, final, list)
         SELECT $1, $2, 0, $3, $4, $5, COALESCE((SELECT v FROM league_versions WHERE league_id = $1), 0),
                COALESCE((SELECT v FROM season_versions WHERE season_id = $5), 0), $6, '{"moves": []}'`,
        [w.league, seat, engine, format, w.season, final]
      );
    const cards = {
      "made now": [CARDS_FORMAT, ENGINE, false],
      "final, by another engine": [CARDS_FORMAT, "another", true],
      "by another engine": [CARDS_FORMAT, "another", false],
      "final, of the format before": [CARDS_FORMAT - 1, ENGINE, true],
      "of the format before": [CARDS_FORMAT - 1, ENGINE, false],
    };
    for (const [seat, [format, engine, final]] of Object.entries(cards)) await keep(seat, format, engine, final);
    const held = Object.fromEntries((await keptCards(Object.keys(cards).map((seat) => ({ leagueId: w.league, seat })), c)).map((r) => [r.seat, r.current]));
    assert.deepEqual(held, { "made now": true, "final, by another engine": true, "by another engine": false, "final, of the format before": false, "of the format before": false });
    // None has the hub's part (made while CARDS_HUB was off): a miss for the hub, whatever else holds.
    const hub = await keptCards(Object.keys(cards).map((seat) => ({ leagueId: w.league, seat })), c, "hub");
    assert.deepEqual(hub.filter((r) => r.current).map((r) => r.seat), []);
    // With every screen's part: a final card outlives the engine that made it for Home alone (the release review's finding 5: the other
    // screens' parts, the Games tab's whole view among them, are made again after a deploy that changes the engine).
    await c.query(`UPDATE game_cards SET list = '{"moves": [], "hub": null, "sport": null, "games": null, "episodes": null}' WHERE league_id = $1`, [w.league]);
    for (const screen of ["home", "hub", "sports", "games", "archive", "page", "episodes"]) {
      const rows = await keptCards(Object.keys(cards).map((seat) => ({ leagueId: w.league, seat })), c, screen);
      assert.deepEqual(rows.filter((r) => r.current).map((r) => r.seat).sort(), screen === "home" ? ["final, by another engine", "made now"] : ["made now"], screen);
    }
  }));

test("a kept mark holds only while the engine and format that worked it out are this one's (rolled back)", { skip: !LOCAL && "needs the local database" }, (t) =>
  inWorld(t, async (c, w) => {
    const { keptMarks } = jiti("../src/lib/server/marks.ts");
    const { CARDS_FORMAT, ENGINE } = jiti("../src/lib/server/cards.ts");
    // Kept against the versions it would be kept against now (keptMarks says them when none is kept), by each engine and format.
    const [now] = await keptMarks(w.user, [w.season], c);
    assert.equal(now.current, false);
    const holds = async (engine, format) => {
      await c.query(
        `INSERT INTO season_marks (user_id, season_id, mark, engine, format, user_v, season_v, games) VALUES ($1, $2, 3, $3, $4, $5, $6, $7)
         ON CONFLICT (user_id, season_id) DO UPDATE SET engine = EXCLUDED.engine, format = EXCLUDED.format`,
        [w.user, w.season, engine, format, now.user_v, now.season_v, now.games]
      );
      return (await keptMarks(w.user, [w.season], c))[0].current;
    };
    assert.equal(await holds(ENGINE, CARDS_FORMAT), true, "worked out by this engine and format");
    assert.equal(await holds("another", CARDS_FORMAT), false, "worked out by another engine");
    assert.equal(await holds(ENGINE, CARDS_FORMAT - 1), false, "of the format before");
  }));

test("a card's next moment: the earliest time still to come anywhere in what it was made from", () => {
  const { nextMoment } = jiti("../src/lib/server/cards.ts");
  const now = Date.parse("2026-12-18T12:00:00Z");
  const state = {
    episodes: [
      { number: 1, airsAt: "2026-12-11T01:00:00.000Z", endsAt: "2026-12-11T02:00:00.000Z" },
      { number: 2, airsAt: "2026-12-18T01:00:00.000Z" },
      { number: 3, airsAt: "2026-12-25T01:00:00.000Z", locksAt: "2026-12-24T23:00:00Z" },
    ],
    draft: { at: Date.parse("2026-12-20T00:00:00Z") },
    score: 1734523200000 - 1, // a number that isn't a time in range is still read as one only from 2017 on
    name: "2026-12-19 is not a time without its hour",
  };
  assert.equal(nextMoment([state], now), Date.parse("2026-12-20T00:00:00Z"));
  assert.equal(nextMoment([{ deadline: "2026-12-18T12:30:00Z" }, state], now), Date.parse("2026-12-18T12:30:00Z"));
  assert.equal(nextMoment([{ episodes: [{ airsAt: "2026-12-01T00:00:00Z" }] }], now), null);
  assert.equal(nextMoment([], now), null);
});

test("a card's next moment takes the moments the engine works out by the clock that no state holds (the fourth review's)", () => {
  const { clockMoments } = jiti("../src/lib/server/cards.ts");
  const H = 3600_000;
  const at = (iso) => Date.parse(iso);
  const clock = { next: at("2026-12-19T00:00:00Z"), firsts: [at("2026-12-17T00:00:00Z"), at("2026-12-19T00:00:00Z")], lasts: [at("2026-12-17T02:30:00Z")] };
  // A game at its own pace on a sport with a 24-hour honour window: the season's next game, each slate's first start, and its last plus
  // the window (a seat behind's players lock at their kickoffs, the season's next game: rule 2, 2026-12-20).
  const paced = {
    settings: { ownPace: true },
    paceHours: 24,
    episodes: [{ number: 1, gameStarts: { e1: { at: "2026-12-17T01:00:00Z", until: "2026-12-17T05:00:00Z" } } }],
    players: [],
  };
  const got = clockMoments(paced, clock);
  for (const t of [clock.next, ...clock.firsts, clock.lasts[0] + 24 * H]) assert.ok(got.includes(t), `has ${new Date(t).toISOString()}`);
  // Not at its own pace: only the season's next game.
  assert.deepEqual(clockMoments({ settings: {}, episodes: [], players: [] }, clock), [clock.next]);
  // A researched show's episode with no end of its own: an hour after it airs, and its results its runner's two hours after that.
  const show = { settings: { showId: "zt", wikiSeason: 1 }, episodes: [{ number: 1, airsAt: "2026-12-18T01:00:00Z" }], players: [] };
  const shown = clockMoments(show);
  assert.ok(shown.includes(at("2026-12-18T02:00:00Z")), "the end it's read as having");
  assert.ok(shown.includes(at("2026-12-18T04:00:00Z")), "the runner's turn at its results");
});

test("a card's results stages are results-due's: an episode number's stage is its first episode's, stage or not", () => {
  const { resultsOf } = jiti("../src/lib/server/cards.ts");
  const { stagedOf } = jiti("../src/lib/game/results-due.ts");
  // Two episodes numbered 3, the first with nothing in and the second a week in progress (early); and one of each the other way round.
  const inProgress = (number) => ({ number, statEarly: true, statLines: {} });
  const state = { episodes: [{ number: 2 }, { number: 3 }, inProgress(3), inProgress(4), { number: 4 }], settings: {}, players: [] };
  const staged = stagedOf(state);
  const card = resultsOf(state);
  for (const n of [2, 3, 4]) assert.equal(card.stages[n] ?? null, staged.stage(n), `episode ${n}`);
  assert.equal(card.latest, staged.latest);
});

test("the shadow's differences: paths and the card they came from, never a value", () => {
  const { differences } = jiti("../src/lib/server/cards.ts");
  const where = new Map([["g1", "game=g1 seat=p1 mark=4"]]);
  const a = { moves: [{ leagueId: "g1", text: "Set your lineup", deadline: null }], shows: [{ results: { reveal: null } }], n: 1 };
  assert.deepEqual(differences(a, structuredClone(a), where), []);
  const b = structuredClone(a);
  b.moves[0].text = "Make your pick";
  b.shows[0].results.reveal = { episode: 5 };
  assert.deepEqual(differences(a, b, where), ["path=moves[0].text game=g1 seat=p1 mark=4", "path=shows[0].results.reveal"]);
  assert.deepEqual(differences({ moves: [1, 2] }, { moves: [1] }, where), ["path=moves.length"]);
  // A key missing on one side and undefined on the other is no difference (JSON drops both).
  assert.deepEqual(differences({ a: undefined, b: 1 }, { b: 1 }, where), []);
  assert.ok(!differences(a, b, where).some((d) => /lineup|pick/i.test(d)));
  // A Date compared as it's served (its JSON): two different times differ, one time and its own ISO string don't.
  const at = (ms) => ({ moves: [{ leagueId: "g1", deadline: new Date(ms) }], seen: new Date(ms) });
  assert.deepEqual(differences(at(1), at(2), where), ["path=moves[0].deadline game=g1 seat=p1 mark=4", "path=seen"]);
  assert.deepEqual(differences(at(1), at(1), where), []);
  assert.deepEqual(differences({ seen: new Date(1) }, { seen: new Date(1).toISOString() }, where), []);
});

test("Home's shadow writes once: GET keeps your time zone and heals your couches before either way reads, and home() never writes them", () => {
  const fs = require("fs");
  const route = fs.readFileSync(path.join(__dirname, "..", "src", "app", "api", "me", "home", "route.ts"), "utf8");
  const get = route.slice(route.indexOf("export const GET"), route.indexOf("async function home("));
  const home = route.slice(route.indexOf("async function home("), route.indexOf("function gameOut("));
  for (const write of ["keepTimeZone(", "healCouches("]) {
    assert.equal(get.split(write).length - 1, 1, `GET calls ${write} once`);
    assert.ok(get.indexOf(write) < get.indexOf("home("), `GET calls ${write} before it reads`);
    assert.ok(!home.includes(write), `home() doesn't call ${write}`);
  }
});

test("Home's fallback from cards, and the shadow's sampled read, time today's read on a stopwatch of its own, so its `home` line has each step once", () => {
  const fs = require("fs");
  const route = fs.readFileSync(path.join(__dirname, "..", "src", "app", "api", "me", "home", "route.ts"), "utf8");
  const on = route.slice(route.indexOf('if (flag === "on")'), route.indexOf('} else if (flag === "shadow"'));
  assert.match(on, /home\(req, session, sw, true, written\)/, "the cards read is timed on the request's stopwatch");
  assert.match(on, /return \(await home\(req, session, stopwatch\("home"\), false, written\)\)\.res;/, "its fallback on a fresh one, and returned there");
  // The shadow (the fourth review's): its cards read isn't timed, and today's read after it is on a fresh stopwatch, so its first step
  // doesn't hold the cards read.
  const shadow = route.slice(route.indexOf('} else if (flag === "shadow"'), route.indexOf("return (await home(req, session, sw, false, written)).res;"));
  assert.match(shadow, /home\(req, session, null, true, written\)/, "the shadow's cards read isn't timed");
  assert.match(shadow, /const today = await home\(req, session, stopwatch\("home"\), false, written\);/, "today's read after it on a fresh one");
  assert.doesNotMatch(shadow, /home\(req, session, sw, false/, "never on the request's");
});

test("an admin looking as someone reads Home's cards and marks read only, and is never one the shadow samples", () => {
  const fs = require("fs");
  const route = fs.readFileSync(path.join(__dirname, "..", "src", "app", "api", "me", "home", "route.ts"), "utf8");
  assert.match(route, /Cards\.readHome\(user\.id, \{ readOnly: isImpersonating\(session\) \}\)/, "the cards read");
  assert.match(route, /seasonMarks\(user\.id, seasonIds, schedulesRead, \{ readOnly: isImpersonating\(session\) \}\)/, "the kept marks");
  assert.match(route, /flag === "shadow" && !isImpersonating\(session\) && shadowNow\(\)/, "the shadow's sample");
});

test("through cards, Home's kept marks are read once the cards are (a miss's settle moves a seat's mark and its follow), and its setting is cardsMode's", () => {
  const fs = require("fs");
  const route = fs.readFileSync(path.join(__dirname, "..", "src", "app", "api", "me", "home", "route.ts"), "utf8");
  // The fifth review's: seasonMarks began beside readHome, so seenThrough could read a mark before the settle and keep it for the request.
  assert.match(route, /viaRead\s*\?\s*viaRead\.then\(\(\) => seasonMarks\(user\.id, seasonIds, schedulesRead,/, "seasonMarks after the cards read");
  assert.match(route, /const flag = await cardsMode\("CARDS_HOME"\);/, "no card while 0480's versions are off");
});

test("the engine's hash covers what a card's code imports wherever it lives, from the script's own folder, and never fails quietly", () => {
  const fs = require("fs");
  const os = require("os");
  const { engineFiles, engineHash } = require("../scripts/cards-engine.js");
  const files = engineFiles();
  // A rulebook's code (db/, through @db/) and the fixtures a game's words and capabilities read (tests/fixtures).
  for (const f of ["db/rulebooks.js", "db/format-timeline.js", "tests/fixtures/engine-capabilities.json", "tests/fixtures/rulebook-samples.js"]) assert.ok(files.includes(f), `covers ${f}`);
  assert.ok(!files.some((f) => f.includes("node_modules")), "packages are the lockfile's");
  // A folder without the engine (a build run from somewhere else) fails rather than hashing the lockfile alone.
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), "zt-cards-engine-"));
  try {
    fs.writeFileSync(path.join(empty, "package-lock.json"), "{}");
    assert.throws(() => engineHash(empty), /cards-engine: no src/);
    fs.rmSync(path.join(empty, "package-lock.json"));
    assert.throws(() => engineHash(empty), /cards-engine: no package-lock\.json/);
  } finally {
    fs.rmSync(empty, { recursive: true, force: true });
  }
  assert.doesNotMatch(fs.readFileSync(path.join(__dirname, "..", "next.config.ts"), "utf8"), /engineHash\(process\.cwd\(\)\)/, "the build takes it from the script's folder");
});

test("the proofs on production's games refuse any database but a throwaway copy made for them (restore_cards_*)", () => {
  const { spawnSync } = require("child_process");
  // A database nothing listens on: a script that got past its guard couldn't write anything anyway.
  const env = { ...process.env, AUTH_DATABASE_URL: "postgres://zt:zt@localhost:1/zt" };
  for (const script of ["cards-proof.js", "cards-clock.js", "cards-cold-start.js"]) {
    for (const db of ["restore_prod", "rfl_nights", "restore_cards_"]) {
      const run = spawnSync(process.execPath, [path.join(__dirname, "..", "scripts", "dev-test", script), `--db=${db}`], { env, encoding: "utf8", timeout: 60_000 });
      assert.notEqual(run.status, 0, `${script} --db=${db} stops`);
      assert.match(run.stderr, /throwaway copy made for this run \(restore_cards_<name>\)/, `${script} --db=${db} refuses before it connects`);
    }
  }
});

test("the warm-up after a start runs on production (`next start` on a database that isn't on this machine) unless CARDS_WARM=off, and anywhere else only with CARDS_WARM=on", () => {
  const { warmsHere } = jiti("../src/lib/server/cards-warm-start.ts");
  const prod = { NODE_ENV: "production", AUTH_DATABASE_URL: "postgresql://u:p@ep-zt-123.us-east-2.aws.neon.tech/neondb?sslmode=require" };
  const copy = { NODE_ENV: "production", AUTH_DATABASE_URL: "postgres://u:p@localhost:5432/restore_cards_zt" };
  const { madeAhead } = jiti("../src/lib/server/cards-warm-start.ts");
  assert.equal(madeAhead(prod), false, "the wall's replays, made ahead only where it's switched on: not by itself on production");
  assert.equal(madeAhead({ ...prod, WHAT_IFS_AHEAD: "on" }), true, "switched on");
  assert.equal(warmsHere(prod), true, "production, no setting");
  assert.equal(warmsHere({ ...prod, CARDS_WARM: "off" }), false, "production, off");
  for (const host of ["localhost:5432", "127.0.0.1:5432", "[::1]:5432"]) assert.equal(warmsHere({ ...copy, AUTH_DATABASE_URL: `postgres://u:p@${host}/rfl_nights` }), false, `a production build on ${host}`);
  for (const url of ["postgres:///rfl_nights?host=/var/run/postgresql", "postgresql://u:p@%2Fvar%2Frun%2Fpostgresql/rfl_nights"]) assert.equal(warmsHere({ ...copy, AUTH_DATABASE_URL: url }), false, `a production build on a Unix socket (${url})`);
  assert.equal(warmsHere({ ...copy, CARDS_WARM: "on" }), true, "a check that asks for it");
  assert.equal(warmsHere({ ...prod, NODE_ENV: "development" }), false, "next dev");
  assert.equal(warmsHere({ NODE_ENV: "production" }), false, "no database");
});

test("the versions check's cost runs only on a throwaway copy made for it, and the check without it (the rehearsal's) as it was", () => {
  const { spawnSync } = require("child_process");
  const script = path.join(__dirname, "..", "scripts", "dev-test", "check-card-versions.js");
  // A database nothing listens on: a run that got past its guard couldn't write anything anyway.
  const env = { ...process.env, AUTH_DATABASE_URL: "postgres://zt:zt@localhost:1/zt" };
  delete env.CHECK_DATABASE_URL;
  const refuses = /--cost runs only on a throwaway copy made for it \(--db=restore_cards_<name>\)/;
  const run = (args, more = {}) => spawnSync(process.execPath, [script, ...args], { env: { ...env, ...more }, encoding: "utf8", timeout: 60_000 });
  for (const args of [["--cost"], ["--cost", "--db=rfl_nights"], ["--cost", "--db=restore_prod"], ["--cost", "--db=restore_cards_"]]) {
    const r = run(args);
    assert.notEqual(r.status, 0, `${args.join(" ")} stops`);
    assert.match(r.stderr, refuses, `${args.join(" ")} refuses before it connects`);
  }
  // A rehearsal branch (CHECK_DATABASE_URL) never measures: it's shared with the rehearsal's own checks.
  const branch = run(["--cost", "--db=restore_cards_x"], { CHECK_DATABASE_URL: "postgres://zt:zt@localhost:1/zt" });
  assert.match(branch.stderr, refuses, "a rehearsal branch refuses --cost");
  // The check alone (what the rehearsal runs) and --cost on a copy pass the guard (and then find nothing listening).
  for (const args of [[], ["--cost", "--db=restore_cards_x"]]) assert.doesNotMatch(run(args).stderr, refuses, `${args.join(" ") || "the check alone"} isn't refused`);
});

// It commits its own zt- world (and removes it), on connections of its own.
test("writes that move the same versions in opposite orders, side by side, never deadlock, and each moves its versions by its commit (scripts/dev-test/card-deadlocks.js, its own zt- world)", { skip: !LOCAL && "needs the local database" }, async (t) => {
  const { Client } = require("pg");
  const c = new Client({ connectionString: DB });
  try {
    await c.connect();
    if (!(await c.query("SELECT to_regclass('cards_pending') AS t")).rows[0].t) return t.skip("migration 0480 (as the fourth review left it) not applied here");
  } catch (e) {
    return t.skip(`local database not reachable: ${e.code || e.message}`);
  } finally {
    await c.end().catch(() => {});
  }
  const { checkDeadlocks } = require("../scripts/dev-test/card-deadlocks");
  const r = await checkDeadlocks({ rounds: 8, log: (line) => t.diagnostic(line) });
  assert.deepEqual({ deadlocks: r.deadlocks, failures: r.failures }, { deadlocks: 0, failures: 0 });
});

// It turns 0480's triggers off and on again inside a transaction it rolls back, on the version checks' zt- world.
test("0480's way back: CARDS_VERSIONS turns its triggers off (no version moves, no card served) and on again (every kept card and mark let go), and a busy table makes it give up at once (scripts/dev-test/card-switch.js, rolled back)", { skip: !LOCAL && "needs the local database" }, async (t) => {
  const { checkSwitch } = require("../scripts/dev-test/card-switch");
  const failed = [];
  let ran;
  try {
    ran = await checkSwitch((ok, what, detail) => ok || failed.push(`${what} (${detail})`), (line) => t.diagnostic(line));
  } catch (e) {
    if (/ECONNREFUSED|ENOTFOUND/.test(e.code || e.message)) return t.skip(`local database not reachable: ${e.code || e.message}`);
    throw e;
  }
  if (!ran) return t.skip("migration 0480 not applied here");
  assert.deepEqual(failed, []);
});

// Last: it commits its own zt- world (and removes it), through the server's own connection, which it then closes.
test("a look never settles a deleted game, one game's failure keeps the others, Home's moves through cards are today's, a server remembers a seat's lists at its two latest marks, and a card made after a failed settle or air-times stamp, or beside a game hard-deleted, isn't kept but the others are, and a person's games' settles write one at a time (scripts/dev-test/cards-misses.js, its own zt- world)", { skip: !LOCAL && "needs the local database" }, async (t) => {
  const misses = require("../scripts/dev-test/cards-misses");
  try {
    const { Client } = require("pg");
    const c = new Client({ connectionString: DB });
    try {
      await c.connect();
      if (!(await c.query("SELECT to_regclass('game_cards') AS t")).rows[0].t) return t.skip("migration 0480 not applied here");
    } catch (e) {
      return t.skip(`local database not reachable: ${e.code || e.message}`);
    } finally {
      await c.end().catch(() => {});
    }
    assert.deepEqual(await misses.checkMisses((line) => t.diagnostic(line)), []);
  } finally {
    await misses.close();
  }
});
