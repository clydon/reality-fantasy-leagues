// Dev-only: Tonight's three Survivor stages (made for its design lab, the Impeccable-only Tonight pass, 2026-12-21; in git until 12-23),
// each game-types-world.js's zt_nd couch playing Survivor 51 as it happened (real-season.js: the real cast, tribes, merge, boots, exits,
// accepted events, titles, write-ups and Wednesday schedule), at the stage's real moment:
//   pre       results through Ep 3, Wednesday 14 October 2026 at 4:58 PM Eastern: Ep 4 on tonight at 8 (alex hasn't seen it)
//   after     results through Ep 8 (merged since Ep 7), Thursday 12 November at 7:30 PM: Ep 8 aired last night and alex has seen it
//   complete  results through Ep 13, Sunday 20 December at 7:30 PM: the finale aired Wednesday, alex has seen it, Sharonda won
//   below-deck  Below Deck 13 (nobody leaves), Tuesday 10 November at 7:30 PM: Ep 5 aired last night, the couch has seen it
// casey only watches in every stage (on the couch, in no game, at the others' mark): shoot as --who=casey for a watcher's Tonight.
// The moment goes in the clock file (.ui-atlas/ti/clock.json) that fake-clock.cjs moves the dev server's clock to; start the server
// with it preloaded (below), and a check or a shot sets the browser's from the same file (tonight-a2-film.js clockAt).
//
//   node scripts/dev-test/tonight-lab-world.js up --stage=pre|after|complete [--source=restore_finale] [--fill=.ui-atlas/ti/s51-fill.json]
//     [--merge=unrecorded]  the merge as Survivor 51's own records have it: confirmed on the desk, its moves never accepted, so the
//                           season's results and every game still have everyone on their old tribe (lib/game/one-group.ts reads it)
//   GYS_CLOCK_FILE=.ui-atlas/ti/clock.json NODE_OPTIONS="--require $PWD/scripts/dev-test/fake-clock.cjs" npx next dev -p 3032
//   node scripts/dev-test/tonight-lab-world.js up --stage=catch-up --source=<a local copy with Below Deck 13's write-ups> [--seen=5] [--play-seen=10]
//     hardening (part 5), on top of any stage, the season Tonight opens: --no-count (its length isn't listed), --episodes=30, --long (a
//     long show name, long names for who left), --drop (with --stage=premiere: every episode at once, a day
//     and a half off), --solo (casey is on no couch and plays nothing; a show without groups is --stage=traitors)
//   node scripts/dev-test/tonight-lab-world.js down     (the couch gone, the clock back to now)
//
// The season's research is read from --source, a local database holding Survivor 51's (the show's tables only: real-season.js), and
// what it lacks from --fill (ignored; real show data is never committed: titles, the finale's exits, the couch's lines). Local
// database and zt rows only; one world at a time on the zt_nd couch (each up takes the last down). Writes .ui-atlas/ti/world.json.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");

