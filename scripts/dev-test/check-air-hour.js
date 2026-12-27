// Dev-only check of an episode whose listing gives a day and no hour (docs/BACKLOG.md 1097; src/lib/game/day-only.js, src/lib/server/air-hours.ts, said-out.ts; migration 0538), through the clock, over the
// real routes and the real jobs, on story-fixture.js's couch and its made-up hospital comedy put on a streamer's days (two out nine days ago, Episode 3 that day, Episode 4 a week on):
//
//   none     no hour known: at 6 AM, 8 AM, 8:59 PM and 9:01 PM in New York. Nobody's told it's out, offered it, or asked how it went till nine; a live game's moves shut at that midnight; what's said about it
//            is kept from whoever hasn't seen it from then too. Ada, who only watches, says at 8 she's seen it, and for her it's out; Rose, with a game on it, says it's out, and watches it
//   clocks   the same on March 14 and November 7, 2027, when the clocks go forward and back
//   found    our bot's asked once, on its clock (fake-bot.js answers): the hour goes on every episode to come, moves shut and it's out at it; asked again only when its listing moves the days
//   one      it's this episode's alone: the next is asked about once it's been. And nothing said, or no page for it: the evening stands, and it's asked a few times more
//   hand     an hour somebody set on the desk: nothing's asked, and nothing of it moves
//   sports   every sport's season here: its times and where each of them stands, the same as if none of this were here
//   hp       a real season on this copy (--season=<id>, Harry Potter's): Episode 3 is out at the hour a made-up answer finds, and what was out stays where it was
//
//   BASE=http://localhost:3073 SIM_CLOCK_FILE=<path> NODE_OPTIONS="--require <abs>/scripts/dev-test/sim-clock.js" node scripts/dev-test/check-air-hour.js [--only=none,found] [--season=<id>] [--shots=<dir>] [--width=412]
//
// Needs the dev server on BASE running this checkout with the same two variables (its clock is this check's), no bot of its own, and a throwaway database (zt_... or restore_...: db-clock.js moves its clock for
// good). `--shots`: Home and the show's Tonight at eight that morning before the hour's known and after, and Ada's and Rose's once they've said so. Cleans up its own rows.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const Clock = require("./sim-clock");
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const DbClock = require("./db-clock");
const { api, open } = require("./browser");
const fixture = require("./story-fixture");
const Air = require("../../src/lib/game/air-schedule.js");
const StateLogic = require("../../src/lib/game/state-logic.js");

const opt = (k, d = null) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const ONLY = opt("only")?.split(",") ?? null;
const SHOTS = opt("shots");
const FILE = process.env.SIM_CLOCK_FILE;
const root = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src"), "@db": path.join(root, "db"), "next/server": path.join(__dirname, "next-after-stub.js") } });
const NY = "America/New_York";
const MIN = 60_000, DAY = 86_400_000;

