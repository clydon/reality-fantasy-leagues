// The settings overhaul's frames (docs/PLAN-settings-overhaul.md, Round 0; the audit: docs/design-round/settings-audit.md): every
// settings place in the app, in the roles that see it, shot at a phone's size for the round's screenshot story. One list serves
// before and after: a missing selector is skipped, not failed, so the same ids can be shot again once a round has built.
//
// The people (new-fixture.js's zt_nd couch, solo-fixture.js, and a site admin made here):
//   alex     owns the couch, runs its three Survivor games (Commissioner), and is on a second couch (ZT Extra) with casey
//   riley    a Game admin in the lineup game; follows ZT Traitors 5 openly (through Episode 2), a show they don't play
//   jordan   a player; follows ZT Traitors 5 privately (through 4)
//   sam      a player two episodes behind (through 3)
//   zt_so_alex  on no couch (solo)
//   zt_nd_desk  a site admin, for the desk's frames (removed with the zt_nd people by new-fixture's down)
//
// Situations by id (--only=<regex on the id>), grouped by what the settings are about:
//   you-*      your Settings (whole page as alex, jordan, solo; each fold open), your profile, the hub's sheet
//   show-*     a show's ⋯ menu (a runner, a player), Everything else, its Notifications, Where you are (a show you only
//              follow; a show you play, behind)
//   couch-*    Your couches, a couch's sheet (its owner, a member)
//   game-*     a game's ⋯ (a player), a game's settings (its Commissioner, a Game admin)
//   run-*      Backstage's home and pages (Results, Waivers, Scoring rules, Members & roles, Game settings, Recent changes)
//   desk-*     the desk's Settings tab and a season's Setup, as the site admin
//   desk-r0-*  every desk page as today's "before" for the admin rounds, plus a night with a split result (its home row, its
//              episode, its own page), the header's View as, the hub's Site admin row, a report, and Manage this game (alex) for
//              admin beside game making. Real names are swapped for made-up ones and lists searched to zt rows (made-up names,
//              below): the run fails if a real one is left in a frame's words
//   desk-r1-*  admin Round 1's bars and the hub's dot, drawn by the round's mock (inject, below) over real renders of today's app
//   r1-*       settings Round 1, as built (docs/design-round/settings-r1-spec.md): Your settings in each phone state (off and nothing
//              reaches you, on, another phone gets them, blocked, an iPhone in Safari), solo, the site admin; its pages
//              (Notifications, When results show, Privacy, Your shows couches and games, Your account, Your phones, Install the
//              app); a show's Notifications (mute, muted); a couch's chat row; the hub's gear and the bell's foot
//   r4-*       settings Round 4, the words and the ripple (docs/design-round/settings-r4-spec.md): Start a game's details and waiver
//              feels, the one Recommended tag (Manage this game, Your settings), the rulebook's Customize, the pool's Leave as a
//              hold, a hold's Not now, How it plays with 3b's two rules, and a face's colour on Who's playing and on waivers
//   r3b-*      settings Round 3b, as built (docs/design-round/settings-r3b-spec.md): the lock's states, How it plays' new lines, a
//              moment gained with the players' vote, someone who hasn't picked, a runner's job under the strip
//   r2-*       settings Round 2, as built (docs/design-round/settings-r2-spec.md): the show bar's gear; a show's settings page for a
//              player, a follower, someone behind, solo and a finished season, with When a new episode airs and When results show
//              here opened and their asks; the ⋯ after (a runner, a player); Where you are from the page (a follower, a player);
//              Mute with Until the next episode; a game's ⋯ and Leave this game's hold; the hub's couch name, Your couches, a
//              couch's sheet and Make someone else the owner's confirm; When results show's list of shows
// A situation can set this phone up (`init`: stand-ins for the browser's PushManager and permission, never a real push service),
// put rows in first and take them out after (`db`, `undo`: zt_nd_ people only), and scroll a part into view before the frame
// (`scroll`).
// For each it keeps <id>.jpg (the first view), <id>.full.jpg (unless first-view only), <id>.txt (the page's words) and prints
// OVERLAP lines (words over words: overlaps.js), then index.json (each id with its who, where and lens).
//
// Needs: the app (BASE in .env.local; in the settings lane, `node scripts/lane.js dev settings`). Brings the fixtures up and takes
// them down after unless --keep. zt_nd_ and zt_so_ rows only; refuses a non-local database. Shares new-fixture's zt_nd couch:
// never run beside another check on it.
// Run:   node scripts/dev-test/story-settings.js [--out=.ui-atlas/stories/settings-r0/before] [--width=390 --height=844] [--only=<regex>] [--keep]
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Pool } = require("pg");
const { open } = require("./browser");
const { overlapsIn } = require("./overlaps");
const fixture = require("./new-fixture");
const solo = require("./solo-fixture");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const has = (k) => args.includes(`--${k}`);
const W = Number(opt("width", 390)), H = Number(opt("height", 844));
const OUT = path.resolve(opt("out", ".ui-atlas/stories/settings-r0/before"));
const ONLY = opt("only", null);
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("story-settings runs against a local database only");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const DESK = "zt_nd_desk";
/** A name on the zt_nd couch ("alex"), or a whole zt_ username ("zt_so_alex", "zt_nd_desk"). */
const userOf = (who) => (who.startsWith("zt_") ? who : fixture.username(who));

/**
 * Made-up names (the user, 2026-11-22: a story shows made-up test data only, never a real account). The local database is a copy
 * of production's, so a desk frame can show a real person or a real game's join code. Before a frame marked `madeUp`, every
 * username, name and email of an account that isn't a zt one, and every join code of a game outside the zt couches, is swapped on
 * the page for a made-up one; after the run, checkMadeUp fails it if any of them is still in a frame's words.
 */
let REAL = [];
async function loadRealNames(pool) {
  const people = (await pool.query(`SELECT username, name, "displayUsername" AS shown, email FROM "user"
    WHERE COALESCE(username, '') NOT ILIKE '%zt%' AND COALESCE(email, '') NOT ILIKE '%zt%'`)).rows;
  const pairs = [];
  // A local account named for a role ("admin") is nobody, and swapping the word would turn "Site admin" into a made-up name.
  const generic = /^(admin|administrator|player|players|test|tester|demo|dev|guest|user|owner|commissioner|helper|ghost|bot|bench|sample)$/i;
  people.forEach((p, i) => {
    const as = `zt_made_up_${i + 1}`;
    for (const s of [p.username, p.name, p.shown]) if (s && s.length > 2 && !generic.test(s)) pairs.push([s, as]);
    if (p.email) pairs.push([p.email, `${as}@example.invalid`]);
  });
  const codes = (await pool.query(`SELECT l.join_code FROM leagues l LEFT JOIN couches c ON c.id = l.couch_id
    WHERE COALESCE(c.name, '') NOT ILIKE 'zt%' AND l.join_code IS NOT NULL`)).rows;
  for (const { join_code } of codes) pairs.push([join_code, "ZT0000"]);
  // Longest first, so "Jo Smith" is swapped before "Jo".
  REAL = [...new Map(pairs).entries()].sort((a, b) => b[0].length - a[0].length);
}
function swapNames(pairs) {
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const rx = pairs.map(([a, b]) => [new RegExp(`(^|[^\\w@.])${esc(a)}(?![\\w@])`, "g"), b]);
  const swap = (t) => rx.reduce((s, [r, b]) => s.replace(r, (_, pre) => pre + b), t);
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const t = swap(n.nodeValue);
    if (t !== n.nodeValue) n.nodeValue = t;
  }
  for (const el of document.querySelectorAll("input, textarea")) if (el.value) el.value = swap(el.value);
}
function checkMadeUp(ids) {
  let leaks = 0;
  for (const id of ids) {
    const file = path.join(OUT, `${id}.txt`);
    if (!fs.existsSync(file)) continue;
    const words = fs.readFileSync(file, "utf8");
    for (const [real] of REAL) if (new RegExp(`(^|[^\\w@.])${real.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w@])`).test(words)) {
      leaks++;
      console.log(`REAL NAME LEFT in ${id} (not printed)`);
    }
  }
  return leaks;
}

/**
 * A design round's mock laid over a real render (`inject`): admin's bars and the hub's dot (docs/design-round/admin-r1-shape.md),
 * drawn by the round's mock files (.impeccable/mocks/admin-r1/bars.js and bars.css, local only: a frame without them is skipped).
 *   { bar: "preview" | "signin" | "override" }  a bar over the app; whatever is pinned to the top moves down under it
 *   { dot: true }                               a needs-you dot on your picture in the hub
 *   { rename: [[from, to], ...] }               a text that is exactly `from` becomes `to` ("Site admin" → "Admin")
 *   { replace: [[from, to], ...] }              `from` inside any text becomes `to` (a sentence the design rewords)
 *   { hide: [{ text, above? }, ...] }           the control or tag whose text is exactly `text` (within `above` px of the top)
 *                                               is hidden, as when admin borrows a maker's page that has its own Back
 *   { markRow: text }                           the row named `text` takes admin's clapperboard for its icon
 */
