// 0480's one order (docs/PLAN-settle-once.md step 3a; the fourth review's first finding): writers that move the same versions in
// opposite orders, side by side, over and over, never deadlock. Pairs of writers, each a transaction on its own connection, each step of
// one run beside the same step of the other (each waits for the other between steps, so their locks overlap as much as they can), and
// neither touching a row the other touches but their versions, except where the app's own write does (keepSportPace's, last):
//   seats one by one     a seat's mark in one game, then the other person's seat there (the game, then each person), the two games'
//                        people in opposite orders
//   seat then follow     a seat's mark, then the other person's follow on the season (cards_bump_plays: every game they play on it)
//   state then call      a game's state, then a Weekly Call (the games the caller plays on the season)
//   two seasons          someone added to one season's cast, then the other's, the two writers in opposite orders
//   keepSportPace        sport-pace.ts itself, under each game's row lock as withLeagueLock takes it, on two own-pace games on one
//                        season whose seats hold the same two people in opposite orders: one statement moving several seats, then
//                        their follows and the games they've shown (the review's case: two of a couch's own-pace sports games settled
//                        at once)
//   keepCards            cards.ts itself: one person's Home loaded twice at once (two tabs), each keeping the same missed cards, made in
//                        opposite orders (the fifth review's: a miss's cards come in whatever order their settles finish)
//   keepMarks            marks.ts itself: the same, for the person's kept marks on many seasons
// Every write of a round that commits has moved the versions it names by then (the deferred trigger's work, which the rolled-back
// version checks, card-versions.js, make by hand). Prints each pair's rounds, deadlocks and other failures; exits 1 on any. With 0480's
// triggers as first written (each bump made at once), most rounds of the first four deadlock: Postgres takes a second (deadlock_timeout)
// to find each.
//
// Its own world of zt-dl- rows on the local database (two people, a show with two seasons and forty more for the kept marks, two games
// on the first with both people seated, forty sports games on it), made and removed by each run; nothing of anyone else's is read or
// written. A card or a mark is kept outside the version triggers (game_cards and season_marks move nothing), so those two pairs name no
// versions.
//   node scripts/dev-test/card-deadlocks.js [--rounds=30]
//   node scripts/dev-test/card-deadlocks.js down          remove any world a run left behind
// Also a module: `await checkDeadlocks({ rounds, log })` resolves { deadlocks, failures, rounds } (tests/cards.test.js runs a few).
const path = require("path");
const crypto = require("crypto");
require("dotenv").config({ path: path.join(__dirname, "..", "..", ".env.local"), quiet: true });
const { Pool } = require("pg");

if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(process.env.AUTH_DATABASE_URL || "")) throw new Error("card-deadlocks.js runs on a local database only");

const PREFIX = "zt-dl-";
const EVENTS = 40;
/** Seasons beyond the two, for keepMarks's pair: enough rows that two statements taking them overlap. */
const MARK_SEASONS = 40;
/** Marks a seat for keepCards's pair, the same. */
const CARD_MARKS = 30;

