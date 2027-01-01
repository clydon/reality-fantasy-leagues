/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// Dev-only: one head to head league on a finished season of Survivor, with made-up people and drawn faces (docs/design-round/h2h-spec.md):
//
//   node scripts/dev-test/h2h-world.js up --db=restore_<name> [--through=5] [--seed=6] [--kind=six|five|bye|two|twelve] [--edges] [--captain=2]
//        in the database, played to its end and everybody put back to having seen Episode `through`: what the app's own screens show (h2h-page.js takes their
//        pictures). --edges: long names, whoever Jo plays next down to one castaway, and a bot who started nobody in the last one. --captain: a league that has one. Prints where it is; its ids and Jo's cookie are in .ui-atlas/h2h-lab/world.json. The rows are zt_h2hw…; `down` (same --db) takes them away.
//   node scripts/dev-test/h2h-world.js down --db=restore_<name>
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { Client } = require("pg");
const { marksOf } = require("./h2h-marks");
const StateLogic = require("../../src/lib/game/state-logic.js");
const root = path.join(__dirname, "..", "..");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!["localhost", "127.0.0.1"].includes(url.hostname) || !/^restore_\w+$/.test(arg("db"))) throw new Error("--db=restore_<name>, on this machine");
url.pathname = `/${arg("db")}`;
const KEPT = path.join(root, ".ui-atlas", "h2h-lab");
const AT = path.join(KEPT, "world.json");
/** The bots of a game made by Start a game, as people: [name, colour]. Max stays a bot. */
const FACES = { Jo: "woman.bob.happy.smile", Rose: "freckles.curls.open.grin", Dev: "man.quiff.glasses.smirk", Kim: "older.bun.calm.smile", Mo: "round.cap.open.mustache",
  Una: "woman.curls.glasses.smile", Ned: "man.cap.calm.grin", Tess: "freckles.bob.happy.smirk", Gil: "older.quiff.open.mustache", Nell: "woman.bun.open.grin", Cal: "round.quiff.happy.smile" };
const PEOPLE = { Zoe: ["Rose", "#e86f9a"], Ivy: ["Dev", "#f2804b"], Ada: ["Kim", "#a76bb0"], Rex: ["Mo", "#8db85e"],
  Una: ["Una", "#d9a441"], Ned: ["Ned", "#4fb3a5"], Tess: ["Tess", "#c75f5f"], Gil: ["Gil", "#7d86d6"], Nell: ["Nell", "#b78a63"], Cal: ["Cal", "#5f9e6e"] };
const SEASON = "survivor:51";
/** `up`'s league: how many play it (five play the middle score, or sit out: bye). */
const KINDS = {
  six: ["--seed=6", "--playoffs=4"], five: ["--seed=1", "--bots=4", "--playoffs=2"], bye: ["--seed=1", "--bots=4", "--playoffs=2", "--odd=bye"],
  two: ["--seed=2", "--bots=1", "--playoffs=0"], twelve: ["--seed=3", "--bots=11", "--playoffs=4"],
};
const play = (...a) => execFileSync(process.execPath, [path.join(__dirname, "h2h-ties.js"), `--db=${arg("db")}`, `--seasons=${SEASON}`, "--tag=w", ...a], { cwd: root, encoding: "utf8" });

async function withDb(f) {
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  try {
    return await f(async (sql, p) => (await c.query(sql, p)).rows);
  } finally {
    await c.end();
  }
}
const down = () =>
  withDb(async (q) => {
    await q("DELETE FROM leagues WHERE couch_id IN (SELECT id FROM couches WHERE name IN ('ZT h2h w', 'The couch') AND created_by LIKE 'zt_h2hw%')");
    await q("DELETE FROM couches WHERE created_by LIKE 'zt_h2hw%'");
    await q(`DELETE FROM "user" WHERE id LIKE 'zt_h2hw%'`);
  });

/** (A page still open on the league before can write to it as it goes: once more, a moment later.) */
const gone = async (tries = 3) => {
  try {
    await down();
  } catch (e) {
    if (e.code !== "23503" || tries < 2) throw e;
    console.log(`something was still written to the last one (${e.constraint}): trying again`);
    await new Promise((r) => setTimeout(r, 4000));
    await gone(tries - 1);
  }
};

