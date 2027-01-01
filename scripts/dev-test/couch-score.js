// Dev-only: the score over a football field in a couch's own watch along (src/new/sports/live-view.tsx, score-clock.tsx), at 412, 390 and 360: the down by the clock in one place and whole at its longest, the
// clock and Live whole beside it, your own clock said in its button, and each team's logo on the color it has tonight (the 49ers and Cardinals are both red: one of them's turned). field-look.js is the same for the
// party's page, which needs no server, and plays the whole game through.
//
//   BASE=http://localhost:3079 node scripts/dev-test/couch-score.js [--out=.ui-atlas/couch-score] [--look] [--logos=real|made|none] [--only=down,half]
//
//   --look: pictures alone, nothing checked (an older build, for a before)    --logos: the couch's pictures: ESPN's own, fetched to look at and never kept in the repo (the default); made up here; or none
//   States: down (live, plays picked for their words), behind (3 min, 1 h 5 min), paused, half, final, signal (none). Not before the kickoff: its words are shorter than the half's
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
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const pics = jiti("../../src/lib/server/couch-pictures.ts");
const { coloursOf, teamLook } = jiti("../../src/lib/team-look/colours.ts");
const { compose, bare, espnTeams } = require("../couch-team-pictures.js");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const OUT = path.resolve(arg("out", ".ui-atlas/couch-score")), LOOK = args.includes("--look"), LOGOS = arg("logos", "real"), ONLY = arg("only", "").split(",").filter(Boolean);
const WIDTHS = [412, 390, 360], LONGEST = ["4th & Goal", "2nd & Goal", "3rd & 24", "4th & 20", "Kickoff"], MIN = 60_000;
fs.mkdirSync(OUT, { recursive: true });
let [passed, failed] = [0, 0];
const ok = (cond, what, more = "") => {
  cond ? passed++ : failed++;
  if (!cond) console.log(`  NO  ${what}: ${typeof more === "string" ? more : JSON.stringify(more)}`);
};