const MOCK = path.resolve(".impeccable/mocks/admin-r1");
async function inject(page, spec) {
  if (!fs.existsSync(path.join(MOCK, "bars.js"))) throw new Error(`no mock at ${MOCK}: this frame draws the round's bars`);
  await page.addStyleTag({ url: "https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..800&display=swap" }).catch(() => {});
  await page.addStyleTag({ content: fs.readFileSync(path.join(MOCK, "bars.css"), "utf8") });
  await page.addScriptTag({ content: fs.readFileSync(path.join(MOCK, "bars.js"), "utf8") });
  await page.evaluate((s) => {
    if (s.bar) {
      const wrap = document.createElement("div");
      wrap.innerHTML = window.AdminBars.over(window.AdminBars.BARS[s.bar]);
      const bar = wrap.firstElementChild;
      document.body.appendChild(bar);
      const h = bar.getBoundingClientRect().height;
      // What's pinned to the top moves down under the bar: a header by its own top; a page pushed over the screen (a fixed layer
      // as tall as the screen) by starting lower, so whatever is pinned inside it stays put within it.
      const inFixed = (el) => { for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) if (getComputedStyle(e).position === "fixed") return true; return false; };
      for (const el of document.querySelectorAll("body *")) {
        if (el.closest("[data-adm-over]")) continue;
        const cs = getComputedStyle(el);
        if (cs.position !== "fixed" && cs.position !== "sticky") continue;
        const r = el.getBoundingClientRect();
        if (r.top > 24 || inFixed(el)) continue;
        if (cs.position === "fixed" && r.height > window.innerHeight * 0.9) Object.assign(el.style, { top: `${h}px`, bottom: "0px", height: `calc(100% - ${h}px)` });
        else el.style.top = `${(parseFloat(cs.top) || 0) + h}px`;
      }
      document.body.style.paddingTop = `${h}px`;
    }
    const texts = () => {
      const out = [];
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) if (!n.parentElement?.closest("[data-adm-over]")) out.push(n);
      return out;
    };
    // Words first, so a renamed row can be found by its new name below.
    for (const [from, to] of s.rename || []) for (const n of texts()) if (n.nodeValue.trim() === from) n.nodeValue = n.nodeValue.replace(from, to);
    for (const [from, to] of s.replace || []) for (const n of texts()) if (n.nodeValue.includes(from)) n.nodeValue = n.nodeValue.replace(from, to);
    for (const { text, above = Infinity } of s.hide || []) {
      for (const n of texts()) {
        if (n.nodeValue.trim() !== text) continue;
        // A control, or a small tag ("You"); never a heading that happens to say the same words (the game's own title).
        const tag = n.parentElement.getBoundingClientRect().width < 64 ? n.parentElement : null;
        const el = n.parentElement.closest("button, a, [role=button]") || tag;
        if (el && el.getBoundingClientRect().top <= above) el.style.visibility = "hidden";
      }
    }
    // Admin's doors carry admin's mark: the row named `s.markRow` takes the clapperboard in place of its icon.
    if (s.markRow) {
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        if (n.nodeValue.trim() !== s.markRow) continue;
        for (let e = n.parentElement; e && e !== document.body; e = e.parentElement) {
          const svg = e.querySelector("svg");
          if (!svg) continue;
          svg.innerHTML = window.AdminBars.CLAPPER.replace(/^<svg[^>]*>|<\/svg>$/g, "");
          svg.setAttribute("viewBox", "0 0 24 24");
          break;
        }
        break;
      }
    }
    if (s.dot) {
      const me = document.querySelector('[data-tour="you"]');
      if (me) {
        me.style.position = "relative";
        const d = document.createElement("span");
        d.style.cssText = "position:absolute;top:-4px;right:-4px;width:13px;height:13px;border-radius:50%;background:#ffc531;box-shadow:0 0 0 3px #16141d";
        me.appendChild(d);
      }
    }
  }, spec);
  await sleep(400);
}

async function frame(page, x) {
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  if (x.madeUp && REAL.length) await page.evaluate(swapNames, REAL);
  if (x.inject) await inject(page, x.inject);
  await sleep(500);
  await page.screenshot({ path: path.join(OUT, `${x.id}.jpg`), type: "jpeg", quality: 84 });
  // A page pushed over the screen (ui/page.tsx) scrolls inside a fixed layer: for the whole-page frame, let it grow and hide the
  // screen under it, so the frame is that page alone.
  if (x.full !== false)
    await page.evaluate(() => {
      const pushed = [...document.querySelectorAll('[role="dialog"][aria-modal="true"]')].find((d) => d.getAttribute("aria-hidden") !== "true" && d.classList.contains("fixed"));
      if (!pushed) return;
      for (const c of document.body.children) if (c !== pushed && !c.contains(pushed)) c.style.display = "none";
      Object.assign(pushed.style, { position: "relative", height: "auto", overflow: "visible", inset: "auto" });
    });
  if (x.full !== false) await page.screenshot({ path: path.join(OUT, `${x.id}.full.jpg`), type: "jpeg", quality: 78, fullPage: true });
  fs.writeFileSync(path.join(OUT, `${x.id}.txt`), await page.evaluate(() => document.body.innerText));
  for (const [a, b] of await overlapsIn(page, H)) console.log(`OVERLAP ${x.id}: "${a}" on "${b}"`);
  console.log(`PASS ${x.id}`);
}

/** A tap: a CSS selector, or { text } for a button or row by its exact words. */
function target(page, t) {
  return typeof t === "string" ? page.locator(t).first() : page.getByText(t.text, { exact: true }).first();
}

async function shoot(list) {
  let failed = 0;
  const shot = [];
  for (const x of list.filter((x) => !ONLY || new RegExp(ONLY).test(x.id))) {
    if (x.db) await x.db();
    const b = await open({ user: userOf(x.who), pass: fixture.PASSWORD, width: W, height: H, motion: "reduce" });
    try {
      for (const [fn, arg] of x.init ?? []) await b.page.context().addInitScript(fn, arg);
      if (x.perm) await b.page.context().grantPermissions(["notifications"], { origin: b.BASE });
      // `go` can be a function, for a page whose id only exists once its `db` has run (the desk's split result).
      const go = typeof x.go === "function" ? await x.go() : x.go;
      await b.page.goto(b.BASE + go, { waitUntil: "networkidle", timeout: 90000 });
      await b.page.locator(x.ready).first().waitFor({ timeout: 45000 });
      await sleep(1500);
      let skipped = false;
      for (const t of x.tap ? (Array.isArray(x.tap) ? x.tap : [x.tap]) : []) {
        // { fill: <selector>, text }: type into a field (the desk's Find) rather than tap.
        if (t && typeof t === "object" && t.fill) {
          await b.page.locator(t.fill).first().fill(t.text).catch(() => console.log(`(no ${t.fill} to fill in ${x.id})`));
          await sleep(1500);
          continue;
        }
        const el = target(b.page, t);
        if (!(await el.count())) {
          console.log(`(skip ${x.id}: no ${typeof t === "string" ? t : t.text})`);
          skipped = true;
          break;
        }
        await el.click();
        await sleep(1200);
      }
      if (skipped) continue;
      if (x.wait) await b.page.locator(x.wait).first().waitFor({ timeout: 20000 }).catch(() => console.log(`(no ${x.wait} in ${x.id})`));
      if (x.scroll) await b.page.locator(x.scroll).first().scrollIntoViewIfNeeded().catch(() => console.log(`(no ${x.scroll} in ${x.id})`));
      await frame(b.page, x);
      shot.push({ id: x.id, who: x.who, go, home: x.home, lens: x.lens, madeUp: !!x.madeUp });
      if (b.errors.length) console.log(`ERRORS ${x.id}: ${b.errors.slice(0, 3).join(" | ")}`);
    } catch (e) {
      failed++;
      console.log(`FAIL ${x.id}: ${e.message.split("\n")[0]}`);
      await b.page.screenshot({ path: path.join(OUT, `${x.id}.fail.jpg`), type: "jpeg" }).catch(() => {});
    } finally {
      await b.close();
      if (x.undo) await x.undo().catch((e) => console.log(`(undo ${x.id}: ${e.message})`));
    }
  }
  return { failed, shot };
}

// ---------- settings Round 1 ----------

/** This phone, on: a stand-in PushManager whose subscription is `endpoint` (never a real push service; nothing is pushed). */
const phoneOn = (endpoint) => {
  const make = () => ({ endpoint, expirationTime: null, toJSON: () => ({ endpoint, expirationTime: null, keys: { p256dh: "zt", auth: "zt" } }), unsubscribe: async () => true });
  PushManager.prototype.subscribe = async () => make();
  PushManager.prototype.getSubscription = async () => make();
  // A test browser is new: the app's service worker isn't registered yet when the page first asks, as a real phone's would be.
  const reg = { pushManager: { subscribe: async () => make(), getSubscription: async () => make() } };
  navigator.serviceWorker.getRegistration = async () => reg;
};
/** This phone, blocked by the browser. */
const phoneBlocked = () => Object.defineProperty(Notification, "permission", { get: () => "denied" });
/** An iPhone in Safari, not on the Home Screen: no PushManager at all. */
const onIphone = () => {
  Object.defineProperty(navigator, "userAgent", { get: () => "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" });
  delete window.PushManager;
};
const ENDPOINT = (who) => `http://127.0.0.1:9/zt-r1/${who}`;
const UA = {
  iphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
  android: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36",
  mac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
};

