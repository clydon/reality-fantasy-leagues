/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: the Fan Who Forgets' week (docs/PLAN-games-due.md part 2; docs/ARCHETYPES.md), a made-up couch at one of the moments that say what's
// due. Jo (zt_nd_jordan) plays; she runs none of the games. It is game-types-world.js's zt_nd couch in the middle of a season (ZT Survivor 51,
// results through Ep 5), cut down to three games (Lineup League, Pool Party, Couch Cup) or kept at ten, with Ep 6 on Wednesday 23 December 2026
// at 8 PM Eastern:
//   one       Wednesday 7:10 PM: her pool's pick is all that's left
//   two       the same: her pool's pick, and her lineup is one short (Carter went home)
//   behind    the same, and she's an episode behind: Ep 5 not seen, no pick in for Ep 6
//   late      the same, and her pick for Ep 5, the one she hasn't watched, isn't in either
//   thursday  Wednesday 10:10 PM: she's seen Ep 6, its results aren't in, so nothing opens until they are
//   missed    Wednesday 8:20 PM, games that lock at airtime: no pick went in
//   set       Wednesday 7:10 PM: everything's in (the end of `one`)
//   swaps     Sunday 7:10 PM: everything's in for Ep 6, and she could swap somebody in Couch Cup if she liked
//   owed      Sunday 7:10 PM: the same window, with a place of hers empty (Ana went home)
//
//   node scripts/dev-test/forgetful-world.js up --moment=one [--games=3|10] [--extras]      writes .ui-atlas/josie/world.json and clock.json
//   node scripts/dev-test/forgetful-world.js moment --moment=two                 another moment, the couch made again
//   node scripts/dev-test/forgetful-world.js down
//   TRY_CLOCK=.ui-atlas/josie/clock.json bash scripts/server/try-release.sh up <package> 3046      the app on that clock
//
// Everybody's by first name with an animal for a face; the show is "Survivor" with its slug zt-. Local database and zt rows only: `down` takes
// it all. One world at a time on the zt_nd couch. Used by forgetful-walk.js.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const DIR = path.join(".ui-atlas", "josie");
const CLOCK = path.join(DIR, "clock.json");
const AIRS = "2026-12-23T20:00:00-05:00";
const WED = "2026-12-23T19:10:00-05:00", SUN = "2026-12-20T19:10:00-05:00";
const MOMENTS = {
  one: { at: WED, pick: false },
  two: { at: WED, pick: false, short: true },
  behind: { at: WED, pick: false, seen: 4 },
  late: { at: WED, seen: 4, late: true },
  thursday: { at: "2026-12-23T22:10:00-05:00", seen: 6 },
  missed: { at: "2026-12-23T20:20:00-05:00", pick: false, strict: true },
  set: { at: WED },
  swaps: { at: SUN, swaps: true },
  owed: { at: SUN, swaps: true, owed: true },
};
/** The ten: what a person who plays everything has going (three teams, three pools, four of questions). */
const TEN = ["W1", "W2", "W3", "W4", "W6", "W7", "W8", "W10", "W12", "W13"];

const Sim = require("./sim-clock");
Sim.install();
const { Pool } = require("pg");
const S = require("../../src/lib/game/state-logic.js");
const Air = require("../../src/lib/game/air-schedule.js");

async function edit(pool, id, fn) {
  const { rows } = await pool.query("SELECT state FROM leagues WHERE id = $1", [id]);
  const s = S.migrateLeagueState(rows[0].state);
  fn(s);
  await pool.query("UPDATE leagues SET state = $2, updated_at = now() WHERE id = $1", [id, JSON.stringify(s)]);
}
/** The season's air times on a state, as the app stamps them. */
const stamp = (s) => {
  for (const ep of s.episodes) ep.airsAt = Air.episodeAirTime({ premiereDate: "2026-11-18", airTime: "20:00", airTz: "America/New_York" }, ep.number, {}).toISOString();
};

