// Dev-only: the mid-game calls walked as the people on a couch (docs/RELEASE-2.1.md): one recorded NFL game replayed on
// sport-live-fixture's stand-in league, several phones on it at once, and every break of the game visited.
//
//   whole     every call of the game with four phones on it: alex live, answering each; riley live, ignoring each; jordan, who's never
//             made a pick here, on a 667 phone, answering now and then; sam, who opens it at the half. For each phone at each break: that
//             it came, how long after the play, what it covers, that it went by itself, and at the end who's told what
//   both      two phones tap the two answers of one call in the same moment
//   tonight   a call tapped, straight to a show's Tonight (kept on the phone), and back
//   behind    sam 20 minutes behind on his own clock, at three breaks alex has answered live: every number the plate says is the number at
//             his moment, and nothing says how it went
//   later     the game over for hours, watched from its start on a clock of your own
//   points    the points (docs/design-round/calls-points.md) through the whole game: alex live, never touching what's on it; jordan on a 667
//             phone, the most there is every time; casey with points turned off; sam from the half, a 5 each time; then riley, 20 minutes behind, at every
//             break. Each phone's bank, and everyone's at that phone's moment, against this file's own sum
//   twelve    the same with twelve on the couch: the table, the end, and a graphic with eleven others' answers
//   rules     the route's own: more than there is, two phones at once, a changed answer, a moment behind, made-up odds, a result put right,
//             an answer to a break long gone from a phone that's had the game live since
//   others    a game of a sport that doesn't ask yet, baseball: nothing asks, nothing's read, the switch isn't there, no errors. (Basketball's and hockey's: check-sport-questions.js.)
//   cost      five minutes at real speed with one phone live: each of its reads, how often (--minutes=5)
//
//   BASE=http://localhost:3035 node scripts/dev-test/check-midgame-people.js [--only=whole,both,behind,later,others,cost]
//        [--game=<recording, from tests/fixtures/espn>] [--out=<dir>] [--minutes=5] [--calls=11,12: whole, only these]
// Needs the dev server (BASE) running this checkout and the local database. Rows are the fixture's own, removed after.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const { Pool } = require("pg");
const { open, api: signIn } = require("./browser");
const fixture = require("./new-fixture");
const live = require("./sport-live-fixture");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
const { questionsOf } = jiti("../../src/lib/sports/ask-pace.ts");
const { standingOf, viewOf } = jiti("../../src/lib/sports/call-view.ts");
const { sportOf } = jiti("../../src/lib/sports/index.ts");
const { shutsAt } = jiti("../../src/lib/sports/mid-judge.ts");

const { chipsOf, mostOf, usualOf, winOf } = jiti("../../src/lib/sports/call-points.ts");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const OUT = arg("out", ".ui-atlas/midgame/people");
const ONLY = arg("only", "whole,both,behind,later,others").split(",");
const GAME = arg("game", "nfl-401872958.json");
const CALLS = arg("calls", "") ? arg("calls", "").split(",").map(Number) : null;
const BASE = process.env.BASE || "http://localhost:3000";
fs.mkdirSync(OUT, { recursive: true });

let failed = 0;
const ok = (cond, what, more = "") => {
  console.log(`${cond ? "  ok  " : "  FAIL"} ${what}${more ? `  (${more})` : ""}`);
  if (!cond) failed++;
};
const db = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
const browsers = [];
async function phone(who, w, o = {}) {
  const b = await open({ user: fixture.username(who), pass: fixture.PASSWORD, width: 390, height: 844, headers: w.headers, ...o });
  // The game jumps on by minutes here, which the page takes for having been away: carry on, as somebody watching would be.
  const on = b.page.getByRole("button", { name: /carry on live/i });
  await b.page.addLocatorHandler(on, () => on.click());
  browsers.push(b);
  b.who = who;
  return b;
}
async function watch(b, w, clock = null) {
  const p = b.page;
  await db.query("DELETE FROM sports_places WHERE league = $1", [w.league]);
  await p.goto(`${BASE}/offline.html`, { waitUntil: "load" });
  await p.evaluate(([k, c]) => (c ? localStorage.setItem(k, JSON.stringify(c)) : localStorage.removeItem(k)), [`gys-sport-clock:${w.league}:${w.event}`, clock]);
  const to = `${BASE}/league/${w.league}/week?page=live&league=${encodeURIComponent(w.league)}&event=${w.event}${clock ? "" : "&go=live"}`;
  // (A dev server that's still making the page drops the first ask for it.)
  await p.goto(to, { waitUntil: "load", timeout: 90000 }).catch(async (e) => {
    if (!/ERR_ABORTED/.test(e.message)) throw e;
    await p.waitForTimeout(5000);
    await p.goto(to, { waitUntil: "load", timeout: 90000 });
  });
  const ready = p.locator("[data-sport-chat-input]");
  const pick = p.locator('[data-watch-other="live"]');
  await ready.or(pick).first().waitFor({ timeout: 90000 });
  if (!clock) {
    await pick.waitFor({ timeout: 6000 }).catch(() => {});
    if (await pick.count()) {
      await pick.click();
      await p.getByRole("button", { name: "Show it", exact: true }).click({ timeout: 4000 }).catch(() => {});
    }
  }
  await ready.waitFor({ timeout: 20000 });
  await handOff(b);
}
/** The mouse, off whatever it last tapped: a question's held for as long as there's one over it, and a phone has none. */
const handOff = (b) => b.page.mouse.move(2, 2);
const ASK = "[data-mid-ask]";
const text = (p, sel) => p.locator(sel).first().textContent({ timeout: 2500 }).then((x) => x.replace(/\s+/g, " ").trim(), () => "");
const there = (p, sel, timeout) => p.locator(sel).first().waitFor({ timeout }).then(() => true, () => false);
const goes = (p, sel, timeout) => p.locator(sel).first().waitFor({ state: "detached", timeout }).then(() => true, () => false);
const shot = (p, name) => p.screenshot({ path: path.join(OUT, `${name}.png`) });
/** The phones' own clocks, moved with the replay's: someone who opens a live game is asked by how long ago its break was. (And touched as they are: twenty minutes with nobody's thumb on it covers everything.) */
async function toMoment(w, at) {
  w.replay.set(at);
  w.skew = at - Date.now();
  for (const b of browsers) await b.page.evaluate((k) => (localStorage.setItem("zt-skew", String(k)), (window.__skew = k), window.dispatchEvent(new PointerEvent("pointerdown"))), w.skew).catch(() => {});
}
/** Before a kickoff a phone looks again as it's due, and it's the game's clock that's jumped here, not the phone's wait: past the one that's asked before it, they're opened again. */
async function begun(w, plan, n, phones) {
  if (!n || plan[n - 1].kind !== "football-opens") return;
  await toMoment(w, plan[n].at - 60_000);
  for (const b of phones) await watch(b, w);
}
async function onTheClock(b, w) {
  await b.page.context().addInitScript((k) => {
    let kept = null;
    try {
      kept = localStorage.getItem("zt-skew");
    } catch {}
    window.__skew = kept == null ? k : Number(kept);
    const Real = Date;
    const now = () => Real.now() + window.__skew;
    window.Date = new Proxy(Real, { construct: (T, a) => (a.length ? new T(...a) : new T(now())), apply: () => new Real(now()).toString(), get: (T, k2) => (k2 === "now" ? now : Reflect.get(T, k2)) });
  }, w.skew);
  return b;
}
/** The one that's asked as the half ends. (Nothing settles it till they're back, so it's up its whole minute.) */
const atHalf = (plays, x) => plays.find((p) => p.id === x.id)?.kind === "end-of-half";
/** What the plate lies over that it shouldn't: the score, the field, your games' row, the input, the seam's buttons. */
const covers = (p) =>
  p.evaluate(() => {
    const el = document.querySelector("[data-mid-plate] > div");
    const all = el?.getBoundingClientRect();
    // As much of it as its place lets out from behind the field.
    const plate = all ? { left: all.left, right: all.right, bottom: all.bottom, top: Math.max(all.top, el.closest("[data-mid-place]").getBoundingClientRect().top), height: all.height } : null;
    if (!plate) return { row: !!document.querySelector("[data-mid-row] [data-mid-ask]"), over: [] };
    const over = [];
    for (const sel of ["[data-sport-top]", "[data-wa-overview]", "[data-wa-row]", "[data-wa-chip]", "[data-sport-chat-input]", "[data-sport-chat-send]"])
      for (const el of document.querySelectorAll(sel)) {
        const r = el.getBoundingClientRect();
        if (r.width && r.height && r.left < plate.right - 1 && r.right > plate.left + 1 && r.top < plate.bottom - 1 && r.bottom > plate.top + 1) over.push(sel);
      }
    const chat = document.querySelector("[data-sport-chat]").getBoundingClientRect();
    return { row: false, over: [...new Set(over)], h: Math.round(plate.height), share: Math.round((100 * (plate.bottom - chat.top)) / chat.height), wide: plate.right <= innerWidth };
  });

