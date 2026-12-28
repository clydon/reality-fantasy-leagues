// The app opened with no signal (docs/RELEASE-OFFLINE.md): public/sw.js, /kept-app and what draws from it (src/new/kept-app), on BUILT servers, never `next dev` (a page there registers no service worker).
// This script starts them itself, on a local database, behind a small relay of its own that can hang up, say nothing at all, change which release answers, and count what a phone was sent.
//
//   node scripts/dev-test/check-open-offline.js --db=<local db> --dist=.next-a [--next=.next-b] [--port=3170] [--only=cold,move,...] [--shots=<dir>] [--width=412] [--height=760] [--art]
//        (each build: NEXT_DIST_DIR=.next-a npx next build; --next: another build, for `release`)
//
//   keep      a signed-in page left quiet: the app's kept, whole, of this release; how big, and what a phone was sent for it the first time
//   signal    with a signal nothing's any different: not one page, script or read came from what's kept, however slow the server is
//   cold      no signal: the icon opens Home, a show and a game's page open where they are, from what the phone has, with the one line and since when; nothing asked for ever, nothing grey, no error
//   move      from Home into the show, its tabs, a game, somebody's page and back again, with no page loaded; what isn't kept says so, and Back works
//   taps      every control on eight pages, tapped with no signal: each does something, none throws, and nothing it opens waits for ever (five minutes)
//   back      the installed app: opened where it was left, and the phone's own Back goes up a page at a time to Home, then out
//   play      a pick made with no signal: it's theirs, on every page and after the app's closed and opened again; it goes once when the signal's back, and the page freshens where it is
//   dead      the phone says it has a signal and nothing answers (a train's wifi): the app all the same, in a few seconds; and one page hung up on just comes
//   release   a new release: got whole behind the page, the last one used till then; one that can't be got whole leaves the last one as it was
//   out       signed out, asked to sign in again, somebody else signed in, an admin's hour: nothing's kept of the one before
//   switch    KEPT_APP=off on the server: gone at the next page, and as it was before
//   heal      a kept app broken on purpose (files spoilt, files gone, its page empty): the offline page in its place, and that release never kept again
//   copy      (not by itself: --only=copy, on a restore of a backup) two real people's Home, Games, Chat, three shows and six games, with a signal and then without: the same words. It prints nobody's name,
//             and its pictures have real faces in them: they stay on this machine
//   month     what's kept is a month old: it opens, and shows none of it
//
// new-fixture's couch (made-up people, zt- rows), up and down by itself. Exit 1 on a failure.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const http = require("http");
const path = require("path");
const { spawn, spawnSync } = require("child_process");
const { Pool } = require("pg");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const PORT = Number(arg("port", "3170"));
const BASE = `http://localhost:${PORT}`;
process.env.BASE = BASE;
process.env.SIGN_IN_RETRY = "1";
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!["localhost", "127.0.0.1"].includes(url.hostname) || !arg("db")) throw new Error("a local database only: --db=<name>");
url.pathname = `/${arg("db")}`;
process.env.AUTH_DATABASE_URL = url.href;
const { open } = require("./browser");
const fixture = require("./new-fixture");
const SHOTS = arg("shots");
const ONLY = arg("only", "keep,signal,cold,move,taps,back,play,dead,release,out,switch,heal,month").split(",");
const [W, H] = [Number(arg("width", "412")), Number(arg("height", "760"))];
const rest = (ms) => new Promise((ok) => setTimeout(ok, ms));
let bad = 0;
const say = (ok, what, more = "") => (console.log(`${ok ? "ok  " : "FAIL"} ${what}${ok ? "" : `   <- ${String(more).slice(0, 700)}`}`), ok || bad++, ok);

