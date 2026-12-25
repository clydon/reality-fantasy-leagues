/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// Dev-only check of the parts of the app that aren't sent with every page (BACKLOG 883; src/new/later.tsx, src/new/ahead.tsx): Start a game, a sport's live view,
// Make a game, a game's settings and a show's watch along, on a slow phone a way from the server (four times slower, 60 ms off, 1.5 MB a second).
//
//   node scripts/dev-test/check-later.js --ports=<before>,<after> [--times=5] [--event=<an NFL game's ESPN id>] [--only=pages,start,watch,live,make,settings,lost,slow,sparing]
//        [--shots=<dir>] [--up=no] [--keep]
//
//   pages      Home, a show's Tonight and Games and a game's page: the script fetched by the load, and how long till there's something to tap
//   start, watch, live, make, settings      from the tap to the part itself on screen: tapped the moment the page can be, and once it has settled (nothing fetched
//              then: its code was there). Medians of --times, each on a new phone; before beside after. Settled, slower by more than a fifth and 150 ms fails; at once,
//              so does a sheet up later, or a part that's itself later counted from asking for the page (its code comes after the page now, not before it)
//   lost       (after alone) no signal once the page is there: each says it couldn't load, with Try again and a way back. Tried again with none, it says so still;
//              signal back, Try again opens it, and so does the signal by itself (the first of them)
//   slow       (after alone) its code twelve seconds on its way: that's said, and it opens
//   sparing    (after alone) a phone that's saving data fetches nothing by itself, and still opens Start a game
//
// Built packages (scripts/server/try-release.sh), both on this folder's database. Brings new-fixture.js up and takes it down; zt_nd rows only. The live view and
// Make a game read a real game from ESPN: --event is one that's over. Prints PASS/FAIL; exit 1 on a failure.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const has = (k) => process.argv.includes(`--${k}`);
const PORTS = arg("ports", "3144,3145").split(",");
const AFTER = PORTS[PORTS.length - 1];
process.env.BASE = `http://127.0.0.1:${AFTER}`;
const { open } = require("./browser");
const fixture = require("./new-fixture");
const TIMES = Number(arg("times", "5"));
const LEAGUE = "football/nfl";
const EVENT = arg("event", "");
const SHOTS = arg("shots", "");
const only = arg("only", "").split(",").filter(Boolean);
const on = (n) => !only.length || only.includes(n);
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
let bad = 0;
const say = (ok, words, why = "") => {
  if (!ok) bad++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${words}${!ok && why ? `\n      ${why}` : ""}`);
};
const cookies = {};

/** A new phone, signed in to the server on `port`, slowed as above unless `quick`. */
async function phone(port, { quick = false, sparing = false } = {}) {
  const base = `http://127.0.0.1:${port}`;
  const b = await open({ width: 390, height: 844, motion: "reduce" });
  const p = b.page;
  await p.context().addCookies([...cookies[port].split("; ").map((c) => ({ name: c.slice(0, c.indexOf("=")), value: c.slice(c.indexOf("=") + 1), url: base })), { name: "gys_tour", value: "off", url: base }]);
  if (sparing) await p.addInitScript(() => Object.defineProperty(Navigator.prototype, "connection", { configurable: true, get: () => ({ saveData: true, effectiveType: "3g" }) }));
  const cdp = await p.context().newCDPSession(p);
  await cdp.send("Network.enable");
  if (!quick) {
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 60, downloadThroughput: 1.5e6, uploadThroughput: 7e5 });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  }
  const js = { bytes: 0, files: 0 };
  cdp.on("Network.loadingFinished", (e) => js[e.requestId] && ((js.bytes += e.encodedDataLength), js.files++));
  cdp.on("Network.requestWillBeSent", (e) => /\/_next\/static\/chunks\/.*\.js/.test(e.request.url) && (js[e.requestId] = true));
  return { ...b, p, base, js, cdp };
}