async function planOf(w, reader) {
  const read = (await reader.call("GET", `/api/sports/matchup?league=${encodeURIComponent(w.league)}&event=${w.event}&away=${w.away.id}&home=${w.home.id}`)).body;
  const s = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "..", "tests", "fixtures", "espn", GAME), "utf8"));
  const sport = sportOf("football/nfl");
  const plays = sport.timeline(s).filter((x) => !x.final);
  const people = sport.readBox(s).people;
  const sides = [w.away, w.home].map((t) => ({ id: t.id, short: t.short, abbr: t.abbreviation }));
  const pc = s.pickcenter?.[0];
  const plan = questionsOf({ league: w.league, plays, sides, total: read?.line?.total ?? pc?.overUnder ?? null, homeBy: pc?.spread != null ? -pc.spread : null, projections: read?.players ?? [], people: Object.values(people), injuries: [], calls: [], starts: Date.parse(s.header.competitions[0].date) });
  const settles = (x) => {
    for (let i = plays.findIndex((p) => p.id === x.id); i < plays.length; i++) {
      const v = standingOf(x.make, plays.slice(0, i + 1), false);
      // (The recording says where a play began and not where it ended, so how far one got is known as the next is run.)
      if (v.answer) return { at: Date.parse(plays[x.kind === "football-line" ? Math.min(i + 1, plays.length - 1) : i].at), answer: v.answer };
    }
    return { at: w.last + 60_000, answer: standingOf(x.make, plays, true).answer };
  };
  return { plan, plays, sides, people, settles };
}

async function football(o, run) {
  const w = await live.up(db, { into: 20, speed: 1, seasons: ["slate"], game: GAME, ...o });
  w.replay.pause();
  try {
    const reader = await signIn({ user: fixture.username("alex"), pass: fixture.PASSWORD, headers: w.headers });
    await run(w, { reader, ...(await planOf(w, reader)) });
  } finally {
    for (const b of browsers.splice(0)) {
      const e = b.errors.filter((x) => !/404|headshot|Failed to load resource/.test(x));
      ok(!e.length, `${b.who}'s page had no errors`, e.slice(0, 2).join(" | ").slice(0, 300));
      await b.close().catch(() => {});
    }
    await live.down(db, w);
  }
}

const answersIn = async (w) =>
  (
    await db.query(
      `SELECT c.play, (SELECT json_object_agg(COALESCE(u.username, a.who), a.answer) FROM midgame_call_answers a LEFT JOIN "user" u ON u.id = a.user_id WHERE a.call_id = c.id) AS said
         FROM midgame_calls c WHERE c.couch_id = $1 ORDER BY c.at`,
      [w.couchId]
    )
  ).rows;

