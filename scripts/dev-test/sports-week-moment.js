// Dev-only test bank (lane 6 part 9): a taped sports run's week at a chosen moment, and seats' week shown, for frames of a week
// being played (docs/SPORTS-NOTES.md; the E3 guide's sports tape). Moves the run's clock with its roots (sports-tape.js clockTo:
// without them the league's lineup times don't move and past weeks rescore wrongly), then for each --show seat POSTs
// /api/sports/shown for the week's games (lockIn on the first begun, the rest remembered: a week's Show, games to come included).
// Needs: the tape stand-in up (sports-tape.js start), the app on BASE reading it, the run loaded (e2e-play.js explore --mark=...).
//   BASE=http://localhost:3029 node scripts/dev-test/sports-week-moment.js [--run=nfl-couch-own] [--week=10]
//        [--at=mnf-live|sun-night|<iso tape moment>] [--show=Tinkerer,Fan]
// mnf-live: the week's last game day's first kickoff + 50 minutes; sun-night: three hours before it. zt runs only; reloading the
// checkpoint (explore --mark=) undoes it all.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const { Pool } = require("pg");
const T = require("./sports-tape");
const CP = require("./run-checkpoint");
const { open } = require("./browser");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;
const path = require("path");
const RUN = require(path.resolve(".ui-atlas/e2e/play", arg("run", "nfl-couch-own"), "run.json"));
const WEEK = Number(arg("week", 10));
const LEAGUE = RUN.season.league;
(async () => {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const wk = T.weeksOf(T.read(RUN.season.tape || T.TAPE)).find((w) => w.n === WEEK);
  const last = wk.days[wk.days.length - 1];
  const at = arg("at", "mnf-live");
  const moment = at === "mnf-live" ? last.first + 50 * 60000 : at === "sun-night" ? last.first - 3 * 3600000 : Date.parse(at);
  if (!/\/zt-/.test(LEAGUE)) throw new Error(`${LEAGUE}: zt leagues only`);
  const roots = CP.rootsOf({ showSlug: `zt-e2e-play-${RUN.run}`, sportsLeague: LEAGUE });
  await T.clockTo(pool, LEAGUE, new Date(moment).toISOString(), 0, { roots });
  console.log("tape moment", new Date(moment).toISOString(), "last day", last.day);
  const who = arg("show", "");
  for (const label of who ? who.split(",") : []) {
    const seat = RUN.seats.find((s) => s.label === label);
    const { rows } = await pool.query(
      `SELECT event_id, starts_at FROM season_events WHERE season_id = $1 AND episode = $2 ORDER BY starts_at`,
      [RUN.season.seasonId, WEEK]
    );
    const begun = rows.filter((r) => Date.parse(r.starts_at) <= Date.now()).map((r) => r.event_id);
    const later = rows.filter((r) => Date.parse(r.starts_at) > Date.now()).map((r) => r.event_id);
    const b = await open({ user: seat.username, pass: "zt-pass-12345" });
    // The page's own session (its cookies), as the Show button posts.
    const post = (data) => b.page.request.post(b.BASE + "/api/sports/shown", { data, headers: { origin: b.BASE } }).then((r) => r.status());
    const res = [];
    for (let i = 0; i < begun.length; i++) res.push(await post({ league: LEAGUE, event: begun[i], ...(i === 0 ? { lockIn: true } : {}) }));
    for (const id of later) res.push(await post({ league: LEAGUE, event: id }));
    console.log(label, "shown", begun.length, "begun,", later.length, "later:", res.join(","));
    await b.close();
  }
  await pool.end();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