/** Round 1's situations (r1-*): the built Your settings and notifications, each in the state its caption names. */
function round1(pool, fx, S, T, menu, sheet) {
  const U = fx.users;
  const groups = "[data-settings-groups]";
  const show = async () => (await pool.query("SELECT show_id FROM show_seasons WHERE id = $1", [S])).rows[0].show_id;
  const sub = (who, ua, endpoint = `${ENDPOINT(who)}-${Math.random().toString(36).slice(2, 7)}`, sent = true) =>
    pool.query(`INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth, user_agent, last_success_at) VALUES ($1, $2, 'zt', 'zt', $3, ${sent ? "now() - interval '2 days'" : "NULL"})`, [U[who], endpoint, ua]);
  const noSubs = (...who) => pool.query("DELETE FROM push_subscriptions WHERE user_id = ANY($1::text[])", [who.map((w) => U[w])]);
  const prefs = (who, muted) =>
    pool.query(`INSERT INTO notification_prefs (user_id, muted) VALUES ($1, $2::jsonb) ON CONFLICT (user_id) DO UPDATE SET muted = EXCLUDED.muted`, [U[who], JSON.stringify(muted)]);
  const noPrefs = (who) => pool.query("UPDATE notification_prefs SET muted = '{}'::jsonb WHERE user_id = $1", [U[who]]);
  const couchChat = (who, couchId, chat) => pool.query("UPDATE couch_members SET chat_notify = $3 WHERE couch_id = $1 AND user_id = $2", [couchId, U[who], chat]);
  // jordan with this phone on, Survivor muted for a week and ZT Survivor 51's chat on Never: what's set elsewhere, listed.
  const jordanOn = async () => {
    await sub("jordan", UA.android, ENDPOINT("jordan"));
    await prefs("jordan", { [await show()]: new Date(Date.now() + 7 * 86400000).toISOString() });
    await couchChat("jordan", fx.couchId, "off");
  };
  const jordanOff = async () => {
    await noSubs("jordan");
    await noPrefs("jordan");
    await couchChat("jordan", fx.couchId, null);
  };
  const on = [[phoneOn, ENDPOINT("jordan")]];
  return [
    // Your settings, first view and whole page, in each phone state
    { id: "r1-you-alex", home: "you", who: "alex", go: "/settings", ready: groups, lens: "alex: runs three games, on two couches; this phone off and no other phone gets them (the plate)" },
    { id: "r1-you-jordan-on", home: "you", who: "jordan", go: "/settings", ready: groups, init: on, perm: true, db: jordanOn, undo: jordanOff, lens: "jordan: this phone on; Survivor muted, one couch's chat set apart" },
    { id: "r1-you-other-alex", home: "you", who: "alex", go: "/settings", ready: groups, db: () => sub("alex", UA.iphone), undo: () => noSubs("alex"), lens: "alex: this phone off, but his iPhone gets them (no plate)" },
    { id: "r1-you-blocked-alex", home: "you", who: "alex", go: "/settings", ready: groups, init: [[phoneBlocked, null]], full: false, lens: "alex: notifications blocked by the browser" },
    { id: "r1-you-iphone-alex", home: "you", who: "alex", go: "/settings", ready: groups, init: [[onIphone, null]], full: false, lens: "alex on an iPhone in Safari, not on the Home Screen" },
    { id: "r1-you-solo", home: "you", who: "zt_so_alex", go: "/settings", ready: groups, lens: "solo: on no couch (no Privacy, no couch kinds)" },
    { id: "r1-you-desk", home: "you", who: DESK, go: "/settings", ready: groups, lens: "the site admin: Site admin above Sign out" },
    { id: "r1-appearance-alex", home: "you", who: "alex", go: "/settings", ready: groups, tap: '[data-fold="appearance"] button', full: false, lens: "Appearance, opened in place" },
    // Its pages
    { id: "r1-notify-alex", home: "you", who: "alex", go: "/settings?page=notifications", ready: "[data-settings-notify]", lens: "Notifications: this phone off, nothing reaches him (the kinds read as off)" },
    { id: "r1-notify-jordan-on", home: "you", who: "jordan", go: "/settings?page=notifications", ready: "[data-settings-notify]", init: on, perm: true, db: jordanOn, undo: jordanOff, lens: "Notifications: on, with a muted show and a couch's own chat" },
    { id: "r1-notify-off-jordan", home: "you", who: "jordan", go: "/settings?page=notifications", ready: "[data-settings-notify]", init: on, perm: true, db: async () => { await jordanOn(); await pool.query(`UPDATE notification_prefs SET disabled = '{"episodeResults":true,"finalScores":true,"betResult":true,"flagSettled":true,"researchDone":true,"resultsChanged":true}'::jsonb WHERE user_id = $1`, [U.jordan]); }, undo: async () => { await jordanOff(); await pool.query("UPDATE notification_prefs SET disabled = '{}'::jsonb WHERE user_id = $1", [U.jordan]); }, full: false, lens: "Notifications: Results off, its line says what's left (the bell)" },
    { id: "r1-results-riley", home: "you", who: "riley", go: "/settings?page=results", ready: "[data-settings-results]", lens: "When results show: riley follows The Traitors without playing it" },
    { id: "r1-results-ask-alex", home: "you", who: "alex", go: "/settings?page=results", ready: "[data-settings-results]", tap: '[data-choice="hide-off"]', wait: "[data-hide-warn]", full: false, lens: "Straight away asks first: Undo can't unsee a result" },
    { id: "r1-privacy-alex", home: "you", who: "alex", go: "/settings?page=privacy", ready: "[data-settings-sharing]", lens: "Privacy: one switch, and what riley sees" },
    { id: "r1-privacy-jordan", home: "you", who: "jordan", go: "/settings?page=privacy", ready: "[data-settings-sharing]", full: false, lens: "Privacy: jordan hides The Traitors from the couch" },
    { id: "r1-yours-alex", home: "you", who: "alex", go: "/settings?page=yours", ready: "[data-settings-yours]", lens: "Your shows, couches and games: the map of what's set where" },
    { id: "r1-yours-jordan-on", home: "you", who: "jordan", go: "/settings?page=yours", ready: "[data-settings-yours]", db: jordanOn, undo: jordanOff, full: false, lens: "Your shows, couches and games: Survivor muted, a couch's chat on Never" },
    { id: "r1-account-alex", home: "you", who: "alex", go: "/settings?page=account", ready: "[data-settings-account]", lens: "Your account" },
    { id: "r1-phones-alex", home: "you", who: "alex", go: "/settings?page=phones", ready: "[data-settings-phones]", init: [[phoneOn, ENDPOINT("alex")]], perm: true, db: async () => { await sub("alex", UA.android, ENDPOINT("alex")); await sub("alex", UA.iphone); await sub("alex", UA.mac, undefined, false); }, undo: () => noSubs("alex"), lens: "Your phones: three get notifications, this one marked" },
    { id: "r1-phones-ask-alex", home: "you", who: "alex", go: "/settings?page=phones", ready: "[data-settings-phones]", tap: "[data-sign-out-others]", init: [[phoneOn, ENDPOINT("alex")]], perm: true, db: async () => { await sub("alex", UA.android, ENDPOINT("alex")); await sub("alex", UA.iphone); await pool.query(`INSERT INTO session (id, "userId", token, "expiresAt", "createdAt", "updatedAt", "userAgent") VALUES ($1, $2, $3, now() + interval '20 days', now() - interval '3 days', now() - interval '3 days', $4)`, [crypto.randomUUID(), U.alex, crypto.randomUUID(), UA.iphone]); }, undo: async () => { await noSubs("alex"); await pool.query(`DELETE FROM session WHERE "userId" = $1 AND "userAgent" = $2`, [U.alex, UA.iphone]); }, full: false, lens: "Sign out everywhere else: a sentence first" },
    { id: "r1-allow-blocked", home: "you", who: "alex", go: "/settings", ready: groups, init: [[phoneBlocked, null]], tap: "[data-phone-plate] [data-phone-allow]", wait: "[data-allow-sheet]", full: false, lens: "blocked: Show me how, the steps to allow them in this browser" },
    { id: "r1-install-iphone", home: "you", who: "alex", go: "/settings", ready: groups, init: [[onIphone, null]], tap: "[data-phone-plate] [data-phone-install]", wait: "[data-install-sheet]", full: false, lens: "Install the app, from the plate on an iPhone" },
    // Notifications beyond Your settings
    { id: "r1-hub-alex", home: "you", who: "alex", go: "/home", ready: "[data-hub]", full: false, lens: "the hub: the gear between the bell and your picture" },
    { id: "r1-hubsheet-alex", home: "you", who: "alex", go: "/home", ready: "[data-hub]", tap: '[data-tour="you"]', wait: sheet, full: false, lens: "your picture's sheet: your couch and numbers, a quiet Your settings row" },
    { id: "r1-bell-alex", home: "you", who: "alex", go: "/home", ready: "[data-hub]", tap: "[data-bell]", wait: "[data-notes-sheet]", scroll: "[data-notes-settings]", full: false, lens: "the bell: Notification settings at its foot" },
    { id: "r1-show-notify-jordan", home: "show", who: "jordan", go: `/show/${S}/tonight`, ready: menu, tap: [menu, { text: "Notifications" }], wait: "[data-show-notify]", init: on, perm: true, db: () => sub("jordan", UA.android, ENDPOINT("jordan")), undo: () => noSubs("jordan"), full: false, lens: "a show's Notifications: Mute first, with what still comes" },
    { id: "r1-show-mute-jordan", home: "show", who: "jordan", go: `/show/${S}/tonight?notify=1`, ready: "[data-show-notify]", tap: "[data-mute]", wait: "[data-mute-choices]", init: on, perm: true, db: () => sub("jordan", UA.android, ENDPOINT("jordan")), undo: () => noSubs("jordan"), full: false, lens: "Mute, opened: a day, a week, or until I turn it back on (opened by the push's link)" },
    { id: "r1-show-muted-jordan", home: "show", who: "jordan", go: `/show/${S}/tonight?notify=1`, ready: "[data-show-notify]", init: on, perm: true, db: jordanOn, undo: jordanOff, full: false, lens: "muted for a week: Unmute is the one action, and reminders still come" },
    { id: "r1-couch-chat-alex", home: "couch", who: "alex", go: "/settings?page=yours", ready: "[data-settings-yours]", tap: ['[data-yours-couch="ZT Extra"]', "[data-couch-chat] button"], wait: "[data-couch-chat]", scroll: "[data-couch-chat]", full: false, lens: "a couch's page: Chat notifications on ZT Extra, opened" },
  ];
}

