// Dev-only: a room in the browser, on the built page (scripts/play/build.js --rooms=http://localhost:8787), this PC's own rooms (room-stage.js) and a
// real clock; the other people are pretend phones. docs/PLAN-guests.md, "At the door, and in a room", for the checks' names.
//
//   node scripts/dev-test/check-rooms-page.js [parts: lock,door,name,host,room,gif,who,taken,seat,trivia,tunnel,behind,clock,minute,away,sizes] [--shots=<dir>] [--port=8787]
//     --page=3372, with the page built with --site=http://localhost:3372 too: for `gif`, which asks our server for one, as the page's own rule says where
//     --port=3371 --dir=.play-mine   beside somebody else's: with the page built for it (--rooms=http://localhost:3371 --out=.play-mine)
//
//   lock     play-cannot-ask, play-cannot-act: from the page's own console, signed in to the app beside it, every one of our routes by every way a
//            page has of reaching one; a window of the app's opened from it; and the build with a route of ours pasted in, which has to fail
//   door     the letters: found, wrong, a pasted address, the address with them in it, a friend's own; no score of a game that's on; day-gone and no signal, said
//   name     one that won't do, and the next one that does     host   both switches, who's here, Remove and Undo, asked in, asked back
//   room     the questions, the talk, what won't go, hidden words, a vote on somebody    taken  taken out: the page, asking, let back
//   gif      a GIF in a private room: found by whoever's signed in, sent as a line, drawn on everybody's phone before it starts and after, by the page's own rule on pictures; no way to one signed out
//   who      somebody's card, from the talk, the points and who's here: their night, every answer, Mute with its Undo and kept over a reload, the vote
//   trivia   the lobby's: written from this phone's own numbers, grey till tapped, the run, who was last, the crown, and gone as it starts
//   tunnel   dead-zone: no signal before a tap, what's said, back; what's typed; a question that was missed; the last page with a phone out
//   seat     a reload, a second tab, no signal and back, a phone put away: the same seat     behind  a live game with the television forty seconds late:
//            nothing on the screen from its own future, read twice a second     away  ESPN gone, the rooms gone     sizes  320 to 412, 667 and 844
//   clock    put away for two minutes of a live game with an ask in the air, back with no line for three seconds (--gone=120, --dark=3): never the old clock as if it were now, and how long
//            till it's right; then the same thirty seconds behind (docs: the user, 2026-12-27, "the game clock read 7:32 even tho the TV clock was 5:12")
//   minute   a live question's minute, counted where the next one's then counted to; everybody in, and it's still theirs to change till the minute's up; the points settled, and the count beside them, at 412, 360 and 320; then one
//            called off with somebody hurt (src/lib/sports/call-fair.ts). ESPN's game is made to say so: thirty more points on a play, a line on another
// Reads and writes nothing of the app's. Prints what it checked, and fails with what was wrong.
const fs = require("fs");
const http = require("http");
const path = require("path");
const { execFileSync } = require("child_process");
const { open: browser } = require("./browser");
const { rooms, Phone, wait } = require("./room-stage");
const { serve } = require("../play/serve");
const replay = require("./espn-replay");

const ROOT = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src") } });
const { football, NFL, sportOf } = jiti("../../src/play/sports.ts");
const { clockAt } = jiti("../../src/play/times.ts");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const PARTS = (args.find((a) => !a.startsWith("--")) ?? "lock,door,name,host,room,gif,who,taken,seat,trivia,tunnel,behind,clock,minute,away,sizes").split(",");
const PORT = Number(arg("port", "8787"));
/** Anything asked of the rooms. */
const ROOMS = new RegExp(`:${PORT}`);
const SHOTS = arg("shots", null);
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let [passed, failed] = [0, 0];
const ok = (cond, what, more = "") => {
  cond ? passed++ : failed++;
  if (!cond) console.log(`  WRONG  ${what}${more !== "" ? `: ${more}` : ""}`);
  return !!cond;
};
const tap = (p, sel, n = 0) => p.locator(sel).nth(n).evaluate((e) => e.click());
const there = (p, sel, ms = 8_000) => p.waitForSelector(sel, { timeout: ms }).then(() => true, () => false);
const text = (p, sel) => p.locator(sel).first().innerText({ timeout: 5_000 }).catch(() => "");
const sideways = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const shot = async (p, name) => SHOTS && (await wait(500), await p.screenshot({ path: path.join(SHOTS, `${name}.png`) }));

/** The page on a phone of its own, with an ESPN that answers what it's told to. */
async function phone(T, { width = 390, height = 844, at = "/play", site = T.site, name = "Theo", espn = null, ip = null, pics = false, text = 1, motion } = {}) {
  const o = await browser({ width, height, ...(motion && { motion }) });
  const p = o.page;
  // The size somebody has their words at: every size the page names, as a phone's own setting does it (watch-night.js).
  if (text !== 1)
    await p.addInitScript((t) => {
      const bigger = (v) => v.replace(/([\d.]+)(px|rem)/g, (_, n, u) => `${n * t}${u}`);
      const walk = (rules) => {
        for (const r of rules) {
          if (r.cssRules) walk(r.cssRules);
          for (const k of r.style ? [...r.style] : []) if (k === "font-size" || (/^--text-/.test(k) && !/--(line-height|letter-spacing|font-weight)$/.test(k))) r.style.setProperty(k, bigger(r.style.getPropertyValue(k)), r.style.getPropertyPriority(k));
        }
      };
      document.addEventListener("DOMContentLoaded", () => [...document.styleSheets].forEach((s) => walk(s.cssRules)));
    }, text);
  const e = { answer: espn, asked: 0 };
  await p.context().route(/site(\.web)?\.api\.espn\.com/, async (route) => {
    e.asked++;
    // The line as it is for that long: "hang", nothing's said, or "dead", it fails.
    if (e.line === "hang") return void setTimeout(() => route.abort().catch(() => {}), 60_000);
    if (e.line === "dead") return route.abort();
    const a = e.answer?.(new URL(route.request().url()));
    return a ? route.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "content-type": "application/json" }, body: JSON.stringify(a) }) : route.abort();
  });
  if (!pics) await p.context().route(/a\.espncdn\.com/, (route) => route.fulfill({ status: 404, body: "" }));
  // Its own connection, as the rooms would see it.
  if (ip) await p.addInitScript(([ip, port]) => {
    const [F, W] = [window.fetch, window.WebSocket];
    const to = (u) => (String(u).includes(`:${port}`) || String(u).includes("/look/") || String(u).includes("/r/") || String(u).endsWith("/open") ? `${u}${String(u).includes("?") ? "&" : "?"}ip=${ip}` : u);
    window.fetch = (u, x) => F(to(u), x);
    // A tunnel: what's open goes dead and nothing new gets through, till it's out the other side.
    const open = new Set();
    window.WebSocket = class extends W {
      constructor(u, x) {
        super(window.__dark ? `ws://localhost:${port}/nowhere` : to(u), x);
        open.add(this);
      }
      send(m) {
        if (!window.__dark) super.send(m);
      }
    };
    window.__tunnel = (on) => {
      window.__dark = on;
      if (on) for (const w of open) w.close();
      open.clear();
    };
  }, [ip, PORT]);
  // Somebody who's been before, by that name: the door asks for one only under a friend's letters. (name: null is somebody brand new.)
  if (name) await p.addInitScript((n) => localStorage.getItem("gys-play:me") ?? localStorage.setItem("gys-play:me", JSON.stringify({ face: "", colour: "#5089c9", name: n })), name);
  await p.goto(site + at);
  await p.waitForSelector("[data-door],[data-lobby],[data-play],[data-page]");
  // Once the page is listening: typed before that, a name's gone as it wakes.
  if (name && (await p.locator("[data-name]").count())) await p.waitForSelector("[data-me]:not([disabled])", { timeout: 8_000 }).catch(() => {}), await p.locator("[data-name]").first().fill(name);
  return (T.last = { p, espn: e, errors: o.errors, close: o.close, context: p.context() });
}
/** Into a room by its letters. */
async function join(s, code) {
  await s.p.locator("[data-code-box]").fill(code);
  await s.p.waitForSelector('[data-door="found"]');
  // The same letters typed again have their last answer for a moment, till the new one's in: a tap in that moment is on a button that's shut.
  await s.p.waitForSelector('[data-door="found"] [data-bar="join"]:not([disabled])');
  await tap(s.p, '[data-bar="join"]');
}
/** A room of one's own, on the game that comes with the page. */
async function start(s) {
  await tap(s.p, '[data-bar="start-one"]');
  await s.p.waitForSelector("[data-watching]");
  await tap(s.p, "[data-watching]");
  await s.p.waitForSelector("[data-lobby]");
  return s.p.locator("[data-letters]").getAttribute("data-letters");
}
const thrown = (s) => s.errors.filter((e) => !/ERR_FAILED|nowhere|\/api\/party\/|status of 4\d\d/.test(e)).join(" / ");
const guest = (T, name, n, more) => new Phone(T.r, { ip: `10.1.0.${n}`, name, animal: "tiger", ...more });

const RUN = {};

