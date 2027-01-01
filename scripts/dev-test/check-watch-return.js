// Dev-only check for the watch along's way back (the user, 2026-12-02: "If I started the watch along I need a quick return button in
// the app ... the most likely thing is to continue as if the show never paused"): show/watch-return.tsx's bar and watch-along.tsx's
// restored clock. On new-fixture.js's couch, as riley on the ZT Traitors (a show she only watches, through Episode 2: no games, so
// nothing locks), in a real browser at --width (390 by default):
//   - started and set to 5:00, closed: Tonight's big button is Rejoin Episode 3 with its clock, yellow, with no bar over it (BACKLOG 1147);
//     on the show's other tabs and the hub, the bar (running, Ep 3, its clock), above the tab bar, nothing wider than the screen;
//   - opened again by its address: Back to Episode 3, three ways in (the user, 2026-12-02): Carry on with its clock
//     running in the button, Pick up at filled with where she left off, From the start (not on air); no lock list;
//   - a tap on Rejoin, or on the bar, after a few seconds away: straight back in, no Start, the clock carried on through the time away, the toast
//     says so;
//   - paused, closed: the bar says Paused; back in, the clock where she paused it, still paused;
//   - X lets the bar go (and it stays gone on a reload); Pick up at a time she types; End takes it away;
//   - one whose clock has run past the episode's end isn't offered;
//   - as alex on ZT Survivor with Episode 6 put on air 30 minutes ago (he plays it, his moves still open: starting locks them): the
//     lock list on the first Start, none once he's started and comes back to Back to Episode 6, Join the live airing its third
//     way in. The airing is put back after.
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
    /** The show's Episodes: a page with the bar and no Rejoin of its own as big as Tonight's. */
    const elsewhere = async () => {
      await pg.goto(`${BASE}/show/${tsid}/episodes`, { waitUntil: "load" });
      await bar.waitFor({ timeout: 20_000 });
    };
    const clockOf = async () => Number(await pg.locator("[data-watch-clock]").getAttribute("data-watch-clock"));
    const close = async () => {
      await pg.locator(`${layer} button[aria-label="Close"]`).first().click();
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
    await pg.locator('[data-start="stream"]').click();
    await pg.locator("[data-watch-start]").waitFor({ state: "detached", timeout: 5000 });
    await pg.locator('[data-watch-nudge="time"]').click();
    await pg.locator("[role=dialog][data-open] [data-watch-time]").fill("5:00");
    await pg.locator("[role=dialog][data-open]").getByRole("button", { name: "Set" }).click();
    await pg.locator("[role=dialog][data-open]").waitFor({ state: "detached", timeout: 5000 }).catch(() => {});
    await pg.waitForTimeout(600);
    check((await bar.count()) === 0, "inside the watch along: no return bar");

    // Out to Tonight: its button, and no bar over it.
    await close();
    check(await rejoin.waitFor({ timeout: 8000 }).then(() => true, () => false), "closed: Tonight's button is Rejoin");
    check(/Rejoin Episode 3/i.test(await rejoin.innerText()) && /5:0\d/.test(await rejoin.innerText()) && (await rejoin.getAttribute("data-start-yellow")) === "true", "Rejoin Episode 3, at 5:0x, the yellow", (await rejoin.innerText()).replace(/\n/g, " | "));
    await pg.waitForTimeout(5000);
    check((await bar.count()) === 0, "and no bar over it");
    await wide("Tonight with Rejoin");
    await shot("rejoin-tonight");
    await rejoin.click();
    await pg.locator(layer).waitFor({ timeout: 20_000 });
    await pg.waitForTimeout(800);
    check((await pg.locator("[data-watch-start]").count()) === 0 && (await clockOf()) >= 305, "Rejoin: straight back in, nothing asked", `at ${await clockOf()}s`);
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
    check(/Rejoin Episode 3/i.test(onHome) && /\d:\d\d/.test(onHome) && !/Paused/.test(onHome), "Home's big button: Rejoin Episode 3, with its clock", onHome);
    await wide("Home with Rejoin");
    await shot("bar-hub");
    await hb.click();
    await pg.locator(layer).waitFor({ timeout: 20_000 });
    await pg.waitForTimeout(800);
    check((await pg.locator("[data-watch-start]").count()) === 0, "from Home: straight back in, nothing asked");

    // Opened again by its address: the three ways in.
    const asked = () => pg.goto(`${BASE}/show/${tsid}/tonight?page=watch&ep=3`, { waitUntil: "load" });
    await asked();
    const panel = pg.locator('[data-watch-start="back"]');
    check(await panel.waitFor({ timeout: 20_000 }).then(() => true, () => false), "opened by its address: Back to Episode 3");
    await pg.waitForTimeout(1200);
    const carryClock = async () => {
      const [m, s2] = (await pg.locator("[data-start-carry-clock]").innerText()).split(":").map(Number);
      return m * 60 + s2;
    };
    const c1 = await carryClock();
    await pg.waitForTimeout(1500);
    const c2 = await carryClock();
    check(c1 >= 305 && c2 > c1, "Carry on: its clock running in the button, on from where she left", `${c1} → ${c2}`);
    const pick = await pg.locator("[data-start-pick-time]").inputValue();
    check(/^5:\d\d$/.test(pick), "Pick up at: where she left off", pick);
    check((await pg.locator('[data-start="from-start"]').count()) === 1 && (await pg.locator("[data-lock]").count()) === 0, "From the start (not on air); no lock list");
    check(/You left \d+ min in/i.test(await pg.locator("[data-start-tag]").innerText()), "it says where she left", await pg.locator("[data-start-tag]").innerText());
    await wide("Back to Episode 3");
    await shot("back-choices");
    await pg.locator(`${layer} [data-watch-start] button[aria-label="Close"]`).click();
    await pg.locator(layer).waitFor({ state: "detached", timeout: 10_000 });
    check(await rejoin.waitFor({ timeout: 8000 }).then(() => true, () => false), "closing it leaves the way back as it was");
    await elsewhere();

    // The bar: no Start, carried on.
    await pg.waitForTimeout(2000);
    await bar.locator("[data-watch-return-open]").click();
    await pg.locator(layer).waitFor({ timeout: 20_000 });
    await pg.waitForTimeout(800);
    const back = await clockOf();
    check((await pg.locator("[data-watch-start]").count()) === 0 && back >= 305, "a tap: straight back in, no Start, the clock carried on through the time away", `at ${back}s`);
    check(/Carried on at/.test((await pg.locator("[data-toast]").innerText().catch(() => "")) || ""), "the toast says it carried on, with Change");
    await shot("back-in");

    // Paused, out, back: where she paused it.
    await pg.locator("[data-watch-pause]").click();
    await pg.waitForTimeout(400);
    const paused = await clockOf();
    await close();
    check(await rejoin.waitFor({ timeout: 8000 }).then(async () => /Paused at/.test(await rejoin.innerText()), () => false), "paused and closed: Rejoin says where it's paused");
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

    // X lets the bar go, and it stays gone.
    await close();
    await elsewhere();
    await bar.locator("[data-watch-return-drop]").click();
    check(await bar.waitFor({ state: "detached", timeout: 3000 }).then(() => true, () => false), "X: the bar goes");
    await pg.reload({ waitUntil: "load" });
    await pg.waitForTimeout(1500);
    check((await bar.count()) === 0, "and stays gone on a reload");

    // Pick up at a time she types.
    await asked();
    await panel.waitFor({ timeout: 20_000 });
    await pg.locator("[data-start-pick-time]").fill("200");
    check((await pg.locator("[data-start-pick-time]").inputValue()) === "2:00", "typing 200 reads 2:00");
    await pg.locator('[data-start="pick"] button[type=submit]').click();
    await panel.waitFor({ state: "detached", timeout: 5000 });
    await pg.waitForTimeout(800);
    const picked = await clockOf();
    check(picked >= 120 && picked <= 123, "Pick up at 2:00: the clock from there", `at ${picked}s`);

    // End takes it away.
    // End is in the clock's sheet.
    await pg.locator('[data-watch-nudge="time"]').click();
    await pg.locator('[role=dialog][data-open] [data-watch-nudge="end"]').click();
    await pg.locator("[data-watch-end]").waitFor({ timeout: 5000 });
    await pg.goto(`${BASE}/show/${tsid}/tonight`, { waitUntil: "load" });
    await card.waitFor({ timeout: 30_000 });
    await pg.waitForTimeout(800);
    check((await bar.count()) === 0, "after End: no return bar");

    // One whose clock has run past the episode's end isn't offered.
    await pg.evaluate((sid) => {
      const t = Date.now();
      localStorage.setItem("gys-watching", JSON.stringify({ seasonId: sid, episode: 3, planId: null, clock: { at: 0, since: t - 2 * 3_600_000 }, ad: false, runtimeMs: 3_600_000, tag: "Ep 3", show: { name: "x", artUrl: null }, savedAt: t }));
      window.dispatchEvent(new Event("gys-watching"));
    }, tsid);
    // (On Tonight the bar waits a moment for its button before it looks.)
    await pg.waitForTimeout(6000);
    check((await bar.count()) === 0 && (await pg.evaluate(() => localStorage.getItem("gys-watching"))) === null, "run past the episode's end: not offered, and let go");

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
    await sp.screenshot({ path: path.join(out, "09-alex-start.png") });
    await sp.locator('[data-start="join-live"]').click();
    await sp.locator("[data-watch-start]").waitFor({ state: "detached", timeout: 5000 });
    await sp.waitForTimeout(6500);
    await sp.locator(`${layer} button[aria-label="Close"]`).first().click();
    await sp.locator(layer).waitFor({ state: "detached", timeout: 10_000 });
    await sp.goto(`${BASE}/show/${fx.seasonId}/tonight?page=watch&ep=6`, { waitUntil: "load" });
    await sp.locator('[data-watch-start="back"]').waitFor({ timeout: 20_000 });
    await sp.waitForTimeout(2500);
    check((await sp.locator("[data-lock]").count()) === 0, "back in after starting: no lock list (they're locked)");
    check((await sp.locator('[data-start="join-live"]').count()) === 1 && (await sp.locator('[data-start="carry"]').count()) === 1, "on air: Carry on, Pick up at, Join the live airing");
    await sp.screenshot({ path: path.join(out, "10-alex-back.png") });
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