// ---- the servers, and the relay in front ----
const servers = [];
async function serve(dist, port, env = {}) {
  const log = fs.openSync(path.join(process.env.TEMP || "/tmp", `open-offline-${port}.log`), "w");
  const child = spawn(process.execPath, [require.resolve("next/dist/bin/next"), "start", "-p", String(port)], {
    stdio: ["ignore", log, log],
    windowsHide: true,
    env: { ...process.env, ANTHROPIC_API_KEY: "", OPENAI_KEY: "", LLM_BROWSER_API_URL: "", LLM_BROWSER_API_KEY: "", RESEND_API_KEY: "", VAPID_PRIVATE_KEY: "", NEXT_DIST_DIR: dist, BETTER_AUTH_URL: BASE, ...env },
  });
  const s = { port, child, stop: () => (process.platform === "win32" ? spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" }) : child.kill()) };
  servers.push(s);
  for (let i = 0; i < 240; i++) {
    if (await fetch(`http://localhost:${port}/api/kept-app`).then((r) => r.ok, () => false)) return s;
    await rest(250);
  }
  throw new Error(`${dist} on ${port} didn't answer`);
}
/** `to`: which server. `dead`: hung up on. `mute`: never answered. `slow`: ms before a page's answered. `lose`: files that aren't there. */
const net = { to: PORT + 1, dead: false, mute: false, slow: 0, hangUps: 0, lose: null, sent: [], asked: [] };
const relay = http.createServer(async (req, res) => {
  const at = req.url.split("?")[0];
  const nav = req.headers["sec-fetch-mode"] === "navigate";
  net.asked.push({ at, method: req.method, nav, time: Date.now() });
  if (net.dead || (net.hangUps > 0 && nav && net.hangUps--)) return req.socket.destroy();
  if (net.mute) return;
  if (net.lose && net.lose.test(at)) return res.writeHead(404).end();
  if (net.slow && nav) await rest(net.slow);
  const up = http.request({ host: "localhost", port: net.to, path: req.url, method: req.method, headers: req.headers }, (r) => {
    res.writeHead(r.statusCode, r.headers);
    let n = 0;
    r.on("data", (c) => (n += c.length));
    r.on("end", () => net.sent.push({ at, n, app: nav ? false : req.headers["sec-fetch-dest"] === "empty" }));
    r.pipe(res);
  });
  up.on("error", () => req.socket.destroy());
  req.pipe(up);
});
relay.keepAliveTimeout = 60_000;

// ---- a phone ----
const settled = (page) => page.waitForFunction(() => !document.querySelector("[data-updating]"), null, { timeout: 15000 }).catch(() => {});
async function phone(who, o = {}) {
  const b = await open({ user: who && fixture.username(who), pass: fixture.PASSWORD, width: W, height: H, ...o });
  const c = b.page.context();
  // The bank's stand-in for a replayed game's pictures (browser.js) turns the browser's own store off, and what a phone's sent for is what this is about.
  await c.unrouteAll();
  const me = { ...b, c, errors: [], page: b.page };
  const watch = (p) => p.on("pageerror", (e) => me.errors.push(e.message));
  watch(me.page);
  me.go = (at) => me.page.goto(BASE + at, { waitUntil: "commit" }).catch((e) => ({ failed: e.message }));
  /** The app closed, and opened again from its icon or a link. */
  me.reopen = async (at = "/") => {
    const next = await c.newPage();
    await me.page.close();
    me.page = next;
    watch(next);
    await me.go(at);
    return me;
  };
  me.offline = (on) => c.setOffline(on);
  const soon = (x) => Promise.race([x, rest(8000).then(() => "(the page never came)")]);
  me.words = () => soon(me.page.evaluate(() => document.body?.innerText.replace(/\s+/g, " ") ?? "").catch(() => ""));
  me.sees = (re, ms = 8000) => me.page.waitForFunction((s) => new RegExp(s, "i").test(document.body?.innerText.replace(/\s+/g, " ") ?? ""), re.source, { timeout: ms }).then(() => true, () => false);
  me.app = () => me.page.evaluate(() => !!window.__gysApp).catch(() => false);
  me.kept = () =>
    me.page.evaluate(async () => {
      const names = (await caches.keys()).filter((k) => k.startsWith("gys-app-"));
      const note = names.includes("gys-app-note") ? await (await (await caches.open("gys-app-note")).match("/note"))?.json() : null;
      const box = note?.now ? await (await caches.open(`gys-app-${note.now}`)).keys() : [];
      return { names, note, files: box.length };
    });
  /** Left alone till the app's kept (of `release`, if it matters). */
  me.keeps = async (release, ms = 40_000) => {
    const end = Date.now() + ms;
    for (;;) {
      const k = await me.kept().catch(() => ({ note: null }));
      if (k.note?.now && (!release || k.note.now === release)) return k;
      if (Date.now() > end) return null;
      await rest(400);
    }
  };
  me.shot = async (name) => {
    if (!SHOTS) return;
    fs.mkdirSync(SHOTS, { recursive: true });
    await me.page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
  };
  return me;
}
const sets = (k) => k.names.filter((x) => !/note|pictures/.test(x)).length;
const line = /No signal\. This is from .*\d/;
let world;
let db;
const S = () => `/show/${world.seasonId}`;
/** Everything they'd have opened in an evening, once, so it's what the phone has. */
async function evening(p) {
  for (const at of ["/home", `${S()}/tonight`, `${S()}/games`, `${S()}/episodes`, `${S()}/cast`, `${S()}/cast?view=stats`, `${S()}/chat`, `${S()}/game/${world.leagues.lineup}`, `${S()}/game/${world.leagues.pool}`, `${S()}/game/${world.leagues.outlast}`, "/home"]) {
    await p.go(at);
    await rest(2200);
    await settled(p.page);
    await rest(2200);
  }
}
const ready = async (p) => (await evening(p), say(!!(await p.keeps(null)), "(an evening's pages opened, and the app kept)", JSON.stringify(await p.kept().catch(String))));
/** Nothing on the page is a grey block with no words, and nothing's spinning. */
const grey = (p) =>
  p.page.evaluate(() => {
    const out = [];
    for (const el of document.querySelectorAll("[aria-busy]:not([aria-busy=false]):not(button), .animate-pulse, .animate-spin")) {
      const r = el.getBoundingClientRect();
      const a = getComputedStyle(el);
      if (r.width < 8 || r.height < 8 || a.visibility === "hidden" || el.closest("[inert]")) continue;
      const busy = el.closest("[aria-busy]");
      const says = [el, busy, ...(busy ? busy.parentElement.children : [])].some((x) => x && /signal/.test(getComputedStyle(x, "::after").content));
      if (!says) out.push(`${el.tagName}.${String(el.className).slice(0, 60)}`);
    }
    return out;
  });
const reals = (p, ms) => p.page.waitForFunction(() => !window.__gysApp && document.querySelector("[data-hub]"), null, { timeout: ms }).then(() => true, () => false);

/** The two people on the copy's biggest couch who've been on it longest, signed in by a session of this script's own (gone at the end). For --only=copy, on a restore of a backup. */
const tokens = [];
async function theirs() {
  const q = async (sql, v) => (await db.query(sql, v)).rows;
  const couch = (await q("SELECT couch_id AS id FROM leagues WHERE deleted_at IS NULL AND couch_id IS NOT NULL AND couch_id <> ALL($1::uuid[]) GROUP BY 1 ORDER BY count(*) DESC LIMIT 1", [[world.couchId, world.extraCouchId]]))[0].id;
  const people = await q(`SELECT u.id FROM couch_members m JOIN "user" u ON u.id = m.user_id WHERE m.couch_id = $1 ORDER BY u."createdAt" LIMIT 2`, [couch]);
  return Promise.all(
    people.map(async (u) => {
      const token = crypto.randomBytes(24).toString("base64url");
      await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '3 hours', now(), now())`, [crypto.randomUUID(), token, u.id]);
      tokens.push(token);
      return { id: u.id, cookie: encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`) };
    })
  );
}
const linesOf = (s) => new Set(s.split("\n").map((x) => x.replace(/\s+/g, " ").trim()).filter((x) => x.length > 3 && !/\bago\b|No signal|^\d+[mhd]?$/.test(x)));

