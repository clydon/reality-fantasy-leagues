// Dev-only world: a couch where a friend's week can't be found (the user, 2026-12-24, of the NFL's Games tab: "I'm pretty sure [a friend] played some pickem but
// I have no clue how to find it"), for the league's Games tab redesign (docs/design-round/league-games-spec.md) and any check of who sees whose picks.
// On league-looks-world.js's clock and ESPN's kept answers: real NFL weeks 12 to 16 of 2026, made-up people, every pick through the real routes on the
// afternoon it could still be made; then the clock goes on to the night after Week 15 and the finals are kept as the hourly job keeps them.
//
//   the couch: new-fixture.js's, cut to three
//     alex    "you": the Patriots; scores showing. Small games of their own in weeks 12 to 14 (six Who wins, the rest of Week 13's Pick'em, a Prop sheet),
//             and ten of riley's Week 15 games joined: 11 of 25 right
//     riley   the Jets; scores hidden (the default). All 16 of Week 15's games one at a time, each its own Who wins, then the week's Pick'em alone with
//             the same picks but one (Lions at Vikings: the Vikings first, the Lions in the Pick'em): 9 of 15 right there and a tie
//     casey   on the couch, plays nothing in sports
//
//   TRY_CLOCK=.ui-atlas/league/clock.json TRY_ESPN=.ui-atlas/league/espn bash scripts/server/try-release.sh up <release> 3154
//   BASE=http://127.0.0.1:3154 node scripts/dev-test/friend-week-world.js up [--night=2026-12-24T00:40:00-05:00] [--out=.ui-atlas/league/friend-week.json]
//   BASE=http://127.0.0.1:3154 node scripts/dev-test/league-looks-shots.js --who=alex --leagues=football/nfl --pages=games --out=<dir>
//   node scripts/dev-test/friend-week-world.js down
//
// A module too: `const { up, down, WEEK15 } = require("./friend-week-world")`. zt_nd people only, a database on this machine only.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
process.env.VAPID_PRIVATE_KEY = "";
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { api: signIn } = require("./browser");
const fixture = require("./new-fixture");
const { execFileSync } = require("child_process");
const { setClock, CLOCK } = require("./league-looks-world");

const DB = process.env.AUTH_DATABASE_URL || "";
const NFL = "football/nfl";
const NIGHT = "2026-12-24T00:40:00-05:00";
/** ESPN's ids. */
const T = { ATL: "1", BUF: "2", CHI: "3", CIN: "4", CLE: "5", DAL: "6", DEN: "7", DET: "8", GB: "9", TEN: "10", IND: "11", KC: "12", LV: "13", LAR: "14", MIA: "15", MIN: "16", NE: "17", NO: "18", NYG: "19", NYJ: "20", PHI: "21", ARI: "22", PIT: "23", LAC: "24", SF: "25", SEA: "26", TB: "27", WSH: "28", CAR: "29", JAX: "30", BAL: "33", HOU: "34" };
/** Week 15: [the game, away, home, riley's Pick'em, her Who wins, yours in it (null: not joined)]. */
const WEEK15 = [
  ["401873124", "SF", "LAC", "SF", "SF", "SF"],
  ["401873125", "SEA", "PHI", "SEA", "SEA", "PHI"],
  ["401873126", "CHI", "BUF", "CHI", "CHI", "BUF"],
  ["401873133", "MIA", "GB", "GB", "GB", "GB"],
  ["401873131", "IND", "TEN", "IND", "IND", null],
  ["401873130", "CLE", "NYG", "NYG", "NYG", "CLE"],
  ["401873128", "BAL", "PIT", "BAL", "BAL", "BAL"],
  ["401873134", "NO", "TB", "TB", "TB", null],
  ["401873127", "ATL", "WSH", "WSH", "WSH", null],
  ["401873129", "CIN", "CAR", "CAR", "CAR", null],
  ["401873132", "JAX", "HOU", "JAX", "JAX", "HOU"],
  ["401873135", "NYJ", "ARI", "ARI", "ARI", null],
  ["401873137", "DEN", "LV", "DEN", "DEN", "DEN"],
  ["401873136", "DAL", "LAR", "LAR", "LAR", null],
  ["401873138", "DET", "MIN", "DET", "MIN", "DET"],
  ["401873139", "NE", "KC", "KC", "KC", "KC"],
];
/** Your own, alone: [the afternoon, the game, home, your side]. */
const ALONE = [
  ["2026-11-29T12:00:00-05:00", "401873091", "SF", "SEA"],
  ["2026-11-29T12:00:00-05:00", "401873086", "CLE", "CLE"],
  ["2026-12-03T17:00:00-05:00", "401873096", "LAR", "LAR"],
  ["2026-12-10T17:00:00-05:00", "401873109", "NE", "NE"],
  ["2026-12-13T11:30:00-05:00", "401873113", "WSH", "HOU"],
  ["2026-12-13T11:30:00-05:00", "401873110", "CLE", "ATL"],
  ["2026-12-13T11:30:00-05:00", "401873122", "GB", "GB"],
];
/** The rest of Week 13, from Sunday's late games on: your side in each. */
const WEEK13 = { at: "2026-12-06T15:40:00-05:00", sides: { "401873103": "DEN", "401873104": "PHI", "401873106": "MIN", "401873105": "BUF", "401873107": "PIT", "401873108": "SEA" } };
const PROPS = { at: "2026-12-14T17:00:00-05:00", event: "401873123", home: "JAX", winner: "JAX", total: "under", odds: { details: "JAX -6", spread: -6, overUnder: 36.5 } };
const THURSDAY = "2026-12-17T17:00:00-05:00";