/** The world: two people (a, b), a show with two seasons, two own-pace games on the first, each seating a and b (in opposite seats). */
async function up(pool) {
  const tag = crypto.randomBytes(4).toString("hex");
  const slug = `${PREFIX}${tag}`;
  const [a, b] = [`${slug}-a`, `${slug}-b`];
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    await c.query(`INSERT INTO "user" (id, name, email, "emailVerified") VALUES ($1, 'zt a', $2, false), ($3, 'zt b', $4, false)`, [a, `${a}@zt.invalid`, b, `${b}@zt.invalid`]);
    const show = (await c.query("INSERT INTO shows (slug, name, kind) VALUES ($1, 'zt deadlocks', 'sport') RETURNING id", [slug])).rows[0].id;
    const seasons = (await c.query("INSERT INTO show_seasons (show_id, season_number) VALUES ($1, 1), ($1, 2) RETURNING id, season_number", [show])).rows;
    const s1 = seasons.find((r) => r.season_number === 1).id;
    const s2 = seasons.find((r) => r.season_number === 2).id;
    const more = (await c.query(`INSERT INTO show_seasons (show_id, season_number) SELECT $1, n FROM generate_series(3, ${MARK_SEASONS + 2}) AS n RETURNING id`, [show])).rows.map((r) => r.id);
    await c.query(`INSERT INTO season_episodes (season_id, number) SELECT $1, n FROM generate_series(1, ${EVENTS}) AS n`, [s1]);
    await c.query(
      `INSERT INTO season_events (season_id, episode, provider, league, event_id) SELECT $1, n, 'zt', 'zt/zt', $2 || '-' || n FROM generate_series(1, ${EVENTS}) AS n`,
      [s1, slug]
    );
    const leagues = [];
    for (const [i, seats] of [[a, b], [b, a]].entries()) {
      const players = ["p-a", "p-b"].map((id, k) => ({ id, name: `zt ${k}`, lateJoin: { startEpisode: 1 } }));
      const state = { settings: { showId: slug, wikiSeason: 1, ownPace: true }, players, episodes: [] };
      const id = (await c.query("INSERT INTO leagues (name, slug, join_code, state, created_by) VALUES ('zt deadlocks', $1, $2, $3, $4) RETURNING id", [`${slug}-${i + 1}`, `ZD${tag}${i + 1}`.toUpperCase(), JSON.stringify(state), a])).rows[0].id;
      // p-a first, in both games: one holds a then b, the other b then a, whichever way a statement reads its seats.
      for (const [k, user] of seats.entries()) await c.query("INSERT INTO league_memberships (league_id, user_id, player_id, role) VALUES ($1, $2, $3, 'member')", [id, user, `p-${"ab"[k]}`]);
      leagues.push(id);
    }
    await c.query("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $3, 0), ($2, $3, 0)", [a, b, s1]);
    await c.query("COMMIT");
    return { tag, slug, a, b, s1, s2, more, l1: leagues[0], l2: leagues[1] };
  } catch (e) {
    await c.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}

/** Every zt-dl- world: its rows, then (once those deletes have committed, since they move versions) its versions. */
async function down(pool) {
  const { rows: shows } = await pool.query("SELECT id FROM shows WHERE slug LIKE $1", [`${PREFIX}%`]);
  const showIds = shows.map((r) => r.id);
  const { rows: seasons } = await pool.query("SELECT id FROM show_seasons WHERE show_id = ANY($1::uuid[])", [showIds]);
  const seasonIds = seasons.map((r) => r.id);
  const { rows: leagues } = await pool.query("SELECT id FROM leagues WHERE slug LIKE $1", [`${PREFIX}%`]);
  const leagueIds = leagues.map((r) => r.id);
  const like = `${PREFIX}%`;
  await pool.query("DELETE FROM leagues WHERE id = ANY($1::uuid[])", [leagueIds]);
  await pool.query("DELETE FROM sports_shown WHERE user_id LIKE $1", [like]);
  await pool.query("DELETE FROM episode_calls WHERE user_id LIKE $1", [like]);
  await pool.query("DELETE FROM show_follows WHERE user_id LIKE $1", [like]);
  await pool.query("DELETE FROM season_cast WHERE season_id = ANY($1::uuid[])", [seasonIds]);
  await pool.query("DELETE FROM season_events WHERE season_id = ANY($1::uuid[])", [seasonIds]);
  await pool.query("DELETE FROM season_episodes WHERE season_id = ANY($1::uuid[])", [seasonIds]);
  await pool.query("DELETE FROM show_seasons WHERE id = ANY($1::uuid[])", [seasonIds]);
  await pool.query("DELETE FROM shows WHERE id = ANY($1::uuid[])", [showIds]);
  await pool.query("DELETE FROM season_marks WHERE user_id LIKE $1", [like]);
  await pool.query('DELETE FROM "user" WHERE id LIKE $1', [like]);
  await pool.query("DELETE FROM league_versions WHERE league_id = ANY($1::uuid[])", [leagueIds]);
  await pool.query("DELETE FROM season_versions WHERE season_id = ANY($1::uuid[])", [seasonIds]);
  await pool.query("DELETE FROM user_versions WHERE user_id LIKE $1", [like]);
  return { leagues: leagueIds.length, seasons: seasonIds.length };
}

