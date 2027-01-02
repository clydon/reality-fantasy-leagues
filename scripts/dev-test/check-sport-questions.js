// Dev-only: a couch's watch along of a sport that's asked about at its breaks (src/lib/sports/ask-breaks.ts: basketball), walked as people: one kept game replayed on sport-live-fixture's stand-in league, with
// nothing about the sport in here but its name. (Football's own walks: check-call-prompts.js, check-midgame-people.js.)
//
//   whole   every question of the game with three phones on it: alex live, answering each; riley live, never touching one; sam 20 minutes behind on a clock of his own, answering his. Each is asked
//           when the game gets there for them and not before, in the words this file works out from the plays so far; gone when it can't be answered; told how it came out at the play that said so. At every
//           step, sam's screen has the score of his moment and no question from later; our server never sends him how one came out, or what anybody said to it, before he's there (the words of the later
//           ones it does send, as it always has: the page keeps them back). riley's sent everybody's answers without a tap, and alex's page, opened again mid-game, still has alex's points
//   pick    a game that's over, watched from a quarter and a clock picked on the screen: its next question answered the second it's up, and taken
//   sizes   2, 6 and 12 of them with answers (--people), at 412, 390 and 360 wide (--width): a question, yours in, how it came out, the end and everybody's points, with nothing cut off or past an edge. On the
//           longest one of the second half, or one of a kind (--kind=race; football's own is --kind=pair)
//   look    only pictures, live, at moments of the game (--at=01:18:46,02:10:11, the recording's own clock in UTC): a page from before there were questions, or a league that has none (--none: and that
//           nothing asks, nothing's read for it and there's no switch)
//   tape    a game recorded while it was on (--tape=<record-espn-live.js's folder>), every answer of ESPN's at the moment it was really given, a minute or three after each play: alex live, answering each as it
//           comes up; riley, who opens the game just before the play that shuts one's really run, waits to see it and answers then, before ESPN's said so. His comes back to him and says so, nothing of his is
//           ever won or lost, and how one came out never lands on top of the next one, however late it's heard, and is always told
//   again   the page opened again with a question up: back with what's left of its time, and yours on it if you'd answered; one that was put away isn't (src/new/sports/midgame/still-up.ts)
//   top     the two sides, their scores and the clock over the game, live and this far behind (--late=12,101, minutes), early on and at the end of it: nothing cut off, nothing touching
//
//   BASE=http://localhost:3086 node scripts/dev-test/check-sport-questions.js --game=<a kept summary, .json or .json.gz> --averages=<{ athlete: { GP, PTS, ... } }, the season's totals>
//        [--sport=nba] [--only=whole,pick,sizes,again,tape] [--out=<dir>] [--width=412,390,360] [--people=2,6,12] [--height=844] [--behind=20] [--calls=1,2: whole, only these] [--at=] [--none] [--late=12,101] [--bare: no player has a picture]
// Without --game: the fixture's own recording of the sport. Needs the dev server (BASE) running this checkout and the local database. Rows are the fixture's own, and zt-nd-many- people; removed after.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const { Pool } = require("pg");
const { open, api: signIn } = require("./browser");
const fixture = require("./new-fixture");
const live = require("./sport-live-fixture");
const tv = require("./sport-where");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
const { questionsOf } = jiti("../../src/lib/sports/ask-pace.ts");
const { standingOf, viewOf } = jiti("../../src/lib/sports/call-view.ts");
const { chipsOf } = jiti("../../src/lib/sports/call-points.ts");
const { shutsAt, offIn } = jiti("../../src/lib/sports/mid-judge.ts");
const { edgeOf, readOdds } = jiti("../../src/lib/sports/matchup.ts");
const { sportOf } = jiti("../../src/lib/sports/index.ts");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const nums = (k, d) => arg(k, d).split(",").filter(Boolean).map(Number);
const SPORT = arg("sport", "nba");
const OUT = arg("out", ".ui-atlas/sport-questions");
const ONLY = arg("only", "whole,pick,sizes").split(",");
const BEHIND = Number(arg("behind", "20")) * 60_000;
const HEIGHT = Number(arg("height", "844"));
const CALLS = nums("calls", "");
const NONE = args.includes("--none");
/** Nobody has a picture: every player's his number, on his team's color. */
const BARE = args.includes("--bare");
/** sizes: looked at on one of this kind ("race"), not on the longest. */
const KIND = arg("kind", "");
const BASE = process.env.BASE || "http://localhost:3000";
const readJson = (f) => JSON.parse(/\.gz$/.test(f) ? zlib.gunzipSync(fs.readFileSync(f)) : fs.readFileSync(f, "utf8"));
const TAPE = arg("tape", "") ? require("./espn-tape").tapeOf(arg("tape", "")) : null;
const GAME = arg("game", "") ? readJson(arg("game", "")) : TAPE ? structuredClone(TAPE.last()) : null;
const AVERAGES = arg("averages", "") ? readJson(arg("averages", "")) : null;
if (GAME) {
  GAME._recorded ??= { event: String(GAME.header.id) };
  // (A summary says who's hurt on the day it's fetched, weeks after the game: nothing of that night's.)
  delete GAME.injuries;
}
// The faces are the real league's, where the stand-in's own has none (browser.js).
process.env.ZT_SPORT ??= SPORT;
fs.mkdirSync(OUT, { recursive: true });

let failed = 0;
const ok = (cond, what, more = "") => {
  console.log(`${cond ? "  ok  " : "  FAIL"} ${what}${more ? `  (${more})` : ""}`);
  if (!cond) failed++;
};
const db = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });

const ASK = "[data-mid-ask]";
const UP = `${ASK}[data-mid-phase="ask"]`;
const text = (p, sel) => p.locator(sel).first().textContent({ timeout: 2500 }).then((x) => x.replace(/\s+/g, " ").trim(), () => "");
const there = (p, sel, timeout) => p.locator(sel).first().waitFor({ timeout }).then(() => true, () => false);
const goes = (p, sel, timeout) => p.locator(sel).first().waitFor({ state: "detached", timeout }).then(() => true, () => false);
const shot = (p, name) => p.screenshot({ path: path.join(OUT, `${name}.png`) });
const t2 = (ms) => new Date(ms).toISOString().slice(11, 19);

