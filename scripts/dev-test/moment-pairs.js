/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts here */
// Moments that score twice for one thing: for each season on record, every pair where one moment never came without the other for the same person in the
// same episode (BACKLOG 1162). The moments a rulebook's own parts build are left out against each other (they're made to go together, and priced so);
// one added by research beside anything is what's looked for. Reads a local database, writes nothing, names nobody.
//
//   node scripts/dev-test/moment-pairs.js --db=<name> [--show=<slug>] [--times=6] [--episodes=3]
//
// --times, --episodes: how often the rarer of the two has to have happened, and over how many episodes, before it counts as always.
require("dotenv").config({ path: ".env.local", quiet: true });
const { Client } = require("pg");
const { momentsFor } = require("../../src/lib/game/formats/rulebook-moments.js");
const args = process.argv.slice(2);
const arg = (k, d = "") => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!["localhost", "127.0.0.1"].includes(url.hostname)) throw new Error("a local database only");
if (arg("db")) url.pathname = `/${arg("db")}`;

/** [inner, outer, times]: `inner` never came without `outer`. `facts`: { type, at } (`at`: whose, and which episode); `custom`: the added ones' types. */
function pairsTogether(facts, custom, { times, episodes }) {
  const by = new Map();
  for (const f of facts) by.set(f.type, (by.get(f.type) ?? new Map()).set(f.at, f.ep));
  const out = [];
  for (const [a, x] of by) {
    if (x.size < times || new Set(x.values()).size < episodes) continue;
    for (const [b, y] of by) if (a !== b && (custom.has(a) || custom.has(b)) && [...x.keys()].every((k) => y.has(k))) out.push([a, b, x.size]);
  }
  return out;
}

(async () => {
  const db = new Client(url.href);
  await db.connect();
  const { rows } = await db.query(
    `SELECT s.name, ss.season_number AS n, ss.id, r.blocks, r.aliases FROM show_seasons ss JOIN shows s ON s.id = ss.show_id JOIN rulebooks r ON r.id = ss.rulebook_id WHERE s.kind <> 'sport' ${arg("show") ? "AND s.slug = $1" : ""} ORDER BY 1, 2`,
    arg("show") ? [arg("show")] : []
  );
  let found = 0;
  for (const s of rows) {
    const moments = momentsFor(s.blocks);
    const type = (m) => s.aliases?.events?.[m.id] ?? m.id;
    const label = new Map(moments.map((m) => [type(m), m.label]));
    const { rows: facts } = await db.query("SELECT event_type AS type, episode_number AS ep, castaway_name || ':' || episode_number AS at FROM season_decisions WHERE season_id = $1 AND kind = 'event' AND status = 'accepted'", [s.id]);
    const pairs = pairsTogether(facts, new Set(moments.filter((m) => m.custom).map(type)), { times: Number(arg("times", "6")), episodes: Number(arg("episodes", "3")) });
    found += pairs.length;
    for (const [a, b, n] of pairs) console.log(`${s.name} ${s.n}: "${label.get(a) ?? a}" never without "${label.get(b) ?? b}" (${n} times)`);
  }
  console.log(`${found} pair${found === 1 ? "" : "s"} in ${rows.length} seasons`);
  await db.end();
})().catch((e) => { console.error(e); process.exit(1); });