async function whole() {
  console.log("\n== the whole game, four phones");
  await football({}, async (w, { plan, plays, settles, reader }) => {
    await reader.call("POST", `/api/sports/watching?couch=${w.couchId}`, { league: w.league, game: w.event, on: true });
    await toMoment(w, plan[CALLS ? Math.min(...CALLS) - 1 : 0].at - 90_000);
    const [alex, riley, jordan] = [await onTheClock(await phone("alex", w), w), await onTheClock(await phone("riley", w), w), await onTheClock(await phone("jordan", w, { height: 667 }), w)];
    for (const b of [alex, riley, jordan]) await watch(b, w);
    console.log(`       jordan's games' row there: ${await jordan.page.locator("[data-wa-row]").count()} | chat ${await jordan.page.locator("[data-sport-chat]").evaluate((e) => e.clientHeight)} px`);
    let sam = null;
    const here = () => [alex, riley, jordan, sam].filter(Boolean);
    const came = Object.fromEntries(["alex", "riley", "jordan", "sam"].map((k) => [k, 0]));
    const wrong = [];
    for (const [n, x] of plan.entries()) {
      if (CALLS && !CALLS.includes(n + 1)) continue;
      const nn = String(n + 1).padStart(2, "0");
      await begun(w, plan, n, here());
      if (n && atHalf(plays, plan[n - 1])) for (const b of here()) await goes(b.page, ASK, 70_000);
      await toMoment(w, x.at - 12_000);
      for (const b of here()) await handOff(b);
      await alex.page.waitForTimeout(7500);
      for (const b of here()) if (await b.page.locator(`${ASK}[data-mid-phase="ask"]`).count()) wrong.push(`${b.who} asked before the break at ${n + 1}`);
      await toMoment(w, x.at + 1000);
      if (atHalf(plays, x)) {
        // Sam opens it a minute and a half into the half.
        await toMoment(w, x.at + 90_000);
        sam = await onTheClock(await phone("sam", w), w);
        await watch(sam, w).catch((e) => wrong.push(`sam couldn't open it: ${e.message.slice(0, 80)}`));
      }
      const t0 = Date.now();
      const got = await Promise.all(here().map(async (b) => ({ b, on: await there(b.page, `${ASK}[data-mid-phase="ask"]`, b.who === "sam" ? 60000 : 28000), ms: Date.now() - t0, c: await b.page.waitForTimeout(700).then(() => covers(b.page)) })));
      const line = [];
      for (const { b, on, ms, c } of got) {
        if (on) came[b.who]++;
        else wrong.push(`${b.who} wasn't asked at ${n + 1}`);
        if (on && (c.over.length || c.wide === false)) wrong.push(`${b.who} at ${n + 1} covers ${c.over}${c.wide ? "" : " past the edge"}`);
        line.push(`${b.who} ${on ? `${Math.round(ms / 1000)}s ${c.row ? "row" : `${c.h}px ${c.share}%`}` : "NOT ASKED"}`);
      }
      console.log(`  ${nn} ${x.kind.padEnd(9)} ${x.text}\n       ${line.join(" · ")}`);
      await alex.page.waitForTimeout(500);
      for (const b of here()) await shot(b.page, `whole-${nn}-${b.who}`);
      // Alex answers each, the first and the second in turn; jordan two in four; sam his first.
      const tap = (b, k) =>
        b.page
          .locator(`[data-mid-answer]`)
          .nth(k)
          .click({ timeout: 4000 })
          .catch((e) => wrong.push(`${b.who} couldn't tap at ${n + 1}: ${e.message.split("\n")[0]}`));
      const taps = [tap(alex, n % 2)];
      if (n % 4 === 1 || n % 4 === 2) taps.push(tap(jordan, 1));
      if (sam && atHalf(plays, x)) taps.push(tap(sam, 0));
      await Promise.all(taps);
      if (n % 4 === 1 || n % 4 === 2 || atHalf(plays, x)) {
        await alex.page.waitForTimeout(900);
        await shot(jordan.page, `whole-${nn}a-jordan`);
        await alex.page.waitForTimeout(2300);
        for (const b of here()) await shot(b.page, `whole-${nn}b-${b.who}`);
      } else await alex.page.waitForTimeout(2600);
      // Left alone, all its time: a minute of it.
      if (n % 3 === 2 && !(await goes(riley.page, `${ASK}[data-mid-phase="ask"]`, 65000))) wrong.push(`riley's stayed at ${n + 1}`);
      // What shuts it is there, as the app has it: whatever's still asking goes at once. (One that nothing shuts before the next break goes as its minute does.)
      const opens = plays.find((p, k) => shutsAt({ play: x.id, at: x.at, make: x.make }, plays.slice(0, k + 1), w.league) != null);
      const next = plan[n + 1]?.at ?? w.last;
      const soon = !!opens && Date.parse(opens.at) + 1500 < next - 40_000;
      await toMoment(w, soon ? Date.parse(opens.at) + 1500 : Math.max(Date.now() + w.skew, next - 75_000));
      const from = Date.now();
      const left = await Promise.all(here().map(async (b) => ({ b, was: await b.page.locator(`${ASK}[data-mid-phase="ask"]`).count(), off: await goes(b.page, `${ASK}[data-mid-phase="ask"]`, soon ? 35_000 : 65_000), ms: Date.now() - from })));
      for (const { b, off } of left) if (!off) wrong.push(`${b.who}'s still asking after ${soon ? "the play that shuts it" : "its minute"} at ${n + 1}`);
      for (const { b, off } of left) if (!off) console.log(`       ${b.who}: ${await text(b.page, "[data-mid-ask]")} | the mouse on it: ${await b.page.evaluate(() => !!document.querySelector("[data-mid-plate] > div:hover"))} | asked ${await b.page.evaluate(() => Object.entries(localStorage).filter(([k]) => /midgame|mid-|:up$/.test(k)).map(([k, v]) => `${k.slice(-28)} ${v.slice(-260)}`).join(" ; "))} | the play ${opens?.id} ${opens?.kind} ${opens?.at}, now ${new Date(Date.now() + w.skew).toISOString()}`);
      if (left.some((x) => x.was)) console.log(`       gone after ${soon ? "the play that shuts it" : "its minute"}: ${left.filter((x) => x.was).map((x) => `${x.b.who} ${Math.round(x.ms / 1000)}s`).join(" · ")}`);
      // On to where it settles, if that's before the next break, to see how it's told.
      const end = settles(x);
      if (end.at < (plan[n + 1]?.at ?? w.last) - 30_000) {
        await toMoment(w, end.at + 1500);
        if (args.includes("--trace"))
          for (let k = 0; k < 20; k++) {
            console.log(`       ${k * 2}s ${await alex.page.evaluate(() => JSON.stringify({ score: document.querySelector("[data-sport-score]")?.textContent ?? document.querySelector("[data-sport-top]")?.textContent.slice(0, 0), chip: document.querySelector('[data-wa-chip="calls"]')?.textContent, mark: !!document.querySelector("[data-mid-chip]"), result: !!document.querySelector("[data-mid-result]"), plate: !!document.querySelector("[data-mid-plate]"), told: Object.entries(localStorage).filter(([k2]) => /:told/.test(k2)).map((x) => x[1]).join()}))}`);
            await alex.page.waitForTimeout(2000);
          }
        if (!(await there(alex.page, "[data-mid-result]", 25000))) {
          await shot(alex.page, `whole-${nn}c-alex-untold`);
          wrong.push(`alex wasn't told how ${n + 1} went`);
        } else {
          await alex.page.waitForTimeout(500);
          await shot(alex.page, `whole-${nn}c-alex`);
          console.log(`       told: ${await text(alex.page, "[data-mid-result]")}`);
        }
        if (await riley.page.locator("[data-mid-result]").count()) wrong.push(`riley, who ignored it, was told how ${n + 1} went`);
        await goes(alex.page, "[data-mid-result]", 8000);
      }
    }
    console.log(`       asked: ${JSON.stringify(came)} of ${plan.length}`);
    await toMoment(w, w.last + 70_000);
    // (Looked for as anybody would: past "Welcome back", which the jump brings.)
    for (const b of here()) await there(b.page, "[data-mid-tally], [data-call-tally]", 20000);
    for (const b of here()) {
      console.log(`       ${b.who} at the end: ${(await text(b.page, "[data-mid-tally], [data-call-tally]")) || "nothing of calls"}`);
      await shot(b.page, `whole-end-${b.who}`);
    }
    await alex.page.waitForTimeout(12000);
    for (const b of here()) await shot(b.page, `whole-endb-${b.who}`);
    const said = await answersIn(w);
    ok(said.length === (CALLS ?? plan).length && said.every((c) => c.said[fixture.username("alex")]), "one call a break, alex's answer in each", `${said.length} of ${plan.length}`);
    ok(said.every((c) => !c.said[fixture.username("riley")]), "riley answered none");
    ok(!wrong.length, "it came at each break to each of them, covered nothing and went", wrong.join(" | "));
  });
}

async function both() {
  console.log("\n== two answers in the same moment");
  await football({}, async (w, { plan }) => {
    const x = plan[2];
    w.replay.set(x.at - 60_000);
    const [a, r] = [await phone("alex", w), await phone("riley", w)];
    for (const b of [a, r]) await watch(b, w);
    w.replay.set(x.at - 12_000);
    await a.page.waitForTimeout(7000);
    w.replay.set(x.at + 1000);
    await Promise.all([a, r].map((b) => there(b.page, ASK, 30000)));
    await Promise.all([a.page.locator(`${ASK} [data-mid-answer]`).nth(0).click(), r.page.locator(`${ASK} [data-mid-answer]`).nth(1).click()]);
    await Promise.all([a, r].map((b) => there(b.page, '[data-mid-phase="said"]', 9000)));
    await a.page.waitForTimeout(500);
    await shot(a.page, "both-alex");
    await shot(r.page, "both-riley");
    console.log(`       alex sees: ${await text(a.page, ASK)}\n       riley sees: ${await text(r.page, ASK)}`);
    const said = await answersIn(w);
    ok(said.length === 1 && Object.keys(said[0].said).filter((k) => !k.startsWith("bot:")).length === 2, "one call, both answers", JSON.stringify(said));
    await a.page.waitForTimeout(8000);
    for (const b of [a, r]) {
      await b.page.locator('[data-wa-chip="calls"]:not([aria-selected="true"])').click({ timeout: 3000 }).catch(() => {});
      await b.page.waitForTimeout(600);
    }
    await shot(a.page, "both-alex-row");
    await shot(r.page, "both-riley-row");
    console.log(`       rows: ${await text(a.page, "[data-mid-row]")} | ${await text(r.page, "[data-mid-row]")}`);
  });
}