let appPool = null;
const browsers = [];
async function phone(who, w, o = {}) {
  const b = await open({ user: fixture.username(who), pass: fixture.PASSWORD, width: 390, height: HEIGHT, headers: w.headers, ...o });
  // The game jumps on by minutes here, which the page takes for having been away: carry on, as somebody watching would be.
  const on = b.page.getByRole("button", { name: /^carry on/i });
  await b.page.addLocatorHandler(on, () => on.click());
  if (BARE) await b.page.context().route(/\/headshots\//, (r) => r.abort());
  // The phone's own clock is the recording's (`w.skew`), moved on with it.
  await b.page.context().addInitScript((k) => {
    let kept = null;
    try {
      kept = localStorage.getItem("zt-skew");
    } catch {}
    window.__skew = kept == null ? k : Number(kept);
    const Real = Date;
    const now = () => Real.now() + window.__skew;
    window.Date = new Proxy(Real, { construct: (T, a) => (a.length ? new T(...a) : new T(now())), apply: () => new Real(now()).toString(), get: (T, k2) => (k2 === "now" ? now : Reflect.get(T, k2)) });
    document.addEventListener("DOMContentLoaded", () => {
      const st = document.createElement("style");
      st.textContent = "nextjs-portal{display:none!important}";
      document.head.appendChild(st);
    });
  }, w.skew ?? 0);
  browsers.push(b);
  b.who = who;
  b.page.on("response", (r) => r.request().method() === "POST" && /\/api\/sports\/midgame/.test(r.url()) && !r.ok() && r.text().then((x) => console.log(`       ${who}'s answer was refused: ${r.status()} ${x.slice(0, 160)}`), () => {}));
  return b;
}
/** One put down, its errors counted with it. */
async function putDown(b) {
  const at = browsers.indexOf(b);
  if (at >= 0) browsers.splice(at, 1);
  const e = b.errors.filter((x) => !/404|headshot|Failed to load resource/.test(x));
  ok(!e.length, `${b.who}'s page had no errors`, e.slice(0, 2).join(" | ").slice(0, 300));
  await b.close().catch(() => {});
}
/** The game at a moment, and every phone's clock with it. Only ever on: what's been played stays played. */
async function toMoment(w, at) {
  const to = Math.max(at, Date.now() + (w.skew ?? -Infinity));
  w.replay.set(to);
  w.skew = to - Date.now();
  for (const b of browsers) await b.page.evaluate((k) => (localStorage.setItem("zt-skew", String(k)), (window.__skew = k), window.dispatchEvent(new PointerEvent("pointerdown"))), w.skew).catch(() => {});
}
const nowIn = (w) => Date.now() + w.skew;
/** The watch along, live, or on a clock of their own (`at`: where they are). `said`: not till our server's been told of that clock. Put on the phone here and not by its own screen, which tells it as
 *  it's set, it's told within 15 seconds; an answer before that's taken for one given live. */
async function watch(b, w, at = null, said = false) {
  const p = b.page;
  // (A server that's just up can still be building the page as it's asked for, and the first load is cut short.)
  const to = (url) => p.goto(url, { waitUntil: "load" }).catch(() => p.waitForTimeout(3000).then(() => p.goto(url, { waitUntil: "load" })));
  // (A picture, to have our address with none of our code. offline.html asks for itself again after a second, and on a slow moment that went over the page that was next.)
  await to(`${BASE}/icons/icon-192.png`);
  const clock = at == null ? null : { mode: "synced", at, wall: nowIn(w), running: true };
  // (A phone that hasn't been anywhere yet had no address to keep the game's clock under: it'd open the game with the clock it was made with.)
  if (w.skew != null) await p.evaluate((k) => localStorage.setItem("zt-skew", String(k)), w.skew);
  const known = clock && said && p.waitForResponse((r) => /\/api\/sports\/places$/.test(r.url()) && r.request().method() === "POST", { timeout: 60000 }).catch(() => null);
  await p.evaluate(([k, c]) => (c ? localStorage.setItem(k, JSON.stringify(c)) : localStorage.removeItem(k)), [`gys-sport-clock:${w.league}:${w.event}`, clock]);
  await to(`${BASE}/league/${w.league}/week?page=live&league=${encodeURIComponent(w.league)}&event=${w.event}${clock ? "" : "&go=live"}`);
  const ready = p.locator("[data-sport-chat-input]");
  const pick = p.locator('[data-watch-other="live"]');
  await ready.or(pick).first().waitFor({ timeout: 90000 }).catch((e) => shot(p, `stuck-${b.who}`).then(() => Promise.reject(e)));
  if (!clock) {
    await pick.waitFor({ timeout: 6000 }).catch(() => {});
    if (await pick.count()) {
      await pick.click();
      await p.getByRole("button", { name: "Show it", exact: true }).click({ timeout: 4000 }).catch(() => {});
    }
  }
  await ready.waitFor({ timeout: 20000 });
  await known;
}

/** What's wrong with how the plate sits: past an edge, over something it shouldn't be, or words cut off in it. */
const sits = (p) =>
  p.evaluate(() => {
    const wrong = [];
    const el = document.querySelector("[data-mid-plate] > div") ?? document.querySelector("[data-mid-row]");
    if (!el) return ["nothing there"];
    const all = el.getBoundingClientRect();
    const place = el.closest("[data-mid-place]")?.getBoundingClientRect();
    const plate = { left: all.left, right: all.right, bottom: all.bottom, top: Math.max(all.top, place?.top ?? all.top) };
    if (plate.left < -1 || plate.right > innerWidth + 1) wrong.push("past the edge");
    if (el.closest("[data-mid-plate]"))
      for (const sel of ["[data-sport-top]", "[data-wa-overview]", "[data-wa-row]", "[data-wa-chip]", "[data-sport-chat-input]", "[data-sport-chat-send]"])
        for (const x of document.querySelectorAll(sel)) {
          const r = x.getBoundingClientRect();
          if (r.width && r.height && r.left < plate.right - 1 && r.right > plate.left + 1 && r.top < plate.bottom - 1 && r.bottom > plate.top + 1) wrong.push(`over ${sel}`);
        }
    for (const x of el.querySelectorAll("*")) {
      const r = x.getBoundingClientRect();
      if (!r.width || !r.height || !x.textContent.trim()) continue;
      const css = getComputedStyle(x);
      if (css.textOverflow === "ellipsis" && css.overflowX !== "visible" && x.scrollWidth > x.clientWidth + 1) wrong.push(`cut off: "${x.textContent.trim().slice(0, 60)}"`);
      if (!x.children.length && (r.left < -1 || r.right > innerWidth + 1) && !x.closest("[data-mid-row]")) wrong.push(`past the edge: "${x.textContent.trim().slice(0, 40)}"`);
    }
    if (document.documentElement.scrollWidth > innerWidth + 1) wrong.push("the page goes sideways");
    return [...new Set(wrong)];
  });

/** The night's questions from the recording, as a phone that's had it all works them out, and how each came out: this file's own sum of what should be asked. */
async function planOf(w, reader) {
  const read = (await reader.call("GET", `/api/sports/matchup?league=${encodeURIComponent(w.league)}&event=${w.event}&away=${w.away.id}&home=${w.home.id}`)).body;
  const sport = sportOf(w.league);
  const s = GAME ?? readJson(path.join(__dirname, "..", "..", "tests", "fixtures", "espn", live.SPORTS[SPORT].file));
  const plays = sport.timeline(s).filter((x) => !x.final);
  const people = Object.fromEntries(Object.entries(sport.readBox(s).people).map(([id, p]) => [id, { id: p.id, name: p.name, team: p.team, position: p.position }]));
  const sides = [w.away, w.home].map((t) => ({ id: t.id, short: t.short, abbr: t.abbreviation }));
  const book = readOdds(s.pickcenter?.[0]);
  const line = read?.line ?? null;
  const homeBy = line?.even ? 0 : line?.favorite && line.by != null ? (line.favorite === w.home.id ? line.by : -line.by) : book?.spread == null ? null : -book.spread;
  const input = { league: w.league, plays, sides, total: book?.overUnder ?? line?.total ?? null, homeBy, edge: edgeOf(book?.money ?? null), averages: read?.averages, projections: read?.players ?? [], people: Object.values(people), injuries: [], calls: [], starts: Date.parse(s.header.competitions[0].date) };
  // The first one's asked by when it's to begin, before there's a play to say when it did.
  const early = questionsOf({ ...input, plays: [] })[0];
  const plan = questionsOf(input).map((q) => {
    const x = early && q.id === early.id ? { ...q, at: early.at } : q;
    const c = { play: x.id, at: x.at, make: x.make };
    const end = standingOf(x.make, plays, true);
    const off = offIn(c, plays, input, w.league);
    return { ...x, view: viewOf(x.make, x.at, plays, sides, people, w.league), shuts: shutsAt(c, plays, w.league) ?? w.last, settled: off ? { at: off.at, answer: "off" } : { at: end.at ?? w.last, answer: end.answer } };
  });
  return { plan, plays, sides, people, input };
}

/** (From before it begins: what our server's had of a game stays had, and a phone would open on plays from later.) */
async function game(o, run) {
  const w = await live.up(db, { into: -12, speed: 1, sport: SPORT, ...(GAME ? { summary: GAME } : {}), ...(AVERAGES ? { averages: AVERAGES } : {}), ...o });
  w.replay.pause();
  try {
    const reader = await signIn({ user: fixture.username("alex"), pass: fixture.PASSWORD, headers: w.headers });
    await run(w, { reader, ...(await planOf(w, reader)) });
  } finally {
    for (const b of [...browsers]) await putDown(b);
    // (The app's own connections are one set for every game of the run: shut with it, not with the first.)
    appPool = w.appPool ?? appPool;
    w.appPool = null;
    await live.down(db, w);
  }
}

const scoreOn = (p) => p.evaluate(() => [...document.querySelectorAll("[data-sport-top] [data-sport-score]")].map((x) => x.textContent.trim()).join("-"));

async function whole() {
  console.log("\n== the whole game: alex live, riley live and never touching it, sam behind");
  await game({}, async (w, { plan, plays, sides }) => {
    const list = plan.filter((_, n) => !CALLS.length || CALLS.includes(n + 1));
    ok(list.length > 0, `${plan.length} questions in this game`, [...new Set(plan.map((x) => x.kind))].join(" "));
    await toMoment(w, list[0].at - 60_000);
    const wrong = [];
    const [alex, riley, sam] = [await phone("alex", w), await phone("riley", w), await phone("sam", w)];
    const samAt = () => nowIn(w) - BEHIND;
    // What our server sends him, each against where he was when it came.
    const read = { calls: 0, n: 0, later: 0 };
    sam.page.on("response", async (r) => {
      if (!/\/api\/sports\/midgame\?/.test(r.url()) || r.status() !== 200) return;
      const at = samAt() + 6_000;
      const body = await r.json().catch(() => null);
      read.n++;
      for (const c of body?.calls ?? (body?.call ? [body.call] : [])) {
        read.calls++;
        const x = plan.find((q) => q.id === c.play);
        if (c.at > at) read.later++;
        if (c.at > at && (c.came != null || (!c.mine && (c.answers ?? []).length))) wrong.push(`sam was sent more than the words of the question of ${t2(c.at)} at ${t2(at)}`);
        if (x && c.came != null && x.settled.at > at) wrong.push(`sam was sent how ${x.text} came out at ${t2(at)}`);
        if (x && !c.mine && x.shuts > at && (c.answers ?? []).some((a) => !a.you)) wrong.push(`sam was sent what others said to ${x.text} before his own`);
      }
    });
    // And what riley's sent, who never taps anything: alex's answers, by themselves.
    const heard = new Set();
    riley.page.on("response", async (r) => {
      if (!/\/api\/sports\/midgame\?/.test(r.url()) || r.request().method() !== "GET" || r.status() !== 200) return;
      for (const c of (await r.json().catch(() => null))?.calls ?? []) if ((c.answers ?? []).some((a) => !a.you && a.answer)) heard.add(c.play);
    });
    /** Your points, as the Calls chip has them. */
    const points = (b) => b.page.locator("[data-mid-bank]").first().getAttribute("data-mid-bank", { timeout: 15000 }).catch(() => "no points");
    let again = null;
    for (const b of [alex, riley]) await watch(b, w);
    await shot(alex.page, "whole-00-alex-opens");
    // Each thing there is to see, when the game gets there: a question, its shutting and how it came out, for the two live, and the same for sam that much later.
    const visits = list.flatMap((x) => {
      const n = plan.indexOf(x);
      const one = (late, who) => [
        { at: x.at + late, k: "ask", x, n, who },
        { at: x.shuts + late, k: "shut", x, n, who },
        ...(x.settled.at > x.shuts + 8_000 && x.settled.at < w.last - 1_000 ? [{ at: x.settled.at + late, k: "told", x, n, who }] : []),
      ];
      return [...one(0, "live"), ...one(BEHIND, "sam")];
    }).sort((a, b) => a.at - b.at);
    const asked = { alex: 0, riley: 0, sam: 0 };
    const told = { alex: 0, sam: 0 };
    let samOn = false;
    for (const v of visits) {
      const { x, n } = v;
      const nn = String(n + 1).padStart(2, "0");
      const who = v.who === "live" ? [alex, riley] : [sam];
      if (v.who === "sam" && !samOn) {
        samOn = true;
        await toMoment(w, v.at - 40_000);
        await watch(sam, w, samAt(), true);
        await shot(sam.page, "whole-00-sam-opens");
      }
      const main = who[0];
      const mine = v.who === "live" ? "alex" : "sam";
      if (v.k === "ask") {
        if (nowIn(w) < v.at - 12_000) {
          await toMoment(w, v.at - 11_000);
          await main.page.waitForTimeout(6000);
          for (const b of who) if ((await text(b.page, UP)).includes(x.view.lead)) wrong.push(`${b.who} asked before the break at ${nn}`);
        }
        await toMoment(w, v.at + 1000);
        const t0 = Date.now();
        const on = await Promise.all(who.map((b) => there(b.page, UP, 35000)));
        for (const [i, b] of who.entries()) {
          if (!on[i]) {
            wrong.push(`${b.who} wasn't asked at ${nn}`);
            await shot(b.page, `whole-${nn}-${b.who}-unasked`);
            continue;
          }
          asked[b.who]++;
          const has = await text(b.page, ASK);
          if (!has.includes(x.view.lead) || !has.includes(x.view.ask)) wrong.push(`${b.who} at ${nn}: "${has}" | want "${x.view.lead} ${x.view.ask}"`);
        }
        console.log(`  ${nn} ${v.who.padEnd(4)} ${x.kind.padEnd(18)} ${x.view.lead}. ${x.view.ask} [${Object.values(x.odds ?? {}).join("/")}]  ${Math.round((Date.now() - t0) / 1000)} s after`);
        if (!on[0]) continue;
        await main.page.waitForTimeout(700);
        const bad = await sits(main.page);
        if (bad.length) wrong.push(`${main.who} at ${nn}: ${bad.join(", ")}`);
        await shot(main.page, `whole-${nn}-${mine}`);
        await main.page.locator(`${ASK} [data-mid-answer]`).nth(n % 2).click({ timeout: 4000 }).catch((e) => wrong.push(`${mine} couldn't tap at ${nn}: ${e.message.split("\n")[0]}`));
        await main.page.waitForTimeout(3300);
        await shot(main.page, `whole-${nn}a-${mine}`);
      } else if (v.k === "shut") {
        await toMoment(w, v.at + 1500);
        for (const b of who) if (!(await goes(b.page, UP, 18000))) wrong.push(`${b.who}'s still asking once it's shut at ${nn}`);
      } else {
        await toMoment(w, v.at + 1500);
        if (await there(main.page, "[data-mid-result]", 28000)) {
          told[mine]++;
          await main.page.waitForTimeout(500);
          console.log(`     ${v.who.padEnd(4)} told ${nn}: ${await text(main.page, "[data-mid-result]")}`);
          await shot(main.page, `whole-${nn}c-${mine}`);
          await goes(main.page, "[data-mid-result]", 8000);
        } else {
          wrong.push(`${mine} wasn't told how ${nn} came out`);
          await shot(main.page, `whole-${nn}c-${mine}-untold`);
        }
        if (v.who === "live" && (await riley.page.locator("[data-mid-result]").count())) wrong.push(`riley, who never answered, was told how ${nn} came out`);
        // The page opened again in the middle of the game: your points are there without a tap. (Not with one up, which comes back with it: that's `again`.)
        if (v.who === "live" && !again && n >= 3 && !list.some((q) => q.at <= nowIn(w) + 45_000 && q.shuts > nowIn(w))) {
          const was = await points(alex);
          await shot(alex.page, `whole-${nn}d-alex-before`);
          await watch(alex, w);
          again = { was, now: await points(alex) };
          await shot(alex.page, `whole-${nn}e-alex-again`);
        }
      }
      if (samOn) {
        const at = samAt();
        const state = plays.filter((p) => Date.parse(p.at) <= at && Object.keys(p.score).length).at(-1)?.score ?? {};
        const later = plays.filter((p) => Date.parse(p.at) > at + 8_000 && Object.keys(p.score).length && Date.parse(p.at) <= nowIn(w)).map((p) => sides.map((s) => p.score[s.id] ?? 0).join("-"));
        const has = await scoreOn(sam.page);
        const now = sides.map((s) => state[s.id] ?? 0).join("-");
        if (later.some((l) => l !== now && has === l)) wrong.push(`sam's score is ${has} at ${t2(at)}, where it was ${now}`);
        // (One that's asked in the same words as one he's had already isn't news.)
        const on = (await sam.page.evaluate(() => document.body.innerText)).replace(/\s+/g, " ").toLowerCase();
        const said = (q) => [q.view.lead, q.view.ask].map((y) => y.toLowerCase());
        const had = new Set(plan.filter((q) => q.at <= at + 8_000).map((q) => said(q).join("|")));
        for (const q of plan) if (q.at > at + 8_000 && !had.has(said(q).join("|")) && said(q).every((y) => on.includes(y))) wrong.push(`sam's screen has the question of ${t2(q.at)} at ${t2(at)}`);
      }
    }
    const heardBefore = heard.size;
    await toMoment(w, w.last + 70_000);
    // The card's up for ten seconds, and the line under the chat stays.
    const END = "[data-mid-tally], [data-call-tally]";
    const ended = async (b) => {
      const on = await there(b.page, END, 40000);
      if (!on) wrong.push(`${b.who} had nothing of the questions at the end`);
      console.log(`       ${b.who} at the end: ${await text(b.page, END)}`);
      await shot(b.page, `whole-end-${b.who}`);
    };
    await Promise.all([alex, riley].map(ended));
    await toMoment(w, w.last + BEHIND + 70_000);
    await ended(sam);
    console.log(`       asked ${JSON.stringify(asked)} of ${list.length}; told as it came out ${JSON.stringify(told)}; sam's reads: ${read.n}, ${read.calls} questions in them, ${read.later} of them still to come for him and kept back by the page`);
    const { rows } = await db.query(
      `SELECT c.play, c.came, (SELECT json_object_agg(u.username, a.answer) FROM midgame_call_answers a JOIN "user" u ON u.id = a.user_id WHERE a.call_id = c.id) AS said FROM midgame_calls c WHERE c.couch_id = $1 ORDER BY c.at`,
      [w.couchId]
    );
    ok(rows.length === list.length, "one question kept a break, whoever answered it when", `${rows.length} of ${list.length}`);
    ok(rows.every((r) => r.said?.[fixture.username("alex")] && r.said?.[fixture.username("sam")] && !r.said?.[fixture.username("riley")]), "alex's and sam's answers on each, and none of riley's");
    const off = rows.filter((r) => r.came !== null && r.came !== plan.find((x) => x.id === r.play)?.settled.answer);
    ok(!off.length, "each came out on our server as the plays say", off.map((r) => `${r.play} ${r.came}`).join(", "));
    ok(heardBefore >= list.length - 2, "riley, who never taps, gets the others' answers as the game goes on", `${heardBefore} of ${list.length} before the end`);
    ok(!again || (again.was === again.now && /^\d+$/.test(again.now)), "the page opened again mid-game still has your points", JSON.stringify(again));
    ok(!wrong.length, "asked when they got there, gone when it shut, told when it came out, and nothing from later", [...new Set(wrong)].join(" | "));
  });
}

const FIRST = ["Marguerite", "Tom", "Priya", "Bo", "Lena", "Oskar", "Dee", "Christopher"];
// (Past twelve, the same names again with a number after: --people=100.)
const MANY = Array.from({ length: Math.max(8, ...nums("people", "2,6,12").map((n) => n - 4)) }, (_, i) => (i < 8 ? FIRST[i] : `${FIRST[i % 8]} ${1 + Math.floor(i / 8)}`));
async function sizes() {
  const ids = MANY.map((m) => `zt-nd-many-${m.toLowerCase().replace(" ", "-")}`);
  const gone = () => db.query('DELETE FROM "user" WHERE id = ANY($1)', [ids]);
  await gone();
  try {
    // (A game of its own each: whoever's been to the end of one has seen it, and can't go back and answer.)
    for (const [people, width] of nums("people", "2,6,12").flatMap((n) => nums("width", "412,390,360").map((x) => [n, x]))) {
      console.log(`\n== ${people} of them at ${width}`);
      await gone();
      await game({ over: 5 }, async (w, { plan }) => {
        await toMoment(w, w.last + BEHIND);
        for (const [i, m] of MANY.entries()) {
          await db.query(`INSERT INTO "user" (id, name, email, username, "emailVerified", "createdAt", "updatedAt") VALUES ($1, $2, $3, $4, true, now(), now()) ON CONFLICT DO NOTHING`, [ids[i], m, `${ids[i]}@example.invalid`, `zt_nd_many${i}`]);
          await db.query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'member') ON CONFLICT DO NOTHING", [w.couchId, ids[i]]);
        }
        const four = (await db.query('SELECT id, username FROM "user" WHERE username = ANY($1)', [["alex", "riley", "jordan", "sam"].map(fixture.username)])).rows.sort((a, b) => a.username.localeCompare(b.username)).map((r) => r.id);
        const who = [four[0], four[2], four[1], four[3], ...ids].slice(0, people);
        // The one it's looked at on: the one with the most to fit in it, in the second half.
        const look = plan.find((x) => KIND && (x.kind === KIND || x.kind.endsWith(`-${KIND}`))) ?? plan.slice(6).reduce((a, x) => (x.view.lead.length + x.view.ask.length > a.view.lead.length + a.view.ask.length ? x : a));
        const left = Object.fromEntries(who.map((k) => [k, 200]));
        for (const [n, x] of plan.entries()) {
          const { rows } = await db.query("INSERT INTO midgame_calls (couch_id, league, event_id, play, at, make) VALUES ($1, $2, $3, $4, to_timestamp($5::float8 / 1000), $6) RETURNING id", [w.couchId, w.league, w.event, x.id, x.at, JSON.stringify(x.make)]);
          for (const [i, k] of who.entries()) {
            if ((i * 7 + n) % 5 === 4 || (i === 0 && x === look)) continue;
            const answer = Object.keys(x.odds)[(i + n + (i >> 1)) % 2];
            const bet = Math.min(left[k], chipsOf(x.make)[(i + n) % 3]);
            await db.query("INSERT INTO midgame_call_answers (call_id, who, user_id, answer, moment, bet) VALUES ($1, $2, $2, $3, to_timestamp($4::float8 / 1000), $5)", [rows[0].id, k, answer, x.at + 9000 + i, bet]);
            left[k] -= bet;
          }
        }
        const b = await phone("alex", w, { width });
        const p = b.page;
        const name = `sizes-${people}-${width}`;
        const fine = async (what) => {
          await p.waitForTimeout(600);
          const bad = await sits(p);
          ok(!bad.length, `${people} at ${width}: ${what}`, bad.join(", ") || (await text(p, "[data-mid-plate], [data-mid-row]")).slice(0, 150));
          await shot(p, `${name}-${what.replace(/\W+/g, "-")}`);
        };
        await watch(b, w, look.at - 5_000, true);
        ok(await there(p, UP, 45000), `${people} at ${width}: asked`, await text(p, ASK));
        await fine("a question");
        await p.locator(`${ASK} [data-mid-answer]`).first().click();
        await there(p, '[data-mid-phase="said"]', 9000);
        await p.waitForTimeout(3000);
        await fine("yours is in");
        if (look.settled.answer !== "off") {
          await watch(b, w, look.settled.at - 4_000);
          ok(await there(p, "[data-mid-result]", 40000), `${people} at ${width}: told`, await text(p, "[data-mid-result]"));
          await fine("how it came out");
          await goes(p, "[data-mid-result]", 9000);
        }
        await p.locator('[data-wa-chip="calls"]:not([aria-selected="true"])').click({ timeout: 4000 }).catch(() => {});
        await p.waitForTimeout(900);
        await shot(p, `${name}-row`);
        await db.query("DELETE FROM midgame_call_answers WHERE who = $1 AND call_id = (SELECT id FROM midgame_calls WHERE couch_id = $2 AND play = $3)", [four[0], w.couchId, look.id]);
        // (Time enough for a slow page: the card comes as the game ends, for ten seconds.)
        await watch(b, w, w.last - 20_000);
        ok(await there(p, "[data-mid-tally]", 60000), `${people} at ${width}: the end`, await text(p, "[data-mid-tally]"));
        await fine("the end");
        await p.locator("[data-mid-tally]").click().catch(() => {});
        await p.waitForTimeout(1200);
        await p.locator("[data-mid-table-all]").first().click({ timeout: 2500 }).catch(() => {});
        await p.waitForTimeout(700);
        const rows = await p.locator("[data-mid-table] li").count();
        ok(rows === people, `${people} at ${width}: everybody in the table`, String(rows));
        await shot(p, `${name}-table`);
      });
    }
  } finally {
    await gone();
  }
}

