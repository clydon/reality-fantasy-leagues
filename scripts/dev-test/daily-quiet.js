// Dev-only, a proof on a copy of production (docs/PLAN-show-library.md, "It stays fresh"): the daily listings job tells nobody anything the first
// time a new build runs it. The job runs whole on the copy, as the clock would run it on the day of a release, and again as the next day's; then
// what it changed is said, and every notice it made is counted, by its kind.
//
//   node scripts/dev-test/daily-quiet.js --db=restore_<name>
//
// The copy: a restored backup with every migration run, dropped after (the job writes to it: statuses, seasons, the listings). TVmaze is really
// asked, at its own pace (five to ten minutes in all); nothing else outside is, and no push, email or AI key is there. Prints shows' names and
// counts, never a person's. Exits 1 if anybody's told anything, or the job didn't finish.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
"use strict";
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", "..", ".env.local"), quiet: true });
const db = process.argv.find((a) => a.startsWith("--db="))?.slice(5) ?? "";
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname) || !/^restore_\w+$/.test(db)) throw new Error("--db is a restore_<name> on this machine");
url.pathname = `/${db}`;
process.env.AUTH_DATABASE_URL = url.toString();
for (const k of ["ANTHROPIC_API_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY", "XAI_API_KEY", "LLM_BROWSER_API_URL", "LLM_BROWSER_API_KEY", "RESEND_API_KEY", "VAPID_PRIVATE_KEY", "NEXT_PUBLIC_VAPID_PUBLIC_KEY", "KLIPY_API_KEY", "TMDB_READ_TOKEN", "REDDIT_CLIENT_ID"]) process.env[k] = "";
const real = globalThis.fetch;
globalThis.fetch = (u, o) => (/^(api\.tvmaze\.com|127\.0\.0\.1|localhost)$/.test(new URL(typeof u === "string" ? u : (u.url ?? u.href)).hostname) ? real(u, o) : Promise.reject(new Error("only TVmaze is asked")));

const root = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src"), "@db": path.join(root, "db"), "next/server": path.join(__dirname, "next-after-stub.js") } });
globalThis.__afterPending = [];

(async () => {
  const { refreshListings } = jiti("../../src/lib/server/tv-listings.ts");
  const TVMAZE = "https://api.tvmaze.com";
  const { pool } = jiti("../../src/lib/server/db.ts");
  const seasons = async () => new Map((await pool.query("SELECT ss.id, s.name || ' ' || ss.season_number AS label, ss.status, s.kind FROM show_seasons ss JOIN shows s ON s.id = ss.show_id")).rows.map((r) => [r.id, r]));
  const notices = async () => Number((await pool.query("SELECT count(*) AS n FROM notifications")).rows[0].n);
  let bad = 0;
  for (const [i, now] of [new Date(), new Date(Date.now() + 86_400_000)].entries()) {
    const [was, n0, at] = [await seasons(), await notices(), new Date()];
    const run = await refreshListings(TVMAZE, { now, force: true, how: "hand" });
    while (globalThis.__afterPending.length) await globalThis.__afterPending.shift();
    await new Promise((r) => setTimeout(r, 3000)); // a notice is written after the job's answer
    const now2 = await seasons();
    console.log(`Day ${i + 1}: ${run ? `${run.rows ?? 0} listings, ${run.seasons ?? 0} seasons read again, ${run.made ?? 0} made${run.errors?.length ? `; ${run.errors.slice(0, 3).join("; ")}` : ""}` : "didn't run"}`);
    for (const [id, s] of now2) {
      const b = was.get(id);
      if (!b) console.log(`  new here: ${s.label}, ${s.status}`);
      else if (b.status !== s.status) console.log(`  ${s.label}: ${b.status} is now ${s.status}`);
    }
    const told = (await pool.query("SELECT type, count(*)::int AS n FROM notifications WHERE created_at >= $1 GROUP BY type", [at])).rows;
    if (told.length || (await notices()) > n0) bad++;
    console.log(told.length ? `FAIL  ${told.map((t) => `${t.n} of ${t.type}`).join(", ")}` : "PASS  nobody was told anything");
    if (!run?.done) bad++;
  }
  await pool.end();
  console.log(bad ? "FAILED" : "ALL PASS");
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