async function behind() {
  console.log("\n== twenty minutes behind");
  await football({}, async (w, { plan, plays, sides, people, settles }) => {
    const alex = await signIn({ user: fixture.username("alex"), pass: fixture.PASSWORD, headers: w.headers });
    const asSam = await signIn({ user: fixture.username("sam"), pass: fixture.PASSWORD, headers: w.headers });
    const sam = await phone("sam", w);
    for (const x of [plan[1], plan[2], plan[4]]) {
      w.replay.set(x.at + 5000);
      await alex.call("POST", `/api/sports/midgame?couch=${w.couchId}`, { v: 2, league: w.league, event: w.event, play: x.id, at: x.at, make: x.make, answer: Object.keys(x.odds)[0], moment: x.at + 9000 });
      w.replay.set(x.at + 20 * 60_000);
      await watch(sam, w, { mode: "synced", at: x.at - 6000, wall: Date.now(), running: true });
      const on = await there(sam.page, `${ASK}[data-mid-phase="ask"]`, 45000);
      const v = viewOf(x.make, x.at, plays, sides, people, w.league);
      const has = await text(sam.page, ASK);
      ok(on && has.includes(v.lead), "asked at his moment, with the numbers of his moment", `${has} | want "${v.lead}"`);
      // (A phone's first two calls say what a miss costs there instead.)
      ok(/alex( has answered|.s in)|gone if it/i.test(has), "...that alex has answered, not what", (/\w+( has answered[^.]*|.s in)/.exec(has) ?? [""])[0]);
      await sam.page.waitForTimeout(500);
      await shot(sam.page, `behind-${x.kind}`);
      const done = settles(x).at <= x.at + 20 * 60_000;
      const { body } = await asSam.call("GET", `/api/sports/midgame?couch=${w.couchId}&league=${encodeURIComponent(w.league)}&event=${w.event}&v=2&at=${x.at + 10_000}`);
      const mine = body.calls.find((c) => c.play === x.id);
      ok(mine.came === null && mine.answers === null, `the server holds how it went${done ? " (it's settled live)" : ""}`);
      await sam.page.locator(`${ASK} [data-mid-answer]`).nth(1).click();
      await sam.page.waitForTimeout(3300);
      await shot(sam.page, `behind-${x.kind}-said`);
      await sam.page.waitForTimeout(6000);
      ok(!/You called it|Not this time/.test(await sam.page.locator("body").innerText()), "...and nothing on his screen says how it went");
    }
  });
}

async function later() {
  console.log("\n== the game over, watched later from the start");
  await football({ over: 240 }, async (w, { plan, settles }) => {
    const b = await phone("riley", w);
    const p = b.page;
    for (const x of [plan[0], plan[3]]) {
      await watch(b, w, { mode: "synced", at: x.at - 6000, wall: Date.now(), running: true });
      ok(await there(p, `${ASK}[data-mid-phase="ask"]`, 45000), "asked at its break", await text(p, ASK));
      // (His clock's his account's once the game's been read, which a busy dev server takes its time over; till then an answer's taken as one from live, and that closed hours ago.)
      for (let i = 0; i < 40 && !(await db.query("SELECT 1 FROM sports_places WHERE league = $1", [w.league])).rowCount; i++) await p.waitForTimeout(500);
      await shot(p, `later-${x.kind}`);
      await p.locator(`${ASK} [data-mid-answer]`).nth(1).click();
      await there(p, '[data-mid-phase="said"]', 9000);
      await p.waitForTimeout(400);
      await shot(p, `later-${x.kind}-said`);
      ok(/Ada|Max/.test(await p.locator(ASK).first().innerHTML().catch(() => "")), "...alone, the computer players answer too", await text(p, ASK));
      await p.waitForTimeout(3000);
    }
    await watch(b, w, { mode: "synced", at: settles(plan[3]).at - 4000, wall: Date.now(), running: true });
    ok(await there(p, "[data-mid-result]", 40000), "told how it went on getting there", await text(p, "[data-mid-result]"));
    await shot(p, "later-told");
    await watch(b, w, { mode: "synced", at: w.last - 5000, wall: Date.now(), running: true });
    ok(await there(p, "[data-mid-tally]", 60000), "at the end, the count", await text(p, "[data-mid-tally]"));
    await p.waitForTimeout(400);
    await shot(p, "later-end");
    // Opened by someone else, once it's over: nothing asks.
    const c = await phone("jordan", w);
    await c.page.goto(`${BASE}/league/${w.league}/week?page=live&league=${encodeURIComponent(w.league)}&event=${w.event}`, { waitUntil: "load" });
    await c.page.waitForTimeout(12000);
    ok((await c.page.locator("[data-mid-plate]").count()) === 0, "opened afresh when it's over: nothing asks", await text(c.page, "[data-sport-where]"));
    await shot(c.page, "later-fresh");
  });
}

// ---- the points ----

/** Each call's own row, everyone's answers and what they put on them, by username or a computer player's name. */
const betsIn = async (w) =>
  (
    await db.query(
      `SELECT c.play, c.make, (SELECT json_object_agg(COALESCE(u.username, a.who), json_build_object('answer', a.answer, 'bet', a.bet)) FROM midgame_call_answers a LEFT JOIN "user" u ON u.id = a.user_id WHERE a.call_id = c.id) AS said
         FROM midgame_calls c WHERE c.couch_id = $1 ORDER BY c.at`,
      [w.couchId]
    )
  ).rows;
/** What someone has at a moment of the game, added up here apart from the app: 200, and each bet settled by then. */
function sumOf(bets, plan, settles, who, moment) {
  let bank = 200;
  for (const c of bets) {
    const a = c.said?.[who];
    // By the question that was asked: the phone's own (its season's numbers are its own), and not always the one this file would have at that break (2026-12-27: Purdy to 200, and McBride or
    // McCaffrey, both at the end of the 1st).
    const end = settles({ id: c.play, make: c.make });
    if (!a?.bet || end.at > moment || end.answer === "off") continue;
    const pc = c.make.odds[a.answer];
    bank += a.answer === end.answer ? Math.round((a.bet * (100 - pc)) / pc) : -a.bet;
  }
  return bank;
}
const bankOn = (p) => p.locator("[data-mid-bank]").first().getAttribute("data-mid-bank", { timeout: 4000 }).then(Number, () => null);
/** The sizes, wherever this phone has them: under the answers, or in the Calls chip's place over the row. */
const STAKE = "[data-mid-stake]";
const stakeOn = (p) => p.locator(STAKE).first().getAttribute("data-mid-stake", { timeout: 2500 }).then(Number, () => null);
/** So much in hand, a chip at a time, or as much as there's room for. */
async function sizeTo(p, want) {
  const has = await p.locator("[data-mid-size]").evaluateAll((els) => els.map((e) => Number(e.dataset.midSize)).sort((a, b) => b - a));
  let left = want;
  for (const n of has) for (; left >= n; left -= n) (await p.locator(`[data-mid-size="${n}"]:not([disabled])`).click({ timeout: 1500 }).catch(() => {}), await p.waitForTimeout(350));
  return stakeOn(p);
}