const STAGES = {
  pre: { opts: { state: "mid", through: 3 }, at: "2026-10-14T16:58:00-04:00" },
  after: { opts: { state: "mid", through: 8 }, at: "2026-11-12T19:30:00-05:00" },
  complete: { opts: { state: "end" }, at: "2026-12-20T19:30:00-05:00" },
  // Below Deck 13 (a show where nobody leaves), copied onto a zt show: Ep 5 aired Monday 9 November, the couch has seen it, Ep 6 next
  // Monday. The Survivor couch underneath is at its own Ep 7 (aired the Wednesday before), so the clock is true to both.
  // Tonight A 2.0 (docs/design-round/tonight-a2/): the night of the premiere, Wednesday 23 September 2026 at 4:58 PM: a copy of
  // Survivor 51 the couch follows from the start (nobody's seen anything; no games yet: they'd be drafted on this copy, not drawn).
  premiere: { opts: { state: "mid", through: 2 }, at: "2026-09-23T16:58:00-04:00", copy: { show: "survivor", season: 51, slug: "zt-nd-survivor-premiere", name: "ZT Survivor", seen: { alex: 0, riley: 0, jordan: 0, casey: 0, sam: 0 } } },
  // The Traitors 5 (several leave in one night: a murder and a banishment), Friday 13 November at 7:30 PM: Ep 10 aired last night
  // (Ben murdered, Joe banished), the couch has seen it (jordan one behind), Ep 11 next Thursday. The research's repeated exits are
  // dropped (copySeason's `once`). The Survivor couch underneath is at its own Ep 8, true to the same clock.
  traitors: { opts: { state: "mid", through: 8 }, at: "2026-11-13T19:30:00-05:00", copy: { show: "the-traitors", season: 5, slug: "zt-nd-traitors", name: "ZT The Traitors", once: true, seen: { alex: 10, riley: 10, jordan: 9, casey: 10 } } },
  "below-deck": { opts: { state: "mid", through: 7 }, at: "2026-11-10T19:30:00-05:00", copy: { show: "below-deck", season: 13, slug: "zt-nd-below-deck", name: "ZT Below Deck", seen: { alex: 5, riley: 5, jordan: 4, casey: 5 } } },
  // Catching up on it (the user, 2026-12-22, 7:52 PM): eleven out, alex (or --seen=N) well behind; its results stop at Ep 6, its write-ups go
  // on. The Survivor couch underneath has its finale out; --play-seen=N puts sam back there in every game, a player with a run to reveal.
  "catch-up": { opts: { state: "end" }, at: "2026-12-22T19:50:00-05:00", copy: { show: "below-deck", season: 13, slug: "zt-nd-below-deck", name: "ZT Below Deck", seen: { alex: 4, riley: 7, jordan: 4, casey: 10 } },
    // And a season that's over, nobody playing it: watched at your own pace.
    also: { show: "the-traitors", season: 5, slug: "zt-nd-traitors", name: "ZT The Traitors", once: true, seen: { alex: 4, jordan: 2 } } },
};
const CLOCK = path.join(".ui-atlas", "ti", "clock.json");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
// The world is written on the stage's clock too (the fixture's waiver weeks and locks are set from now), so the clock moves first.
fs.mkdirSync(path.dirname(CLOCK), { recursive: true });
if (args[0] === "up") {
  const s = STAGES[arg("stage", "pre")];
  if (s) fs.writeFileSync(CLOCK, JSON.stringify({ at: s.at, set: Date.now() }));
  process.env.GYS_CLOCK_FILE = CLOCK;
  require("./fake-clock.cjs");
}
const { Pool } = require("pg");
const world = require("./game-types-world");
const real = require("./real-season");