/** Opened again with a question up. */
async function again() {
  for (const width of nums("width", "390")) {
    console.log(`\n== opened again, at ${width}`);
    await game({ over: 5 }, async (w, { plan }) => {
      await toMoment(w, w.last + BEHIND);
      const [one, two] = plan.slice(3).filter((x) => x.settled.answer !== "off" && x.shuts - x.at > 70_000 && (!KIND || x.kind === KIND || x.kind.endsWith(`-${KIND}`) || plan.indexOf(x) > 6));
      const b = await phone("alex", w, { width });
      const p = b.page;
      // (By what the page keeps of it: for somebody behind, nothing on the screen counts it down.)
      const secs = () => p.evaluate(() => ((k) => (k ? Math.round((JSON.parse(localStorage.getItem(k)).until - Date.now()) / 1000) : null))(Object.keys(localStorage).find((k) => k.endsWith(":up"))));
      const reload = async () => {
        await p.reload({ waitUntil: "load" });
        await p.locator("[data-sport-chat-input]").waitFor({ timeout: 60000 });
      };
      const pressed = () => p.locator('[data-mid-answer][aria-pressed="true"]').first().getAttribute("data-mid-answer", { timeout: 2500 }).catch(() => null);
      await watch(b, w, one.at - 5_000, true);
      ok(await there(p, UP, 45000), "asked", await text(p, ASK));
      const had = await secs();
      await shot(p, `again-${width}-1-asked`);
      await p.waitForTimeout(6_000);
      await reload();
      ok(await there(p, UP, 15000), "opened again, it's still asked", await text(p, ASK));
      const left = await secs();
      ok(had != null && left != null && left <= had - 5, "with what's left of its time", `${had} s, then ${left} s`);
      await shot(p, `again-${width}-2-back`);
      await p.locator(`${ASK} [data-mid-answer]`).first().click();
      const mine = await pressed();
      // (Left with the tap still warm: it's sent as the page goes.)
      await p.waitForTimeout(700);
      await reload();
      ok(await there(p, `${ASK}[data-mid-phase="mine"]`, 15000), "answered and opened again, it's up with yours on it", await text(p, ASK));
      ok(mine && (await pressed()) === mine, "the same one", `${mine}`);
      await shot(p, `again-${width}-3-answered`);
      await p.locator('[data-mid-answer][aria-pressed="false"]').first().click();
      const other = await pressed();
      await p.waitForTimeout(6_000);
      const { rows } = await db.query("SELECT a.answer FROM midgame_call_answers a JOIN midgame_calls c ON c.id = a.call_id WHERE c.couch_id = $1 AND c.play = $2 AND a.who = (SELECT id FROM \"user\" WHERE username = $3)", [w.couchId, one.id, fixture.username("alex")]);
      ok(rows.length === 1 && rows[0].answer === other, "and changed, it's the other one that's in, once", JSON.stringify(rows));
      await watch(b, w, two.at - 5_000);
      ok(await there(p, UP, 45000), "the next", await text(p, ASK));
      await p.locator("[data-skip-ask]").first().click({ timeout: 4000 });
      await p.waitForTimeout(1_500);
      await shot(p, `again-${width}-4-skipped`);
      await reload();
      ok(!(await there(p, ASK, 9000)), "put away and opened again, it isn't asked again");
    });
  }
}

