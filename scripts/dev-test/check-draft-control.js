// Dev-only check, and the round's frames, for how everyone gets their castaways as one control (D4b round 2: docs/design-round/
// draft-control-spec.md, -first-view.md; src/new/couch/gallery-bold/draft-control.tsx). On the setup screen's Your team for each
// base game named, at --width, on new-fixture's couch and season (13 castaways still in for 4 of you):
//   - the draft control comes after the team control and before the row's toggles; the ways in their order (Out of a hat,
//     Everyone picks their own, Bids, By turns), the base's own way chosen, its sentence said;
//   - a way that plays at a cost says it on its row before the tap ("your 5 becomes 3"), and its tap makes the change, with a toast
//     that says the team after it and an Undo that takes it all back;
//   - from a way nobody shares, "Everyone picks their own" is Make it shared: the same toast as round 1's button, with Undo;
//   - out of a hat, its sharing under the group keeps the hat; bids show their budget;
//   - Done: the Your team row still says the team.
// Frames: <outDir>/<width>-draft-<base>.png (as it opens, scrolled to the draft), -cost (a way's cost, before the tap), -after (after
// a way that cost), -shared (after Make it shared), -hat and -bids (their details).
//
//   npm run dev  (or a second server, and BASE=http://localhost:3013 for this script)
//   node scripts/dev-test/check-draft-control.js <outDir> [--width=390] [--bases=outlast,fantasy,hat,auction] [--art] [--keep] [--before]
//   --before: a story's before (an earlier build checked out on the same screens): Your team scrolled to the draft, shot, no checks.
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
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-draft-control runs against a local database only");
const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--"));
if (!out) throw new Error("usage: check-draft-control.js <outDir> [--width=390] [--bases=a,b] [--art] [--keep] [--before]");
fs.mkdirSync(out, { recursive: true });
const opt = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || `--${k}=${d}`).slice(k.length + 3);
const WIDTH = Number(opt("width", "390"));
const KEEP = args.includes("--keep");
const BEFORE = args.includes("--before");
/** By turns at the cast's limit, a shared private draft past it, a hat, and an auction (fitted to the cast). */
const BASES = opt("bases", "outlast,fantasy,hat,auction").split(",");
const ORDER = ["draw", "blind", "auction", "snake"];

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
      await page.waitForTimeout(350);
    };
    const D = "[data-draft-control]";
    /** What the draft control shows: its sentence, the ways in order, the chosen one, each way's third line, the detail's way. */
    const read = () =>
      page.locator(D).first().evaluate((el) => ({
        line: (el.querySelector("[data-draft-line]") || {}).textContent || "",
        ways: [...el.querySelectorAll("[data-draft-way]")].map((w) => w.getAttribute("data-draft-way")),
        way: (el.querySelector('[data-draft-way][aria-checked="true"]') || { getAttribute: () => null }).getAttribute("data-draft-way"),
        third: Object.fromEntries([...el.querySelectorAll("[data-draft-way]")].map((w) => [w.getAttribute("data-draft-way"), ((w.querySelector("[data-draft-third]") || {}).textContent || "").trim()])),
        quiet: [...el.querySelectorAll("[data-draft-way][data-quiet]")].map((w) => w.getAttribute("data-draft-way")),
        detail: (el.querySelector("[data-draft-detail]") || { getAttribute: () => null }).getAttribute("data-draft-detail"),
        each: Number((document.querySelector('[data-team-control] [data-team-value="each"]') || {}).textContent || 0),
        placed: (() => {
          // After the team control, before the row's toggles.
          const team = document.querySelector("[data-team-control]");
          const lead = document.querySelector("[data-gallery-change-lead]");
          return !!team && !!(team.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) && (!lead || !!(el.compareDocumentPosition(lead) & Node.DOCUMENT_POSITION_FOLLOWING));
        })(),
      }));
    const toastText = () => page.locator("[data-toast]").innerText().catch(() => "");
    const undo = async () => {
      await page.locator("[data-toast] button").filter({ hasText: /undo/i }).first().click();
      await page.waitForTimeout(350);
    };
    /** Start a game's sheet, fresh, on a base's setup screen, its Your team open. */
    const openTeam = async (id) => {
      await page.goto(`${BASE}/show/${fx.seasonId}/games`);
      await page.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
      await page.locator('[data-start-row="start"], [data-play-start]').first().click({ timeout: 60000 });
      await page.locator("[data-gallery=gallery]").waitFor({ timeout: 60000 });
      await page.waitForTimeout(400);
      await tap(`[data-gallery-base="${id}"], [data-gallery-lead="${id}"]`);
      await page.locator(`[data-gallery-base-open="${id}"]`).waitFor({ timeout: 20000 });
      await tap('[data-gallery-row="play"]');
      await page.locator("[data-gallery-done]").waitFor({ timeout: 20000 });
      await page.locator(`${D}, [data-gallery-choice="draft"]`).first().scrollIntoViewIfNeeded().catch(() => {});
      await page.waitForTimeout(300);
    };
    const into = async (sel) => {
      await page.locator(sel).first().evaluate((el) => el.scrollIntoView({ block: "start" })).catch(() => {});
      await page.waitForTimeout(250);
    };

    for (const id of BASES) {
      const base = C.baseById(id);
      if (!base) throw new Error(`no base ${id}`);
      await openTeam(id);
      if (BEFORE) {
        if (await page.locator('[data-gallery-choice="draft"]').count()) await tap('[data-gallery-choice="draft"]');
        await into('[data-gallery-choice="draft"]');
        await shot(`draft-${id}`);
        continue;
      }
      check((await page.locator(D).count()) === 1, `${id}: Your team has the draft as one control`);
      let s = await read();
      check(s.placed, `${id}: ...after the team, before the row's toggles`);
      check(JSON.stringify(s.ways) === JSON.stringify(ORDER), `${id}: the ways in their order (${s.ways.join(", ")})`);
      const spec = C.baseSpec(base, { from: pg.from, to: null }, pg);
      const want = { snake: "snake", blind: "blind", draw: "draw", auction: "auction" }[(spec.get || {}).order] || "snake";
      check(s.way === want, `${id}: its own way chosen (${s.way}), said ("${s.line}")`);
      await into(D);
      await shot(`draft-${id}`);

      // A way that costs says it before the tap; its tap makes it, a toast says the team after, and Undo takes it all back.
      const costly = ORDER.find((w) => w !== s.way && /becomes/i.test(s.third[w] || ""));
      if (costly) {
        check(/your \d+ becomes \d+/i.test(s.third[costly]), `${id}: ${costly} says its cost before the tap ("${s.third[costly]}")`);
        await shot(`draft-${id}-cost`);
        const was = { way: s.way, each: s.each };
        await tap(`${D} [data-draft-way="${costly}"]`);
        const now = await read();
        const told = await toastText();
        check(now.way === costly && now.each < was.each && /your team now/i.test(told) && /undo/i.test(told), `${id}: ...its tap makes it and says the team after ("${told.replace(/\s+/g, " ").slice(0, 100)}"; ${was.each} → ${now.each} each)`);
        await into(D);
        await shot(`draft-${id}-after`);
        // Coming back to a way that allows the team gives it back, said on the way before the tap.
        const cut = await read();
        const giver = ORDER.find((w) => w !== cut.way && /gives back/i.test(cut.third[w] || ""));
        check(!!giver, `${id}: ...a way that allows it offers the team back (${giver ? `${giver}: "${cut.third[giver]}"` : "none"})`);
        if (giver) {
          await tap(`${D} [data-draft-way="${giver}"]`);
          check((await read()).each === was.each, `${id}: ...and its tap gives back ${was.each} each`);
          // Undo goes back to the cut team, which still offers its way back.
          await undo();
          const again = await read();
          check(again.each === cut.each && /gives back/i.test(again.third[giver] || ""), `${id}: ...Undo returns to the cut, still offering the team back ("${again.third[giver]}")`);
          await tap(`${D} [data-draft-way="${giver}"]`);
        }
        const back = await read();
        check(back.way === was.way && back.each === was.each, `${id}: ...and the team is back as it was (${back.way}, ${back.each} each)`);
      }

      // From a way nobody shares, "Everyone picks their own" is Make it shared.
      s = await read();
      if (s.way !== "blind" && !/anyone/.test(s.line)) {
        await tap(`${D} [data-draft-way="blind"]`);
        const told = await toastText();
        check((await read()).way === "blind" && /made it shared/i.test(told) && /undo/i.test(told), `${id}: Everyone picks their own is Make it shared ("${told.replace(/\s+/g, " ").slice(0, 100)}")`);
        await into(D);
        await shot(`draft-${id}-shared`);
        await undo();
        check((await read()).way === s.way, `${id}: ...Undo takes the sharing back`);
      }

      // A way's own details, under the group.
      s = await read();
      if (s.way === "draw") {
        check(s.detail === "draw" && (await page.locator(`${D} [data-draft-detail] [data-option="shared"]`).count()) === 1, `${id}: the hat's sharing is under the group`);
        await page.locator(`${D} [data-draft-detail] [data-option="shared"]`).first().click();
        await page.waitForTimeout(350);
        const hat = await read();
        check(hat.way === "draw" && /dealt the same/.test(hat.line), `${id}: ...anyone can be dealt the same one, and it stays a hat ("${hat.line}")`);
        await into("[data-draft-detail]");
        await shot(`draft-${id}-hat`);
      }
      if (s.way === "auction") {
        check(/to bid with/.test(s.line) && (await page.locator(`${D} [data-draft-detail] [data-control="budget"]`).count()) === 1, `${id}: bids say their money, under the group ("${s.line}")`);
        await into("[data-draft-detail]");
        await shot(`draft-${id}-bids`);
      }

      // Done: Your team's row still says the team.
      await tap("[data-gallery-done]");
      await page.waitForTimeout(400);
      const rowText = (await page.locator('[data-gallery-row="play"]').first().locator("xpath=..").innerText().catch(() => "")).replace(/\s+/g, " ");
      check(/each/.test(rowText), `${id}: back on the game, Your team's row says the team ("${rowText.slice(0, 90)}")`);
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