/** The couch's pictures of both teams, as its owner's one-off load leaves them: a finished square each, and the logo by itself for each of the team's colors. */
async function pictures(pool, w) {
  const { rows } = await pool.query("SELECT user_id FROM couch_members WHERE couch_id = $1 LIMIT 1", [w.couchId]);
  const list = LOGOS === "real" ? (await espnTeams("football/nfl")) : [];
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
const places = (longest) => {
  const box = (e) => e && (({ left, right, top, bottom, width }) => ({ left, right, top, bottom, width }))(e.getBoundingClientRect());
  const text = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
  const top = document.querySelector("[data-sport-live-top]"), q = (x) => top.querySelector(x), down = q("[data-sport-down]"), sync = q("[data-sport-sync]"), own = q(".sc-own");
  let fits = [];
  if (down) { const was = down.textContent; fits = longest.map((w) => ((down.textContent = w), [w, text(down).width, down.clientWidth])); down.textContent = was; }
  return {
    down: down && { says: down.textContent, ...box(down) }, fits, where: { says: q("[data-sport-where]")?.textContent, ...box(q("[data-sport-where]")) }, state: q("[data-sport-clock]") && { says: q("[data-sport-clock]").textContent, ...box(q("[data-sport-clock]")) },
    sides: box(top.children[1].lastElementChild), sync: { says: sync.textContent, label: sync.getAttribute("aria-label"), ...box(sync) }, own: own && { says: [...own.children].map((e) => e.textContent), ...box(own) },
    logos: [...top.querySelectorAll("[data-tonight]")].map((e) => e.dataset.tonight), others: [...top.parentElement.querySelectorAll('[data-team-mark="picture"]:not([data-tonight="logo"])')].map((e) => e.parentElement.parentElement.textContent.slice(0, 40)), top: box(top), wide: document.documentElement.scrollWidth, screen: innerWidth,
  };
};

const first = {};
/** The phone as it is, at each width: pictures, and everything where it should be. `down`: whether there's a down to give. */
async function look(p, name, { down, own = null, where = null } = {}) {
  for (const w of WIDTHS) {
    await p.setViewportSize({ width: w, height: 760 });
    await p.waitForTimeout(250);
    await p.screenshot({ path: path.join(OUT, `${name}-${w}.png`) });
    if (LOOK) continue;
    const x = await p.evaluate(places, LONGEST), at = `${name} at ${w}`;
    ok(!!x.down === !!down, `${at}: ${down ? "a down" : "nobody's down"} by the clock`, x.down);
    if (x.down) {
      const f = (first[w] ??= x.down);
      ok(["left", "right", "top", "bottom"].every((k) => Math.abs(x.down[k] - f[k]) < 0.6), `${at}: the down's in its one place`, [x.down, f]);
      for (const [words, text, room] of x.fits) ok(text <= room - 4, `${at}: "${words}" fits`, `${text.toFixed(1)} of ${room}`);
    }
    for (const k of ["down", "where", "state"]) if (x[k] && x[k].width > 2) ok(x[k].right <= x.sync.left - 4 && x[k].left >= x.sides.right + 2, `${at}: the ${k}'s whole, between the score and the clock's button`, [x.sides.right, x[k], x.sync.left]);
    ok(x.sync.right <= w - 9 && x.sync.width >= 44, `${at}: the clock's button is whole`, x.sync);
    if (own) ok(JSON.stringify(x.own?.says) === JSON.stringify(own) && x.own.width <= 40 && x.sync.label.startsWith(own.join(" ")), `${at}: the button says "${own.join(" ")}", inside it`, [x.own, x.sync.label]);
    else ok(!x.own, `${at}: the button's only the clock`, x.own);
    if (where) ok(where.test(x.where.says), `${at}: it says ${where}`, x.where.says);
    if (LOGOS !== "none") ok(x.logos.length === 2 && x.logos.every((l) => l === "logo") && !x.others.length, `${at}: every logo of theirs is on tonight's colors`, [x.logos, x.others]);
    ok(x.wide <= x.screen, `${at}: no wider than the phone`);
  }
}

async function main() {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.AUTH_DATABASE_URL ?? "")) throw new Error("a local database only");
  // The recording, its moments moved to today: the punt dropped in the third quarter is now, so a clock of your own is so many minutes behind it.
  const sport = jiti("../../src/lib/sports/index.ts").sportOf("football/nfl"), kept = require("../../tests/fixtures/espn/nfl-401872958.json");
  const when = (list, re) => Date.parse(list.find((x) => re.test(x.text ?? "")).at), DROP = /S\.Neal MUFFS/;
  const on = Date.now() - when(sport.timeline(kept), DROP);
  const today = JSON.parse(JSON.stringify(kept).replace(/"(20\d\d-\d\d-\d\dT[\d:.]+Z)"/g, (_, t) => `"${new Date(Date.parse(t) + on).toISOString()}"`));
  const all = sport.timeline(today);
  const world = await live.up(pool, { summary: today, into: Math.round((Date.now() - Date.parse(all[0].at)) / MIN), speed: 1, seasons: ["matchup"] });
  world.replay.pause();
  let b = null;
  try {
    if (LOGOS !== "none") await pictures(pool, world);
    b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: 412, height: 760, headers: world.headers });
    const p = b.page;
    await p.context().addInitScript(() => document.addEventListener("DOMContentLoaded", () => document.head.appendChild(Object.assign(document.createElement("style"), { textContent: "nextjs-portal{display:none!important}" }))));
    const KEY = `gys-sport-clock:${world.league}:${world.event}`;
    const go = async (clock) => {
      await pool.query("DELETE FROM sports_places WHERE league = $1", [world.league]);
      await p.goto(`${BASE}/offline.html`, { waitUntil: "load" });
      await p.evaluate(([k, c]) => (c ? localStorage.setItem(k, JSON.stringify(c)) : localStorage.removeItem(k)), [KEY, clock]);
      const at = `${BASE}/league/${world.league}/week?page=live&league=${encodeURIComponent(world.league)}&event=${world.event}${clock ? "" : "&go=live"}`;
      // (The first time of all the dev server's still making the page, and the one before it can be sent on meanwhile.)
      await p.goto(at, { waitUntil: "load", timeout: 90_000 }).catch(() => p.goto(at, { waitUntil: "load", timeout: 90_000 }));
      await p.locator("[data-sport-live-top]").waitFor({ timeout: 90_000 });
      if (!clock) {
        const pick = p.locator('[data-watch-other="live"]');
        await pick.waitFor({ timeout: 5000 }).catch(() => {});
        if (await pick.count()) await pick.click();
        await p.getByRole("button", { name: "Show it", exact: true }).click({ timeout: 3000 }).catch(() => {});
      }
      await p.waitForTimeout(3000);
    };
    const wants = (x) => !ONLY.length || ONLY.includes(x);
    /** Just after the play whose own words match. */
    const after = (re) => when(all, re) + 1500;
    const settled = () => p.waitForFunction(() => document.querySelector("[data-fp-replay]")?.style.opacity === "1", null, { timeout: 30_000 }).catch(() => {});

    if (wants("down")) {
      await go(null);
      for (const [name, re] of [["down-a", /up the middle to ARZ \d+ for/], ["down-goal", /J\.Brissett pass short right to T\.McBride to SF 1 for 3/], ["down-flag", /Unnecessary Roughness, 15/]]) {
        world.replay.set(after(re));
        await p.waitForTimeout(14_000);
        await settled();
        await look(p, name, { down: true, where: /^Q\d \d+:\d\d$/ });
      }
    }
    if (wants("half")) {
      if (!wants("down")) await go(null);
      world.replay.set(after(/^END QUARTER 2/) + MIN);
      await p.waitForTimeout(14_000);
      await look(p, "half", { down: false, where: /^Halftime$/i });
    }
    world.replay.set(after(DROP));
    // (The server keeps what it was last told for a few seconds.)
    await new Promise((r) => setTimeout(r, 14_000));
    const mine = (mins, running = true) => ({ mode: "synced", at: Date.now() - mins * MIN, wall: Date.now(), running });
    if (wants("behind")) {
      await go(mine(3));
      await settled();
      await look(p, "behind", { down: true, own: ["3 min", "behind"] });
      await go(mine(66));
      await settled();
      await look(p, "behind-long", { down: true, own: ["1 h 6 min", "behind"] });
    }
    if (wants("paused")) {
      await go(mine(5, false));
      await settled();
      await look(p, "paused", { down: true, own: ["Paused"] });
    }
    if (wants("signal")) {
      await go(null);
      await settled();
      await p.context().setOffline(true);
      await p.locator("[data-sport-live-top] [data-catching-up]").waitFor({ timeout: 150_000 });
      await look(p, "signal", { down: false, where: /No signal|Catching up/ });
      await p.context().setOffline(false);
    }
    if (wants("final")) {
      world.replay.set(world.replay.end + 5 * MIN);
      await go(null);
      await look(p, "final", { down: false, where: /^Final/i });
    }
  } finally {
    await b?.close();
    await live.down(pool, world);
    await pool.end();
  }
  console.log(LOOK ? `pictures in ${OUT}` : failed ? `${failed} wrong, ${passed} right` : `ALL RIGHT: ${passed}`);
  if (failed) process.exitCode = 1;
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
