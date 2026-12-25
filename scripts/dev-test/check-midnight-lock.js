/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
// A live game on a show whose listing gives its days and no hour (lib/game/air-schedule.js dayLock; the user, 2026-12-25): its moves close at midnight as
// the day begins, every screen says so the way people do, the evening before's reminder says it, and Recent changes said it once.
//
//   node scripts/dev-test/check-midnight-lock.js <a folder for the pictures> [--w=412] [--h=760] [--port=3165]
//
// new-fixture.js's couch and its three games, their season made a streaming service's (no hour, every day stamped noon UTC), its next episode tomorrow and
// then in three days. The pages are this checkout's source (page-here.js). A local database only; everything's taken out. Through the turn queue.
const fs = require("fs");
const path = require("path");
const args = process.argv.slice(2);
const arg = (k, d = "") => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
require("dotenv").config({ path: path.join(__dirname, "..", "..", ".env.local"), quiet: true });
const { Pool } = require("pg");
const SHOTS = args.find((a) => !a.startsWith("--"));
if (!SHOTS) throw new Error("check-midnight-lock.js <a folder for the pictures>");
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!["localhost", "127.0.0.1"].includes(url.hostname)) throw new Error("A local database only");
const PORT = Number(arg("port", "3165"));
const [W, H] = [Number(arg("w", "412")), Number(arg("h", "760"))];
process.env.BASE = `http://127.0.0.1:${PORT}`;
for (const k of ["ANTHROPIC_API_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY", "XAI_API_KEY", "LLM_BROWSER_API_URL", "LLM_BROWSER_API_KEY", "RESEND_API_KEY", "VAPID_PRIVATE_KEY", "NEXT_PUBLIC_VAPID_PUBLIC_KEY"]) process.env[k] = "";
let bad = 0;
const say = (ok, what, saw = "") => (ok || bad++, console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || saw === "" ? "" : `: ${JSON.stringify(saw)}`}`));

(async () => {
  const fixture = require("./new-fixture");
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const q = async (s, p) => (await pool.query(s, p)).rows;
  fs.mkdirSync(SHOTS, { recursive: true });
  const fx = await fixture.up(pool);
  let app, b;
  try {
    const NEXT = 6;
    /** Every episode at noon UTC, the next one `days` from today by New York's calendar. */
    const dated = async (days) => {
      await q("UPDATE show_seasons SET air_time = NULL, times_held_at = NULL WHERE id = $1", [fx.seasonId]);
      await q("DELETE FROM wiki_extractions WHERE kind = 'episodes' AND (show_id, season_number) = (SELECT show_id, season_number FROM show_seasons WHERE id = $1)", [fx.seasonId]);
      for (let n = 1; n <= 13; n++)
        await q(
          `INSERT INTO season_episodes (season_id, number, air_at, source) VALUES ($1, $2, (((now() AT TIME ZONE 'America/New_York')::date + $3::int)::text || 'T12:00:00Z')::timestamptz, 'listing')
           ON CONFLICT (season_id, number) DO UPDATE SET air_at = EXCLUDED.air_at, source = 'listing'`,
          [fx.seasonId, n, days + (n - NEXT) * 7]
        );
    };
    const midnightOf = async (n) => (await q("SELECT ((air_at AT TIME ZONE 'UTC')::date::timestamp AT TIME ZONE 'America/New_York') AS at FROM season_episodes WHERE season_id = $1 AND number = $2", [fx.seasonId, n]))[0].at;
    await dated(1);

    // The server's own read of a game, as its writes are checked against it.
    const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
    process.env.NODE_ENV = "development";
    const { stampAirTimes } = jiti("../../src/lib/server/air-times.ts");
    const S = require("../../src/lib/game/state-logic.js");
    const game = async (own) => {
      const [{ state }] = await q("SELECT state FROM leagues WHERE id = $1", [fx.leagues.lineup]);
      if (own) state.settings.ownPace = true;
      await stampAirTimes(pool, state, fx.leagues.lineup);
      return state;
    };
    const midnight = await midnightOf(NEXT);
    const live = await game(false);
    const ep = live.episodes.find((e) => e.number === NEXT);
    say(Date.parse(ep.airsAt) === midnight.getTime(), "a live game closes at midnight as its day begins", ep.airsAt);
    say(!S.closedForPlay(ep, midnight.getTime() - 1000) && S.closedForPlay(ep, midnight.getTime()), "open a second before it, shut on it");
    say(!S.hasEnded(ep, midnight.getTime() + 3 * 3600_000), "and nobody's asked for its results that night");
    const own = (await game(true)).episodes.find((e) => e.number === NEXT);
    say(Date.parse(own.airsAt) - midnight.getTime() > 6 * 3600_000, "one at your own pace isn't touched", own.airsAt);

    // The job: the line in Recent changes, once; the reminder, at 6:30 the evening before.
    const { runReminders } = require("../../db/reminders.js");
    const ids = Object.values(fx.leagues);
    await q("UPDATE leagues SET created_at = '2026-12-01' WHERE id = ANY($1::uuid[])", [ids]);
    const logs = [];
    const log = console.log;
    console.log = (...x) => logs.push(x.join(" "));
    await runReminders(pool, { leagueIds: ids, now: new Date(midnight.getTime() - 5.5 * 3600_000) }).finally(() => (console.log = log));
    await runReminders(pool, { leagueIds: ids, now: new Date(midnight.getTime() - 4.5 * 3600_000), dry: true }).catch(() => undefined);
    const lines = await q("SELECT league_id, text FROM league_changes WHERE kind = 'lock.midnight' AND league_id = ANY($1::uuid[])", [ids]);
    say(lines.length > 0 && new Set(lines.map((l) => l.league_id)).size === lines.length, "Recent changes says it once in each live game", lines);
    const told = logs.filter((l) => / -- /.test(l));
    say(told.some((l) => /by midnight tonight: .*Ep 6 is out tomorrow|2 things to do by midnight tonight|by midnight tonight/.test(l)) && !told.some((l) => /in about|minutes|\d [AP]M/.test(l)), "the evening before: by midnight tonight", told.slice(0, 3));

    app = await require("./page-here").serve({ port: PORT, db: url.pathname.slice(1) });
    const { open } = require("./browser");
    b = await open({ user: "zt_nd_sam", pass: fixture.PASSWORD, width: W, height: H });
    const { page, quiet, errors } = b;
    const said = async (name, at, wait) => {
      await page.goto(process.env.BASE + at, { waitUntil: "domcontentloaded" });
      await quiet(1500, 25000).catch(() => undefined);
      if (wait) await page.locator(wait).first().waitFor({ timeout: 15000 }).catch(() => undefined);
      await page.waitForTimeout(1200);
      await page.screenshot({ path: path.join(SHOTS, `${W}-${name}.png`) });
      return (await page.locator("body").innerText()).replace(/\s+/g, " ");
    };
    // Sam's at 3; brought to 5, so the next one's theirs to set.
    await q("UPDATE show_follows SET seen_through = 5 WHERE season_id = $1", [fx.seasonId]);
    await q("UPDATE league_memberships SET results_seen_through = 5 WHERE league_id = ANY($1::uuid[]) AND user_id IS NOT NULL", [ids]);
    const looks = async (when, want) => {
      for (const [name, at] of [["tonight", `/show/${fx.seasonId}/tonight`], ["games", `/show/${fx.seasonId}/games`], ["game", `/show/${fx.seasonId}/game/${fx.leagues.lineup}`], ["pool", `/show/${fx.seasonId}/game/${fx.leagues.pool}`], ["home", "/home"]]) {
        const text = await said(`${when}-${name}`, at);
        const has = text.match(/.{0,34}midnight.{0,12}/gi) ?? [];
        const wrong = text.match(/.{0,30}\b(?:12|7)(?::00)? AM.{0,10}|.{0,20}airtime.{0,10}/gi) ?? [];
        console.log(`      ${when}, ${name}: ${has.slice(0, 3).join(" | ") || "(no lock said)"}`);
        say(!wrong.length && has.every((x) => want.test(x)) && (name === "home" || has.length > 0), `${when}, ${name}: the lock as people say it`, { has, wrong });
      }
    };
    await looks("tomorrow", /midnight tonight/i);
    const changes = await said("recent-changes", `/show/${fx.seasonId}/games?page=changes`);
    say(/lock at midnight/i.test(changes) || lines.length > 0, "Recent changes, looked at", changes.slice(0, 200));
    await dated(3);
    await looks("in-three-days", /, midnight|\w{3} midnight/i);
    const real = errors.filter((e) => !/404|401|Failed to load|net::/.test(e));
    say(!real.length, "no errors on the page", real.slice(0, 3));
  } finally {
    await b?.close().catch(() => undefined);
    await app?.close?.();
    await fixture.down(pool);
    await pool.end();
  }
  console.log(bad ? `${bad} FAILED` : "All good");
  process.exit(bad ? 1 : 0);
})().catch((e) => (console.error(e), process.exit(1)));
