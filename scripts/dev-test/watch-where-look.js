// Dev-only: a show's watch along in the real app, where you are in it (src/new/show/watch-along.tsx, src/new/watch/): every state the drawing has of the clock (docs/design-round/watch-along-one-spec.md), on
// new-fixture.js's couch, pictured at each width under the drawing's own names (watch-lab-shots.js), with everything checked for being whole, on the phone and big enough for a thumb. A game's are couch-score.js's.
//
//   BASE=http://localhost:3079 node scripts/dev-test/watch-where-look.js [--out=.ui-atlas/watch-where] [--widths=412,390,360] [--height=760] [--look] [--only=start,paused] [--cast=<file of pictures>]
//
//   sam, Episode 4 on his own copy, with 5 out too: start start-seen start-seen-more start-open start-typing start-slip start-part | first late rec-twice where where-past paused asleep asleep-where gone ended
//   back: the phone's own Back, out of each of its sheets, then out of it, then to where he came from
//   alex, Episode 6 to come: soon-start days-off (three days) soon (three hours)
//   alex, Episode 6 on the air: start-live live where-live live-moved live-late
//   sam with 2, 6 and 12 in it, and alex's start with 1, 2 and 10 games that lock as he does (both put into what the app reads, so nobody's made for it):
//     people-2-start people-2 people-2-who people-2-paused, people-6…, people-12…, games-1 games-2 games-10
//   --look: pictures alone, nothing checked
//
// Needs the dev server (BASE) on the same local database as AUTH_DATABASE_URL here; zt rows only, taken out after. Exits 1 with what was wrong.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const fixture = require("./new-fixture");

const args = process.argv.slice(2);
const arg = (k, d = "") => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const OUT = path.resolve(arg("out", ".ui-atlas/watch-where")), LOOK = args.includes("--look"), ONLY = arg("only").split(",").filter(Boolean), H = Number(arg("height", "760"));
const WIDTHS = arg("widths", "412,390,360").split(",").map(Number), MIN = 60_000;
const DB = process.env.AUTH_DATABASE_URL ?? "";
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(DB)) throw new Error("a local database only");
fs.mkdirSync(OUT, { recursive: true });
let [passed, failed] = [0, 0];
const ok = (cond, what, more = "") => {
  if (cond) passed++;
  else failed++;
  if (!cond) console.log(`  NO  ${what}: ${typeof more === "string" ? more : JSON.stringify(more)}`);
};
const wants = (...names) => !ONLY.length || names.some((x) => ONLY.includes(x));

/** What's wrong with what's on the screen. (Run in the page.) */
const places = () => {
  const layer = [...document.querySelectorAll("[role=dialog]")].filter((e) => e.getBoundingClientRect().width).pop() ?? document.querySelector("[data-watch-along]") ?? document.body;
  const box = (e) => e.getBoundingClientRect(), slides = (e) => e.closest("[data-slides], .overflow-x-auto"), vis = (e) => box(e).width > 0 && getComputedStyle(e).visibility !== "hidden" && !e.closest(".sr-only");
  const text = (e) => (e.getAttribute?.("aria-label") ?? e.textContent).trim().replace(/\s+/g, " ").slice(0, 44);
  const all = [...layer.querySelectorAll("*")].filter(vis), leaf = all.filter((e) => !e.children.length && e.textContent.trim());
  return {
    cut: leaf.filter((e) => !slides(e) && !e.closest("[data-may-cut]") && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === "hidden").map(text),
    off: leaf.filter((e) => !slides(e) && (box(e).right > innerWidth + 1 || box(e).left < -1)).map(text),
    small: all.filter((e) => e.matches("button, a[href]") && !/^Emoji/.test(text(e)) && !e.closest("[data-talk], li, p")).filter((e) => box(e).height < 40 || box(e).width < 40).map((e) => `${text(e)} ${Math.round(box(e).width)}x${Math.round(box(e).height)}`),
    wide: document.documentElement.scrollWidth,
    screen: innerWidth,
  };
};
/** The last look asked for, for what a page throws after it. */
let at = "the first page";
async function look(p, name) {
  at = name;
  if (!wants(name)) return;
  for (const w of WIDTHS) {
    await p.setViewportSize({ width: w, height: H });
    await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(OUT, `${name}-${w}.png`) });
    if (LOOK) continue;
    const x = await p.evaluate(places), here = `${name} at ${w}`;
    ok(!x.cut.length, `${here}: nothing cut off`, x.cut);
    ok(!x.off.length, `${here}: nothing off the side`, x.off);
    ok(!x.small.length, `${here}: every button's big enough for a thumb`, x.small);
    ok(x.wide <= x.screen, `${here}: no wider than the phone`, x.wide);
  }
  await p.setViewportSize({ width: WIDTHS[0], height: H });
  await p.waitForTimeout(150);
}

