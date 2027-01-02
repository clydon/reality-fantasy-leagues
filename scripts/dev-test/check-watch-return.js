// Dev-only check for the watch along's way back (the user, 2026-12-02: "If I started the watch along I need a quick return button in
// the app"; docs/design-round/watch-along-one-spec.md, "Coming back to it"): show/watch-return.tsx's bar, Tonight's and Home's own button, and
// what's asked as you come back to it. On new-fixture.js's couch, as riley on the ZT Traitors (a show she only watches, through Episode 2: no games,
// so nothing locks), in a real browser at --width (390 by default):
//   - started and set to 5:00, closed: Tonight's big button is Watch Episode 3 with its clock, yellow, with no bar over it (BACKLOG 1147);
//     on the show's other tabs and the hub, the bar (running, Ep 3, its clock), above the tab bar, nothing wider than the screen;
//   - back within two minutes, by any of them or by its address: straight back in, no Start, the clock on through the time away;
//   - left eight minutes: the bar stands where she left off; back in, the talk waits and she says which: back to there, or now;
//   - left forty: all of it's covered till she says; Back to it goes on from there;
//   - paused, closed: everything says Paused; back in, the clock where she paused it, however long ago;
//   - X lets the bar go (and it stays gone on a reload); its end had, the way back's gone; one nobody's been back to for two days isn't offered;
//   - as alex on ZT Survivor with Episode 6 put on air 30 minutes ago (he plays it, his moves still open: starting locks them): the
//     lock list on the first Start, none once he's started and comes back, live still. The airing is put back after.
// Screenshots go to <outDir>.
//
//   node scripts/dev-test/check-watch-return.js <outDir> [--width=390] [--keep]
//
// Needs the local database and the dev server (BASE, http://localhost:3000 by default) running this checkout. Makes the fixture
// (new-fixture.js up) and takes it away after (down) unless --keep.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const fixture = require("./new-fixture");
const along = require("./show-where");

const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--"));
if (!out) throw new Error("usage: check-watch-return.js <outDir> [--width=390] [--keep]");
const width = Number((args.find((a) => a.startsWith("--width=")) || "--width=390").slice(8));
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-watch-return runs against a local database only");

