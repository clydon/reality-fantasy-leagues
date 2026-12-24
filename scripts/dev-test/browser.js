// Dev-only test bank: an isolated headless Chromium for checking the UI locally (the Playwright MCP
// browser is often locked by the user's own Chrome). Finds Playwright in the npx cache and the
// newest Chromium it can in ms-playwright, so a Playwright update doesn't break it.
//
//   const { open } = require("./browser");
//   const { page, close } = await open({ user: "zt_tester", pass: "zt-pass-12345", width: 390, height: 844 });
//
// `motion: "on" | "off" | "reduce"` (or MOTION=...) and `watch: true` (or MOTION_WATCH=1) control and record
// animation in the page: see motion.js. Default on, as users see it.
//
// `BASE` (default http://localhost:3000) is the dev server; start it with `npm run dev` first.
//
// `phone: "<file>.json"` keeps one phone between runs (its storage: cookies and localStorage, Playwright's storageState), read
// if the file is there and written back on close: a person's own-pace clock and anything else the app keeps on the device.
//
// Off Windows (a cloud session's Linux container): Playwright is whatever `require("playwright")` resolves to, and the
// browser is `PLAYWRIGHT_CHROME` or /opt/pw-browsers/chromium when that exists, else Playwright's own.
//
// Never put a shell `timeout` around a script that opens this: when the time is up it kills the browser before the script, which then says
// "Page crashed" on whatever page it had reached, and the browser's own code for it is 0xC0000005, as if the page had broken it (2026-12-22:
// it held a release up for an hour). Give the script a limit of its own that ends it cleanly (crawl-copy.js --max-minutes).
const fs = require("fs");
const path = require("path");

const LOCAL = process.env.LOCALAPPDATA;
const BASE = process.env.BASE || "http://localhost:3000";
const motionTools = require("./motion");

function findPlaywright() {
  if (LOCAL) {
    const npx = path.join(LOCAL, "npm-cache", "_npx");
    if (fs.existsSync(npx))
      for (const d of fs.readdirSync(npx)) {
        const p = path.join(npx, d, "node_modules", "playwright");
        if (fs.existsSync(p)) return require(p);
      }
  }
  try {
    return require("playwright");
  } catch {
    throw new Error("playwright not found: run `npx playwright --version` once (Windows), or install it where `require(\"playwright\")` finds it");
  }
}

/** The browser to launch: a path, or null for Playwright's own. */
function findChrome() {
  for (const exe of [process.env.PLAYWRIGHT_CHROME, "/opt/pw-browsers/chromium"]) if (exe && fs.existsSync(exe)) return exe;
  if (!LOCAL) return null;
  const root = path.join(LOCAL, "ms-playwright");
  if (!fs.existsSync(root)) return null;
  const dirs = fs.readdirSync(root).filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => parseInt(b.slice(9)) - parseInt(a.slice(9)));
  for (const d of dirs) {
    const exe = path.join(root, d, "chrome-win64", "chrome.exe");
    if (fs.existsSync(exe)) return exe;
  }
  return null;
}

