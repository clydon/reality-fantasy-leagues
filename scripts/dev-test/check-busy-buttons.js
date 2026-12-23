// Dev-only check for busy buttons (docs/design-round/busy-buttons-shape.md; the user, 2026-12-20: "an action button should indicate
// that it's been pressed and we are in a "loading" state, additionally more button taps are blocked while we have submitted. This
// prevents double taps, or navigation that could confuse the user that their primary action did not take place"). On each flow, a
// waited write through the shared control (Btn action, useAction: src/new/ui/busy.tsx):
//   1. a failure (the write answers 500): said in the toast, the button back as it was (no band, not busy), the sheet still up with
//      what was chosen, nothing written;
//   2. a slow write (--delay ms): a double tap (two touch taps 90 ms apart) writes once; while it waits the button is busy with the band
//      moving; a tap on the sheet's X, a tap on the page's tab bar and the phone's Back each do nothing (the sheet stays, the address
//      stays) and ping the busy button; then it settles (the sheet goes, the toast says it).
// Flows (--flow, all by default):
//   lineup  Lineup League's Ep 6 lineup in the moves sheet (Tonight's strip), its Save (PUT .../lineups/<player>)
//   bet     Bank Night's Place it (the game page's first offer; POST /api/seasons/<id>/answers)
// Reveal's wait is check-reveal-wait.js's (the same band and hold since busy buttons).
// On b9e2df61 (before busy buttons) 2's busy look and blocked taps fail on both flows, and Place it writes after its sheet has gone.
//
//   BASE=http://localhost:3027 node scripts/dev-test/check-busy-buttons.js [--flow=lineup|bet] [--delay=2500] [--width=390] [--frames=<dir>] [--keep]
// --frames saves a story's frames: <dir>/<flow>-chosen.png, -pressed.png (the first frame after the tap), -busy.png (mid-wait), -failed.png.
// Brings game-types-world.js up (--state=mid --predict) and down (--keep leaves it). It IS new-fixture's zt_nd_ couch: never run it
// beside another check on it. Local database only; zt people only. MOTION is on (the band is the thing checked).
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const world = require("./game-types-world");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-busy-buttons runs against a local database only");
const flag = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=")[1];
const FLOW = flag("flow") || null;
const DELAY = Number(flag("delay") || 2500);
const WIDTH = Number(flag("width") || 390);
const FRAMES = flag("frames") || null;
const KEEP = process.argv.includes("--keep");

const failures = [];
const ok = (cond, what) => {
  console.log(`${cond ? "  ok  " : "  FAIL"} ${what}`);
  if (!cond) failures.push(what);
};
const shot = async (p, name) => {
  if (!FRAMES) return;
  fs.mkdirSync(FRAMES, { recursive: true });
  await p.screenshot({ path: path.join(FRAMES, `${name}.png`) }).catch(() => {});
};

const sheetUp = (p) => p.locator('[role="dialog"]:visible').count().then((n) => n > 0);
const toastText = (p) => p.locator("[data-toast]").first().textContent({ timeout: 3000 }).catch(() => "");
const centre = async (loc) => {
  const bb = await loc.boundingBox({ timeout: 8000 });
  if (!bb) throw new Error("not on screen");
  return [bb.x + bb.width / 2, bb.y + bb.height / 2];
};
const doubleTap = async (p, loc, gap = 90) => {
  await loc.scrollIntoViewIfNeeded().catch(() => {});
  const xy = await centre(loc);
  await p.touchscreen.tap(xy[0], xy[1]);
  await p.waitForTimeout(gap);
  await p.touchscreen.tap(xy[0], xy[1]);
};
/** The busy button's facts: busy, its band moving, and whether it looks refused (disabled). */
const look = (p, sel) =>
  p.evaluate((sel) => {
    const b = document.querySelector(sel);
    if (!b) return null;
    const band = b.querySelector("[data-busy-band]");
    return {
      busy: b.getAttribute("aria-busy") === "true",
      band: !!band,
      moving: !!band && band.getAnimations({ subtree: true }).some((a) => a.playState === "running"),
      disabled: b.disabled,
      ring: !!b.querySelector("[data-busy-ring]"),
    };
  }, sel);

