// Dev-only: the top of a game's watch along in the real app (src/new/sports/live-view.tsx, game-where.tsx, src/new/watch/parts.tsx) in every state it has, at 412, 390 and 360: before you're in, live, a recording, what's just been skipped,
// paused, left and asked about, the sheet with your television's scoreboard, the half and the end; everything in it whole and nothing wider than the phone. watch-lab-shots.js has the drawing's same states by these names, to put beside them.
//
//   BASE=http://localhost:3079 node scripts/dev-test/couch-score.js [--sport=nfl|mlb|nba|nhl] [--out=.ui-atlas/couch-score] [--look] [--logos=real|made|none] [--only=live,rec] [--widths=412,390,360] [--height=760]
//
//   --look: pictures alone, nothing checked    --logos: the couch's pictures: ESPN's own, fetched to look at and never kept in the repo (the default); made up here; or none
//   States, in order: start start-board live tv tv-board rec next late paused away gone half | final (a world of its own: --only=final)
//
// Needs the dev server (BASE) running this checkout on the same local database as AUTH_DATABASE_URL here. Rows: sport-live-fixture.js's, taken out after. Exits 1 with what was wrong.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const fixture = require("./new-fixture");
const live = require("./sport-live-fixture");
const tv = require("./sport-where");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const pics = jiti("../../src/lib/server/couch-pictures.ts");
const { coloursOf, teamLook } = jiti("../../src/lib/team-look/colours.ts");
const { compose, bare, espnTeams } = require("../couch-team-pictures.js");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const OUT = path.resolve(arg("out", ".ui-atlas/couch-score")), LOOK = args.includes("--look"), LOGOS = arg("logos", "real"), ONLY = arg("only", "").split(",").filter(Boolean);
const WIDTHS = arg("widths", "412,390,360").split(",").map(Number), SPORT = arg("sport", "nfl"), H = Number(arg("height", "760")), MIN = 60_000;
let [passed, failed] = [0, 0];
const ok = (cond, what, more = "") => {
  cond ? passed++ : failed++;
  if (!cond) console.log(`  NO  ${what}: ${typeof more === "string" ? more : JSON.stringify(more)}`);
};

/** The couch's pictures of both teams, as its owner's one-off load leaves them: a finished square each, and the logo by itself for each of the team's colors. */
async function pictures(pool, w, logos = LOGOS) {
  const { rows } = await pool.query("SELECT user_id FROM couch_members WHERE couch_id = $1 LIMIT 1", [w.couchId]);
  const list = logos === "real" ? (await espnTeams("football/nfl")) : [];
  const put = (key, bytes) => pics.setCouchPicture(w.couchId, key, { bytes, type: "image/webp" }, rows[0].user_id, "load");
  const get = async (url) => Buffer.from(await (await fetch(url)).arrayBuffer());
  const made = (fill) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><ellipse cx="150" cy="100" rx="140" ry="90" fill="${fill}"/></svg>`)).png().toBuffer();
  for (const t of [w.away, w.home]) {
    const key = pics.teamKey(w.league, t.id), its = list.find((x) => x.id === t.id);
    await put(key, await compose(its ? await get(its.logo) : await made("#fff"), its?.color ?? t.color));
    for (const b of its?.both ?? coloursOf(teamLook({ abbr: t.abbreviation, color: t.color, alt: t.alternateColor ?? t.alt })).map((x) => ({ color: x.c.slice(1) }))) await put(pics.logoKey(key, b.color), await bare(b.logo ? await get(b.logo) : await made("#fff")));
  }
}

/** Where everything up there is. (Run in the page.) */
const places = () => {
  const box = (e) => e && (({ left, right, top, bottom, width, height }) => ({ left, right, top, bottom, width, height }))(e.getBoundingClientRect());
  const vis = (e) => e.getBoundingClientRect().width > 0 && getComputedStyle(e).visibility !== "hidden";
  const all = [...document.querySelectorAll("[data-sport-live-top] *, [data-where] *, [data-watch-from] *")].filter(vis);
  const cut = all.filter((e) => e.children.length === 0 && e.textContent.trim() && !e.closest("[data-may-cut]") && (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== "visible")).map((e) => e.textContent.trim().slice(0, 40));
  const off = all.filter((e) => e.matches("button, b, span") && e.textContent.trim() && !e.closest(".overflow-x-auto, [data-slides]")).filter((e) => { const r = e.getBoundingClientRect(); return r.right > innerWidth + 0.5 || r.left < -0.5; }).map((e) => e.textContent.trim().slice(0, 40));
  const small = [...document.querySelectorAll("[data-sport-live-top] button, [data-where] button, [data-watch-from] button")].filter(vis).map((e) => ({ says: (e.getAttribute("aria-label") ?? e.textContent).trim().slice(0, 30), ...box(e) })).filter((r) => r.width < 40 || r.height < 40).map((r) => `${r.says} ${Math.round(r.width)}x${Math.round(r.height)}`);
  return { cut, off, small, wide: document.documentElement.scrollWidth, screen: innerWidth, clock: box([...document.querySelectorAll("[data-sport-sync]")].find(vis)) };
};

/** The phone as it is, at each width: pictures, and everything whole. */
async function look(p, name) {
  for (const w of WIDTHS) {
    await p.setViewportSize({ width: w, height: H });
    await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(OUT, `${name}-${w}.png`) });
    if (LOOK) continue;
    const x = await p.evaluate(places), at = `${name} at ${w}`;
    ok(!x.cut.length, `${at}: nothing cut off`, x.cut);
    ok(!x.off.length, `${at}: nothing off the side`, x.off);
    ok(!x.small.length, `${at}: every button's big enough for a thumb`, x.small);
    ok(x.wide <= x.screen, `${at}: no wider than the phone`, x.wide);
  }
  await p.setViewportSize({ width: WIDTHS[0], height: H });
  await p.waitForTimeout(150);
}

