// Dev-only frame-by-frame check for flashes of unloaded content (the user, 2026-10-29: "content that isn't loaded yet, or
// content that shows and then disappears"), in a real browser against the dev server, as new-fixture.js's alex, at --width
// (390 by default). Each journey goes somewhere (a tap from the hub, or a fresh load) while the page records itself:
//   - every frame's visible text (not hidden, anywhere on the page), in the page, from the first script on (a requestAnimationFrame loop, timestamped);
//   - its layout shifts (PerformanceObserver 'layout-shift', the browser's own measure);
//   - with --shots=<dir>, the screen itself as it paints (CDP's screencast), a JPEG per frame, named by milliseconds.
// Once the page has settled (no change for 1.5 s), a line of text that was on screen during the journey and isn't any more
// is a flash ("shown, then gone"), unless the journey's page went from one route to another (the page it left) or the
// line is a clock's. A journey passes with no flash and its layout shift under 0.1 (the browser's "good").
//
//   node scripts/lane.js dev                         (in another terminal; BASE from .env.local)
//   node scripts/dev-test/check-flashes.js [--width=390] [--only=<journey>] [--shots=<dir>] [--keep] [--warm]
//
// Journeys: hub-upnext (Home's Go to show, under the show's name; the user's example), hub-show (the lit poster, tapped again), tab-<tab> (the
// show's tab bar from Tonight: Episodes, Games, Cast, Chat, which opens at its newest message), and fresh loads
// of the hub, the show's Tonight, Episodes, Games, Cast, Chat, Settings. --warm visits each page once first (the dev
// server compiles a page the first time it's asked for, which is a dev-only wait). Brings new-fixture.js up and takes it
// down (--keep leaves it: sign in as zt_nd_alex / zt-pass-12345); touches zt-nd rows only; refuses a non-local database.
// Prints PASS/FAIL per journey with what flashed, exits non-zero on a FAIL.
//
// The slow filmstrip (docs/DESIGN-PROCESS.md, "A slow filmstrip"; the user, 2026-12-18): `--slow[=ms]` holds every read of the
// show's own (/api/seasons/<id>/..., not the home's, which a visit has from the hub) about 15 s, as production's slow server did,
// and the journey waits past it before it settles; `--frames=1,4,10` (seconds, the default with --slow) saves the screen at each
// time after the journey starts, and once it's loaded, to <--shots>/<journey>/at-<s>s.png and loaded.png. The rule is the same:
// nothing on screen earlier may be gone at the end. A wait's own words are the one thing allowed to go: anything inside a
// [data-wait] element (show/wait-bar.tsx: Tonight's "Loading what's next…") is left out of the record, and so is Home's "Loading your couch…".
// Tonight appears once, whole (the user's review, 2026-12-18): a frame on Tonight with what sits under its control (the start card, the
// up-next card, the strip: [data-under-control]) on screen while Tonight's own sections are still held is two waves, and fails the
// journey too. So does Tonight's mark line, the timeline's track or its foot moving once on the page (BACKLOG 532: by layout, so
// the bumper's transforms aren't a move). games-tonight (the tab bar from Games) and again-tonight (back to Home from Games, then the show again with no bumper, as
// with motion off or a link) are the ways an earlier "whole" could have shown them early (the third review, 2026-12-18, finding 2).
// `--world=pace` runs it on pace-night-fixture.js's world (casey behind on an airing show, every game at their own pace, every
// move in), `--world=watcher` on the same world with no games of casey's (a watcher: follows the show, up to Ep 3, plays nothing;
// the couch's games are there to join), `--world=night` on night-fixture.js's (jordan, Ep 6's results in, not revealed; `--phase=` passes another phase);
// both sign in as that world's viewer, and the hub-to-show journeys need new-fixture's alex (use --only=load-tonight).
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path_ = require("path");
const { Pool } = require("pg");
const { open } = require("./browser");
const fixture = require("./new-fixture");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-flashes runs against a local database only");

const args = process.argv.slice(2);
const arg = (k) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || null;
const width = Number(arg("width") || 390);
const only = arg("only");
const shots = arg("shots");
const keep = args.includes("--keep");
const warm = args.includes("--warm");
const world = arg("world") || "new";
const slowArg = args.find((a) => a === "--slow" || a.startsWith("--slow="));
const slow = slowArg ? Number(slowArg.split("=")[1] || 15000) : 0;
const frameTimes = (arg("frames") || (slow ? "1,4,10" : "")).split(",").filter(Boolean).map(Number);

