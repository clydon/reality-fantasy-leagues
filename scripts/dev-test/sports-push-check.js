// Dev-only, dry: what the push at a sports game of picks' final says to each player (lane 6, BACKLOG 590 (a);
// src/lib/server/sports/game-pushes.ts pushSportsFinals), on redesign-map-world.js's football week. Nothing is sent or kept: the
// sender is handed a stand-in that prints each reader's words (the push, and the bell's line behind it when held).
//
//   node scripts/dev-test/sports-push-check.js [--world=.ui-atlas/redesign-map/world.json] [--games=callBK,callLast,week]
//        [--now=<ISO>] [--send] [--picks]
//
// --picks: the pushes before the locks instead (pick-pushes.ts pushSportsPicks: a week's picks open, a pick left, a Call it due),
// with --games=callCG,week by default. Every seat of the world's has picked (riley, jordan and sam every game; alex isn't on Cowboys at
// Giants): --join=alex joins him to it through the real route (POST /api/leagues/join, BASE=http://localhost:3028 by default), his
// pick left to make, a world variant `down` takes away with the rest. Move --now to within two hours of its kickoff.
//
// Needs redesign-map-world.js up (its games; its stand-in ESPN, world.json's x-gys-sports, for the teams' short names) and the lane's
// database (.env.local). --now: the job's clock (default now; a final more than 12 hours before it is
// never told). Reads only, unless --send: then the real sender keeps each notice in the zt players' bells (pushed to no device while
// the lane's VAPID keys are blank), so the bell's line can be shot (sports-types-shots.js --views=bell); redesign-map-world.js down
// takes them away with the players. zt rows only.
//
// --lineups (lane 6 part 56): a season lineup's reminder before its next lock (lineup-pushes.ts pushSportsLineups: an empty starter's
// slot, a starter on a bye, with no game or ruled out, no lineup at all), told to who it needs and nobody else. On sports-cats-world.js's
// S3, `--world=.ui-atlas/sports-cats/world.json --games=season --lineups --now=<an hour before a week's game>`; leave a slot empty with
// --empty=ann:2 (her lineup set again through the real route, PUT /api/leagues/<id>/lineup, without her last two starters). Its made-up
// athletes aren't linked to the season's rows, so no injury or bye reaches them (the unit cases carry those: tests/sports-lineup-remind).
// --send keeps each in the bell (sports-types-shots.js --views=bell); the world's `down` takes them away.
//
// --calls (lane 6 part 40): a call on one game that came true before its final (game-pushes.ts pushCallsSettled: an Over past its line,
// a part's winner at its end), on the couch's questions (the world's `questions`: no keys of their own, so every game on the world's
// couch is asked unless --games names some), e.g. `redesign-map-world.js up --quarter=3` (Jets 10-7 at the half: riley's 1st half).
// The world's seats all hold sports scores, so it tells nobody (the rule) until one sees them: riley's Sports scores Straight away
// (user_settings.hide_sports_scores false; the world's `down` takes him away) tells him "Your call came true: Jets won the 1st half".
//
// A season-long game's week (lane 6 part 15, S3 and S4: the latest week whose games all went final in the window, game-pushes.ts
// tellWeek): S4 on sports-cats-world.js's world, `--world=.ui-atlas/sports-cats/world.json --games=h2h,roto` (its finals are kept when
// it's brought up, so the job's clock is now); S3 on the redesign world's season league, `--season` there and `--games=season`.
// S3 witnessed on a taped season (lane 6 part 16: the redesign world's season league never drafts, so no week scores there):
// --run=<an E3 run> (.ui-atlas/e2e/play/<run>/run.json; its sports league as `season`, its seats' usernames as people), read through the
// tape (SPORTS_TAPE_URL, http://127.0.0.1:3139 unless set: sports-tape.js status shows its moment), e.g.
//   node scripts/dev-test/sports-push-check.js --run=nfl-couch-own --games=season [--send]
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const Ways = require("./game-ways");
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@db": path.join(__dirname, "..", "..", "db"), "@": path.join(__dirname, "..", "..", "src") } });

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;
const RUN = arg("run", "");
if (RUN) process.env.SPORTS_TAPE_URL ||= "http://127.0.0.1:3139";
const WORLD = RUN ? runWorld(RUN) : JSON.parse(fs.readFileSync(arg("world", ".ui-atlas/redesign-map/world.json"), "utf8"));
/** An E3 run as a world: its sports league as the game `season`, its seats by label (no stand-in header: the tape answers). */
function runWorld(run) {
  const r = JSON.parse(fs.readFileSync(path.join(".ui-atlas/e2e/play", run, "run.json"), "utf8"));
  const leagueId = JSON.stringify(r).match(/"leagueId":\s*"([^"]+)"/)?.[1];
  return { games: { season: { leagueId } }, people: Object.fromEntries((r.seats ?? []).map((s) => [s.label, s.username])), password: "zt-pass-12345", headers: {} };
}
const PICKS = process.argv.includes("--picks");
const CALLS = process.argv.includes("--calls");
const LINEUPS = process.argv.includes("--lineups");
// Every question on a game of the redesign world too, by world.json's `asks` ("ask.BK.total"); --games=asks.BK: all of that game's.
Object.assign(WORLD.games, Object.fromEntries(Object.entries(WORLD.asks ?? {}).filter(([k]) => !WORLD.games[k])));
const KEYS = arg("games", PICKS ? "callCG,week" : LINEUPS ? "season" : CALLS ? "" : "callBK,callLast,callEJ,week").split(",").filter(Boolean).flatMap((k) => (/^asks\.\w+$/.test(k) ? Object.keys(WORLD.games).filter((x) => x.startsWith(k.replace("asks", "ask") + ".")) : [k]));