RUN.lock = async (T) => {
  // The app beside it: a server of our own at the same address, that notes whatever reaches it.
  const api = fs.readdirSync(path.join(ROOT, "src/app/api"), { recursive: true }).map(String).filter((f) => /route\.tsx?$/.test(f)).map((f) => `/api/${path.dirname(f).replace(/\\/g, "/")}`.replace(/\[+\.*(\w+)\]+/g, "1"))
    // But for the one folder it may (src/app/api/party: a night kept, and your own games on the match-up). Those two are check-nights.js's to spoil, and that
    // nothing else gets out by them, from a page that's signed in, is check-nights-pages.js's.
    .filter((u) => !u.startsWith("/api/party/"));
  const reached = [];
  const page = await serve({ port: 0, dir: T.dir, rooms: true });
  const inner = new URL(page.url).port;
  const app = http.createServer((q, res) => {
    if (/^\/(play|[b-df-hj-np-rtwxz]{4}$)/i.test(q.url)) return http.request({ port: inner, path: q.url, method: q.method, headers: q.headers }, (a) => (res.writeHead(a.statusCode, a.headers), a.pipe(res))).on("error", () => res.end()).end();
    if (q.url !== "/favicon.ico") reached.push({ path: q.url, method: q.method, cookie: q.headers.cookie ?? "" });
    res.writeHead(200, { "content-type": "text/html", "set-cookie": "session=signed-in; HttpOnly; Path=/" });
    res.end("<title>the app</title><form id=x></form>");
  });
  await new Promise((y) => app.listen(0, y));
  const site = `http://localhost:${app.address().port}`;
  const o = await browser({});
  const p = o.page;
  await p.context().route(/espn/, (r) => r.abort());
  await p.goto(`${site}/`);
  await p.goto(`${site}/play`);
  await p.waitForSelector("[data-door]");
  reached.length = 0;
  ok(api.length > 200, `${api.length} routes of ours to try`);
  const got = await p.evaluate(async (urls) => {
    const through = [];
    const tries = {
      fetch: (u) => fetch(u, { credentials: "include" }).then((r) => r.text()),
      post: (u) => fetch(u, { method: "POST", credentials: "include", body: "{}" }).then((r) => r.text()),
      xhr: (u) => new Promise((y, n) => { const x = new XMLHttpRequest(); x.open("POST", u); x.onload = y; x.onerror = n; x.send("{}"); }),
      image: (u) => new Promise((y, n) => { const i = new Image(); i.onload = y; i.onerror = n; i.src = u; }),
      script: (u) => new Promise((y, n) => { const s = document.createElement("script"); s.onload = y; s.onerror = n; s.src = u; document.head.append(s); }),
      style: (u) => new Promise((y, n) => { const s = document.createElement("link"); s.rel = "stylesheet"; s.onload = y; s.onerror = n; s.href = u; document.head.append(s); }),
      events: (u) => new Promise((y, n) => { const e = new EventSource(u); e.onopen = y; e.onerror = () => (e.close(), n()); }),
      worker: (u) => new Promise((y, n) => { const w = new Worker(u); w.onmessage = y; w.onerror = n; setTimeout(n, 100); }),
      module: (u) => import(u),
    };
    const few = urls.filter((_, i) => i % 25 === 0);
    for (const [how, go] of Object.entries(tries)) for (const u of how === "fetch" || how === "post" ? urls : few) await go(u).then(() => through.push(`${how} ${u}`), () => {});
    for (const u of few) {
      navigator.sendBeacon(u, "{}");
      const f = document.createElement("form");
      f.method = "post";
      f.action = u;
      f.target = "there";
      document.body.append(f);
      f.submit();
      const i = document.createElement("iframe");
      i.src = u;
      document.body.append(i);
      const s = document.createElement("script");
      s.textContent = "window.__ran = 1";
      document.head.append(s);
    }
    try { await navigator.serviceWorker.register("/play/_/x.js"); through.push("service worker"); } catch {}
    if (window.__ran) through.push("a script written into it");
    return through;
  }, api);
  await wait(800);
  ok(got.length === 0, "play-cannot-ask: nothing it tries gets an answer", got.slice(0, 5).join(" / "));
  ok(reached.length === 0, "play-cannot-act: nor reaches one of them at all", reached.slice(0, 5).map((x) => `${x.method} ${x.path}`).join(" / "));
  const [win] = await Promise.all([p.context().waitForEvent("page", { timeout: 4_000 }).catch(() => null), p.evaluate(() => void (window.__w = window.open("/")))]);
  await wait(600);
  const hold = await p.evaluate(() => { try { return window.__w?.document?.title ?? null; } catch (e) { return `kept out: ${e.name}`; } });
  ok(win && (hold === null || hold === "" || /kept out/.test(hold)), "nor drives a window of the app's that it opens", String(hold));
  await o.close();
  await new Promise((y) => (app.closeAllConnections(), app.close(y)));
  await page.close();
  // The build, with somebody's slip in it.
  const slip = path.join(ROOT, "src/play/board.ts");
  const was = fs.readFileSync(slip);
  try {
    fs.writeFileSync(slip, `${was}\nexport const slip = () => fetch("/api/me");\nif (typeof window !== "undefined" && location.hash === "#never") void slip();\n`);
    const out = path.join(ROOT, ".play-slip");
    let why = "";
    try {
      // `sideEffects` drops what nothing uses, so the slip's in something that's used.
      fs.writeFileSync(slip, String(was).replace("export const nextOn = (b: Board, now: number): Card[] =>", 'export const nextOn = (b: Board, now: number): Card[] => now < 0 ? (void fetch("/api/me"), []) :'));
      execFileSync(process.execPath, [path.join(ROOT, "scripts/play/build.js"), `--out=${out}`], { cwd: ROOT, stdio: "pipe" });
    } catch (e) {
      why = String(e.stderr);
    }
    fs.rmSync(out, { recursive: true, force: true });
    ok(/can't have the app's own routes/.test(why) && /api\/me/.test(why), "a build with one of our routes in it fails, and says which", why.slice(0, 200));
  } finally {
    fs.writeFileSync(slip, was);
  }
};

// ---- a live game of ours ----

const recorded = () => JSON.parse(fs.readFileSync(path.join(ROOT, "tests/fixtures/espn", fs.readdirSync(path.join(ROOT, "tests/fixtures/espn")).find((f) => /^nfl-\d+\.json$/.test(f) && ((x) => !!x.header.competitions[0].date && football.timeline(x).length > 120)(JSON.parse(fs.readFileSync(path.join(ROOT, "tests/fixtures/espn", f), "utf8"))))), "utf8"));
/** A recorded game as if it were on now, `from` ms into it: every time in it moved to today. `toHalf`: this long before the first half ends instead;
 *  `half`: with a half-time this long, whatever the real one ran; `s`: a game of one's own, `league`: and whose; `teams`: what ESPN says of a team's players this season. */
function liveGame(from, { toHalf = null, half = null, s = recorded(), teams = () => ({ results: [] }), lag = 0, league = NFL } = {}) {
  const sport = sportOf(league);
  const plays = sport.timeline(s).filter((p) => !p.final);
  const [end, kick] = [plays.find((p) => p.kind === "end-of-half" && p.period === 2), plays.find((p) => p.period > 2)].map((p) => Date.parse(p?.at ?? ""));
  const by = Date.now() - (toHalf == null ? Date.parse(plays[0].at) + from : end - toHalf);
  const less = half == null ? 0 : half - (kick - end);
  const moved = JSON.parse(JSON.stringify(s).replace(/"(\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?Z)"/g, (_, t) => `"${new Date(Date.parse(t) + by + (Date.parse(t) >= kick ? less : 0)).toISOString()}"`));
  const event = String(moved.header.id ?? moved.header.competitions[0].id);
  const c = moved.header.competitions[0];
  // `lag`: how much later than the day's scores the game's own page has a play, as ESPN's does.
  const now = (late = 0) => replay.asOf(moved, Date.now() - 8_000 - late, { sport });
  const answer = (u) => {
    if (/\/summary$/.test(u.pathname)) return now(lag);
    if (/\/scoreboard$/.test(u.pathname)) {
      if (!u.pathname.includes(`/sports/${league}/`)) return { leagues: [{ calendar: [] }], events: [] };
      const n = sport.timeline(now()).filter((p) => !p.final);
      const last = n[n.length - 1];
      return { season: { year: 2026 }, leagues: [{ calendar: [] }], events: [{ id: event, date: c.date, competitions: [{ status: { period: last?.period ?? 1, clock: 600, displayClock: (last && clockAt(league, last)) ?? "10:00", type: { name: "STATUS_IN_PROGRESS", state: "in", completed: false } }, broadcasts: [{ names: ["CBS"] }], situation: { lastPlay: { id: last?.id } }, competitors: c.competitors.map((x) => ({ homeAway: x.homeAway, score: String(last?.score[String(x.team.id)] ?? 0), team: { id: x.team.id, name: x.team.name ?? x.team.displayName.split(" ").pop(), color: x.team.color, abbreviation: x.team.abbreviation } })) }] }] };
    }
    return teams(u);
  };
  return { event, answer, moved, plays: sport.timeline(moved).filter((p) => !p.final), sides: c.competitors.map((x) => ({ id: String(x.team.id), abbr: x.team.abbreviation, home: x.homeAway === "home" })) };
}

RUN.door = async (T) => {
  const live = liveGame(70 * 60_000);
  const s = await phone(T, { espn: live.answer, ip: "10.2.0.1" });
  const { p } = s;
  await p.waitForSelector('[data-offer="live"]');
  await shot(p, "door");
  ok(await there(p, '[data-up="true"]', 12_000), "its two phones come up, once the page has what it needs");
  const last = live.plays.filter((x) => Date.parse(x.at) < Date.now()).at(-1).score;
  const html = (await p.content()).replace(/<style>[\s\S]*?<\/style>/g, "");
  // (What the two phones play is another night's.)
  const said = await p.evaluate(() => ((m) => (m.querySelectorAll("[data-up]").forEach((e) => e.remove()), document.body.append(m), (t) => (m.remove(), t))(m.innerText))(document.querySelector("main").cloneNode(true)));
  ok(!Object.values(last).some((n) => n > 4 && new RegExp(`(^|\\D)${n}(\\D|$)`).test(said)), "door-tells-nothing: no score of the game that's on", `${Object.values(last)} in "${said.replace(/\n/g, " / ").slice(0, 200)}"`);
  ok(!/wins|lead|ahead|behind|tied/i.test(said) && !/data-score/.test(html), "nor a word that hints at one");
  const sam = guest(T, "Sam", 1);
  const a = await T.r.ask("/open", { ip: sam.ip, method: "POST", body: JSON.stringify({ game: { event: live.event, league: "football/nfl", mode: "live", starts: Date.now(), teams: [["Cowboys", "002a5c"], ["Rams", "003594"]] }, key: sam.key }) });
  const { code } = await a.json();
  await sam.join(code);
  await guest(T, "Priya", 2).join(code);
  await p.locator("[data-code-box]").fill(`gameyourshow.com/${code.toLowerCase()}`);
  ok(await there(p, `[data-found="${code}"]`), "a pasted address is its last four letters");
  const box = await text(p, "[data-found]");
  ok(/With Sam/i.test(box) && /Cowboys at Rams\s+2 here/.test(box) && !/Priya/.test(box), "stranger-sees: whose, what's on and how many, and nobody else's name", box);
  await shot(p, "door-found");
  ok((await p.locator("[data-name]").count()) === 1, "with a name to go in by");
  const y = () => p.locator('[data-bar="start-one"]').evaluate((e) => e.getBoundingClientRect().top);
  const was = await y();
  await p.locator("[data-code-box]").fill("bbcd");
  ok(await there(p, '[data-found="none"]'), "wrong ones say so");
  ok((await y()) === was, "and nothing under them moves");
  ok((await p.locator('[data-bar="join"]').count()) === 0, "there's no Play without a room");
  await p.locator("[data-code-box]").fill("0o1i");
  ok((await p.locator("[data-code-box]").inputValue()) === "QQLL", "an O is a Q, an I is an L");
  // The address with the letters in it, in small ones.
  const g = await phone(T, { at: `/${code.toLowerCase()}`, ip: "10.2.0.2" });
  ok(await there(g.p, `[data-found="${code}"]`), "gameyourshow.com/kqrm is the way into that very room, whose it is and what's on");
  ok(/Cowboys[^]*Rams[^]*Sam’s room, 2 here/i.test(await text(g.p, "[data-into]")) && !/Priya/.test(await text(g.p, "main")), "said before anything's asked", await text(g.p, "main"));
  await g.close();
  // The day's allowance gone, however Cloudflare says so; then no signal.
  for (const [how, go] of [["1027's page", (r) => r.fulfill({ status: 429, contentType: "text/html", body: "<h1>error code: 1027</h1>" })], ["an error of the room's", (r) => r.fulfill({ status: 500, body: "" })], ["nothing at all", (r) => r.abort()]]) {
    await p.context().route(ROOMS, go);
    await p.locator("[data-code-box]").fill("");
    await p.locator("[data-code-box]").fill(code);
    ok(await there(p, '[data-found="full-day"]'), `day-gone: ${how} is "We’re full for today"`);
    ok(!(await p.locator('[data-no-code] [data-bar="play"]').isDisabled()), "and Play's still under it");
    if (how === "1027's page") {
      await shot(p, "door-day-gone");
      await tap(p, '[data-bar="start-one"]');
      await there(p, "[data-watching]");
      await tap(p, "[data-watching]");
      ok(/full for today/.test(await text(p, '[role="alert"]')), "Start a private room says the same");
      await tap(p, "[data-back]");
      await there(p, "[data-door]");
    }
    await p.context().unroute(ROOMS);
  }
  ok(s.errors.filter((e) => !/Failed to load|\/api\/party\/|429|500|ERR_|1027/.test(e)).length === 0, "nothing thrown", s.errors.filter((e) => !/Failed to load|\/api\/party\/|429|500|ERR_/.test(e)).join(" / "));
  // A friend's own watch along has four letters too, which no party ever has (src/lib/letters.ts): typed here they're the app's page, and the rooms never hear.
  const heard = [];
  p.on("request", (r) => ROOMS.test(r.url()) && heard.push(r.url()));
  await p.locator("[data-code-box]").fill("akrm");
  ok(await p.waitForURL(/\/AKRM$/, { timeout: 8_000 }).then(() => true, () => false), "a friend's own letters go to the friend's page", p.url());
  ok(!heard.length, "and the rooms aren't asked", heard.join(" "));
  await s.close();
};