async function points() {
  console.log("\n== the points, a whole game");
  await football({}, async (w, { plan, plays, settles }) => {
    const casey = (await db.query('SELECT id FROM "user" WHERE username = $1', [fixture.username("casey")])).rows[0].id;
    await db.query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'member') ON CONFLICT DO NOTHING", [w.couchId, casey]);
    await toMoment(w, plan[CALLS ? Math.min(...CALLS) - 1 : 0].at - 90_000);
    const [alex, jordan, off] = [await onTheClock(await phone("alex", w), w), await onTheClock(await phone("jordan", w, { height: 667 }), w), await onTheClock(await phone("casey", w), w)];
    await off.page.context().addInitScript(() => { try { localStorage.setItem("gys-call-points", "off"); } catch {} });
    for (const b of [alex, jordan, off]) await watch(b, w);
    const wrong = [];
    ok((await bankOn(alex.page)) === 200, "200 before anything's asked, on the Calls chip");
    ok(!(await off.page.locator("[data-mid-bank]").count()), "casey, with points off, has no bank");
    let sam = null;
    let outAt = null;
    for (const [n, x] of plan.entries()) {
      if (CALLS && !CALLS.includes(n + 1)) continue;
      const nn = String(n + 1).padStart(2, "0");
      await begun(w, plan, n, [alex, jordan, off]);
      if (n && atHalf(plays, plan[n - 1])) for (const b of [alex, jordan, off, sam].filter(Boolean)) await goes(b.page, ASK, 70_000);
      await toMoment(w, x.at - 12_000);
      await alex.page.waitForTimeout(7500);
      await toMoment(w, x.at + 1000);
      if (atHalf(plays, x)) {
        sam = await onTheClock(await phone("sam", w), w);
        await toMoment(w, x.at + 60_000);
        await watch(sam, w);
        await there(sam.page, "[data-mid-bank], [data-mid-stake]", 30000);
        const b = await bankOn(sam.page);
        // With no game of his own here there's no chip for it till he's answered.
        if (b !== 200 && (b != null || (await sam.page.locator('[data-wa-chip="calls"]').count()))) wrong.push(`sam at the half has ${b}`);
      }
      const here = [alex, jordan, off, sam].filter(Boolean);
      const on = await Promise.all(here.map((b) => there(b.page, `${ASK}[data-mid-phase="ask"]`, 40000)));
      here.forEach((b, i) => on[i] || wrong.push(`${b.who} wasn't asked at ${n + 1}`));
      await alex.page.waitForTimeout(600);
      for (const b of here) await shot(b.page, `points-${nn}-${b.who}`);
      // Every answer says what it would win with what's on it.
      for (const b of here) {
        const put = await stakeOn(b.page);
        for (const el of await b.page.locator(`${ASK} [data-mid-odds]`).all()) {
          const [pc, wins] = [Number(await el.getAttribute("data-mid-odds")), await el.getAttribute("data-mid-wins")];
          if (put ? Number(wins) !== winOf(put, pc) : wins != null) wrong.push(`${b.who} at ${n + 1}: ${put} at ${pc}% says ${wins}`);
        }
      }
      if ((await stakeOn(alex.page)) !== usualOf(x.make)) wrong.push(`alex's starts at ${await stakeOn(alex.page)} at ${n + 1}`);
      if (await off.page.locator(STAKE).count()) wrong.push("casey has something to bet");
      const before = await stakeOn(jordan.page);
      if (before == null && outAt == null) {
        outAt = n + 1;
        console.log(`       jordan's out at ${n + 1}: "${await text(jordan.page, ASK)}"`);
      }
      if (before != null) await sizeTo(jordan.page, mostOf(x.make));
      if (sam) await sizeTo(sam.page, chipsOf(x.make)[0]);
      await shot(jordan.page, `points-${nn}-jordan-all`);
      const tap = (b, k) => b.page.locator(`[data-mid-answer]`).nth(k).click({ timeout: 4000 }).catch((e) => wrong.push(`${b.who} couldn't tap at ${n + 1}: ${e.message.split("\n")[0]}`));
      await Promise.all([tap(alex, n % 2), tap(jordan, (n + 1) % 2), tap(off, 0), ...(sam ? [tap(sam, 0)] : [])]);
      await alex.page.waitForTimeout(3900);
      for (const b of here) await shot(b.page, `points-${nn}b-${b.who}`);
      const opens = plays.slice(plays.findIndex((p) => p.id === x.id) + 1).find((p) => !/^end|timeout|warning/.test(p.kind) && Date.parse(p.at) > x.at);
      await toMoment(w, Date.parse(opens.at) + 1500);
      await alex.page.waitForTimeout(2500);
      const next = plan[n + 1]?.at ?? w.last + 70_000;
      const end = settles(x);
      if (end.at < next - 30_000) {
        await toMoment(w, end.at + 1500);
        if (await there(alex.page, "[data-mid-result]", 25000)) {
          await alex.page.waitForTimeout(300);
          const [told, was] = [await text(alex.page, "[data-mid-result]"), await bankOn(alex.page)];
          await shot(alex.page, `points-${nn}c-alex`);
          await shot(jordan.page, `points-${nn}c-jordan`);
          await alex.page.waitForTimeout(2200);
          await shot(alex.page, `points-${nn}d-alex`);
          console.log(`       told: ${told} | his bank ${was} then ${await bankOn(alex.page)}`);
        } else wrong.push(`alex wasn't told how ${n + 1} went`);
        await alex.page.waitForTimeout(3500);
      }
      // Everything settled by now: each one's bank, against the sum.
      const bets = await betsIn(w);
      const now = Date.now() + w.skew;
      const line = [];
      // (The last is known as the game ends, a long way on: "Welcome back" is over the page, and the table at the end has the sum.)
      for (const b of n === plan.length - 1 ? [] : here.filter((y) => y !== off)) {
        const want = sumOf(bets, plan, settles, fixture.username(b.who), now - 9000);
        // A result still to be told isn't in the bank yet: one's told at a time.
        let has = await bankOn(b.page);
        for (let k = 0; k < 14 && has !== want; k++) has = (await b.page.waitForTimeout(1000), await bankOn(b.page));
        line.push(`${b.who} ${has}`);
        if (has !== want) wrong.push(`${b.who} after ${n + 1}: ${has}, not ${want}`), await shot(b.page, `points-${nn}-wrong-${b.who}`);
      }
      console.log(`  ${nn} ${x.text}  ${Object.values(x.odds).join("/")}\n       ${line.join(" · ")}`);
    }
    await toMoment(w, w.last + 70_000);
    await there(alex.page, "[data-mid-tally]", 40000);
    await alex.page.waitForTimeout(500);
    await there(off.page, "[data-mid-tally]", 15000);
    const offEnd = await text(off.page, "[data-mid-tally]");
    for (const b of [alex, jordan, off, sam].filter(Boolean)) {
      await shot(b.page, `points-end-${b.who}`);
      console.log(`       ${b.who} at the end: ${await text(b.page, "[data-mid-tally]")}`);
    }
    ok(/Right calls tonight/.test(offEnd), "casey's end is right calls, no points", offEnd);
    const bets = await betsIn(w);
    const ends = Object.fromEntries(["alex", "jordan", ...(sam ? ["sam"] : [])].map((k) => [k, sumOf(bets, plan, settles, fixture.username(k), Infinity)]));
    await alex.page.locator("[data-mid-tally]").click().catch(() => {});
    await alex.page.waitForTimeout(1500);
    await shot(alex.page, "points-end-alex-open");
    const table = await alex.page.locator("[data-mid-table]").first().innerText().catch(() => "");
    ok(Object.values(ends).every((v) => table.includes(String(v))), "the table at the end is the sum", `${JSON.stringify(ends)} | ${table.replace(/\s+/g, " ")}`);
    ok(bets.every((c) => c.said[fixture.username("casey")]?.bet == null), "casey's answers carry no points");
    ok(bets.every((c) => Object.values(c.said).every((a) => a.bet == null || a.bet >= 0)), "no bet under nothing");
    ok(!wrong.length, "every bank, every win and every stake as it should be", wrong.join(" | "));
    for (const b of browsers.splice(0)) await b.close().catch(() => {});

    console.log("\n   riley, twenty minutes behind, at every break");
    const late = [];
    const riley = await phone("riley", w);
    for (const [n, x] of plan.entries()) {
      if (CALLS && !CALLS.includes(n + 1)) continue;
      w.replay.set(Math.min(x.at + 20 * 60_000, w.last + 60_000));
      await watch(riley, w, { mode: "synced", at: x.at - 5000, wall: Date.now(), running: true });
      if (!(await there(riley.page, `${ASK}[data-mid-phase="ask"]`, 45000))) {
        late.push(`not asked at ${n + 1}`);
        continue;
      }
      await riley.page.waitForTimeout(4500);
      const [has, want] = [await bankOn(riley.page), sumOf(await betsIn(w), plan, settles, fixture.username("riley"), x.at)];
      // No game of her own here: the chip comes with her first answer.
      if (has !== want && !(has == null && want === 200)) late.push(`at ${n + 1} hers is ${has}, not ${want}`);
      await riley.page.locator('[data-wa-chip="calls"]:not([aria-selected="true"])').click({ timeout: 800 }).catch(() => {});
      await riley.page.waitForTimeout(300);
      await shot(riley.page, `points-behind-${String(n + 1).padStart(2, "0")}`);
      // Everyone's, at her moment: her row's line has the first three.
      const bets2 = await betsIn(w);
      const row = await riley.page.locator('[data-wa-row="calls"]').first().innerText({ timeout: 2500 }).catch(() => "");
      const then = ["alex", "jordan", "sam"].map((k) => sumOf(bets2, plan, settles, fixture.username(k), x.at));
      const past = ["alex", "jordan", "sam"].map((k) => sumOf(bets2, plan, settles, fixture.username(k), Infinity));
      const shown = [...row.matchAll(/(?:zt_nd_\w+|You)\s+(\d+)/g)].map((m) => Number(m[1]));
      if (shown.length > 1 && !shown.every((v) => [has, ...then].includes(v))) late.push(`at ${n + 1} the table says ${shown}, at her moment ${then}, in the end ${past}`);
      if (n % 2) await sizeTo(riley.page, 40);
      await riley.page.locator(`${ASK} [data-mid-answer]`).nth(n % 2).click({ timeout: 4000 }).catch((e) => late.push(`couldn't tap at ${n + 1}: ${e.message.split("\n")[0]}`));
      await there(riley.page, '[data-mid-phase="said"]', 9000);
      await riley.page.waitForTimeout(300);
      await shot(riley.page, `points-behind-${String(n + 1).padStart(2, "0")}b`);
    }
    ok(!late.length, "her bank and everyone's are her moment's", late.join(" | "));
  });
}

