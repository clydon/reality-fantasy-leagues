// Dev-only check of the reveal's "Your night" (docs/design-round/your-night-spec.md; src/new/show/your-night.tsx, its words
// src/lib/game/your-night.ts, tests/your-night.test.js) in a real browser, on new-fixture.js's couch (three linked games on a zt
// Survivor 51, results through Episode 5):
//   words    a line a game with a place for you, after who went home and before the games' own slides; the 1sts its sentence counts are
//            the 1sts on its lines; it's there at once with motion off, and lands last with it on
//   taps     a line opens its own game's slide, the left edge comes back to the lines, a tap off a line goes on, and so do the keys
//   run      two episodes in turn: each has its own, and the last ends on both together ("Episodes 4 to 5")
//   sizes    nothing past the stage's foot at 844 and at 667, on any slide of the reveal
//
//   node scripts/lane.js dev   (or npm run dev; in another terminal)
//   node scripts/dev-test/check-your-night.js [outDir] [--width=390] [--keep]
//
// Replays write nothing; the run moves sam's own marks. Brings new-fixture.js up and takes it down (--keep leaves it); zt-nd rows only;
// refuses a non-local database. Prints PASS/FAIL.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open } = require("./browser");
const fixture = require("./new-fixture");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-your-night runs against a local database only");
const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--")) || path.join(process.env.TEMP || ".", "your-night");
const width = Number((args.find((a) => a.startsWith("--width=")) || "--width=390").slice(8));

let failures = 0;
function check(ok, what, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail)})` : ""}`);
  if (!ok) failures++;
}

/** What the reveal shows now: its beat, Your night's words and lines, and how far its slide runs past the stage's foot. */
const state = (page) =>
  page.evaluate(() => {
    const beat = document.querySelector("[aria-label='The reveal'] [data-beat]");
    const stage = document.querySelector("[aria-label='The reveal'] [data-stage]");
    if (!beat || !stage) return null;
    return {
      beat: beat.dataset.beat,
      says: beat.querySelector("[data-your-night-says]")?.textContent ?? "",
      rest: beat.querySelector("[data-your-night-says] + p")?.textContent ?? "",
      lines: [...beat.querySelectorAll("[data-night-line]")].map((x) => ({ id: x.dataset.nightLine, label: x.getAttribute("aria-label") })),
      over: Math.round(beat.getBoundingClientRect().bottom - stage.getBoundingClientRect().bottom),
    };
  });

