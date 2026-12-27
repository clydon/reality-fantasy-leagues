// Dev-only check of "Who outlasts whom" with everybody in it (the user, 2026-12-26: a question never picks a person out; docs/PLAN-story-games.md, "The last two that picked somebody out"), over the real
// routes and on a phone, on story-fixture.js's made-up competition with as many people in it as asked for (made-up names, drawn faces):
//   - Ada starts one from the gallery, and one typed as "3 pairs": everybody's in a pair in both, and nobody twice; an odd one out makes a three; Rose and two computer players are in it;
//   - she picks on the page: a tap, the next one comes; a double tap picks once; the arrows go back; then all of hers at once, one changed, saved; the page folds to her picks;
//   - an answer that isn't one of its pair is refused; nobody sees anybody's before it locks;
//   - Episodes 1 to 4 watched: each reveal says that night's pairs and never the season's so far again, the nights add up to the table, and the page has each pair as it stands.
//
//   BASE=http://localhost:3079 node scripts/dev-test/check-pairs.js [--people=20,25,7,4] [--width=412] [--out=<folder for its pictures>]
//
// Needs the dev server on BASE running this checkout with no bot, and the same database (one on this PC). Cleans up after itself.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, api, BASE } = require("./browser");
const fixture = require("./story-fixture");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
const { svgOf, BASES, isHuman } = jiti("../../src/lib/face/draw.ts");
const { dealtFace, partsOf } = jiti("../../src/lib/faces.ts");
const G = require("../../src/lib/game/start-gallery/index.js");

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;
const WIDTH = Number(arg("width", 412));
const OUT = arg("out", ".ui-atlas/pairs");
let failed = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok ? "" : `\n      ${(typeof detail === "string" ? detail : JSON.stringify(detail) ?? "").slice(0, 900)}`}`);
  if (!ok) failed++;
};
const people = BASES.filter(isHuman);
const COLOURS = ["#3d6fb4", "#b4553d", "#3d9b6b", "#8a5bb0", "#b08a3d", "#4b8f9b"];
/** A made-up person, drawn: never anybody. */
const photo = (name) => {
  const n = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const parts = { ...partsOf(dealtFace(name)), base: people[n % people.length], mouth: ["smile", "grin", "smirk", "oh"][n % 4] };
  return `data:image/svg+xml;base64,${Buffer.from(svgOf({ ...parts, colour: COLOURS[n % COLOURS.length] }, 400)).toString("base64")}`;
};

async function round(pool, n) {
  console.log(`\n${n} people`);
  const fx = await fixture.up(pool, { aired: 4, contest: true, told: true, people: n, photo });
  const S = `/api/seasons/${fx.seasonId}`;
  const as = {};
  for (const who of ["ada", "rose"]) as[who] = await api({ user: fixture.username(who), pass: fixture.PASSWORD });
  const base = G.baseById("pairs");
  const start = (spec, name, bots) => as.ada.call("POST", `${S}/start?couch=${fx.couchId}`, { spec: { ...spec, span: { from: 1, to: null } }, name, tell: false, bots, another: true });
  const typed = structuredClone(base.spec);
  typed.ask[0].pairs = 3;
  const [made, said] = [await start(structuredClone(base.spec), "Who outlasts whom", 2), await start(typed, "Three pairs", 0)];
  check(made.status === 200 && said.status === 200, "both start", [made.body, said.body]);
  if (made.status !== 200) return;
  const L = made.body.leagueId;
  const read = async (who, league = L) => (await as[who].call("GET", `${S}/answers?league=${league}`)).body.questions?.find((q) => q.answer === "pairs");
  const q = await read("ada");
  if (!q?.pairs) return check(false, "her pairs are there", q);
  const want = Math.min(12, Math.floor(n / 2));
  const whole = (x) => x.pairs.length === want && new Set(x.pairs.flatMap((p) => p.faces.map((f) => f.id))).size === n && x.pairs.reduce((k, p) => k + p.faces.length, 0) === n;
  check(whole(q), `${want} pairs, everybody in one and only one (${q.pairs.map((p) => p.faces.length).join(" ")})`, q.pairs);
  if (said.status === 200) check(whole(await read("ada", said.body.leagueId)), "and as many in the one typed as three");
  const j = await as.rose.call("POST", `/api/couches/${fx.couchId}/games/${L}`, { action: "join", start: 1 });
  check(j.status === 200, "Rose joins", j.body);
  const stranger = q.pairs[1].faces[0].id;
  check((await as.rose.call("POST", `${S}/answers?league=${L}`, { answers: { [q.id]: { [q.pairs[0].key]: stranger } } })).status === 400, "somebody who isn't in the pair is refused");
  const roses = Object.fromEntries(q.pairs.map((p) => [p.key, p.faces[0].id]));
  check((await as.rose.call("POST", `${S}/answers?league=${L}`, { answers: { [q.id]: roses } })).status === 200, "Rose picks in every one");

  // ---------- on the phone ----------
  const { page, close } = await open({ user: fixture.username("ada"), pass: fixture.PASSWORD, width: WIDTH, height: 760 });
  const shot = async (name, whole = false) => page.screenshot({ path: path.join(OUT, `${n}-${name}-${WIDTH}.png`), fullPage: whole });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${BASE}/show/${fx.seasonId}/game/${L}`, { waitUntil: "domcontentloaded", timeout: 180000 });
  const box = page.locator("[data-answer-pairs]").first();
  await box.waitFor({ timeout: 120000 });
  await page.waitForTimeout(1500);
  await shot("page");
  await box.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 150));
  await page.waitForTimeout(500);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(wide <= 0, "nothing's wider than the phone", wide);
  await shot("first");
  const face = (p, i) => page.locator(`[data-answer-pair="${p.key}:${p.faces[i].id}"]`);
  const picks = {};
  if (want > 2) {
    const tall = () => box.evaluate((el) => Math.round(el.getBoundingClientRect().height));
    const was = await tall();
    check((await box.getAttribute("data-pairs-at")) === "1", "it opens on the first");
    await face(q.pairs[0], 0).dblclick();
    await page.waitForTimeout(700);
    check((await box.getAttribute("data-pairs-at")) === "2", "a double tap picks once and the second comes", await box.getAttribute("data-pairs-at"));
    await page.locator("[data-pairs-back]").click();
    await page.waitForTimeout(400);
    check((await face(q.pairs[0], 0).getAttribute("aria-pressed")) === "true", "back a pair, and it's picked");
    await shot("back");
    await page.locator("[data-pairs-next]").click();
    picks[q.pairs[0].key] = q.pairs[0].faces[0].id;
    for (const [i, p] of q.pairs.entries()) {
      if (!i) continue;
      await page.waitForFunction((k) => document.querySelector("[data-answer-pairs]")?.getAttribute("data-pairs-at") === String(k), i + 1, { timeout: 5000 });
      await page.waitForTimeout(320);
      const side = i % p.faces.length;
      if (p.faces.length > 2) await shot("three");
      await face(p, side).click();
      picks[p.key] = p.faces[side].id;
      if (i === 3) {
        await page.waitForTimeout(150);
        await shot("tapped");
      }
    }
    await page.waitForFunction(() => document.querySelector("[data-answer-pairs]")?.getAttribute("data-pairs-at") === "all", null, { timeout: 5000 });
    check((await tall()) === was, "all of hers, in the height the first had", [was, await tall()]);
    await page.waitForTimeout(300);
    await shot("picked");
    // One changed, from there and back to there.
    const p = q.pairs[want - 1];
    await page.locator(`[data-pair-mine="${p.key}"]`).click();
    await page.waitForTimeout(400);
    const other = p.faces.findIndex((f) => f.id !== picks[p.key]);
    await face(p, other).click();
    picks[p.key] = p.faces[other].id;
    await page.waitForFunction(() => document.querySelector("[data-answer-pairs]")?.getAttribute("data-pairs-at") === "all", null, { timeout: 5000 });
  } else
    for (const p of q.pairs) {
      await face(p, 1).click();
      picks[p.key] = p.faces[1].id;
    }
  await shot("before-save", true);
  const save = page.locator("[data-sheet-save]").first();
  check(/save my picks/i.test(await save.innerText()), "Save says they're picks", await save.innerText());
  await save.click();
  await page.locator("[data-questions-state=saved]").waitFor({ timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(600);
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot("saved");
  const mine = (await read("ada")).mine;
  check(JSON.stringify(Object.entries(mine ?? {}).sort()) === JSON.stringify(Object.entries(picks).sort()), "saved as she picked them", [mine, picks]);
  check(!(await read("ada")).people.length, "nobody's picks show before it locks");

  // ---------- watched ----------
  let nights = 0;
  for (let ep = 1; ep <= 4; ep++) {
    const r = await as.ada.call("POST", `${S}/reveal`, { episode: ep, couch: fx.couchId });
    const text = JSON.stringify(r.body);
    const rows = [...text.matchAll(/\{"ask":"Who outlasts whom\?".*?"rule":"[^"]*"/g)].map((m) => JSON.parse(`${m[0]}}`));
    const row = rows[0];
    console.log(`      Episode ${ep}: ${row ? `${row.said} · ${row.mark} · ${row.payoff} · ${row.rule}` : "no pair settled"}`);
    nights += Number(/^\+(\d+)$/.exec(row?.amount ?? "")?.[1] ?? 0);
    const at = await read("ada");
    if (ep === 4) {
      const me = at.people.find((x) => x.you);
      const all = Object.values(at.verdict?.each ?? {});
      check(all.length === want, "every pair has where it stands", at.verdict);
      check(me.earned === nights, `the nights add up to the table (${nights})`, me);
      check(at.people.length === 4 && at.people.every((x) => Object.keys(x.answer).length === want), "the computer players picked in every one", at.people);
    }
  }
  await page.goto(`${BASE}/show/${fx.seasonId}/game/${L}`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(4000);
  await shot("watched", true);
  const how = page.locator("[data-pairs-went]").first();
  console.log(`      its page has each pair: ${await how.count() ? (await how.locator("[data-question-mine]").innerText()).replace(/\n/g, " ") : "not on the page itself"}`);
  for (const tab of ["CALLS", "STANDINGS"]) {
    const t = page.getByRole("tab", { name: new RegExp(`^${tab}$`, "i") }).or(page.getByRole("button", { name: new RegExp(`^${tab}$`, "i") })).first();
    if (!(await t.count())) continue;
    await t.click();
    await page.waitForTimeout(1200);
    await shot(tab.toLowerCase(), true);
  }
  await page.goto(`${BASE}/show/${fx.seasonId}/games`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(4000);
  await shot("card");
  check(!errors.length, "no errors on the page", errors);
  await close();
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  try {
    for (const n of arg("people", "20,25,7,4").split(",").map(Number)) await round(pool, n);
  } catch (e) {
    failed++;
    console.error(e);
  } finally {
    await fixture.down(pool);
    await pool.end();
  }
  console.log(failed ? `\n${failed} failed` : "\nAll passed");
  process.exit(failed ? 1 : 0);
})();