/** What each part is opened by and is, once the page can be tapped (`page`: where from; `tap`: in the page). */
function partsOf(w) {
  const show = `/show/${w.seasonId}`;
  const push = (q) => `history.pushState(null, "", location.pathname + "?${q}")`;
  return {
    start: { page: `${show}/games`, can: "[data-start-a-game]", tap: `document.querySelector("[data-start-a-game]").click(); (function every(n) { const b = document.querySelector("[data-start-every]"); b ? b.click() : n && setTimeout(every, 40, n - 1); })(400)`, up: "[data-gallery]", is: "[data-gallery]:not([data-gallery=loading]):not([data-gallery=failed])" },
    watch: { page: `${show}/tonight`, can: "[data-tab] button, [data-tab] a[href]", tap: push("page=watch&ep=6"), up: "[data-watch-along]", is: "[data-watch-along]:not(:has([data-later-back], [aria-busy]))" },
    settings: { page: `${show}/game/${w.leagues.lineup}`, can: "[data-options]", tap: push(`page=game-settings&game=${w.leagues.lineup}`), up: '[role=dialog][aria-hidden="false"]', is: "[data-setting-line], [data-settings-game]" },
    ...(EVENT
      ? {
          live: { page: `/league/${LEAGUE}/game/${EVENT}`, can: "[data-matchup-back]", tap: push(`page=live&league=${encodeURIComponent(LEAGUE)}&event=${EVENT}`), up: "[data-watch-along]", is: "[data-watch-along]:not(:has([data-later-back], [aria-busy]))" },
          make: { page: `/league/${LEAGUE}/game/${EVENT}?page=live&league=${encodeURIComponent(LEAGUE)}&event=${EVENT}`, first: "[data-watch-other], [data-play]", can: "[data-make-door]", tap: `document.querySelector("[data-make-door]").click()`, up: "[role=dialog]:has([data-make-game], [data-make-held], .animate-pulse)", is: "[data-make-game], [data-make-held]" },
        }
      : {}),
  };
}

/** In the page: `tap`, then how long till `sel` is there and drawn. */
const till = ({ tap, sel, most }) =>
  new Promise((ok) => {
    const from = performance.now();
    (0, eval)(tap);
    const look = () => {
      const el = [...document.querySelectorAll(sel)].find((x) => x.getBoundingClientRect().height > 0);
      if (el) return requestAnimationFrame(() => ok(Math.round(performance.now() - from)));
      if (performance.now() - from > most) return ok(null);
      setTimeout(look, 8);
    };
    look();
  });
/** What opens it is on screen, and alive: React has it (a page's own markup is there before it can be tapped). */
const canTap = async (p, x) => {
  // (Make a game's door is past the live view's own first question, asked once: the answer is kept.)
  if (x.first && (await p.locator(`${x.first}, ${x.can}`).first().waitFor({ timeout: 60_000 }), !(await p.locator(x.can).count()))) await p.locator(x.first).first().click({ timeout: 60_000 });
  // (And the address is Next's: a pushState before it has taken that over changes the address and opens nothing, which nobody's tap can do.)
  await p.waitForFunction(() => !/native code/.test(String(history.pushState)), null, { timeout: 60_000, polling: 16 });
  return p.waitForFunction((sel) => [...document.querySelectorAll(sel)].some((el) => el.getBoundingClientRect().height > 0 && Object.keys(el).some((k) => k.startsWith("__reactProps"))), x.can, { timeout: 60_000, polling: 16 });
};
const shot = async (p, name) => {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await p.screenshot({ path: path.join(SHOTS, `${name}.png`) });
};

