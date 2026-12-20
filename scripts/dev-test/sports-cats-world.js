// Dev-only: S4's witnesses for lane 6 of the game-type plan (docs/PLAN-game-types.md; tools/game-types/catalog.cjs S4, the
// `categories` module): a sport's categories game on the REAL routes, from the gameplay explorer's runtime (a generated world of the
// league: three people, Ann, Bo and Cy; made-up athletes on the league's positions; each game's box score kept as a final), the same
// way scripts/dev-test/check-sports-explorer.js --case=categories builds its cases, but left up to be looked at and shot:
//   h2h   the NBA's nine categories head to head (rank.by 'categories': each category won, lost or tied is on the record)
//   roto  MLB's ten categories, roto (each category ranks everyone, points by rank, summed)
//
//   node scripts/dev-test/sports-cats-world.js up [--games=h2h,roto] [--completed=4] [--ann=3]
//   node scripts/dev-test/sports-cats-world.js down
//
// `up` writes .ui-atlas/sports-cats/world.json: each game's season and league ids and the three people's usernames (password
// zt-pass-12345), for sports-types-shots.js --world=.ui-atlas/sports-cats/world.json --who=ann,bo --views=page-S4,... . Every row is
// zt-gb- (tools/gameplay-bench/live-db.cjs), removed by `down`. Needs the app at BASE (default http://localhost:3028, only for the
// clock: the rows are written straight) and the lane's local database (.env.local). The athletes are made up: no real pictures.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const root = path.resolve(__dirname, "../..");
const L = require(path.join(root, "tools/gameplay-bench/live-db.cjs"));
const R = require(path.join(root, "tools/gameplay-bench/explorer/runtime.cjs"));
const proof = require(path.join(root, "tests/fixtures/gameplay-explorer/sports-proof.cjs"));

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;
const OUT = ".ui-atlas/sports-cats/world.json";
const GAMES = {
  h2h: { league: "basketball/nba", game: "categories" },
  roto: { league: "baseball/mlb", game: "roto" },
};

async function up() {
  const want = arg("games", "h2h,roto").split(",");
  const completed = Number(arg("completed", 4));
  const out = { password: L.PASSWORD, games: {} };
  for (const id of want) {
    const g = GAMES[id];
    if (!g) throw new Error(`No game ${id}: ${Object.keys(GAMES).join(", ")}`);
    const s = R.open(proof({ ...g, timing: "live-only", completed, ann: Number(arg("ann", completed - 1)), seed: 12 }));
    const doc = s.export().input;
    const snap = s.snapshot();
    const ids = await L.up(snap, doc);
    // The scenario's clock is the server's now (check-sports-explorer.js withRows): its schedule written moved by that much.
    const shift = Date.now() - Date.parse(snap.clock);
    s.calendar(shift);
    await L.sync(ids, snap, doc, shift);
    out.games[id] = { key: ids.key, league: g.league, seasonId: ids.seasons.sport.id, leagueId: ids.leagues.g, couchId: ids.couchId, users: Object.fromEntries(Object.entries(ids.users).map(([p, u]) => [p, u.username])) };
    s.dispose();
    console.log(`[zt] ${id}: ${g.league} ${g.game}, season ${ids.seasons.sport.id}, game ${ids.leagues.g}; sign in as ${Object.values(ids.users).map((u) => u.username).join(" / ")}`);
  }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
  console.log(`[zt] up: ${OUT}`);
}

async function down() {
  const w = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : { games: {} };
  for (const g of Object.values(w.games)) await L.down(g.key).catch((e) => console.error(e.message));
  if (fs.existsSync(OUT)) fs.unlinkSync(OUT);
  console.log("[zt] down");
}

(process.argv[2] === "down" ? down() : up()).then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  }
);