(async () => {
  const pool = new Pool({ connectionString: DB });
  fs.mkdirSync(out, { recursive: true });
  const closers = [];
  try {
    const fx = await fixture.up(pool);
    const sid = fx.seasonId;
    await pool.query("INSERT INTO user_settings (user_id, ui) VALUES ($1, 'new'), ($2, 'new') ON CONFLICT (user_id) DO UPDATE SET ui = 'new'", [fx.users.alex, fx.users.sam]);
    const phone = async (who, motion, height = 844) => {
      const b = await open({ user: fixture.username(who), pass: fixture.PASSWORD, width, height, motion });
      closers.push(b.close);
      return b;
    };
    const replay = async (b, n) => {
      await b.page.goto(`${b.BASE}/show/${sid}/episodes?page=ep${n}`, { waitUntil: "load" });
      await b.page.locator("[data-replay-reveal]").first().click({ timeout: 60000 });
      // (Its answer in: there's nothing to go on to until then.)
      await b.page.locator("[aria-label='The reveal'] [data-beat]:not([aria-busy])").first().waitFor({ timeout: 60000 });
      await b.page.waitForTimeout(1500);
    };
    /** On by the keys: a tap could land on a line. */
    const on = async (page) => {
      await page.locator("[aria-label='The reveal'] [data-stage]").focus();
      await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(700);
    };
    const to = async (page, beat, most = 14) => {
      for (let i = 0; i < most; i++) {
        const s = await state(page);
        if (s?.beat === beat) return s;
        await on(page);
      }
      return state(page);
    };

    // ---------- words ----------
    const a = await phone("alex", "reduce");
    await replay(a, 5);
    const seen = [];
    for (let i = 0; i < 14; i++) {
      const s = await state(a.page);
      if (seen.length && seen.at(-1).beat === s.beat) break;
      seen.push(s);
      if (s.beat === "yours") break;
      await on(a.page);
    }
    const y = seen.at(-1);
    check(y.beat === "yours" && seen.some((s) => s.beat === "out") && !seen.some((s) => /^slide-/.test(s.beat)), "Your night comes after who went home and before any game's slide", seen.map((s) => s.beat));
    check(y.lines.length >= 2 && new Set(y.lines.map((x) => x.id)).size === y.lines.length, `a line a game (${y.lines.length})`, y.lines);
    check(!!y.says && (await a.page.locator("[data-your-night-says]").evaluate((e) => getComputedStyle(e).opacity)) === "1", `with motion off its words are there at once ("${y.says}" / "${y.rest}")`);
    const firsts = y.lines.filter((x) => /\b1st of/.test(x.label) && !/tied 1st/.test(x.label)).length;
    const words = { one: 1, two: 2, three: 3, both: 2 };
    const said = /first in (?:all )?(\w+)/i.exec(`${y.says} ${y.rest}`)?.[1]?.toLowerCase();
    check(!said || !(said in words) || words[said] === firsts || /tied first/i.test(`${y.says} ${y.rest}`), "the 1sts it counts are the 1sts on its lines", { said, firsts, y });
    await a.page.screenshot({ path: path.join(out, "your-night-844.png") });

    // ---------- taps ----------
    const nth = y.lines.length - 1;
    await a.page.locator("[data-night-line]").nth(nth).click();
    await a.page.waitForTimeout(700);
    check((await state(a.page)).beat === `slide-${y.lines[nth].id}`, "a line opens its own game's slide", (await state(a.page)).beat);
    const box = await a.page.locator("[aria-label='The reveal'] [data-stage]").boundingBox();
    await a.page.mouse.click(box.x + 20, box.y + box.height - 20);
    await a.page.waitForTimeout(700);
    check((await state(a.page)).beat === "yours", "the left edge comes back to the lines", (await state(a.page)).beat);
    const head = await a.page.locator("[data-your-night-says]").boundingBox();
    await a.page.waitForTimeout(500);
    await a.page.mouse.click(box.x + box.width - 24, head.y + 8);
    await a.page.waitForTimeout(700);
    check(/^slide-/.test((await state(a.page)).beat), "a tap off the lines goes on to the games' slides", (await state(a.page)).beat);
    await a.page.locator("[aria-label='The reveal'] [data-stage]").focus();
    await a.page.keyboard.press("ArrowLeft");
    await a.page.waitForTimeout(600);
    const back = (await state(a.page)).beat;
    await a.page.keyboard.press("ArrowRight");
    await a.page.waitForTimeout(600);
    check(back === "yours" && /^slide-/.test((await state(a.page)).beat), "the keys go back to it and on from it, the focus carried", { back, on: (await state(a.page)).beat });
    check(a.errors.length === 0, "no page errors", a.errors.slice(0, 2));

    // ---------- the words land last ----------
    const m = await phone("alex", "on");
    await replay(m, 5);
    await to(m.page, "out");
    await m.page.evaluate(() => {
      const log = (window.__yn = []);
      const look = () => {
        const says = document.querySelector("[data-your-night-says]");
        const row = document.querySelector("[data-your-night] li:last-child");
        if (says && row) log.push([Number(getComputedStyle(says).opacity), Number(getComputedStyle(row).opacity)]);
        if (log.length < 240) requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    await to(m.page, "yours", 4);
    await m.page.waitForTimeout(2200);
    const log = await m.page.evaluate(() => window.__yn);
    const at = (i) => log.findIndex((x) => x[i] > 0.95);
    check(log.length > 5 && log[0][0] < 0.5 && at(0) > at(1) && at(1) >= 0, "with motion on the lines come in, then the words land on them", { frames: log.length, says: at(0), row: at(1) });

    // ---------- sizes ----------
    for (const height of [844, 667]) {
      const p = await phone("alex", "reduce", height);
      await replay(p, 5);
      const past = [];
      let last = null;
      for (let i = 0; i < 16; i++) {
        const s = await state(p.page);
        if (!s || s.beat === last) break;
        last = s.beat;
        if (s.over > 1) past.push(`${s.beat} by ${s.over}`);
        if (s.beat === "yours") await p.page.screenshot({ path: path.join(out, `your-night-${height}.png`) });
        await on(p.page);
      }
      check(!past.length, `at ${width} x ${height} no slide runs past the stage's foot`, past);
    }

    // ---------- run ----------
    const s = await phone("sam", "reduce");
    await s.page.goto(`${s.BASE}/show/${sid}/tonight`, { waitUntil: "load" });
    await s.page.locator("[data-start-upto]").click({ timeout: 60000 });
    await s.page.locator('[data-step-picker] [data-ledger-row="5"]').click();
    await s.page.waitForTimeout(700);
    await s.page.locator("[data-step-recap]").click();
    await s.page.locator("[aria-label='The reveal'] [data-beat]:not([aria-busy])").first().waitFor({ timeout: 60000 });
    await s.page.waitForTimeout(1500);
    // ("Episode 4", then "1 of 2" beside it.)
    const epNow = async () => (await s.page.locator("[data-reveal-head] .type-bar-title").textContent())?.match(/\d+/)?.[0];
    const run = [];
    for (let i = 0; i < 40; i++) {
      const x = await state(s.page);
      const ep = await epNow();
      const key = `${ep}:${x?.beat}`;
      if (run.at(-1)?.key === key) {
        // The next one is read as the last slide of this one stands.
        await s.page.waitForTimeout(1500);
        await on(s.page);
        if (`${await epNow()}:${(await state(s.page))?.beat}` === key) break;
        continue;
      }
      run.push({ key, title: x?.beat === "together" ? await s.page.locator("[data-your-night='run']").textContent() : "" });
      await on(s.page);
    }
    const keys = run.map((x) => x.key);
    check(keys.includes("4:yours") && keys.includes("5:yours"), "two in turn: each has its own", keys);
    check(keys.at(-1) === "5:together" && /Episodes 4 to 5/i.test(run.at(-1).title), "and the last ends on both together", run.at(-1));
    await s.page.screenshot({ path: path.join(out, "run.png") });
    check(s.errors.length === 0, "no page errors in the run", s.errors.slice(0, 2));
  } finally {
    for (const c of closers) await c().catch(() => {});
    if (!args.includes("--keep")) await fixture.down(pool);
    await pool.end();
  }
  console.log(failures ? `\n${failures} failed` : "\nall passed");
  process.exit(failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
