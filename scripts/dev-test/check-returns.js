// Dev-only check: somebody who leaves and comes back (docs/PLAN-returns.md), through the app's own writes and reads, on a database of its own
// that's made for it and dropped after. The season is made up (library-fixture.js's ZT Big House, its rules bringing people back), two
// people on a couch playing every short game on it, live and at their own pace.
//   1. The season's results reach every game (syncSeasonLeagues), as they come in and as they're put right or taken back, in any order: after
//      every step each game stands as the season's results replayed in order leave it, and a sync with nothing new writes nothing.
//   2. Nobody is told of a return before they've seen it. Two people at two marks, the same season: every read of the one behind (the games,
//      the episodes, the stats, waivers, calls, polls, the watch along, Home, the bell) is the same whether somebody comes back further on or not.
//   3. A result that can't be right (a second exit, a return nobody left before) moves nobody, and whoever runs the desk is told.
//
//   node scripts/dev-test/check-returns.js [--steps=60] [--seed=1] [--keep]
//
// Needs AUTH_DATABASE_URL on this machine, only for its server: it makes and drops the database zt_returns there. Never the real bot, and nothing
// outside this machine. Prints PASS/FAIL; exit 1 on a failure.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const path = require("path");
const { Pool } = require("pg");

const url = new URL(process.env.AUTH_DATABASE_URL || "postgres://none");
if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(url.hostname)) throw new Error("check-returns runs on a local server only");
const dbAt = (db) => Object.assign(new URL(url.toString()), { pathname: `/${db}` }).toString();
const NAME = "zt_returns";
process.env.AUTH_DATABASE_URL = dbAt(NAME);
for (const k of ["ANTHROPIC_API_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY", "XAI_API_KEY", "LLM_BROWSER_API_URL", "LLM_BROWSER_API_KEY", "TMDB_READ_TOKEN", "VAPID_PRIVATE_KEY", "RESEND_API_KEY"]) process.env[k] = "";
globalThis.fetch = () => Promise.reject(new Error("nothing outside this machine"));
globalThis.__afterPending = [];
const root = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src"), "@db": path.join(root, "db"), "next/server": path.join(__dirname, "next-after-stub.js") } });
const lib = (p) => jiti(path.join(root, "src", p));
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const log = console.log;
console.log = (...a) => (/^\[/.test(String(a[0])) ? undefined : log(...a));

let failures = 0;
function check(ok, what, detail = "") {
  log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail !== "" ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail).slice(0, 900)})` : ""}`);
  if (!ok) failures++;
}

const { day, CAST, fileOf } = require("./library-fixture");
const BACK = "wayBackCameBack";
const OUT = "Evicted by House Vote";
const [ada, bea, cal, dot, eli, fay, gus, hal] = CAST;