const MANY = ["Marguerite", "Tom", "Priya", "Bo", "Lena", "Oskar", "Dee", "Christopher"];
async function twelve() {
  console.log("\n== twelve on the couch");
  const ids = MANY.map((m) => `zt-nd-many-${m.toLowerCase()}`);
  const gone = () => db.query('DELETE FROM "user" WHERE id = ANY($1)', [ids]);
  await gone();
  try {
    await football({ over: 5 }, async (w, { plan, settles }) => {
      for (const [i, m] of MANY.entries()) {
        await db.query(`INSERT INTO "user" (id, name, email, username, "emailVerified", "createdAt", "updatedAt") VALUES ($1, $2, $3, $4, true, now(), now())`, [ids[i], m, `${ids[i]}@example.invalid`, `zt_nd_many${i}`]);
        await db.query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'member')", [w.couchId, ids[i]]);
      }
      const four = (await db.query('SELECT id FROM "user" WHERE username = ANY($1)', [["alex", "riley", "jordan", "sam"].map(fixture.username)])).rows.map((r) => r.id);
      // Everyone's nights but alex's last three: each their own way, never more than 200 between them all.
      const left = Object.fromEntries([...four, ...ids].map((k) => [k, 200]));
      for (const [n, x] of plan.entries()) {
        const { rows } = await db.query("INSERT INTO midgame_calls (couch_id, league, event_id, play, at, make) VALUES ($1, $2, $3, $4, to_timestamp($5::float8 / 1000), $6) RETURNING id", [w.couchId, w.league, w.event, x.id, x.at, JSON.stringify(x.make)]);
        for (const [i, k] of [...four, ...ids].entries()) {
          if ((i * 7 + n) % 5 === 4 || (i === 0 && n >= plan.length - 3)) continue;
          const answer = Object.keys(x.odds)[(i + n + (i >> 1)) % 2];
          const bet = Math.min(left[k], [20, 20, 40, 20, 10][(i + n) % 5]);
          await db.query("INSERT INTO midgame_call_answers (call_id, who, user_id, answer, moment, bet) VALUES ($1, $2, $2, $3, to_timestamp($4::float8 / 1000), $5)", [rows[0].id, k, answer, x.at + 9000 + i, bet]);
          left[k] -= bet;
        }
      }
      for (const height of [844, 667]) {
        const b = await phone("alex", w, { height });
        const p = b.page;
        const x = plan.at(-2);
        await watch(b, w, { mode: "synced", at: x.at - 5000, wall: Date.now(), running: true });
        ok(await there(p, `${ASK}[data-mid-phase="ask"]`, 45000), `asked at ${height}`);
        await p.waitForTimeout(500);
        await shot(p, `twelve-${height}-ask`);
        // Your place on the chip (over the row it's what's on it), as the sum has everyone's at that moment.
        if (height === 844) {
          await p.waitForTimeout(5500);
          const bets = await betsIn(w);
          const everyone = [...new Set(bets.flatMap((k) => Object.keys(k.said ?? {})))].map((k) => [k, sumOf(bets, plan, settles, k, x.at)]);
          const me = everyone.find(([k]) => k === fixture.username("alex"))[1];
          const ahead = everyone.filter(([, n]) => n > me).length;
          const chip = await text(p, '[data-wa-chip="calls"]');
          // (Your 200 and your place are two things beside each other: read apart, or 114 and 12th are 11412th.)
          const [bank, place] = await p.locator("[data-mid-bank]").first().evaluate((b) => [Number(b.dataset.midBank), parseInt(b.nextElementSibling?.textContent ?? "", 10)]).catch(() => []);
          ok(place >= ahead + 1 && bank === me, "your place and your bank at that moment", `${chip}; ${ahead} ahead of ${me}: ${everyone.map(([k, n]) => `${k.replace("zt_nd_", "")} ${n}`).join(", ")}`);
        }
        await p.locator("[data-mid-answer]").first().click();
        await there(p, '[data-mid-phase="said"]', 9000);
        await p.waitForTimeout(500);
        await shot(p, `twelve-${height}-said`);
        await db.query("DELETE FROM midgame_call_answers WHERE who = $1 AND call_id = (SELECT id FROM midgame_calls WHERE couch_id = $2 AND play = $3)", [four[0], w.couchId, x.id]);
        await watch(b, w, { mode: "synced", at: w.last - 5000, wall: Date.now(), running: true });
        ok(await there(p, "[data-mid-tally]", 60000), `the end at ${height}`, await text(p, "[data-mid-tally]"));
        await p.waitForTimeout(500);
        await shot(p, `twelve-${height}-end`);
        await p.locator("[data-mid-tally]").click();
        await p.waitForTimeout(1500);
        await shot(p, `twelve-${height}-table`);
        const all = p.locator("[data-mid-table-all]").first();
        ok(/All 12/.test(await all.textContent({ timeout: 4000 }).catch(() => "")), "the first five, and all twelve a tap away");
        await all.click().catch(() => {});
        await p.waitForTimeout(500);
        const rows = await p.locator("[data-mid-table] li").evaluateAll((els) => els.map((el) => Number(el.lastElementChild.textContent)));
        const bets = await betsIn(w);
        const sums = [...new Set(bets.flatMap((k) => Object.keys(k.said ?? {})))].map((k) => sumOf(bets, plan, settles, k, Infinity)).sort((i, j) => j - i);
        ok(rows.length === 12 && JSON.stringify(rows) === JSON.stringify(sums), "all twelve, each one's points the sum", rows.join(" "));
        await shot(p, `twelve-${height}-table-all`);
        const names = await p.locator("[data-mid-table] li").evaluateAll((els) => els.map((el) => [...el.children].some((c) => c.scrollWidth > c.clientWidth + 1 && getComputedStyle(c).display !== "inline") && el.innerText.replace(/\s+/g, " ")).filter(Boolean));
        console.log(`       cut in the table: ${names.join(" | ") || "none"}`);
      }
    });
  } finally {
    await gone();
  }
}