/** From a moment picked on the screen. */
async function pick() {
  console.log("\n== a game that's over, from a moment picked on the screen");
  await game({ over: 5 }, async (w, { plan, plays }) => {
    await toMoment(w, w.last + BEHIND);
    const x = plan[Math.min(2, plan.length - 1)];
    // (The last clock there was before the break's own.)
    const timed = plays.filter((q) => Date.parse(q.at) <= x.at && /^\d+:\d\d$/.test(q.clock ?? ""));
    const from = timed.filter((q) => q.clock !== timed.at(-1).clock).at(-1);
    const b = await phone("alex", w);
    const p = b.page;
    await p.goto(`${BASE}/league/${w.league}/week?page=live&league=${encodeURIComponent(w.league)}&event=${w.event}`, { waitUntil: "load" });
    await p.locator("[data-watch-from]").waitFor({ timeout: 90000 });
    // (As it's on the screen: hockey's runs up in the plays and down on television.)
    const [m, s] = from.clock.split(":").map(Number);
    const left = 20 * 60 - m * 60 - s;
    const shown = w.league.startsWith("hockey/") ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : from.clock;
    await tv.put(p, { part: `Q${from.period}`, clock: shown });
    await shot(p, "pick-1-from");
    await p.locator('[data-play="watch-from"]').click();
    await p.waitForTimeout(1500);
    await shot(p, "pick-1-goes");
    const on = await there(p, UP, 90000);
    ok(on, `asked, from ${from.period} ${shown}`, await text(p, ASK));
    await shot(p, "pick-2-asked");
    if (!on) return;
    await p.locator(`${ASK} [data-mid-answer]`).first().click();
    await p.waitForTimeout(6000);
    await shot(p, "pick-3-answered");
    const { rows } = await db.query(`SELECT c.play, a.answer, a.bet, a.late_at FROM midgame_calls c JOIN midgame_call_answers a ON a.call_id = c.id JOIN "user" u ON u.id = a.user_id WHERE c.couch_id = $1 AND u.username = $2`, [w.couchId, fixture.username("alex")]);
    ok(rows.length === 1 && rows[0].play === x.id && rows[0].answer === Object.keys(x.odds)[0] && !rows[0].late_at, "and the answer's taken, in time", JSON.stringify(rows));
  });
}