// Names of every length a couch has.
const CROWD = ["Christopher", "Jo", "Priya", "Maximilian", "Dana", "Theo", "Nina", "Beatriz", "Omar", "Harriet", "Lee"];
/** So many in it with you (you're one of them): one a little ahead, one behind, one stopped. */
const crowd = (n, at) => CROWD.slice(0, n - 1).map((name, i) => ({ userId: `zt-crowd-${i}`, name, episode: 4, mode: "stream", at: Math.max(0, at + [1, -2, 200, 0, -150][i % 5] * 1000), running: i % 5 !== 3, ad: false }));
/** What the app's read, with something put in it. */
const put = async (p, re, change) => {
  await p.unroute(re).catch(() => {});
  // (A release reads several of a screen's at once, src/new/data.ts: told not to, it reads each by itself.)
  await p.route(/\/api\/screen\?/, (route) => route.fulfill({ json: { parts: [], off: true } }));
  await p.route(re, async (route) => {
    // (With the phone's own cookies said: a release's are for https alone, and only a browser takes localhost for that.)
    const res = await route.request().allHeaders().then((headers) => route.fetch({ headers })).catch(() => null);
    if (!res || !res.ok()) return route.continue().catch(() => {});
    const body = await res.json();
    change(body);
    await route.fulfill({ response: res, json: body }).catch(() => {});
  });
};