const PARTS = {
  async copy() {
    for (const [i, who] of (await theirs()).entries()) {
      const p = await phone(null);
      await p.c.addCookies([{ name: "better-auth.session_token", value: who.cookie, url: BASE }]);
      await p.go("/home");
      await rest(6000);
      const pages = await p.page.evaluate(async (n) => {
        const h = await (await fetch("/api/me/home")).json();
        const shows = h.shows.filter((s) => s.show.kind !== "sport").slice(0, n);
        const games = h.shows.flatMap((s) => (s.games ?? []).filter((g) => g.yourRole).slice(0, 2).map((g) => `/show/${s.seasonId}/game/${g.leagueId}`)).slice(0, 6);
        return ["/home", "/games", "/chat", ...shows.flatMap((s) => ["tonight", "games", "episodes", "cast"].map((t) => `/show/${s.seasonId}/${t}`)), ...games];
      }, 3);
      const was = {};
      for (const at of pages) {
        await p.reopen(at);
        await rest(4000);
        await settled(p.page);
        await rest(3500);
        was[at] = { words: await p.page.evaluate(() => document.body.innerText), url: p.page.url() };
      }
      say(!!(await p.keeps(null)), `person ${i + 1}: ${pages.length} pages opened, and the app kept`);
      await p.offline(true);
      for (const [n, at] of pages.entries()) {
        p.errors.length = 0;
        // (A sport's game goes on to its matchup, which needs a signal.)
        if (!was[at].url.endsWith(at)) { console.log(`     ${at.split("/").at(-2)}: goes on to another page with a signal; left out`); continue; }
        const from = Date.now();
        await p.reopen(at);
        await p.page.waitForFunction(() => window.__gysApp && document.body.innerText.length > 60, null, { timeout: 15000 }).catch(() => {});
        const ms = Date.now() - from;
        await p.sees(line, 6000);
        await rest(1500);
        const said = await p.page.evaluate(() => document.body.innerText);
        const parts = await p.page.evaluate(() => [...document.querySelectorAll("[aria-busy]")].filter((x) => /signal/.test(getComputedStyle(x, "::after").content) && x.getBoundingClientRect().height > 0).length);
        const [a, b] = [linesOf(was[at].words), linesOf(said)];
        const lost = [...a].filter((x) => !b.has(x));
        const what = /game\//.test(at) ? `game ${n}` : at.split("/").filter((x) => !/-/.test(x)).join(" ");
        const g = await grey(p);
        // (Something new to play is the server's, on Games and on a show nobody here has a game on: that part says it needs a signal.)
        say(!p.errors.length && !g.length && !/needs a signal/i.test(said) && (lost.length <= a.size / 4 || (parts > 0 && lost.length < a.size)), `person ${i + 1}, ${what}: in ${ms} ms; ${a.size} lines with a signal, ${lost.length} of them not here${parts ? `, ${parts} parts that need one` : ""}`, `${p.errors.join(" | ")} ${g.join(" | ")} ${lost.slice(0, 8).join(" / ")}`);
        await p.shot(`copy-${i + 1}-${n}`);
      }
      await p.close();
    }
  },

  async keep(p) {
    const from = net.sent.length;
    await p.go("/home");
    await rest(3000);
    await settled(p.page);
    const page = net.sent.slice(from).reduce((n, x) => n + x.n, 0);
    const mark = net.sent.length;
    const k = await p.keeps(null);
    if (!say(!!k, "a page left quiet: the app's kept", JSON.stringify(await p.kept().catch(String)))) return;
    await rest(1000);
    // (What the page itself brings meanwhile, the parts of the app that come once it's quiet, it would have brought anyway.)
    const more = net.sent.slice(mark).filter((x) => x.app && (x.at.startsWith("/_next/static") || x.at === "/kept-app"));
    say(k.names.filter((x) => !/note|pictures/.test(x)).length === 1 && k.files > 5, `of one release, whole: ${k.files} files, ${(k.note.bytes / 1e6).toFixed(2)} MB on the phone`, JSON.stringify(k));
    console.log(`     sent for Home itself ${(page / 1e6).toFixed(2)} MB; for the kept app, after it, ${(more.reduce((n, x) => n + x.n, 0) / 1e6).toFixed(2)} MB in ${more.length} files`);
    await rest(12_000);
    const again = net.sent.length;
    await p.go("/home");
    await rest(12_000);
    const twice = net.sent.slice(again).filter((x) => x.at === "/kept-app");
    say(!twice.length, "and it isn't sent for the next time", JSON.stringify(twice));
  },

  async signal(p) {
    await ready(p);
    net.slow = 3500;
    net.asked = [];
    await p.reopen("/home");
    await rest(5500);
    say(!(await p.app()), "a server 3.5 s slow: the page is the server's, waited for as ever");
    net.slow = 0;
    // Everything kept is spoilt on purpose: a page that takes any of it would break, or say so.
    await p.page.evaluate(async () => {
      for (const name of (await caches.keys()).filter((k) => k.startsWith("gys-app-") && k !== "gys-app-note")) {
        const c = await caches.open(name);
        for (const k of await c.keys()) await c.put(k, new Response("}{ SPOILT", { headers: { "content-type": (await c.match(k)).headers.get("content-type") ?? "text/plain" } }));
      }
    });
    p.errors.length = 0;
    for (const at of ["/home", `${S()}/games`, `${S()}/game/${world.leagues.lineup}`]) {
      await p.reopen(at);
      await rest(2500);
      await settled(p.page);
      const torn = await p.page.evaluate(() => [...document.images].filter((i) => i.complete && !i.naturalWidth && i.src).map((i) => i.src));
      say(!(await p.app()) && !p.errors.length && !torn.length && /Lineup|Survivor/i.test(await p.words()) && !(await p.words()).includes("SPOILT"), `every kept file spoilt on purpose: ${at === "/home" ? "Home" : at.split("/")[3]} is as it ever was`, `${p.errors.join(" | ")} ${torn.join(" ")} ${await p.words()}`);
    }
    const served = net.asked.filter((x) => x.nav).length;
    say(served >= 4, "every page was asked of the server", `${served}`);
    say(!(await p.words()).includes("No signal"), "and nothing says there's no signal");
  },

  async cold(p) {
    if (!(await ready(p))) return;
    await p.offline(true);
    p.errors.length = 0;
    const t = Date.now();
    await p.reopen("/");
    const up = await p.page.waitForFunction(() => window.__gysApp && document.querySelector("[data-hub]"), null, { timeout: 15000 }).then(() => Date.now() - t, () => null);
    say(up != null, `the icon opens Home, in ${up} ms`, await p.words());
    say(/\/home$/.test(p.page.url()), "at its own address", p.page.url());
    say(await p.sees(line, 5000), "with the one line, and since when", await p.words());
    await rest(1200);
    say(!(await grey(p)).length, "nothing on it waits", (await grey(p)).join(" | "));
    await p.shot("home");
    for (const [name, at, what] of [
      ["tonight", `${S()}/tonight`, /Survivor/],
      ["games", `${S()}/games`, /Lineup/],
      ["episodes", `${S()}/episodes`, /Ep/],
      ["cast", `${S()}/cast`, /./],
      ["chat", `${S()}/chat`, /./],
      ["game", `${S()}/game/${world.leagues.lineup}`, /Lineup/],
      ["all-games", "/games", /Lineup|Pool/],
      ["pool", `${S()}/game/${world.leagues.pool}`, /Pool/],
    ]) {
      await p.reopen(at);
      const there = (await p.sees(what)) && (await p.sees(line, 5000));
      await rest(1500);
      const g = await grey(p);
      const said = await p.words();
      const parts = await p.page.evaluate(() => [...document.querySelectorAll("[aria-busy]")].filter((x) => /signal/.test(getComputedStyle(x, "::after").content) && x.getBoundingClientRect().height > 0).map((x) => String(x.className).slice(0, 50)));
      say(there && !/needs a signal/i.test(said) && !g.length && p.page.url().endsWith(at), `${name}: opens where it is`, `${g.join(" | ")} ${said}`);
      // (Something new to play is the server's: that half of Games says so.)
      say(name === "all-games" ? parts.length === 1 : !parts.length, name === "all-games" ? "all-games: how theirs stand is there, and what's new to play says it needs a signal" : `${name}: and all of it is there`, parts.join(" | "));
      await p.shot(name);
    }
    say(!p.errors.length, "no page error on any of them", p.errors.join(" | "));
    const pics = await p.page.evaluate(async () => { let n = 0, b = 0; const c = await caches.open("gys-app-pictures"); for (const k of await c.keys()) (n++, (b += (await (await c.match(k)).blob()).size)); return { n, b, torn: document.querySelectorAll("img[data-no-picture]").length }; });
    say(pics.n > 5 && !pics.torn, `its pictures too: ${pics.n}, ${(pics.b / 1e6).toFixed(2)} MB`, JSON.stringify(pics));
    await p.offline(false);
  },

  async move(p) {
    if (!(await ready(p))) return;
    await p.offline(true);
    await p.reopen("/home");
    await p.sees(line);
    let loads = 0;
    p.page.on("request", (r) => r.isNavigationRequest() && (loads++, console.log(`     loaded: ${r.url()} ${r.resourceType()} ${r.frame() === p.page.mainFrame()}`)));
    const tap = async (sel, to, what) => {
      const el = p.page.locator(sel).first();
      const there = await el.waitFor({ state: "visible", timeout: 8000 }).then(() => true, () => false);
      if (there) await el.click({ timeout: 5000 }).catch(() => {});
      const at = await p.page.waitForURL((u) => to.test(u.pathname + u.search), { timeout: 8000 }).then(() => true, () => false);
      await rest(1800);
      const g = await grey(p);
      say(there && at && !g.length, what, `${there ? "" : "not there "}${p.page.url()} ${g.join(" | ")} ${(await p.words()).slice(0, 300)}`);
    };
    await tap(`[data-channel] a[href^="${S()}"], a[href^="${S()}"]:visible`, new RegExp(`^${S()}`), "Home to the show");
    await p.shot("moved-to-show");
    for (const t of ["games", "episodes", "cast", "tonight", "games"]) await tap(`nav[aria-label=Show] a[href="${S()}/${t}"]`, new RegExp(`/${t}$`), `its ${t}`);
    await tap(`a[href^="${S()}/game/"]:visible`, /\/game\//, "a game of theirs");
    await p.page.goBack();
    say(await p.page.waitForURL(/\/games$/, { timeout: 5000 }).then(() => true, () => false), "the phone's Back: its games again", p.page.url());
    say(loads === 0, "and not one page was loaded on the way", `${loads}`);
    // What isn't here.
    await p.reopen(`/show/${world.traitorsSeasonId}/tonight`);
    say(await p.sees(/needs a signal/), "a show they've not opened here says so", await p.words());
    await rest(1800);
    await p.shot("not-kept");
    await p.page.locator("[data-not-kept-home]").click();
    say(await p.page.waitForURL(/\/home$/, { timeout: 5000 }).then(() => p.sees(line), () => false), "and Go home goes home", p.page.url());
    await p.reopen("/home");
    await p.sees(line);
    await p.page.evaluate(() => window.history.pushState(null, "", "/settings"));
    say(await p.sees(/This needs a signal/), "their own page needs one", await p.words());
    await p.page.locator("[data-not-kept-back]").click();
    say(await p.page.waitForURL(/\/home$/, { timeout: 5000 }).then(() => true, () => false), "and its Back works", p.page.url());
    await p.offline(false);
  },

  async taps(p) {
    if (!(await ready(p))) return;
    await p.offline(true);
    const list = () => p.page.evaluate(() => {
      const seen = new Set();
      return [...document.querySelectorAll("button, a[href], [role=button]")].flatMap((el, i) => {
        el.dataset.zt = i;
        const r = el.getBoundingClientRect();
        const name = (el.getAttribute("aria-label") || el.innerText || "").replace(/\s+/g, " ").trim().slice(0, 60);
        const key = name.replace(/\d+/g, "#");
        if (r.width < 8 || r.height < 8 || el.disabled || el.closest("[inert], [aria-hidden=true]") || getComputedStyle(el).visibility === "hidden" || seen.has(key)) return [];
        // (The one that's chosen already does nothing with a signal either.)
        if (/^(true|page|step|date|location)$/.test(el.getAttribute("aria-pressed") ?? el.getAttribute("aria-selected") ?? el.getAttribute("aria-current") ?? el.getAttribute("aria-checked") ?? "")) return [];
        seen.add(key);
        return [{ i, name }];
      });
    });
    const state = () => p.page.evaluate(() => location.href + document.body.innerText + document.querySelectorAll("[aria-pressed=true], [aria-selected=true], [aria-current], [aria-expanded=true]").length + scrollY + [...document.querySelectorAll("[aria-pressed], [aria-selected]")].map((x) => x.getAttribute("aria-pressed") ?? x.getAttribute("aria-selected")).join("")).catch(() => "gone");
    for (const at of ["/home", "/games", `${S()}/tonight`, `${S()}/games`, `${S()}/episodes`, `${S()}/cast`, `${S()}/game/${world.leagues.lineup}`, `${S()}/game/${world.leagues.pool}`]) {
      await p.reopen(at);
      await p.sees(/No signal/);
      await rest(1200);
      const all = (await list()).slice(0, 26);
      const dead = [];
      const broke = [];
      const spun = [];
      for (const { name } of all) {
        if (!/^\/|kept/.test(new URL(p.page.url()).pathname) || (await p.page.evaluate((x) => location.pathname !== x || !!document.querySelector("[role=dialog]") || !!location.search, at))) {
          await p.reopen(at);
          await p.sees(/No signal/);
          await rest(900);
        }
        const now = (await list()).find((x) => x.name === name);
        if (!now) continue;
        p.errors.length = 0;
        const was = await state();
        await p.page.locator(`[data-zt="${now.i}"]`).click({ timeout: 2500 }).catch(() => {});
        await rest(1300);
        let is = await state();
        if (is === was) await rest(1500), (is = await state());
        if (p.errors.length) broke.push(`${name}: ${p.errors[0]}`);
        else if (is === was) dead.push(name);
        const g = await grey(p);
        if (g.length) spun.push(`${name}: ${g[0]}`);
      }
      const where = at.replace(/[0-9a-f-]{36}/g, "…");
      say(!broke.length, `${where}: ${all.length} controls tapped with no signal, none throws`, broke.join(" | "));
      say(!spun.length, `${where}: nothing they open waits for ever`, spun.join(" | "));
      say(!dead.length, `${where}: and every one does something`, dead.join(" | "));
    }
    await p.offline(false);
  },

  async back(p) {
    if (!(await ready(p))) return;
    await p.c.addInitScript(() => Object.defineProperty(navigator, "standalone", { get: () => true }));
    const game = `${S()}/game/${world.leagues.pool}`;
    await p.reopen(game);
    await rest(3000);
    await p.offline(true);
    await p.reopen("/");
    say(await p.page.waitForURL((u) => u.pathname === game, { timeout: 12000 }).then(() => p.sees(line), () => false), "installed: the icon opens the page they left a moment ago", p.page.url());
    await rest(1500);
    // Android's back before any tap is a close request, which on a computer is Escape (check-phone-back.js).
    for (const [to, what] of [[`${S()}/games`, "the phone's back goes up to its games"], ["/home", "and up to Home"]]) {
      await p.page.keyboard.press("Escape");
      say(await p.page.waitForURL((u) => u.pathname === to, { timeout: 6000 }).then(() => true, () => false), what, p.page.url());
      await rest(1500);
    }
    say(!(await grey(p)).length && (await p.sees(line)), "which is all there");
    await p.page.keyboard.press("Escape");
    say(await p.sees(/Press back again to exit/, 3000), "and there it says one more leaves", await p.words());
    await p.offline(false);
  },

  async play(p) {
    if (!(await ready(p))) return;
    const mine = async () => (await db.query("SELECT state->'episodes' e FROM leagues WHERE id = $1", [world.leagues.pool])).rows[0].e.filter((e) => e.number === 6)[0]?.picks ?? {};
    const before = JSON.stringify(await mine());
    await p.offline(true);
    await p.reopen(`${S()}/game/${world.leagues.pool}`);
    await p.sees(line);
    await rest(1500);
    await p.shot("pick-before");
    let face = p.page.locator(arg("face", "button[data-pick]:not([disabled]):not([aria-disabled=true])")).nth(1);
    const there = await face.waitFor({ state: "visible", timeout: 6000 }).then(() => true, () => false);
    const has = await p.page.evaluate(() => [...new Set([...document.querySelectorAll("button")].flatMap((b) => [...b.attributes].map((a) => a.name).filter((a) => a.startsWith("data-"))))].join(" "));
    if (!say(there, "a pick that's open can be made", `${has} ${await p.words()}`)) return p.offline(false);
    const who = await face.evaluate((el) => el.getAttribute("aria-label") ?? el.innerText);
    await face.click();
    say(await p.sees(/Your pick goes when you.re back/), `picked (${who.split("\n")[0]}): it says it's still to go`, await p.words());
    await rest(2500);
    await p.shot("pick-made");
    // Taken back, and picked again: only the last of them ever goes.
    const undo = p.page.getByRole("button", { name: "Take it back" });
    if (say(await undo.isVisible(), "and Take it back is there")) {
      await undo.click();
      await rest(1500);
      say(!/Not undone/.test(await p.words()) && (await p.page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith("gys-outbox"))) ?? "[]").map((e) => e.method).join())) === "DELETE", "which takes its place", await p.words());
    }
    await p.reopen(`${S()}/game/${world.leagues.pool}`);
    await p.sees(/No signal/);
    await rest(1500);
    face = p.page.locator(arg("face", "button[data-pick]:not([disabled]):not([aria-disabled=true])")).nth(1);
    await face.click();
    await p.sees(/Your pick goes when you.re back/);
    await rest(1000);
    await p.reopen(`${S()}/games`);
    say(await p.sees(/Your pick goes when you.re back/), "closed and opened again: still to go", await p.words());
    await rest(1500);
    await p.shot("pick-reopened");
    say(JSON.stringify(await mine()) === before, "nothing's in yet");
    let loads = 0;
    p.page.on("request", (r) => r.isNavigationRequest() && loads++);
    const y = await p.page.evaluate(() => (window.scrollTo(0, 200), window.scrollY));
    const errands = () => net.asked.filter((x) => x.method === "PUT" && /\/picks/.test(x.at)).length;
    const had = errands();
    await p.offline(false);
    const gone = await p.page.waitForFunction(() => !document.querySelector("[data-no-signal]"), null, { timeout: 15000 }).then(() => true, () => false);
    await rest(3000);
    const y2 = await p.page.evaluate(() => window.scrollY);
    say(gone && !loads && y2 === y, "the signal's back: the line goes, the page stays where it was", `${gone} ${loads} ${y} ${y2}`);
    say(JSON.stringify(await mine()) !== before && errands() - had === 1, "and the pick's in, sent once", `${errands() - had} ${JSON.stringify(await mine())}`);
    await p.page.locator(`nav[aria-label=Show] a[href="${S()}/tonight"]`).click();
    await p.page.waitForURL(/tonight/);
    await rest(2500);
    say(loads >= 1 && !(await p.app()), "the next page they open is the server's", `${loads}`);
  },

  async dead(p) {
    if (!(await ready(p))) return;
    net.dead = true;
    let t = Date.now();
    await p.reopen("/home");
    say(await p.sees(line, 12000), `every page hung up on, the phone sure it has a signal: the app, in ${Date.now() - t} ms`, await p.words());
    net.dead = false;
    say(await p.page.waitForFunction(() => !document.querySelector("[data-no-signal]"), null, { timeout: 20000 }).then(() => true, () => false), "and it finds the signal by itself");
    net.mute = true;
    t = Date.now();
    await p.reopen(`${S()}/tonight`);
    say(await p.sees(line, 20000), `nothing answers at all: the app, in ${Date.now() - t} ms`, await p.words());
    net.mute = false;
    relay.closeAllConnections();
    await p.reopen("/home");
    await rest(2000);
    await settled(p.page);
    // A line so slow that every page takes seven seconds to begin: one that isn't kept still opens.
    net.slow = 7500;
    await p.reopen(`/show/${world.traitorsSeasonId}/tonight`);
    const opened = await p.page.waitForFunction(() => !window.__gysApp && document.querySelector("[data-under-control]"), null, { timeout: 45000 }).then(() => true, () => false);
    say(opened, "every page seven seconds coming: one that isn't kept opens all the same", await p.words());
    net.slow = 0;
    net.hangUps = 1;
    await p.reopen("/home");
    await rest(3000);
    say(!(await p.app()) && !(await p.words()).includes("No signal"), "hung up on once: the page just comes");
  },

  async release(p) {
    if (!arg("next")) return console.log("     (no --next: left out)");
    if (!(await ready(p))) return;
    const a = await p.kept();
    const other = await serve(arg("next"), PORT + 2);
    const release = (await (await fetch(`http://localhost:${PORT + 2}/api/kept-app`)).json()).release;
    say(release !== a.note.now, `two releases: ${a.note.now}, ${release}`);
    // A file of the new one's can't be had: the last stays, whole.
    net.lose = /\/_next\/static\/chunks\/.*\.js$/;
    net.to = PORT + 2;
    await p.page.evaluate(() => navigator.serviceWorker.controller.postMessage({ type: "keep" }));
    await rest(6000);
    const half = await p.kept();
    say(half.note?.now === a.note.now && half.files === a.files && sets(half) === 1, "one that can't be got whole: the last one's as it was", JSON.stringify(half));
    await p.offline(true);
    await p.reopen("/home");
    say(await p.sees(line), "and opens", await p.words());
    await p.offline(false);
    net.lose = null;
    await p.reopen("/home");
    const b = await p.keeps(release);
    say(!!b && sets(b) === 1, "got whole: it's the new one, and the last one's gone", JSON.stringify(await p.kept()));
    await p.offline(true);
    p.errors.length = 0;
    await p.reopen(`${S()}/tonight`);
    say((await p.sees(line)) && !p.errors.length, "and that opens", `${p.errors} ${await p.words()}`);
    await p.offline(false);
    net.to = PORT + 1;
    other.stop();
  },

  async out(p) {
    if (!(await ready(p))) return;
    const left = () => p.page.evaluate(async () => ({ caches: (await caches.keys()).filter((k) => k.startsWith("gys-app-")), me: localStorage.getItem("gys.me") }));
    await p.go("/settings");
    await p.page.locator("[data-sign-out]").click({ timeout: 15000 });
    await p.page.getByRole("button", { name: "Sign out", exact: true }).last().click();
    await p.page.waitForURL((u) => !/settings/.test(u.pathname), { timeout: 15000 }).catch(() => {});
    await rest(1500);
    const l = await left();
    say(!l.caches.length && !l.me, "signed out: the app and who it was are gone", JSON.stringify(l));
    await p.offline(true);
    await p.reopen("/home");
    say(await p.sees(/You.re offline/), "and with no signal it's the offline page", await p.words());
    await p.offline(false);
    // Somebody else on the same phone.
    const enter = (who) => p.c.request.post(`${BASE}/api/auth/sign-in/username`, { data: { username: fixture.username(who), password: fixture.PASSWORD }, headers: { origin: BASE } });
    await enter("sam");
    await p.reopen("/home");
    await p.keeps(null);
    say(JSON.parse((await left()).me)?.who === world.users.sam, "somebody else signed in: it's theirs");
    // Their session ends without a word: being asked to sign in is word enough.
    await p.c.clearCookies({ name: "better-auth.session_token" });
    await p.reopen(`${S()}/tonight`);
    await p.page.waitForURL(/signin/, { timeout: 10000 }).catch(() => {});
    await rest(1500);
    say(!(await left()).caches.length, "asked to sign in again: the app's gone", JSON.stringify(await left()));
    await p.offline(true);
    await p.reopen(`${S()}/tonight`);
    say(await p.sees(/You.re offline/), "and shows nobody's show", await p.words());
    await p.offline(false);
    // An admin's hour as somebody.
    await db.query(`UPDATE "user" SET role = 'admin' WHERE id = $1`, [world.users.alex]);
    await enter("alex");
    await p.reopen("/home");
    await p.keeps(null);
    const as = await p.c.request.post(`${BASE}/api/auth/admin/impersonate-user`, { data: { userId: world.users.sam }, headers: { origin: BASE } });
    say(as.ok(), "an admin's hour as somebody begins", await as.text());
    await p.reopen("/home");
    await rest(9000);
    say(!(await left()).me, "and leaves nothing of either to open with", JSON.stringify(await left()));
    await p.offline(true);
    await p.reopen("/home");
    say(await p.sees(/You.re offline/), "with no signal then: the offline page", await p.words());
    await p.offline(false);
    await db.query(`UPDATE "user" SET role = 'user' WHERE id = $1`, [world.users.alex]);
  },

  async switch(p) {
    if (!(await ready(p))) return;
    const off = await serve(arg("dist"), PORT + 3, { KEPT_APP: "off" });
    net.to = PORT + 3;
    // The app open with no signal as it's thrown: it goes from there as well.
    await p.offline(true);
    await p.reopen("/home");
    await p.sees(line);
    await p.offline(false);
    const real = await reals(p, 25000);
    await rest(1500);
    say(real && !(await p.kept()).names.length, "thrown while the app's open with no signal: at the first word from the server it's the real page, and nothing's kept", JSON.stringify(await p.kept()));
    net.to = PORT + 1;
    await p.reopen("/home");
    await p.keeps(null);
    net.to = PORT + 3;
    await p.reopen("/home");
    await rest(12_000);
    say(!(await p.kept()).names.length, "thrown: gone at the next page", JSON.stringify(await p.kept()));
    await rest(8000);
    say(!(await p.kept()).names.length, "and not kept again");
    await p.offline(true);
    await p.reopen("/home");
    say(await p.sees(/You.re offline/), "with no signal: the page as it was before", await p.words());
    await p.offline(false);
    net.to = PORT + 1;
    off.stop();
  },

  async heal(p) {
    await evening(p);
    const now = `const n = (await (await (await caches.open("gys-app-note")).match("/note")).json()).now; const c = await caches.open("gys-app-" + n);`;
    const spoil = {
      "files spoilt": `${now} for (const k of await c.keys()) if (/\\.js$/.test(k.url)) await c.put(k, new Response("}{ not code", { headers: { "content-type": "application/javascript" } }));`,
      "files gone": `${now} for (const k of await c.keys()) if (/\\.js$/.test(k.url)) await c.delete(k);`,
      "its page empty": `${now} await c.put("/kept-app", new Response("<!doctype html><title>x</title>", { headers: { "content-type": "text/html" } }));`,
    };
    for (const [what, how] of Object.entries(spoil)) {
      await p.page.evaluate(() => navigator.serviceWorker.controller.postMessage({ type: "forget" }));
      await rest(1000);
      await p.reopen("/home");
      if (!say(!!(await p.keeps(null)), `${what}: kept, to begin with`)) continue;
      await p.page.evaluate(`(async () => { ${how} })()`);
      await p.offline(true);
      // The browser's own store would lend it the files: this is a phone that hasn't them.
      const cdp = await p.c.newCDPSession(p.page);
      await cdp.send("Network.clearBrowserCache").catch(() => {});
      const t = Date.now();
      await p.reopen("/home");
      // Nothing in that one to say it hasn't started: it's the handing over again and again that does.
      if (what === "its page empty") for (let i = 0; i < 5; i++) await rest(7000), await p.reopen("/home");
      say(await p.sees(/You.re offline/, 32000), `the offline page in its place, in ${Math.round((Date.now() - t) / 1000)} s`, await p.words());
      const k = await p.kept();
      say(!!k.note?.bad && !k.note.now, "it's off the phone, and remembered", JSON.stringify(k));
      await p.offline(false);
      await p.reopen("/home");
      await rest(12_000);
      say(!(await p.kept()).note?.now && (await p.sees(/Survivor/)), "with a signal: Home as ever, and that release isn't kept again", JSON.stringify(await p.kept()));
    }
  },

  async month(p) {
    if (!(await ready(p))) return;
    await p.c.addInitScript((d) => {
      const real = Date.now.bind(Date);
      window.Date = class extends Date {
        constructor(...a) {
          super(...(a.length ? a : [real() + d]));
        }
        static now() {
          return real() + d;
        }
      };
    }, 31 * 86_400_000);
    await p.offline(true);
    await p.reopen("/");
    say(await p.sees(/You.re offline/), "a month on, no signal: it opens, and says so; none of what it kept is shown", await p.words());
    await p.shot("month");
    say(await p.app(), "(and it's the app that says it)");
    await p.offline(false);
    const t = Date.now();
    say(await p.sees(/Go to show/, 25000), `and with a signal it's Home, in ${Date.now() - t} ms`, await p.words());
  },
};