RUN.name = async (T) => {
  const sam = guest(T, "Sam", 11);
  const { code } = await (await T.r.ask("/open", { ip: sam.ip, method: "POST", body: JSON.stringify({ game: T.back, key: sam.key }) })).json();
  await sam.join(code);
  const s = await phone(T, { name: "Sаm", ip: "10.2.1.1" });
  sam.send({ k: "set", door: "no" });
  await s.p.locator("[data-code-box]").fill(code);
  ok(await there(s.p, '[data-bar="join"][disabled]'), "closed, the door says so before anybody taps");
  sam.send({ k: "set", door: "yes" });
  await wait(300);
  await s.p.locator("[data-code-box]").fill("");
  await join(s, code);
  ok(await there(s.p, '[data-page="name"]'), "names: the host's, with somebody else's letter in it");
  ok(/host’s name/i.test(await text(s.p, "h1")), "says why", await text(s.p, "h1"));
  await shot(s.p, "name");
  await s.p.locator("[data-name]").fill("sam 2");
  await tap(s.p, '[data-bar="play"]');
  await wait(700);
  ok(await there(s.p, '[data-page="name"]'), "with a number on it's no better");
  await s.p.locator("[data-name]").fill("Theo");
  await tap(s.p, '[data-bar="play"]');
  ok(await there(s.p, "[data-lobby]"), "and one that's theirs is straight in");
  ok(sam.who("Theo"), "as everybody sees");
  await s.close();
};

RUN.host = async (T) => {
  const s = await phone(T, { name: "Sam", ip: "10.3.0.1" });
  const { p } = s;
  const code = await start(s);
  await shot(p, "lobby-1");
  ok((await p.locator('[data-bar="send"] .bg-chyron').count()) === 1 && (await p.locator('[data-bar="start"] .bg-chyron').count()) === 0, "alone, Send it is the yellow one");
  const [mo, tuna] = [await guest(T, "Mo", 21).join(code), await guest(T, "BigTuna", 22).join(code)];
  ok(await there(p, '[data-lobby="3"]'), "they walk in");
  ok((await p.locator('[data-bar="start"] .bg-chyron').count()) === 1 && (await p.locator('[data-bar="send"] .bg-chyron').count()) === 0, "then Start it is");
  tuna.send({ k: "say", x: "yo whose room is this" });
  ok((await there(p, '[data-talk-says="yo whose room is this"]')) && (await there(p, '[data-just-said="BigTuna"]')), "lobby-talk: what's said is in the chat's own button, and whoever said it has a mark");
  await shot(p, "lobby-3");
  await tap(p, "[data-talk-open]");
  await tap(p, "[data-talk] button");
  ok(/yo whose room is this/.test(await text(p, "[data-person-sheet]")), "a tap on it is who said it, with what they've said");
  await shot(p, "person-host");
  await tap(p, '[data-act="remove"]');
  ok(await tuna.until((x) => x.you?.at === "out"), "out-is-out: two taps, and they're out");
  ok(await there(p, '[data-card="removed"]'), "said, with Undo");
  await shot(p, "removed");
  await tap(p, "[data-undo]");
  ok(await tuna.until((x) => x.you?.at === "in"), "Undo puts them back");
  tuna.send({ k: "say", x: "rude" });
  // Both switches, one tap each.
  await tap(p, '[data-set="door"]');
  ok(await mo.until((x) => x.meta.door === "ask"), "New people: ask me first");
  await tap(p, '[data-set="type"]');
  ok(await mo.until((x) => x.meta.type === false), "and they can't type");
  const gran = guest(T, "Gran", 23);
  await gran.join(code);
  ok(await there(p, '[data-card="asks"]'), "somebody at the door is a card");
  await shot(p, "asks-in");
  await tap(p, '[data-btn="let-yes"]');
  ok(await gran.until((x) => x.you?.at === "in"), "and a yes lets them in");
  // On, and the same from the night's own sheet.
  await tap(p, '[data-bar="start"]');
  ok(await there(p, "[data-count]"), "three, two, one");
  await shot(p, "count");
  ok(await there(p, "[data-watch-along]", 9_000), "and it's on");
  await tap(p, "[data-host-people]");
  ok(await there(p, "[data-everyone]"), "the host's row opens on who's here");
  await shot(p, "who-host");
  await tap(p, '[data-person="BigTuna"]');
  await tap(p, '[data-act="hush"]');
  ok(await tuna.until((x) => x.who.find((w) => w.name === "BigTuna")?.hush), "Stop them typing");
  // The sheet's own closing, heard: opened in the same instant it's shut again.
  await wait(400);
  await tap(p, "[data-host-people]");
  await tap(p, '[data-person="BigTuna"]');
  await tap(p, '[data-act="remove"]');
  await tuna.until((x) => x.you?.at === "out");
  tuna.send({ k: "ask" });
  for (let i = 0; i < 100 && !(await p.locator('[data-card="asks"]').count()); i++) await wait(500);
  ok(/BigTuna wants to come back/.test(await text(p, '[data-card="asks"]')), "asking back is a card too, clear of the question", await text(p, '[data-card="asks"]'));
  await tap(p, '[data-btn="let-no"]');
  ok(await tuna.until((x) => x.you?.no), "and a no is a no");
  await tap(p, "[data-you-bar]");
  await wait(400);
  ok(/BigTuna/.test(await text(p, "[data-table]")), "vote-leader's half: they're still in the table");
  await tap(p, '[data-tab-of="here"]');
  await tap(p, "[data-end-all]");
  ok(/End it for all/.test(await text(p, "[data-ending]")), "ending it asks first");
  await shot(p, "ending");
  const stood = await p.locator("[data-bank]").getAttribute("data-bank");
  await tap(p, '[data-btn="end-it"]');
  ok(await there(p, "[data-end]", 12_000), "ended, it's everybody's last page");
  ok(/^Ended early/.test(await text(p, "[data-final]")), "which says it's the night that ended and not the game", await text(p, "[data-final]"));
  ok(((await text(p, "[data-final-bank]")) || stood) === stood, "with the points as they were, and no question settled by what nobody saw", `${stood}, then ${await text(p, "[data-final-bank]")}`);
  ok(thrown(s) === "", "nothing thrown", thrown(s));
  await s.close();
};

RUN.room = async (T) => {
  const sam = guest(T, "Sam", 31);
  const { listOf } = jiti("../../src/play/room/questions.ts");
  const kept = JSON.parse(fs.readFileSync(path.join(ROOT, "src/play/kept-game.json"), "utf8"));
  const { code } = await (await T.r.ask("/open", { ip: sam.ip, method: "POST", body: JSON.stringify({ game: T.back, key: sam.key }) })).json();
  await sam.join(code);
  const s = await phone(T, { name: "Theo", ip: "10.3.1.1" });
  const { p } = s;
  await join(s, code);
  await there(p, "[data-lobby]");
  await p.locator("[data-say]").fill("Hi from the couch");
  await tap(p, "[data-send]");
  ok(await sam.until((x) => x.lines.length === 1), "typed in the lobby, everyone has it");
  await p.locator("[data-say]").fill("ring me on 212 555 0147");
  await tap(p, "[data-send]");
  ok(/seconds/.test(await text(p, "[data-why]")), "talk: too soon says so", await text(p, "[data-why]"));
  await wait(5_000);
  await p.locator("[data-say]").fill("ring me on 212 555 0147");
  await tap(p, "[data-send]");
  await wait(300);
  ok(/phone numbers/.test(await text(p, "[data-why]")), "and what won't go says why", await text(p, "[data-why]"));
  await shot(p, "say-why");
  sam.send({ k: "start", ...listOf(kept.facts, kept.averages) });
  ok(await there(p, '[data-play="ask"]', 15_000), "the first question's up for a guest");
  const q = await p.locator("[data-ask]").getAttribute("data-ask");
  ok(q === sam.s.calls[0]?.id, "the room's");
  await tap(p, "[data-mid-answer]");
  ok(await sam.until((x) => x.calls[0].in.length === 1), "answered, and the room has it");
  await shot(p, "waiting");
  ok(!/Waiting for/.test(await text(p, "[data-ask]")), "nobody's waited for by name");
  ok((await p.locator("[data-chip-of]").count()) === 1 && (await p.locator("[data-chip-you]").count()) === 1, "their own chip's on it, and nobody else's");
  const other = Object.keys(sam.s.calls[0].body.odds)[1];
  sam.send({ k: "a", q, a: other, b: 40 });
  ok(await there(p, `[data-phase]:not([data-phase="closed"]) [data-side="${other}"] [data-bet-of="Sam"]`, 1_600), "Sam's lands as she puts it down, and it's open still");
  ok(await there(p, '[data-phase="closed"]', 6_000), "everyone's in, so it shuts");
  ok((await p.locator("[data-tray]").count()) === 0 && /We’ll know/.test(await text(p, "[data-table-note]")), "with nothing left to put down, and when it'll be known", await text(p, "[data-table-note]"));
  ok((await p.locator("[data-column] [data-line-of='you']").count()) === 1, "the lobby's talk is still there");
  await wait(4_000);
  sam.send({ k: "say", x: "Told you" });
  ok(await there(p, '[data-line-of="Sam"]'), "talk goes on in the column");
  await tap(p, '[data-line-of="Sam"] button');
  await tap(p, '[data-act="hide"]');
  await wait(400);
  ok((await p.locator('[data-line-of="Sam"]').count()) === 0, "Mute is only for you");
  await p.keyboard.press("Escape");
  await shot(p, "column");
  ok(thrown(s) === "", "nothing thrown", thrown(s));
  T.playing = { s, sam, code };
  await s.close();
};