/** Pictures alone, live, at moments of the recording. */
async function look() {
  await game({}, async (w) => {
    const day = new Date(w.first).toISOString().slice(0, 10);
    const moments = arg("at", "").split(",").filter(Boolean).map((x) => {
      const t = Date.parse(`${day}T${x}Z`);
      return t < w.first - 3_600_000 ? t + 24 * 3_600_000 : t;
    });
    for (const width of nums("width", "390")) {
      w.skew = undefined;
      await toMoment(w, moments[0] - 60_000);
      const b = await phone("alex", w, { width });
      let reads = 0;
      b.page.on("request", (r) => /\/api\/sports\/midgame/.test(r.url()) && reads++);
      await watch(b, w);
      for (const [i, at] of moments.entries()) {
        await toMoment(w, at);
        await b.page.waitForTimeout(3000);
        await b.page.getByRole("button", { name: /^carry on/i }).click({ timeout: 2500 }).catch(() => {});
        await b.page.waitForTimeout(11000);
        await shot(b.page, `look-${width}-${i + 1}`);
        if (NONE) ok(!(await b.page.locator("[data-mid-plate], [data-mid-ask], [data-mid-chip]").count()), `nothing asked at ${t2(at)}`);
      }
      console.log(`       our server was asked for its questions ${reads} times`);
      if (NONE) {
        ok(reads === 0, "nothing's read for it");
        await b.page.locator('[data-sport-door="plays"]').click();
        await b.page.waitForTimeout(700);
        ok((await b.page.locator('[data-chat-switch="prompts"]').count()) === 0, "no switch for it");
      }
      await toMoment(w, w.last + 70_000);
      await b.page.waitForTimeout(6000);
      await b.page.getByRole("button", { name: /^carry on/i }).click({ timeout: 2000 }).catch(() => {});
      await b.page.waitForTimeout(10000);
      await shot(b.page, `look-${width}-end`);
      await b.close();
      browsers.splice(browsers.indexOf(b), 1);
    }
  });
}