let failed = 0;
const check = (ok, what, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"} ${what}${!ok && detail ? ` (${detail})` : ""}`);
};

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const pool = new Pool({ connectionString: DB });
  const fx = await fixture.up(pool);
  const tsid = fx.traitorsSeasonId;
  const { rows: aired } = await pool.query("SELECT premiere_date::text AS premiere_date, air_time::text AS air_time FROM show_seasons WHERE id = $1", [fx.seasonId]);
  let b = null;
  try {
    b = await open({ user: fixture.username("riley"), pass: fixture.PASSWORD, width, height: 844, motion: "off" });
    const pg = b.page;
    await pg.emulateMedia({ reducedMotion: "reduce" });
    let n = 0;
    const shot = async (name) => {
      await pg.waitForTimeout(500);
      await pg.screenshot({ path: path.join(out, `${String(++n).padStart(2, "0")}-${name}.png`) });
    };
    const layer = "[data-watch-along]";
    const bar = pg.locator('[data-watch-return="3"]');
    const rejoin = pg.locator('[data-watch-rejoin="3"]');
    /** The show's Episodes: a page with the bar and no button of its own as big as Tonight's. */
    const elsewhere = async () => {
      await pg.goto(`${BASE}/show/${tsid}/episodes`, { waitUntil: "load" });
      await bar.waitFor({ timeout: 20_000 });
    };
    const clockOf = async () => Number(await pg.locator("[data-watch-clock]").getAttribute("data-watch-clock"));
    const close = async () => {
      await pg.locator(`${layer} button[aria-label="Leave the watch along"]`).first().click();
      await pg.locator(layer).waitFor({ state: "detached", timeout: 10_000 });
    };
    const wide = async (what) => {
      const over = await pg.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(over <= 1, `${what}: nothing wider than the screen`, `${over}px`);
    };

    // Start Episode 3 and set it to 5:00.
    await pg.goto(`${BASE}/show/${tsid}/tonight`, { waitUntil: "load" });
    const card = pg.locator('[data-start-go="3"]');
    await card.waitFor({ timeout: 30_000 });
    check((await bar.count()) === 0, "before starting: no return bar");
    await card.click();
    await along.start(pg, { copy: "ads" });
    await along.set(pg, "5:00");
    await pg.waitForTimeout(600);
    check((await bar.count()) === 0, "inside the watch along: no return bar");

    // Out to Tonight: its button, and no bar over it.
    await close();
    check(await rejoin.waitFor({ timeout: 8000 }).then(() => true, () => false), "closed: Tonight's button is the way back in");
    check(/Watch Episode 3/i.test(await rejoin.innerText()) && /5:0\d/.test(await rejoin.innerText()) && (await rejoin.getAttribute("data-start-yellow")) === "true", "Watch Episode 3, at 5:0x, the yellow", (await rejoin.innerText()).replace(/\n/g, " | "));
    await pg.waitForTimeout(5000);
    check((await bar.count()) === 0, "and no bar over it");
    await wide("Tonight with the way back in");
    await shot("back-tonight");
    await rejoin.click();
    await pg.locator(layer).waitFor({ timeout: 20_000 });
    await pg.waitForTimeout(800);
    check((await pg.locator("[data-watch-start]").count()) === 0 && (await clockOf()) >= 305, "a tap: straight back in, nothing asked", `at ${await clockOf()}s`);
    await close();
    // Anywhere else: the bar, running.
    await elsewhere();
    const text = await bar.innerText();
    check((await bar.getAttribute("data-watch-return-state")) === "running" && /Watching along/.test(text) && /Ep 3/.test(text) && /5:\d\d/.test(text), "it says Watching along, Ep 3, at 5:xx, running", text.replace(/\n/g, " | "));
    const box = await bar.boundingBox();
    const tabs = await pg.locator(".nd-tabbar").first().boundingBox();
    check(!!box && !!tabs && box.y + box.height <= tabs.y + 0.5, "it sits above the tab bar", JSON.stringify({ box, tabs }));
    await wide("Episodes with the bar");
    await shot("bar-episodes");
    await pg.waitForTimeout(1500);
    check((await bar.innerText()) !== text, "its clock moves on", await bar.innerText());
    await pg.goto(`${BASE}/`, { waitUntil: "load" });
    check(await bar.waitFor({ timeout: 15_000 }).then(() => true, () => false), "on the hub too");
    // Home's own button on that show says what Tonight's does, and goes straight in the same way.
    const homes = async () => {
      await pg.goto(`${BASE}/home`, { waitUntil: "load" });
      await pg.locator(`[data-tile="${tsid}"]`).waitFor({ timeout: 30_000 });
      if (!(await pg.locator(`[data-tile="${tsid}"][aria-current]`).count())) await pg.locator(`[data-tile="${tsid}"]`).click();
      const b = pg.locator('[data-channel] [data-watch-rejoin="3"]:visible').first();
      await b.waitFor({ timeout: 15_000 }).catch(() => {});
      await pg.waitForTimeout(1000);
      return b;
    };
    const hb = await homes();
    const onHome = (await hb.count()) ? (await hb.innerText()).replace(/\n/g, " | ") : "(none)";
    check(/Watch Episode 3/i.test(onHome) && /\d:\d\d/.test(onHome) && !/Paused/.test(onHome), "Home's big button: Watch Episode 3, with its clock", onHome);
    await wide("Home with the way back in");
    await shot("bar-hub");
    await hb.click();
    await pg.locator(layer).waitFor({ timeout: 20_000 });
    await pg.waitForTimeout(800);
    check((await pg.locator("[data-watch-start]").count()) === 0, "from Home: straight back in, nothing asked");

    // By its address, and by the bar: the same.
    const asked = () => pg.goto(`${BASE}/show/${tsid}/tonight?page=watch&ep=3`, { waitUntil: "load" });
    const inside = async () => {
      await pg.locator(layer).waitFor({ timeout: 20_000 });
      await pg.waitForTimeout(1200);
    };
    await asked();
    await inside();
    check((await pg.locator("[data-watch-start], [data-gone], [data-away]").count()) === 0 && (await clockOf()) >= 305, "by its address, a moment later: straight back in, nothing asked", `at ${await clockOf()}s`);
    await close();
    await elsewhere();
    await bar.locator("[data-watch-return-open]").click();
    await inside();
    check((await pg.locator("[data-watch-start]").count()) === 0 && (await clockOf()) >= 305, "by the bar: straight back in, no Start, the clock on through the time away", `at ${await clockOf()}s`);

    /** As if she'd left it this many minutes ago, at 5:00, its clock running (or stopped). */
    const left = (min, running = true) =>
      pg.evaluate(([sid, ago, runs]) => {
        const then = Date.now() - ago * 60_000, at = 300_000;
        for (const [k, more] of [["gys-watching", {}], [`gys-watch:${sid}:3`, {}]]) {
          const v = JSON.parse(localStorage.getItem(k));
          localStorage.setItem(k, JSON.stringify({ ...v, ...more, at, savedAt: then, clock: { at, since: runs ? then : null }, ...(v.spot && { spot: { told: at, taps: [], back: 0, soon: 0, slowed: 0, still: 0 } }) }));
        }
        window.dispatchEvent(new Event("gys-watching"));
      }, [tsid, min, running]);
    const away = async (min, running = true) => {
      await close();
      await pg.goto(`${BASE}/show/${tsid}/episodes`, { waitUntil: "load" });
      await pg.waitForTimeout(800);
      await left(min, running);
      await bar.waitFor({ timeout: 10_000 });
      await pg.waitForTimeout(1200);
    };
    // Eight minutes: the talk waits where she left it.
    await away(8);
    check((await bar.getAttribute("data-watch-return-state")) === "left" && /Where you left off/.test(await bar.innerText()) && /5:00/.test(await bar.innerText()), "left eight minutes: the bar's where she left off", (await bar.innerText()).replace(/\n/g, " | "));
    await shot("bar-left");
    await bar.locator("[data-watch-return-open]").click();
    await inside();
    check((await pg.locator("[data-gone]").count()) === 1 && !(await pg.locator("[data-away]").count()), "back in: it asks, over the talk, where she is");
    const ways = await pg.locator("[data-gone-to]").allInnerTexts();
    check(/Back to 5:00/.test(ways[0]) && /1[23]:\d\d/.test(ways[1]), "back to 5:00, or now", ways.join(" | "));
    await wide("Back after eight minutes");
    await shot("gone");
    await pg.locator('[data-gone-to="back"]').click();
    await pg.waitForTimeout(800);
    check((await clockOf()) >= 300 && (await clockOf()) < 306 && !(await pg.locator("[data-gone]").count()), "Back to 5:00: on from there", `at ${await clockOf()}s`);
    await away(8);
    await bar.locator("[data-watch-return-open]").click();
    await inside();
    await pg.locator('[data-gone-to="now"]').click();
    await pg.waitForTimeout(800);
    check((await clockOf()) >= 300 + 8 * 60 - 5, "now: on from where the clock's got to", `at ${await clockOf()}s`);
    // Forty: she may have slept.
    await away(40);
    await bar.locator("[data-watch-return-open]").click();
    await inside();
    check((await pg.locator("[data-away]").count()) === 1 && !(await pg.locator("[data-talk], [data-wa-chip]").filter({ visible: true }).count()), "left forty: all of it's covered");
    check(/5:00/.test(await pg.locator("[data-last]").innerText()), "where she was last is on it", await pg.locator("[data-last]").innerText());
    await wide("Back after forty minutes");
    await shot("away");
    await pg.locator("[data-back-to]").click();
    await pg.waitForTimeout(1000);
    check((await clockOf()) >= 300 && (await clockOf()) < 306 && !(await pg.locator("[data-away]").count()), "Back to 5:00: there", `at ${await clockOf()}s`);
    check((await pg.locator("[data-stopped]").count()) === 1, "and it waits for her there: the top's yellow till she says go");

    // Paused, out, back: where she paused it.
    await along.go(pg);
    await along.pause(pg);
    const paused = await clockOf();
    await close();
    check(await rejoin.waitFor({ timeout: 8000 }).then(async () => /Paused at/.test(await rejoin.innerText()), () => false), "paused and closed: the button says where it's paused");
    await elsewhere();
    check((await bar.getAttribute("data-watch-return-state")) === "paused" && /paused/i.test(await bar.innerText()), "paused and closed: the bar says Paused", await bar.innerText());
    const hp = await homes();
    check((await hp.count()) === 1 && /Paused at \d+:\d\d/.test(await hp.innerText()), "and so does Home's button", (await hp.count()) ? (await hp.innerText()).replace(/\n/g, " | ") : "(none)");
    await shot("bar-paused");
    await pg.waitForTimeout(2000);
    await bar.locator("[data-watch-return-open]").click();
    await pg.locator(layer).waitFor({ timeout: 20_000 });
    await pg.waitForTimeout(1200);
    check((await clockOf()) === paused && (await pg.locator("[data-watch-start]").count()) === 0, "back in: where she paused it, still paused", `${paused} → ${await clockOf()}`);
    await away(200, false);
    await bar.locator("[data-watch-return-open]").click();
    await inside();
    check((await clockOf()) === paused && (await pg.locator("[data-stopped]").count()) === 1 && !(await pg.locator("[data-away], [data-gone]").count()), "paused, and back three hours on: where she paused it, nothing asked", `at ${await clockOf()}s`);

    // X lets the bar go, and it stays gone.
    await close();
    await elsewhere();
    await bar.locator("[data-watch-return-drop]").click();
    check(await bar.waitFor({ state: "detached", timeout: 3000 }).then(() => true, () => false), "X: the bar goes");
    await pg.reload({ waitUntil: "load" });
    await pg.waitForTimeout(1500);
    check((await bar.count()) === 0, "and stays gone on a reload");

    // Its end, by the clock; then out by the one button.
    await asked();
    await inside();
    await along.over(pg);
    await shot("ended");
    await pg.locator("[data-results]").click();
    await pg.waitForTimeout(1500);
    await pg.goto(`${BASE}/show/${tsid}/tonight`, { waitUntil: "load" });
    await card.waitFor({ timeout: 30_000 });
    await pg.waitForTimeout(800);
    check((await bar.count()) === 0, "its end had: no return bar");

    // One nobody's been back to for two days isn't offered.
    await pg.evaluate((sid) => {
      const t = Date.now() - 48 * 3_600_000;
      localStorage.setItem("gys-watching", JSON.stringify({ seasonId: sid, episode: 3, planId: null, clock: { at: 0, since: t }, at: 60_000, runtimeMs: 3_600_000, tag: "Ep 3", show: { name: "x", artUrl: null }, savedAt: t }));
      window.dispatchEvent(new Event("gys-watching"));
    }, tsid);
    // (On Tonight the bar waits a moment for its button before it looks.)
    await pg.waitForTimeout(6000);
    check((await bar.count()) === 0 && (await pg.evaluate(() => localStorage.getItem("gys-watching"))) === null, "two days on: not offered, and let go");

    const errs = b.errors.filter((x) => !/Failed to load resource/.test(x));
    check(errs.length === 0, "no page errors", errs.join(" | "));
    await b.close();
    b = null;

    // alex, who plays it, on the night: the lock list before he starts, none once he has.
    await pool.query(
      `UPDATE show_seasons SET premiere_date = ((now() AT TIME ZONE air_tz) - interval '30 minutes')::date - 35, air_time = ((now() AT TIME ZONE air_tz) - interval '30 minutes')::time WHERE id = $1`,
      [fx.seasonId]
    );
    b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width, height: 844, motion: "off" });
    const sp = b.page;
    await sp.goto(`${BASE}/show/${fx.seasonId}/tonight`, { waitUntil: "load" });
    const scard = sp.locator('[data-start-go="6"]');
    await scard.waitFor({ timeout: 30_000 });
    await scard.click();
    await sp.locator('[data-watch-start="start"]').waitFor({ timeout: 20_000 });
    await sp.locator("[data-lock]").first().waitFor({ timeout: 15_000 }).catch(() => {});
    const before = await sp.locator("[data-lock]").count();
    check(before > 0, "alex's first Start on the night: the games that lock", `${before}`);
    await sp.screenshot({ path: path.join(out, "alex-start.png") });
    check((await sp.locator('[data-start="join-live"]').count()) === 1 && (await sp.locator('[data-copy="live"]').getAttribute("aria-checked")) === "true", "on air: the yellow's Watch live");
    await along.start(sp);
    await sp.waitForTimeout(6500);
    await sp.locator(`${layer} button[aria-label="Leave the watch along"]`).first().click();
    await sp.locator(layer).waitFor({ state: "detached", timeout: 10_000 });
    await sp.goto(`${BASE}/show/${fx.seasonId}/tonight?page=watch&ep=6`, { waitUntil: "load" });
    await sp.locator("[data-watch-head]").waitFor({ timeout: 20_000 });
    await sp.waitForTimeout(2500);
    check((await sp.locator("[data-lock], [data-watch-start]").count()) === 0 && /live/i.test(await sp.locator("[data-clock]").innerText()), "back in after starting: live still, nothing asked and no lock list", await sp.locator("[data-clock]").innerText().catch(() => ""));
    await sp.screenshot({ path: path.join(out, "alex-back.png") });
    const serrs = b.errors.filter((x) => !/Failed to load resource/.test(x));
    check(serrs.length === 0, "alex: no page errors", serrs.join(" | "));
  } finally {
    if (b) await b.close();
    await pool.query("UPDATE show_seasons SET premiere_date = $2, air_time = $3 WHERE id = $1", [fx.seasonId, aired[0].premiere_date, aired[0].air_time]);
    if (!args.includes("--keep")) await fixture.down(pool);
    await pool.end();
  }
  console.log(failed ? `${failed} FAILED` : "all passed");
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
