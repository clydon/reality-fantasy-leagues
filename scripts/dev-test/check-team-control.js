// Dev-only check, and the round's frames, for Your team as one control (D4b round 1: docs/design-round/team-control-spec.md,
// -first-view.md; src/new/couch/gallery-bold/team-control.tsx). On the setup screen's Your team for each base game named, at
// --width, on new-fixture's couch and season:
//   - Your team opens on the control, before the row's other changes: a person a pick, the ones that score lit, and its line;
//   - the ways to score are the engine's: a game scored by place offers one ("They all count"), one scored by moments three, and
//     each way is named with the number a tap on it starts with (switching ways keeps how many score);
//   - a draft nobody shares: the count's line names the cast for the couch, + stops at the limit, the tap past it changes nothing
//     and says why (to a screen reader too), and Make it shared there makes the draft shared, said in full on a toast whose Undo
//     takes it back; shared, the count goes past the limit;
//   - Done: the Your team row says the team in the control's own sentence.
// Frames: <outDir>/<width>-team-<base>.png (as it opens), -way (another way to score chosen), -limit (the tap past the cast's
// limit), -shared (after Make it shared, its toast up).
//
//   npm run dev  (or a second server, and BASE=http://localhost:3013 for this script)
//   node scripts/dev-test/check-team-control.js <outDir> [--width=390] [--bases=outlast,guillotine,fantasy,bestball,auction] [--art] [--keep] [--before]
//   --before: a story's before (an earlier build checked out on the same screens): Your team as it opens, shot, no checks.
//
// Brings new-fixture.js up and takes it down (--keep leaves it); touches zt rows only; refuses a non-local database. Shares
// new-fixture's couch with other checks: never run two at once. About a minute.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, api: signIn, BASE } = require("./browser");
const fixture = require("./new-fixture");
const C = require("../../src/lib/game/start-gallery/index.js");
const { overlapsIn } = require("./overlaps");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-team-control runs against a local database only");
const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--"));
if (!out) throw new Error("usage: check-team-control.js <outDir> [--width=390] [--bases=a,b] [--art] [--keep]");
fs.mkdirSync(out, { recursive: true });
const opt = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || `--${k}=${d}`).slice(k.length + 3);
const WIDTH = Number(opt("width", "390"));
const KEEP = args.includes("--keep");
const BEFORE = args.includes("--before");
/** A draft nobody shares scored by place (all count), one scored by moments (all count as its best N of N), a lineup anyone can share,
 *  best ball, and an auction (fitted on a small cast). */
const BASES = opt("bases", "outlast,guillotine,fantasy,bestball").split(",");