/** What touches what in the top: each thing in it by what's drawn and not by its box, and the clock button's own words against its edge. */
const touching = (p) =>
  p.evaluate(() => {
    const top = document.querySelector("[data-sport-live-top]");
    const wrong = [];
    const things = [];
    const words = (el) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      return [...r.getClientRects()].filter((x) => x.width > 1 && x.height > 1);
    };
    const put = (name, rects) => things.push(...rects.filter((x) => x.width > 1 && x.height > 1).map((x) => ({ name, l: x.left, r: x.right, t: x.top, b: x.bottom })));
    const [close, sync] = [top.querySelector('[aria-label="Close"]'), top.querySelector("[data-sport-sync]")];
    put("the close button", [close.getBoundingClientRect()]);
    put("the clock button", [sync.getBoundingClientRect()]);
    const scores = [...top.querySelectorAll("[data-sport-score]")];
    for (const x of scores) {
      put(`the score ${x.textContent}`, words(x));
      const mark = [...x.parentElement.children].find((y) => y !== x);
      put(`${x.dataset.sportScore}'s mark`, [mark.getBoundingClientRect()]);
    }
    for (const x of top.querySelectorAll("[data-sport-where], [data-sport-down]")) put(`"${x.textContent.trim()}"`, words(x));
    const small = top.querySelector("[data-sport-clock]");
    for (const x of small.childNodes) {
      if (x.nodeType === 3) put(`"${x.textContent.trim()}"`, words(x.parentElement).slice(-1));
      else if (!x.classList.contains("sr-only")) put(x.textContent.trim() ? `"${x.textContent.trim()}"` : "the dot", [x.getBoundingClientRect()]);
    }
    for (const [i, a] of things.entries()) {
      if (a.l < 0 || a.r > innerWidth) wrong.push(`${a.name} past the edge`);
      for (const b of things.slice(i + 1)) if (a.name !== b.name && a.l < b.r + 1.5 && a.r > b.l - 1.5 && a.t < b.b && a.b > b.t) wrong.push(`${a.name} touches ${b.name}`);
    }
    // (A round button: as wide as it is at those words' height.)
    const c = sync.getBoundingClientRect();
    for (const x of sync.querySelectorAll("span > span")) {
      for (const q of words(x)) {
        const far = Math.max(Math.abs(q.top + 2 - (c.top + c.height / 2)), Math.abs(q.bottom - 2 - (c.top + c.height / 2)));
        const half = Math.sqrt(Math.max(0, (c.width / 2) ** 2 - far ** 2));
        if (q.width / 2 > half) wrong.push(`"${x.textContent}" runs out of the clock button (${Math.round(q.width)} in ${Math.round(half * 2)})`);
      }
    }
    return { wrong: [...new Set(wrong)], says: `${scores.map((x) => x.textContent).join("-")} ${small.textContent.trim()}` };
  });