/** Round 2's situations (r2-*): a show's settings for you, the ⋯ after, Where you are, leaving one game, the hub's couch. */
function round2(pool, fx, so, S, T, L, menu, sheet) {
  const page = "[data-show-settings]";
  // r2-show-page-muted-jordan mutes Survivor through the real sheet (Until the next episode); this takes it off after.
  const unmuteJordan = () => pool.query("UPDATE notification_prefs SET muted = '{}'::jsonb WHERE user_id = $1", [fx.users.jordan]);
  return [
    // The show's bar and its settings page
    { id: "r2-show-gear-jordan", home: "show", who: "jordan", go: `/show/${S}/tonight`, ready: "[data-show-gear]", full: false, lens: "the show's bar: the gear beside the ⋯ (Round 0's one gear on every bar)" },
    { id: "r2-show-page-jordan", home: "show", who: "jordan", go: `/show/${S}/tonight`, ready: "[data-show-gear]", tap: "[data-show-gear]", wait: page, lens: "a show's settings for jordan, who plays it: the mark moves as he reveals; Leave all my games here last" },
    { id: "r2-show-page-riley", home: "show", who: "riley", go: `/show/${T}/tonight`, ready: "[data-show-gear]", tap: "[data-show-gear]", wait: page, lens: "riley only follows The Traitors: When a new episode airs, and Remove from my shows last" },
    { id: "r2-show-page-sam", home: "show", who: "sam", go: `/show/${S}/tonight?page=you`, ready: page, full: false, lens: "sam plays Survivor two episodes behind (opened by its address, as Your settings' map links it)" },
    { id: "r2-show-page-solo", home: "show", who: "zt_so_alex", go: `/show/${so.seasonId}/tonight?page=you`, ready: page, full: false, lens: "solo, on no couch: no Hide this show from my couch" },
    { id: "r2-show-page-finished", home: "show", who: "zt_so_alex", go: `/show/${so.finishedSeasonId}/tonight?page=you`, ready: page, full: false, lens: "a finished season: no When a new episode airs, All N watched" },
    { id: "r2-show-page-muted-jordan", home: "show", who: "jordan", go: `/show/${S}/tonight?page=you`, ready: page, tap: ['[data-show-row="notify"]', "[data-mute]", '[data-mute-for="next"]', '[role="dialog"] [aria-label="Close"]'], undo: unmuteJordan, full: false, lens: "jordan muted Survivor until its next episode: the row says when it ends, on every season" },
    { id: "r2-new-episode-riley", home: "show", who: "riley", go: `/show/${T}/tonight?page=you`, ready: page, tap: '[data-fold="new-episode"] button', full: false, lens: "When a new episode airs, opened: Ask me (Recommended) · Mark it watched · Nothing" },
    { id: "r2-new-episode-ask-riley", home: "show", who: "riley", go: `/show/${T}/tonight?page=you`, ready: page, tap: ['[data-fold="new-episode"] button', '[data-choice="keep-auto"]'], wait: '[data-ask="auto"]', full: false, lens: "Mark it watched asks first: it can spoil the week you watch late" },
    { id: "r2-results-here-riley", home: "show", who: "riley", go: `/show/${T}/tonight?page=you`, ready: page, tap: ['[data-fold="results-here"] button', '[data-choice="results-now"]'], wait: '[data-ask="now"]', scroll: '[data-ask="now"]', full: false, lens: "When results show here, opened: Straight away asks first (Undo can't unsee)" },
    // The ⋯ after
    { id: "r2-show-menu-alex", home: "show", who: "alex", go: `/show/${S}/tonight`, ready: "[data-tab]", tap: menu, wait: "[data-menu-main]", full: false, lens: "the ⋯ for alex, who runs the games: things to do, and the line saying where his settings went" },
    { id: "r2-show-menu-jordan", home: "show", who: "jordan", go: `/show/${S}/tonight`, ready: "[data-tab]", tap: menu, wait: "[data-menu-main]", full: false, lens: "the ⋯ for jordan, a player: no Everything else any more" },
    // Where you are, from the page
    { id: "r2-where-riley", home: "show", who: "riley", go: `/show/${T}/tonight?page=you`, ready: page, tap: '[data-show-row="watched"]', wait: "[data-where-ask]", full: false, lens: "Where you are on a show riley follows: I've watched them all on top, no Keep me live, Save" },
    { id: "r2-where-sam", home: "show", who: "sam", go: `/show/${S}/tonight?page=you`, ready: page, tap: '[data-show-row="watched"]', wait: "[data-where-plays]", full: false, lens: "Where you are on a show sam plays: the fixed ledger and its one Reveal, as before" },
    // Mute, by the next episode
    { id: "r2-mute-jordan", home: "show", who: "jordan", go: `/show/${S}/tonight?page=you`, ready: page, tap: ['[data-show-row="notify"]', "[data-mute]"], wait: "[data-mute-choices]", full: false, lens: "Mute: Until the next episode first, each choice saying when it ends" },
    // A game's ⋯ and leaving it
    { id: "r2-game-menu-jordan", home: "game", who: "jordan", go: `/show/${S}/game/${L.lineup}`, ready: "[data-game-page]", tap: "[data-game-title] [data-game-menu-open]", wait: "[data-game-menu]", full: false, lens: "a game's ⋯: Where you are gone (it's the show's), Leave this game last" },
    { id: "r2-leave-game-jordan", home: "game", who: "jordan", go: `/show/${S}/game/${L.lineup}`, ready: "[data-game-page]", tap: ["[data-game-title] [data-game-menu-open]", "[data-leave-game]"], wait: "text=/You leave/", full: false, lens: "Leave this game: a hold, saying the other games and the couch stay" },
    // The hub's couch
    { id: "r2-hub-alex", home: "couch", who: "alex", go: "/home", ready: "[data-hub-couch]", full: false, lens: "the hub names the couch it shows, under the wordmark" },
    { id: "r2-couches-alex", home: "couch", who: "alex", go: "/home", ready: "[data-hub-couch]", tap: "[data-hub-couch]", wait: "[data-couch-switcher]", full: false, lens: "Your couches: the one shown first with Couch settings; the other switches" },
    { id: "r2-couch-alex", home: "couch", who: "alex", go: "/home", ready: "[data-hub-couch]", tap: ["[data-hub-couch]", "[data-couch-settings]"], wait: "[data-couch-details]", full: false, lens: "a couch's sheet, as its owner" },
    { id: "r2-handon-alex", home: "couch", who: "alex", go: "/home", ready: "[data-hub-couch]", tap: ["[data-hub-couch]", "[data-couch-settings]", { text: "Make someone else the owner" }, "[data-hand-to]", "[data-hand-on-next]"], wait: "[data-hand-on-ask]", full: false, lens: "Make someone else the owner: a sentence, then the confirm" },
    // Your settings' side of it
    { id: "r2-results-riley", home: "you", who: "riley", go: "/settings?page=results", ready: "[data-settings-results]", lens: "When results show: each followed show's new-episode choice, a link to its page" },
  ];
}