/** What a league comes to in the end: names as long as they get, somebody with one castaway left, and a bot with nobody in. */
function edges(state, through, mine) {
  const jo = state.players.find((p) => p.id === mine);
  const next = StateLogic.MatchupLogic.run(state)?.weeks.find((x) => x.number === through + 1)?.games.find((g) => g.a === jo.id || g.b === jo.id);
  const them = state.players.find((p) => p.id === (next?.a === jo.id ? next.b : next?.a));
  const bot = state.players.find((p) => p.automated);
  const last = state.episodes.find((e) => e.number === through);
  if (bot && last) last.lineups = { ...(last.lineups ?? {}), [bot.id]: [] };
  if (them) {
    // (One of theirs who's still in by then, from the start: their replacements since would put the others back.)
    const one = StateLogic.GhostLogic.viewFor(state, jo.id, through).castaways.find((c) => c.status === "active" && c.ownerIds?.includes(them.id));
    if (state.midSeason?.log) state.midSeason.log = state.midSeason.log.filter((m) => m.playerId !== them.id);
    for (const c of state.castaways) c.ownerIds = [...(c.ownerIds ?? []).filter((id) => id !== them.id), ...(c.id === one?.id ? [them.id] : [])];
  }
  const long = ["Bartholomew", "Maximiliana", "Christopher", "Wilhelmina", "Evangeline", "Montgomery"];
  state.players.forEach((p, i) => (p.name = long[i % long.length]));
}

async function up() {
  await gone();
  fs.mkdirSync(KEPT, { recursive: true });
  const kind = KINDS[arg("kind", "six")];
  if (!kind) throw new Error(`--kind=${Object.keys(KINDS).join("|")}`);
  const said = play(...kind, ...(arg("seed") ? [`--seed=${arg("seed")}`] : []), ...(arg("captain") ? [`--with-captain=${arg("captain")}`] : []), `--stay=${AT}`);
  if (!/^up$/m.test(said)) throw new Error(said.split("\n")[0]);
  const w = JSON.parse(fs.readFileSync(AT, "utf8"));
  w.through = Number(arg("through", "5"));
  fs.writeFileSync(AT, JSON.stringify(w));
  await withDb(async (q) => {
    await q("UPDATE couches SET name = 'The couch' WHERE id = $1", [w.couch]);
    const look = (id, name, colour) => q("INSERT INTO user_settings (user_id, face, colour) VALUES ($1, $2, $3) ON CONFLICT (user_id) DO UPDATE SET face = $2, colour = $3", [id, `own:${FACES[name]}`, colour]);
    await look(w.user, "Jo", "#5089c9");
    const state = (await q("SELECT state FROM leagues WHERE id = $1", [w.league]))[0].state;
    let i = 2;
    for (const p of state.players) {
      const to = PEOPLE[p.name];
      if (!to) continue;
      const id = `zt_h2hw${i++}`;
      await q(`INSERT INTO "user" (id, name, username, "displayUsername", email, "emailVerified", "createdAt", "updatedAt") VALUES ($1, $2, $1, $1, $1 || '@example.com', true, now(), now())`, [id, to[0]]);
      await look(id, to[0], to[1]);
      await q("INSERT INTO couch_members (couch_id, user_id) VALUES ($1, $2)", [w.couch, id]);
      await q("INSERT INTO show_follows (user_id, season_id, following, seen_through) VALUES ($1, $2, true, $3)", [id, w.seasonId, w.through]);
      await q("INSERT INTO league_memberships (league_id, user_id, player_id, role, results_seen_through) VALUES ($1, $2, $3, 'member', $4)", [w.league, id, p.id, w.through]);
      p.name = to[0];
      delete p.automated;
    }
    if (process.argv.includes("--edges")) edges(state, w.through, (await q("SELECT player_id AS id FROM league_memberships WHERE league_id = $1 AND user_id = $2", [w.league, w.user]))[0].id);
    await q("UPDATE leagues SET state = $2, name = 'Fantasy league', updated_at = now() WHERE id = $1", [w.league, state]);
    const { members, set } = await marksOf(q, w);
    for (const m of members) await set(m.id, w.through);
  });
  console.log(`up: /show/${w.seasonId}/game/${w.league}, Jo has seen Episode ${w.through}`);
}

const cmd = { up, down }[process.argv[2]];
if (!cmd) throw new Error("up or down");
cmd().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  }
);