/** The same, as a phone that was live had it: what it could know at each answer of ESPN's, and when it was told (`heard`, `shutHeard`, `cameHeard`). */
function tapePlan(w, input) {
  const sport = sportOf(w.league);
  const plan = new Map();
  let had = "";
  for (const at of TAPE.times) {
    const s = TAPE.at(at);
    const plays = sport.timeline(s).filter((x) => !x.final);
    const now = plays.map((p) => `${p.id}${p.at}${p.text}`).join();
    if (now === had) continue;
    const then = { ...input, plays, people: Object.values(sport.readBox(s).people) };
    for (const q of questionsOf(then)) if (!plan.has(q.id)) plan.set(q.id, { ...q, heard: at, first: !had, view: viewOf(q.make, q.at, plays, input.sides, Object.fromEntries(then.people.map((p) => [p.id, p])), w.league) });
    for (const q of plan.values()) {
      const c = { play: q.id, at: q.at, make: q.make };
      const shuts = shutsAt(c, plays, w.league);
      if (shuts != null && q.shutHeard == null) Object.assign(q, { shuts, shutHeard: at });
      const off = offIn(c, plays, then, w.league);
      const end = off ? { at: off.at, answer: "off" } : standingOf(q.make, plays, false);
      if (end.answer != null && q.cameHeard == null) Object.assign(q, { settled: end, cameHeard: at });
    }
    had = now;
  }
  return [...plan.values()].filter((q) => !q.first).sort((a, b) => a.heard - b.heard);
}
async function taped() {
  console.log(`\n== as it was told: ${TAPE.times.length} answers of ESPN's, ${t2(TAPE.from)} to ${t2(TAPE.to)}`);
  await game({ from: TAPE.from, tape: TAPE.at }, async (w, { input }) => {
    const plan = tapePlan(w, input).filter((_, n) => !CALLS.length || CALLS.includes(n + 1));
    // (The others go from moment to moment with it stopped. Here what ESPN says next comes when it came.)
    w.replay.resume();
    // (Before a page is opened: it tells what came in while it was watched by when it was, and opened by the real clock that was never.)
    await toMoment(w, TAPE.from);
    const keyOf = (x) => `a:${x.id}`;
    const s = (ms) => `${Math.round(ms / 1000)} s`;
    const wrong = [];
    const [alex, riley] = [await phone("alex", w), await phone("riley", w)];
    // Everything that's ever up on alex's phone, in the order it was, by its own clock.
    await alex.page.addInitScript(() => {
      window.__up = [];
      setInterval(() => {
        const ask = document.querySelector("[data-mid-ask]");
        const came = document.querySelector("[data-mid-result]");
        const now = came ? { came: came.textContent.replace(/\s+/g, " ").trim() } : ask ? { key: ask.dataset.midAsk, phase: ask.dataset.midPhase } : null;
        const last = window.__up.at(-1);
        if (JSON.stringify(last?.what ?? null) !== JSON.stringify(now)) window.__up.push({ t: Date.now(), what: now });
      }, 100);
    });
    const lastUp = async () => (await alex.page.evaluate(() => window.__up.slice(-5))).map((u) => `${t2(u.t)} ${u.what ? (u.what.came?.slice(0, 50) ?? `${u.what.key} ${u.what.phase}`) : "nothing"}`).join(" | ");
    const away = (b) => b.page.goto(`${BASE}/icons/icon-192.png`).catch(() => {});
    const bank = (b) => b.page.locator("[data-mid-bank]").first().getAttribute("data-mid-bank", { timeout: 15000 }).catch(() => null);
    await watch(alex, w);
    /** An answer given once the play had been run, and before anybody here had heard of it: back once it's heard of, and it says so. */
    const ups = [];
    const gaveBack = async (b, x, nn, tapped, was) => {
      seen.late++;
      await toMoment(w, x.shutHeard + 500);
      await b.page.waitForTimeout(14_000);
      // (Another's result may be up over the field's row: past it. The list says it of each.)
      await goes(b.page, "[data-mid-result]", 15_000);
      await b.page.locator('[data-wa-chip="calls"]:not([aria-selected="true"])').click({ timeout: 4000 }).catch(() => {});
      await b.page.locator('[data-wa-door="calls"]').first().click({ timeout: 4000 }).catch(() => {});
      const own = `[data-call-here="${keyOf(x)}"]`;
      await there(b.page, own, 5000);
      const row = await text(b.page, own);
      const now = await bank(b);
      if (/Too late to count/.test(row) && / back\b/.test(row)) seen.back++;
      else wrong.push(`${b.who} answered ${nn} ${s(tapped - x.shuts)} after the play was run: ${was} before, ${now} after, and it says "${row.slice(0, 160)}"`);
      console.log(`     ${nn} ${b.who} answered ${s(tapped - x.shuts)} after the play was run; once it was heard: ${row.slice(0, 120)}  (${was} before, ${now} after)`);
      await shot(b.page, `tape-${nn}-${b.who}-back`);
      // (The list's over the questions till it's closed, and this is its page opened again.)
      if (b === alex) ups.push(...(await alex.page.evaluate(() => window.__up)));
      await watch(b, w);
    };
    const visits = plan
      .flatMap((x, n) => {
        const up = Math.max(x.heard, x.at + 8_000);
        // (To be up on a phone that's just opened as the play's run, and the play not heard of yet: and it's a minute and a half after the whistle that whoever's just come is asked.)
        const late = x.shuts != null && x.shuts > up + 20_000 && x.shutHeard > x.shuts + 15_000 && x.shuts - 40_000 < x.until - 10_000;
        return [
          { k: "ask", at: up, x, n },
          ...(late ? [{ k: "late", at: Math.max(up + 6_000, x.shuts - 40_000), x, n }] : []),
          ...(x.cameHeard != null ? [{ k: "told", at: x.cameHeard, x, n }] : []),
        ];
      })
      .sort((a, b) => a.at - b.at);
    const seen = { asked: 0, told: 0, late: 0, back: 0 };
    const answered = new Set();
    for (const { k, at, x, n } of visits) {
      const nn = String(n + 1).padStart(2, "0");
      // (A question's up for its minute by the page's own timers, which don't go on with the clock: a result heard after a jump over that minute would be as old as the jump by the time it's gone.)
      await goes(alex.page, ASK, Math.max(1, Math.min(65_000, at - 2_000 - nowIn(w))));
      if (k === "ask") {
        await toMoment(w, at - 2_000);
        // (How the one before came out goes first, a phone asks ESPN every five seconds, and the app gives a break eight. One at an intermission's end is timed from the period's last play as late as it came.)
        if (!(await there(alex.page, `${ASK}[data-mid-ask="${keyOf(x)}"][data-mid-phase="ask"]`, x.at > x.heard ? 180_000 : 60_000).catch(() => false))) {
          wrong.push(`alex wasn't asked ${nn} (${t2(nowIn(w))}, ${await alex.page.evaluate(() => document.querySelector("[data-sport-top]")?.innerText.replace(/\s+/g, " ").slice(0, 80))})`);
          await shot(alex.page, `tape-${nn}-unasked`);
          continue;
        }
        seen.asked++;
        console.log(`  ${nn} ${t2(x.at)} ${x.view.lead}. ${x.view.ask}  heard ${s(x.heard - x.at)} after the whistle, up ${s(nowIn(w) - at)} after that; ${x.shuts ? `the play that shuts it was run ${s(x.shuts - at)} after it came up, and heard ${s(x.shutHeard - x.shuts)} after that` : "never shut"}`);
        const was = await bank(alex);
        const tapped = await alex.page.locator(`${ASK} [data-mid-answer]`).nth(n % 2).click({ timeout: 4000 }).then(() => nowIn(w), (e) => (wrong.push(`alex couldn't tap at ${nn}: ${e.message.split("\n")[0]}`), null));
        if (tapped == null) console.log(`     ${nn} no tap landed by ${t2(nowIn(w))}; last up ${await lastUp()}`);
        await alex.page.waitForTimeout(3600);
        await shot(alex.page, `tape-${nn}-alex`);
        // Up once the next play had been run already, ESPN being as late as it is.
        if (tapped != null && x.shuts != null && tapped > x.shuts) await gaveBack(alex, x, nn, tapped, was);
        else if (tapped != null) answered.add(x.id);
      } else if (k === "late") {
        await toMoment(w, at);
        await watch(riley, w);
        if (!(await there(riley.page, UP, 30000))) {
          if (nowIn(w) < x.shutHeard) wrong.push(`riley, who'd opened it with ${nn} still open, wasn't asked it (${t2(nowIn(w))}, "${await text(riley.page, '[data-wa-chip="calls"]')}", open till ${t2(x.until)})`), await shot(riley.page, `tape-${nn}-riley-unasked`);
          await away(riley);
          continue;
        }
        const was = await bank(riley);
        await toMoment(w, x.shuts + 500);
        // (The page's own clock ticks once a second: a tap any sooner after a jump goes in as from before it. Our server, on today's clock here, can't put that right as it does live.)
        await riley.page.waitForTimeout(2_000);
        const can = nowIn(w) < x.shutHeard && (await riley.page.locator(UP).count());
        if (can) {
          await riley.page.locator(`${ASK} [data-mid-answer]`).first().click({ timeout: 4000 });
          const tapped = nowIn(w);
          await riley.page.waitForTimeout(3600);
          await shot(riley.page, `tape-${nn}-riley-late`);
          await gaveBack(riley, x, nn, tapped, was);
        }
        await away(riley);
      } else if (answered.has(x.id)) {
        // (There for a while before it's heard: a clock that jumps is a phone that's been put away, and somebody who's just back isn't told of a play that's old by then.)
        await toMoment(w, at - 45_000);
        // (With a question up it waits till that one's been answered or its minute's gone.)
        if (await there(alex.page, "[data-mid-result]", 135_000)) {
          seen.told++;
          await alex.page.waitForTimeout(500);
          console.log(`     ${nn} told ${s(nowIn(w) - x.settled.at)} after the play: ${await text(alex.page, "[data-mid-result]")}`);
          await shot(alex.page, `tape-${nn}-told`);
          await goes(alex.page, "[data-mid-result]", 9000);
        } else {
          wrong.push(`alex wasn't told how ${nn} came out`);
          console.log(`     ${nn} never told: known at ${t2(x.settled.at)}, heard ${t2(x.cameHeard)}, looked for from ${t2(at - 45_000)}; last up ${await lastUp()}`);
          await shot(alex.page, `tape-${nn}-untold`);
        }
      }
    }
    // A result that took the place of a question that could still be answered.
    const up = [...ups, ...(await alex.page.evaluate(() => window.__up))];
    for (const [i, u] of up.entries()) {
      const from = up[i - 1];
      if (!u.what?.came || from?.what?.phase !== "ask") continue;
      const x = plan.find((q) => keyOf(q) === from.what.key);
      const since = up.slice(0, i).find((y) => y.what?.key === from.what.key)?.t ?? from.t;
      if (u.t - since < 58_000 && !(x?.shutHeard <= u.t)) wrong.push(`"${u.what.came.slice(0, 60)}" came up over ${x?.view.lead ?? from.what.key}, ${s(u.t - since)} after it was asked`);
    }
    ok(seen.asked >= 1, `${seen.asked} of ${plan.length} asked, ${seen.told} told`);
    ok(seen.late === seen.back, `${seen.late} answered after the play was run and before anybody here had heard of it, ${seen.back} given back and told so`);
    ok(!wrong.length, "asked when it was heard of, told when it was heard of, and nothing over a question", [...new Set(wrong)].join(" | "));
  });
}

