// Dev-only check for what Home's week is given (docs/PLAN-new-design.md step 11 part 1; src/lib/server/guide.ts), against the dev server, on
// new-fixture.js's couch ("ZT Survivor 51": alex, riley, jordan and sam; riley follows ZT Traitors 5 openly, jordan privately) plus
// guide-fixture.js (ZT Late Show nightly, which alex and riley watch; ZT Live Now on the air, which alex watches privately; ZT Drop Show, all
// eight episodes at once in two days, which riley and jordan watch; ZT Same Night, alex's, starting with the Traitors).
//   API:
//   - the home read's week per show (when each episode airs and how long, never a title), for your shows and the couch's;
//     a drop's episodes at one moment; a private follow nobody else sees (alex's Live Now; jordan's Traitors);
//   - what somebody hid while this was a TV guide: a couch show (by its season), refused for your own shows (watched or played), bad
//     requests, a TV listing nobody has made a show of, a listing that's a show here hidden as that show, had back by show and by
//     listing, nobody else seeing it.
//   In a real browser at --width (390 by default), as alex: the show on now says so, two starting together with his own first, the
//   drop's one poster. (The rest of the week, the day's whole list, adding and hiding: check-new-listings.js and check-hub-channels.js.)
//   Nothing wider than the screen; no page errors. Screenshots go to <outDir>.
//
//   npm run dev                                                  (in another terminal)
//   node scripts/dev-test/check-home-week.js <outDir> [--width=390] [--keep] [--api]
//
// --api: the API half only. Brings new-fixture.js and guide-fixture.js up and takes them down (--keep leaves them); touches
// zt rows only; refuses a non-local database. Prints PASS/FAIL.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Pool } = require("pg");
const { open, api, BASE } = require("./browser");
const fixture = require("./new-fixture");
const guideFixture = require("./guide-fixture");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-home-week runs against a local database only");

const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--"));
if (!out) throw new Error("usage: check-home-week.js <outDir> [--width=390] [--keep] [--api]");
const width = Number((args.find((a) => a.startsWith("--width=")) || "--width=390").slice(8));
const apiOnly = args.includes("--api");
const PASSWORD = fixture.PASSWORD;

