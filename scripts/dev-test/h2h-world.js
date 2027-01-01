/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// Dev-only: one head to head league on a finished season of Survivor, with made-up people and drawn faces (docs/design-round/h2h-spec.md), two ways:
//
//   node scripts/dev-test/h2h-world.js up --db=restore_<name> [--through=5] [--seed=6]
//        in the database, played to its end and everybody put back to having seen Episode `through`: what today's screens show (h2h-today.js takes their
//        pictures). Prints where it is; its ids and Jo's cookie are in .ui-atlas/h2h-lab/world.json. The rows are zt_h2hw…; `down` (same --db) takes them away.
//   node scripts/dev-test/h2h-world.js down --db=restore_<name>
//   node scripts/dev-test/h2h-world.js lab --db=restore_<name>
//        the drawing's own leagues (src/new/dev/h2h-lab/world.json): six playing, five, five where whoever's left over sits out, two, and one with no replacements, each played to its end by the real
//        routes (h2h-ties.js --views) and kept as its last read. The six are `up`'s own game, so today's pictures and the drawing's say the same scores: `up`
//        first. Trimmed to what the drawing reads. No ids of the database's are in it.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { Client } = require("pg");
const root = path.join(__dirname, "..", "..");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!["localhost", "127.0.0.1"].includes(url.hostname) || !/^restore_\w+$/.test(arg("db"))) throw new Error("--db=restore_<name>, on this machine");
url.pathname = `/${arg("db")}`;
const KEPT = path.join(root, ".ui-atlas", "h2h-lab");
const AT = path.join(KEPT, "world.json");
/** The bots of a game made by Start a game, as people: [name, colour]. Max stays a computer player. */
const FACES = { Jo: "woman.bob.happy.smile", Rose: "freckles.curls.open.grin", Dev: "man.quiff.glasses.smirk", Kim: "older.bun.calm.smile", Mo: "round.cap.open.mustache" };
const PEOPLE = { Zoe: ["Rose", "#e86f9a"], Ivy: ["Dev", "#f2804b"], Ada: ["Kim", "#a76bb0"], Rex: ["Mo", "#8db85e"] };
const SEASON = "survivor:51";
/** (`up`'s rows are tagged w; the drawing's other games, x: each clears away only its own.) */
const play = (...a) => execFileSync(process.execPath, [path.join(__dirname, "h2h-ties.js"), `--db=${arg("db")}`, `--seasons=${SEASON}`, `--tag=${process.argv[2] === "up" ? "w" : "x"}`, ...a], { cwd: root, encoding: "utf8" });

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

async function up() {
  await down();
  fs.mkdirSync(KEPT, { recursive: true });
  play(`--seed=${arg("seed", "6")}`, "--playoffs=4", `--views=${path.join(KEPT, "views-six.json")}`, `--stay=${AT}`);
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
    await q("UPDATE show_follows SET seen_through = $2, finished_at = NULL WHERE user_id = $1", [w.user, w.through]);
    await q("UPDATE league_memberships SET results_seen_through = $2 WHERE user_id = $1", [w.user, w.through]);
    await q("UPDATE leagues SET state = $2, name = 'Fantasy league', updated_at = now() WHERE id = $1", [w.league, state]);
  });
  console.log(`up: /show/${w.seasonId}/game/${w.league}, Jo has seen Episode ${w.through}`);
}

/** Ids as short made-up ones, whatever they were: no two reads of the same league differ in anything but what happened. */
function plain(views) {
  const g = views[views.length - 1].after;
  const ids = new Map();
  g.table.forEach((r) => ids.set(r.playerId, r.you ? "jo" : (PEOPLE[r.name]?.[0] ?? r.name).toLowerCase()));
  g.cast.forEach((c) => ids.set(c.id, c.name.toLowerCase().normalize("NFD").replace(/[^a-z]+/g, "-")));
  // Everybody held, whatever they'd started: before an episode, a team is what the read before it said.
  const teams = Object.fromEntries(views.map((v) => [v.n, Object.fromEntries(v.before.table.map((r) => [r.playerId, r.team]))]));
  const whys = views[views.length - 1].whys;
  const all = (n, l) => l.map(({ id, points }) => ({ id, points, why: (whys[n]?.[id] ?? []).map((x) => x[0]), whyPts: (whys[n]?.[id] ?? []).map((x) => x[1]) }));
  const photo = (c) => {
    const slug = c.name.toLowerCase().normalize("NFD").replace(/[^a-z]+/g, "-");
    return fs.existsSync(path.join(root, "public", "landing", "survivor-51", `${slug}.jpg`)) ? `/landing/survivor-51/${slug}.jpg` : null;
  };
  const kept = {
    through: g.through,
    table: g.table.map((r) => ({ playerId: r.playerId, name: r.you ? "Jo" : (PEOPLE[r.name]?.[0] ?? r.name), you: r.you, bot: r.name === "Max", weeks: r.weeks.map(({ episode, total, started, bench }) => ({ episode, total, started: all(episode, started), bench })) })),
    cast: g.cast.map((c) => ({ id: c.id, name: c.name, goesBy: c.goesBy ?? null, photo: photo(c), out: c.out ?? null })),
    castWeeks: { episodes: g.castWeeks.episodes, points: g.castWeeks.points },
    playoffs: g.matchups?.playoffs ? { from: g.matchups.playoffs.from, rounds: g.matchups.playoffs.rounds, teams: g.matchups.playoffs.teams, seeds: g.matchups.playoffs.seeds, bracket: g.matchups.playoffs.bracket } : null,
    results: Object.fromEntries(Object.entries(g.plays.rows).map(([id, l]) => [id, l.filter((x) => x.result).map((x) => ({ episode: x.episode, ...x.result }))])),
    teams,
  };
  let text = JSON.stringify(kept);
  for (const [was, is] of ids) text = text.replaceAll(`"${was}"`, `"${is}"`);
  const left = text.match(/"[pc]_[a-z0-9]{5,}"/g);
  if (left) throw new Error(`An id of the database's is left: ${left[0]}`);
  return JSON.parse(text);
}

async function lab() {
  fs.mkdirSync(KEPT, { recursive: true });
  const out = {};
  for (const [k, a] of Object.entries({ six: null, five: ["--seed=1", "--bots=4", "--playoffs=2"], bye: ["--seed=1", "--bots=4", "--playoffs=2", "--odd=bye"], two: ["--seed=2", "--bots=1", "--playoffs=0"], short: ["--seed=2", "--replace=never", "--playoffs=4"] })) {
    const f = path.join(KEPT, `views-${k}.json`);
    if (a) play(...a, `--views=${f}`);
    out[k] = plain(JSON.parse(fs.readFileSync(f, "utf8")));
    console.log(k, JSON.stringify(out[k]).length);
  }
  fs.writeFileSync(path.join(root, "src", "new", "dev", "h2h-lab", "world.json"), `${JSON.stringify(out)}\n`);
}

const cmd = { up, down, lab }[process.argv[2]];
if (!cmd) throw new Error("up, down or lab");
cmd().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  }
);
