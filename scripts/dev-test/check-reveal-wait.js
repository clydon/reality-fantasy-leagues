// Dev-only release check (HANDOFF's release checklist, item 2; the user, 2026-12-19: "after I press reveal, sure the text changes to
// "revealing..." But there should be animation and probably blocking other buttons from being tapped. And equally as important, once we
// are done loading it immediately goes to the reveal cards without a gap in deplay acreens"). Reveal's wait (reveal-ask.tsx RevealAsk,
// BusyYes; pace-plate.tsx usePaceReveal; reveal-prefetch.ts and reveal.tsx Broadcast; docs/design-round/l1-release-shape.md, part 2).
// The reveal's write is slowed (--delay ms, 2500 by default) and a filmstrip taken from the press to the first card, a frame every
// ~120 ms (private: .ui-atlas/stories/reveal-wait/<path>/). It checks:
//   1. a failure first (the write answers 500): said in place in the ask ([data-reveal-error]), Yes reads "Try again", Not yet and the X
//      free again, the ask still up, nothing moved;
//   2. the wait: Yes tapped twice in one frame writes once; every frame of the wait has the ask up with Yes moving (its sweep's animation
//      running), Not yet and the X disabled; a tap on Watch along (or the page under the ask) does nothing: the address stays; the screen
//      is kept awake (navigator.wakeLock.request, stubbed and counted);
//   3. no gap: every frame shows the ask or a reveal card ([data-beat]); never the page bare, never the reveal's loading frame (its
//      "Episode N" pulse); the first card the moment the ask goes.
// Paths (--path): pace (the default; the user's: own-pace games, pace-night-fixture.js, casey, Tonight's "Reveal Ep 4" -> "Watched all of
// Episode 4?"), airing (game-types-world.js mid --held, alex one behind, Tonight's "Reveal Ep 5" -> the airing reveal's ask, played by
// the reveal screen) and steps (game-types-world.js mid, sam two behind: Tonight's "Seen Ep 4" -> the one-at-a-time guard, step-through.tsx
// StepGuard, its "Yes, Ep 4"). On today's master: no motion, the ask closes before the cards (the page live under the thumb for the reads'
// seconds), and the airing reveal and the guard open on the reveal's loading frame: 2 and 3 fail.
//
//   BASE=http://localhost:3027 node scripts/dev-test/check-reveal-wait.js [--path=pace|airing|steps] [--delay=2500] [--reads=1500] [--width=390] [--keep]
// (--reads: how slow each read is in the 4 s after the write.)
// Brings its world up and down (--keep leaves it). It IS new-fixture's zt_nd_ couch: never run it beside another check on it. Local
// database only; zt people only. MOTION is on (the sweep is the thing checked).
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-reveal-wait runs against a local database only");
const flag = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=")[1];
const PATH = flag("path") || "pace";
const DELAY = Number(flag("delay") || 2500);
const READS = Number(flag("reads") || 1500);
const WIDTH = Number(flag("width") || 390);
const KEEP = process.argv.includes("--keep");
const OUT = path.join(".ui-atlas", "stories", "reveal-wait", PATH);

const failures = [];
const ok = (cond, what) => {
  console.log(`${cond ? "  ok  " : "  FAIL"} ${what}`);
  if (!cond) failures.push(what);
};

/** One frame's facts: the ask, its Yes, the reveal screen. */
const frame = (p) =>
  p.evaluate(() => {
    const vis = (el) => !!el && el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) && el.getBoundingClientRect().height > 0;
    // An ask in a sheet first (the guard opens over the card whose "Seen Ep 4" opened it).
    const all = [...document.querySelectorAll("[data-reveal-yes],[data-pace-reveal-anyway],[data-seen-it-yes]")].filter(vis);
    const yes = all.find((el) => el.closest('[role="dialog"]')) || all[0] || null;
    const dialog = yes?.closest('[role="dialog"]') || null;
    const sweep = yes?.querySelector("[data-busy-band],[data-reveal-sweep]");
    // In a sheet, its Not yet and X; on Tonight's card (the airing reveal's "Seen it, show me"), its Not yet (no X to block).
    const card = yes?.closest("[data-seen-it]") || null;
    const no = dialog ? [...dialog.querySelectorAll("[data-reveal-no],[data-pace-move]")].find(vis) : card?.querySelector("[data-seen-it-not-yet]");
    const x = dialog ? dialog.querySelector('[aria-label="Close"]') : null;
    const screen = [...document.querySelectorAll('[aria-label="The reveal"]')].find((d) => d.getAttribute("aria-hidden") !== "true" && vis(d)) || null;
    const beat = screen?.querySelector("[data-beat]");
    const pulse = screen?.querySelector("[aria-busy]");
    return {
      ask: !!yes,
      busy: yes?.getAttribute("data-busy") === "true",
      moving: !!sweep && sweep.getAnimations({ subtree: true }).some((a) => a.playState === "running"),
      noOff: !!no && no.disabled,
      // (A card has no X: the layer over the page blocks the rest, so its X is as blocked as its Yes is busy.)
      xOff: dialog ? !!x && x.disabled : yes?.getAttribute("data-busy") === "true",
      beat: !!beat && vis(beat),
      pulse: !!pulse && vis(pulse) && !beat,
      error: document.querySelector("[data-reveal-error]")?.textContent || null,
      yesText: yes?.textContent?.trim() || null,
    };
  });