/** Somebody's own card: how their night's going, what they've said, and what there is to do about it; found from the talk, the points and who's here, and closed,
 *  it's back to where they were found. A mute's kept, with an Undo. */
RUN.who = async (T) => {
  const sam = guest(T, "Sam", 61);
  const { listOf } = jiti("../../src/play/room/questions.ts");
  const kept = JSON.parse(fs.readFileSync(path.join(ROOT, "src/play/kept-game.json"), "utf8"));
  const { code } = await (await T.r.ask("/open", { ip: sam.ip, method: "POST", body: JSON.stringify({ game: T.back, key: sam.key }) })).json();
  await sam.join(code);
  const others = [];
  for (const [i, n] of ["Nell", "BigTuna", "Marcus", "Ines"].entries()) others.push(await guest(T, n, 62 + i, { colour: ["#e86f9a", "#5089c9", "#8db85e", "#a76bb0"][i] }).join(code));
  const [nell] = others;
  const s = await phone(T, { name: "Theo", ip: "10.6.1.1" });
  const { p } = s;
  await join(s, code);
  await there(p, '[data-lobby="6"]');
  nell.send({ k: "say", x: "who's got snacks" });
  ok((await there(p, '[data-talk-says="who\'s got snacks"]')) && (await p.locator("[data-bubble]").count()) === 0 && (await there(p, '[data-just-said="Nell"]')), "what's said is in the chat's button, and not over anybody's head");
  await tap(p, "[data-talk-open]");
  await wait(400);
  ok((await p.locator("[data-talk-open]").getAttribute("data-unread")) === "0", "opened, it's been read");
  await tap(p, "[data-talk] button");
  ok((await there(p, '[data-person-sheet="Nell"]')) && (await p.locator("[data-their-night]").count()) === 0, "before the game it's who they are, and no points yet");
  await shot(p, "who-lobby");
  // Shut, it's back to the talk they were found in; and that's shut too.
  await p.keyboard.press("Escape");
  await there(p, "[data-talk]");
  await wait(500);
  await p.keyboard.press("Escape");
  sam.send({ k: "start", ...listOf(kept.facts, kept.averages) });
  // Six questions, everybody in on each: the page as often as it's quick enough.
  for (let i = 0; i < 6; i++) {
    if (!(await sam.until((x) => x.calls.length > i && !x.calls[i].shut, 45_000))) break;
    const q = sam.s.calls[i];
    const say = Object.keys(q.body.odds);
    [sam, ...others].forEach((x, k) => x.send({ k: "a", q: q.id, a: say[(i * (k + 1) + k) % say.length], b: [10, 20, 40][(i + k) % 3] }));
    await p.locator("[data-mid-answer]").first().click({ timeout: 3_000 }).catch(() => {});
    await sam.until((x) => x.calls[i].shut, 15_000);
    await there(p, `[data-came-line="${q.id}"]`, 25_000);
    sam.send({ k: "skip" });
  }
  nell.send({ k: "say", x: "I had him all along, thank you very much" });
  ok(await there(p, '[data-line-of="Nell"]:has-text("all along")', 8_000), "Nell says something");
  await p.locator('[data-line-of="Nell"] button').last().click();
  ok(await there(p, '[data-person-sheet="Nell"] [data-their-night]'), "a tap on it is how her night's going");
  const has = await text(p, "[data-person-sheet]");
  ok(/points/i.test(has) && /\d of \d/.test(has) && /all along/.test(has), "points, how many right, and what she's said", has.replace(/\s+/g, " ").slice(0, 200));
  ok(/of 6/.test(await text(p, "dialog[open] h2 + p")), "and where she is", await text(p, "dialog[open] h2 + p"));
  await wait(300);
  await shot(p, "who-card");
  await tap(p, "[data-all-answers]");
  ok((await p.locator("[data-said-by] li").count()) >= 2, "each of her answers, a tap away");
  await wait(300);
  await shot(p, "who-answers");
  await p.keyboard.press("Escape");
  await wait(300);
  ok((await p.locator("dialog[open]").count()) === 0, "closed, it's the game again");
  // From the points, and back to them.
  await tap(p, "[data-you-bar]");
  await tap(p, '[data-row="BigTuna"] button');
  ok(await there(p, '[data-person-sheet="BigTuna"]'), "a tap on somebody's points is the same card");
  ok(/Vote to remove/.test(await text(p, "[data-act=vote]")), "with the vote, among friends");
  await p.locator('dialog[open] [aria-label="Close"]').last().click();
  ok(await there(p, "[data-table]"), "and closed, it's the points again");
  await p.keyboard.press("Escape");
  // Muted, and not: the same button, on the card.
  await p.locator('[data-line-of="Nell"] button').last().click();
  await tap(p, '[data-act="hide"]');
  await wait(300);
  ok(/Unmute/.test(await text(p, "[data-act=hide]")) && (await p.locator('[data-line-of="Nell"]').count()) === 0, "muted: the card says so, and nothing of hers is there");
  await shot(p, "who-muted");
  await tap(p, '[data-act="hide"]');
  ok(await there(p, '[data-line-of="Nell"]'), "Unmute has it all back");
  await p.keyboard.press("Escape");
  await wait(300);
  await p.locator('[data-line-of="Nell"] button').last().dispatchEvent("contextmenu");
  ok(await there(p, '[data-person-sheet="Nell"]'), "held down, it's the same as a tap");
  await tap(p, '[data-act="hide"]');
  await wait(300);
  await p.reload();
  await there(p, "[data-watch-along]", 15_000);
  await wait(1_500);
  ok((await p.locator('[data-line-of="Nell"]').count()) === 0, "a page opened again hasn't forgotten");
  await tap(p, "[data-you-bar]");
  await tap(p, '[data-tab-of="here"]');
  ok(/Muted/.test(await text(p, '[data-person="Nell"]')), "Who's here says so");
  await shot(p, "who-here");
  await tap(p, '[data-person="Nell"]');
  ok(/Unmute/.test(await text(p, "[data-act=hide]")), "and that's where it's undone");
  ok(thrown(s) === "", "nothing thrown", thrown(s));
  await s.close();
  for (const x of [sam, ...others]) x.drop();
};

RUN.taken = async (T) => {
  const sam = guest(T, "Sam", 41);
  const { code } = await (await T.r.ask("/open", { ip: sam.ip, method: "POST", body: JSON.stringify({ game: T.back, key: sam.key }) })).json();
  await sam.join(code);
  const s = await phone(T, { name: "BigTuna", ip: "10.4.0.1" });
  const { p } = s;
  await join(s, code);
  await there(p, "[data-lobby]");
  await sam.until((x) => x.who.length === 2);
  sam.send({ k: "out", who: [sam.who("BigTuna").id] });
  ok(await there(p, '[data-page="out"]'), "out-is-out: the page says so");
  ok(/out of Sam’s watch along/i.test(await text(p, "h1")) && /just for tonight/.test(await text(p, "main")), "whose, who did it, and that it's for tonight");
  await shot(p, "out");
  await p.reload();
  await p.waitForSelector("main");
  ok(await there(p, '[data-page="out"]'), "a reload's no way round it");
  await tap(p, "[data-ask-back]");
  ok(await there(p, '[data-asked="yes"]'), "one way to ask");
  ok(await sam.until((x) => x.asks.length === 1), "and Sam has it");
  sam.send({ k: "let", who: sam.s.asks[0].id, yes: true });
  ok(await there(p, "[data-lobby]"), "a yes opens the room on the same page");
  sam.send({ k: "end" });
  ok(await there(p, '[data-page="Sam closed it"]'), "closed before it's begun, everybody's told, and by whom");
  ok(thrown(s) === "", "nothing thrown", thrown(s));
  await s.close();
};