let failures = 0;
function check(ok, label, detail) {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${!ok && detail ? `\n      ${detail}` : ""}`);
}

(async () => {
  const pool = new Pool({ connectionString: DB });
  let fx = null;
  let browser = null;
  try {
    fx = await fixture.up(pool, { art: args.includes("--art") });
    const jordan = await signIn({ user: "zt_nd_jordan", pass: fixture.PASSWORD });
    const wz = await jordan.call("GET", `/api/seasons/${fx.seasonId}/start?couch=${fx.couchId}&wizard=1`);
    if (wz.status !== 200 || !wz.body.wizard) throw new Error(`the wizard's page: ${wz.status}`);
    const pg = C.pageFacts(wz.body.wizard.page);
    console.log(`  the page: ${pg.pool} still in, ${pg.couch} of you`);

    const b = await open({ user: "zt_nd_jordan", pass: fixture.PASSWORD, width: WIDTH, height: 844, motion: "off" });
    browser = b;
    const { page } = b;
    const overlaps = [];
    const shot = async (n) => {
      await page.screenshot({ path: path.join(out, `${WIDTH}-${n}.png`) });
      const hits = await overlapsIn(page, 844).catch(() => []);
      if (hits.length) overlaps.push({ frame: `${WIDTH}-${n}`, hits });
      for (const h of hits) console.log(`OVERLAP ${WIDTH}-${n}: "${h[0]}" over "${h[1]}"`);
    };
    const tap = async (sel) => {
      const el = page.locator(sel).first();
      await el.scrollIntoViewIfNeeded().catch(() => {});
      await el.click();
      await page.waitForTimeout(300);
    };
    const T = "[data-team-control]";
    /** What the control shows: seats, lit seats, the line, how many each, the chosen way and every way's title. */
    const read = () =>
      page.locator(T).first().evaluate((el) => ({
        seats: el.querySelectorAll("[data-team-seat]").length,
        lit: el.querySelectorAll("[data-team-seat][data-lit]").length,
        line: (el.querySelector("[data-team-line]") || {}).textContent || "",
        each: Number((el.querySelector('[data-team-value="each"]') || {}).textContent || 0),
        way: (el.querySelector('[data-team-way][aria-checked="true"]') || { getAttribute: () => null }).getAttribute("data-team-way"),
        ways: Object.fromEntries([...el.querySelectorAll("[data-team-way]")].map((w) => [w.getAttribute("data-team-way"), (w.querySelector("b") || {}).textContent || ""])),
        limit: (el.querySelector("[data-team-limit]") || {}).textContent || "",
        share: !!el.querySelector("[data-team-share]"),
        one: !!el.querySelector("[data-team-ways-one]"),
        heard: (el.querySelector(".sr-only[aria-live]") || {}).textContent || "",
        first: (() => {
          // Nothing of the row's other changes above the control (the first-view doc: the team leads the level).
          const lead = document.querySelector("[data-gallery-change-lead]");
          return !lead || !!(el.compareDocumentPosition(lead) & Node.DOCUMENT_POSITION_FOLLOWING);
        })(),
      }));
    /** Start a game's sheet, fresh, on a base's setup screen, its Your team open. */
    const openTeam = async (id) => {
      await page.goto(`${BASE}/show/${fx.seasonId}/games`);
      await page.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
      await page.locator('[data-start-row="start"], [data-play-start]').first().click({ timeout: 60000 });
      await page.locator("[data-gallery=gallery]").waitFor({ timeout: 60000 });
      await page.waitForTimeout(400);
      // A category's lead (Fantasy league leads its own) is its big tile; the rest are squares.
      await tap(`[data-gallery-base="${id}"], [data-gallery-lead="${id}"]`);
      await page.locator(`[data-gallery-base-open="${id}"]`).waitFor({ timeout: 20000 });
      await tap('[data-gallery-row="play"]');
      await page.locator("[data-gallery-done]").waitFor({ timeout: 20000 });
      if (!(await page.locator(T).count())) await tap('[data-gallery-choice="size"]');
      await page.locator(T).first().scrollIntoViewIfNeeded().catch(() => {});
      await page.waitForTimeout(300);
    };

    for (const id of BASES) {
      const base = C.baseById(id);
      if (!base) throw new Error(`no base ${id}`);
      await openTeam(id);
      if (BEFORE) {
        await page.locator(`[data-gallery-choice="size"], ${T}`).first().scrollIntoViewIfNeeded().catch(() => {});
        await page.waitForTimeout(300);
        await shot(`team-${id}`);
        continue;
      }
      check((await page.locator(T).count()) === 1, `${id}: Your team opens on the one control`);
      let s = await read();
      check(s.first, `${id}: ...before the row's other changes`);
      await shot(`team-${id}`);
      // The ways are the engine's: scored by place, everyone counts (one line, no choice); scored by moments, three ways.
      const byPlace = ((C.expand(base.spec) || {}).score || {}).by === "place";
      check(byPlace ? s.one && !Object.keys(s.ways).length : Object.keys(s.ways).length === 3, `${id}: the ways to score are the ones it plays (${byPlace ? "by place: they all count" : "by moments: three"}; shown ${s.one ? "one line" : Object.keys(s.ways).join(", ")})`);
      const scoring = s.one || s.way === "all" ? s.each : Number((s.ways[s.way] || "").match(/\d+/)?.[0] || 0);
      check(s.seats === s.each && s.lit === scoring, `${id}: a seat a pick (${s.seats} for ${s.each}), the ones that score lit (${s.lit} of ${scoring})`);
      // Every way names the number a tap on it starts with.
      for (const w of ["best", "start"].filter((x) => x !== s.way && s.ways[x])) {
        const said = Number((s.ways[w].match(/\d+/) || [])[0]);
        await tap(`${T} [data-team-way="${w}"]`);
        const now = await read();
        const lit = now.lit;
        check(now.way === w && lit === said, `${id}: "${s.ways[w]}" starts with ${said} scoring (${lit} lit: "${now.line}")`);
        await page.locator(T).first().scrollIntoViewIfNeeded().catch(() => {});
        await shot(`team-${id}-way`);
        // Back to the way it had, for the limit below.
        await tap(`${T} [data-team-way="${s.way}"]`);
        break;
      }
      s = await read();
      // A draft nobody shares: the cast's limit, the stop, the tap past it, and sharing offered there.
      if (/when nobody shares/.test(s.limit)) {
        const limit = Math.max(1, Math.floor(pg.pool / pg.couch));
        check(new RegExp(`^${pg.pool} [a-z]+ still in for ${pg.couch} of you`).test(s.limit) && s.limit.includes(`up to ${limit} each`), `${id}: the count names the cast for the couch ("${s.limit.trim()}")`);
        for (let i = 0; i < 16 && (await read()).each < limit; i++) await tap(`${T} [data-team-step="each-more"]`);
        const at = await read();
        // The tap past it: the + is aria-disabled there (reached and heard, not done), which Playwright won't click unforced.
        await page.locator(`${T} [data-team-step="each-more"]`).first().click({ force: true });
        await page.waitForTimeout(300);
        const past = await read();
        check(at.each === limit && past.each === limit, `${id}: + stops at the cast's limit (${at.each} → ${past.each}, limit ${limit})`);
        check(/Make it shared/.test(past.heard), `${id}: the tap past it says why, to a screen reader too ("${past.heard}")`);
        check(past.share, `${id}: at the limit, Make it shared is offered there`);
        await page.locator(T).first().scrollIntoViewIfNeeded().catch(() => {});
        await shot(`team-${id}-limit`);
        if (past.share) {
          await tap(`${T} [data-team-share]`);
          const shared = await read();
          const told = await page.locator("[data-toast]").innerText().catch(() => "");
          check(!/when nobody shares/.test(shared.limit) && !shared.share, `${id}: shared, the limit's gone ("${shared.limit.trim()}")`);
          check(/anyone can have the same/i.test(told) && /picks their own/i.test(told) && /undo/i.test(told), `${id}: ...said in full, with Undo ("${told.replace(/\s+/g, " ").slice(0, 110)}")`);
          await page.locator(T).first().scrollIntoViewIfNeeded().catch(() => {});
          await shot(`team-${id}-shared`);
          // Undo takes it back; then shared again, the count goes past the limit.
          await page.locator("[data-toast] button").filter({ hasText: /undo/i }).first().click();
          await page.waitForTimeout(300);
          check(/when nobody shares/.test((await read()).limit), `${id}: Undo takes the sharing back`);
          await tap(`${T} [data-team-share]`);
          await tap(`${T} [data-team-step="each-more"]`);
          check((await read()).each === limit + 1, `${id}: shared, the count goes past it`);
        }
      }
      // Done: the Your team row says the team in the control's own sentence (R3: one sentence wherever the team is said).
      // The row draws the sentence's " · " as its own mark, so the two are compared by their words.
      const words = (x) => x.replace(/·/g, " ").replace(/\s+/g, " ").trim();
      const said = words((await read()).line);
      await tap("[data-gallery-done]");
      await page.waitForTimeout(400);
      const row = page.locator('[data-gallery-row="play"]').first();
      const rowText = words(await row.locator("xpath=..").innerText().catch(() => ""));
      check(rowText.includes(said), `${id}: back on the game, Your team's row says the same sentence ("${rowText.slice(0, 90)}")`);
    }
    if (overlaps.length) check(false, `words over words in ${overlaps.length} frame(s)`, JSON.stringify(overlaps).slice(0, 400));
  } finally {
    if (browser) await browser.close().catch(() => {});
    if (fx && !KEEP) await fixture.down(pool).catch((e) => console.log(`fixture down: ${e.message}`));
    await pool.end().catch(() => {});
  }
  console.log(failures ? `\n${failures} FAILED` : "\nALL PASS");
  process.exit(failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