// `headers` go with every request the page makes (a check's stand-ins: { "x-gys-listings": tv.url }, fake-listings.js).
// The first-time tour (docs/PLAN-first-time-tour.md) plays over Home for an account that hasn't seen it; a check gets Home as
// it is (the gys_tour=off cookie: the home read counts it as seen) unless it asks for the tour with `tour: true`
// (check-new-tour.js).
// `video: <dir>` records the page as a .webm there at the viewport's size (story-motion.js: a design's motion, filmed); the file is
// written when the browser closes (`page.video().path()`).
// TEXT=2 (the phone's text size at 200%, as Android's and Safari's setting scales every size, px ones too), for any script that opens a
// page here (lane 7 part 19).
// SIGN_IN_RETRY=1: a production server's sign-in limit (three every ten seconds) is waited out, for a check that signs in often.
// `keep: true` (open's and api's): the user's session kept and reused rather than signing in again (sessionOf, below).
// `quiet` (what open gives back): waits until the page's own reads are in, and none has gone out for half a second. `patient: true`: every click
// waits for that first. A phone that kept a page shows it at once and asks again behind it, and a tap on something new in the third of a second
// after the answers land does nothing, by design (src/new/kept-reads.tsx onTap): no person is that quick, and a check is.
// `beside: true`: a show's Episodes tab draws the episodes either side of the one it's on, for a swipe to bring in, as it does for people. A check
// that isn't about the swipe has the one page to itself (the gys_beside=off cookie), so each thing on it is there once.
async function open({ user, pass, width = 390, height = 844, motion = process.env.MOTION || "on", watch = !!process.env.MOTION_WATCH, headers, tour = false, video = null, keep = false, phone = null, patient = false, beside = false, front = process.env.START_FRONT === "1", worker = true } = {}) {
  const exe = findChrome();
  const browser = await findPlaywright().chromium.launch(exe ? { executablePath: exe } : {});
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: width < 600,
    // A release has a service worker, which asks in the page's place: page.route() sees none of it (`worker: false` for a check that holds a read back).
    ...(worker ? {} : { serviceWorkers: "block" }),
    reducedMotion: motion === "reduce" ? "reduce" : "no-preference",
    ...(video ? { recordVideo: { dir: video, size: { width, height } } } : {}),
    ...(phone && fs.existsSync(phone) ? { storageState: phone } : {}),
  });
  await motionTools.install(context, { mode: motion, watch });
  if (process.env.TEXT)
    await context.addInitScript((k) => {
      const size = () => {
        if (document.getElementById("zt-text-size") || !document.head) return;
        const s = document.createElement("style");
        s.id = "zt-text-size";
        s.textContent = `html { -webkit-text-size-adjust: ${k * 100}% !important; text-size-adjust: ${k * 100}% !important; }`;
        document.head.appendChild(s);
      };
      size();
      document.addEventListener("DOMContentLoaded", size);
    }, Number(process.env.TEXT));
  // Shot hygiene (the main session, 2026-12-21): Next's dev indicator (the "N" button, its portal) never shows in a frame. Added to
  // every document the context opens, so it outlives a navigation (a style added to the first page alone is lost on the next).
  await context.addInitScript(() => {
    const hide = () => {
      if (document.getElementById("zt-hide-next-dev")) return;
      const s = document.createElement("style");
      s.id = "zt-hide-next-dev";
      s.textContent = "nextjs-portal,[data-nextjs-dev-tools-button],[data-next-badge-root]{display:none!important}";
      (document.head || document.documentElement).appendChild(s);
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hide);
    else hide();
  });
  // Start a game opens on one game already made, its first move the start (first-card-shape.md); a check that taps through the gallery and
  // Start it gets those (the page reads this note, bold-sheet.tsx), unless it's about the front (START_FRONT=1, or `front: true`).
  if (!front) await context.addInitScript(() => { try { localStorage.setItem("gys_start", "gallery"); } catch {} });
  // A replayed game is in a made-up league (football/zt-live) with real players: their real pictures.
  await context.route(/headshots\/zt-live\//, (r) => r.continue({ url: r.request().url().replace("headshots/zt-live/", `headshots/${process.env.ZT_SPORT || "nfl"}/`) }));
  if (headers) await context.setExtraHTTPHeaders(headers);
  if (!tour) await context.addCookies([{ name: "gys_tour", value: "off", url: BASE }]);
  if (!beside) await context.addCookies([{ name: "gys_beside", value: "off", url: BASE }]);
  if (user && keep) {
    const cookie = await sessionOf(user, pass);
    await context.addCookies(cookie.split("; ").map((c) => ({ name: c.slice(0, c.indexOf("=")), value: c.slice(c.indexOf("=") + 1), url: BASE })));
  } else if (user) {
    const ask = () => context.request.post(BASE + "/api/auth/sign-in/username", { data: { username: user, password: pass }, headers: { origin: BASE } });
    let r = await ask();
    for (let i = 0; process.env.SIGN_IN_RETRY && r.status() === 429 && i < 8; i++) {
      await new Promise((ok) => setTimeout(ok, 2500 * (i + 1)));
      r = await ask();
    }
    if (!r.ok()) throw new Error("sign-in failed: " + r.status() + " " + (await r.text()));
  }
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  // A failed load says which resource it was (the console's own text doesn't). The browser's own ask for /favicon.ico isn't the
  // page's: the app serves its icons from app/icon*.png on purpose (layout.tsx), so that 404 is noise.
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const url = /^Failed to load resource/.test(m.text()) ? (m.location()?.url ?? "") : "";
    if (/\/favicon\.ico$/.test(url)) return;
    errors.push(url ? `${m.text()} ${url}` : m.text());
  });
  const close = async () => {
    if (phone) await context.storageState({ path: phone }).catch(() => {});
    await browser.close();
  };
  const quiet = readsOf(page);
  if (patient) patientOn(page, quiet);
  return { page, errors, BASE, close, quiet, settle: () => motionTools.settle(page), motion: motionTools.motionApi(page) };
}

