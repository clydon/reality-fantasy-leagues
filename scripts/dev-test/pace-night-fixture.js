// Dev-only test bank: Tonight on an airing show where your games run at your own pace and you're behind (the Tonight critique of
// 2026-12-18: on production's Traitors, a viewer up to Ep 3 with 10 games at their own pace saw "Catch up" for 13 to 20 s, then
// "Reveal Ep 4 · 10 games" took its place). On new-fixture.js's couch and season (ZT Survivor 51, airing; results through
// --through, 9 by default, of 13), casey joins the couch, is put up to --seen (3) on the show, and starts --games (6) Survival
// Pools at their own pace from the episode after it, each with one computer player (a couch's games on a season are linked). With
// --moves=in (the default) casey's pick for that episode is in in every game (every move in: the critique's Reveal with no ask);
// --moves=gap leaves the last game's pick out (the reveal asks about the move). casey plays nothing else on that couch, as the
// critique's viewer.
//
//   node scripts/lane.js dev tonight   (or npx next dev -p 3026; BASE from .env.local)
//   node scripts/dev-test/pace-night-fixture.js up [--games=6] [--seen=3] [--through=9] [--moves=in|gap]
//   node scripts/dev-test/pace-night-fixture.js down
// Sign in as zt_nd_casey / zt-pass-12345 (printed). Also a module: `up(pool, opts)` resolves new-fixture's ids plus { viewer:
// "casey", ids: [the games], episode: the one to reveal }; `down(pool)` is new-fixture's (the games are on its couch and season, so
// they go with it). Refuses a non-local database. It IS new-fixture's zt_nd_ couch: never run it beside another check on it.
require("dotenv").config({ path: ".env.local", quiet: true });
const { Pool } = require("pg");
const { api } = require("./browser");
const fixture = require("./new-fixture");
const fakeBot = require("./fake-bot");

const DB = process.env.AUTH_DATABASE_URL || "";
const local = () => {
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("pace-night-fixture runs against a local database only");
};

async function up(pool, { games = 6, seen = 3, through = 9, moves = "in" } = {}) {
  local();
  const fx = await fixture.up(pool, { through });
  const casey = fx.users.casey;
  await pool.query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'member') ON CONFLICT DO NOTHING", [fx.couchId, casey]);
  await pool.query(
    `INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, $3)
     ON CONFLICT (user_id, season_id) DO UPDATE SET seen_through = EXCLUDED.seen_through`,
    [casey, fx.seasonId, seen]
  );
  // Starting a game asks the bot for nothing a survival pool needs, but a stand-in answers anyway (never the real one).
  const fb = await fakeBot.start({ answer: () => ({}) });
  const ids = [];
  const episode = seen + 1;
  try {
    const c = await api({ user: fixture.username("casey"), pass: fixture.PASSWORD, headers: { "x-gys-bot": fb.url } });
    for (let i = 0; i < games; i++) {
      const r = await c.call("POST", `/api/seasons/${fx.seasonId}/start?couch=${fx.couchId}`, { game: "survivalPool", name: `Pool ${i + 1}`, tell: false, bots: 1, level: "normal", from: episode, pace: "own" });
      if (r.status !== 200 || !r.body.leagueId) throw new Error(`starting game ${i + 1}: ${r.status} ${JSON.stringify(r.body).slice(0, 300)}`);
      ids.push(r.body.leagueId);
    }
    const view = (await c.call("GET", `/api/seasons/${fx.seasonId}/games?couch=${fx.couchId}`)).body;
    for (const [i, g] of (view.games || []).filter((x) => ids.includes(x.leagueId)).entries()) {
      if (moves === "gap" && i === games - 1) continue;
      const castId = g.pick && g.pick.available ? g.pick.available[i % g.pick.available.length] : null;
      const ep = (await pool.query("SELECT state FROM leagues WHERE id = $1", [g.leagueId])).rows[0].state.episodes.find((e) => e.number === episode);
      if (!castId || !ep) throw new Error(`no pick to make in ${g.name}: ${JSON.stringify(g.pick).slice(0, 200)}`);
      const r = await c.call("PUT", `/api/leagues/${g.leagueId}/episodes/${ep.id}/picks`, { playerId: g.playerId, castawayId: castId });
      if (r.status !== 200) throw new Error(`casey's pick in ${g.name}: ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`);
    }
  } finally {
    await fb.close();
  }
  return { ...fx, viewer: "casey", ids, episode };
}

const down = (pool) => fixture.down(pool);

module.exports = { up, down };

if (require.main === module) {
  const argv = process.argv.slice(2);
  const flag = (k) => (argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=")[1];
  const pool = new Pool({ connectionString: DB });
  (async () => {
    if (argv[0] === "down") {
      local();
      await down(pool);
      console.log("down");
    } else if (argv[0] === "up") {
      const r = await up(pool, { games: Number(flag("games") || 6), seen: Number(flag("seen") || 3), through: Number(flag("through") || 9), moves: flag("moves") || "in" });
      console.log(`up: ${r.ids.length} games at casey's own pace, Ep ${r.episode} next · /show/${r.seasonId}/tonight · sign in as ${fixture.username("casey")} / ${fixture.PASSWORD}`);
    } else console.log("usage: pace-night-fixture.js up|down [--games=6] [--seen=3] [--through=9] [--moves=in|gap]");
  })()
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
