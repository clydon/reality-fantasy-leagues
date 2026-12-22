// Dev-only: a sports game's draft run to its end through the real routes, so its lineup, its matchup sheet and its reveal can be looked
// at on a real roster (surnames, jersey numbers, positions, byes) rather than the bench's made-up people (lane 6 part 58). Starts the
// draft, then each seat on its turn takes the first free person at the open slot fewest are left for (then the bench), by the season's
// own order. --out=<name>: that person ruled out on their roster after it (season_cast.injury), so a full lineup needs a fix.
// For a world.json with `people` (redesign-map-world.js up --season) or a game with `users`; zt- accounts only.
//
//   BASE=http://localhost:3028 node scripts/dev-test/redesign-map-world.js up --season
//   BASE=http://localhost:3028 node scripts/dev-test/sports-draft-fill.js [--world=.ui-atlas/redesign-map/world.json] [--game=season]
//        [--want=alex:Travis Kelce,sam:Josh Allen] [--out=Derrick Henry]   (--want: these first, when they're free on their turn)
// The world's own `down` takes it all off.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const { Pool } = require("pg");
const { api } = require("./browser");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;

(async () => {
  const w = JSON.parse(fs.readFileSync(arg("world", ".ui-atlas/redesign-map/world.json"), "utf8"));
  const g = w.games[arg("game", "season")];
  const users = g.users ?? w.people;
  if (!Object.values(users).every((u) => /^zt_|_ztgb/.test(u))) throw new Error("zt- accounts only");
  const db = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const { rows: seats } = await db.query('SELECT m.player_id, u.username FROM league_memberships m JOIN "user" u ON u.id = m.user_id WHERE m.league_id = $1 AND m.player_id IS NOT NULL', [g.leagueId]);
  const stateNow = async () => (await db.query("SELECT state FROM leagues WHERE id = $1", [g.leagueId])).rows[0].state;
  const { rows: cast } = await db.query("SELECT id, name, role FROM season_cast WHERE season_id = $1 ORDER BY sort_order, name", [g.seasonId]);
  const as = {};
  for (const s of seats) as[s.player_id] = await api({ user: s.username, pass: w.password, headers: w.headers ?? {} });
  const key = Object.fromEntries(seats.map((s) => [s.player_id, Object.keys(users).find((k) => users[k] === s.username)]));
  const want = arg("want", "").split(",").filter(Boolean).map((x) => x.split(":"));
  const owner = seats.find((s) => key[s.player_id] === Object.keys(users)[0]);
  const started = await as[owner.player_id].call("POST", `/api/leagues/${g.leagueId}/draft/force-start`, {});
  console.log("start", started.status, started.status === 200 ? "" : JSON.stringify(started.body).slice(0, 200));
  let s = await stateNow();
  const size = s.settings.teamSize;
  const slots = (s.settings.lineupSlots ?? []).flatMap((x) => Array.from({ length: x.n }, () => x.values ?? null));
  const bench = Number(s.settings.benchSlots ?? 0);
  const total = Math.max(size, slots.length + bench) * s.players.length;
  const role = new Map(cast.map((c) => [c.name.toLowerCase(), c.role]));
  const order = s.draftOrder?.length ? s.draftOrder : s.players.map((p) => p.id);
  for (let n = s.draftPicksMade ?? 0; n < total; n++) {
    const round = Math.floor(n / order.length);
    const at = n % order.length;
    const turn = order[round % 2 ? order.length - 1 - at : at];
    const mine = s.castaways.filter((c) => (c.ownerIds ?? []).includes(turn));
    const open = [...slots];
    for (const c of mine) {
      const i = open.findIndex((v) => !v || v.includes(role.get(c.name.toLowerCase())));
      if (i >= 0) open.splice(i, 1);
    }
    const free = s.castaways.filter((c) => !(c.ownerIds ?? []).length);
    const asked = want.filter(([k]) => k === key[turn]).map(([, name]) => free.find((c) => c.name.toLowerCase() === name.toLowerCase())).find(Boolean);
    const fits = (v) => free.filter((c) => !v || v.includes(role.get(c.name.toLowerCase())));
    const at1 = open.map(fits).filter((x) => x.length).sort((a, b) => a.length - b.length)[0]?.[0] ?? null;
    const pick = asked ?? at1 ?? free[0];
    if (!pick) break;
    const r = await as[turn].call("POST", `/api/leagues/${g.leagueId}/draft/pick`, { castawayId: pick.id });
    if (r.status !== 200) {
      console.log(`pick ${n + 1} (${key[turn]}: ${pick.name}) ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`);
      break;
    }
    s = await stateNow();
  }
  for (const p of s.players) console.log(`${key[p.id] ?? p.name}: ${s.castaways.filter((c) => (c.ownerIds ?? []).includes(p.id)).map((c) => `${c.name} ${role.get(c.name.toLowerCase()) ?? "?"}`).join(", ")}`);
  if (arg("out", "")) {
    const { rowCount } = await db.query("UPDATE season_cast SET injury = $3 WHERE season_id = $1 AND name = $2", [g.seasonId, arg("out", ""), { code: "O", status: "Out", date: new Date().toISOString() }]);
    console.log(`${arg("out", "")}: ${rowCount ? "ruled out" : "not in the cast"}`);
  }
  await db.end();
})().catch((e) => (console.error(e), process.exit(1)));
