// Dev-only: what a night asks (docs/PLAN-show-nights.md; src/lib/game/night-polls.ts), show by show, from the rulebooks in a local database: read them as somebody on that sofa would.
// It reads each season's rules and nothing that happened on it.
//
//   node scripts/dev-test/nights-ask.js [--like=deck] [--from=11] [--weeks=3]        needs AUTH_DATABASE_URL, a local one
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const P = jiti("../../src/lib/game/night-polls.ts");
const { kindOfShow } = jiti("../../src/lib/game/sip/own.ts");
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(DB)) throw new Error("A local database only");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);

(async () => {
  const pool = new (require("pg").Pool)({ connectionString: DB });
  const { rows } = await pool.query(
    `SELECT DISTINCT ON (sh.name, sh.id) sh.name, sh.kind, sh.listing->>'type' AS type, ss.season_number AS s, r.blocks, r.phase_starts,
            COALESCE((SELECT percentile_disc(0.5) WITHIN GROUP (ORDER BY e.runtime_min) FROM season_episodes e WHERE e.season_id = ss.id), 60) AS min
       FROM shows sh JOIN show_seasons ss ON ss.show_id = sh.id JOIN rulebooks r ON r.season_id = ss.id AND r.owner_kind = 'season' AND r.status = 'in_force'
      WHERE sh.kind <> 'sport' AND sh.name ILIKE $1 ORDER BY sh.name, sh.id, ss.season_number DESC`,
    [`%${arg("like", "")}%`]
  );
  for (const r of rows) {
    const kind = kindOfShow({ kind: r.kind, type: r.type, blocks: r.blocks });
    console.log(`\n${r.name} ${r.s} (${kind}, ${r.min} min)`);
    const from = Number(arg("from", "5"));
    for (let n = from; n < from + Number(arg("weeks", "2")); n++) {
      const polls = P.nightPolls({ kind, blocks: r.blocks, episode: n, lastEpisode: null, phaseStarts: r.phase_starts ?? {}, runtimeMin: Number(r.min), people: 8 });
      console.log(`  Episode ${n}: ${polls.map((p) => `${p.when === "end" ? "as it ends" : `${Math.round(p.at * r.min)} min`} "${p.ask}"${p.sides ? ` [${p.sides.join(" / ")}]` : p.form === "number" ? " [1-10]" : ""}`).join("  ·  ")}`);
    }
  }
  await pool.end();
})();
