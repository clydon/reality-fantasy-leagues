// Dev-only: keeps one kind of game, already played over a finished season, with gameyourshow.com's front page (src/front/season.json;
// docs/PLAN-front-door.md, "The season"). The engine plays it on the season's real results with made-up people in the seats, the app's own card is
// drawn an episode at a time in a browser, and what's kept is that card's markup, step by step: the page shows the real one and carries none of the
// app's code for it. A kind whose card names nobody on the show: whoever hasn't watched that season is told nothing of it.
//
//   1. node scripts/play/keep-season.js play [--out=.ui-atlas/front-season/run.json] [--source=<a local copy with the season's results>]
//   2. BASE=http://localhost:<port> node scripts/play/keep-season.js draw --db=restore_<name> --who=<username> --on=<an airing season they follow>
//
// `play` reads the season's results from the local database (.env.local), on a zt copy of it that's taken out again. `draw` opens Games as somebody on a
// local copy and hands its wall this run in place of the season's own (nothing's written). Only the markup goes in the repo: no photo, nobody's name.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the scripts */
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const ROOT = path.join(__dirname, "..", "..");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const RUN = path.resolve(arg("out", ".ui-atlas/front-season/run.json"));
const KEPT = path.join(ROOT, "src", "front", "season.json");

// Survivor 49 (September 24 to December 17, 2025, Wednesdays), as Knockouts: the lowest each episode is out. Up to the finale, which decides it.
const SEASON = { show: "survivor", season: 49, first: "2025-09-24", episodes: 13, to: 12, kind: "guillotine" };
/** You, the page's two friends, and whoever else it takes, each an animal of their own (src/front/pace.tsx has Riley's and Sam's). */
const SEATS = [
  { id: "seat-1", name: "You" },
  { id: "seat-2", name: "Riley", animal: "fox", colour: "#5089c9" },
  { id: "seat-3", name: "Sam", animal: "penguin", colour: "#a76bb0" },
  { id: "seat-4", name: "Jo", animal: "cat", colour: "#e86f9a" },
  { id: "seat-5", name: "Theo", animal: "owl", colour: "#8db85e" },
  { id: "seat-6", name: "Mia", animal: "tiger", colour: "#f2804b" },
  { id: "seat-7", name: "Ana", animal: "raccoon", colour: "#cfc8bb" },
  { id: "seat-8", name: "Cal", animal: "bear", colour: "#5aa7a0" },
];

/** The seats' own ids and names: you, whoever's left with you, the last to go before that, then the rest. */
function named(run) {
  const end = run.weeks.at(-1).table;
  const order = [...end].sort((a, b) => Number(!!b.you) - Number(!!a.you) || (b.outAt ?? 99) - (a.outAt ?? 99) || a.playerId.localeCompare(b.playerId)).map((x) => x.playerId);
  let text = JSON.stringify(run);
  order.forEach((id, i) => (text = text.replaceAll(`Seat${id.slice(5)}x`, SEATS[i].name).replaceAll(`"${id}-user"`, `"${SEATS[i].id}-face"`)));
  return text;
}

async function play() {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const by = "zt-keep-season";
  const down = async () => {
    await pool.query("DELETE FROM shows WHERE slug = 'zt-keep-season'");
    await pool.query("DELETE FROM couches WHERE id IN (SELECT couch_id FROM couch_members WHERE user_id = $1)", [by]);
    await pool.query('DELETE FROM "user" WHERE id = $1', [by]);
  };
  try {
    await down();
    await pool.query(`INSERT INTO "user" (id, name, email, "emailVerified", "createdAt", "updatedAt", username, approved) VALUES ($1, 'You', 'zt-keep@example.invalid', false, now(), now(), 'zt_keep_season', true)`, [by]);
    const { copySeason } = require("../dev-test/real-season");
    const { seasonId } = await copySeason(pool, { source: arg("source", null), show: SEASON.show, season: SEASON.season, slug: "zt-keep-season", name: "Survivor", by });
    await pool.query("DELETE FROM season_episodes WHERE season_id = $1", [seasonId]);
    for (let n = 1; n <= SEASON.episodes; n++) await pool.query("INSERT INTO season_episodes (season_id, number, air_at) VALUES ($1, $2, $3::date + time '20:00' + ($2 - 1) * interval '7 days')", [seasonId, n, SEASON.first]);
    const { rows: [couch] } = await pool.query("INSERT INTO couches (name, created_by) VALUES ('zt keep', $1) RETURNING id", [by]);
    await pool.query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'owner')", [couch.id, by]);
    await pool.query("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, $3)", [by, seasonId, SEASON.to]);
    const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src"), "@db": path.join(ROOT, "db") }, interopDefault: true });
    const { whatIfSeason } = jiti("../../src/lib/server/play-wall.ts");
    const season = await whatIfSeason({ id: by, name: "You", role: "user", approved: true }, seasonId, couch.id);
    season.page.ctx.couch = SEATS.length;
    console.log(`the season to Episode ${season.mark}, a cast of ${season.cast.length}`);
    // The deal's chance: the closest one where you're of the last two. Whoever's left with you is Riley, the last to go before is Sam, and the rest
    // go by the seats' order: the engine deals to seats, never to names.
    const W = require("../../tools/gameplay-bench/preview/what-if.cjs");
    let best = null;
    for (let seed = 1; seed <= Number(arg("seeds", 60)); seed++) {
      let run = null;
      W.playAll(season, { people: SEATS.map(({ id }) => ({ id, name: `Seat${id.slice(5)}x` })), seed, kinds: [SEASON.kind], userOf: (id) => `${id}-user` }, (row, g) => (g ? (run = g) : console.log(row.why)));
      if (!run) break;
      const end = run.weeks.at(-1).table;
      const out = (id) => end.find((x) => x.playerId === id)?.outAt ?? null;
      if (out("seat-1") !== null || end.filter((x) => x.outAt == null).length !== 2) continue;
      // Never the runaway: how far you were from going, over the season, the closest first.
      const close = Math.min(...run.weeks.slice(1).map((g) => { const still = g.table.filter((x) => x.outAt == null || x.outAt === g.through); const you = still.find((x) => x.you)?.week ?? 0; return you - Math.min(...still.map((x) => x.week ?? 0)); }));
      if (close > 0 && (!best || close < best.close)) best = { seed, close, run };
    }
    if (!best) throw new Error("no deal ended with you and Riley");
    fs.mkdirSync(path.dirname(RUN), { recursive: true });
    fs.writeFileSync(RUN, named(best.run));
    const g = JSON.parse(named(best.run));
    console.log(`seed ${best.seed}, from Episode ${g.from} to ${g.through}: ${g.weeks.at(-1).table.map((x) => `${x.name}${x.outAt ? ` out ${x.outAt}` : ""}`).join(", ")}; you were ${best.close} from going`);
  } finally {
    await down();
    await pool.end();
  }
}

module.exports = { SEATS, RUN, KEPT, SEASON, arg, crypto };
if (require.main === module) (process.argv[2] === "draw" ? require("./draw-season").draw() : play()).then(() => process.exit(0), (e) => (console.error(e.stack ?? e.message), process.exit(1)));
