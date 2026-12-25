// Dev-only: the world the levers round's lab reads (docs/design-round/replacements-shape.md; src/new/dev/levers-lab/): Survivor 51's own cast, with what each of
// them scored an episode by the show's points, and when each went out. The couch and its games are made up, in the lab (couch.ts).
//
//   node scripts/dev-test/levers-lab-world.js [--source=restore_ret]     writes .ui-atlas/levers/world.json, and the show's own picture beside it
//
// And a few NFL players nobody would have on a team in the middle of the season, by what they really scored each week (Yahoo's half-PPR table, the app's
// football default), with their headshots brought down beside it: a sport's waivers are judged on real numbers too.
//
// Reads only a season's own tables (rulebooks, season_cast, season_decisions accepted, sports_events) from a local copy, never a league or a person; writes
// nothing to any database. The file is ignored (real show data is never committed). A season its owner has finished: nothing past what they've seen of any other is read.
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

const FREE = ["Jonah Coleman", "Justice Hill", "KC Concepcion", "Kenny Gainwell", "Chris Rodriguez Jr.", "Darren Waller", "Kayshon Boutte", "Emmett Johnson"];
const MINE = ["Adonai Mitchell", "Rome Odunze", "Travis Kelce"];
/** Their points a week through Week 9. */
async function football(pool, through = 9) {
  const D = require("../../src/lib/sports/defaults/football.json").scoring.points;
  const rows = (await pool.query("SELECT DISTINCT ON (c.name) c.name, c.last_name, c.jersey, c.role, c.tribe_name team, c.photo_url photo, c.provider_ids->>'espn' id FROM season_cast c JOIN show_seasons ss ON ss.id = c.season_id JOIN shows sh ON sh.id = ss.show_id WHERE sh.slug LIKE 'nfl%' AND c.name = ANY($1)", [[...FREE, ...MINE]])).rows;
  const games = (await pool.query("SELECT starts_at, lines FROM sports_events WHERE league = 'football/nfl' AND final AND lines IS NOT NULL")).rows;
  const from = Date.parse("2026-09-08T09:00:00Z");
  return rows.map((r) => {
    const weeks = {};
    for (const g of games) {
      const w = Math.floor((Date.parse(g.starts_at) - from) / (7 * 864e5)) + 1;
      const l = g.lines[r.id];
      if (l && w <= through) weeks[w] = round(Object.entries(l).reduce((t, [k, v]) => t + (D[k] ?? 0) * v, 0));
    }
    const nick = r.team.split(" ").pop();
    return { id: r.id, name: r.name, last: r.last_name ?? r.name.split(" ").slice(1).join(" "), jersey: r.jersey, role: r.role, team: nick, photo: r.photo, weeks, mine: MINE.includes(r.name) };
  });
}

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
    const weeks = {}, did = [];
    for (const r of mine) {
      const i = r.kind === "event" ? worth.get(r.t) : r.kind === "elimination" ? worth.get(EXIT[r.method]) : null;
      if (i) weeks[r.e] = round((weeks[r.e] ?? 0) + i.points * (Number(r.units ?? 1) || 1));
      if (i && r.kind === "event" && i.points > 0) did.push({ ep: r.e, what: i.id, n: Number(r.units ?? 1) || 1, points: i.points });
    }
    return { id: slug(p.name), name: p.name, call: CALL[p.name] ?? p.name.split(" ")[0], photo: `/${p.photo_url}`, out, weeks, did };
  });
  const top = [...items].filter((i) => ["immunityChallengeWon", "advantagesGot", "immunityChallengeGroupWon", "votedOut"].includes(i.id)).map((i) => ({ id: i.id, label: i.label, points: i.points }));
  const nfl = await football(pool);
  await pool.end();
  fs.mkdirSync(OUT, { recursive: true });
  for (const x of nfl) {
    const f = path.join(OUT, "nfl", `${x.id}.png`);
    if (!fs.existsSync(f)) {
      fs.mkdirSync(path.dirname(f), { recursive: true });
      const r = await fetch(x.photo).catch(() => null);
      if (r?.ok) fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()));
    }
    x.photo = `/levers/nfl/${x.id}.png`;
  }
  const art = path.join(OUT, "s51.jpg");
  if (!fs.existsSync(art)) {
    const r = await fetch(season.art);
    if (r.ok) fs.writeFileSync(art, Buffer.from(await r.arrayBuffer()));
  }
  fs.writeFileSync(path.join(OUT, "world.json"), JSON.stringify({ show: season.name, art: "/levers/s51.jpg", cast, top, things: items.filter((i) => i.points).length, nfl }, null, 1));
  const at = (c, n) => round(Object.entries(c.weeks).filter(([e]) => Number(e) <= n).reduce((t, [, x]) => t + x, 0));
  const n = Number(arg("say", "3"));
  console.log(`Through Episode ${n}:`);
  for (const c of [...cast].sort((a, b) => at(b, n) - at(a, n))) console.log(`${c.call.padEnd(10)} ${String(at(c, n)).padStart(5)}  ${c.out && c.out <= n ? `out Ep ${c.out}` : ""}`);
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