/** Settings Round 3a (docs/design-round/settings-r3-spec.md): Manage this game, Games you run, Who's playing, Backstage retired. */
function round3(pool, fx, S, L, menu) {
  const manage = "[data-game-settings]";
  const lineup = `/show/${S}/game/${L.lineup}`;
  const gear = "[data-game-title] [data-game-manage]";
  return [
    // The doors
    { id: "r3-game-gear-alex", home: "game", who: "alex", go: lineup, ready: "[data-game-page]", full: false, lens: "a game's bar, for whoever runs it: the gear (Manage this game) beside the ⋯" },
    { id: "r3-game-menu-alex", home: "game", who: "alex", go: lineup, ready: "[data-game-page]", tap: "[data-game-title] [data-game-menu-open]", wait: "[data-game-menu]", full: false, lens: "a game's ⋯ for its Commissioner: Manage this game" },
    { id: "r3-show-menu-alex", home: "show", who: "alex", go: `/show/${S}/tonight`, ready: "[data-tab]", tap: menu, wait: "[data-menu-main]", full: false, lens: "the show's ⋯: Games you run here, in Backstage's place" },
    // Manage this game
    { id: "r3-manage-alex", home: "game", who: "alex", go: lineup, ready: "[data-game-page]", tap: gear, wait: manage, lens: "Manage this game for alex, its Commissioner" },
    { id: "r3-manage-riley", home: "game", who: "riley", go: lineup, ready: "[data-game-page]", tap: gear, wait: manage, lens: "Manage this game for riley, a Helper: the lock is hers, the rules read only" },
    { id: "r3-team-alex", home: "game", who: "alex", go: `/show/${S}/game/${L.outlast}`, ready: "[data-game-page]", tap: gear, wait: '[data-setting-line="team"]', scroll: '[data-setting-line="team"]', full: false, lens: "Team size on Couch Cup, drafted: fixed, and it says why (before the draft it's a real control)" },
    { id: "r3-people-alex", home: "game", who: "alex", go: lineup, ready: "[data-game-page]", tap: gear, wait: "[data-who-plays] [data-person]", scroll: "[data-who-plays]", full: false, lens: "Who's playing: one row a person, with their role in this game" },
    { id: "r3-person-alex", home: "game", who: "alex", go: lineup, ready: "[data-game-page]", tap: [gear, '[data-person="sam"]'], wait: "[data-person-sheet]", full: false, lens: "a person's sheet: their role here, and Remove from this game" },
    { id: "r3-remove-alex", home: "game", who: "alex", go: lineup, ready: "[data-game-page]", tap: [gear, '[data-person="sam"]', "[data-remove-from-game]"], wait: "text=/leaves/", full: false, lens: "Remove from this game: a hold saying their other games and the couch stay" },
    { id: "r3-people-riley", home: "game", who: "riley", go: lineup, ready: "[data-game-page]", tap: gear, wait: "[data-who-plays] [data-person]", scroll: "[data-who-plays]", full: false, lens: "Who's playing for a Helper: who's in and their roles, no doors to a sheet she can't use; Freeze read as a value" },
    { id: "r3-season-rules-alex", home: "game", who: "alex", go: lineup, ready: "[data-game-page]", tap: gear, wait: "[data-freeze]", scroll: "[data-freeze]", full: false, lens: "This season's rules on this couch: the rulebook, and Freeze rules and joining" },
    { id: "r3-rename-alex", home: "game", who: "alex", go: lineup, ready: "[data-game-page]", tap: [gear, '[data-setting-line="rename"] button'], wait: "[data-rename]", scroll: "[data-rename]", full: false, lens: "Rename this game" },
    { id: "r3-stop-alex", home: "game", who: "alex", go: lineup, ready: "[data-game-page]", tap: [gear, "[data-end-toggle]"], wait: '[data-end="delete"]', scroll: "[data-end-games]", full: false, lens: "Stop this game, last: Archive or Delete" },
    // Games you run (Backstage's address) and its pages
    { id: "r3-games-alex", home: "run", who: "alex", go: `/show/${S}/backstage`, ready: "[data-games-you-run]", lens: "Games you run: the games alex runs here, each opening its Manage this game" },
    { id: "r3-waivers-alex", home: "run", who: "alex", go: `/show/${S}/backstage/waivers?game=${L.lineup}`, ready: "main, h1, h2", lens: "Waivers, opened from Lineup League's Replacing people who leave: Start a game's words (since the user's pick, the old address lands on Games you run)" },
    // The waiver week on the game (the user's pick on 3a's story, 2026-11-21): the job and Replacing people who leave open in place.
    { id: "r3w-week-alex", home: "game", who: "alex", go: lineup, ready: "[data-game-page]", tap: [gear, "[data-job=waivers] [data-job-toggle]"], wait: "[data-waiver-week]", scroll: "[data-manage-jobs]", full: false, lens: "the open week's job, opened in place: who's picked, Pick for them, Run now" },
    { id: "r3w-rule-alex", home: "game", who: "alex", go: lineup, ready: "[data-game-page]", tap: [gear, '[data-setting-line="waivers"] > button'], wait: "[data-waiver-rule]", scroll: '[data-setting-line="waivers"]', lens: "Replacing people who leave, opened in place: this week, the last run, how waivers work (the feel), what players see" },
    { id: "r3w-fine-alex", home: "game", who: "alex", go: lineup, ready: "[data-game-page]", tap: [gear, '[data-setting-line="waivers"] > button', "[data-fine]"], wait: "[data-fine-body]", scroll: "[data-fine]", full: false, lens: "Fine-tune, in place: when they're replaced, the windows, the swaps, the timing" },
    { id: "r3w-rule-riley", home: "game", who: "riley", go: lineup, ready: "[data-game-page]", tap: [gear, '[data-setting-line="waivers"] > button'], wait: "[data-waiver-rule]", scroll: '[data-setting-line="waivers"]', full: false, lens: "the same line for riley, a Helper: the week is hers, how waivers work reads as a value" },
    { id: "r3w-person-alex", home: "game", who: "alex", go: lineup, ready: "[data-game-page]", tap: [gear, '[data-person="sam"]'], wait: "[data-person-sheet]", full: false, lens: "sam's sheet while the window's open: Pick for them first, then his role" },
    { id: "r3w-person-riley", home: "game", who: "riley", go: lineup, ready: "[data-game-page]", tap: [gear, '[data-person="sam"]'], wait: "[data-person-sheet]", full: false, lens: "sam's sheet for riley, a Helper: Pick for them is hers" },
  ];
}

/**
 * Settings Round 3b (docs/design-round/settings-r3b-spec.md): changing a game once it's under way. The lock's states (before airtime,
 * after, locked for everyone), How it plays' new lines (an end at a phase, waiver timing, when the show adds a moment, an empty slot
 * filled from the bench), a moment gained with the players' vote (Manage's line, the strip's line, the vote sheet), someone who
 * hasn't picked (Who's playing, their sheet, the pick made for them), and a runner's job under the strip.
 */
function round3b(pool, fx, S, L, menu) {
  const manage = "[data-game-settings]";
  const lineup = `/show/${S}/game/${L.lineup}`;
  const poolGame = `/show/${S}/game/${L.pool}`;
  const gear = "[data-game-title] [data-game-manage]";
  const lockRow = "[data-settings-lock] > button";
  const at = (n, ms) =>
    pool.query("INSERT INTO season_episodes (season_id, number, air_at) VALUES ($1, $2, $3) ON CONFLICT (season_id, number) DO UPDATE SET air_at = EXCLUDED.air_at", [S, n, new Date(Date.now() + ms)]);
  const beforeAir = () => at(6, 2 * 24 * 3600_000);
  const aired = () => at(6, -3600_000);
  // The lock as the game's rule again (after the frame that locks it for everyone).
  const unlock = async () => {
    await beforeAir();
    await pool.query("UPDATE leagues SET state = jsonb_set(state, '{episodes}', (SELECT jsonb_agg(e - 'lineupsLocked' - 'openPastAir') FROM jsonb_array_elements(state->'episodes') e)) WHERE id = $1", [L.lineup]);
  };
  // A moment Lineup League gained this week, the players voting: its rulebook on, "Won the Immunity challenge" recorded from Ep 6.
  const R = require("../../db/rulebooks.js");
  const gained = async () => {
    await beforeAir();
    await R.syncLeagueRow(pool, L.lineup, { on: true });
    const st = (await pool.query("SELECT state FROM leagues WHERE id = $1", [L.lineup])).rows[0].state;
    st.settings.newMoments = "vote";
    const ids = R.momentIdsOf(st.settings.rulebook) ?? [];
    await R.recordAddedMoments(pool, S, st.settings, ids.filter((x) => x !== "individualImmunity"));
    await pool.query("UPDATE leagues SET state = jsonb_set(jsonb_set(state, '{settings,momentsFrom}', $2::jsonb), '{settings,newMoments}', '\"vote\"'::jsonb) WHERE id = $1", [L.lineup, JSON.stringify(st.settings.momentsFrom ?? {})]);
    await pool.query("DELETE FROM stage_change_votes WHERE league_id = $1", [L.lineup]);
    await pool.query("INSERT INTO stage_change_votes (league_id, change_key, player_id, vote, user_id) SELECT $1, 'moment:individualImmunity', player_id, 'start', user_id FROM league_memberships WHERE league_id = $1 AND user_id = $2", [L.lineup, fx.users.riley]);
  };
  const request = () => pool.query("INSERT INTO game_join_requests (league_id, user_id) VALUES ($1, $2)", [L.lineup, fx.users.casey]);
  const unrequest = () => pool.query("DELETE FROM game_join_requests WHERE league_id = $1 AND user_id = $2", [L.lineup, fx.users.casey]);
  return [
    // The lock (BACKLOG 157)
    { id: "r3b-lock-before-riley", home: "game", who: "riley", db: beforeAir, go: lineup, ready: "[data-game-page]", tap: [gear, lockRow], wait: "[data-lock-choices]", full: false, lens: "riley, a Helper, two days before Ep 6: the lock's value is its state; opened, the two it can take" },
    { id: "r3b-lock-after-riley", home: "game", who: "riley", db: aired, go: lineup, ready: "[data-game-page]", tap: [gear, lockRow], wait: "[data-lock-choices]", full: false, lens: "an hour after Ep 6 aired: the game's rule (open to whoever hasn't watched), open to everyone, locked for everyone" },
    { id: "r3b-lock-locked-riley", home: "game", who: "riley", db: aired, go: lineup, ready: "[data-game-page]", tap: [gear, lockRow, '[data-settings-choice="lock-locked"]'], wait: '[data-lock-state="locked"]', full: false, undo: unlock, lens: "riley locks it for everyone: the row turns the lock colour, the toast has Undo (the server's)" },
    // How it plays' new lines
    { id: "r3b-howplays-alex", home: "game", who: "alex", db: gained, go: lineup, ready: "[data-game-page]", tap: gear, wait: manage, scroll: '[data-setting-line="joining"]', full: false, lens: "How it plays, scrolled: Who scores each week (fills an empty slot), How long, Replacing people who leave, When the show adds a moment" },
    { id: "r3b-moments-alex", home: "game", who: "alex", db: gained, go: lineup, ready: "[data-game-page]", tap: [gear, '[data-setting-line="moments"] > button'], wait: '[data-settings="moments"]', scroll: '[data-setting-line="moments"]', lens: "When the show adds a moment, opened: the three choices, and the moment gained this week with its vote standing and the Commissioner's call" },
    { id: "r3b-length-alex", home: "game", who: "alex", db: beforeAir, go: lineup, ready: "[data-game-page]", tap: [gear, '[data-setting-line="length"] > button'], wait: "[data-span-end]", scroll: '[data-setting-line="length"]', full: false, lens: "How long, opened: Ends offers Until Merged starts beside an episode" },
    { id: "r3b-timing-alex", home: "game", who: "alex", db: beforeAir, go: lineup, ready: "[data-game-page]", tap: [gear, '[data-setting-line="waivers"] > button', "[data-fine]"], wait: "[data-fine-body]", scroll: "[data-order]", full: false, lens: "Fine-tune's timing, real: claims close, who goes first, free agency, from the next window" },
    { id: "r3b-fill-alex", home: "game", who: "alex", db: beforeAir, go: lineup, ready: "[data-game-page]", tap: [gear, '[data-setting-line="lineup"] > button'], wait: "[data-bench-fill]", scroll: '[data-setting-line="lineup"]', full: false, lens: "Who scores each week, opened: Fill an empty slot from the bench (off for a game made before; from the next episode when on)" },
    // Someone who hasn't picked (166)
    { id: "r3b-missing-alex", home: "game", who: "alex", db: beforeAir, go: poolGame, ready: "[data-game-page]", tap: gear, wait: "[data-who-plays] [data-person]", scroll: "[data-who-plays]", full: false, lens: "Pool Party's Who's playing: '3 haven't set a pick', and each row says so" },
    { id: "r3b-missing-sheet-alex", home: "game", who: "alex", db: beforeAir, go: poolGame, ready: "[data-game-page]", tap: [gear, '[data-person="jordan"]'], wait: "[data-person-sheet]", full: false, lens: "jordan's sheet: Make their pick first, then his role" },
    { id: "r3b-move-for-alex", home: "game", who: "alex", db: beforeAir, go: poolGame, ready: "[data-game-page]", tap: [gear, '[data-person="jordan"]', "[data-person-move-for]"], wait: "[data-move-for]", full: false, lens: "the pick, made for jordan: who he may pick, faces; it goes in as his" },
    // The strip: a vote, a runner's job
    { id: "r3b-strip-vote-jordan", home: "show", who: "jordan", db: gained, go: `/show/${S}/tonight`, ready: "[data-tab]", wait: "[data-moment-vote-line]", full: false, lens: "Tonight for jordan: his strip, and under it the vote, quiet" },
    { id: "r3b-vote-jordan", home: "show", who: "jordan", db: gained, go: `/show/${S}/tonight`, ready: "[data-moment-vote-line]", tap: "[data-moment-vote-line] button", wait: "[data-moment-vote]", full: false, lens: "the vote: two equal answers, what each does to the standings, 'for now' named, nobody voting keeps it" },
    { id: "r3b-strip-runner-alex", home: "show", who: "alex", db: async () => (await beforeAir(), await request()), undo: unrequest, go: `/show/${S}/tonight`, ready: "[data-tab]", wait: "[data-runner-line]", full: false, lens: "Tonight for alex, who plays and runs: his own move in the plate, the runner's job a quiet line under it" },
  ];
}