/** Holds every write to `match` (`delay` ms, or answers 500 with `fail`); counts them. */
async function hold(p, match, { delay = 0, fail = null } = {}) {
  const seen = [];
  await p.route(match, async (route) => {
    const m = route.request().method();
    if (m === "GET") return route.continue().catch(() => {});
    seen.push(m);
    if (fail) return route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: fail }) });
    await new Promise((r) => setTimeout(r, delay));
    await route.continue().catch(() => {});
  });
  return { seen, off: () => p.unroute(match).catch(() => {}) };
}

/**
 * One flow: `ready()` leaves its sheet up with a change chosen; `button` is the waited write's selector; `match` its route.
 */
async function flowCheck(p, name, { ready, button, match, settled }) {
  console.log(`\n${name}`);
  // 1. A failure.
  await ready();
  await shot(p, `${name}-chosen`);
  const f = await hold(p, match, { fail: "Couldn't save" });
  await p.locator(button).first().click();
  await p.waitForTimeout(1200);
  const said = (await toastText(p)).trim();
  const after = await look(p, button);
  await shot(p, `${name}-failed`);
  ok(f.seen.length === 1, `a failure: one write tried (${f.seen.length})`);
  ok(!!said && /Try again|Not saved|Couldn't/i.test(said), `a failure: said ("${said}")`);
  ok(!!after && !after.busy && !after.band && !after.disabled, `a failure: the button back as it was (${JSON.stringify(after)})`);
  ok(await sheetUp(p), "a failure: the sheet still up");
  await f.off();

  // 2. A slow write: a double tap, the wait, blocked taps and Back, then it settles.
  await ready();
  const s = await hold(p, match, { delay: DELAY });
  const url0 = p.url();
  await doubleTap(p, p.locator(button).first());
  await p.waitForTimeout(40);
  await shot(p, `${name}-pressed`);
  await p.waitForTimeout(500);
  const mid = await look(p, button);
  await shot(p, `${name}-busy`);
  ok(!!mid && mid.busy && mid.band && mid.moving, `the wait: busy, the band moving (${JSON.stringify(mid)})`);
  ok(!!mid && !mid.disabled, "the wait: the button keeps its colour (not the disabled grey)");
  // Other taps: the sheet's X, the tab bar (behind the sheet: a tap where it is), Back.
  const x = p.locator('[role="dialog"]:visible [aria-label="Close"]').last();
  if (await x.count()) await x.click({ force: true, timeout: 2000 }).catch(() => {});
  await p.waitForTimeout(150);
  ok(await sheetUp(p), "the wait: the sheet's X does nothing");
  const ringed = (await look(p, button))?.ring;
  ok(!!ringed, "the wait: a blocked tap pings the busy button");
  await p.mouse.click(WIDTH / 2, 830).catch(() => {});
  await p.waitForTimeout(150);
  ok(p.url() === url0, `the wait: a tap on the tab bar goes nowhere (${new URL(p.url()).pathname})`);
  await p.goBack({ timeout: 1500 }).catch(() => {});
  await p.waitForTimeout(300);
  ok(p.url() === url0 && (await sheetUp(p)), "the wait: Back does nothing");
  // Settled.
  await p.waitForFunction(settled, null, { timeout: DELAY + 8000 }).catch(() => {});
  await p.waitForTimeout(600);
  ok(s.seen.length === 1, `a double tap wrote once (${s.seen.length})`);
  ok(await p.evaluate(settled), "it settles: the next state drawn");
  ok(!(await p.locator("[data-busy]").count()), "nothing left busy");
  await s.off();
}

/** Leaves alex's lineup for the next episode in Lineup League a starter short (check-moves-run's). */
async function clearLineup(pool, leagueId, n) {
  const { rows } = await pool.query("SELECT state FROM leagues WHERE id = $1", [leagueId]);
  const state = rows[0].state;
  const ep = state.episodes.find((e) => e.number === n);
  const before = state.episodes.find((e) => e.number === n - 1);
  const me = state.players.find((p) => /alex/i.test(p.name) || p.id === "demo_p_alex");
  if (ep && me) ep.lineups = { ...(ep.lineups || {}), [me.id]: (before?.lineups?.[me.id] || []).slice(0, 2) };
  await pool.query("UPDATE leagues SET state = $2, updated_at = now() WHERE id = $1", [leagueId, JSON.stringify(state)]);
}

async function main() {
  const pool = new Pool({ connectionString: DB });
  const w = await world.up(pool, { state: "mid", bestBall: false, predict: true });
  const { page: p, close } = await open({ user: "zt_nd_alex", pass: "zt-pass-12345", width: WIDTH, height: 844 });
  try {
    if (!FLOW || FLOW === "lineup") {
      await clearLineup(pool, w.leagues.W1, w.through + 1);
      const ready = async () => {
        if (await sheetUp(p)) return;
        await p.goto(`${BASE}/show/${w.seasonId}`, { waitUntil: "load" });
        await p.locator("[data-strip]").first().waitFor({ timeout: 20000 });
        await p.waitForTimeout(1200);
        // The run opens one due move at a time (check-moves-run.js): the ones before Lineup League's lineup are made, then its sheet.
        await p.locator('[data-strip="due"] button').first().click();
        for (let i = 0; i < 4; i++) {
          await p.waitForTimeout(1200);
          const d = p.locator('[role="dialog"]:visible').last();
          if (await d.locator("[data-starter]").count()) break;
          if (await d.locator("[data-wv-picker]").count()) {
            await d.locator("[data-fa]").first().click();
            await d.locator("[data-wv-save]").click();
          } else if (await d.locator("[data-pick]").count()) {
            await d.locator("[data-pick]:not([disabled])").first().click();
            await d.locator("[data-moves-save] button").first().click();
          } else break;
          await p.waitForTimeout(1500);
        }
        const d = p.locator('[role="dialog"]:visible').last();
        const off = d.locator('[data-starter][aria-pressed="false"]:not([disabled])').first();
        if (await off.count()) await off.click();
        await p.waitForTimeout(300);
      };
      await flowCheck(p, "lineup", {
        ready,
        button: '[role="dialog"] [data-moves-save] button',
        match: "**/api/leagues/*/episodes/*/lineups/**",
        settled: () => !document.querySelector('[role="dialog"] [data-starter]') || !!document.querySelector("[data-run-gap]"),
      });
      await p.keyboard.press("Escape").catch(() => {});
    }
    if (!FLOW || FLOW === "bet") {
      const ready = async () => {
        // Bets go one at a time (bet-flow.tsx): on to the yes or no ("Is an idol found?"), its answer one tap.
        const idol = p.locator("[data-bet-ask]").filter({ hasText: /idol/i });
        if (!(await idol.count())) {
          await p.goto(`${BASE}/show/${w.seasonId}/game/${w.leagues.W12}`, { waitUntil: "load" });
          await p.locator("[data-bet-ask]").first().waitFor({ timeout: 20000 });
          for (let n = 0; n < 6 && !(await idol.count()); n++) {
            await p.locator("[data-bet-skip]").first().click();
            await p.waitForTimeout(200);
          }
        }
        const yes = idol.locator('[data-answer-option="yes"]').first();
        if ((await yes.getAttribute("aria-pressed")) !== "true") await yes.click();
        await p.waitForTimeout(300);
      };
      await flowCheck(p, "bet", {
        ready,
        button: "[data-bet-place]",
        match: "**/api/seasons/*/answers**",
        settled: () => [...document.querySelectorAll("[data-bet-placed]")].some((e) => /idol/i.test(e.textContent)),
      });
    }
  } finally {
    await close();
    if (!KEEP) await world.down(pool);
    await pool.end();
  }
  console.log(failures.length ? `\n${failures.length} FAILED` : "\nALL PASS");
  process.exit(failures.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