async function main() {
  const pool = new Pool({ connectionString: DB });
  const fx = await fixture.up(pool);
  const open1 = [];
  const person = async (who) => {
    const b = await open({ user: fixture.username(who), pass: fixture.PASSWORD, width: WIDTHS[0], height: H, headers: { "x-gys-gifs": "off" } });
    open1.push(b);
    const p = b.page;
    await p.context().addInitScript(() => document.addEventListener("DOMContentLoaded", () => document.head.appendChild(Object.assign(document.createElement("style"), { textContent: "nextjs-portal{display:none!important}" }))));
    p.on("pageerror", (e) => ok(false, `${who}: no page errors, by "${at}"`, (e.stack ?? e.message).slice(0, 1200)));
    const seen = (sel) => p.locator(sel).filter({ visible: true });
    const tap = async (sel, ms = 450) => { await seen(sel).first().click({ timeout: 10_000 }); await p.waitForTimeout(ms); };
    const go = async (n, saved = null, answer = null) => {
      await p.goto(`${BASE}/offline.html`, { waitUntil: "load" });
      await p.evaluate(([sid, n, v, a]) => {
        for (const k of Object.keys(localStorage)) if (k.startsWith("gys-watch") || k.startsWith("gys-live-behind") || k === "gys.in-hand") localStorage.removeItem(k);
        if (v) localStorage.setItem(`gys-watch:${sid}:${n}`, JSON.stringify(v));
        if (a) localStorage.setItem(`gys-watch-ads:${sid}`, JSON.stringify(a));
      }, [fx.seasonId, n, saved, answer]);
      const at = `${BASE}/show/${fx.seasonId}/tonight?page=watch&ep=${n}`;
      await p.goto(at, { waitUntil: "load", timeout: 120_000 }).catch(() => p.goto(at, { waitUntil: "load", timeout: 120_000 }));
      await p.locator("[data-watch-along]").waitFor({ timeout: 90_000 });
      await p.waitForTimeout(2200);
    };
    const clock = async () => Number(await p.locator("[data-watch-clock]").first().getAttribute("data-watch-clock")) * 1000;
    const slide = async (secs) => { await p.locator("[data-slider] input").fill(String(secs * 1000)); await p.evaluate(() => document.activeElement?.blur()); await p.waitForTimeout(300); };
    return { p, go, tap, seen, clock, slide };
  };
  /** A clock kept on the phone: this far in, left this many minutes ago. */
  const kept = (min, ago, { running = true, mode = "stream" } = {}) => ({ at: min * MIN, savedAt: Date.now() - ago * MIN, mode, clock: { at: min * MIN, since: running ? Date.now() - ago * MIN : null }, spot: { told: min * MIN, taps: [], back: 0, soon: 0, slowed: 0, still: 0 }, runtimeMs: 66 * MIN, told: true });
  try {
    await pool.query(`UPDATE shows SET art_url = '/mock/showcase/art/survivor.jpg', listing = coalesce(listing, '{}') || '{"network":"CBS"}' WHERE slug = 'zt-nd-survivor'`);
    const sam = await person("sam"), { p, go, tap, clock, slide, seen } = sam;
    for (const n of [2, 6, 12]) {
      if (!wants(...["-start", "", "-who", "-paused"].map((x) => `people-${n}${x}`))) continue;
      const began = Date.now();
      await put(p, /\/api\/seasons\/[^/]+\/watch(\/4(\/session)?)?\?/, (body) => body && "now" in body && (body.now = crowd(n, 9 * MIN + Date.now() - began)));
      await go(4, null, { copy: "stream", lengths: { 4: 64 * MIN }, counts: false });
      await look(p, `people-${n}-start`);
      await tap('[data-start="join"]', 2500);
      await look(p, `people-${n}`);
      await tap("[data-watch-head] [data-who]", 700);
      await look(p, `people-${n}-who`);
      if (wants(`people-${n}-who`)) {
        const far = (await p.locator("[role=dialog] [data-person-where]").allInnerTexts()).slice(1).map((t) => Number(/(\d+) min/.exec(t)?.[1] ?? NaN)).filter((x) => x);
        ok(far.every((x, i) => !i || x >= far[i - 1]), `${n} with him: nearest first`, far);
      }
      await p.keyboard.press("Escape");
      await p.waitForTimeout(600);
      await tap("[data-pause]", 900);
      await look(p, `people-${n}-paused`);
    }
    await p.unrouteAll({ behavior: "ignoreErrors" });
    await go(4);
    await look(p, "start");
    // Two episodes out: two ways on under Start, and more than this one is said in the ask.
    if (wants("start-seen", "start-seen-more")) {
      ok((await seen("[data-start-foot] button").count()) === 3, "two ways on under Start, two episodes out", await seen("[data-start-foot]").innerText());
      await tap('[data-start="seen"]', 900);
      await look(p, "start-seen");
      await tap("[data-step-guard-pick]", 700);
      ok(await seen("[data-step-picker]").count(), "more than that opens the picker");
      await look(p, "start-seen-more");
      await p.keyboard.press("Escape");
      await p.waitForTimeout(600);
      await go(4);
    }
    if (wants("start-open", "start-typing", "start-slip")) {
      await tap("[data-length]");
      await look(p, "start-open");
      await p.locator("[data-len=h]").focus();
      await p.keyboard.type("1");
      await p.keyboard.press("Enter");
      await p.keyboard.type("30");
      await look(p, "start-typing");
      await p.locator("[data-len=h]").fill("");
      await p.locator("[data-len=m]").fill("12");
      await tap("[data-length-set]");
      await look(p, "start-slip");
      await p.locator("[data-len=m]").fill("");
      await tap("[data-length-set]");
    }
    await tap("[data-copy=rec]");
    await tap("[data-start]", 1500);
    ok((await clock()) < 20_000, "it starts at the beginning", await clock());
    await look(p, "first");
    // What a recording has: the ads skipped once (nothing to say of it but the minutes), twice in a moment, then back half a minute.
    const t0 = await clock();
    await p.waitForTimeout(6000);
    await tap("[data-clock]");
    await look(p, "where");
    await slide(12 * 60);
    await look(p, "where-past");
    await tap("[data-sheet-done]", 900);
    const t1 = await clock();
    ok(Math.abs(t1 - 12 * MIN) < 5000, "set to twelve minutes", [t0, t1]);
    await look(p, "set");
    await p.waitForTimeout(1000);
    await tap("[data-skipped]", 900);
    await look(p, "rec-skipped");
    // (Undo has its place for a few seconds.)
    await seen("[data-soon]").waitFor({ timeout: 30_000 });
    await p.waitForTimeout(1200); // (Just turned back, it hears nothing for a moment.)
    await tap("[data-soon]", 900);
    await look(p, "late");
    await tap("[data-pause]", 900);
    await look(p, "paused");
    ok((await clock()) === (await p.waitForTimeout(1500).then(clock)), "paused, the clock's still");
    await tap("[data-go]", 900);
    await go(4, kept(25, 40), { copy: "rec", lengths: {}, counts: false });
    ok(await seen("[data-away]").count(), "left forty minutes: all of it's covered");
    await look(p, "asleep");
    await tap("[data-other-time]", 700);
    await look(p, "asleep-where");
    await go(4, kept(25, 8), { copy: "rec", lengths: {}, counts: false });
    await look(p, "gone");
    await go(4, kept(65.8, 0), { copy: "stream", lengths: { 4: 66 * MIN }, counts: false });
    await p.waitForTimeout(16_000);
    await look(p, "ended");
    if (wants("back")) {
      // The phone's own Back, out of each sheet of its, then out of it, then to where they came from.
      const back = async () => { await p.evaluate(() => history.back()); await p.waitForTimeout(1100); };
      const there = () => p.evaluate(() => ({ sheets: [...document.querySelectorAll("[role=dialog][data-open]")].filter((e) => e.getBoundingClientRect().width && !e.querySelector("[data-watch-along]") && !e.closest("[data-watch-along]")).length, along: !!document.querySelector("[data-watch-along]"), at: location.pathname + location.search }));
      await go(4, null, { copy: "stream", lengths: { 4: 64 * MIN }, counts: false });
      await p.goto(`${BASE}/show/${fx.seasonId}/episodes`, { waitUntil: "load" });
      await p.waitForTimeout(2500);
      await p.goto(`${BASE}/show/${fx.seasonId}/tonight`, { waitUntil: "load" });
      await p.waitForTimeout(3000);
      await p.locator('[data-start-go="4"]').filter({ visible: true }).first().click({ timeout: 30_000 });
      await p.locator("[data-watch-along]").waitFor({ timeout: 30_000 });
      await p.waitForTimeout(1500);
      const out = async (what, sel) => {
        const before = await there();
        await tap(sel, 900);
        const open = await there();
        ok(open.sheets > before.sheets, `back: ${what} opens`, open);
        await back();
        const now = await there();
        ok(now.sheets === before.sheets && now.along && now.at === before.at, `back: out of ${what}, and it's the watch along`, now);
      };
      await out("part way through", '[data-start="set"]');
      await tap('[data-start="stream"]', 1500);
      await out("the clock's sheet", "[data-clock]");
      await out("who's with you", "[data-watch-head] [data-who]");
      await tap("[data-pause]", 900);
      await back();
      const left = await there();
      ok(!left.along && /\/tonight$/.test(left.at), "back: out of the watch along, and it's Tonight", left);
      ok(await p.locator('[data-watch-rejoin="4"]').filter({ visible: true }).count(), "back: with the way in again on its button");
      await back();
      ok(/\/episodes$/.test((await there()).at), "back: then where he came from", (await there()).at);
    }
    if (wants("soon", "soon-start", "days-off")) {
      // Episode 6, three days off; then three hours.
      const alex = await person("alex");
      await alex.go(6);
      await look(alex.p, "soon-start");
      await alex.tap("[data-start=soon]", 1500);
      ok(/airs/.test(await alex.seen("[data-watch-early]").innerText()) && (await alex.seen("[data-airs]").count()) === 1, "days off, it says the day it airs", await alex.seen("[data-watch-early]").innerText());
      await look(alex.p, "days-off");
      await pool.query(`UPDATE show_seasons SET premiere_date = ((now() AT TIME ZONE air_tz) + interval '3 hours')::date - 35, air_time = ((now() AT TIME ZONE air_tz) + interval '3 hours')::time WHERE id = $1`, [fx.seasonId]);
      await alex.go(6);
      if (await alex.seen("[data-start=soon]").count()) await alex.tap("[data-start=soon]", 1500);
      ok(!(await alex.seen("[data-airs]").count()), "three hours off, it counts down", await alex.seen("[data-watch-early]").innerText());
      await look(alex.p, "soon");
    }
    const games = [1, 2, 10].filter((n) => wants(`games-${n}`));
    if (!games.length && !wants("start-live", "live", "where-live", "live-moved", "live-late")) return;
    await pool.query(`UPDATE show_seasons SET premiere_date = ((now() AT TIME ZONE air_tz) - interval '12 minutes')::date - 35, air_time = ((now() AT TIME ZONE air_tz) - interval '12 minutes')::time WHERE id = $1`, [fx.seasonId]);
    const alex = await person("alex");
    for (const n of games) {
      await put(alex.p, /\/watch\/6\/locks/, (body) => (body.locks = Array.from({ length: n }, (_, i) => ({ ...body.locks[i % body.locks.length], leagueId: `${body.locks[i % body.locks.length].leagueId}${i || ""}`, name: ["Couch Cup", "The Long Weekend Pool", "Lineup League", "Jo"][i % 4] }))));
      await alex.go(6);
      await look(alex.p, `games-${n}`);
    }
    await alex.p.unrouteAll({ behavior: "ignoreErrors" });
    await alex.go(6);
    await look(alex.p, "start-live");
    await alex.tap("[data-start]", 1500);
    await look(alex.p, "live");
    await alex.tap("[data-clock]");
    await look(alex.p, "where-live");
    await alex.tap("[data-move='-30000']");
    await alex.tap("[data-sheet-done]", 900);
    await look(alex.p, "live-moved");
  } catch (e) {
    for (const [i, b] of open1.entries()) await b.page.screenshot({ path: path.join(OUT, `stopped-here${i || ""}.png`) }).catch(() => {});
    throw e;
  } finally {
    for (const b of open1) await b.close().catch(() => {});
    await fixture.down(pool).catch((e) => console.error(e));
    await pool.end();
  }
  console.log(LOOK ? `pictures in ${OUT}` : failed ? `${failed} wrong, ${passed} right` : `ALL RIGHT: ${passed}`);
  if (failed) process.exitCode = 1;
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