/** What else the couch does with an episode: Casey has played this week's trivia and called Ep 6, so both are there for Jo ("If you like"). */
async function extras(pool, w, uid, at) {
  const who = uid.casey ?? Object.entries(uid).find(([k]) => k !== "jordan")[1];
  const monday = new Date(Date.parse(at));
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  await pool.query("UPDATE show_follows SET following = true, private = false WHERE user_id = $1 AND season_id = $2", [who, w.seasonId]);
  await pool.query(
    `INSERT INTO trivia_plays (user_id, show_id, week, season_id, score, questions, answers, played_at)
     SELECT $1, ss.show_id, $3::date, ss.id, 2, 3, '{}'::jsonb, $4::timestamptz - interval '1 hour' FROM show_seasons ss WHERE ss.id = $2 ON CONFLICT DO NOTHING`,
    [who, w.seasonId, monday.toISOString().slice(0, 10), at]
  );
  const { rows } = await pool.query("SELECT id FROM season_cast WHERE season_id = $1 ORDER BY sort_order LIMIT 1", [w.seasonId]);
  await pool.query("INSERT INTO episode_calls (user_id, season_id, episode, question, answer) VALUES ($1, $2, 6, 'out', $3) ON CONFLICT DO NOTHING", [who, w.seasonId, rows[0].id]);
}