(async () => {
  if (!/@(localhost|127\.0\.0\.1):/.test(process.env.AUTH_DATABASE_URL || "")) throw new Error("a local database only");
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL, max: 3 });
  const mine = arg("up", "yes") !== "no";
  const w = mine ? await fixture.up(pool) : null;
  if (!w) {
    const [s] = (await pool.query("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = 'zt-nd-survivor'")).rows;
    const [l] = (await pool.query("SELECT id FROM leagues WHERE settings->>'showId' = 'zt-nd-survivor' AND name = 'Lineup League' AND deleted_at IS NULL LIMIT 1")).rows;
    Object.assign((global.W = {}), { seasonId: s.id, leagues: { lineup: l?.id } });
  }
  const W = w ?? global.W;
  for (const port of PORTS) {
    const base = `http://127.0.0.1:${port}`;
    const r = await fetch(`${base}/api/auth/sign-in/username`, { method: "POST", headers: { "content-type": "application/json", origin: base }, body: JSON.stringify({ username: "zt_nd_alex", password: fixture.PASSWORD }) });
    if (!r.ok) throw new Error(`sign-in on ${port}: ${r.status}`);
    cookies[port] = r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  }
  const parts = partsOf(W);
  const show = `/show/${W.seasonId}`;
  try {
    if (on("pages"))
      for (const [name, at, can] of [["Home", "/home", "[data-hub] a"], ["Tonight", `${show}/tonight`, "[data-tab] a, [data-tab] button"], ["Games", `${show}/games`, '[data-start-row="start"]'], ["a game", `${show}/game/${W.leagues.lineup}`, "[data-options]"]]) {
        const got = {};
        for (let i = 0; i < TIMES; i++)
          for (const port of i % 2 ? [...PORTS].reverse() : PORTS) {
            const b = await phone(port);
            const t = Date.now();
            await b.p.goto(b.base + at, { waitUntil: "load" });
            const kb = b.js.bytes / 1024;
            await b.p.locator(`${can}:visible`).first().waitFor({ timeout: 60_000 });
            (got[port] ??= { kb: [], ms: [] }).kb.push(kb);
            got[port].ms.push(Date.now() - t);
            await b.close();
          }
        const [a, z] = [got[PORTS[0]], got[AFTER]];
        say(median(z.kb) <= median(a.kb) && median(z.ms) <= median(a.ms) * 1.05, `${name}: ${Math.round(median(a.kb))} KB of script to ${Math.round(median(z.kb))}, something to tap at ${median(a.ms)} ms to ${median(z.ms)}`, `${a.ms} | ${z.ms}`);
      }

    for (const [name, x] of Object.entries(parts).filter(([n]) => on(n)))
      for (const settled of [false, true]) {
        const got = {};
        let late = 0;
        for (let i = 0; i < TIMES; i++)
          for (const port of i % 2 ? [...PORTS].reverse() : PORTS) {
            const b = await phone(port);
            const t = Date.now();
            await b.p.goto(b.base + x.page, { waitUntil: "load" });
            await canTap(b.p, x);
            const can = Date.now() - t;
            if (settled) {
              // Till nothing's fetched for eight seconds (a slow phone's own answers land first, then two quiet seconds): every part there.
              for (let n = -1; n !== b.js.files; await b.p.waitForTimeout(8000)) n = b.js.files;
            }
            const files = b.js.files;
            const up = b.p.evaluate(till, { tap: x.tap, sel: x.up, most: 30_000 });
            const is = b.p.evaluate(till, { tap: "0", sel: x.is, most: 30_000 });
            (got[port] ??= { up: [], is: [], all: [] }).up.push((await up) ?? 30_000);
            got[port].is.push((await is) ?? 30_000);
            got[port].all.push(can + got[port].is.at(-1));
            if (settled && port === AFTER) late += b.js.files - files;
            if (i === 0 && port === AFTER) await shot(b.p, `${name}${settled ? "-settled" : ""}`);
            await b.close();
          }
        const [a, z] = [got[PORTS[0]], got[AFTER]];
        const slower = settled && median(z.is) > median(a.is) * 1.2 && median(z.is) - median(a.is) > 150;
        const never = z.is.some((ms) => ms >= 30_000);
        // At once after the load its code may still be on its way: the sheet is up as soon as it was, and it's itself no later from the page being asked for.
        const slowUp = median(z.up) > median(a.up) * 1.2 && median(z.up) - median(a.up) > 150;
        const slowAll = !settled && median(z.all) > median(a.all) * 1.05;
        say(!slower && !slowUp && !slowAll && !never, `${name}, ${settled ? "once the page has settled" : "the moment it can be tapped"}: up in ${median(a.up)} ms to ${median(z.up)}, itself in ${median(a.is)} to ${median(z.is)}${settled ? `, ${late} files fetched for it` : `; from asking for the page, ${median(a.all)} to ${median(z.all)}`}`, JSON.stringify(got));
      }

    if (on("lost"))
      for (const [i, [name, x]] of Object.entries(parts).filter(([n]) => n !== "make").entries()) {
        const b = await phone(AFTER, { quick: true });
        let lost = false;
        await b.p.route("**/_next/static/chunks/**", (r) => (lost ? r.abort() : r.continue()));
        await b.p.goto(b.base + x.page, { waitUntil: "load" });
        await canTap(b.p, x);
        lost = true;
        await b.p.evaluate((t) => void (0, eval)(t), x.tap);
        const told = await b.p.locator("[data-later-failed]").first().waitFor({ timeout: 20_000 }).then(() => true, () => false);
        const words = told ? await b.p.locator("[data-later-failed]").first().innerText() : "";
        await shot(b.p, `${name}-lost`);
        const again = b.p.locator("[data-later-failed] button").first();
        if (told) await again.click();
        await b.p.waitForTimeout(1500);
        const still = told && (await again.isVisible());
        lost = false;
        if (still) await (i ? again.click() : b.p.evaluate(() => void window.dispatchEvent(new Event("online"))));
        const came = told && (await b.p.locator(x.is).first().waitFor({ timeout: 20_000 }).then(() => true, () => false));
        say(told && /Try again/.test(words) && still && came, `${name} with no signal: "${words.replace(/\s+/g, " ")}", still so tried again with none, and ${i ? "Try again" : "the signal's return"} opens it`, `told ${told}, still ${still}, came ${came}`);
        await b.close();
      }

    if (on("slow")) {
      const b = await phone(AFTER, { quick: true });
      let slow = false;
      await b.p.route("**/_next/static/chunks/**", async (r) => {
        if (slow) await new Promise((ok) => setTimeout(ok, 12_000));
        await r.continue();
      });
      await b.p.goto(b.base + parts.watch.page, { waitUntil: "load" });
      await canTap(b.p, parts.watch);
      slow = true;
      await b.p.evaluate((t) => void (0, eval)(t), parts.watch.tap);
      const said = await b.p.getByText("Still loading. Your connection is slow.").waitFor({ timeout: 14_000 }).then(() => true, () => false);
      await shot(b.p, "watch-slow");
      const came = await b.p.locator(parts.watch.is).first().waitFor({ timeout: 30_000 }).then(() => true, () => false);
      say(said && came, "twelve seconds on its way: it says it's still loading, and then it's itself", `said ${said}, came ${came}`);
      await b.close();
    }

    if (on("sparing")) {
      const b = await phone(AFTER, { quick: true, sparing: true });
      await b.p.goto(b.base + parts.start.page, { waitUntil: "load" });
      await canTap(b.p, parts.start);
      await b.p.waitForTimeout(1500);
      const files = b.js.files;
      await b.p.waitForTimeout(12_000);
      const none = b.js.files === files;
      const ms = await b.p.evaluate(till, { tap: parts.start.tap, sel: parts.start.is, most: 20_000 });
      say(none && ms !== null, `a phone saving data: nothing fetched in twelve quiet seconds, and Start a game opens (${ms} ms)`, `${b.js.files - files} files`);
      await b.close();
    }
  } finally {
    if (mine && !has("keep")) await fixture.down(pool);
    await pool.end();
  }
  console.log(bad ? `\n${bad} FAILED` : "\nall as it should be");
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