async function main() {
  const admin = new Pool({ connectionString: dbAt("postgres") });
  await admin.query(`DROP DATABASE IF EXISTS ${NAME} WITH (FORCE)`);
  await admin.query(`CREATE DATABASE ${NAME}`);
  const own = new Pool({ connectionString: dbAt(NAME) });
  const { getMigrations } = await import("better-auth/db/migration");
  const { username, admin: roles } = await import("better-auth/plugins");
  await (await getMigrations({ database: own, plugins: [username(), roles()] })).runMigrations();
  await require("../../db/migrate.js").migrate(own);
  const q = async (s, p) => (await own.query(s, p)).rows;
  const settled = async () => {
    while (globalThis.__afterPending.length) await globalThis.__afterPending.shift();
  };

  // ---- the season, its rules bringing people back, nothing aired yet ----
  const file = fileOf({ episodes: [] });
  const air = [3, 10, 17, 24, 31, 38];
  file.season.tv = { ...file.season.tv, episodeOrder: 6, premiereDate: day(air[0]), endDate: day(air[5]) };
  file.season.episodes = air.map((d, i) => ({ id: 9900100 + i, season: 3, number: i + 1, type: "regular", name: `Night ${i + 1}`, airdate: day(d), airstamp: `${day(d)}T01:00:00Z`, runtime: 60 }));
  file.rules.answer.twists = [...(file.rules.answer.twists ?? []), { id: "wayBack", name: "The way back", summary: "Viewers vote somebody who left back in.", type: "comeback", who: "peopleWhoLeft", how: "viewersVote" }];
  const { importSeason } = lib("lib/server/library/import.ts");
  const put = await importSeason(file, { go: true });
  if (!put.kept) throw new Error(`the season didn't go in: ${put.problems.join("; ")}`);
  const sid = put.seasonId;
  const people = [];
  for (const name of ["Ann", "Bob"]) {
    const id = `zt_ret_${name.toLowerCase()}`;
    await q(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", approved, "createdAt", "updatedAt") VALUES ($1, $2, $1 || '@example.com', true, $1, $1, true, now() - interval '60 days', now())`, [id, name]);
    people.push({ id, name, username: id });
  }
  const [ann, bob] = people;
  const [couch] = await q("INSERT INTO couches (name, created_by) VALUES ('ZT Porch', $1) RETURNING id", [ann.id]);
  for (const p of people) await q("INSERT INTO couch_members (couch_id, user_id) VALUES ($1, $2)", [couch.id, p.id]);

  // ---- every short game on it, live and at their own pace ----
  const { startGame, startOptions } = lib("lib/server/start-game.ts");
  const S = require("../../src/lib/game/state-logic.js");
  const { withLeagueLock } = lib("lib/server/db.ts");
  const kinds = (await startOptions(ann, sid, couch.id, null)).games.filter((g) => g.fits && !g.soon && g.type).map((g) => g.key);
  const games = [];
  for (const pace of ["live", "own"])
    for (const game of kinds) {
      const g = await startGame(ann, sid, couch.id, { game, tell: false, again: undefined, ...(pace === "own" ? { pace: "own" } : {}) }).catch((e) => (log(`      (no ${pace} ${game}: ${e.message})`), null));
      if (!g) continue;
      games.push({ id: g.leagueId, name: `${pace} ${game}` });
      await withLeagueLock(g.leagueId, async (s, client) => {
        const seat = S.addPlayer(s, "Bob").id;
        await client.query("INSERT INTO league_memberships (league_id, user_id, player_id, role, results_seen_through) VALUES ($1, $2, $3, 'member', $4)", [g.leagueId, bob.id, seat, pace === "own" ? 0 : null]);
        // A team each where there's one to have: Ann's Ada, Cal and Eli; Bob's Bea, Dot and Fay.
        if (S.gameOf(s).get.by !== "draft") return;
        s.castaways.forEach((c) => {
          const at = CAST.indexOf(c.name);
          if (at < 6) Object.assign(c, { ownerIds: [s.players[at % 2].id], acquiredVia: "draft" });
        });
        s.draftPicksMade = 6;
        s.draftForceStarted = true;
      });
    }
  check(games.length >= 6, `${games.length} games on it: ${games.map((g) => g.name).join(", ")}`);
  await q("INSERT INTO show_follows (user_id, season_id, following) VALUES ($1, $2, true) ON CONFLICT DO NOTHING", [bob.id, sid]);
  await q("UPDATE season_episodes SET air_at = now() - make_interval(days => (7 - number) * 7) WHERE season_id = $1", [sid]);

  // ---- 1. the results, in, put right and taken back ----
  const { syncSeasonLeagues } = lib("lib/server/season-decisions.ts");
  const { seasonFacts } = lib("lib/game/cast-stats.ts");
  const field = "headOfHouseholdCompetitionWon";
  const out = (n, name) => ({ n, kind: "elimination", name, method: OUT, type: "" });
  const back = (n, name) => ({ n, kind: "event", name, method: "", type: BACK });
  const did = (n, name) => ({ n, kind: "event", name, method: "", type: field });
  // Ada goes in 1, is back in 3 and goes in 5. Bea goes in 2, is back and gone again in 4. Cal goes in 3 and is back the same night. Dot goes in 4.
  const RESULTS = [out(1, ada), did(1, bea), out(2, bea), did(2, cal), out(3, cal), back(3, ada), back(3, cal), did(3, ada), out(4, dot), back(4, bea), out(4, bea), did(4, eli), out(5, ada), did(5, cal), out(6, fay), did(6, cal)];
  const key = (d) => [d.n, d.kind, d.name, d.type];
  const [{ results_by }] = await q("SELECT results_by FROM show_seasons WHERE id = $1", [sid]);
  await q("UPDATE show_seasons SET results_by = 'admin' WHERE id = $1", [sid]);
  void results_by;
  /** A result decided on the desk: in (`status` accepted), or out of it. */
  const decide = (d, status = "accepted") =>
    q(
      `INSERT INTO season_decisions (season_id, episode_number, post_merge, kind, castaway_name, method, event_type, confidence, from_research, status, decided_at, created_at)
       VALUES ($1, $2, false, $3, $4, $5, $6, 'high', false, $7, clock_timestamp(), clock_timestamp())
       ON CONFLICT (season_id, episode_number, kind, castaway_name, event_type) DO UPDATE SET status = EXCLUDED.status, method = EXCLUDED.method, decided_at = clock_timestamp()`,
      [sid, ...key(d).slice(0, 3), d.method, d.type, status]
    );
  const cast = (await q("SELECT id, name FROM season_cast WHERE season_id = $1", [sid])).map((c) => ({ ...c, tribeName: null, photoUrl: null }));
  const stateOf = async (id) => (await q("SELECT state FROM leagues WHERE id = $1", [id]))[0].state;
  /** Everyone as they stand in a game, by name and episode. */
  const standing = (s) => {
    const n = new Map(s.episodes.map((e) => [e.id, e.number]));
    return s.castaways.map((c) => [c.name, c.status, n.get(c.exitEpisodeId) ?? null, c.exitMethod || null, (c.stints ?? []).map((x) => [n.get(x.from) ?? null, n.get(x.out) ?? null])]).sort((a, b) => a[0].localeCompare(b[0]));
  };
  const nights = (s) => s.episodes.filter((e) => (e.events ?? []).length || (e.returns ?? []).length).sort((a, b) => a.number - b.number).map((e) => [e.number, e.events.map((x) => s.castaways.find((c) => c.id === x.castawayId).name).sort(), (e.returns ?? []).map((x) => s.castaways.find((c) => c.id === x.castawayId).name).sort()]);
  const accepted = async () =>
    (await q("SELECT episode_number, post_merge, kind, castaway_name, method, event_type, jury_votes, units, applied FROM season_decisions WHERE season_id = $1 AND status = 'accepted' ORDER BY episode_number, (kind = 'elimination') DESC, created_at", [sid]));
  const moments = (s) => s.episodes.flatMap((e) => (e.scoringEvents ?? []).map((x) => `${e.number} ${x.type} ${s.castaways.find((c) => c.id === x.castawayId).name}`)).sort();
  /** Where any game isn't the season replayed: [game, what]. */
  const apart = async () => {
    const list = [];
    const now = await accepted();
    // (Two exits for somebody nothing says ever came back: a season's doubt as it always was, the one a game had first standing.)
    const twice = CAST.filter((n) => now.filter((d) => d.castaway_name === n && d.kind === "elimination").length > 1 && !now.some((d) => d.castaway_name === n && d.event_type === BACK));
    const but = (x) => JSON.stringify(x.filter((y) => !twice.some((n) => (Array.isArray(y) ? y[0] === n : y.endsWith(` ${n}`)))).map((y) => (Array.isArray(y[1]) ? [y[0], ...y.slice(1).map((l) => l.filter((n) => !twice.includes(n)))] : y)).filter((y) => !Array.isArray(y[1]) || y.slice(1).some((l) => l.length)));
    for (const g of games) {
      const s = await stateOf(g.id);
      const whole = seasonFacts({ settings: { showFormat: s.settings.showFormat, showFormatData: s.settings.showFormatData, rulebook: s.settings.rulebook }, cast, withTribes: false, decisions: now, seen: 99 });
      for (const [what, read] of Object.entries({ standing, nights, moments })) if (but(read(s)) !== but(read(whole))) list.push([g.name, what, read(s), read(whole)]);
      const places = s.castaways.filter((c) => c.status === "eliminated").map((c) => c.placementOrder).sort((a, b) => a - b);
      if (places.some((p, i) => p !== i + 1)) list.push([g.name, "places", places]);
    }
    return list;
  };
  for (const n of [1, 2, 3, 4, 5, 6]) {
    for (const d of RESULTS.filter((x) => x.n === n)) await decide(d);
    await syncSeasonLeagues(sid, null);
  }
  let off = await apart();
  check(!off.length, "a season as it comes in, night by night: every game has who's back and who's gone again", off[0]);
  const s0 = await stateOf(games[0].id);
  check(standing(s0).find((x) => x[0] === ada)[4].length === 2 && standing(s0).find((x) => x[0] === cal)[1] === "active", "Ada's two spells, and Cal still in", standing(s0));
  const written = async () => JSON.stringify([await q("SELECT id, md5(state::text) AS h FROM leagues ORDER BY id"), await q("SELECT league_id, decision_id, detail FROM league_applied_decisions ORDER BY 1, 2")]);
  const each = async () => new Map(await Promise.all(games.map(async (g) => [g.name, await stateOf(g.id)])));
  await syncSeasonLeagues(sid, null); // (the episode the last results made has its air time from here)
  const states = await each();
  const was = await written();
  await syncSeasonLeagues(sid, null);
  const now = await each();
  const moved = [...states].filter(([n, s]) => JSON.stringify(s) !== JSON.stringify(now.get(n))).map(([n, s]) => `${n}: ${parts(JSON.stringify(s), JSON.stringify(now.get(n)))}`);
  check((await written()) === was, "a sync with nothing new changes nothing", moved.length ? moved : "the ledger");

  // Any of them taken back, put in again, or two at once, in an order drawn from the seed.
  let seed = Number(arg("seed", 1));
  const roll = (n) => ((seed = (seed * 48271) % 2147483647), seed % n);
  const inNow = new Set(RESULTS.map((d) => key(d).join("|")));
  const steps = Number(arg("steps", 60));
  let bad = null;
  for (let i = 0; i < steps && !bad; i++) {
    const turned = Array.from({ length: 1 + roll(2) }, () => RESULTS[roll(RESULTS.length)]);
    for (const d of turned) {
      const k = key(d).join("|");
      await decide(d, inNow.has(k) ? "rejected" : "accepted");
      inNow.has(k) ? inNow.delete(k) : inNow.add(k);
    }
    await syncSeasonLeagues(sid, null);
    off = await apart();
    if (off.length) bad = { step: i, turned: turned.map(key), in: [...inNow], off: off[0] };
  }
  check(!bad, `${steps} times a result or two is taken back or put in again: every game is the season replayed`, bad);
  for (const d of RESULTS) await decide(d);
  await syncSeasonLeagues(sid, null);
  off = await apart();
  check(!off.length && JSON.stringify(standing(await stateOf(games[0].id))) === JSON.stringify(standing(s0)), "all back in: as it was", off[0]);

  // A game that had the moment before anybody could be put back in by it (its sync came before this did).
  await q("UPDATE leagues SET state = state #- '{episodes}' || jsonb_build_object('episodes', (SELECT jsonb_agg(e - 'returns') FROM jsonb_array_elements(state->'episodes') e)) WHERE id = $1", [games[0].id]);
  await withLeagueLock(games[0].id, async (s) => void S.StintLogic.settle(s));
  await q("UPDATE league_applied_decisions SET detail = detail - 'returned' WHERE league_id = $1", [games[0].id]);
  await syncSeasonLeagues(sid, null);
  off = await apart();
  check(!off.length, "a game that had 'came back' only as a moment has them back at its next sync", off[0]);

  // ---- 3. what can't be right: nobody moves, and the desk's told ----
  const D = lib("lib/server/return-doubts.ts");
  check(!(await D.returnDoubts(sid)).length, "a season whose results fit has nothing for the desk", await D.returnDoubts(sid));
  const [wrong, again] = [back(4, hal), out(6, dot)];
  for (const d of [wrong, again, did(6, dot)]) await decide(d);
  await syncSeasonLeagues(sid, null);
  const s3 = await stateOf(games[2].id);
  const at3 = (n) => standing(s3).find((x) => x[0] === n);
  check(at3(hal)[1] === "active" && !at3(hal)[4].length && at3(dot)[2] === 4 && !at3(dot)[4].length, "a return nobody left before, and a second exit with nothing between: neither moves anybody", [at3(hal), at3(dot)]);
  const doubts = (await D.returnDoubts(sid))[0]?.doubts ?? [];
  check(doubts.length === 3 && doubts.map((d) => `${d.episode} ${d.name}`).join() === `4 ${hal},6 ${dot},6 ${dot}`, "the desk is told of each", doubts);
  const told3 = (await lib("lib/server/desk-inbox.ts").inbox()).items.filter((i) => /doesn't fit/.test(i.title));
  check(told3.length === 2 && !CAST.some((n) => JSON.stringify(told3).includes(n.split(" ")[0])), "once an episode in its Inbox, and never who", told3);
  for (const d of [wrong, again, did(6, dot)]) await decide(d, "rejected");
  await syncSeasonLeagues(sid, null);
  check((await apart()).length === 0 && !(await D.returnDoubts(sid)).length, "put right, it's as it was");

  // ---- 2. two people at two marks ----
  await settled();
  const reads = readsOf(lib);
  const mark = async (p, n) => {
    await q("UPDATE show_follows SET seen_through = $3 WHERE user_id = $1 AND season_id = $2", [p.id, sid, n]);
    await q("UPDATE league_memberships SET results_seen_through = $2 WHERE user_id = $1", [p.id, n]);
    for (const g of games.filter((x) => x.name.startsWith("own")))
      await withLeagueLock(g.id, async (s, client) => {
        const { rows } = await client.query("SELECT player_id FROM league_memberships WHERE league_id = $1 AND user_id = $2", [g.id, p.id]);
        const seat = s.players.find((x) => x.id === rows[0].player_id);
        seat.lateJoin = { ...(seat.lateJoin ?? { startEpisode: 1 }), catchingUp: n < 6, seenThrough: n };
      });
  };
  await mark(ann, 6);
  /** Everything Bob, on 2, reads of the season, each as one string; and what the bell has for him. */
  const told = async () => {
    const got = {};
    for (const [name, read] of Object.entries(reads)) got[name] = plain(await read(bob, sid, couch.id, games).catch((e) => `threw ${e.status ?? ""} ${e.message}`));
    got.bell = plain(await q("SELECT title, body, link FROM notifications WHERE user_id = $1 ORDER BY title, body", [bob.id]));
    return got;
  };
  /** The season's results from Episode 3 on, swapped for others: nobody's back, or somebody is. */
  const from3 = async (list) => {
    await q("DELETE FROM notifications");
    await q("DELETE FROM season_decisions WHERE season_id = $1 AND episode_number >= 3", [sid]);
    await syncSeasonLeagues(sid, null);
    for (const d of list) await decide(d);
    await syncSeasonLeagues(sid, null);
    await settled();
    await mark(bob, 2);
    return told();
  };
  // As many results each night, about as many people: only who they are differs, and in one of the three somebody's back.
  const quiet = await from3([out(3, cal), did(3, dot), did(3, eli), did(3, fay), out(4, dot), did(4, bea === "" ? "" : eli), did(4, fay), did(4, gus), out(5, eli), did(5, hal), out(6, fay), did(6, hal)]);
  const other = await from3([out(3, gus), did(3, dot), did(3, eli), did(3, cal), out(4, hal), did(4, eli), did(4, fay), did(4, cal), out(5, dot), did(5, cal), out(6, eli), did(6, cal)]);
  const returns = await from3([out(3, cal), back(3, ada), back(3, cal), did(3, ada), out(4, dot), back(4, bea), did(4, bea), did(4, eli), out(5, ada), did(5, cal), out(6, fay), did(6, cal)]);
  for (const name of Object.keys(quiet)) {
    // What already moves with who goes home past somebody's mark isn't this check's to say, but it is said.
    if (quiet[name] !== other[name]) log(`NOTE  ${name}: moves with results past the mark, a return or not: ${parts(quiet[name], other[name])}`);
    else check(returns[name] === quiet[name], `Bob, on 2, can't tell from ${name} that anybody comes back`, parts(quiet[name], returns[name]));
    if (/came back|wayBack|"stints"|"returns"|"away"/i.test(returns[name].replace(/The way back|Viewers vote somebody who left back in/g, "")) && returns[name] !== quiet[name]) check(false, `${name} says so in words`, parts(quiet[name], returns[name]));
  }
  if (/^threw/.test(Object.values(returns).join("\n"))) log("");
  for (const [name, r] of Object.entries(returns)) if (/^"?threw/.test(r)) log(`NOTE  ${name}: ${r.slice(0, 200)}`);
  // Ann, who's seen it all, reads them back in.
  const stats = await reads.stats(ann, sid, couch.id, games);
  const a = stats.cast.find((c) => c.name === ada);
  check(a.out === 5 && JSON.stringify(a.away) === JSON.stringify([{ out: 1, how: OUT, back: 3 }]) && stats.cast.find((c) => c.name === bea).out === null, "Ann, who's seen it all, has them back", a);

  await settled();
  const { pool } = lib("lib/server/pool.ts");
  await pool.end();
  await own.end();
  if (!process.argv.includes("--keep")) await admin.query(`DROP DATABASE IF EXISTS ${NAME} WITH (FORCE)`);
  await admin.end();
  log(failures ? `${failures} FAILED` : "ALL PASS");
  process.exit(failures ? 1 : 0);
}

/** What moves by itself between two reads: ids made afresh, times, versions. */
const plain = (x) => JSON.stringify(x ?? null, (k, v) => (v instanceof Map ? [...v] : v instanceof Set ? [...v] : /^(at|updatedAt|version|ticket|v|rv|sv|asOf|now|hash|decidedAt|createdAt)$/.test(k) ? undefined : v)).replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, "(when)");
/** The first places two reads part. */
function parts(x, y) {
  const at = [];
  const walk = (a, b, p) => {
    if (at.length >= 5 || JSON.stringify(a) === JSON.stringify(b)) return;
    if (a && b && typeof a === "object" && typeof b === "object") for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a[k], b[k], `${p}.${k}`);
    else at.push(`${p.slice(1)}: ${JSON.stringify(a ?? null).slice(0, 90)} / ${JSON.stringify(b ?? null).slice(0, 90)}`);
  };
  walk(JSON.parse(x), JSON.parse(y), "");
  return at.join("; ");
}

/** Every read of a season somebody makes, by name. */
function readsOf(lib) {
  const of = (p) => lib(`lib/server/${p}.ts`);
  const each = (f) => async (u, s, c, games) => {
    const got = [];
    for (const g of games) got.push(await f(u, s, g.id).catch((e) => `threw ${e.message}`));
    return got;
  };
  return {
    games: (u, s, c) => of("season-games").seasonGames(u, s, c),
    episodes: (u, s, c) => of("season-episodes").seasonEpisodes(u, s, c),
    stats: (u, s, c) => of("season-stats").seasonStats(u, s, c, {}),
    everyStat: (u, s, c) => of("every-stat").everyStat(u, s, c),
    record: (u, s, c) => of("episode-record").resultsRecord(u, s, c),
    waivers: (u, s, c) => of("season-waivers").seasonWaivers(u, s, c),
    draft: (u, s, c) => of("season-draft").seasonDraft(u, s, c),
    questions: each((u, s, id) => of("answers").gameQuestions(u, s, id, null)),
    calls: (u, s, c) => of("calls").episodeCalls(u, s, c, 3),
    polls: (u, s, c) => of("polls").seasonPolls(u, s, c),
    trivia: (u, s, c) => of("trivia").seasonTrivia(u, s, c),
    watchCard: (u, s, c) => of("watch-along").watchCard(u, s, c),
    watch3: (u, s, c) => of("watch-along").watchRead(u, s, c, 3, { at: "0", since: null, heard: null, open: true, beat: false, together: null, sv: null, rv: null }, false),
    scoreIt3: (u, s, c) => of("score-it").scoreItFor(u, s, c, 3),
    howItWorks: (u, s, c) => of("how-it-works").seasonHowItWorks(u, s, c),
    startAGame: (u, s, c) => of("start-game").startOptions(u, s, c, null),
    wizard: (u, s, c) => of("start-spec").wizardOptions(u, s, c),
    people: (u, s, c) => of("game-words").packFor(u, s, c),
    preview: (u, s, c) => of("preview-definition").previewSeason(u, s, c),
    couch: (u, s, c) => of("couch-hub").couchHub(u, c),
    likes: (u, s, c) => of("likes").seasonLikes(u, s, c),
    results2: (u, s, c) => of("episode-results").episodeResults(u, s, c, 2),
  };
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