let failures = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} ${what}${ok ? "" : `  ${String(typeof detail === "string" ? detail : JSON.stringify(detail)).slice(0, 700)}`}`);
  if (!ok) failures++;
};
const same = (got, want, what) => check(JSON.stringify(got) === JSON.stringify(want), what, `got ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`);
const part = (name) => !ONLY || ONLY.includes(name);
/** An hour of a day on New York's clock (ms). */
const ny = (day, time) => Air.zonedToUtc(day, time, NY).getTime();

async function main() {
  if (!FILE) throw new Error("SIM_CLOCK_FILE: the file the server reads its clock from");
  const { writeListed, keepHours } = jiti("../../src/lib/server/air-hours.ts");
  const { runDueAirHour, airHoursNextAt } = jiti("../../src/lib/server/air-hour-ask.ts");
  const { episodesOf } = jiti("../../src/lib/game/listing.ts");
  const { seasonSchedules, latestAired, latestBegun, upNext } = jiti("../../src/lib/server/schedule.ts");
  const { stampAirTimes } = jiti("../../src/lib/server/air-times.ts");
  const { lookUpsPlan } = jiti("../../src/lib/server/watched-results.ts");
  const { deskSetup } = jiti("../../src/lib/server/desk-setup.ts");
  const { setWhen } = jiti("../../src/lib/server/desk-schedule.ts");
  const { planRuns } = require("../../db/bot-research.js");
  const { runReminders } = require("../../db/reminders.js");
  const appPool = jiti("../../src/lib/server/pool.ts").pool;

  const db = await DbClock.install(process.env.AUTH_DATABASE_URL);
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL, max: 4 });
  const q = async (sql, p) => (await pool.query(sql, p)).rows;
  /** The server, this process and the database, all at one moment. (The server looks at its file once a second.) */
  const at = async (ms) => {
    Clock.share(FILE, ms);
    await db.set(ms);
    await new Promise((r) => setTimeout(r, 1300));
    // (Nobody stays signed in for months.)
    if (fx && Math.abs(ms - signedIn) > 2 * DAY) await signIn();
  };
  let fx = null, signedIn = 0;
  const as = {};
  const signIn = async () => {
    for (const who of ["ada", "rose", "mo"]) as[who] = await api({ user: fixture.username(who), pass: fixture.PASSWORD });
    signedIn = Clock.now();
  };
  const bot = await require("./fake-bot").start({ answer: () => "" });
  const heard = () => bot.asked.length;
  /** `tap`: what's tapped, in turn, before the picture. */
  const shot = async (who, url, name, wait = 6000, tap = []) => {
    if (!SHOTS) return;
    fs.mkdirSync(SHOTS, { recursive: true });
    const p = await open({ user: fixture.username(who), pass: fixture.PASSWORD, width: Number(opt("width", 412)), height: 760 });
    // (The phone's own clock too: what's said is by it.)
    await p.page.clock.setFixedTime(new Date(Clock.now())).catch(() => {});
    await p.page.goto(process.env.BASE + url, { waitUntil: "domcontentloaded" });
    await p.page.waitForTimeout(wait);
    for (const t of tap) {
      await p.page.locator(t).first().click({ timeout: 8000 }).catch((e) => check(false, `${name}: ${t} is there to tap`, e.message.split("\n")[0]));
      await p.page.waitForTimeout(2500);
    }
    if (await p.page.getByText("This page couldn’t load").count()) check(false, `${name}: the page is there`);
    await p.page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
    await p.close();
  };

  try {
    // ---------- sports: before anything ----------
    if (part("sports")) {
      const rows = await q(`SELECT ss.id, s.name FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.kind = 'sport' ORDER BY ss.id`);
      const marked = await q(`SELECT count(*)::int AS n FROM season_episodes e JOIN show_seasons ss ON ss.id = e.season_id JOIN shows s ON s.id = ss.show_id WHERE s.kind = 'sport' AND (e.no_hour OR e.listed_day IS NOT NULL)`);
      same(marked[0].n, 0, `sports: none of ${rows.length} seasons' games is a day with no hour`);
      const ids = rows.map((r) => r.id);
      const now = new Date(Clock.now());
      const all = await seasonSchedules(ids, now);
      const raw = await q(`SELECT season_id, number, to_char(air_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS at FROM season_episodes WHERE season_id = ANY($1::uuid[]) AND air_at IS NOT NULL`, [ids]);
      const off = raw.filter((r) => all.get(r.season_id)?.episodes.find((e) => e.number === r.number)?.airAt !== r.at && all.get(r.season_id)?.episodes.some((e) => e.number === r.number));
      same(off.length, 0, `sports: all ${raw.length} games start when they did, to the millisecond`);
      const apart = ids.filter((id) => latestAired(all.get(id), now) !== latestBegun(all.get(id), now) || all.get(id).episodes.some((e) => e.locksAt));
      same(apart.length, 0, "sports: nothing's sayable sooner than it starts, and no lock of theirs is a midnight");
      const before = JSON.stringify(await q("SELECT season_id, number, air_at, updated_at FROM season_episodes WHERE season_id = ANY($1::uuid[]) ORDER BY 1, 2", [ids]));
      await keepHours(now);
      check(before === JSON.stringify(await q("SELECT season_id, number, air_at, updated_at FROM season_episodes WHERE season_id = ANY($1::uuid[]) ORDER BY 1, 2", [ids])), "sports: the daily job leaves every one alone");
    }

    // ---------- the made-up show ----------
    const start = ny("2026-12-30", "12:00");
    await at(start);
    fx = await fixture.up(pool, { aired: 2 });
    await signIn();
    const S = `/api/seasons/${fx.seasonId}`;
    const ep = (number, day) => ({ id: number, season: 1, number, type: "regular", airdate: day, airtime: "", airstamp: `${day}T12:00:00+00:00`, runtime: 30 });
    /** Its days as a listing gives them, read as the daily job reads them. `day`: Episode 3's. */
    const list = async (day, o = {}) => {
      const raw = [ep(1, Air.addDays(day, -9)), ep(2, Air.addDays(day, -9)), ep(3, day), ep(4, Air.addDays(day, 7))];
      if (o.fresh) {
        await q("DELETE FROM season_episodes WHERE season_id = $1", [fx.seasonId]);
        await q("DELETE FROM season_hours WHERE season_id = $1", [fx.seasonId]);
        await q("DELETE FROM season_outs WHERE season_id = $1", [fx.seasonId]);
        await q("UPDATE show_seasons SET air_time = NULL, times_held_at = NULL, episode_count = 8, premiere_date = $2, finale_date = NULL, status = 'airing', bot_research_on = true, bot_research_since = $3, bot_research_schedule = NULL WHERE id = $1", [
          fx.seasonId, Air.addDays(day, -9), new Date(ny(day, "00:00") - DAY),
        ]);
        for (const who of ["ada", "rose", "mo"]) await q("UPDATE show_follows SET seen_through = 2, keep_up = 'ask' WHERE user_id = $1 AND season_id = $2", [fx.users[who], fx.seasonId]);
      }
      await writeListed(pool, fx.seasonId, episodesOf(raw), new Date(Clock.now()));
    };
    const rowsNow = () => q(`SELECT number AS n, to_char(air_at AT TIME ZONE 'UTC', 'MM-DD HH24:MI') AS at, no_hour AS bare FROM season_episodes WHERE season_id = $1 ORDER BY number`, [fx.seasonId]);
    const show = async (who) => {
      const [space, home, watch] = await Promise.all([as[who].call("GET", `${S}/space?couch=${fx.couchId}`), as[who].call("GET", "/api/me/home"), as[who].call("GET", `${S}/watch?couch=${fx.couchId}`)]);
      const h = (home.body.shows ?? []).find((s) => s.seasonId === fx.seasonId);
      return { out: space.body.schedule?.latestAired, home: h?.latestAired, next: space.body.schedule?.upNext?.number ?? null, sayable: space.body.schedule?.begun ?? null, ask: h?.seenIt ?? null, watch: watch.body.status };
    };
    /** Episode 3 in a game played live, and in one at everybody's own pace: shut or not. */
    const shut = async (ownPace) => {
      const state = { settings: { showId: "zt-st-clinic", wikiSeason: 1, ...(ownPace ? { ownPace: true } : {}) }, players: [], castaways: [], episodes: [{ id: "e3", number: 3 }] };
      await stampAirTimes(pool, state);
      return StateLogic.closedForPlay(state.episodes[0], Clock.now());
    };
    /** What our bot would be sent for about Episode 3 by now: its results, a watcher's look-up, its write-up. */
    const sent = async () => {
      const now = new Date(Clock.now());
      const runs = (await planRuns(pool, { now, seasonId: fx.seasonId })).due.filter((d) => d.episode === 3 && !["trivia", "bingo"].includes(String(d.slot).split("@")[0]));
      const looks = (await lookUpsPlan(now)).due.filter((l) => l.seasonId === fx.seasonId && l.episode === 3);
      return runs.length + looks.length;
    };
    /** What the hourly job would tell anybody on this show now. */
    const told = async () => {
      const lines = [], log = console.log;
      console.log = (...a) => lines.push(a.join(" "));
      try {
        await runReminders(pool, { now: new Date(Clock.now()), dry: true, leagueIds: (await q("SELECT id FROM leagues WHERE couch_id = $1", [fx.couchId])).map((l) => l.id) });
      } finally {
        console.log = log;
      }
      return lines.filter((l) => /Ep 3|Episode 3|episode 3/.test(l));
    };

    /** A whole day of one nobody has said the hour of. */
    const bareDay = async (day, label, shots) => {
      await at(ny(day, "00:00") - 4 * DAY);
      await list(day, { fresh: true });
      same((await rowsNow()).slice(2).map((r) => r.bare), [true, true], `${label}: Episodes 3 and 4 are days with no hour`);
      await at(ny(day, "00:00") - MIN);
      same([await shut(false), await shut(true)], [false, false], `${label}: at 11:59 the night before, everybody's moves are open`);
      for (const [time, out] of [["06:00", false], ["08:00", false], ["20:59", false], ["21:01", true]]) {
        await at(ny(day, time));
        const s = await show("mo");
        same(s, out ? { out: 3, home: 3, next: 4, sayable: null, ask: 3, watch: "aired" } : { out: 2, home: 2, next: 3, sayable: 3, ask: null, watch: "aired" }, `${label}: at ${time} it's ${out ? "out" : "not said to be out, and Mo may say he's seen it"}`);
        same([await shut(false), await shut(true)], [true, out], `${label}: at ${time} a live game's moves are shut (from midnight), and at your own pace nothing is by the clock till it's out`);
        const [runs, words] = [await sent(), await told()];
        check(out || runs === 0, `${label}: at ${time} our bot isn't sent for its results`, runs);
        check(out || !words.some((w) => /is out/.test(w)), `${label}: at ${time} nobody's told it's out`, words);
        if (time === "08:00" && shots && SHOTS) {
          await shot("mo", `/show/${fx.seasonId}/tonight`, `${shots}-tonight-unknown`);
          await shot("mo", "/home", `${shots}-home-unknown`);
          await shot("rose", `/show/${fx.seasonId}/tonight`, `${shots}-tonight-seen-it-asked`, 6000, ["[data-out-already]"]);
          await shot("rose", `/show/${fx.seasonId}/tonight`, `${shots}-tonight-seen-it`, 6000, ["[data-out-already]", "[data-watched-yes]"]);
          same((await q("SELECT seen_through FROM show_follows WHERE user_id = $1 AND season_id = $2", [fx.users.rose, fx.seasonId]))[0].seen_through, 3, "Rose, only watching, taps I've seen it, and she's on Episode 3");
        }
      }
      const { due } = await planRuns(pool, { now: new Date(ny(day, "21:00") + 40 * MIN), seasonId: fx.seasonId });
      check(due.some((d) => d.episode === 3 && String(d.slot).startsWith("quick")), `${label}: and it is once it's been on`, due.map((d) => [d.episode, d.slot]));
    };

    if (part("none")) {
      const day = "2027-01-03";
      await bareDay(day, "no hour", "madeup");
      // The same morning again, with people who've found it there.
      await at(ny(day, "00:00") - 4 * DAY);
      await list(day, { fresh: true });
      const SPEC = { spec: 1, span: { from: 1, to: null }, get: { by: "none" }, score: { by: "answers" }, rank: { by: "total" }, ask: [{ id: "see", ask: "What happens next?", answer: "see", settle: { by: "see" }, asked: "each", closes: "start", points: 1 }] };
      const made = await as.rose.call("POST", `${S}/start?couch=${fx.couchId}`, { spec: SPEC, name: "What happens next?", tell: false });
      const L = made.body.leagueId;
      check(made.status === 200 && L, "Rose has a game of What happens next?", made);
      await as.mo.call("POST", `/api/couches/${fx.couchId}/games/${L}`, { action: "join", start: 1 });
      for (const n of [1, 2]) for (const who of ["rose", "mo"]) await as[who].call("POST", `${S}/reveal`, { episode: n, couch: fx.couchId });
      await at(ny(day, "00:00") - 60 * MIN);
      const early = await as.rose.call("POST", `${S}/out`, { episode: 3, out: true });
      same(early.status, 409, "the night before, nobody can say it's out");
      await at(ny(day, "08:00"));
      const fold = async (who) => (await as[who].call("GET", `${S}/talk?couch=${fx.couchId}`)).body;
      // Ada watched it over breakfast.
      const seen = await as.ada.call("PUT", `/api/me/follows/${fx.seasonId}`, { seenThrough: 3 });
      same([seen.status, seen.body.seenThrough], [200, 3], "Ada says she's seen it at 8 in the morning");
      const ada = await show("ada"), mo = await show("mo");
      same([ada.out, ada.home, ada.next, ada.sayable], [3, 3, 4, null], "for her it's out: what's next is Episode 4");
      same([mo.out, mo.home, mo.next, mo.sayable], [2, 2, 3, 3], "for Mo nothing's changed");
      const people = (await as.ada.call("GET", `${S}/episodes?couch=${fx.couchId}`)).body.episodes?.find((e) => e.number === 3);
      check(people?.watched === true, "it's on her Episodes, watched", people);
      const line = await as.ada.call("POST", `${S}/chat?couch=${fx.couchId}`, { text: "ZT the ending!" });
      check(line.status < 300, "she says something about it", line);
      const chat = JSON.stringify((await as.mo.call("GET", `${S}/chat?couch=${fx.couchId}`)).body);
      check(!chat.includes("ZT the ending!") && !JSON.stringify(await fold("mo")).includes("ZT the ending!"), "and it's kept from Mo, hours before anybody says it's out", chat);
      // Mo starts the watch along with his TV: it's out for him from then.
      const on = await as.mo.call("POST", `${S}/watch/3/session?couch=${fx.couchId}`, { at: 0, mode: "stream", running: true });
      same([on.status, (await show("mo")).out], [200, 3], "Mo starts watching along at 8 in the morning, and for him it's out");
      const spoke = await as.mo.call("POST", `${S}/watch/3?couch=${fx.couchId}`, { at: 45 * MIN, kind: "text", text: "ZT that door" });
      check(spoke.status < 300, "and can say something 45 minutes in, whatever our clock would have made of it", spoke);
      await as.mo.call("POST", `${S}/watch/3/session?couch=${fx.couchId}`, { at: 45 * MIN, mode: "stream", leave: true });
      await as.mo.call("POST", `${S}/out`, { episode: 3, out: false });
      // Rose has a game on it.
      const r0 = await show("rose");
      same([r0.out, r0.sayable], [2, 3], "Rose, with a game on it, may say it's out");
      // (A game at her own pace: the episode of it that's hers to reveal, or null.)
      const mine = async () => ((c) => (c && c.latest >= c.week ? c.week : null))((await as.rose.call("GET", `${S}/games?couch=${fx.couchId}`)).body.games?.find((g) => g.leagueId === L)?.catchUp);
      const before = await mine();
      const said = await as.rose.call("POST", `${S}/out`, { episode: 3, out: true });
      same(said.body, { episode: 3, out: true }, "she does");
      const r1 = await show("rose");
      same([r1.out, r1.next, before, await mine()], [3, 4, null, 3], "for her it's out, and hers to watch and to say she's seen");
      const back = await as.rose.call("POST", `${S}/out`, { episode: 3, out: false });
      same([back.status, (await show("rose")).out, await mine()], [200, 2, null], "taken back, it's as it was");
      await as.rose.call("POST", `${S}/out`, { episode: 3, out: true });
      const done = await as.rose.call("POST", `${S}/reveal`, { episode: 3, couch: fx.couchId });
      check(done.status === 200, "she's seen it", done);
      same((await as.rose.call("GET", `${S}/space?couch=${fx.couchId}`)).body.you.seenThrough, 3, "and she's on Episode 3");
      check((await sent()) === 0 && !(await told()).some((w) => /is out/.test(w)), "our bot isn't sent, and nobody's told, on anybody's word");
      if (SHOTS) {
        await shot("ada", `/show/${fx.seasonId}/tonight`, "madeup-tonight-ada-has-seen-it");
        await q("DELETE FROM season_outs WHERE season_id = $1", [fx.seasonId]);
        await shot("mo", `/show/${fx.seasonId}/tonight`, "madeup-tonight-with-a-game");
        await shot("mo", `/show/${fx.seasonId}/tonight`, "madeup-tonight-its-out", 6000, ["[data-out-already]"]);
        same((await show("mo")).out, 3, "Mo taps It's out already, and for him it is");
      }
      await q("DELETE FROM leagues WHERE id = $1", [L]);
    }
    if (part("clocks")) for (const [day, label] of [["2027-03-14", "the clocks go forward"], ["2027-11-07", "the clocks go back"]]) await bareDay(day, label);

    const answers = (over = {}) => (bot.answer = (prompt) => JSON.stringify({ date: /on \w+, (\w+ \d+, \d{4})/.test(prompt) ? new Date(`${/on \w+, (\w+ \d+, \d{4})/.exec(prompt)[1]} 12:00 UTC`).toISOString().slice(0, 10) : "", time: "20:00", every: true, page: "https://press.example.com/zt", says: "New episodes at 8:00 p.m. ET", ...over }));
    // (Only this season's: a copy may have others waiting for theirs.)
    const others = async (f) => {
      await q("UPDATE show_seasons SET release = 'binge' WHERE id <> $1 AND id IS DISTINCT FROM $2::uuid", [fx.seasonId, opt("season")]);
      await q("UPDATE show_follows SET following = false WHERE season_id <> $1", [fx.seasonId]);
      return f();
    };
    const ask = () => runDueAirHour({ bot: bot.url, budgetMs: 200_000, now: new Date(Clock.now()) });

    if (part("found")) {
      const day = "2027-02-07";
      await at(ny(day, "00:00") - 40 * DAY);
      await list(day, { fresh: true });
      answers();
      await others(async () => {
        const n0 = heard();
        same(await ask(), null, "found: forty days off, it isn't asked yet");
        const next = await airHoursNextAt(new Date(Clock.now()));
        same(next?.getTime(), ny(Air.addDays(day, -9), "00:00") - 30 * DAY, "found: it is a month before the first of them");
        await at(ny(day, "00:00") - 5 * DAY);
        const r = await ask();
        same([r?.placed, heard() - n0], [2, 1], "found: asked once, and it's on both episodes to come");
        same((await rowsNow()).slice(2).map((x) => [x.at, x.bare]), [["02-08 01:00", false], ["02-15 01:00", false]], "found: 8 PM Eastern, each of them");
        same([await ask(), heard() - n0], [null, 1], "found: and never again");
        await list(day);
        same((await rowsNow()).slice(2).map((x) => [x.at, x.bare]), [["02-08 01:00", false], ["02-15 01:00", false]], "found: the listing read again leaves it there");
        const s5 = (await seasonSchedules([fx.seasonId], new Date(Clock.now()))).get(fx.seasonId).episodes.find((e) => e.number === 5);
        same(s5.airAt, "2027-02-22T01:00:00.000Z", "found: one it hasn't dated yet is at that hour too");
        const setup = await deskSetup(fx.seasonId, new Date(Clock.now()));
        check(/8:00 PM/.test(setup.rows.when), "found: the desk says it", setup.rows.when);
        for (const [time, out] of [["06:00", false], ["08:00", false], ["19:59", false], ["20:01", true]]) {
          await at(ny(day, time));
          const s = await show("mo");
          // (On now for its half hour: what's next is it.)
          same([s.out, s.sayable, await shut(false)], out ? [3, null, true] : [2, null, false], `found: at ${time} it's ${out ? "out, and a live game's moves are shut" : "still to come, nobody can say otherwise, and moves are open"}`);
          check((await sent()) === 0, `found: at ${time} our bot isn't sent for its results`);
          if (time === "08:00") {
            await shot("mo", `/show/${fx.seasonId}/tonight`, "madeup-tonight-known");
            await shot("mo", "/home", "madeup-home-known");
          }
        }
        // Its days move: asked again, and the evening till it's answered.
        await at(ny(day, "00:00") + 2 * DAY);
        await writeListed(pool, fx.seasonId, episodesOf([ep(1, Air.addDays(day, -9)), ep(2, Air.addDays(day, -9)), ep(3, day), ep(4, Air.addDays(day, 14)), ep(5, Air.addDays(day, 21))]), new Date(Clock.now()));
        const moved = await rowsNow();
        same(moved.slice(2).map((x) => [x.at, x.bare]), [["02-08 01:00", false], ["02-22 02:00", true], ["03-01 02:00", true]], "found: its days moved, what's to come is a day again, and what's been stays");
        same((await q("SELECT air_time FROM show_seasons WHERE id = $1", [fx.seasonId]))[0].air_time, null, "found: nor does the season keep an hour that was ours");
        const m = await ask();
        same([m?.placed, heard() - n0], [2, 2], "found: asked once more, and found again");
      });
    }

    if (part("one")) {
      const day = "2027-04-04";
      await at(ny(day, "00:00") - 5 * DAY);
      await list(day, { fresh: true });
      await others(async () => {
        answers({ time: null });
        const n0 = heard();
        same([(await ask())?.placed, await ask(), heard() - n0], [null, null, 1], "one: nothing said yet, and it isn't asked again that day");
        same((await rowsNow())[2].bare, true, "one: the evening stands");
        await at(ny(day, "00:00") - 2 * DAY + 60 * MIN);
        answers({ page: "" });
        same([(await ask())?.placed, heard() - n0], [null, 2], "one: three days on it's asked again, and an hour with no page isn't one");
        const why = (await q("SELECT message, tries FROM season_hours WHERE season_id = $1", [fx.seasonId]))[0];
        check(/no page/.test(why.message) && why.tries === 2, "one: why is kept", why);
        await q("UPDATE season_hours SET ask_at = now() - interval '1 minute' WHERE season_id = $1", [fx.seasonId]);
        answers({ every: false, time: "21:30", says: "Episode 3 premieres at 9:30 PM ET" });
        same((await ask())?.placed, 1, "one: this one's alone");
        same((await rowsNow()).slice(2).map((x) => [x.at, x.bare]), [["04-05 01:30", false], ["04-12 01:00", true]], "one: 9:30 for Episode 3, and Episode 4 still a day");
        same(await ask(), null, "one: the next isn't asked about till this one's been");
        await at(ny(day, "22:30"));
        answers();
        same([(await ask())?.placed, (await rowsNow())[3].at], [1, "04-12 00:00"], "one: then it is");
      });
    }

    if (part("hand")) {
      const day = "2027-05-02";
      await at(ny(day, "00:00") - 5 * DAY);
      await list(day, { fresh: true });
      await others(async () => {
        answers();
        const n0 = heard();
        await setWhen({ id: fx.users.ada, name: "Ada" }, fx.seasonId, { how: "weekly", premiere: Air.addDays(day, -14), time: "19:30", tz: NY }, false, new Date(Clock.now()));
        same([await ask(), heard() - n0], [null, 0], "by hand: nothing's asked");
        await list(day);
        await keepHours(new Date(Clock.now()));
        const sch = (await seasonSchedules([fx.seasonId], new Date(Clock.now()))).get(fx.seasonId);
        same(sch.episodes[2].airAt, "2027-05-02T23:30:00.000Z", "by hand: 7:30 PM, whatever the listing and the job say");
        for (const [time, out] of [["06:00", false], ["08:00", false], ["19:29", false], ["19:31", true]]) {
          await at(ny(day, time));
          const s = await show("mo");
          same([s.out, s.sayable, await shut(false)], out ? [3, null, true] : [2, null, false], `by hand: at ${time} it's ${out ? "out" : "still to come"}, and its moves shut with it`);
        }
      });
    }

    // ---------- a real season ----------
    if (part("hp") && opt("season")) {
      const id = opt("season");
      const of = () => q(`SELECT number AS n, to_char(air_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI') AS at, no_hour AS bare FROM season_episodes WHERE season_id = $1 ORDER BY number`, [id]);
      await at(ny("2026-12-27", "10:00"));
      const was = await of();
      console.log("     as it is:", was.map((r) => `${r.n} ${r.at}${r.bare ? " (no hour)" : ""}`).join(", "));
      same([was[0].at, was[1].at, was[2].at], ["2026-12-25 12:00", "2026-12-25 12:00", "2027-01-04 02:00"], "the real one: its first two where they were, Episode 3 that evening");
      await q("DELETE FROM season_hours WHERE season_id = $1", [id]);
      // Its people here for the pictures: the fixture's, up to Episode 2.
      for (const who of ["ada", "mo"]) await q("INSERT INTO show_follows (user_id, season_id, seen_through, following, keep_up) VALUES ($1, $2, 2, true, 'ask') ON CONFLICT (user_id, season_id) DO UPDATE SET seen_through = 2, following = true", [fx.users[who], id]);
      await q("UPDATE show_follows SET following = false WHERE season_id <> $1", [id]);
      await shot("mo", `/show/${id}/tonight`, "hp-tonight-unknown", 9000);
      await shot("mo", `/home?show=${id}`, "hp-home-unknown", 9000);
      const say = async (time) => {
        await at(ny("2027-01-03", time));
        const now = new Date(Clock.now()), sch = (await seasonSchedules([id], now)).get(id);
        return [latestAired(sch, now), upNext(sch, now)?.number];
      };
      await at(ny("2027-01-03", "08:00"));
      await shot("mo", `/show/${id}/tonight`, "hp-tonight-unknown-that-morning", 9000);
      await shot("mo", `/home?show=${id}`, "hp-home-unknown-that-morning", 9000);
      same([await say("08:00"), await say("20:59"), await say("21:01")], [[2, 3], [2, 3], [3, 4]], "the real one, no hour known: out at nine");
      await at(ny("2026-12-27", "10:00"));
      answers({ time: "20:00", says: "New episodes debut Sundays at 8 PM ET" });
      same((await ask())?.placed, 6, "the real one: a made-up answer puts 8 PM on all six to come");
      const now = await of();
      console.log("     after:   ", now.map((r) => `${r.n} ${r.at}${r.bare ? " (no hour)" : ""}`).join(", "));
      same([now.slice(0, 2), now[2]], [was.slice(0, 2), { n: 3, at: "2027-01-04 01:00", bare: false }], "the real one: Episode 3 at 8 PM Eastern, and what was out hasn't moved");
      await shot("mo", `/show/${id}/tonight`, "hp-tonight-known", 9000);
      await shot("mo", `/home?show=${id}`, "hp-home-known", 9000);
      same([await say("19:59"), await say("20:01")], [[2, 3], [3, 3]], "the real one: out, and on, at eight");
      await at(ny("2027-01-03", "08:00"));
      await shot("mo", `/show/${id}/tonight`, "hp-tonight-known-that-morning", 9000);
      await shot("mo", `/home?show=${id}`, "hp-home-known-that-morning", 9000);
    }
  } finally {
    await fixture.down(pool).catch((e) => console.error("down:", e.message));
    await bot.close?.();
    fs.writeFileSync(FILE, "");
    await db.end();
    await pool.end();
    await appPool.end().catch(() => {});
  }
  console.log(failures ? `${failures} failed` : "all of it");
  process.exitCode = failures ? 1 : 0;
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