async function up(pool, moment = "one", { games = 3, more = false } = {}) {
  const m = MOMENTS[moment];
  if (!m) throw new Error(`--moment is one of ${Object.keys(MOMENTS).join(", ")}`);
  if (Number.isNaN(Date.parse(AIRS))) throw new Error("no airing");
  fs.mkdirSync(DIR, { recursive: true });
  // The couch is made the morning after Ep 5's results, as its waiver week opens.
  Sim.set("2026-12-17T12:00:00-05:00");
  const world = require("./game-types-world");
  const w = await world.up(pool, { state: "mid", bestBall: false, pools: games > 3, predict: games > 3 });
  const keep = games > 3 ? TEN : ["W1", "W2", "W3"];
  const drop = Object.entries(w.leagues).filter(([k]) => !keep.includes(k)).map(([, id]) => id);
  const { rows: all } = await pool.query("SELECT id FROM leagues WHERE slug LIKE 'zt-nd-%'");
  const kept = keep.map((k) => w.leagues[k]).filter(Boolean);
  await pool.query("DELETE FROM leagues WHERE id = ANY($1::uuid[])", [all.map((r) => r.id).filter((id) => drop.includes(id) || !kept.includes(id))]);
  const { rows: people } = await pool.query(`SELECT id, username FROM "user" WHERE username LIKE 'zt\\_nd\\_%'`);
  const uid = Object.fromEntries(people.map((p) => [p.username.slice(6), p.id]));
  // The season on its Wednesdays, by the name anybody would call it; hers alone.
  await pool.query("UPDATE show_seasons SET premiere_date = '2026-11-18', name = 'Survivor 51' WHERE id = $1", [w.seasonId]);
  await pool.query("UPDATE shows SET name = 'Survivor' WHERE slug = 'zt-nd-survivor'");
  await pool.query("DELETE FROM show_follows WHERE season_id <> $1 AND user_id = ANY($2::text[])", [w.seasonId, Object.values(uid)]);
  await pool.query("DELETE FROM couches WHERE id <> $1 AND created_by = ANY($2::text[])", [w.couchId, Object.values(uid)]);
  await pool.query("UPDATE couches SET name = 'Sofa Club' WHERE id = $1", [w.couchId]);
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
  const { renameEverywhere } = jiti("../../src/lib/server/profile.ts");
  await pool.query(`UPDATE "user" SET name = 'Jo' WHERE id = $1`, [uid.jordan]);
  await renameEverywhere(uid.jordan, "Jo");

  for (const id of kept) {
    await edit(pool, id, (s) => {
      stamp(s);
      if (m.strict) s.settings.lockAtAir = true;
      const jo = s.players.find((p) => p.name === "Jo").id;
      const at = s.episodes.find((e) => e.number === 6);
      const last = s.episodes.find((e) => e.number === 5);
      const alive = (c) => c.status !== "eliminated";
      if (S.piecesOf(s).hasWeeklyPicks) {
        // Everybody else's pick is in; hers by the moment.
        const used = (pid) => new Set(s.episodes.flatMap((e) => (e.picks ?? []).filter((p) => p.playerId === pid).map((p) => p.castawayId)));
        at.picks = at.picks ?? [];
        if (m.late) last.picks = (last.picks ?? []).filter((x) => x.playerId !== jo);
        for (const [k, p] of s.players.entries()) {
          if (at.picks.some((x) => x.playerId === p.id)) {
            if (p.id === jo && m.pick === false) at.picks = at.picks.filter((x) => x.playerId !== jo);
            continue;
          }
          if (p.id === jo && m.pick === false) continue;
          const free = s.castaways.filter((c) => alive(c) && !used(p.id).has(c.id));
          const each = S.gameOf(s).get.each ?? 1;
          const mine = free.slice(k, k + each + 1);
          at.picks.push({ playerId: p.id, castawayId: mine[0].id, ...(each > 1 ? { more: mine.slice(1, each).map((c) => c.id) } : {}) });
        }
      }
      if (S.piecesOf(s).hasActiveRoster) {
        at.lineups = at.lineups ?? {};
        const n = S.ActiveRosterLogic.activeSlots(s);
        for (const p of s.players) {
          const team = s.castaways.filter((c) => c.ownerIds.includes(p.id) && alive(c)).map((c) => c.id);
          const was = (last.lineups?.[p.id] ?? []).filter((id) => team.includes(id));
          const full = [...was, ...team.filter((id) => !was.includes(id))].slice(0, n);
          at.lineups[p.id] = p.id === jo && m.short ? full.slice(0, Math.max(1, full.length - 1)) : full;
        }
      }
      if (S.WaiverLogic.supported(s)) {
        S.WaiverLogic.refresh(s);
        const c = S.WaiverLogic.current(s);
        // Everybody's replacements went in by themselves last week, hers too but where the moment says a place of hers is empty.
        if (S.gameOf(s).get.own !== "shared")
          for (const x of s.castaways.filter((x) => x.status === "eliminated" && x.ownerIds.length)) {
            const pid = x.ownerIds[0];
            if (pid === jo && m.owed) continue;
            const free = s.castaways.find((y) => alive(y) && !y.ownerIds.length);
            if (!free) continue;
            Object.assign(x, { ownerIds: [], formerOwnerId: pid, replenishClaimed: true });
            Object.assign(free, { ownerIds: [pid], acquiredVia: "replenish" });
          }
        if (c && m.swaps) Object.assign(c, { swaps: 1, window: true, addDrop: true });
      }
    });
  }
  // The weeks whose time has come run, as the hourly job runs them.
  for (const at of ["2026-12-22T20:05:00-05:00", m.at].filter((x) => Date.parse(x) <= Date.parse(m.at))) {
    Sim.set(at);
    await require("../../db/waivers.js").runWaivers(pool, { now: Date.parse(at), leagueIds: kept, log: () => {} });
  }
  Sim.set(m.at);
  if (m.seen != null) {
    await pool.query("UPDATE league_memberships SET results_seen_through = $2 WHERE user_id = $1", [uid.jordan, Math.min(m.seen, 5)]);
    await pool.query("UPDATE show_follows SET seen_through = $3 WHERE user_id = $1 AND season_id = $2", [uid.jordan, w.seasonId, m.seen]);
  }
  if (more) await extras(pool, w, uid, m.at);
  await pool.query("DELETE FROM notifications WHERE user_id = ANY($1::text[])", [Object.values(uid)]);
  await pool.query("DELETE FROM reminder_log WHERE user_id = ANY($1::text[])", [Object.values(uid)]);
  Sim.reset?.();
  fs.writeFileSync(CLOCK, JSON.stringify({ at: m.at, set: Sim.real?.() ?? Date.now() }));
  const out = { moment, games, at: m.at, seasonId: w.seasonId, couchId: w.couchId, leagues: Object.fromEntries(keep.map((k) => [k, w.leagues[k]])), jo: { user: "zt_nd_jordan", id: uid.jordan }, users: uid };
  fs.writeFileSync(path.join(DIR, "world.json"), JSON.stringify(out, null, 1));
  return out;
}

async function down(pool) {
  await require("./game-types-world").down(pool);
  fs.rmSync(CLOCK, { force: true });
}

module.exports = { up, down, MOMENTS, CLOCK, DIR };

if (require.main === module) {
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(process.env.AUTH_DATABASE_URL || "")) throw new Error("forgetful-world runs against a local database only");
  const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const cmd = process.argv[2];
  (cmd === "down" ? down(pool).then(() => console.log("[josie] down")) : up(pool, arg("moment", "one"), { games: Number(arg("games", "3")), more: process.argv.includes("--extras") }).then((w) => console.log(`[josie] ${w.moment} up: ${w.at}, ${Object.keys(w.leagues).length} games; sign in as ${w.jo.user}`)))
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