const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
const short = (r) => `${r.status} ${(typeof r.body === "string" ? r.body : JSON.stringify(r.body)).slice(0, 220)}`;
const local = () => {
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("friend-week-world runs against a database on this machine only");
};

async function up(pool, o = {}) {
  local();
  const clock = o.clock ?? CLOCK;
  const notes = [];
  const games = {};
  /** The afternoon it is: the clock moved, what was kept from another moment let go (an earlier run's finals of games not played yet among it), and
   *  everybody signed in again (a session is a week long). */
  const as = {};
  let today = ALONE[0][0];
  const at = async (when) => {
    today = when;
    setClock(when, clock);
    await pool.query("DELETE FROM sports_cache");
    await pool.query("UPDATE sports_events SET state = 'pre', final = false, final_at = NULL, lines = NULL, lines_at = NULL WHERE league = $1 AND starts_at > $2", [NFL, when]);
    await pause(1600);
    for (const who of ["alex", "riley"]) as[who] = await signIn({ user: fixture.username(who), pass: fixture.PASSWORD, keep: true });
  };
  setClock(ALONE[0][0], clock);
  await fixture.up(pool);
  const couch = (await pool.query("SELECT id FROM couches WHERE name = 'ZT Survivor 51' ORDER BY created_at DESC LIMIT 1")).rows[0].id;
  await pool.query("UPDATE couches SET name = 'The Tuesday Couch' WHERE id = $1", [couch]);
  await pool.query(`DELETE FROM couch_members WHERE couch_id = $1 AND user_id IN (SELECT id FROM "user" WHERE username IN ('zt_nd_jordan', 'zt_nd_sam'))`, [couch]);
  await pool.query(
    `INSERT INTO couch_members (couch_id, user_id, role, joined_at) SELECT c.id, u.id, 'member', c.created_at FROM couches c, "user" u
      WHERE c.id = $1 AND u.username = 'zt_nd_casey' AND NOT EXISTS (SELECT 1 FROM couch_members m WHERE m.couch_id = c.id AND m.user_id = u.id)`,
    [couch]
  );
  for (const who of ["alex", "riley", "casey"]) await pool.query(`UPDATE "user" SET name = $2 WHERE username = $1`, [fixture.username(who), who[0].toUpperCase() + who.slice(1)]);
  await at(ALONE[0][0]);
  for (const who of ["alex", "riley"]) {
    const r = await as[who].call("PUT", "/api/me/profile", { hubCouch: couch, ...(who === "alex" ? { hideSportsScores: false } : {}) });
    if (r.status !== 200) notes.push(`${who}'s profile: ${short(r)}`);
  }
  await as.alex.call("POST", "/api/sports/follow", { league: NFL, team: T.NE, follow: true });
  await as.riley.call("POST", "/api/sports/follow", { league: NFL, team: T.NYJ, follow: true });

  /** Made that afternoon: the database keeps the real time, and a week's sheet leaves out what had begun before it was made. */
  const madeThen = (leagueId) => pool.query("UPDATE leagues SET created_at = $2 WHERE id = $1", [leagueId, today]);
  /** The hourly job, that afternoon, on the league's season alone: the week's games linked to it. */
  const job = async (seasonId) => {
    const tool = (f) => ["--require", path.join(__dirname, f)];
    execFileSync(process.execPath, [...tool("fake-clock.cjs"), ...tool("espn-kept.cjs"), path.join(__dirname, "../../db/sports-refresh.js"), `--only=${seasonId}`], {
      env: { ...process.env, VAPID_PRIVATE_KEY: "", GYS_CLOCK_FILE: path.resolve(clock), GYS_ESPN_KEPT: path.resolve(o.kept ?? path.join(path.dirname(clock), "espn")) },
      stdio: ["ignore", "ignore", "inherit"],
      timeout: 240000,
    });
  };
  const call = async (key, who, event, side) => {
    const r = await as[who].call("POST", `/api/sports/call?couch=${couch}`, { league: NFL, event, team: T[side], side: T[side] });
    if (r.status !== 200 || !r.body?.game) return void notes.push(`${who}'s pick on ${key}: ${short(r)}`);
    if (!games[key]) await madeThen(r.body.game.leagueId);
    games[key] = { leagueId: r.body.game.leagueId, seasonId: r.body.game.seasonId, name: "Who wins", event };
  };
  const sheet = async (key, who, sides) => {
    const s = await as[who].call("POST", `/api/sports/start?couch=${couch}`, { league: NFL, slate: {}, game: "pickem", only: true, tell: false, another: true });
    if (s.status !== 200) return void notes.push(`${key} didn't start: ${short(s)}`);
    games[key] = { leagueId: s.body.leagueId, seasonId: s.body.seasonId, name: s.body.name ?? "Pick'em" };
    await madeThen(s.body.leagueId);
    const url = `/api/seasons/${s.body.seasonId}/answers?league=${s.body.leagueId}`;
    const q = ((await as[who].call("GET", url)).body.questions ?? []).find((x) => x.each === "game");
    if (!q) return void notes.push(`${key} asks nothing`);
    const picks = Object.fromEntries(q.games.filter((g) => !g.started && sides[g.id]).map((g) => [g.id, T[sides[g.id]]]));
    const a = await as[who].call("POST", url, { episode: q.episode, answers: { [q.id]: picks } });
    if (a.status !== 200) notes.push(`${key}'s picks: ${short(a)}`);
    else if (Object.keys(picks).length !== Object.keys(sides).length) notes.push(`${key}: ${Object.keys(picks).length} of ${Object.keys(sides).length} picked`);
  };

  // ---- weeks 12 to 14, yours alone ----
  let when = ALONE[0][0];
  const own = [...ALONE.map((x) => [x[0], () => call(`own${x[1]}`, "alex", x[1], x[3])]), [WEEK13.at, () => sheet("week13", "alex", WEEK13.sides)], [PROPS.at, () => props()]].sort((a, b) => Date.parse(a[0]) - Date.parse(b[0]));
  const props = async () => {
    const gallery = JSON.parse(fs.readFileSync(path.join(__dirname, "../../src/lib/game/start-gallery/sports.json"), "utf8"));
    const spec = gallery.bases.find((b) => b.id === "sp-props").by.football.spec;
    // On that team's season, the game alone: a Who wins there makes the season, the sheet goes beside it.
    const add = await as.alex.call("POST", "/api/sports/add", { league: NFL, team: T[PROPS.home], games: [PROPS.event] });
    if (add.status !== 200) return void notes.push(`the Prop sheet's game wasn't added: ${short(add)}`);
    const { rows } = await pool.query("SELECT episode FROM season_events WHERE season_id = $1 AND event_id = $2", [add.body.seasonId, PROPS.event]);
    const ep = rows[0]?.episode;
    const s = await as.alex.call("POST", `/api/seasons/${add.body.seasonId}/start?couch=${couch}`, { spec: { ...spec, span: { from: ep, to: ep } }, name: "Prop sheet", tell: false, another: true, made: { how: "gallery", base: "sp-props" } });
    if (s.status !== 200) return void notes.push(`the Prop sheet didn't start: ${short(s)}`);
    games.props = { leagueId: s.body.leagueId, seasonId: add.body.seasonId, name: "Prop sheet", event: PROPS.event };
    await madeThen(s.body.leagueId);
    // A game already played has no line on the scoreboard any more: the one it closed at.
    await pool.query("UPDATE sports_events SET odds = $3, odds_at = $4 WHERE league = $1 AND event_id = $2", [NFL, PROPS.event, JSON.stringify(PROPS.odds), PROPS.at]);
    const url = `/api/seasons/${add.body.seasonId}/answers?league=${s.body.leagueId}`;
    let qs = [];
    for (let i = 0; i < 12; i++) {
      qs = (await as.alex.call("GET", url)).body.questions ?? [];
      if (qs.some((q) => q.answer === "person" && q.faces?.length)) break;
      await pause(2000);
    }
    const answers = {};
    for (const q of qs) {
      if (q.answer === "side") answers[q.id] = T[PROPS.winner];
      else if (q.answer === "overUnder") answers[q.id] = PROPS.total;
      else if (q.answer === "person") answers[q.id] = q.faces?.[0]?.id;
    }
    const a = await as.alex.call("POST", url, { answers });
    if (a.status !== 200) notes.push(`the Prop sheet's picks: ${qs.map((q) => `${q.id}:${q.answer}`).join(",")} ${short(a)}`);
  };
  for (const [t, go] of own) {
    if (t !== when) await at((when = t));
    await go();
  }

  // ---- the Thursday of Week 15: riley one at a time, you in ten of them, then her week's Pick'em alone ----
  await at(THURSDAY);
  if (games.week13) await job(games.week13.seasonId);
  for (const [event, , , , hers, yours] of WEEK15) {
    await call(`w15-${event}`, "riley", event, hers);
    if (yours) await call(`w15-${event}`, "alex", event, yours);
  }
  await sheet("week15", "riley", Object.fromEntries(WEEK15.map(([event, , , hers]) => [event, hers])));

  // ---- the finals, kept as the hourly job keeps them (three days back at a time) ----
  const night = o.night ?? NIGHT;
  if (!o.noFinals) await finals(pool, notes);
  await at(night);
  return { couch, games, notes, password: fixture.PASSWORD, people: { alex: "zt_nd_alex", riley: "zt_nd_riley", casey: "zt_nd_casey" }, night, clock: path.resolve(clock) };
}