/** Waits for a page's reads (its /api/ requests): none out, and none gone out for `still` ms; `most` at the longest. */
function readsOf(page) {
  let out = 0;
  let last = 0;
  const ours = (r) => new URL(r.url()).pathname.startsWith("/api/");
  page.on("request", (r) => ours(r) && (out++, (last = Date.now())));
  for (const e of ["requestfinished", "requestfailed"]) page.on(e, (r) => ours(r) && ((out = Math.max(0, out - 1)), (last = Date.now())));
  return async (still = 500, most = 15000) => {
    const from = Date.now();
    while ((out > 0 || Date.now() - last < still) && Date.now() - from < most) await page.waitForTimeout(50);
  };
}
/** Every click on `page` waits for its reads first. */
const PATIENT = new WeakMap();
function patientOn(page, quiet) {
  const locator = Object.getPrototypeOf(page.locator("body"));
  if (!locator.click.patient) {
    const click = locator.click;
    locator.click = async function (...a) {
      const quiet = PATIENT.get(this.page());
      if (quiet) {
        // There first (a page just opened hasn't asked for anything yet), then its reads in, and half a second after them.
        await this.first().waitFor({ state: "attached", timeout: a[0]?.timeout ?? 30000 }).catch(() => {});
        await quiet();
      }
      return click.apply(this, a);
    };
    locator.click.patient = true;
  }
  PATIENT.set(page, quiet);
}

// The API as one signed-in user, without a browser: for checks that only need the routes (claims,
// moves, refusals). `call` resolves { status, body } and never throws on an HTTP error, so a check can
// assert a refusal as easily as a success.
//
//   const { api } = require("./browser");
//   const sam = await api({ user: "zt_wplayer", pass: "zt-pass-12345" });
//   const { status, body } = await sam.call("PUT", `/api/leagues/${id}/waivers/claims`, { pickupIds: [] });
// `headers` go with every call (a check's stand-in bot: { "x-gys-bot": bot.url }, fake-bot.js).
async function api({ user, pass, headers = {}, keep = false }) {
  const cookie = keep ? await sessionOf(user, pass) : await signIn(user, pass, { retry: !!process.env.SIGN_IN_RETRY });
  async function call(method, url, body) {
    const res = await fetch(BASE + url, {
      method,
      headers: { cookie, origin: BASE, ...headers, ...(body === undefined ? {} : { "content-type": "application/json" }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    let parsed = text;
    try { parsed = JSON.parse(text); } catch { /* not JSON: keep the text */ }
    return { status: res.status, body: parsed };
  }
  // The raw Response, for a body that isn't JSON either way (a picture's bytes up, an image down: step 15's check-new-settings.js).
  async function raw(method, url, { body, type } = {}) {
    return fetch(BASE + url, { method, headers: { cookie, origin: BASE, ...headers, ...(type ? { "content-type": type } : {}) }, body });
  }
  return { user, call, raw };
}

/** Signs in: the session's cookies as one Cookie header. `retry`: a 429 (Better Auth's sign-in limit) waits and tries again. */
async function signIn(user, pass, { retry = true } = {}) {
  for (let i = 0; ; i++) {
    const r = await fetch(BASE + "/api/auth/sign-in/username", {
      method: "POST",
      headers: { "content-type": "application/json", origin: BASE },
      body: JSON.stringify({ username: user, password: pass }),
    });
    if (r.status === 429 && retry && i < 8) {
      await new Promise((ok) => setTimeout(ok, 2500 * (i + 1)));
      continue;
    }
    if (!r.ok) throw new Error(`sign-in as ${user} failed: ${r.status} ${await r.text()}`);
    return r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  }
}
// A user's session kept (keep: true): signing in again for every page a check opens runs into Better Auth's sign-in limit on a
// production server (a few in 10 s; a dev server has none) and costs each open a round trip. Per server and user, in memory and in
// .ui-atlas/sessions/ (gitignored: local test accounts only), checked with /api/me before it's used, signed in again when it's gone.
const SESSIONS = new Map();
const sessionFile = (user) => path.resolve(".ui-atlas", "sessions", `${new URL(BASE).host.replace(/[^\w.-]/g, "_")}-${user}.json`);
async function sessionOf(user, pass) {
  const key = `${BASE}|${user}`;
  let cookie = SESSIONS.get(key);
  if (!cookie) {
    try {
      cookie = JSON.parse(fs.readFileSync(sessionFile(user), "utf8")).cookie;
    } catch {
      cookie = null;
    }
  }
  const live = cookie && (await fetch(BASE + "/api/me", { headers: { cookie } }).then((r) => r.status === 200).catch(() => false));
  if (!live) {
    cookie = await signIn(user, pass);
    fs.mkdirSync(path.dirname(sessionFile(user)), { recursive: true });
    fs.writeFileSync(sessionFile(user), JSON.stringify({ user, base: BASE, at: new Date().toISOString(), cookie }));
  }
  SESSIONS.set(key, cookie);
  return cookie;
}

/** A real finger on the page (the browser's own touch events, so it scrolls, is held or let go as one does): `down`, `move`, `up`, and `drag` from one
 *  place to another in `ms`, held there for `hold` before it's let go (none: a flick), or not let go at all (`keep`). A drag's moves each wait for the
 *  page, so it's never quick, however few its `ms`: `swipe` is a thumb at a steady `speed`, px a ms, let go at it, each move stamped with its own time. */
async function finger(page) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type, at) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: at ? [{ x: at[0], y: at[1] }] : [] });
  const f = { down: (...at) => send("touchStart", at), move: (...at) => send("touchMove", at), up: () => send("touchEnd") };
  const rest = (ms) => new Promise((ok) => setTimeout(ok, ms));
  f.drag = async ([x0, y0], [x1, y1], { ms = 200, steps = 12, hold = 0, keep = false } = {}) => {
    await f.down(x0, y0);
    for (let i = 1; i <= steps; i++) {
      await rest(ms / steps);
      await f.move(x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps);
    }
    if (hold) await rest(hold);
    if (!keep) await f.up();
  };
  f.swipe = async ([x0, y0], [x1, y1], speed) => {
    const ms = Math.hypot(x1 - x0, y1 - y0) / speed;
    const steps = Math.max(2, Math.round(ms / 8));
    const [from, wall] = [performance.now() + 5, Date.now() / 1000 + 0.005];
    const sent = [];
    const at = async (t, type, points) => {
      const wait = from + t - performance.now();
      if (wait > 6) await rest(wait - 4);
      while (performance.now() < from + t);
      sent.push(cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points, timestamp: wall + t / 1000 }));
    };
    await at(0, "touchStart", [{ x: x0, y: y0 }]);
    for (let i = 1; i <= steps; i++) await at((ms * i) / steps, "touchMove", [{ x: x0 + ((x1 - x0) * i) / steps, y: y0 + ((y1 - y0) * i) / steps }]);
    await at(ms + 2, "touchEnd", []);
    await Promise.all(sent);
  };
  return f;
}