(async () => {
  const DB = process.env.AUTH_DATABASE_URL || "";
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("a local database only");
  const pool = new Pool({ connectionString: DB });
  try {
    if (args[0] === "down") {
      await world.down(pool);
      fs.rmSync(CLOCK, { force: true });
      return void console.log("[ti-world] down; the clock is now");
    }
    const stage = arg("stage", "pre");
    const s = STAGES[stage];
    if (!s) throw new Error(`--stage is one of ${Object.keys(STAGES).join(", ")}`);
    const season = await real.load({ source: arg("source", "restore_finale"), fill: arg("fill", path.join(".ui-atlas", "ti", "s51-fill.json")) });
    const w = await world.up(pool, { ...s.opts, art: true, real: season });
    // casey only watches (the user: Tonight must work for someone who plays nothing): on the couch, out of every game, where the others are.
    const users = (await pool.query(`SELECT id, username FROM "user" WHERE username LIKE 'zt\_nd\_%'`)).rows;
    const uid = Object.fromEntries(users.map((u) => [u.username.slice(6), u.id]));
    await pool.query("DELETE FROM league_memberships WHERE user_id = $1", [uid.casey]);
    await pool.query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'member') ON CONFLICT DO NOTHING", [w.couchId, uid.casey]);
    await pool.query("UPDATE show_follows SET seen_through = $3 WHERE user_id = $1 AND season_id = $2", [uid.casey, w.seasonId, w.through]);
    if (arg("merge") === "unrecorded") {
      await pool.query("DELETE FROM season_decisions WHERE season_id = $1 AND kind = 'group'", [w.seasonId]);
      const { rows } = await pool.query("SELECT id, state FROM leagues WHERE slug LIKE 'zt-nd-%' AND jsonb_array_length(COALESCE(state->'castaways', '[]'::jsonb)) > 0");
      for (const { id, state } of rows) {
        for (const c of state.castaways) if (c.startTribeId !== undefined) (c.tribeId = c.startTribeId), delete c.startTribeId;
        for (const e of state.episodes) (e.groups = []), (e.postMerge = false);
        await pool.query("UPDATE leagues SET state = $2 WHERE id = $1", [id, JSON.stringify(state)]);
      }
    }
    let seasonId = w.seasonId;
    if (s.copy) {
      // The other show, as it happened, followed by the couch at its own marks (nobody plays it: everyone here only watches it).
      const c = await real.copySeason(pool, { source: arg("source", "restore_finale"), ...s.copy, by: uid.alex });
      await require("./fixture-art").borrow(pool, s.copy.slug, s.copy.show);
      for (const [who, seen] of Object.entries(s.copy.seen))
        await pool.query("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, $3) ON CONFLICT (user_id, season_id) DO UPDATE SET seen_through = $3", [uid[who], c.seasonId, seen]);
      // The same season copied: its people go by what they do there ("Kilby"), from its first episode.
      await pool.query("UPDATE season_cast c SET goes_by = o.goes_by FROM season_cast o WHERE c.season_id = $1 AND o.season_id = $2 AND o.name = c.name", [c.seasonId, w.seasonId]);
      if (arg("seen")) await pool.query("UPDATE show_follows SET seen_through = $3 WHERE user_id = $1 AND season_id = $2", [uid.alex, c.seasonId, Number(arg("seen"))]);
      seasonId = c.seasonId;
    }
    let alsoSeasonId = null;
    if (s.also) {
      alsoSeasonId = (await real.copySeason(pool, { source: arg("source", "restore_finale"), ...s.also, by: uid.alex })).seasonId;
      await require("./fixture-art").borrow(pool, s.also.slug, s.also.show);
      for (const [who, seen] of Object.entries(s.also.seen))
        await pool.query("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, $3) ON CONFLICT (user_id, season_id) DO UPDATE SET seen_through = $3", [uid[who], alsoSeasonId, seen]);
    }
    if (arg("play-seen")) {
      const n = Number(arg("play-seen"));
      await pool.query("UPDATE league_memberships SET results_seen_through = $2 WHERE user_id = $1", [uid.sam, n]);
      await pool.query("UPDATE show_follows SET seen_through = $3, early_seen = NULL WHERE user_id = $1 AND season_id = $2", [uid.sam, w.seasonId, n]);
    }
    if (args.includes("--no-count")) await pool.query("UPDATE show_seasons SET episode_count = NULL WHERE id = $1", [seasonId]);
    if (arg("episodes")) await pool.query("UPDATE show_seasons SET episode_count = $2 WHERE id = $1", [seasonId, Number(arg("episodes"))]);
    if (args.includes("--drop")) await pool.query("UPDATE show_seasons SET release = 'binge', drop_at = $2 WHERE id = $1", [seasonId, new Date(Date.parse(s.at) + 34 * 3600_000).toISOString()]);
    if (args.includes("--solo")) await pool.query("DELETE FROM couch_members WHERE user_id = $1", [uid.casey]);
    if (args.includes("--long")) {
      await pool.query("UPDATE shows SET name = 'ZT The Real Housewives of Salt Lake City' WHERE id = (SELECT show_id FROM show_seasons WHERE id = $1)", [seasonId]);
      // What two of the cast go by, long: the strip's boxes, the roster's tiles and the reveal's plates hold them.
      await pool.query("UPDATE season_cast SET goes_by = CASE WHEN rn % 2 = 0 THEN 'Christopher' ELSE 'Bartholomew-James' END FROM (SELECT id AS cid, row_number() OVER (ORDER BY id) rn FROM season_cast WHERE season_id = $1) x WHERE season_cast.id = x.cid AND x.rn <= 6", [seasonId]);
    }
    const out = arg("out", path.join(".ui-atlas", "ti", "world.json"));
    fs.writeFileSync(out, JSON.stringify({ ...w, survivorSeasonId: w.seasonId, seasonId, ...(alsoSeasonId ? { alsoSeasonId } : {}), stage, at: s.at }, null, 2));
    console.log(`[ti-world] ${stage} up: Survivor 51 through Ep ${w.through}, the clock at ${s.at}; sign in as zt_nd_alex; ${out}`);
  } finally {
    await pool.end();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