async function world(pool) {
  if (PATH === "airing" || PATH === "steps") {
    const w = await require("./game-types-world").up(pool, { state: "mid", held: PATH === "airing" });
    const user = PATH === "steps" ? "zt_nd_sam" : "zt_nd_alex";
    return { user, tonight: `/show/${w.seasonId}`, write: /\/api\/seasons\/[^/]+\/reveal\b/, down: () => require("./game-types-world").down(pool) };
  }
  const pn = require("./pace-night-fixture");
  const w = await pn.up(pool, { games: 3, seen: 3, through: 9, moves: "in" });
  return { user: "zt_nd_casey", tonight: `/show/${w.seasonId}`, write: /\/catchup\b/, down: () => pn.down(pool) };
}

async function main() {
  const pool = new Pool({ connectionString: DB });
  const w = await world(pool);
  fs.mkdirSync(OUT, { recursive: true });
  const { page: p, close } = await open({ user: w.user, pass: "zt-pass-12345", width: WIDTH, height: 844, motion: "on" });
  // The screen kept awake: navigator.wakeLock.request, counted (headless Chromium may have none).
  await p.addInitScript(() => {
    window.__wake = 0;
    const lock = { request: async () => (window.__wake++, { released: false, release: async () => {}, addEventListener() {}, removeEventListener() {} }) };
    try {
      Object.defineProperty(navigator, "wakeLock", { value: lock, configurable: true });
    } catch {
      /* kept as it is */
    }
  });
  let writes = 0;
  let fail = false;
  // The reads after the write are slow too for a few seconds (as production's are on a reveal night: the old ask closed and the page
  // waited on them, bare, before the cards).
  let slowUntil = 0;
  await p.route("**/api/**", async (route) => {
    const req = route.request();
    if (req.method() === "POST" && w.write.test(req.url())) {
      writes++;
      await new Promise((go) => setTimeout(go, DELAY));
      if (fail) return route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "The server didn't answer" }) });
      slowUntil = Date.now() + 4000;
      return route.continue();
    }
    if (req.method() === "GET" && Date.now() < slowUntil) await new Promise((go) => setTimeout(go, READS));
    return route.continue();
  });
  const onTonight = () => [w.tonight, `${w.tonight}/tonight`].includes(new URL(p.url()).pathname);
  const openAsk = async () => {
    await p.goto(BASE + w.tonight, { waitUntil: "load" });
    if (PATH === "steps") {
      // Two behind: "Seen Ep 4" (the card's, or the control's Yes) opens the guard, whose "Yes, Ep 4" is the reveal's.
      const seen = p.locator("[data-seen-it-yes]:visible, [data-ask-yes]:visible, [data-step-seen]:visible").first();
      await seen.waitFor({ timeout: 25000 });
      await p.waitForTimeout(1200);
      await seen.click();
      await p.locator("[data-step-guard-yes]:visible").first().waitFor({ timeout: 8000 });
      await p.waitForTimeout(500);
      return;
    }
    // The airing reveal is asked on Tonight's card itself ("Seen it, show me"); the control's Reveal opens its ask otherwise.
    const control = p.locator("[data-seen-it-yes]:visible, [data-progress-pace]:visible, [data-progress-reveal]:visible").first();
    await control.waitFor({ timeout: 25000 });
    await p.waitForTimeout(1200);
    if (await p.locator("[data-seen-it-yes]:visible").count()) return;
    await control.click();
    // An own-pace ask with a move undone first asks whether you've started it; either ask's Yes is the reveal's.
    await p.locator("[data-reveal-yes]:visible, [data-pace-reveal-anyway]:visible").first().waitFor({ timeout: 8000 });
    await p.waitForTimeout(500);
  };
  const yes = () =>
    PATH === "steps" ? p.locator("[role=dialog] [data-step-guard-yes]:visible").first() : p.locator("[data-reveal-yes]:visible, [data-pace-reveal-anyway]:visible, [data-seen-it-yes]:visible").first();
  try {
    // 1. A failure, said in place.
    fail = true;
    await openAsk();
    writes = 0;
    await yes().click();
    await p.waitForTimeout(DELAY + 1200);
    const f = await frame(p);
    ok(f.ask, "a failure: the ask stays up");
    ok(!!f.error && /Didn't reveal/.test(f.error), `a failure is said in place ("${f.error}")`);
    ok(f.yesText === "Try again", `Yes reads "Try again" (${f.yesText})`);
    ok(!f.busy && !f.noOff && !f.xOff, "everything is free again (Yes, Not yet, the X)");
    ok(onTonight(), "still on Tonight");
    fail = false;

    // 2 and 3. The wait, filmed.
    await openAsk();
    writes = 0;
    const behind = await p
      .evaluate(() => {
        const el = [...document.querySelectorAll("main button, main a")].find((b) => /^Watch along/i.test((b.textContent || "").trim()) && b.getBoundingClientRect().height > 0);
        const r = (el || document.querySelector("nav a"))?.getBoundingClientRect();
        return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2, what: el ? "Watch along" : "the tab bar" } : null;
      })
      .catch(() => null);
    const url0 = p.url();
    const wake0 = await p.evaluate(() => window.__wake);
    const b = await yes().boundingBox();
    // A double tap: two taps in one frame.
    await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { clickCount: 1 });
    await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { clickCount: 1 });
    const frames = [];
    const t0 = Date.now();
    let tapped = false;
    while (Date.now() - t0 < DELAY + 8000) {
      const fr = { t: Date.now() - t0, ...(await frame(p)) };
      frames.push(fr);
      await p.screenshot({ path: path.join(OUT, `f-${String(frames.length).padStart(2, "0")}.png`) }).catch(() => {});
      if (!tapped && fr.t > 500 && behind) {
        tapped = true;
        await p.mouse.click(behind.x, behind.y);
      }
      if (fr.beat) break;
    }
    const wait = frames.filter((x) => x.ask && x.busy);
    ok(writes === 1, `a double tap writes once (${writes} writes)`);
    ok(wait.length >= 3, `the wait was filmed (${wait.length} frames of ${frames.length}, over ${frames.at(-1)?.t} ms)`);
    ok(wait.every((x) => x.moving), `Yes moves in every frame of the wait (${wait.filter((x) => x.moving).length}/${wait.length})`);
    ok(wait.every((x) => x.noOff && x.xOff), `Not yet and the X are blocked in every frame of the wait (${wait.filter((x) => x.noOff && x.xOff).length}/${wait.length})`);
    ok(!!behind, `something under the ask to tap (${behind?.what ?? "none"})`);
    ok(p.url().split("?")[0] === url0.split("?")[0], `a tap on ${behind?.what ?? "the page"} during the wait does nothing (${new URL(p.url()).pathname})`);
    ok((await p.evaluate(() => window.__wake)) > wake0, "the screen is kept awake during the wait");
    const blank = frames.filter((x) => !x.ask && !x.beat);
    ok(blank.length === 0, `no blank frame: each shows the ask or a card (${blank.map((x) => `${x.t} ms`).join(", ") || "none blank"})`);
    ok(!frames.some((x) => x.pulse), "never the reveal's loading frame");
    ok(!!frames.at(-1)?.beat, `the first card is up (after ${frames.at(-1)?.t} ms)`);
    fs.writeFileSync(path.join(OUT, "frames.json"), JSON.stringify(frames, null, 1));
  } finally {
    await close();
    if (!KEEP) await w.down();
    await pool.end();
  }
  console.log(failures.length ? `\ncheck-reveal-wait (${PATH}): ${failures.length} failed` : `\ncheck-reveal-wait (${PATH}): all passed`);
  process.exit(failures.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