/**
 * Settings Round 4 (docs/design-round/settings-r4-spec.md): the words and the ripple. Start a game's details and its waiver feels
 * (the running game's words), the one Recommended tag where Manage this game and Your settings mark it, the confirms' one way out
 * (Not now) and the pool's Leave as a hold, the rulebook's Customize, How it plays saying 3b's two rules, and a face's colour.
 */
function round4(pool, fx, so, S, L) {
  const lineup = `/show/${S}/game/${L.lineup}`;
  const gear = "[data-game-title] [data-game-manage]";
  const start = "[data-start-row], [data-play-start]";
  const fantasy = '[data-gallery-base="fantasy"], [data-gallery-lead="fantasy"]';
  // Lineup League with 3b's two rules set, so How it plays has both to say (the bench fills; a new moment counts from the next episode).
  // On the show's rulebook (as 3b's frames put it), since a game with rules of its own gains no moments.
  const rules = async () => {
    await require("../../db/rulebooks.js").syncLeagueRow(pool, L.lineup, { on: true });
    await pool.query(`UPDATE leagues SET state = jsonb_set(jsonb_set(state, '{settings,benchFill}', '6'::jsonb), '{settings,newMoments}', '"next"'::jsonb) WHERE id = $1`, [L.lineup]);
  };
  const unrules = () => pool.query("UPDATE leagues SET state = state #- '{settings,benchFill}' #- '{settings,newMoments}' WHERE id = $1", [L.lineup]);
  return [
    { id: "r4-details-alex", home: "start", who: "alex", go: `/show/${S}/games`, ready: start, tap: [start, fantasy, '[data-gallery-row="details"]'], wait: '[data-gallery-choice="waivers"]', full: false, lens: "Start a game › Fantasy league › The details: the running game's names (Lineups hidden gone: the app hides lineups until the lock anyway)" },
    // Waivers is on and open to start with (the first on is the one whose controls show): a tap turns it off.
    { id: "r4-feel-alex", home: "start", who: "alex", go: `/show/${S}/games`, ready: start, tap: [start, fantasy, '[data-gallery-row="details"]'], wait: "[data-gallery-controls]", scroll: "[data-gallery-controls]", full: false, lens: "Start a game's Waivers: How it feels as Relaxed · Standard · Strict, as Manage this game says it" },
    { id: "r4-waivers-off-alex", home: "start", who: "alex", go: `/show/${S}/games`, ready: start, tap: [start, fantasy, '[data-gallery-row="details"]', '[data-gallery-choice="waivers"]'], wait: '[data-gallery-choice="waivers"]', full: false, lens: "Waivers turned off: a plain square, nothing in the way of turning it back on" },
    { id: "r4-waivers-again-alex", home: "start", who: "alex", go: `/show/${S}/games`, ready: start, tap: [start, fantasy, '[data-gallery-row="details"]', '[data-gallery-choice="waivers"]', '[data-gallery-choice="waivers"]'], wait: '[data-gallery-choice="waivers"]', full: false, lens: "Waivers turned off, then tapped again: it comes back on (it couldn't, and showed the schema's rule as its reason)" },
    { id: "r4-late-alex", home: "game", who: "alex", go: lineup, ready: "[data-game-page]", tap: [gear, '[data-setting-line="pace"] > button'], wait: '[data-settings-choice="late-honour"]', scroll: '[data-setting-line="pace"]', full: false, lens: "Manage this game › How moves lock: the one Recommended tag on a choice" },
    { id: "r4-join-alex", home: "game", who: "alex", go: lineup, ready: "[data-game-page]", tap: [gear, '[data-setting-line="joining"] > button'], wait: '[data-setting-line="joining"][data-setting-open="yes"]', scroll: '[data-setting-line="joining"]', full: false, lens: "Who can join, opened: the same tag" },
    { id: "r4-feel-manage-alex", home: "game", who: "alex", go: lineup, ready: "[data-game-page]", tap: [gear, '[data-setting-line="waivers"] > button'], wait: '[data-feel="balanced"]', scroll: '[data-feel="casual"]', full: false, lens: "Replacing people who leave: the feels, Standard recommended" },
    { id: "r4-chat-jordan", home: "you", who: "jordan", go: "/settings?page=notifications", ready: "[data-settings-notify]", wait: '[data-choice^="chat-"]', scroll: '[data-choice^="chat-"]', full: false, lens: "Your settings › Notifications › Couch chat: the same tag in Your settings" },
    { id: "r4-rules-alex", home: "run", who: "alex", go: `/show/${S}/backstage/rules?game=${L.lineup}`, ready: "[data-rulebook]", full: false, lens: "This season's rules: Customize the rulebook (was Make it ours)" },
    { id: "r4-customize-alex", home: "run", who: "alex", go: `/show/${S}/backstage/rules?game=${L.lineup}`, ready: "[data-rulebook]", tap: "[data-make-ours]", wait: "[data-ours-sheet]", full: false, lens: "Customize the rulebook?: what changes, and Not now" },
    { id: "r4-leave-pool-solo", home: "show", who: "zt_so_alex", go: `/show/${so.seasonId}/games?page=pool`, ready: "[data-pool-page]", tap: ["[data-pool-join]", "[data-pool-leave]"], wait: '[role="dialog"]', full: false, lens: "Leave the pool: a hold, saying the picks, calls and streak go for good" },
    { id: "r4-howplays-alex", home: "game", who: "alex", db: rules, undo: unrules, go: lineup, ready: "[data-game-page]", tap: ["[data-game-title] [data-game-menu-open]", '[data-game-menu] :text-is("How it plays")'], wait: '[role="dialog"]', lens: "How it plays on Lineup League: the bench fills an empty slot; a moment the show adds counts from the next episode (BACKLOG 243)" },
    { id: "r4-remove-alex", home: "game", who: "alex", go: lineup, ready: "[data-game-page]", tap: [gear, '[data-person="sam"]', "[data-remove-from-game]"], wait: "text=/leaves/", full: false, lens: "a hold sheet's way out: Not now (the guard sheet's says it too now)" },
    { id: "r4-people-alex", home: "game", who: "alex", go: lineup, ready: "[data-game-page]", tap: gear, wait: "[data-who-plays] [data-person]", scroll: "[data-who-plays]", full: false, lens: "Who's playing: each face's colour, and the You tag" },
    { id: "r4-waivers-alex", home: "game", who: "alex", go: lineup, ready: "[data-game-page]", tap: [gear, "[data-job=waivers] [data-job-toggle]"], wait: "[data-waiver-week]", scroll: "[data-waiver-week]", full: false, lens: "the open waiver week: the same faces in the same colours as Who's playing" },
  ];
}