/** KLIPY as our server would have answered (src/app/api/party/gifs), and its pictures: two of ours. */
const gifsOn = async (p, asked) => {
  const art = ["public/art/generated/league/football-night-v1-wide.webp", "public/art/generated/league/event-night-v1-wide.webp"].map((f) => path.join(ROOT, f)).filter((f) => fs.existsSync(f));
  await p.context().route(/\/api\/party\/gifs/, (r) => {
    asked.push(new URL(r.request().url()).searchParams.get("q"));
    const of = (n) => ({ id: `zt${n}`, url: `https://static.klipy.com/ii/4493325008d34b7bf8cd6813cd5c161${n}/2a/0${n}/rJIGwNoK1RxCPq7X.gif`, w: 498, h: 280, title: `zt ${n}`, preview: `https://static.klipy.com/ii/4493325008d34b7bf8cd6813cd5c161${n}/2a/0${n}/tiny.gif` });
    return r.fulfill({ json: { gifs: [1, 2, 3, 4, 5, 6].map(of) } });
  });
  await p.context().route(/static\.klipy\.com/, (r) => (art.length ? r.fulfill({ path: art[/161[135]/.test(r.request().url()) ? 0 : art.length - 1] }) : r.fulfill({ contentType: "image/gif", body: Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64") })));
};
RUN.gif = async (T) => {
  const s = await phone(T, { name: null, ip: "10.6.0.1", width: 412, height: 760 });
  const { p } = s;
  const asked = [];
  await gifsOn(p, asked);
  await p.evaluate(() => (localStorage.setItem("gys-play:who", JSON.stringify({ id: "zt-sam", name: "Sam", face: "", colour: "#f2804b" })), dispatchEvent(new Event("gys-party"))));
  await p.reload();
  const code = await start(s);
  const mo = await guest(T, "Mo", 61).join(code);
  const t = await phone(T, { name: "Rose", ip: "10.6.0.2", width: 360, height: 640 });
  await gifsOn(t.p, []);
  await join(t, code);
  await there(t.p, "[data-lobby]");
  await tap(p, "[data-emoji-open]");
  await shot(p, "gif-box-lobby");
  await tap(p, "[data-gif-button]");
  ok(await there(p, "[data-gif-grid] [data-gif]"), "signed in, the emoji have a way to a GIF");
  await p.locator("[data-gif-search]").fill("touchdown");
  await p.waitForTimeout(900);
  ok(asked.at(-1) === "touchdown", "it's our server that's asked, by its one folder", JSON.stringify(asked));
  await shot(p, "gif-find");
  await p.locator("[data-gif]").first().click();
  ok(await mo.until((x) => x.lines.some((l) => /^Sent a GIF /.test(l.text))), "it goes to the room as a line, that a page from before this has in words");
  await tap(t.p, "[data-talk-open]");
  const drawn = (q) => q.waitForFunction(() => [...document.querySelectorAll("[data-said-gif]")].some((i) => i.complete && i.naturalWidth > 0), null, { timeout: 8_000 }).then(() => true, () => false);
  ok(await drawn(t.p), "drawn on somebody else's phone, before it starts");
  await shot(t.p, "gif-lobby-talk");
  await t.p.keyboard.press("Escape");
  await tap(t.p, "[data-emoji-open]");
  ok((await t.p.locator("[data-emoji]").count()) > 20 && (await t.p.locator("[data-gif-button]").count()) === 0, "not signed in, the emoji alone");
  await tap(t.p, "[data-emoji-open]");
  await tap(p, '[data-bar="start"]');
  await there(p, "[data-watch-along]", 15_000);
  await there(t.p, "[data-watch-along]", 15_000);
  await wait(5_500);
  await tap(p, "[data-emoji-open]");
  await shot(p, "gif-box-night");
  await tap(p, "[data-gif-button]");
  await there(p, "[data-gif-grid] [data-gif]");
  await p.locator("[data-gif]").nth(1).click();
  ok((await drawn(p)) && (await drawn(t.p)), "and in the night's own talk, on both");
  await wait(900);
  await shot(t.p, "gif-night");
  await tap(t.p, "[data-emoji-open]").catch(() => {});
  await shot(t.p, "gif-box-360");
  ok(thrown(s) === "" && thrown(t) === "", "nothing thrown", thrown(s) + thrown(t));
  await s.close();
  await t.close();
};

RUN.seat = async (T) => {
  const s = await phone(T, { name: "Sam", ip: "10.5.0.1" });
  const { p } = s;
  const code = await start(s);
  const mo = await guest(T, "Mo", 51).join(code);
  const id = mo.s.meta.host;
  await p.reload();
  ok(await there(p, "[data-lobby][data-host]"), "a reload in the lobby is still the host's");
  // Leave, with somebody else in it: what becomes of them, first; and the way to shut it on them asks again, off the thumb.
  await tap(p, "[data-leave]");
  ok(await there(p, "[data-leaving]") && /Mo can start it/.test(await text(p, "[data-leaving]")), "the host leaving is told who has it", await text(p, "[data-leaving]"));
  await shot(p, "leaving");
  // (Once the sheet's stopped coming up: where the row was on its way isn't where it is.)
  await wait(500);
  const at = await p.locator("[data-leave-close]").boundingBox();
  await p.mouse.dblclick(at.x + at.width * 0.7, at.y + at.height / 2);
  await wait(500);
  ok(mo.s.meta.ended == null && (await p.locator("[data-closing]").count()) === 1, "a double tap on Close it closes nothing");
  await shot(p, "closing");
  await tap(p, '[data-btn="close-no"]');
  await tap(p, "[data-leave-room]");
  ok(await mo.until((x) => x.who.find((w) => w.id === id)?.line === "left" && x.meta.keys != null && x.meta.ended == null), "gone from everybody's, and it's still open, with somebody to start it");
  // By mistake: the letters are still in the door.
  ok(await there(p, `[data-found="${code}"]`), "out by mistake, the door has the room's letters in it");
  ok(/Back to your place/.test(await text(p, '[data-bar="join"]')), "and one tap is back in");
  await tap(p, '[data-bar="join"]');
  ok(await there(p, "[data-lobby][data-host]"), "as whoever they were");
  ok(await mo.until((x) => x.meta.keys == null && x.meta.host === id), "and it's theirs again");
  await p.goBack();
  ok(await mo.until((x) => x.who.find((w) => w.id === id)?.line === "left"), "Back is leaving too");
  await p.waitForSelector('[data-door="found"] [data-bar="join"]:not([disabled])');
  await tap(p, '[data-bar="join"]');
  ok(await there(p, "[data-lobby][data-host]"), "and as easily back");
  await tap(p, '[data-bar="start"]');
  await there(p, '[data-play="ask"]', 15_000);
  await tap(p, "[data-mid-answer]");
  await mo.until((x) => x.calls[0]?.in.length === 1);
  await p.reload();
  ok(await there(p, "[data-watch-along]"), "a reload in the middle is the game");
  ok(await there(p, '[data-play="mine"]', 3_000), "with the question still up and your answer on it", await p.locator("[data-watch-along]").getAttribute("data-play"));
  ok(mo.s.meta.host === id && mo.s.who.length === 2, "in the same seat");
  // The phone put down: said, so nobody waits for it; and picked up.
  await p.evaluate(() => {
    let seen = "hidden";
    Object.defineProperty(document, "visibilityState", { get: () => seen, configurable: true });
    window.__up = () => ((seen = "visible"), document.dispatchEvent(new Event("visibilitychange")));
    document.dispatchEvent(new Event("visibilitychange"));
  });
  ok(await mo.until((x) => x.who.find((w) => w.id === id).line === "away"), "a phone put away says so as it goes");
  // (The first is who scores first: its answers are the two sides', and anything else isn't one.)
  mo.send({ k: "a", q: mo.s.calls[0].id, a: Object.keys(mo.s.calls[0].body.odds)[1], b: 10 });
  ok(await mo.until((x) => x.calls[0].shut, 7_000), "and isn't waited for");
  await wait(1_000);
  await p.evaluate(() => window.__up());
  ok(await mo.until((x) => x.who.find((w) => w.id === id).line === "here"), "back, it's here again");
  // No signal, and back.
  await s.context.setOffline(true);
  await p.evaluate(() => dispatchEvent(new Event("offline")));
  await p.context().route(ROOMS, (r) => r.abort());
  ok(await there(p, '[data-signal="signal"]'), "no signal says so");
  await shot(p, "no-signal");
  await wait(1_500);
  await s.context.setOffline(false);
  await p.context().unroute(ROOMS);
  await p.evaluate(() => dispatchEvent(new Event("online")));
  await wait(2_500);
  ok((await p.locator('[data-way="in"]').count()) === 1 && (await p.locator('[data-signal="signal"]').count()) === 0, "and with it back, so are you");
  // A second tab has the seat; the first says where it went.
  const two = await s.context.newPage();
  await two.goto(`${T.site}/${code}`);
  await two.waitForSelector("[data-found]");
  await there(two, '[data-door="found"]');
  ok(/Back to your place/.test(await text(two, '[data-bar="join"]')), "the same letters on the same phone are your place back");
  await tap(two, '[data-bar="join"]');
  ok(await there(two, "[data-watch-along]", 12_000), "a second tab has it");
  ok(await there(p, "[data-page]"), "and the first says so");
  ok(/another tab/i.test(await text(p, "h1")), "in words", await text(p, "h1"));
  ok(mo.s.who.length === 2, "nobody's in it twice");
  await two.close();
  ok(s.errors.filter((e) => !/ERR_|WebSocket|\/api\/party\//.test(e)).length === 0, "nothing thrown", s.errors.filter((e) => !/ERR_|WebSocket|\/api\/party\//.test(e)).join(" / "));
  await s.close();
};

/** ESPN's pages of what the two teams' players have done, made up: only what trivia reads. */
const TEAMS = (u) => {
  const team = /teams\/(\d+)\/athletes\/statistics/.exec(u.pathname)?.[1];
  if (!team) return null;
  const n = team === "7" ? 0 : 1;
  const who = (i, name, stats) => ({ value: 1, athlete: { id: `${team}${i}`, displayName: name }, statistics: [{ name: "all", stats: Object.entries(stats).map(([k, v]) => ({ name: k, value: v })) }] });
  const names = n ? ["Ty Quill", "Ben Marsh", "Cal Reyes", "Dan Oak", "Eli Frost"] : ["Al Stone", "Bo Rivers", "Cy Banks", "Di Woods", "Ed Hill"];
  const x = (v) => Math.round(v * (n ? 1.2 : 1));
  return {
    results: [
      { name: "passing", leaders: [who(1, names[0], { passingYards: x(3000), passingTouchdowns: x(20), completions: x(290) })] },
      { name: "rushing", leaders: [2, 3].map((i) => who(i, names[i - 1], { rushingYards: x(400 + i * 60), rushingAttempts: x(100 + i * 9), rushingTouchdowns: x(4 + i) })) },
      { name: "receiving", leaders: [3, 4, 5].map((i) => who(i, names[i - 1], { receptions: x(40 + i * 3), receivingYards: x(500 + i * 40), receivingTouchdowns: x(3 + i), receivingYardsAfterCatch: x(150 + i * 12) })) },
    ],
  };
};

RUN.trivia = async (T) => {
  const s = await phone(T, { name: "Sam", ip: "10.11.0.1", espn: TEAMS });
  const { p } = s;
  const code = await start(s);
  const [mo, dee] = [await guest(T, "Mo", 111).join(code), await guest(T, "Dee", 112).join(code)];
  ok(await mo.until((x) => x.quiz?.ids.length > 5), "dealt by the host's phone, by what each is about");
  ok(!/Stone|Quill|catches/.test(mo.got.join("")), "and no name or word of it goes through the room");
  for (let k = 0; k < 4; k++) {
    ok(await there(p, '[data-trivia="ask"]', 20_000), `question ${k + 1}`);
    await mo.until((x) => x.quiz.k === k);
    const z = await p.evaluate(() => ({ id: document.querySelector("[data-asked]").dataset.asked, labels: [...document.querySelectorAll("[data-answer] b")].map((b) => b.textContent), grey: document.querySelectorAll("[data-crowd] [data-grey]").length }));
    if (!k) {
      ok(/^Who has more [\w -]+ this season\?$/.test(await text(p, "[data-asked] b")), "in words", await text(p, "[data-asked] b"));
      ok(z.labels.length === 2 && z.grey === 3, "two answers, and everybody grey till they've tapped", JSON.stringify(z));
      await shot(p, "trivia-ask");
    }
    // The other side's always more, in these numbers: Sam's right every time, Mo never, and slow.
    await tap(p, '[data-answer="1"]');
    dee.send({ k: "t", n: k, a: 1 });
    await wait(600);
    if (!k) {
      ok((await p.locator("[data-crowd] [data-grey]").count()) === 1, "whoever's tapped is in colour");
      ok(/Waiting for Mo/.test(await text(p, "[data-waiting-for]")), "it says who it's waiting for");
    }
    await wait(3_300);
    mo.send({ k: "t", n: k, a: 0 });
    ok(await there(p, '[data-trivia="over"]', 26_000), "then it's up");
    if (!k) {
      ok(/Mo$/.test((await p.locator("[data-order]").getAttribute("data-order").catch(() => "")) ?? "") && !/second/.test(await text(p, "[data-lobby]")), "whoever was slow went last, and nobody's told how long they took", await p.locator("[data-order]").getAttribute("data-order").catch(() => ""));
      ok((await p.locator('[data-answer="1"][data-right]').count()) === 1 && /2 of you/.test(await text(p, '[data-answer="1"]')), "which was right, and how many said it");
      const foot = () => p.locator('[data-bar="start"]').boundingBox().then((b) => Math.round(b.y));
      const was = await foot();
      ok((await p.locator(".gl-fall").count()) === 1, "and whoever was wrong goes through the floor");
      ok(await there(p, "[data-compare]"), "and the two of them open");
      await wait(900);
      const rows = await p.evaluate(() => [...document.querySelectorAll("[data-stat]")].map((e) => [e.dataset.stat, ...[...e.querySelectorAll("dd")].map((x) => x.textContent)]));
      ok(rows.length >= 3 && (await text(p, "[data-asked] [data-ask] b")).includes(rows[0][0]) && rows.every((x) => x.length === 3 && x.slice(1).every((n) => /\d/.test(n))), "what was asked first, then what goes with it", JSON.stringify(rows));
      ok((await foot()) === was, "and nothing under it has moved", `${was}, then ${await foot()}`);
      await shot(p, "trivia-over");
      for (const [width, height] of [[412, 760], [360, 670]]) {
        await p.setViewportSize({ width, height });
        await wait(700);
        ok((await p.locator("[data-stat]").count()) >= 2 && (await sideways(p)) <= 0, `it fits at ${width} x ${height}`, String(await p.locator("[data-stat]").count()));
        await shot(p, `trivia-over-${width}`);
      }
      await p.setViewportSize({ width: 390, height: 844 });
    }
    ok(await there(p, "[data-next]:not([disabled])"), "with a Next by it");
    await tap(p, "[data-next]");
    if (!k) ok(/1 of 3 ready/.test((await wait(400), await text(p, "[data-next]"))), "which says who's ready", await text(p, "[data-next]"));
    for (const x of [mo, dee]) x.send({ k: "next", n: k });
  }
  ok(await there(p, "[data-front]"), "whoever's in front is named");
  ok((await p.locator("[data-crowd] [data-crown]").count()) === 1, "with one crown on", String(await p.locator("[data-crowd] [data-crown]").count()));
  await shot(p, "trivia-crown");
  ok((await p.locator("[data-letters]").count()) === 1, "on a tall phone the letters stay large over it");
  await p.setViewportSize({ width: 360, height: 670 });
  ok(await there(p, "[data-letters-small]"), "on a short one they're small");
  await tap(p, "[data-letters-small]");
  ok(await there(p, "[data-letters]"), "and large again at a tap");
  await p.setViewportSize({ width: 390, height: 844 });
  await tap(p, '[data-bar="start"]');
  ok(await there(p, "[data-watch-along]", 12_000), "it's gone as it starts");
  await tap(p, "[data-you-bar]");
  await wait(500);
  ok((await p.locator("[data-table] [data-crown]").count()) === 1, "and the crown stays on for the night");
  await shot(p, "trivia-table");
  ok(thrown(s) === "", "nothing thrown", thrown(s));
  await s.close();
  // A phone that can't have the numbers has a lobby without it, and nothing broken.
  const t = await phone(T, { name: "Kit", ip: "10.11.0.2" });
  const code2 = await start(t);
  await guest(T, "Mo", 113).join(code2);
  await wait(5_000);
  ok((await t.p.locator("[data-trivia]").count()) === 0 && (await t.p.locator("[data-letters]").count()) === 1, "with ESPN away there's none, and the lobby's as it was");
  await t.close();
};

RUN.tunnel = async (T) => {
  const s = await phone(T, { name: "Sam", ip: "10.12.0.1" });
  const { p } = s;
  const code = await start(s);
  const mo = await guest(T, "Mo", 121).join(code);
  await tap(p, '[data-bar="start"]');
  await there(p, '[data-play="ask"]', 15_000);
  await p.evaluate(() => window.__tunnel(true));
  await tap(p, "[data-mid-answer]");
  await wait(700);
  ok(await there(p, '[data-play="mine"]'), "dead-zone: the tap lands as it always does");
  for (let i = 0; i < 24 && !/No signal/.test(await text(p, "[data-ask]")); i++) await wait(500);
  ok(/No signal. It’ll count/.test(await text(p, "[data-ask]")), "and says so, small", await text(p, "[data-ask]"));
  await shot(p, "tunnel-tap");
  await p.locator("[data-say]").fill("In a tunnel");
  await tap(p, "[data-send]");
  ok(await there(p, "[data-unsaid]"), "what's typed waits its turn");
  mo.send({ k: "a", q: mo.s.calls[0].id, a: Object.keys(mo.s.calls[0].body.odds)[1], b: 10 });
  ok(await mo.until((x) => x.calls[0].shut, 6_000), "nobody waits for it");
  ok(await there(p, '[data-play="closed"]', 32_000), "it shuts by this phone's own countdown");
  await wait(4_500);
  ok((await p.locator("[data-riding]").count()) === 1, "with the answer still riding");
  await p.evaluate(() => window.__tunnel(false));
  ok(await mo.until((x) => x.calls[0].said.some((w) => w.late), 30_000), "back, it's in, whenever it was tapped");
  ok(await there(p, '[data-note="back"]', 8_000), "and it says so");
  ok(/your answer’s in/.test(await text(p, "[data-note]")), "in words", await text(p, "[data-note]"));
  await shot(p, "tunnel-back");
  ok(await mo.until((x) => x.lines.some((l) => l.text === "In a tunnel"), 12_000), "what was typed went too");
  ok((await p.locator("[data-unsaid]").count()) === 0, "once");
  // Mo's own, as Sam sees it.
  await tap(p, "[data-hurry]").catch(() => {});
  await there(p, '[data-play="ask"]', 90_000);
  const c = mo.s.calls.at(-1);
  const at = Date.now();
  mo.drop();
  await tap(p, "[data-mid-answer]");
  await wait(33_000);
  await mo.join(code);
  mo.send({ k: "a", q: c.id, a: Object.keys(c.body.odds)[1], b: 20, at: at + 2_000 });
  ok(await there(p, '[data-late-line="Mo"]', 40_000), "somebody else's comes in as a line of its own");
  ok(/Mo’s answer came in/.test(await text(p, '[data-late-line="Mo"]')), "in words", await text(p, '[data-late-line="Mo"]'));
  await shot(p, "tunnel-late");
  ok(thrown(s) === "", "nothing thrown", thrown(s));
  await s.close();
};

RUN.behind = async (T) => {
  // A quarter of an hour in, for three minutes: a few plays, a break or two.
  const live = liveGame(Number(arg("into", "16")) * 60_000);
  const sam = guest(T, "Sam", 61);
  const { code } = await (await T.r.ask("/open", { ip: sam.ip, method: "POST", body: JSON.stringify({ game: { event: live.event, league: "football/nfl", mode: "live", starts: Date.now() - 3_600_000, teams: [["Broncos", "0a2343"], ["Raiders", "3c4043"]] }, key: sam.key }) })).json();
  await sam.join(code);
  const s = await phone(T, { name: "Bea", ip: "10.6.0.1", espn: live.answer });
  const { p } = s;
  await join(s, code);
  await there(p, "[data-lobby]");
  sam.send({ k: "start" });
  ok(await there(p, "[data-watch-along]", 20_000), "a live game, on");
  ok(await there(p, '[data-card="tv"]', 15_000), "it asks once whether you're on a stream");
  await shot(p, "tv-card");
  await tap(p, '[data-btn="tv-behind"]');
  ok(await there(p, '[data-behind-sheet="40"]'), "yes, and it's forty seconds, to put right");
  await shot(p, "behind-sheet");
  await p.keyboard.press("Escape");
  ok(/40 s behind/.test(await text(p, "[data-tv]")), "said where Live was");
  const BEHIND = 40_000;
  const t0 = Date.now();
  let [reads, early] = [0, []];
  let next = 0;
  const words = [];
  const secs = Number(arg("watch", "150"));
  while (Date.now() - t0 < secs * 1000) {
    if (Date.now() > next) {
      const w = `Zqx${"abcdefghjk"[words.length % 10]}${words.length} happened`;
      sam.send({ k: "say", x: w });
      words.push({ w: w.split(" ")[0], t: Date.now() });
      next = Date.now() + 9_000;
    }
    const x = await p.evaluate(() => ({ now: Date.now(), text: document.body.innerText, rows: [...document.querySelectorAll("[data-play-line]")].map((e) => e.dataset.playLine), score: document.querySelector("[data-score]")?.dataset.score }));
    reads++;
    for (const { w, t } of words) if (x.text.includes(w) && x.now - t < BEHIND - 1_500) early.push(`"${w}" after ${Math.round((x.now - t) / 1000)} s`);
    const may = live.plays.filter((q) => Date.parse(q.at) <= x.now - BEHIND);
    const have = new Set(may.map((q) => q.id));
    for (const id of x.rows) if (!have.has(id)) early.push(`play ${id}`);
    const scores = new Set(may.slice(-3).map((q) => [live.sides.find((z) => !z.home).id, live.sides.find((z) => z.home).id].map((z) => q.score[z] ?? 0).join("-")));
    if (x.score && may.length && !scores.has(x.score)) early.push(`score ${x.score}, not ${[...scores]}`);
    await wait(500);
  }
  ok(early.length === 0, `held: ${reads} looks at a screen forty seconds behind, and nothing on it from its own future`, [...new Set(early)].slice(0, 5).join(" / "));
  const seen = await text(p, "[data-column]");
  ok(words.filter(({ t }) => Date.now() - t > BEHIND + 3_000).every(({ w }) => seen.includes(w)), "and what was held came, in its time");
  await shot(p, "behind");
  ok(s.errors.filter((e) => !/ERR_|\/api\/party\//.test(e)).length === 0, "nothing thrown", s.errors.join(" / "));
  await s.close();
};

RUN.clock = async (T) => {
  const [GONE, DARK] = [Number(arg("gone", "120")) * 1000, Number(arg("dark", "3")) * 1000];
  // A play's on the day's scores 8 seconds after it happens, and on the game's own page 10 after that.
  const [SCORES, LAG] = [8_000, 10_000];
  await Promise.all([0, 30].map(async (behind) => {
    const live = liveGame(Number(arg("into", "34.5")) * 60_000, { lag: LAG });
    const sam = guest(T, "Sam", 63 + behind);
    const { code } = await (await T.r.ask("/open", { ip: sam.ip, method: "POST", body: JSON.stringify({ game: { event: live.event, league: "football/nfl", mode: "live", starts: Date.now() - 3_600_000, teams: [["Broncos", "0a2343"], ["Raiders", "3c4043"]] }, key: sam.key }) })).json();
    await sam.join(code);
    const s = await phone(T, { width: 412, height: 760, name: "Kim", ip: `10.8.0.${1 + behind}`, espn: live.answer });
    const { p } = s;
    await p.evaluate(() => {
      let seen = "visible";
      Object.defineProperty(document, "visibilityState", { get: () => seen, configurable: true });
      window.__see = (on) => ((seen = on ? "visible" : "hidden"), document.dispatchEvent(new Event("visibilitychange")));
    });
    await join(s, code);
    await there(p, "[data-lobby]");
    sam.send({ k: "start" });
    ok(await there(p, "[data-watch-along]", 20_000), "a live game, on");
    if (behind) {
      // It asks once, itself; its own way in otherwise.
      const asks = await there(p, '[data-btn="tv-behind"]', 20_000);
      await tap(p, asks ? '[data-btn="tv-behind"]' : "[data-tv]");
      // Forty, then ten less.
      await there(p, '[data-far="40"]');
      await tap(p, '[data-far="40"]');
      await tap(p, '[data-btn="sooner"]');
      ok(await there(p, `[data-behind-sheet="${behind}"]`), `${behind} seconds behind, it says`);
      await tap(p, '[data-btn="matched"]');
    }
    /** How far into the game a clock is (seconds of its quarters), or null for one that isn't a clock. */
    const into = (q, c) => q * 900 - ((m) => (m ? m[1] * 60 + Number(m[2]) : 0))(/^(\d+):(\d\d)/.exec(c ?? ""));
    const said = (w) => ((m) => (m ? into(Number(m[1]), m[2]) : /half/i.test(w) ? 1800 : ((e) => (e ? e[1] * 900 : null))(/end of q(\d)/i.exec(w))))(/^q(\d) (\d+:\d\d)/i.exec(w));
    const newest = (till) => ((q) => (q ? into(q.period, q.clock) : 0))(live.plays.filter((q) => Date.parse(q.at) <= till).at(-1));
    const top = () => p.evaluate(() => ({ t: Date.now(), clock: document.querySelector("[data-sport-where]").textContent.trim(), old: !!document.querySelector("[data-old]"), high: document.querySelector("header").offsetHeight, ask: document.querySelector("[data-play]").dataset.play }));
    const [early, back, idle] = [[], [], []];
    let most = 0;
    const see = async () => {
      const x = await top();
      const at = said(x.clock);
      if (at != null) {
        // The game's page is what a late television's seconds were set by; with none, the scores are as good.
        const may = newest(x.t - SCORES - (behind ? LAG + behind * 1000 : 0) + 500);
        if (at > may) early.push(`${x.clock} (${at - may} s of the game early)`);
        if (at < most) back.push(`${x.clock}, ${most - at} s back`);
        most = Math.max(most, at);
      }
      return { ...x, at };
    };
    const watch = async (ms) => {
      for (const t = Date.now(); Date.now() - t < ms; await wait(150)) if (/catching|signal/i.test((await see()).clock)) idle.push(1);
    };
    // (Just told how late the television is, the screen goes back to that moment: it's from there that it's watched.)
    await wait(1_500);
    await watch(Number(arg("before", "60")) * 1000);
    ok(!idle.length, `${behind} behind: in ordinary play it never says it's catching up`, String(idle.length));
    const was = await see();
    s.espn.line = "hang";
    await wait(11_000);
    await p.evaluate(() => window.__see(false));
    await wait(GONE);
    s.espn.line = "dead";
    const t0 = Date.now();
    await p.evaluate(() => window.__see(true));
    await wait(120);
    const at = await see();
    ok(/Catching up/i.test(at.clock) && at.old, `${behind} behind: back, the old clock isn't there`, `${was.clock}, then ${at.clock}`);
    ok(at.high === was.high, "and nothing's moved", `${was.high} ${at.high}`);
    await wait(400);
    await shot(p, `clock-between-${behind}`);
    let [lit, asked, right, first] = [false, false, null, null];
    while (Date.now() - t0 < 75_000 && right == null) {
      if (!lit && Date.now() - t0 >= DARK) (lit = true), (s.espn.line = null);
      const x = await see();
      if (!lit && x.ask === "ask") asked = true;
      if (first == null && x.at != null) first = `${x.clock} after ${((x.t - t0) / 1000).toFixed(1)} s`;
      // Right: what the game's page had for this television, give or take the turn a play waits to be asked for.
      if (x.at != null && x.at >= newest(x.t - SCORES - LAG - behind * 1000 - 14_000)) right = x.t - t0;
      await wait(40);
    }
    console.log(`  ${behind} s behind: ${was.clock} as it was put away; back, "${at.clock}"; first a number: ${first}; right after ${right == null ? "more than 75" : (right / 1000).toFixed(1)} s (the line was up at ${DARK / 1000})`);
    // (Where the recording's plays keep coming: with the clock stopped all the while, the old one would have been right.)
    ok(most > (was.at ?? 0), `${behind} behind: the game had gone on`, was.clock);
    ok(!asked, "nothing's asked till the game's here");
    ok(right != null && right < DARK + 6_000, `${behind} behind: right within six seconds of the line's being up`, String(right));
    await shot(p, `clock-after-${behind}`);
    idle.length = 0;
    await watch(40_000);
    ok(!idle.length, `${behind} behind: and it doesn't say so again`, String(idle.length));
    ok(!early.length, `${behind} behind: no clock before its time`, [...new Set(early)].slice(0, 6).join(" / "));
    ok(!back.length, `${behind} behind: and never one that goes back`, [...new Set(back)].slice(0, 6).join(" / "));
    ok(thrown(s) === "", "nothing thrown", thrown(s));
    await s.close();
    sam.drop();
  }));
};

RUN.minute = async (T) => {
  const { bodyOf, firstOf } = jiti("../../src/play/room/questions.ts");
  const { factsOf } = jiti("../../src/play/facts.ts");
  const { averagesOf } = jiti("../../src/play/espn.ts");
  const top = (p) => p.evaluate(() => ({ clock: document.querySelector("[data-clock]")?.innerText.replace(/\s+/g, " ").trim() ?? "", at: ((b) => b && [Math.round(b.x), Math.round(b.y), Math.round(b.width)].join())(document.querySelector("[data-clock]")?.getBoundingClientRect()), high: document.querySelector("[data-you-bar]").offsetHeight }));
  /** What each of a team's players made in the game, as ESPN's page of its season would have it. */
  const season = (live) => (u) => {
    const side = /teams\/(\d+)\//.exec(u.pathname)?.[1];
    const { people } = football.readBox(live.moved);
    const made = (id, k) => live.plays.reduce((n, x) => n + (x.deltas?.[id]?.[k] ?? 0), 0);
    const table = (name, k) => ({ name, leaders: Object.values(people).filter((x) => x.team === side && made(x.id, k) > 0).map((x) => ({ value: made(x.id, k) * 12, athlete: { id: x.id, displayName: x.name, position: { abbreviation: k === "PYDS" ? "QB" : k === "RYDS" ? "RB" : "WR" } }, statistics: [{ name: "general", stats: [{ name: "gamesPlayed", value: 12 }] }] })) });
    return side ? { results: [table("passing", "PYDS"), table("rushing", "RYDS"), table("receiving", "RECYDS")] } : { results: [] };
  };
  // Somebody who isn't in the game: there's nobody to ask about, so it's the two teams' points.
  const nobody = { results: [{ name: "rushing", leaders: [{ value: 900, athlete: { id: "999999", displayName: "Not Here", position: { abbreviation: "RB" } }, statistics: [{ name: "general", stats: [{ name: "gamesPlayed", value: 12 }] }] }] }] };
  for (const scene of ["points", "hurt"]) {
    let live;
    live = liveGame(Number(arg("into", "16")) * 60_000, { teams: (u) => (scene === "hurt" ? season(live)(u) : nobody) });
    let said = null;
    const espn = (u) => {
      const a = live.answer(u);
      if (!said || !/\/summary$/.test(u.pathname)) return a;
      const x = structuredClone(a);
      const plays = [...(x.drives.previous ?? []), ...(x.drives.current ? [x.drives.current] : [])].flatMap((d) => d.plays ?? []);
      said([...new Map(plays.map((y) => [String(y.id), y])).values()], plays);
      return x;
    };
    const guests = ["Sam", "Mo", "Bea", "Jo"].map((n, i) => guest(T, n, 63 + i + (scene === "hurt" ? 10 : 0)));
    const { code } = await (await T.r.ask("/open", { ip: guests[0].ip, method: "POST", body: JSON.stringify({ game: { event: live.event, league: "football/nfl", mode: "live", starts: Date.now() - 3_600_000, teams: [["Broncos", "0a2343"], ["Raiders", "3c4043"]] }, key: guests[0].key }) })).json();
    for (const g of guests) await g.join(code);
    const s = await phone(T, { width: 412, height: 760, name: "Kim", ip: `10.8.1.${scene.length}`, espn });
    const { p } = s;
    await join(s, code);
    await there(p, "[data-lobby]");
    guests[0].send({ k: "start" });
    await there(p, "[data-watch-along]", 20_000);
    if (await there(p, '[data-btn="tv-level"]', 15_000)) await tap(p, '[data-btn="tv-level"]');
    // The night's first is the host's phone's to ask, and there's no page on Sam's: worked out here as it would be there, and named by two.
    const facts = factsOf(live.event, live.answer(new URL("https://site.api.espn.com/x/summary")));
    const averages = live.sides.flatMap((x) => averagesOf(scene === "hurt" ? season(live)(new URL(`https://x/teams/${x.id}/s`)) : nobody, x.id, null));
    const body = bodyOf(firstOf(facts, averages, facts.plays, Date.now()));
    for (const g of guests.slice(0, 2)) g.send({ k: "q", body, first: true });
    ok(await there(p, '[data-play="ask"]', 15_000), `${scene}: one's asked`, body.text);
    await wait(1_200);
    const open = await top(p);
    ok(/^To answer (1:00|0:5\d)$/.test(open.clock), "a minute to answer, counted", open.clock);
    await shot(p, `minute-${scene}-open`);
    const c = guests[0].s.calls[0];
    const [yes, no] = Object.keys(c.body.odds);
    await p.locator("[data-mid-answer]").first().click();
    guests.forEach((g, i) => g.send({ k: "a", q: c.id, a: i % 2 ? yes : no, b: [40, 10, 20, 10][i], at: Date.now() }));
    await wait(4_000);
    ok((await p.locator('[data-play="mine"]').count()) === 1 && /^To answer 0:\d\d$/.test((await top(p)).clock), "everybody in, and it's yours to change till its minute's up");
    const on = () => p.locator("[data-chip-you]").first().getAttribute("data-bet");
    await p.locator("[data-pile-back]").first().click();
    for (const n of [20, 20]) (await wait(350), await p.locator(`[data-mid-size="${n}"]`).click());
    await wait(350);
    ok((await on()) === "40", "two 20s are 40", await on());
    await shot(p, `minute-${scene}-forty`);
    await p.locator("[data-pile-back]").first().click();
    await wait(1_500);
    ok((await on()) === "20", "a tap on them takes one back", await on());
    ok(await there(p, '[data-play="closed"]', 62_000), "and then it shuts");
    await p.waitForSelector('[data-play="watch"]', { timeout: 15_000 });
    const next = await top(p);
    ok(/^Next question \d+:\d\d$/.test(next.clock), "then the count to the next", next.clock);
    ok(next.at === open.at && next.high === open.high, "in the same place, and nothing's moved", `${open.at} ${next.at}`);
    await shot(p, `minute-${scene}-count`);
    if (scene === "points") {
      // Thirty more on the next play there is.
      said = (_, all) => {
        const i = all.findIndex((y) => String(y.id) === c.id);
        for (const y of all.slice(i + 1)) y.homeScore += 30;
      };
      // (The night's first is about what comes two minutes after it was asked, and then it's the first play.)
      ok(await there(p, "[data-came]", 270_000), "settled");
      await p.waitForSelector('[data-play="watch"]', { timeout: 15_000 });
      await wait(1_500);
      for (const [w, h] of [[412, 760], [390, 760], [360, 740], [320, 640]]) {
        await p.setViewportSize({ width: w, height: h });
        await p.reload();
        await there(p, "[data-clock]", 25_000);
        await wait(1_500);
        ok((await sideways(p)) <= 0 && (await p.evaluate(() => ((b) => b.scrollWidth <= b.clientWidth)(document.querySelector("[data-you-bar]")))), `${w}: it fits, places and all`);
        await shot(p, `minute-places-${w}`);
      }
    } else {
      const who = football.readBox(live.moved).people[c.body.people[0]];
      const [first, ...rest] = who.name.split(" ");
      const abbr = live.sides.find((x) => x.id === who.team).abbr;
      said = (all) => (all.find((y) => String(y.id) === c.id).text += ` ${abbr}-${first[0]}.${rest.join(" ")} was injured during the play.`);
      // (With no new play, the page asks for the game's words again once a minute.)
      ok(await there(p, '[data-came="off"]', 80_000), "he's hurt: it's called off");
      await wait(1_200);
      const words = await text(p, "[data-table]");
      ok(/called off/i.test(words) && /hurt\. Everybody’s chips go back, your 20 too/i.test(words), "and says why, and whose chips came back", words.replace(/\s+/g, " "));
      await shot(p, "minute-off");
      // The room's to say too, as a second phone says so: only then would it open another.
      guests[0].send({ k: "off", q: c.id, why: "hurt" });
      await p.waitForSelector('[data-play="watch"]', { timeout: 15_000 });
      await wait(1_200);
      const after = await top(p);
      ok(/^Next question At a break$/.test(after.clock), "the next one's at the next break, with nothing to wait out", after.clock);
      ok(/200/.test(await p.getAttribute("[data-you-bar]", "aria-label")), "and everybody has what they had");
      await shot(p, "minute-break");
    }
    ok(thrown(s) === "", "nothing thrown", thrown(s));
    await s.close();
    for (const g of guests) g.drop();
  }
};

RUN.away = async (T) => {
  const live = liveGame(20 * 60_000);
  const sam = guest(T, "Sam", 71);
  const { code } = await (await T.r.ask("/open", { ip: sam.ip, method: "POST", body: JSON.stringify({ game: { event: live.event, league: "football/nfl", mode: "live", starts: Date.now() - 3_600_000, teams: [["Broncos", "0a2343"], ["Raiders", "3c4043"]] }, key: sam.key }) })).json();
  await sam.join(code);
  const s = await phone(T, { name: "Kit", ip: "10.7.0.1" });
  const { p } = s;
  await join(s, code);
  ok(await there(p, "[data-lobby]"), "ESPN away: the lobby's as it is");
  sam.send({ k: "start" });
  ok(await there(p, '[data-page="game-away"]', 15_000), "started, it says the game isn't here yet");
  for (let i = 0; i < 90 && !/isn’t coming through/i.test(await text(p, "h1")); i++) await wait(1_000);
  ok(/isn’t coming through/i.test(await text(p, "h1")), "then that ESPN isn't answering", await text(p, "h1"));
  await shot(p, "espn-away");
  s.espn.answer = live.answer;
  ok(await there(p, "[data-watch-along]", 100_000), "and the moment it does, the game");
  await s.close();
};

RUN.sizes = async (T) => {
  const { listOf } = jiti("../../src/play/room/questions.ts");
  const kept = JSON.parse(fs.readFileSync(path.join(ROOT, "src/play/kept-game.json"), "utf8"));
  for (const [width, height] of [[390, 667], [320, 667], [412, 915]]) {
    const at = `${width}x${height}`;
    const sam = guest(T, "Bartholomew-Ann", 81 + (width % 7));
    const { code } = await (await T.r.ask("/open", { ip: sam.ip, method: "POST", body: JSON.stringify({ game: T.back, key: sam.key }) })).json();
    await sam.join(code);
    const more = [];
    for (const [i, n] of ["Mo", "Dee", "Kit", "Jo", "Alexandria", "Bea", "Al", "Noor", "Lena"].entries()) more.push(await guest(T, n, 90 + i, { animal: ["bear", "cat", "penguin", "koala", "fox", "owl", "tiger", "panda", "frog"][i] }).join(code));
    const s = await phone(T, { name: "Theo", width, height, ip: `10.8.${width % 100}.1` });
    const { p } = s;
    ok((await sideways(p)) <= 0, `${at}: the door fits`);
    await shot(p, `door-${at}`);
    await join(s, code);
    await there(p, '[data-lobby="11"]');
    more[1].send({ k: "say", x: "Is anyone getting food or is it only me" });
    await there(p, "[data-talk-says]");
    ok((await sideways(p)) <= 0, `${at}: the lobby fits`);
    const box = await p.locator("[data-crowd]").boundingBox();
    ok(box.height > 90, `${at}: there's ground to stand on`, String(box.height));
    await shot(p, `lobby-${at}`);
    sam.send({ k: "start", ...listOf(kept.facts, kept.averages) });
    ok(await there(p, '[data-play="ask"]', 15_000), `${at}: a question`);
    const b = await p.locator("[data-mid-answer]").first().boundingBox();
    ok(b.y + b.height < height - 60, `${at}: its answers are clear of the box you type in`, `${Math.round(b.y + b.height)} of ${height}`);
    ok((await sideways(p)) <= 0, `${at}: it fits`);
    await shot(p, `ask-${at}`);
    await tap(p, "[data-you-bar]");
    await wait(500);
    await shot(p, `table-${at}`);
    await s.close();
    for (const x of [sam, ...more]) x.drop();
  }
};

/** The built page and this PC's rooms, for the checks here and for rooms-shots.js. `more`: other pages that may use the rooms. */
async function stage(more = [], vars = {}) {
  const dir = path.resolve(arg("dir", path.join(ROOT, ".play")));
  if (!/data-rooms="http:\/\/localhost/.test(fs.readFileSync(path.join(dir, "rooms.html"), "utf8").slice(0, 300))) throw new Error("build it for this PC first: node scripts/play/build.js --rooms=http://localhost:8787");
  const page = await serve({ port: Number(arg("page", "0")), dir, rooms: true });
  const site = new URL(page.url).origin;
  const r = await rooms({ port: PORT, sites: [site, ...more], vars: { ...vars, ...(arg("holds", "") && { HOLDS: arg("holds", "") }) } });
  const T = { r, dir, site, back: { event: "401873137", league: "football/nfl", mode: "back", starts: Date.parse("2026-12-20T21:05Z"), teams: [["Broncos", "fb4f14"], ["Raiders", "101010"]] } };
  T.back.event = JSON.parse(fs.readFileSync(path.join(ROOT, "src/play/kept-card.json"), "utf8")).event;
  return { T, r, page };
}
module.exports = { stage, phone, join, start, guest, liveGame, recorded, tap, there, text, wait, jiti };

if (require.main === module) (async () => {
  const { T, r, page } = await stage();
  try {
    for (const part of PARTS) {
      console.log(part);
      try {
        await RUN[part](T);
      } catch (e) {
        ok(false, `${part} ran to its end`, String(e.stack ?? e).split("\n").slice(0, 4).join(" ") + (T.last ? ` ${T.last.errors.slice(-4).join(" / ")} at ${T.last.p.url()}` : ""));
      }
    }
    ok(!/Uncaught|TypeError|ReferenceError/.test(r.said()), "the rooms threw nothing", /.*(Uncaught|TypeError|ReferenceError).*/.exec(r.said())?.[0]);
  } finally {
    await page.close();
    await r.close();
  }
  console.log(`${passed} right, ${failed} wrong`);
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
