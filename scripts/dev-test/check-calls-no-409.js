// BACKLOG 381 and 386: the show calls' read (GET /api/seasons/<id>/watch/<n>/calls) answers without a 409 on the pages that ask it.
// On new-fixture.js's couch, in a headless browser at --width (390), every response on a /watch/<n>/calls route is counted:
//   386  sam (behind, on Episode 3 of a 13-episode season through 5) on each of the couch's three game pages and the show's Tonight
//   381  alex on a finished season's Tonight (the couch brought up again as 6 episodes through the finale, everyone seen through 6)
// Each page: no 409 (nor any 4xx) from the calls route, and no console error naming it.
//
//   node scripts/dev-test/check-calls-no-409.js [--width=390] [--keep]
// Needs the dev server (BASE) running this checkout and the local database. zt_nd rows only, never a real account; takes the couch
// down after unless --keep. Never beside another check on the zt_nd couch.
require("dotenv").config({ path: ".env.local", quiet: true });
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const fixture = require("./new-fixture");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const WIDTH = Number(opt("width", 390));
const KEEP = args.includes("--keep");
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-calls-no-409 runs against a local database only");
const CALLS = /\/api\/seasons\/[^/]+\/watch\/\d+\/calls(\?|$)/;
let bad = 0;
const ok = (cond, what, more = "") => {
  console.log(`${cond ? "  ok  " : "  FAIL"} ${what}${more ? `  (${more})` : ""}`);
  if (!cond) bad++;
};

/** Opens each url as `who`, waits for the page to settle, and says what the calls route answered there. */
async function visit(who, urls) {
  const s = await open({ user: `zt_nd_${who}`, pass: fixture.PASSWORD, width: WIDTH });
  try {
    for (const [name, url] of urls) {
      const seen = [];
      const errs = [];
      const onRes = (r) => CALLS.test(r.url()) && seen.push(`${r.status()} ${r.url().replace(/^.*\/watch\//, "watch/")}`);
      const onCon = (m) => m.type() === "error" && /\/watch\/\d+\/calls/.test(m.text()) && errs.push(m.text());
      s.page.on("response", onRes);
      s.page.on("console", onCon);
      await s.page.goto(`${BASE}${url}`, { waitUntil: "networkidle" });
      await s.page.waitForTimeout(1500);
      s.page.off("response", onRes);
      s.page.off("console", onCon);
      const failed = seen.filter((x) => /^4/.test(x));
      ok(!failed.length && !errs.length, `${who}, ${name}: the calls route answered ${seen.length ? seen.map((x) => x.split(" ")[0]).join(", ") : "nothing asked"}`, [...failed, ...errs].join(" | "));
    }
  } finally {
    await s.close();
  }
}

(async () => {
  const pool = new Pool({ connectionString: DB });
  try {
    console.log(`[calls-no-409] ${BASE} at ${WIDTH}`);
    // 386: sam, behind on Episode 3.
    let f = await fixture.up(pool);
    await visit("sam", [
      ...Object.entries({ outlast: f.leagues.outlast, lineup: f.leagues.lineup, pool: f.leagues.pool }).map(([k, id]) => [`the ${k} game page`, `/show/${f.seasonId}/game/${id}`]),
      ["Tonight", `/show/${f.seasonId}/tonight`],
    ]);
    // 381: a finished season, Tonight after the finale.
    f = await fixture.up(pool, { episodes: 6, through: 6, seen: { alex: 6, riley: 6, jordan: 6, sam: 6 } });
    await visit("alex", [["a finished season's Tonight", `/show/${f.seasonId}/tonight`], ["a finished season's game page", `/show/${f.seasonId}/game/${f.leagues.lineup}`]]);
  } finally {
    if (!KEEP) await fixture.down(pool);
    await pool.end();
  }
  console.log(bad ? `\n${bad} failed` : "\nall passed");
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