// Where each sport's recording is at "now", what their television says on their own copy, and the half or its like.
const AT = {
  nfl: { now: /S\.Neal MUFFS/, board: { part: "Q2", clock: "1:30" }, wrong: { part: "Q4", clock: "2:00" }, half: /^END QUARTER 2/ },
  mlb: { part: 0.7, board: { part: "3rd", half: "bottom", outs: 1 }, wrong: { part: "3rd", half: "top", outs: 0 }, half: null },
  nba: { part: 0.7, board: { part: "Q2", clock: "4:10" }, wrong: { part: "Q1", clock: "2:00" }, half: null },
  nhl: { part: 0.7, board: { part: "2nd", clock: "9:10" }, wrong: { part: "1st", clock: "2:00" }, half: null },
};

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.AUTH_DATABASE_URL ?? "")) throw new Error("a local database only");
  // The recording, its moments moved to today: the play it's got to is now, so a clock of your own is so many minutes behind it.
  const A = AT[SPORT], LEAGUES = { nfl: ["football/nfl", "nfl-401872958.json"], mlb: ["baseball/mlb", "mlb-401907924.json"], nba: ["basketball/nba", "nba-401909093.json"], nhl: ["hockey/nhl", "nhl-401892547.json"] };
  const sport = jiti("../../src/lib/sports/index.ts").sportOf(LEAGUES[SPORT][0]), kept = require(`../../tests/fixtures/espn/${LEAGUES[SPORT][1]}`);
  const was = sport.timeline(kept).filter((x) => x.at), when = (list, re) => Date.parse(list.find((x) => re.test(x.text ?? "")).at);
  // (Over is a world of its own, its last play five minutes ago: nobody's clock can be past now, so this one's end can't be reached in it.)
  const OVER = ONLY.length === 1 && ONLY[0] === "final";
  const on = OVER ? Date.now() - 5 * MIN - Date.parse(was.at(-1).at) : Date.now() - (A.now ? when(was, A.now) : Date.parse(was[Math.floor(was.length * A.part)].at));
  const today = JSON.parse(JSON.stringify(kept).replace(/"(20\d\d-\d\d-\d\dT[\d:.]+Z)"/g, (_, t) => `"${new Date(Date.parse(t) + on).toISOString()}"`));
  const all = sport.timeline(today);
  const world = await live.up(pool, { sport: SPORT, summary: today, ...(OVER ? { over: 5 } : { into: Math.round((Date.now() - Date.parse(all[0].at)) / MIN) }), speed: 1, seasons: ["matchup"] });
  world.replay.pause();
  const NOW = world.replay.at();
  let b = null;
  try {
    if (LOGOS !== "none" && SPORT === "nfl") await pictures(pool, world);
    b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: WIDTHS[0], height: H, headers: world.headers });
    const p = b.page;
    p.on("pageerror", (e) => ok(false, "no page errors", e.message.slice(0, 300)));
    await p.context().addInitScript(() => document.addEventListener("DOMContentLoaded", () => document.head.appendChild(Object.assign(document.createElement("style"), { textContent: "nextjs-portal{display:none!important}" }))));
    const KEY = `gys-sport-clock:${world.league}:${world.event}`, LEFT = `gys-sport-left:${world.event}`;
    /** The game opened with this clock on the phone (null: nobody's said where they are), left `ago` minutes back. */
    const go = async (clock, ago = 0) => {
      // (Left first: a page tells the server where you were as it closes, and that would put the place back.)
      await p.goto(`${BASE}/offline.html`, { waitUntil: "load" });
      await p.waitForTimeout(1200);
      await pool.query("DELETE FROM sports_places WHERE league = $1", [world.league]);
      await p.evaluate(([k, l, c, left]) => {
        for (const x of Object.keys(localStorage)) if (x.includes(k.split(":").pop())) localStorage.removeItem(x);
        if (c) localStorage.setItem(k, JSON.stringify(c));
        if (c && left) localStorage.setItem(l, JSON.stringify(left));
      }, [KEY, LEFT, clock, clock && { wall: Date.now() - ago * MIN, moment: clock.at == null ? Date.now() - ago * MIN : clock.at + (Date.now() - ago * MIN - clock.wall), words: null, mode: clock.mode, running: clock.running ?? true }]);
      const at = `${BASE}/league/${world.league}/week?page=live&league=${encodeURIComponent(world.league)}&event=${world.event}`;
      // (The first time of all the dev server's still making the page, and the one before it can be sent on meanwhile.)
      await p.goto(at, { waitUntil: "load", timeout: 90_000 }).catch(() => p.goto(at, { waitUntil: "load", timeout: 90_000 }));
      await p.locator("[data-sport-live-top]").waitFor({ timeout: 90_000 });
      await p.getByText("Getting the game").waitFor({ state: "detached", timeout: 60_000 });
      await p.waitForTimeout(2500);
    };
    const wants = (x) => !ONLY.length || ONLY.includes(x);
    const settled = () => p.waitForFunction(() => !document.querySelector("[data-fp-replay]") || document.querySelector("[data-fp-replay]").style.opacity === "1", null, { timeout: 20_000 }).catch(() => {});
    const tap = async (sel, ms = 400) => { await p.locator(sel).filter({ visible: true }).first().click({ timeout: 8000 }); await p.waitForTimeout(ms); };
    const stands = async (what, clock, stand) => { const m = await tv.mode(p); ok(m.clock === clock && m.stand === stand, `${what}: ${clock}, ${stand}`, m); };

    await go(null);
    if (wants("start")) await look(p, "start");
    if (wants("start-board")) { await tv.put(p, { copy: "rec", ...A.board }); await look(p, "start-board"); }
    if (["live", "tv", "tv-board"].some(wants)) {
      await tv.start(p, "live");
      await settled();
      await stands("Watch live", "live", "on");
      if (wants("live")) await look(p, "live");
      await tv.open(p);
      if (wants("tv")) await look(p, "tv");
      await tv.put(p, { copy: "ads" });
      if (wants("tv-board")) await look(p, "tv-board");
      await tap("[data-sheet-done]", 700);
    }
    await go(null);
    await tv.start(p, { copy: "rec", ...A.board });
    await settled();
    await stands("your own copy", "synced", "on");
    const first = await tv.corner(p);
    console.log(`  put in ${JSON.stringify(A.board)}: it says ${first}`);
    if (wants("rec")) await look(p, "rec");
    if (wants("next")) {
      await tap("[data-skipped], [data-next]", 900);
      await look(p, "next");
      console.log(`  after the next: ${await tv.corner(p)}`);
    }
    if (wants("late")) {
      // (For a moment after the next play's been tapped, its Undo stands where Too soon? does.)
      await p.locator("[data-soon]").filter({ visible: true }).first().waitFor({ timeout: 20_000 }).catch(() => {});
      await p.waitForTimeout(1200); // (Just turned back, it hears nothing for a moment.)
      const was = await p.locator("[data-sport-live-top]").getAttribute("data-sport-moment");
      await tap("[data-soon]", 700).catch((e) => ok(false, "Too soon? is there", e.message.slice(0, 120)));
      await look(p, "late");
      const now = await p.locator("[data-sport-live-top]").getAttribute("data-sport-moment");
      ok(Number(now) < Number(was), "Too soon? goes back", [was, now]);
    }
    if (wants("paused")) {
      await tap("[data-pause]", 900);
      ok(await p.locator("[data-stopped]").count(), "paused: the top's stopped");
      await look(p, "paused");
      await tap("[data-go]", 700);
      await stands("going again", "synced", "on");
    }
    const mine = (ago, copy = "rec") => ({ mode: "synced", at: NOW - 60 * MIN, wall: Date.now() - (ago + 10) * MIN, running: true, copy });
    if (wants("away")) { await go(mine(35), 35); await stands("left half an hour", "synced", "away"); await look(p, "away"); }
    if (wants("gone")) { await go(mine(6), 6); await stands("left six minutes", "synced", "gone"); await look(p, "gone"); }
    if (wants("half") && A.half) {
      world.replay.set(when(all, A.half) + MIN + 1500);
      await new Promise((r) => setTimeout(r, 14_000));
      await go(null);
      await tv.start(p, "live");
      await look(p, "half");
    }
    if (OVER) {
      const end = Date.parse(all.at(-1).at);
      await go({ mode: "synced", at: end - MIN / 4, wall: Date.now(), running: true, copy: "rec" });
      await p.waitForFunction(() => /final/i.test(document.querySelector("[data-sport-live-top]")?.textContent ?? ""), null, { timeout: 2 * MIN }).catch(() => ok(false, "over: the top says Final"));
      // (The last play stays a moment longer, and then it's gone.)
      await p.waitForTimeout(14_000);
      await look(p, "final");
    } else if (ONLY.includes("final")) console.log("final: ask for it on its own (--only=final)");
  } catch (e) {
    await b?.page.screenshot({ path: path.join(OUT, "stopped-here.png") }).catch(() => {});
    throw e;
  } finally {
    await b?.close();
    await live.down(pool, world);
    await pool.end();
  }
  console.log(LOOK ? `pictures in ${OUT}` : failed ? `${failed} wrong, ${passed} right` : `ALL RIGHT: ${passed}`);
  if (failed) process.exitCode = 1;
}
if (require.main === module)
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
module.exports = { pictures, places };