async function rules() {
  console.log("\n== the route's own rules");
  await football({}, async (w, { plan, settles, reader: alex }) => {
    const url = `/api/sports/midgame?couch=${w.couchId}`;
    const say = (who, x, answer, bet, o = {}) => who.call("POST", url, { v: 2, league: w.league, event: w.event, play: x.id, at: x.at, make: x.make, answer, bet, moment: x.at + 9000, ...o });
    const mine = (r) => r.body.call?.answers?.find((a) => a.you);
    const [a, b, c, d] = plan;
    const v = (x) => Object.keys(x.odds);
    w.replay.set(a.at + 9000);
    // (The server keeps a game's plays half a minute, and it's just read this one twenty minutes in.)
    await new Promise((next) => setTimeout(next, 33_000));
    let r = await say(alex, a, v(a)[0], 999);
    ok(r.status === 200 && mine(r).bet === 40, "999 asked for: 40, the most there is", String(mine(r)?.bet));
    r = await say(alex, a, v(a)[1], 10);
    ok(mine(r).bet === 10 && mine(r).answer === v(a)[1], "a changed answer changes the bet", JSON.stringify(mine(r)));
    for (const [bad, why] of [[-5, "under nothing"], [2.5, "a half"], ["lots", "a word"]]) ok((await say(alex, a, v(a)[0], bad)).status === 400, `${why} isn't a bet`);
    ok(mine(await say(alex, a, v(a)[1], undefined)).bet === null, "an answer with no bet has none (an app from before points)");
    // Two phones at once, both all in, on the same call and then on two.
    const again = await signIn({ user: fixture.username("alex"), pass: fixture.PASSWORD, headers: w.headers });
    const both = await Promise.all([say(alex, a, v(a)[0], 200), say(again, a, v(a)[1], 200)]);
    const kept = (await betsIn(w))[0].said[fixture.username("alex")];
    ok(both.every((x) => x.status === 200) && kept.bet === 40, "two phones on one call: one answer, one bet", JSON.stringify(kept));
    // Most of it on the first (more than one takes, so little's left).
    const most = (who, x, n) => db.query('UPDATE midgame_call_answers SET bet = $3 WHERE who = (SELECT id FROM "user" WHERE username = $1) AND call_id = (SELECT id FROM midgame_calls WHERE couch_id = $4 AND play = $2)', [fixture.username(who), x.id, n, w.couchId]);
    await say(alex, a, v(a)[0], 50);
    await most("alex", a, 170);
    // The first settled or not, at the second's break: what's left there.
    const known = settles(a).at <= b.at + 9000;
    const first = Math.min(80, known && settles(a).answer === v(a)[0] ? 200 + winOf(170, a.odds[v(a)[0]]) : 30);
    w.replay.set(c.at + 9000);
    const two = await Promise.all([say(alex, b, v(b)[0], 1000), say(again, c, v(c)[0], 1000, { moment: b.at + 9500 })]);
    const spent = two.map((x) => mine(x)?.bet ?? 0);
    ok(spent[0] + spent[1] === first, "two phones on two calls, all in on both: only what there was between them", `${spent} of ${first}`);
    // Behind: what's come out live isn't said, nor in what's left.
    await db.query("DELETE FROM midgame_calls WHERE couch_id = $1", [w.couchId]);
    const riley = await signIn({ user: fixture.username("riley"), pass: fixture.PASSWORD, headers: w.headers });
    w.replay.set(w.last + 60_000);
    const [x, y] = plan.flatMap((p, i) => plan.slice(i + 1).filter((q) => settles(p).at > q.at + 60_000 + 70_000).map((q) => [p, q]))[0];
    const won = settles(x).answer === "off" ? v(x)[0] : settles(x).answer;
    await say(riley, x, won, 50);
    await most("riley", x, 180);
    r = await say(riley, y, v(y)[0], 1000);
    ok(mine(r).bet === 20, "behind, a bet that's already won live is still only held", `${mine(r).bet} left`);
    const read = (await riley.call("GET", `${url}&league=${encodeURIComponent(w.league)}&event=${w.event}&v=2&at=${y.at + 9000}`)).body.calls;
    ok(read.every((k) => k.came == null && k.cameAt == null), "...and the read says nothing of how it went");
    // Odds nobody's picker says: a longer one has no points on it, and a quick one's nothing without them.
    const isQuick = (k) => k.make.part?.asks?.kind === "quick";
    const fake = (k) => say(riley, k, v(k)[0], 20, { make: { ...k.make, odds: { [v(k)[0]]: 1, [v(k)[1]]: 99 } } });
    const fresh = (quick) => plan.find((k) => isQuick(k) === quick && v(k).length === 2 && ![a, b, c, x, y].includes(k));
    r = await fake(fresh(false));
    ok(r.status === 200 && mine(r).bet === null && !r.body.call.make.odds, "made-up odds carry no points", `${r.status} ${JSON.stringify(r.body.call?.make?.odds ?? r.body)}`);
    r = await fake(fresh(true));
    ok(r.status === 400, "...and on a quick one they aren't a call at all", `${r.status} ${JSON.stringify(r.body).slice(0, 120)}`);
    // A result put right: kept wrong, the next read has it as the plays do.
    const z = plan.find((k) => settles(k).answer !== "off");
    await db.query("DELETE FROM midgame_calls WHERE couch_id = $1", [w.couchId]);
    await say(riley, z, settles(z).answer, 20);
    // Another still to be settled, so the game's plays are read (they are for ten minutes after a result, on the real clock).
    await say(riley, plan.at(-1), v(plan.at(-1))[0], 20);
    const at = `${url}&league=${encodeURIComponent(w.league)}&event=${w.event}&v=2`;
    // The read keeps the plays for half a minute.
    await new Promise((r) => setTimeout(r, 31_000));
    await riley.call("GET", at);
    const wrongWay = v(z).find((k) => k !== settles(z).answer);
    await db.query("UPDATE midgame_calls SET came = $2, came_at = to_timestamp($4::float8 / 1000) WHERE couch_id = $1 AND play = $3", [w.couchId, wrongWay, z.id, settles(z).at]);
    await db.query("UPDATE midgame_calls SET came = NULL, came_at = NULL WHERE couch_id = $1 AND play = $2", [w.couchId, plan.at(-1).id]);
    const fixed = (await riley.call("GET", at)).body.calls.find((k) => k.play === z.id);
    ok(fixed.came === settles(z).answer, "a result kept wrong is put right by the plays", `${wrongWay}, then ${fixed.came}`);
    // Alone: the computer players bet too, never more than they have.
    await db.query("DELETE FROM midgame_calls WHERE couch_id = $1", [w.couchId]);
    for (const k of plan) await say(alex, k, v(k)[0], 20, { alone: true });
    const bets = await betsIn(w);
    const bots = bets.map((k) => [k.said["bot:Ada"]?.bet, k.said["bot:Max"]?.bet]);
    ok(bots.every((k) => k.every((n) => Number.isInteger(n) && n >= 0)), "alone, Ada and Max bet on each", bots.map((k) => k.join("/")).join(" "));
    ok(["bot:Ada", "bot:Max"].every((k) => sumOf(bets, plan, settles, k, Infinity) >= 0), "...and end on something", ["bot:Ada", "bot:Max"].map((k) => sumOf(bets, plan, settles, k, Infinity)).join(", "));
    // The moment's on the phone's word, but not from someone whose phone has had the game live since (lib/sports/late.ts): the page left open on it,
    // and an answer sent by hand for a break long gone. Refused once the plays have been out for half a minute.
    await db.query("DELETE FROM midgame_calls WHERE couch_id = $1", [w.couchId]);
    const room = `/api/sports/league/chat?${new URLSearchParams({ league: w.league, couch: w.couchId, on: w.event })}`;
    await alex.call("GET", room);
    ok((await say(alex, d, v(d)[0], 40)).status === 200, "on it live, with nothing of the plays on that phone: on its word");
    await alex.call("GET", `${room}&told=1`);
    ok((await say(alex, d, v(d)[0], 40)).status === 200, "told it live, the plays only just out: a send can be that slow");
    await new Promise((x) => setTimeout(x, 31_000));
    await alex.call("GET", `${room}&told=1`);
    r = await say(alex, d, v(d)[1], 40);
    ok(r.status === 409 && /too late/i.test(r.body.error), "told it live since: neither a new answer nor another one", `${r.status} ${r.body.error ?? ""}`);
    ok((await say(riley, d, v(d)[0], 20)).status === 200, "riley, behind and never told: still theirs to answer");
  });
}