// The headless Chromium alone, for a check with no app server (check-espn-browser.js: a page on its own origin asking ESPN).
async function launch() {
  return findPlaywright().chromium.launch({ executablePath: findChrome() });
}

/** Opens one of Settings' folds (src/new/settings/controls.tsx Fold: notify, auto, sharing, couches, ai, account)
 *  if it's shut, and waits for it. Folds start shut on every visit. */
async function openFold(page, id) {
  const fold = page.locator(`[data-fold="${id}"]`);
  await fold.waitFor({ timeout: 30000 });
  if ((await fold.getAttribute("data-open")) !== "open") await fold.locator(":scope > button").click();
  await page.waitForFunction((i) => document.querySelector(`[data-fold="${i}"]`)?.getAttribute("data-open") === "open", id, { timeout: 5000 });
}

/** On through a reveal: a tap at the top edge of its stage ([data-stage]), never its middle, where "Your night" has a line a game, each a
 *  button that opens that game's slide (src/new/show/your-night.tsx). `x`: how far across; the left (0.1) goes back one. */
async function tapStage(stage, x = 0.7) {
  const box = await stage.boundingBox();
  if (!box) throw new Error("no reveal stage to tap");
  await stage.click({ position: { x: Math.round(box.width * x), y: 8 } });
}

/** Channels draws the show either side of the one on screen as well (hub/channels/channels.tsx `data-beside`): what's looked for on this page by a
 *  mark of its own (`[data-act]`, `[data-where] …`) is the one on screen's. */
function onScreen(page) {
  const all = page.locator.bind(page);
  page.locator = (sel, o) => all(typeof sel === "string" ? sel.replace(/^((?:\[data-[^\]]+\])+)(?=$|[ :,>])/, "$1:not([data-beside] *)") : sel, o);
  return page;
}

module.exports = { onScreen, open, api, launch, BASE, openFold, finger, tapStage };