/**
 * The desk's Round 0 (the site admin's pass, after settings Round 4): every desk surface as today's "before", on the zt_nd couch's
 * own season, show, couch, game, person and castaway where a page is about one thing. Lists and tabs show whatever the local
 * database holds (a copy of production's: the frames stay local and in a private story, never committed). Shoot it at a phone's
 * width and again wide (--width=1280 --height=900 --out=…/wide): the desk is used mostly at a desk and must still work at 390.
 */
async function deskR0(pool, fx, S, L) {
  const one = async (sql, args) => (await pool.query(sql, args)).rows[0] || {};
  const { show_id: show } = await one("SELECT show_id FROM show_seasons WHERE id = $1", [S]);
  const { id: castaway } = await one("SELECT id FROM season_cast WHERE season_id = $1 ORDER BY sort_order, name LIMIT 1", [S]).catch(() => ({}));
  const { id: rulebook } = await one("SELECT id FROM rulebooks WHERE season_id = $1 OR (owner_kind = 'library' AND name LIKE 'ZT %') ORDER BY season_id IS NULL LIMIT 1", [S]);
  const page = "h1, h2";
  // Every desk frame swaps real names for made-up ones (madeUp), and the lists are searched down to the zt rows, so no frame shows
  // a real account or a real game's join code.
  const d = (id, go, lens, extra = {}) => ({ id: `desk-r0-${id}`, home: "desk", who: DESK, go, ready: page, lens, madeUp: true, ...extra });
  // Today's split and a report, made up on the zt season and couch (the local copy has neither to show). The split is
  // check-new-desk.js's: Ori's idol on Episode 5, jordan's answer says so, casey's full answer for the episode doesn't.
  const { rows: key } = await pool.query("SELECT show_id, season_number FROM show_seasons WHERE id = $1", [S]);
  const cast = (await pool.query("SELECT name FROM season_cast WHERE season_id = $1", [S])).rows.map((r) => r.name);
  let split = null;
  let answers = [];
  const splitUp = async () => {
    if (split) return;
    split = (await pool.query(
      `INSERT INTO season_decisions (season_id, episode_number, kind, castaway_name, method, event_type, status, fact_status, from_research, confidence)
       VALUES ($1, 5, 'event', 'Ori Jean Charles', '', 'idolFound', 'pending', 'disputed', true, 'medium') RETURNING id`,
      [S]
    )).rows[0].id;
    const answer = async (who, couch) =>
      (await pool.query(
        `INSERT INTO episode_research (show_id, season_number, episode_number, payload, provenance, source, submitted_by, couch_id, covers)
         VALUES ($1, $2, 5, '{"facts": []}', '{}', 'paste', $3, $4, $5) RETURNING id`,
        [key[0].show_id, key[0].season_number, fx.users[who], couch, JSON.stringify({ people: cast, kinds: null })]
      )).rows[0].id;
    answers = [await answer("jordan", fx.couchId), await answer("casey", fx.extraCouchId)];
    await pool.query("INSERT INTO fact_sources (decision_id, research_id, method, confidence) VALUES ($1, $2, '', 'medium')", [split, answers[0]]);
  };
  const splitDown = async () => {
    if (!split) return;
    await pool.query("DELETE FROM fact_sources WHERE decision_id = $1", [split]);
    await pool.query("DELETE FROM fact_disputes WHERE decision_id = $1", [split]).catch(() => {});
    await pool.query("DELETE FROM season_decisions WHERE id = $1", [split]);
    await pool.query("DELETE FROM episode_research WHERE id = ANY($1::uuid[])", [answers]).catch(() => {});
    split = null;
    answers = [];
  };
  const report = crypto.randomUUID();
  const reportUp = () =>
    pool.query(
      `INSERT INTO issue_reports (id, user_id, username, type, message, route) VALUES ($1, $2, $3, 'issue', $4, $5) ON CONFLICT (id) DO NOTHING`,
      [report, fx.users.jordan, fixture.username("jordan"), "My lineup didn't save after I swapped Ori in. It shows the old one.", `/show/${S}/tonight`]
    );
  const reportDown = () => pool.query("DELETE FROM issue_reports WHERE id = $1", [report]);
  return [
    d("home", "/desk", "the desk's home: what needs you"),
    d("home-split", "/desk", "the desk's home on a night with a split result", { db: splitUp, undo: splitDown }),
    d("episode-split", `/desk/season/${S}/e/5`, "the split's episode: names hidden until you've watched", { db: splitUp, undo: splitDown }),
    d("fact", () => `/desk/fact/${split}`, "the split's own page, where it's decided", { db: splitUp, undo: splitDown }),
    d("viewas", "/desk", "the header's eye: View as", { tap: "[data-view-as]", wait: '[role="dialog"]', full: false }),
    d("door", "/home", "the hub's sheet: the Site admin row", { ready: "[data-hub]", tap: '[data-tour="you"]', wait: '[role="dialog"]', full: false }),
    {
      id: "desk-r0-manage",
      home: "game",
      who: "alex",
      go: `/show/${S}/game/${L.lineup}`,
      ready: "[data-game-page]",
      tap: "[data-game-title] [data-game-manage]",
      wait: '[role="dialog"]',
      lens: "Manage this game, as the game's Commissioner (for the side by side with admin)",
    },
    d("find", "/desk/find", "Find: search everything"),
    d("find-term", "/desk/find", "Find with a term typed", { tap: { fill: "input", text: "zt" }, full: false }),
    d("settings", "/desk/settings", "the desk's Settings tab"),
    d("library", "/desk/library", "the library: rulebooks and starting points"),
    d("people", "/desk/people?q=zt_nd", "every person (searched for the test couch's people)"),
    d("people-waiting", "/desk/people?f=waiting", "people waiting to be let in"),
    d("couches", "/desk/couches?q=ZT", "every couch (searched for the test couches)"),
    d("games", "/desk/games?q=ZT", "every game (searched for the test couches' games)"),
    d("shows", "/desk/shows", "every show"),
    d("reports", "/desk/reports", "reports people sent (one made-up report from jordan)", { db: reportUp, undo: reportDown }),
    d("report", `/desk/report/${report}`, "a report (made up, from jordan)", { db: reportUp, undo: reportDown }),
    d("new", "/desk/new", "add a show"),
    d("lab", "/desk/lab", "the lab"),
    d("person", `/desk/person/${fx.users.alex}`, "a person (alex, who runs the couch's games)"),
    d("couch", `/desk/couch/${fx.couchId}`, "a couch (the zt_nd couch)"),
    d("game", `/desk/game/${L.lineup}`, "a game (the couch's Weekly Lineup)"),
    d("show", `/desk/show/${show}`, "a show (ZT Survivor)"),
    d("show-sites", `/desk/show/${show}/sites`, "a show's research sites"),
    d("show-art", `/desk/show/${show}/art`, "a show's art"),
    d("season", `/desk/season/${S}`, "a season (ZT Survivor 51)"),
    d("season-setup", `/desk/season/${S}/setup`, "a season's Setup"),
    d("season-research", `/desk/season/${S}/research`, "a season's Research and the bot"),
    d("season-bingo", `/desk/season/${S}/bingo`, "a season's Bingo bank"),
    d("season-cast", `/desk/season/${S}/cast`, "a season's Cast"),
    d("episode", `/desk/season/${S}/e/5`, "an episode (Episode 5, results in)"),
    d("episode-next", `/desk/season/${S}/e/6`, "an episode still to air (Episode 6)"),
    ...(castaway ? [d("castaway", `/desk/season/${S}/c/${castaway}`, "a castaway")] : []),
    ...(rulebook ? [d("rulebook", `/desk/rulebook/${rulebook}`, "a rulebook")] : []),
  ];
}

/**
 * Admin's Round 1 (docs/design-round/admin-r1-shape.md): the bars admin lays over the app and the hub's needs-you dot, drawn by the
 * round's mock (inject, above) over real renders of today's app: alex's Tonight under Preview as a player, jordan's hub under Sign
 * in as, alex's Manage this game under the admin bar, and the site admin's hub with the dot and its sheet's row renamed Admin.
 */
function deskR1(S, L) {
  const menu = 'button[aria-label^="Show menu"]';
  const r = (id, who, go, ready, lens, extra = {}) => ({ id: `desk-r1-${id}`, home: "desk", who, go, ready, lens, madeUp: true, ...extra });
  return [
    r("preview", "alex", `/show/${S}/tonight`, menu, "Preview as a player: the bar over the app, the app's own yellow left alone", { inject: { bar: "preview" }, full: false }),
    r("signin", "jordan", "/home", "[data-hub]", "Signed in as jordan: the bar over their hub", { inject: { bar: "signin" }, full: false }),
    r("override", "alex", `/show/${S}/game/${L.lineup}`, "[data-game-page]", "Admin changing a game's settings: the admin bar over its own Manage this game", {
      tap: "[data-game-title] [data-game-manage]",
      wait: '[role="dialog"]',
      // The maker's page as admin would borrow it: its own line speaks to admin, and its Back and You tag go (Done is the way out).
      inject: {
        bar: "override",
        replace: [["You run this game.", "alex runs this game; you're changing it as admin."]],
        hide: [{ text: "Lineup League", above: 160 }, { text: "You" }],
      },
      full: false,
    }),
    r("hub-dot", DESK, "/home", "[data-hub]", "The hub: a dot on your picture while admin needs you", { inject: { dot: true }, full: false }),
    r("hub-sheet", DESK, "/home", "[data-hub]", "Your picture's sheet: the Admin row and what needs you", {
      tap: '[data-tour="you"]',
      wait: '[role="dialog"]',
      // The local database decides the real count; the mock's world has six.
      inject: { rename: [["Site admin", "Admin"]], replace: [["4 need you", "6 need you"], ["5 need you", "6 need you"]], markRow: "Admin" },
      full: false,
    }),
  ];
}