async function tonight() {
  console.log("\n== from the watch along to a show's Tonight and back");
  await football({}, async (w, { plan }) => {
    const S = (await db.query("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = 'zt-nd-survivor'")).rows[0].id;
    const b = await phone("alex", w);
    const p = b.page;
    // Tonight kept on the phone first.
    await p.goto(`${BASE}/show/${S}/tonight`, { waitUntil: "load" });
    await p.waitForFunction(() => document.querySelector("[data-tab]")?.closest("[data-loaded]"), null, { timeout: 60000 });
    await p.waitForTimeout(6000);
    const words = (await p.locator("main").first().innerText().catch(() => p.locator("body").innerText())).length;
    const x = plan[1];
    w.replay.set(x.at - 60_000);
    await watch(b, w);
    w.replay.set(x.at - 12_000);
    await p.waitForTimeout(7000);
    w.replay.set(x.at + 1000);
    ok(await there(p, `${ASK}[data-mid-phase="ask"]`, 30000), "asked");
    // Tapped, and left inside the three seconds it's his to change: it counts.
    await p.locator(`${ASK} [data-mid-answer]`).first().click();
    await p.waitForTimeout(300);
    const t0 = Date.now();
    await p.goto(`${BASE}/show/${S}/tonight`, { waitUntil: "commit" });
    await p.waitForFunction(() => document.querySelector("[data-tab]")?.closest("[data-loaded]"), null, { timeout: 30000 });
    console.log(`       Tonight there in ${Date.now() - t0} ms (a dev server's)`);
    await p.waitForTimeout(5000);
    ok(!(await p.locator("[data-mid-plate], [data-mid-chip]").count()) && !(await p.evaluate(() => !!document.querySelector("[data-updating]"))), "Tonight has nothing of the calls, and is up to date");
    ok(Math.abs((await p.locator("main").first().innerText().catch(() => p.locator("body").innerText())).length - words) < 200, "the same page as before");
    await shot(p, "tonight");
    const said = await answersIn(w);
    ok(said.length === 1 && !!said[0].said[fixture.username("alex")], "a tap just before leaving counts", JSON.stringify(said));
    await p.goBack({ waitUntil: "load" });
    ok(await there(p, "[data-mid-chip]", 40000), "back on the watch along, his call's in the chip");
    await shot(p, "tonight-back");
  });
}

async function others(sport) {
  {
    console.log(`\n== ${sport.toUpperCase()}`);
    const w = await live.up(db, { into: 45, speed: 1, sport });
    try {
      const b = await phone("alex", w);
      let reads = 0;
      b.page.on("request", (r) => /\/api\/sports\/midgame/.test(r.url()) && reads++);
      await watch(b, w);
      for (const m of [60, 75, 100, 125]) {
        w.replay.set(w.first + m * 60_000);
        await b.page.waitForTimeout(13000);
        if (await b.page.locator("[data-mid-plate], [data-mid-ask], [data-mid-chip]").count()) ok(false, `something asked at ${m} minutes`);
      }
      ok(reads === 0, "nothing asks, and nothing's read for it");
      await shot(b.page, `other-${sport}`);
      await b.page.locator('[data-sport-door="plays"]').click();
      await b.page.waitForTimeout(700);
      ok((await b.page.locator('[data-chat-switch="prompts"]').count()) === 0, "no switch for it");
      await shot(b.page, `other-${sport}-panel`);
      w.replay.set(w.last + 70_000);
      await b.page.waitForTimeout(16000);
      await shot(b.page, `other-${sport}-end`);
      const e = b.errors.filter((x) => !/404/.test(x));
      ok((await b.page.locator("[data-mid-plate]").count()) === 0 && !e.length, "at the final too, and no errors", e.slice(0, 2).join(" | "));
    } finally {
      for (const b of browsers.splice(0)) await b.close().catch(() => {});
      await live.down(db, w);
    }
  }
}

async function cost() {
  const minutes = Number(arg("minutes", "5"));
  console.log(`\n== one phone live for ${minutes} minutes, its reads`);
  await football({}, async (w, { plan }) => {
    w.replay.set(plan[3].at - 60_000);
    const b = await phone("alex", w);
    const by = {};
    await watch(b, w);
    await b.page.waitForTimeout(8000);
    b.page.on("request", (r) => {
      const u = new URL(r.url());
      if (u.pathname.startsWith("/api/")) (by[`${r.method()} ${u.pathname.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, "<id>")}`] ??= []).push(Date.now());
    });
    w.replay.resume();
    await b.page.waitForTimeout(minutes * 60_000);
    for (const [k, v] of Object.entries(by).sort((p, q) => q[1].length - p[1].length)) console.log(`  ${(v.length / minutes).toFixed(1).padStart(6)} a minute  ${k}`);
  });
}

(async () => {
  try {
    const all = { whole, both, points, twelve, rules, tonight, behind, later, others: () => others("mlb"), cost };
    const which = ONLY;
    // A world to a process: the app's own pool ends with the fixture's.
    if (which.length === 1) await all[which[0]]();
    else for (const k of which) if (spawnSync(process.execPath, [__filename, ...args.filter((a) => !a.startsWith("--only=")), `--only=${k}`], { stdio: "inherit" }).status) failed++;
  } catch (e) {
    console.error(e);
    failed++;
  } finally {
    for (const b of browsers) await b.close().catch(() => {});
    await db.end().catch(() => {});
  }
  console.log(failed ? `[midgame-people] ${failed} failed` : "[midgame-people] all ok");
  process.exit(failed ? 1 : 0);
})();