/** These weeks' finals kept (matchup.ts storeEvents on the days' real scoreboards, then finals.ts saveFinals), the games somebody picked alone. */
async function finals(pool, notes) {
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db"), "next/server": path.join(__dirname, "..", "..", "db", "after-now.js") } });
  const { storeEvents } = jiti("../../src/lib/server/sports/matchup.ts");
  const { saveFinals } = jiti("../../src/lib/server/sports/finals.ts");
  const { sportsProviders } = jiti("../../src/lib/server/sports/index.ts");
  const providers = sportsProviders();
  const ids = [...new Set([...WEEK15.map((x) => x[0]), ...ALONE.map((x) => x[1]), ...Object.keys(WEEK13.sides), PROPS.event])];
  const { rows } = await pool.query("SELECT DISTINCT event_id, (starts_at AT TIME ZONE 'America/New_York')::date::text AS day FROM season_events WHERE league = $1 AND event_id = ANY($2::text[])", [NFL, ids]);
  await pool.query("DELETE FROM sports_cache");
  for (const day of [...new Set(rows.map((r) => r.day))].sort()) {
    const that = new Set(rows.filter((r) => r.day === day).map((r) => r.event_id));
    await storeEvents(providers[0].id, NFL, (await providers[0].eventsOn(NFL, day)).filter((e) => that.has(e.id)));
  }
  // A question settles on a final once its box score is kept.
  for (let i = 0; i < 6; i++) {
    const kept = await saveFinals({ providers, now: new Date(), only: ids.map((event) => ({ provider: providers[0].id, league: NFL, event })) }).catch((e) => ({ saved: 0, errors: [e.message] }));
    if (kept.errors?.length) notes.push(`finals: ${kept.errors.slice(0, 3).join(" | ")}`);
    if (!kept.saved) break;
  }
}

async function down(pool) {
  local();
  await fixture.down(pool);
  await pool.query("DELETE FROM sports_cache");
}

module.exports = { up, down, WEEK15, ALONE, WEEK13, T, NIGHT };

if (require.main === module) {
  const [mode, ...rest] = process.argv.slice(2);
  const arg = (k, d) => (rest.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;
  const pool = new Pool({ connectionString: DB });
  (async () => {
    if (mode === "down") return down(pool);
    if (mode !== "up") throw new Error("up or down");
    const w = await up(pool, { night: arg("night"), clock: arg("clock"), noFinals: rest.includes("--no-finals") });
    const out = arg("out", ".ui-atlas/league/friend-week.json");
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, JSON.stringify(w, null, 2));
    console.log(`up: ${Object.keys(w.games).length} games\n${w.notes.join("\n") || "no notes"}\n${out}`);
  })()
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => pool.end().then(() => process.exit()));
}