(async () => {
  db = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  await new Promise((ok) => relay.listen(PORT, ok));
  await serve(arg("dist"), PORT + 1);
  for (const name of ONLY) {
    console.log(`\n== ${name}`);
    Object.assign(net, { to: PORT + 1, dead: false, mute: false, slow: 0, hangUps: 0, lose: null });
    world = await fixture.up(db, { art: process.argv.includes("--art") });
    // Names a person would have.
    for (const [who, name] of Object.entries({ alex: "Kim", riley: "Rose", jordan: "Dev", sam: "Sam", casey: "Mo" })) await db.query(`UPDATE "user" SET name = $2 WHERE id = $1`, [world.users[who], name]);
    const p = await phone("alex");
    try {
      await PARTS[name](p);
    } catch (e) {
      say(false, `${name} ran to its end`, e.stack);
    }
    await p.close();
  }
})()
  .catch((e) => (console.error(e), bad++))
  .finally(async () => {
    await fixture.down(db).catch((e) => console.log("down:", e.message));
    if (tokens.length) await db.query("DELETE FROM session WHERE token = ANY($1)", [tokens]).catch(() => {});
    await db.end().catch(() => {});
    servers.forEach((s) => s.stop());
    console.log(bad ? `\nFAILED: ${bad}` : "\nall of it");
    process.exit(bad ? 1 : 0);
  });