let failures = 0;
function check(ok, what, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `\n      ${detail.split("\n").join("\n      ")}` : ""}`);
  if (!ok) failures++;
}

// In the page, before its scripts: the visible text of each frame that changed, and the layout shifts.
function recorder() {
  const log = [];
  const shifts = [];
  window.__flash = { log, shifts, t0: performance.now() };
  let last = "";
  const visibleText = () => {
    const out = [];
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const t = n.textContent.replace(/\s+/g, " ").trim();
      if (!t) continue;
      const el = n.parentElement;
      // A wait's own words ([data-wait]: "Loading what's next…"; Home's "Loading your couch…") are allowed to go.
      if (!el || el.closest("script, style, noscript, [aria-hidden=true], [data-wait], [data-home-loading], nextjs-portal, [data-nextjs-toast]")) continue;
      if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      // Anywhere on the page: pushed below the fold isn't gone (the layout shift says it moved).
      out.push(t);
    }
    return out;
  };
  // Where Tonight's header parts stand (BACKLOG 532): your mark's line, the timeline's track and its foot, by layout (offsets, so the
  // bumper's and the arrival's transforms aren't a move). Logged whenever one of them changes.
  const places = [];
  window.__flash.places = places;
  const layoutY = (el) => {
    if (!el || !el.offsetParent) return null;
    let y = 0;
    for (let e = el; e; e = e.offsetParent) y += e.offsetTop;
    return y;
  };
  const foot = (el) => (layoutY(el) == null ? null : layoutY(el) + el.offsetHeight);
  let lastPlace = "";
  const frame = () => {
    if (document.body) {
      const place = { mark: layoutY(document.querySelector("[data-progress]:not([data-progress-compact]) [data-progress-mark] b")), run: layoutY(document.querySelector("[data-ruler-run]")), foot: foot(document.querySelector("[data-ruler]")) };
      const pk = JSON.stringify(place);
      if (pk !== lastPlace) {
        lastPlace = pk;
        places.push({ t: Math.round(performance.now()), path: location.pathname, ...place });
      }
      const lines = visibleText();
      const key = lines.join("\n");
      if (key !== last) {
        last = key;
        // Two waves: what's under Tonight's control on screen before Tonight's own sections are.
        const under = document.querySelector("[data-under-control]");
        const tab = document.querySelector('[data-tab="tonight"]');
        const wave =
          location.pathname.endsWith("/tonight") && !!under && !under.hidden && !!under.textContent.trim() && under.checkVisibility({ visibilityProperty: true }) && (!tab || !tab.closest("[data-loaded]"));
        log.push({ t: Math.round(performance.now()), path: location.pathname, lines, wave });
      }
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) if (!e.hadRecentInput)
          shifts.push({
            t: Math.round(e.startTime),
            value: e.value,
            // What moved, for the reader (a tag and its data- or class names, and how far): saved to <--shots>/<journey>/places.json.
            from: (e.sources || []).map((x) => {
              const n = x.node && x.node.nodeType === 1 ? x.node : x.node?.parentElement;
              const at = n ? `${n.tagName.toLowerCase()}${[...n.attributes].filter((a) => a.name.startsWith("data-")).map((a) => `[${a.name}]`).join("")}.${String(n.className || "").split(" ").slice(0, 3).join(".")}` : "?";
              return `${at} ${Math.round(x.previousRect.y)}->${Math.round(x.currentRect.y)}`;
            }),
          });
    }).observe({ type: "layout-shift", buffered: true });
  } catch {}
}

// Clocks and countdowns change by themselves: "in 3 days", "NOW 1:59 PM", "2h", "5d".
const CLOCKISH = /^(now\b.*|\d{1,2}:\d{2}\s?(am|pm)?|in \d+.*|\d+[smhd]|.*\bago)$/i;

/** What was on screen during the journey and isn't once it settled, on the page it ended on. */
function analyse(log, endPath) {
  if (!log.length) return { flashes: [], frames: 0 };
  const final = new Set(log.at(-1).lines);
  const onEnd = log.filter((f) => f.path === endPath);
  const gone = new Map();
  for (const f of onEnd) {
    for (const l of f.lines) {
      if (final.has(l) || CLOCKISH.test(l) || gone.has(l)) continue;
      const lastSeen = [...onEnd].reverse().find((g) => g.lines.includes(l));
      gone.set(l, { from: f.t, to: lastSeen.t });
    }
  }
  return { flashes: [...gone].map(([line, w]) => ({ line, ...w })), frames: log.length };
}

(async () => {
  const pool = new Pool({ connectionString: DB });
  let close = async () => {};
  try {
    const f =
      world === "pace" || world === "watcher"
        ? await require("./pace-night-fixture").up(pool, world === "watcher" ? { games: 0 } : {})
        : world === "night"
          ? await require("./night-fixture").up(pool, { phase: arg("phase") || "results" })
          : { ...(await fixture.up(pool)), viewer: "alex" };
    const b = await open({ user: fixture.username(f.viewer), pass: fixture.PASSWORD, width, motion: "on" });
    close = b.close;
    const { BASE } = b;
    const context = b.page.context();
    await context.addInitScript(recorder);
    const S = `/show/${f.seasonId}`;

    const settle = async (page) => {
      // No new frame for 1.5 s, or 15 s in all.
      const end = Date.now() + 15000;
      let n = -1;
      let still = 0;
      while (Date.now() < end && still < 1500) {
        await page.waitForTimeout(250);
        const m = await page.evaluate(() => window.__flash.log.length).catch(() => n);
        still = m === n ? still + 250 : 0;
        n = m;
      }
    };

    if (slow) {
      // A visit comes from the hub: Home's reads kept on the phone (kept-reads.tsx), as production's user had them.
      const hub = await context.newPage();
      await hub.goto(BASE + "/home", { waitUntil: "load" });
      await settle(hub);
      await hub.close();
      // The show's own reads held, alone or in a batch (/api/screen?p=...: a batch holding one waits for it).
      const held = (u) => [u.pathname, ...(u.pathname === "/api/screen" ? u.searchParams.getAll("p") : [])].some((x) => x.startsWith(`/api/seasons/${f.seasonId}/`));
      await context.route(held, async (route) => {
        await new Promise((r) => setTimeout(r, slow));
        await route.continue().catch(() => {});
      });
    }

    // One journey failing (a link not there, a page that never loads) is its FAIL; the rest still run.
    async function journey(name, steps) {
      if (only && only !== name) return;
      await walk(name, steps).catch((e) => check(false, `${name}: didn't finish`, String(e).split(String.fromCharCode(10))[0]));
    }
    async function walk(name, { from, go, endPath }) {
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(String(e)));
      let cdp = null;
      const dir = shots && path_.join(shots, name);
      if (from) {
        await page.goto(BASE + from, { waitUntil: "load" });
        // Held reads: the page it starts from is loaded once they've landed (a skeleton that doesn't change for 1.5 s isn't loaded).
        if (slow) await page.waitForTimeout(slow + 2500);
        await settle(page);
      }
      if (dir) {
        fs.mkdirSync(dir, { recursive: true });
        cdp = await context.newCDPSession(page);
        let t0 = null;
        cdp.on("Page.screencastFrame", async (fr) => {
          t0 ??= fr.metadata.timestamp;
          fs.writeFileSync(path_.join(dir, `${String(Math.round((fr.metadata.timestamp - t0) * 1000)).padStart(5, "0")}.jpg`), Buffer.from(fr.data, "base64"));
          await cdp.send("Page.screencastFrameAck", { sessionId: fr.sessionId }).catch(() => {});
        });
        await cdp.send("Page.startScreencast", { format: "jpeg", quality: 70, everyNthFrame: 1 });
      }
      // From here on is the journey: what was logged before it (the page it started on) is left out.
      const startAt = from ? await page.evaluate(() => performance.now()) : 0;
      const began = Date.now();
      // The filmstrip: the screen at each time after the journey starts, taken beside it as it loads.
      const strip =
        dir && frameTimes.length
          ? Promise.all(
              frameTimes.map(async (sec) => {
                await new Promise((r) => setTimeout(r, Math.max(0, began + sec * 1000 - Date.now())));
                await page.screenshot({ path: path_.join(dir, `at-${String(sec).padStart(2, "0")}s.png`) }).catch(() => {});
              })
            )
          : null;
      await go(page);
      // Held reads: nothing settles before they land.
      if (slow) await page.waitForTimeout(Math.max(0, began + slow + 2500 - Date.now()));
      await strip;
      await settle(page);
      if (dir && frameTimes.length) await page.screenshot({ path: path_.join(dir, "loaded.png") });
      if (cdp) await cdp.send("Page.stopScreencast").catch(() => {});
      const { log, shifts, places } = await page.evaluate(() => window.__flash);
      const path = new URL(page.url()).pathname;
      const within = log.filter((x) => x.t >= startAt);
      const { flashes, frames } = analyse(within, endPath?.(path) ?? path);
      const cls = shifts.filter((s) => s.t >= startAt).reduce((a, s) => a + s.value, 0);
      const waves = within.filter((x) => x.wave);
      // Tonight's mark line and timeline never move once they're on the page (BACKLOG 532): each part's first place is its place.
      const moved = [];
      const endP = endPath?.(path) ?? path;
      for (const k of ["mark", "run", "foot"]) {
        const seen = places.filter((x) => x.t >= startAt && x.path === endP && x[k] != null);
        const first = seen[0];
        const off = first && seen.find((x) => Math.abs(x[k] - first[k]) > 0.5);
        if (off) moved.push(`${{ mark: "the mark line", run: "the timeline's track", foot: "the timeline's foot" }[k]} moved ${Math.round(off[k] - first[k])} px at ${Math.round(off.t - startAt)} ms`);
      }
      const detail = [
        ...flashes.map((x) => `shown ${Math.round(x.from - startAt)}-${Math.round(x.to - startAt)} ms, then gone: "${x.line.slice(0, 90)}"`),
        waves.length ? `two waves: what's under the control on screen before Tonight's own sections, ${waves.length} frames from ${Math.round(waves[0].t - startAt)} ms` : "",
        cls >= 0.1 ? `layout shift ${cls.toFixed(3)}` : "",
        ...moved,
        ...errors,
      ].filter(Boolean);
      check(!flashes.length && !waves.length && !moved.length && cls < 0.1 && !errors.length, `${name}: ${frames} frames to ${path}, layout shift ${cls.toFixed(3)}`, detail.join("\n"));
      // The chat opens at its newest message (it scrolls once it's on screen).
      if (/\/chat$/.test(path)) {
        const gap = await page.evaluate(() => document.documentElement.scrollHeight - window.scrollY - window.innerHeight);
        check(gap < 140, `${name}: the chat opens at its newest message`, `${Math.round(gap)} px above the bottom`);
      }
      if (dir) fs.writeFileSync(path_.join(dir, "frames.json"), JSON.stringify(within, null, 1));
      if (dir) fs.writeFileSync(path_.join(dir, "places.json"), JSON.stringify({ places: places.filter((x) => x.t >= startAt), shifts: shifts.filter((x) => x.t >= startAt) }, null, 1));
      await page.close();
    }

    if (warm) {
      const page = await context.newPage();
      for (const p of ["/home", `${S}/tonight`, `${S}/episodes`, `${S}/games`, `${S}/cast`, `${S}/chat`, "/settings"]) {
        await page.goto(BASE + p, { waitUntil: "load" });
        await settle(page);
      }
      await page.close();
    }

    const tap = (sel) => async (page) => {
      await page.locator(sel).first().click();
      await page.waitForURL((u) => u.pathname.startsWith(S), { timeout: 20000 });
    };
    await journey("hub-upnext", { from: "/home", go: tap(`[data-door] a[href^="${S}"]`) });
    // A tab of the show by its tab bar, from Tonight.
    const tabTo = (name) => async (page) => {
      // Next's dev badge sits over the first tab (Tonight); production has none.
      await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
      await page.locator("nav[aria-label=Show] a", { hasText: new RegExp(`^${name}`, "i") }).click();
      await page.waitForURL((u) => u.pathname === `${S}/${name.toLowerCase()}`, { timeout: 20000 });
    };
    for (const t of ["Episodes", "Games", "Cast", "Chat"]) await journey(`tab-${t.toLowerCase()}`, { from: `${S}/tonight`, go: tabTo(t) });
    // Tonight after another tab of the show has said the page is whole (the third review, finding 2): its own sections, once.
    await journey("games-tonight", { from: `${S}/games`, go: tabTo("Tonight") });
    // The show again with no bumper (motion off, or a link): back to Home from Games, then Go to show.
    await journey("again-tonight", {
      from: `${S}/games`,
      go: async (page) => {
        await page.locator("button", { hasText: /^\s*Home\s*$/ }).first().click();
        await page.waitForURL((u) => u.pathname === "/home", { timeout: 20000 });
        await page.evaluate(() => (window.__ndMotion = "off"));
        await page.locator(`[data-door] a[href^="${S}"]`).first().click({ timeout: 30000 });
        await page.waitForURL((u) => u.pathname === `${S}/tonight`, { timeout: 20000 });
      },
    });
    await journey("hub-show", { from: "/home", go: tap(`[data-tile="${S.split("/").pop()}"][aria-current]`) });
    for (const [name, p] of [
      ["load-hub", "/home"],
      ["load-tonight", `${S}/tonight`],
      ["load-episodes", `${S}/episodes`],
      ["load-games", `${S}/games`],
      ["load-cast", `${S}/cast`],
      ["load-chat", `${S}/chat`],
      ["load-settings", "/settings"],
    ]) {
      await journey(name, { go: (page) => page.goto(BASE + p, { waitUntil: "commit" }) });
    }
  } catch (e) {
    console.error(e);
    failures++;
  } finally {
    await close().catch(() => {});
    if (!keep) await fixture.down(pool);
    await pool.end();
    console.log(failures ? `\n${failures} failed` : "\nall passed");
    process.exit(failures ? 1 : 0);
  }
})();