let failures = 0;
function check(ok, what, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

(async () => {
  const pool = new Pool({ connectionString: DB });
  fs.mkdirSync(out, { recursive: true });
  const closers = [];
  try {
    const fx = await fixture.up(pool);
    const gd = await guideFixture.up(pool, fx);
    const { late, live, drop, same } = gd.seasons;
    const sid = fx.seasonId;
    const tsid = fx.traitorsSeasonId;
    await pool.query(`UPDATE shows SET art_url = '/mock/showcase/art/survivor.jpg' WHERE slug = 'zt-nd-survivor'`);
    await pool.query(`UPDATE shows SET art_url = '/mock/showcase/art/traitors.jpg' WHERE slug = 'zt-nd-traitors'`);
    await pool.query(`UPDATE shows SET art_url = '/mock/showcase/art/love-island.jpg' WHERE slug = 'zt-gd-same-night'`);
    const as = {};
    for (const who of ["alex", "riley", "jordan", "casey"]) as[who] = await api({ user: fixture.username(who), pass: PASSWORD });
    const home = async (who) => (await as[who].call("GET", "/api/me/home")).body;
    const hide = (who, body) => as[who].call("POST", "/api/me/guide/hidden", body);
    const rows = async (who) => (await pool.query("SELECT show_id, tvmaze_id, name FROM guide_hidden WHERE user_id = $1 ORDER BY name", [fx.users[who]])).rows;
    const showIdOf = async (seasonId) => (await pool.query("SELECT show_id FROM show_seasons WHERE id = $1", [seasonId])).rows[0].show_id;

    // ---------- the week ----------
    const h = await home("alex");
    const mine = (id) => h.shows.find((s) => s.seasonId === id);
    const theirs = (id) => h.couchShows.find((s) => s.seasonId === id);
    const weeks = [...h.shows, ...h.couchShows].flatMap((s) => s.week ?? []);
    check(weeks.length > 0 && weeks.every((e) => Object.keys(e).sort().join() === "airAt,number,runtimeMin"), "every week entry: when it airs and how long, never a title", JSON.stringify(weeks[0]));
    const liveEp = mine(live)?.week.find((e) => e.number === 3);
    check(!!liveEp && Date.now() - Date.parse(liveEp.airAt) < 15 * 60_000 && liveEp.runtimeMin === 60, "ZT Live Now's Episode 3 started minutes ago (alex watches it)", JSON.stringify(mine(live)?.week));
    const lateWeek = mine(late)?.week ?? [];
    check(lateWeek.length >= 8 && lateWeek.length <= 11, "the nightly Late Show: one a day, a day and a bit back to eight on", String(lateWeek.length));
    const dropWeek = theirs(drop)?.week ?? [];
    check(theirs(drop)?.release === "binge" && dropWeek.length === 8 && dropWeek.every((e) => e.airAt === gd.dropAt), "ZT Drop Show (riley and jordan watch it): all eight at one moment, on alex's couch shows", JSON.stringify(dropWeek.slice(0, 2)));
    check(mine(same)?.week.some((e) => e.number === 4 && e.airAt === gd.traitorsAt) && theirs(tsid)?.week.some((e) => e.airAt === gd.traitorsAt), "ZT Same Night (alex's) and the Traitors (the couch's) start at the same moment");
    check(mine(sid)?.week.some((e) => e.number === 6), "ZT Survivor 51's Episode 6 is this week");
    check(Array.isArray(h.guideHidden) && h.guideHidden.length === 0, "nothing hidden yet");
    const couch = h.couches.find((c) => c.id === fx.couchId);
    check(!couch.members.find((m) => m.name === fixture.username("jordan")).watching.includes(tsid), "jordan watches the Traitors privately: not in what alex sees");
    const rh = await home("riley");
    check(![...rh.shows, ...rh.couchShows].some((s) => s.seasonId === live), "alex watches ZT Live Now privately: nowhere in riley's home");
    check(rh.couches.every((c) => c.members.every((m) => !m.watching.includes(live))), "nor in anyone's watching list");

    // ---------- Hide from guide ----------
    let r = await hide("alex", { seasonId: drop, hidden: true });
    const dropShow = await showIdOf(drop);
    check(r.status === 200 && r.body.hidden.length === 1 && r.body.hidden[0].showId === dropShow && r.body.hidden[0].name === "ZT Drop Show", "alex hides ZT Drop Show (a couch show)", JSON.stringify(r.body));
    check((await home("alex")).guideHidden.length === 1 && (await home("riley")).guideHidden.length === 0, "it's in alex's home read, nobody else's");
    r = await hide("alex", { seasonId: late, hidden: true });
    check(r.status === 409 && /own shows/.test(r.body.error), "his own show (the Late Show, watched) can't be hidden", JSON.stringify(r.body));
    r = await hide("alex", { seasonId: sid, hidden: true });
    check(r.status === 409, "nor one he plays (Survivor)", JSON.stringify(r.body));
    check((await hide("alex", { hidden: true })).status === 400, "which show? 400");
    check((await hide("alex", { seasonId: drop, hidden: "yes" })).status === 400, "hidden must be true or false: 400");
    check((await hide("alex", { seasonId: "nope", hidden: true })).status === 404 && (await hide("alex", { seasonId: crypto.randomUUID(), hidden: true })).status === 404, "a season that isn't here: 404");
    r = await hide("alex", { tvmazeId: 990777, name: "ZT Listing Only", hidden: true });
    check(r.status === 200 && r.body.hidden.some((x) => x.tvmazeId === 990777 && x.showId === null && x.name === "ZT Listing Only"), "a TV listing nobody has made a show of: hidden by its listing", JSON.stringify(r.body));
    check((await hide("alex", { tvmazeId: 990779, hidden: true })).status === 400, "a listing needs its name");
    await pool.query("UPDATE shows SET tvmaze_id = 990778 WHERE id = $1", [dropShow]);
    r = await hide("alex", { tvmazeId: 990778, name: "whatever", hidden: true });
    check(r.status === 200 && r.body.hidden.filter((x) => x.showId === dropShow).length === 1, "a listing that's a show here is that show (no second row)", JSON.stringify(r.body));
    await pool.query("UPDATE shows SET tvmaze_id = NULL WHERE id = $1", [dropShow]);
    r = await hide("alex", { showId: dropShow, hidden: false });
    check(r.status === 200 && !r.body.hidden.some((x) => x.showId === dropShow), "Show again, by the show", JSON.stringify(r.body));
    r = await hide("alex", { tvmazeId: 990777, hidden: false });
    check(r.status === 200 && r.body.hidden.length === 0 && (await rows("alex")).length === 0, "and the listing: nothing hidden");

    if (!apiOnly) {
      const b = await open({ user: fixture.username("alex"), pass: PASSWORD, width, height: 844, motion: "off" });
      closers.push(b.close);
      const pg = b.page;
      await pg.goto(`${BASE}/home`, { waitUntil: "load" });
      await pg.locator("[data-below-week]").waitFor({ timeout: 30_000 });
      await pg.waitForTimeout(900);
      const card = (key) => pg.locator(`[data-guide-card="${key}"]`);
      check(/On now/i.test(await card(`${live}:3`).innerText()), "ZT Live Now: On now", await card(`${live}:3`).innerText());
      const days = await pg.locator("[data-guide-day]").evaluateAll((xs) => xs.map((d) => [...d.querySelectorAll("[data-guide-card]")].map((c) => c.getAttribute("data-guide-card"))));
      const night = days.find((d) => d.includes(`${same}:4`)) ?? [];
      const theirsAt = night.findIndex((k) => k.startsWith(`${tsid}:`));
      check(theirsAt > night.indexOf(`${same}:4`), "ZT Same Night (his) before the Traitors (the couch's), which starts with it", night.join(", "));
      const drops = days.flat().filter((k) => k.startsWith(`${drop}:`));
      check(drops.length === 1 && /All 8 episodes, any time/.test(await card(drops[0]).innerText()), "ZT Drop Show: one poster, All 8 episodes, any time", drops.join(", "));
      await pg.locator('[data-below="week"]').scrollIntoViewIfNeeded();
      await pg.waitForTimeout(400);
      await pg.screenshot({ path: path.join(out, "home-week.png") });
      const over = await pg.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(over <= 1, "nothing wider than the screen", `${over}px`);
      const real = b.errors.filter((e) => !/favicon\.ico/.test(e));
      check(real.length === 0, "no page errors", real.join(" | "));
    }
  } catch (e) {
    console.error(e);
    failures++;
  } finally {
    for (const c of closers) await c().catch(() => {});
    if (!args.includes("--keep")) {
      await guideFixture.down(pool).catch((e) => console.error(e));
      await fixture.down(pool).catch((e) => console.error(e));
    }
    await pool.end();
    console.log(failures ? `\n${failures} FAILED` : "\nall passed");
    process.exitCode = failures ? 1 : 0;
  }
})();
