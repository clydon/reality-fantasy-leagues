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
//   nba, nhl  (others: both) a game of theirs: nothing asks, nothing's read, the switch isn't there, no errors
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
const { promptsOf } = jiti("../../src/lib/sports/call-prompt.ts");
const { standingOf, viewOf } = jiti("../../src/lib/sports/call-view.ts");
const { sportOf } = jiti("../../src/lib/sports/index.ts");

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
  browsers.push(b);
  b.who = who;
  return b;
}
async function watch(b, w, clock = null) {
  const p = b.page;
  await db.query("DELETE FROM sports_places WHERE league = $1", [w.league]);
  await p.goto(`${BASE}/offline.html`, { waitUntil: "load" });
  await p.evaluate(([k, c]) => (c ? localStorage.setItem(k, JSON.stringify(c)) : localStorage.removeItem(k)), [`gys-sport-clock:${w.league}:${w.event}`, clock]);
  await p.goto(`${BASE}/league/${w.league}/week?page=live&league=${encodeURIComponent(w.league)}&event=${w.event}${clock ? "" : "&go=live"}`, { waitUntil: "load" });
  const ready = p.locator("[data-sport-chat-send]");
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
}
const ASK = "[data-mid-ask]";
const text = (p, sel) => p.locator(sel).first().textContent({ timeout: 2500 }).then((x) => x.replace(/\s+/g, " ").trim(), () => "");
const there = (p, sel, timeout) => p.locator(sel).first().waitFor({ timeout }).then(() => true, () => false);
const goes = (p, sel, timeout) => p.locator(sel).first().waitFor({ state: "detached", timeout }).then(() => true, () => false);
const shot = (p, name) => p.screenshot({ path: path.join(OUT, `${name}.png`) });
/** The phones' own clocks, moved with the replay's: someone who opens a live game is asked by how long ago its break was. */
async function toMoment(w, at) {
  w.replay.set(at);
  w.skew = at - Date.now();
  for (const b of browsers) await b.page.evaluate((k) => (localStorage.setItem("zt-skew", String(k)), (window.__skew = k)), w.skew).catch(() => {});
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
/** What the plate lies over that it shouldn't: the score, the field, your games' row, the input, the seam's buttons. */
const covers = (p) =>
  p.evaluate(() => {
    const el = document.querySelector("[data-mid-plate] > div");
    const all = el?.getBoundingClientRect();
    // As much of it as its place lets out from behind the field.
    const plate = all ? { left: all.left, right: all.right, bottom: all.bottom, top: Math.max(all.top, el.closest("[data-mid-place]").getBoundingClientRect().top), height: all.height } : null;
    if (!plate) return { row: !!document.querySelector("[data-mid-row] [data-mid-ask]"), over: [] };
    const over = [];
    for (const sel of ["[data-sport-top]", "[data-wa-overview]", "[data-wa-row]", "[data-wa-chip]", "[data-sport-chat-input]", "[data-sport-chat-send]", "[data-chat-filter]"])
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
  const plan = promptsOf({ league: w.league, plays, sides, total: read?.line?.total ?? pc?.overUnder ?? null, homeBy: pc?.spread != null ? -pc.spread : null, projections: read?.players ?? [], people: Object.values(people), injuries: [], calls: [] });
  const settles = (x) => {
    for (let i = plays.findIndex((p) => p.id === x.id); i < plays.length; i++) {
      const v = standingOf(x.make, plays.slice(0, i + 1), false);
      if (v.answer) return { at: Date.parse(plays[i].at), answer: v.answer };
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
      const i = plays.findIndex((p) => p.id === x.id);
      await toMoment(w, x.at - 12_000);
      await alex.page.waitForTimeout(7500);
      for (const b of here()) if (await b.page.locator(`${ASK}[data-mid-phase="ask"]`).count()) wrong.push(`${b.who} asked before the break at ${n + 1}`);
      await toMoment(w, x.at + 1000);
      if (x.kind === "half") {
        // Sam opens it a minute and a half into the half.
        await toMoment(w, x.at + 90_000);
        sam = await onTheClock(await phone("sam", w), w);
        void watch(sam, w).catch((e) => wrong.push(`sam couldn't open it: ${e.message.slice(0, 80)}`));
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
      if (sam && x.kind === "half") taps.push(tap(sam, 0));
      await Promise.all(taps);
      if (n % 4 === 1 || n % 4 === 2 || x.kind === "half") {
        await alex.page.waitForTimeout(900);
        await shot(jordan.page, `whole-${nn}a-jordan`);
        await alex.page.waitForTimeout(2300);
        for (const b of here()) await shot(b.page, `whole-${nn}b-${b.who}`);
      } else await alex.page.waitForTimeout(2600);
      // Left alone, all its time.
      if (n % 3 === 2 && !(await goes(riley.page, `${ASK}[data-mid-phase="ask"]`, 30000))) wrong.push(`riley's stayed at ${n + 1}`);
      // What opens its window is there: whatever's still asking goes at once.
      const opens = plays.slice(i + 1).find((p) => (x.make.part.from.kind === "next-unit" ? p.unit && p.unit !== plays[i].unit && p.kind !== "kickoff" : !/^end|timeout|warning/.test(p.kind)) && Date.parse(p.at) > x.at);
      await toMoment(w, Date.parse(opens.at) + 1500);
      for (const b of here()) if (!(await goes(b.page, `${ASK}[data-mid-phase="ask"]`, 16000))) wrong.push(`${b.who}'s still asking after the next play at ${n + 1}`);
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
    await alex.page.waitForTimeout(20000);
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
      await b.page.locator('[data-wa-chip="calls"]').click({ timeout: 3000 }).catch(() => {});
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
      await alex.call("POST", `/api/sports/midgame?couch=${w.couchId}`, { league: w.league, event: w.event, play: x.id, at: x.at, make: x.make, answer: Object.keys(x.odds)[0], moment: x.at + 9000 });
      w.replay.set(x.at + 20 * 60_000);
      await watch(sam, w, { mode: "synced", at: x.at - 6000, wall: Date.now(), running: true });
      const on = await there(sam.page, `${ASK}[data-mid-phase="ask"]`, 45000);
      const v = viewOf(x.make, x.at, plays, sides, people, w.league);
      const has = await text(sam.page, ASK);
      ok(on && has.includes(v.lead), "asked at his moment, with the numbers of his moment", `${has} | want "${v.lead}"`);
      ok(/alex has answered/i.test(has), "...that alex has answered, not what", (/(\w+ has answered[^.]*)/.exec(has) ?? [""])[0]);
      await sam.page.waitForTimeout(500);
      await shot(sam.page, `behind-${x.kind}`);
      const done = settles(x).at <= x.at + 20 * 60_000;
      const { body } = await asSam.call("GET", `/api/sports/midgame?couch=${w.couchId}&league=${encodeURIComponent(w.league)}&event=${w.event}&at=${x.at + 10_000}`);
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
      await p.waitForTimeout(400);
      await shot(p, `later-${x.kind}`);
      await p.locator(`${ASK} [data-mid-answer]`).nth(1).click();
      await there(p, '[data-mid-phase="said"]', 9000);
      await p.waitForTimeout(400);
      await shot(p, `later-${x.kind}-said`);
      ok(/Ada|Max/.test(await text(p, ASK)), "...alone, the computer players answer too", await text(p, ASK));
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
    // Tapped, and left inside the two seconds it's his to change: it counts.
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
      await b.page.locator("[data-chat-filter]").click();
      await b.page.waitForTimeout(400);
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
    const all = { whole, both, tonight, behind, later, nba: () => others("nba"), nhl: () => others("nhl"), cost };
    const which = ONLY.flatMap((k) => (k === "others" ? ["nba", "nhl"] : [k]));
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