async function checkDeadlocks({ rounds = 30, log = console.log } = {}) {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL, max: 4 });
  // sport-pace.ts as the app runs it (through jiti, as the other checks load the server's code).
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
  const { keepSportPace } = jiti("../../src/lib/server/sport-pace.ts");
  const { keepCards } = jiti("../../src/lib/server/cards.ts");
  const { keepMarks } = jiti("../../src/lib/server/marks.ts");
  let w;
  const out = { rounds: 0, deadlocks: 0, failures: 0 };
  try {
    w = await up(pool);
    // A number every write moves forward, so each one changes what it writes (a mark, a follow, a call) and moves its versions.
    let n = 0;
    const next = () => ++n;
    const seat = (league, user) => (c) => c.query("UPDATE league_memberships SET results_seen_through = $3 WHERE league_id = $1 AND user_id = $2", [league, user, next()]);
    const follow = (user) => (c) => c.query("UPDATE show_follows SET seen_through = $3 WHERE user_id = $1 AND season_id = $2", [user, w.s1, next()]);
    const state = (league) => (c) => c.query("UPDATE leagues SET state = jsonb_set(state, '{ztDeadlock}', to_jsonb($2::int)) WHERE id = $1", [league, next()]);
    const call = (user) => (c) => c.query("INSERT INTO episode_calls (user_id, season_id, episode, question, answer) VALUES ($1, $2, $3, 'zt', 'a')", [user, w.s1, next()]);
    const cast = (season) => (c) => c.query("INSERT INTO season_cast (season_id, name) VALUES ($1, $2)", [season, `zt ${next()}`]);
    // keepSportPace under the game's row lock (withLeagueLock's), its floor moved on: every seat moves to it, then their follows and
    // the games they've shown. Its state's floor and seats as stampPaceFloor and a seat's mark leave them.
    const pace = (league) => async (c) => {
      const { rows } = await c.query("SELECT state FROM leagues WHERE id = $1 FOR UPDATE", [league]);
      const s = rows[0].state;
      const floor = next();
      s.paceFloor = floor;
      for (const p of s.players) p.lateJoin.seenThrough = floor;
      await keepSportPace(c, league, s);
    };
    // Home's keeping, as two loads of one person's Home at once: the same cards (both games, both seats, CARD_MARKS marks each) and the
    // same marks (every season), one load's in one order and the other's reversed. Each keeps what it made, as the app does.
    const cards = [w.l1, w.l2].flatMap((league) =>
      ["p-a", "p-b"].flatMap((seat) => Array.from({ length: CARD_MARKS }, (_, m) => ({ league_id: league, seat, mark: m, season_id: w.s1, league_v: "1", season_v: "1", next_at: null, final: false, list: "{}" })))
    );
    const keepCardsAs = (rows) => (c) => keepCards(rows, new Map(), c);
    const marks = [w.s1, w.s2, ...w.more].map((season) => ({ user_id: w.a, season_id: season, mark: 1, user_v: "1", season_v: "1", games: "", next_at: null }));
    const keepMarksAs = (rows) => (c) => keepMarks(rows, c);
    const pairs = [
      { name: "seats one by one", a: [seat(w.l1, w.a), seat(w.l1, w.b)], b: [seat(w.l2, w.b), seat(w.l2, w.a)], moves: { league: [w.l1, w.l2], user: [w.a, w.b] } },
      { name: "seat then follow", a: [seat(w.l1, w.a), follow(w.b)], b: [seat(w.l2, w.b), follow(w.a)], moves: { league: [w.l1, w.l2], user: [w.a, w.b] } },
      { name: "state then call", a: [state(w.l1), call(w.a)], b: [state(w.l2), call(w.b)], moves: { league: [w.l1, w.l2] } },
      { name: "two seasons", a: [cast(w.s1), cast(w.s2)], b: [cast(w.s2), cast(w.s1)], moves: { season: [w.s1, w.s2] } },
      { name: "keepSportPace", a: [pace(w.l1)], b: [pace(w.l2)], moves: { league: [w.l1, w.l2], user: [w.a, w.b] } },
      { name: "keepCards", a: [keepCardsAs(cards)], b: [keepCardsAs([...cards].reverse())], moves: {} },
      { name: "keepMarks", a: [keepMarksAs(marks)], b: [keepMarksAs([...marks].reverse())], moves: {} },
    ];
    const versions = async () => {
      const { rows } = await pool.query(
        `SELECT 'league' AS kind, league_id::text AS id, v FROM league_versions WHERE league_id = ANY($1::uuid[])
         UNION ALL SELECT 'season', season_id::text, v FROM season_versions WHERE season_id = ANY($2::uuid[])
         UNION ALL SELECT 'user', user_id, v FROM user_versions WHERE user_id = ANY($3::text[])`,
        [[w.l1, w.l2], [w.s1, w.s2], [w.a, w.b]]
      );
      return new Map(rows.map((r) => [`${r.kind} ${r.id}`, Number(r.v)]));
    };
    const clients = [await pool.connect(), await pool.connect()];
    const swallowed = [];
    const logError = console.error;
    console.error = (...a) => {
      const e = a.find((x) => x instanceof Error);
      // keepCards and keepMarks log a failure to keep and go on, as keepSportPace does: counted the same way.
      if (typeof a[0] === "string" && /^\[(sport-pace|cards)\]/.test(a[0]) && e) swallowed.push(e);
      else logError(...a);
    };
    try {
      // Anything that waits without Postgres seeing a cycle fails rather than hangs the run.
      for (const c of clients) await c.query("SET lock_timeout = '10s'");
      for (const pair of pairs) {
        let deadlocks = 0;
        let failures = 0;
        const t = performance.now();
        for (let r = 0; r < rounds; r++) {
          const before = await versions();
          const errs = [null, null];
          await Promise.all(clients.map((c) => c.query("BEGIN")));
          // Each commits as soon as its last step is done, as the app's writes do (0480 takes the versions there).
          for (let i = 0; i < pair.a.length; i++) {
            const last = i === pair.a.length - 1;
            await Promise.all(
              [pair.a[i], pair.b[i]].map(async (step, k) => {
                if (errs[k]) return;
                try {
                  await step(clients[k]);
                  if (last) await clients[k].query("COMMIT");
                } catch (e) {
                  errs[k] = e;
                }
              })
            );
          }
          for (const [k, c] of clients.entries()) if (errs[k]) await c.query("ROLLBACK");
          // keepSportPace keeps a failure to move the follows to itself (its savepoint) and logs it: counted here as the failure it is.
          for (const e of swallowed.splice(0)) errs.push(e);
          for (const e of errs.filter(Boolean)) {
            // What a keeper tried after its deadlock, in the transaction that failed: the deadlock is counted already.
            if (e.code === "25P02") continue;
            if (e.code === "40P01") deadlocks++;
            else {
              failures++;
              log(`[card deadlocks] ${pair.name}: round ${r + 1} failed: ${e.code ?? ""} ${e.message}`);
            }
          }
          if (errs.some(Boolean)) continue;
          // Both committed: every version the pair names has moved.
          const after = await versions();
          for (const [kind, ids] of Object.entries(pair.moves)) {
            for (const id of ids) {
              const key = `${kind} ${id}`;
              if ((after.get(key) ?? 0) > (before.get(key) ?? 0)) continue;
              failures++;
              log(`[card deadlocks] ${pair.name}: round ${r + 1} committed without moving ${kind} ${id.slice(0, 12)}`);
            }
          }
        }
        const ms = (performance.now() - t) / rounds;
        log(`[card deadlocks] ${deadlocks || failures ? "FAIL" : "PASS"}  ${pair.name}: ${rounds} rounds, ${deadlocks} deadlocked, ${failures} other failures (${ms.toFixed(1)} ms a round)`);
        out.deadlocks += deadlocks;
        out.failures += failures;
      }
      out.rounds = rounds;
    } finally {
      console.error = logError;
      for (const c of clients) c.release();
    }
  } finally {
    await down(pool).catch((e) => log(`[card deadlocks] clean-up failed: ${e.message}`));
    await pool.end();
  }
  return out;
}

module.exports = { checkDeadlocks, down };

if (require.main === module) {
  (async () => {
    if (process.argv[2] === "down") {
      const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL, max: 1 });
      const gone = await down(pool);
      await pool.end();
      console.log(`[card deadlocks] removed ${gone.leagues} games and ${gone.seasons} seasons`);
      return;
    }
    const rounds = Number(process.argv.find((x) => x.startsWith("--rounds="))?.slice(9) ?? 30);
    const r = await checkDeadlocks({ rounds });
    console.log(r.deadlocks || r.failures ? `[card deadlocks] ${r.deadlocks} deadlocked, ${r.failures} other failures` : "[card deadlocks] none deadlocked");
    process.exitCode = r.deadlocks || r.failures ? 1 : 0;
  })().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
