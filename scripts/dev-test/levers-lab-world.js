// Dev-only: the world the levers round's lab reads (docs/design-round/replacements-shape.md; src/new/dev/levers-lab/): Survivor 51's own cast, with what each of
// them scored an episode by the show's points, and when each went out. The couch and its games are made up, in the lab (couch.ts).
//
//   node scripts/dev-test/levers-lab-world.js [--source=restore_ret]     writes .ui-atlas/levers/world.json, and the show's own picture beside it
//
// Reads only a season's own tables (rulebooks, season_cast, season_decisions accepted) from a local copy, never a league or a person; writes nothing to any
// database. The file is ignored (real show data is never committed). A season its owner has finished: nothing past what they've seen of any other is read.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const root = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src") } });
const { pointGroups } = jiti("../../src/lib/game/formats/rulebook-describe.js");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const OUT = path.join(root, ".ui-atlas", "levers");

// The event a moment is recorded under, where it isn't the moment's own name (scoring-lab-world.js's).
const EVENT = {
  rewardChallengeWon: "rewardWin", immunityChallengeWon: "individualImmunity", immunityChallengeSecond: "challengeRunnerUp", immunityChallengeThird: "challengeThird", immunityChallengeGroupWon: "tribeImmunity",
  tribalCouncilZeroVotes: "zeroVotesSafe", tribalCouncilSurvivedVotes: "survivedVotes", tribalCouncilVotedWithMajority: "votedWithMajority", tribalCouncilVotedAgainstMajority: "votedAgainstMajority",
  advantagesGot: "idolFound", advantagesPlayed: "idolPlayed", advantagesCancelledVotes: "votesNegated", advantagesUsedAgainst: "advantageTargeted", journeysWent: "wentOnJourney", exileWent: "wentToExile", fireMakingWon: "wonFireMaking",
};
const EXIT = { "Voted Out": "votedOut", Quit: "quit", "Lost The Gulag": "gulagEliminated", Disqualified: "disqualified", "Medically Removed": "medicallyRemoved" };
// What each goes by on the show.
const CALL = { "Danny Kilby": "Kilby", "Thien An Nguyen": "Thien An" };
const slug = (n) => n.toLowerCase().normalize("NFD").replace(/[^a-z\s-]+/g, "").trim().replace(/[\s-]+/g, "-");
const round = (x) => Math.round(x * 10) / 10;

(async () => {
  const u = new URL(process.env.AUTH_DATABASE_URL || "postgres://none");
  if (!/^(localhost|127\.0\.0\.1)$/.test(u.hostname)) throw new Error("a local database only");
  u.pathname = `/${arg("source", "restore_ret")}`;
  const pool = new Pool({ connectionString: u.href, max: 1 });
  await pool.query("SET default_transaction_read_only = on");
  const season = (await pool.query("SELECT ss.id, sh.name, sh.backdrop_url AS art FROM show_seasons ss JOIN shows sh ON sh.id = ss.show_id WHERE sh.slug = 'survivor' AND ss.season_number = 51")).rows[0];
  const book = (await pool.query("SELECT blocks FROM rulebooks WHERE season_id = $1 AND status = 'in_force' LIMIT 1", [season.id])).rows[0].blocks;
  const rows = (await pool.query("SELECT kind, episode_number e, castaway_name who, event_type t, method, units FROM season_decisions WHERE season_id = $1 AND status = 'accepted' ORDER BY episode_number, castaway_name", [season.id])).rows;
  const people = (await pool.query("SELECT name, photo_url FROM season_cast WHERE season_id = $1 ORDER BY name", [season.id])).rows;
  const items = pointGroups(book).flatMap((g) => g.items);
  const worth = new Map(items.flatMap((i) => [[EVENT[i.id] ?? i.id, i], [i.id, i]]));
  const cast = people.map((p) => {
    const mine = rows.filter((r) => r.who === p.name);
    const out = mine.find((r) => r.kind === "elimination")?.e ?? null;
    const weeks = {};
    for (const r of mine) {
      const i = r.kind === "event" ? worth.get(r.t) : r.kind === "elimination" ? worth.get(EXIT[r.method]) : null;
      if (i) weeks[r.e] = round((weeks[r.e] ?? 0) + i.points * (Number(r.units ?? 1) || 1));
    }
    return { id: slug(p.name), name: p.name, call: CALL[p.name] ?? p.name.split(" ")[0], photo: `/${p.photo_url}`, out, weeks };
  });
  const top = [...items].filter((i) => ["immunityChallengeWon", "advantagesGot", "immunityChallengeGroupWon", "votedOut"].includes(i.id)).map((i) => ({ id: i.id, label: i.label, points: i.points }));
  await pool.end();
  fs.mkdirSync(OUT, { recursive: true });
  const art = path.join(OUT, "s51.jpg");
  if (!fs.existsSync(art)) {
    const r = await fetch(season.art);
    if (r.ok) fs.writeFileSync(art, Buffer.from(await r.arrayBuffer()));
  }
  fs.writeFileSync(path.join(OUT, "world.json"), JSON.stringify({ show: season.name, art: "/levers/s51.jpg", cast, top }, null, 1));
  const at = (c, n) => round(Object.entries(c.weeks).filter(([e]) => Number(e) <= n).reduce((t, [, x]) => t + x, 0));
  const n = Number(arg("say", "3"));
  console.log(`Through Episode ${n}:`);
  for (const c of [...cast].sort((a, b) => at(b, n) - at(a, n))) console.log(`${c.call.padEnd(10)} ${String(at(c, n)).padStart(5)}  ${c.out && c.out <= n ? `out Ep ${c.out}` : ""}`);
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
