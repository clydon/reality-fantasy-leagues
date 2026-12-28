/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only, and only a read: what each show here opens on for somebody new to it (server/story.ts storyAhead; game/story-shapes.ts openerOf): the first thing the app ever asks them. Every season that's
// a game, at the start of it and at a few places through what's out, with the rest of that episode's five beside it (--all), and what its rulebook tracks that could have been asked (--tracked).
//
//   AUTH_DATABASE_URL=<a local copy> node scripts/dev-test/first-questions.js [--show=Below Deck] [--all] [--tracked]
for (const k of ["LLM_BROWSER_API_URL", "LLM_BROWSER_API_KEY"]) process.env[k] = "";
require("dotenv").config({ path: ".env.local", quiet: true });
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(process.env.AUTH_DATABASE_URL || "")) throw new Error("a local database only");
const path = require("path");
const at = (p) => path.join(__dirname, "..", "..", p);
const jiti = require("jiti")(__filename, { alias: { "@": at("src"), "@db": at("db"), "next/server": path.join(__dirname, "stand-ins", "next-server.js") } });
const { pool } = jiti("../../src/lib/server/pool.ts");
const { listFor } = jiti("../../src/lib/server/story.ts");
const { pastThrough } = jiti("../../src/lib/server/story-past.ts");
const { openerOf, rateOf } = jiti("../../src/lib/game/story-shapes.ts");
const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || null;
const has = (k) => process.argv.includes(`--${k}`);

(async () => {
  const { rows } = await pool.query(
    `SELECT DISTINCT ON (s.name) ss.id, s.name, ss.season_number AS n, ss.status, COALESCE((SELECT max(number) FROM season_episodes e WHERE e.season_id = ss.id AND e.air_at < now()), 0)::int AS aired
       FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.kind <> 'sport' AND s.set_up_at IS NOT NULL AND ss.rulebook_id IS NOT NULL AND ($1::text IS NULL OR s.name = $1)
        AND EXISTS (SELECT 1 FROM season_cast c WHERE c.season_id = ss.id) ORDER BY s.name, ss.premiere_date DESC NULLS LAST`,
    [arg("show")]
  );
  for (const s of rows) {
    console.log(`\n${s.name} ${s.n} (${s.status}, ${s.aired} out)`);
    for (const n of [...new Set([1, 2, 3, 4, Math.ceil(s.aired / 2), s.aired])].filter((x) => x >= 1 && x <= Math.max(1, s.aired)).sort((a, b) => a - b)) {
      const five = await listFor(s.id, n).catch((e) => (console.log(`   ${n}: ${e.message}`), null));
      if (!five) break;
      const q = openerOf(five);
      console.log(`   Episode ${n}: ${q ? `${q.question}  [${q.options ? q.options.map((o) => o.label).join(" / ") : "Yes / No"}]` : "(nothing)"}`);
      if (has("all")) for (const x of five) console.log(`        ${x === q ? "*" : " "} ${x.shape.padEnd(5)} ${x.about?.m ?? "-"}  ${x.question}`);
      if (has("tracked")) ((p) => p.targets.forEach((t) => console.log(`          ${rateOf(p, t.id).toFixed(2)} ${t.kind.padEnd(7)} ${t.every ? "every" : "     "} ${t.size ?? "-"}  ${t.does}`)))(await pastThrough(s.id, n - 1));
    }
  }
  process.exit(0);
})().catch((e) => (console.error(e), process.exit(1)));