async function top() {
  console.log("\n== the top of it, live and behind");
  await game({}, async (w) => {
    const spots = [["early", w.first + 14 * 60_000], ["end", w.last - 90_000]];
    const visits = spots.flatMap(([name, at]) => [0, ...nums("late", "12,101")].map((late) => ({ name, at, late }))).sort((a, b) => a.at + a.late * 60_000 - b.at - b.late * 60_000);
    await toMoment(w, visits[0].at);
    const b = await phone("alex", w);
    for (const v of visits) {
      await toMoment(w, v.at + v.late * 60_000);
      await watch(b, w, v.late ? v.at : null);
      await b.page.waitForTimeout(5000);
      for (const width of nums("width", "412,390,360")) {
        await b.page.setViewportSize({ width, height: HEIGHT });
        await b.page.waitForTimeout(500);
        const { wrong, says } = await touching(b.page);
        ok(!wrong.length, `${v.name}, ${v.late} min behind, at ${width}: ${says}`, wrong.join(", "));
        await b.page.screenshot({ path: path.join(OUT, `top-${v.name}-${v.late}-${width}.png`), clip: { x: 0, y: 0, width, height: 120 } });
      }
    }
  });
}

(async () => {
  try {
    if (ONLY.includes("look")) await look();
    if (ONLY.includes("top")) await top();
    if (ONLY.includes("whole")) await whole();
    if (ONLY.includes("pick")) await pick();
    if (ONLY.includes("again")) await again();
    if (ONLY.includes("tape")) await taped();
    if (ONLY.includes("sizes")) await sizes();
  } catch (e) {
    failed++;
    console.error(e);
  } finally {
    await appPool?.end?.().catch(() => {});
    await db.end().catch(() => {});
  }
  console.log(failed ? `\n${failed} FAILED` : "\nall as it should be");
  process.exit(failed ? 1 : 0);
})();