/** The site admin for the desk's frames: a zt_nd_ person, so new-fixture's down removes them with the rest. */
async function deskAdmin(pool) {
  const { hashPassword } = await import("better-auth/crypto");
  const id = crypto.randomUUID();
  await pool.query(
    `INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", role, approved, "createdAt", "updatedAt")
     VALUES ($1, $2, $3, true, $2, $2, 'admin', true, now(), now())`,
    [id, DESK, `${DESK}@example.invalid`]
  );
  await pool.query(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1, $2, 'credential', $2, $3, now(), now())`, [
    crypto.randomUUID(),
    id,
    await hashPassword(fixture.PASSWORD),
  ]);
  return id;
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const pool = new Pool({ connectionString: DB });
  let failed = 0;
  const index = [];
  try {
    await loadRealNames(pool);
    const fx = await fixture.up(pool);
    const so = await solo.up(pool);
    const deskId = await deskAdmin(pool);
    // Everyone on the new design (a fixture person can start on classic).
    await pool.query(`INSERT INTO user_settings (user_id, ui) SELECT unnest($1::text[]), 'new' ON CONFLICT (user_id) DO UPDATE SET ui = 'new'`, [[...Object.values(fx.users), deskId]]);
    const S = fx.seasonId, T = fx.traitorsSeasonId, L = fx.leagues;
    const menu = 'button[aria-label^="Show menu"]';
    const sheet = '[role="dialog"]';
    const r = await shoot([
      // You
      { id: "you-settings-alex", home: "you", who: "alex", go: "/settings", ready: "[data-fold]", lens: "a runner on two couches, notifications off on this phone" },
      { id: "you-settings-jordan", home: "you", who: "jordan", go: "/settings", ready: "[data-fold]", lens: "a player who follows a show privately" },
      { id: "you-settings-solo", home: "you", who: "zt_so_alex", go: "/settings", ready: "[data-fold]", lens: "solo: on no couch" },
      { id: "you-notify-alex", home: "you", who: "alex", go: "/settings", ready: "[data-fold]", tap: '[data-fold="notify"] button', full: false, lens: "Which notifications, open" },
      { id: "you-sharing-alex", home: "you", who: "alex", go: "/settings", ready: "[data-fold]", tap: { text: "What your couch sees" }, full: false, lens: "What your couch sees, open" },
      { id: "you-moveon-riley", home: "you", who: "riley", go: "/settings", ready: "[data-fold]", tap: '[data-fold="auto"] button', full: false, lens: "Shows that move along by themselves, open (riley follows a show she doesn't play)" },
      { id: "you-ai-alex", home: "you", who: "alex", go: "/settings", ready: "[data-fold]", tap: '[data-fold="ai"] button', full: false, lens: "Your AI for results, open (runners only)" },
      { id: "you-account-alex", home: "you", who: "alex", go: "/settings", ready: "[data-fold]", tap: '[data-fold="account"] button', full: false, lens: "Your account, open" },
      { id: "you-profile-alex", home: "you", who: "alex", go: "/settings", ready: "[data-fold]", tap: { text: "Edit" }, wait: sheet, full: false, lens: "Your profile (Edit)" },
      { id: "you-hubsheet-alex", home: "you", who: "alex", go: "/home", ready: "[data-hub]", tap: '[data-tour="you"]', wait: sheet, full: false, lens: "the hub's sheet: your picture, the only door to Settings" },
      // A show
      { id: "show-menu-alex", home: "show", who: "alex", go: `/show/${S}/tonight`, ready: menu, tap: menu, wait: sheet, full: false, lens: "the show's ⋯ as its games' runner" },
      { id: "show-menu-jordan", home: "show", who: "jordan", go: `/show/${S}/tonight`, ready: menu, tap: menu, wait: sheet, full: false, lens: "the show's ⋯ as a player" },
      { id: "show-else-jordan", home: "show", who: "jordan", go: `/show/${S}/tonight`, ready: menu, tap: [menu, { text: "Everything else" }], wait: sheet, full: false, lens: "Everything else, a sheet inside the menu" },
      { id: "show-notify-jordan", home: "show", who: "jordan", go: `/show/${S}/tonight`, ready: menu, tap: [menu, { text: "Notifications" }], wait: sheet, full: false, lens: "Notifications for this show" },
      { id: "show-where-riley", home: "show", who: "riley", go: `/show/${T}/episodes`, ready: "[data-progress-compact]", tap: "[data-progress-compact] [data-progress-mark]", wait: sheet, full: false, lens: "Where you are, on a show riley only follows" },
      { id: "show-where-sam", home: "show", who: "sam", go: `/show/${S}/episodes`, ready: "[data-progress-compact]", tap: "[data-progress-compact] [data-progress-mark]", wait: sheet, full: false, lens: "Where you are, on a show sam plays, two behind" },
      // A couch
      { id: "couch-switch-alex", home: "couch", who: "alex", go: "/home", ready: "[data-hub]", tap: ['[data-tour="you"]', "[data-couch-line]"], wait: "[data-couch-switcher]", full: false, lens: "Your couches (two)" },
      // A couch row in the switcher switches the hub to it; its details open from the "<couch> details" row just under the list.
      { id: "couch-details-alex", home: "couch", who: "alex", go: "/home", ready: "[data-hub]", tap: ['[data-tour="you"]', "[data-couch-line]", { text: "ZT Survivor 51 details" }], wait: "[data-couch-details]", full: false, lens: "a couch's sheet, as its owner" },
      { id: "couch-details-riley", home: "couch", who: "riley", go: "/home", ready: "[data-hub]", tap: ['[data-tour="you"]', "[data-couch-line]", { text: "ZT Survivor 51 details" }], wait: "[data-couch-details]", full: false, lens: "a couch's sheet, as a member" },
      // A game
      { id: "game-menu-jordan", home: "game", who: "jordan", go: `/show/${S}/game/${L.lineup}`, ready: "[data-game-page]", tap: "[data-game-title] [data-game-menu-open]", wait: sheet, full: false, lens: "a game's ⋯, as a player" },
      { id: "game-settings-alex", home: "game", who: "alex", go: `/show/${S}/game/${L.lineup}`, ready: "[data-game-page]", tap: ["[data-game-title] [data-game-menu-open]", '[data-game-menu] :text-is("Game settings")'], wait: "[data-game-settings]", lens: "a game's settings, its Commissioner" },
      { id: "game-settings-riley", home: "game", who: "riley", go: `/show/${S}/game/${L.lineup}`, ready: "[data-game-page]", tap: ["[data-game-title] [data-game-menu-open]", '[data-game-menu] :text-is("Game settings")'], wait: "[data-game-settings]", lens: "a game's settings, a Game admin" },
      // Running a game (Backstage)
      { id: "run-home-alex", home: "run", who: "alex", go: `/show/${S}/backstage`, ready: "main, h1, h2", lens: "Backstage's home" },
      { id: "run-results-alex", home: "run", who: "alex", go: `/show/${S}/backstage/results`, ready: "main, h1, h2", lens: "Backstage › Results" },
      { id: "run-waivers-alex", home: "run", who: "alex", go: `/show/${S}/backstage/waivers`, ready: "main, h1, h2", lens: "Backstage › Waivers" },
      { id: "run-rules-alex", home: "run", who: "alex", go: `/show/${S}/backstage/rules`, ready: "main, h1, h2", lens: "Backstage › Scoring rules" },
      { id: "run-members-alex", home: "run", who: "alex", go: `/show/${S}/backstage/members`, ready: "main, h1, h2", lens: "Backstage › Members & roles" },
      { id: "run-settings-alex", home: "run", who: "alex", go: `/show/${S}/backstage/settings`, ready: "[data-settings-list], h1, h2", lens: "Backstage › Game settings (the list)" },
      { id: "run-history-jordan", home: "run", who: "jordan", go: `/show/${S}/backstage/history`, ready: "body", lens: "Recent changes, read by a player" },
      // The desk
      { id: "desk-settings", home: "desk", who: DESK, go: "/desk/settings", ready: "main, h1, h2", lens: "the desk's Settings tab" },
      { id: "desk-setup", home: "desk", who: DESK, go: `/desk/season/${S}/setup`, ready: "main, h1, h2", lens: "a season's Setup on the desk" },
      ...round1(pool, fx, S, T, menu, sheet),
      ...round2(pool, fx, so, S, T, L, menu, sheet),
      ...round3(pool, fx, S, L, menu),
      ...round3b(pool, fx, S, L, menu),
      ...round4(pool, fx, so, S, L),
      ...(await deskR0(pool, fx, S, L)),
      ...deskR1(S, L),
    ]);
    failed += r.failed;
    index.push(...r.shot);
    const leaks = checkMadeUp(r.shot.filter((s) => s.madeUp).map((s) => s.id));
    if (leaks) {
      failed += leaks;
      console.log(`${leaks} real name(s) left on made-up frames: don't publish them`);
    }
  } finally {
    fs.writeFileSync(path.join(OUT, "index.json"), JSON.stringify(index, null, 2));
    if (!has("keep")) {
      await fixture.down(pool).catch((e) => console.log(`(down: ${e.message})`));
      await solo.down(pool).catch((e) => console.log(`(solo down: ${e.message})`));
    }
    await pool.end();
  }
  console.log(failed ? `${failed} FAILED` : "ALL CAPTURED");
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