(async () => {
  const { pushSportsFinals } = jiti("../../src/lib/server/sports/game-pushes.ts");
  const { pool } = jiti("../../src/lib/server/db.ts");
  const { sportsProviders } = jiti("../../src/lib/server/sports/index.ts");
  // The world's stand-in ESPN (its teams' short names, and a game on's live lines: live-lines.ts), never the real one.
  const providers = sportsProviders({ base: WORLD.headers?.["x-gys-sports"] });
  if (WORLD.headers?.["x-gys-sports"]) jiti("../../src/lib/server/sports/live-lines.ts").setLiveBase(WORLD.headers["x-gys-sports"]);
  // A key the world wasn't brought up with is said, never a silent "0 games" (lane 6 part 29: fewBK on a world up without --few).
  const missing = KEYS.filter((k) => !WORLD.games[k]?.leagueId);
  if (missing.length) console.warn(`not in this world: ${missing.join(", ")} (its games: ${Object.keys(WORLD.games).join(", ")}; bring it up with the flag that makes them)`);
  // --calls without keys: every game on the world's couch (the questions' games have no key in the world's file).
  const only = CALLS && !KEYS.length ? (await pool.query("SELECT id FROM leagues WHERE couch_id = $1 AND deleted_at IS NULL", [WORLD.couch])).rows.map((r) => r.id) : KEYS.map((k) => WORLD.games[k]?.leagueId).filter(Boolean);
  if (!only.length) process.exit(1);
  const names = new Map((await pool.query(`SELECT id, username FROM "user" WHERE username LIKE 'zt\\_%' OR username LIKE '%\\_ztgb%'`)).rows.map((r) => [r.id, r.username]));
  const send = async (_pool, userIds, type, message) => {
    for (const id of userIds) {
      const w = await message({ userId: id, ui: "new", tz: null, chat: "all" });
      if (!w) continue;
      const pushed = w.push ?? (w.pushSafe && w.safe ? w.safe : w);
      // One of several on a matchup its first told for all (bell-fold.ts foldPushes).
      if (w.bellOnly && !w.safe?.until) {
        console.log(`${names.get(id) ?? id} [${type}] no push of its own; bell: ${w.title} · ${w.body}   (${w.key})`);
        continue;
      }
      // A pay held for an own clock (lane 6 part 34): no push; the bell shows it once their clock reaches the period's end.
      if (w.bellOnly) {
        console.log(`${names.get(id) ?? id} [${type}] no push; bell once their clock reaches ${new Date(w.safe?.until?.at ?? 0).toISOString()}: ${w.title} · ${w.body}   (${w.key})`);
        continue;
      }
      console.log(`${names.get(id) ?? id} [${type}] push: ${pushed.title} · ${pushed.body}${w.pushSafe ? `\n    bell once shown: ${w.title} · ${w.body}` : ""}   (${w.key})`);
    }
    return { sent: 0, removed: 0, kept: userIds.length };
  };
  const now = arg("now", "") ? new Date(arg("now", "")) : new Date();
  for (const who of arg("join", "").split(",").filter(Boolean)) {
    const { api } = require("./browser");
    const me = await api({ user: WORLD.people[who], pass: WORLD.password, headers: WORLD.headers ?? {} });
    for (const k of KEYS) {
      const { rows } = await pool.query("SELECT join_code FROM leagues WHERE id = $1", [WORLD.games[k]?.leagueId]);
      if (!rows[0]?.join_code) continue;
      const j = await Ways.join(me, { code: rows[0].join_code });
      console.log(`${who} joins ${k}: ${j.status}${j.status === 200 ? "" : ` ${JSON.stringify(j.body).slice(0, 120)}`}`);
    }
  }
  // --empty=<who>:<n>: their open week's lineup set again without its last n starters (the real route), so n slots are empty.
  for (const spec of arg("empty", "").split(",").filter(Boolean)) {
    const [who, n] = spec.split(":");
    // The sports-cats world names its people per game (games.<key>.users); the redesign world, once (people).
    const user = WORLD.games[KEYS[0]]?.users?.[who] ?? WORLD.people?.[who];
    const { api } = require("./browser");
    const { stampAirTimes } = jiti("../../src/lib/server/air-times.ts");
    const { openWeek } = jiti("../../src/lib/sports/lineup-due.js");
    const S = jiti("../../src/lib/game/state-logic.js");
    const league = only[0];
    const { rows } = await pool.query(
      `SELECT l.state, m.player_id FROM leagues l JOIN league_memberships m ON m.league_id = l.id JOIN "user" u ON u.id = m.user_id WHERE l.id = $1 AND u.username = $2`,
      [league, user]
    );
    if (!rows[0]) throw new Error(`${who} isn't on ${league}`);
    const state = rows[0].state;
    await stampAirTimes(pool, state, league);
    const ep = openWeek(state, now.getTime());
    if (!ep) throw new Error(`no week open at ${now.toISOString()}`);
    // Out of a full lineup, whatever it holds now (its starters, then their bench), so a second run leaves as many empty as it asks.
    const now0 = S.ActiveRosterLogic.lineupFor(state, ep.id, rows[0].player_id);
    const bench = state.castaways.filter((c) => (c.ownerIds ?? []).includes(rows[0].player_id) && !now0.includes(c.id)).map((c) => c.id);
    const lineup = [...now0, ...bench].slice(0, S.ActiveRosterLogic.activeSlots(state));
    const me = await api({ user, pass: WORLD.password, headers: WORLD.headers ?? {} });
    const r = await me.call("PUT", `/api/leagues/${league}/episodes/${ep.id}/lineups/${rows[0].player_id}`, { castawayIds: lineup.slice(0, Math.max(0, lineup.length - Number(n || 1))) });
    console.log(`${who}'s Week ${ep.number} lineup without ${n || 1}: ${r.status}${r.status === 200 ? "" : ` ${JSON.stringify(r.body).slice(0, 160)}`}`);
  }
  // --pays: Squares' pays while a game is on (game-pushes.ts pushSquaresPays), with --games=squaresEJ (the live one).
  const out = LINEUPS
    ? await jiti("../../src/lib/server/sports/lineup-pushes.ts").pushSportsLineups({ now, only, ...(process.argv.includes("--send") ? {} : { send }) })
    : CALLS
    ? await jiti("../../src/lib/server/sports/game-pushes.ts").pushCallsSettled({ now, only, providers, ...(process.argv.includes("--send") ? {} : { send }) })
    : process.argv.includes("--pays")
    ? await jiti("../../src/lib/server/sports/game-pushes.ts").pushSquaresPays({ now, only, providers, ...(process.argv.includes("--send") ? {} : { send }) })
    : PICKS
    ? await jiti("../../src/lib/server/sports/pick-pushes.ts").pushSportsPicks({ now, only, providers, ...(process.argv.includes("--send") ? {} : { send }) })
    : await pushSportsFinals({ now, only, providers, ...(process.argv.includes("--send") ? {} : { send }) });
  console.log(`games told: ${out.games}, notices: ${out.told}`);
  await pool.end();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
