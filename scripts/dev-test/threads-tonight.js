// Dev-only: what a watch along would have of Reddit on every game of a league today, asked of the app's own finder and reader with no server and
// no browser: whether each team's game thread is found, when it was posted, how lately anybody wrote in it, how many a minute, and how long
// Reddit takes. Real Reddit, so run it once in a while and not in a loop: two or three asks a game.
//
//   node scripts/dev-test/threads-tonight.js [--league=basketball/nba] [--date=20261223] [--on]      (--on: only games on now)
//
// Needs REDDIT_CLIENT_ID and the local database (.env.local); what's read is kept there as the app keeps it. Titles are Reddit's; no comment's
// words or author are printed.
require("dotenv").config({ path: ".env.local", quiet: true });
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });

const args = process.argv.slice(2);
const arg = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(process.env.AUTH_DATABASE_URL || "")) throw new Error("threads-tonight keeps what it reads: a local database only");
const league = arg("league", "basketball/nba");
const { readPlace } = jiti("../../src/lib/server/reddit-place.ts");
const { newestComments } = jiti("../../src/lib/server/reddit.ts");
const { pool } = jiti("../../src/lib/server/db.ts");

(async () => {
  const date = arg("date", new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date()).replaceAll("-", ""));
  const board = await (await fetch(`https://site.web.api.espn.com/apis/site/v2/sports/${league}/scoreboard?dates=${date}`)).json();
  let [teams, found, games] = [0, 0, 0];
  for (const e of board.events ?? []) {
    const state = e.status.type.state;
    if (args.includes("--on") && state !== "in") continue;
    const sides = e.competitions[0].competitors;
    const at = Date.parse(e.date);
    const t0 = Date.now();
    const place = await readPlace({ league, teams: sides.map((s) => s.team.abbreviation), names: sides.map((s) => s.team.shortDisplayName), at });
    const took = Date.now() - t0;
    games++;
    teams += place.subs.length;
    found += place.found.length;
    const lines = [];
    for (const t of place.found) {
      const t1 = Date.now();
      const list = await newestComments(t).catch((x) => String(x.message));
      const ms = Date.now() - t1;
      if (typeof list === "string") lines.push(`    r/${t.sub}: the read failed (${list}, ${ms} ms)`);
      else {
        const now = Date.now();
        const times = list.map((c) => c.at).sort((a, b) => a - b);
        const last = times.at(-1);
        const span = times.length > 1 ? (last - times[0]) / 60_000 : 0;
        lines.push(`    r/${t.sub}: ${list.length} read in ${ms} ms, the newest ${last ? `${Math.round((now - last) / 1000)} s old` : "none"}${span ? `, ${(list.length / span).toFixed(1)} a minute` : ""} · "${t.title.slice(0, 90)}"`);
      }
    }
    const missing = place.subs.filter((s) => !place.found.some((t) => t.sub.toLowerCase() === s.toLowerCase()));
    console.log(`${e.shortName} · ${e.status.type.shortDetail} · found in ${took} ms${missing.length ? ` · none in ${missing.map((s) => `r/${s}`).join(", ")}` : ""}${place.subs.length < 2 ? ` · only ${place.subs.length} subreddits known` : ""}`);
    for (const l of lines) console.log(l);
  }
  console.log(`\n${games} games, ${found} threads of ${teams} subreddits`);
  await pool.end();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
