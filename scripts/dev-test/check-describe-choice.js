// Dev-only check, and the screenshot story's frames, for Describe's "Did you want this, or that?" (D4: docs/design-round/
// describe-choice-spec.md, -first-view.md, -shape.md; src/new/couch/gallery-bold/describe.tsx Choosing): real answers from the
// blind bank's ChatGPT runs (docs/PLAN-describe-anything.md D2 and D3), on the real screen at --width.
//   Before: today's request's answer to the same words (the D2 log), through the real route with the stand-in bot (fake-bot.js, by
//   the x-gys-bot header): what Describe shows for those words today.
//   After: the small ask's answer to them (the D3 log), made Describe's result by writer-spike/gpt-order.js toResult on this
//   season's page (GET /start?wizard=1, as the sheet reads it) and handed to the page in the route's place: the server's side of
//   the small ask comes once the design's approved (D4, then D3 live).
// Checks (PASS/FAIL): the choice opens on the closest, its rules shown, Start naming it; a tap on another moves the plate, the
// rules and Start at once, asking nothing; the arrows move it and skip a game not built yet; Back from the game's screen and from
// Ready to start comes back to it as it was; Change the words, then Back to the answer, keeps it; not built yet names the game
// and offers what plays.
//
//   npm run dev  (or a second server, and BASE=http://localhost:3013 for this script)
//   node scripts/dev-test/check-describe-choice.js <outDir> [--width=390] [--rows=bb-bank-vague,bb-market-vague,...] [--keep] [--art] [--variant=folded]
//   --art: the fixture's show in the real Survivor's art (fixture-art.js), for the story's frames.
//   --variant=folded: what their words left open, folded to each answer with Change (open-fold.tsx; the user's pick, 2026-12-05).
//
// Needs the runs' logs: .ui-atlas/describe-bank/gpt-chatgpt.jsonl and gpt-order-chatgpt.jsonl (describe-bank.js --reader=gpt and
// --reader=gpt-order), each row answered by both. Brings new-fixture.js up and takes it down (--keep leaves it); touches zt rows
// only; refuses a non-local database. Shares new-fixture's couch with other checks: never run two at once. Frames go to
// <outDir>/<width>-<row>-before.png, -after.png and the flow's steps. About 2 minutes.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks and the writer spike it drives */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, api: signIn, BASE } = require("./browser");
const fixture = require("./new-fixture");
const fakeBot = require("./fake-bot");
const C = require("../../src/lib/game/start-gallery/index.js");
const G = require("./writer-spike/gpt-order.js");
const { overlapsIn } = require("./overlaps");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-describe-choice runs against a local database only");
const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--"));
if (!out) throw new Error("usage: check-describe-choice.js <outDir> [--width=390] [--rows=a,b] [--keep]");
fs.mkdirSync(out, { recursive: true });
const opt = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || `--${k}=${d}`).slice(k.length + 3);
const WIDTH = Number(opt("width", "390"));
const KEEP = args.includes("--keep");
const FOLDED = opt("variant", "") === "folded";
/** The rows: two choices of bets and timing, one with a game still coming, and one that isn't built yet. */
const ROWS = opt("rows", "bb-bank-vague,bb-market-vague,bb-beatbot-vague,bb-livecalls-plain").split(",");

let failures = 0;
function check(ok, label, detail) {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${!ok && detail ? `\n      ${detail}` : ""}`);
}

/** A run's answers by row id (answered by the AI it was meant to ask). */
function answersOf(file) {
  const m = new Map();
  for (const line of fs.readFileSync(path.join(".ui-atlas", "describe-bank", file), "utf8").split("\n")) {
    try {
      const e = JSON.parse(line);
      if (e && e.answered) m.set(e.id, e);
    } catch {
      /* a partial line */
    }
  }
  return m;
}

(async () => {
  const today = answersOf("gpt-chatgpt.jsonl");
  const small = answersOf("gpt-order-chatgpt.jsonl");
  for (const id of ROWS) if (!today.has(id) || !small.has(id)) throw new Error(`${id} isn't answered by both runs yet`);
  const pool = new Pool({ connectionString: DB });
  const bot = await fakeBot.start({ answer: () => "{}" });
  let fx = null;
  let browser = null;
  try {
    fx = await fixture.up(pool, { art: args.includes("--art") });
    const headers = { "x-gys-bot": bot.url };
    const jordan = await signIn({ user: "zt_nd_jordan", pass: fixture.PASSWORD, headers });
    const wz = await jordan.call("GET", `/api/seasons/${fx.seasonId}/start?couch=${fx.couchId}&wizard=1`);
    if (wz.status !== 200 || !wz.body.wizard) throw new Error(`the wizard's page: ${wz.status}`);
    const pg = C.pageFacts(wz.body.wizard.page);
    await pool.query("DELETE FROM game_word_asks WHERE user_id = $1", [fx.users.jordan]);

    const b = await open({ user: "zt_nd_jordan", pass: fixture.PASSWORD, width: WIDTH, height: 844, motion: "off", headers });
    browser = b;
    const { page } = b;
    if (FOLDED)
      await page.addInitScript(() => {
        try {
          localStorage.setItem("gys_leftopen", "folded");
        } catch {
          /* private mode */
        }
      });
    /** Open a folded question's control (option B), and fold it again after. */
    const unfold = async (key) => {
      if (!FOLDED) return;
      await page.locator(`[data-describe-open-q="${key}"] [data-describe-change]`).click().catch(() => {});
      await page.waitForTimeout(250);
    };
    // Every frame, and its words over words (docs/DESIGN-PROCESS.md: the story's frames are checked for them before it's published).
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
    // The route's answer, when the after half hands the page the small ask's instead; and every build the page asks for.
    let handOver = null;
    let posts = 0;
    await page.route(/\/game-words(\?|$)/, async (route) => {
      const req = route.request();
      if (req.method() !== "POST") return route.continue();
      posts++;
      if (!handOver) return route.continue();
      const body = JSON.parse(req.postData() || "{}");
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: body.ask, result: handOver, seconds: 16, left: 9 }) });
    });
    /** Start a game's sheet, fresh (a load: no answer kept from before), on Describe, the words typed and sent. */
    const ask = async (words) => {
      await page.goto(`${BASE}/show/${fx.seasonId}/games`);
      await page.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
      await page.locator("[data-start-row], [data-play-start]").first().click({ timeout: 60000 });
      await page.locator("[data-gallery=gallery]").waitFor({ timeout: 60000 });
      await page.waitForTimeout(400);
      await tap("[data-gallery-describe]");
      await page.locator("[data-gallery-describe-words]").fill(words);
      await tap("[data-gallery-describe-build]");
      await page.locator('[data-gallery-describe="result"], [data-gallery-describe="choice"], [data-gallery-describe="not-yet"], [data-gallery-describe="none"], [data-gallery-describe="other"]').first().waitFor({ timeout: 60000 });
      await page.waitForTimeout(400);
    };
    const chosen = () => page.locator("[data-describe-option][data-chosen]").getAttribute("data-describe-option").catch(() => null);
    // Start is the game's own Start bar at the sheet's foot (D4 round 3: the answer leads into the game's screen).
    const startText = () => page.locator("[data-gallery-start]").innerText().catch(() => "");
    const titleText = () => page.locator("[data-describe-game] [data-gallery-title] h3").innerText().catch(() => "");

    for (const id of ROWS) {
      const d2 = today.get(id);
      const d3 = small.get(id);
      // Before: today's request, through the real route.
      handOver = null;
      bot.answer = () => d2.answer;
      await ask(d2.words);
      await shot(`${id}-before`);
      // Today's sure answer has its game's own screen under it too (D4 round 3): its settings, a tap from their controls.
      if (await page.locator("[data-describe-game]").count()) {
        await page.locator("[data-describe-game] [data-gallery-rows]").first().scrollIntoViewIfNeeded().catch(() => {});
        await page.waitForTimeout(300);
        await shot(`${id}-before-settings`);
      }
      // After: the small ask's answer, as Describe's result on this page.
      const result = G.toResult(d3.answer, pg, d3.words);
      fs.writeFileSync(path.join(out, `${WIDTH}-${id}-result.json`), JSON.stringify({ words: d3.words, answer: d3.answer, result }, null, 1));
      handOver = result;
      await ask(d3.words);
      await shot(`${id}-after`);
      const kind = await page.locator("[data-gallery-describe]").first().getAttribute("data-gallery-describe");
      console.log(`  ${id}: before ${d2.cls || "-"}, after ${result.state}${result.choices ? ` (${result.choices.map((o) => `${o.base}:${o.state}`).join(" ")})` : ""} on screen as ${kind}`);

      // The answer lands with focus on it (a screen reader starts there).
      const focused = await page.evaluate(() => !!document.activeElement && (document.activeElement.hasAttribute("data-describe-question") || !!document.activeElement.closest('[data-gallery-describe="result"]')));
      check(focused, `${id}: the answer lands with focus on it`);
      // No game offered under a name its game has lost (an auction fitted to a blind draft on this page).
      for (const o of result.choices || []) {
        const raw = C.baseById(o.base);
        const was = raw && raw.spec ? ((C.expand(raw.spec) || {}).get || {}).order : null;
        if (o.state === "plays" && was === "auction") check(((o.spec || {}).get || {}).order === "auction", `${id}: ${o.base} plays as an auction, as its name says`);
      }
      // Start is in the first view, whatever the answer's length.
      const startBox = await page.locator("[data-gallery-start]").boundingBox().catch(() => null);
      if (result.choices && result.choices.some((o) => o.state === "plays")) check(!!startBox && startBox.y + startBox.height <= 844, `${id}: Start is in the first view (bottom at ${startBox ? Math.round(startBox.y + startBox.height) : "-"} of 844)`);

      if (result.state === "choice") {
        const opts = result.choices;
        const first = opts.findIndex((o) => o.state === "plays");
        check((await chosen()) === opts[first].base, `${id}: the choice opens on the closest (${opts[first].base})`);
        const name = opts[first].name;
        check((await titleText()).toLowerCase().includes(name.toLowerCase()), `${id}: ...its own screen opens under the answer ("${await titleText()}")`);
        if (opts[first].quote) check((await page.locator("[data-describe-game] [data-gallery-said]").innerText().catch(() => "")).includes(opts[first].why), `${id}: ...its title card says their words`);
        check((await startText()).toLowerCase().includes(name.toLowerCase()), `${id}: ...Start names it ("${await startText()}")`);
        // What their words left open, asked from the bank (Decided 7): two at most, each its own control, a tap applied at once.
        const openQs = await page.locator("[data-describe-open-q]").count();
        check(openQs <= 2, `${id}: ...at most two questions their words left open (${openQs})`);
        if (openQs) {
          await page.locator("[data-describe-open]").scrollIntoViewIfNeeded().catch(() => {});
          await page.waitForTimeout(300);
          // How far into the answer the game's own screen starts: what the questions cost in scrolling.
          const into = await page.locator("[data-describe-game]").first().evaluate((el) => {
            let p = el.parentElement;
            while (p && !/(auto|scroll)/.test(getComputedStyle(p).overflowY)) p = p.parentElement;
            return p ? Math.round(el.getBoundingClientRect().top - p.getBoundingClientRect().top + p.scrollTop) : null;
          }).catch(() => null);
          console.log(`  ${id}: the game's own screen starts ${into} px into the answer (${FOLDED ? "folded" : "open"})`);
          await shot(`${id}-after-open`);
          // The second question as it lands, for a story's before and after.
          if (openQs > 1) {
            await page.locator("[data-describe-open-q]").nth(1).evaluate((el) => el.scrollIntoView({ block: "start" })).catch(() => {});
            await page.waitForTimeout(250);
            await shot(`${id}-after-open-2`);
            await page.locator("[data-describe-open]").scrollIntoViewIfNeeded().catch(() => {});
          }
          const opt = page.locator('[data-describe-open-q] [data-option][aria-checked="false"], [data-describe-open-q] [data-option][aria-pressed="false"]').first();
          if (await opt.count()) {
            const before = posts;
            const val = await opt.getAttribute("data-option");
            await opt.click();
            await page.waitForTimeout(300);
            const now = await page.locator(`[data-describe-open-q] [data-option="${val}"]`).first().evaluate((el) => el.getAttribute("aria-checked") === "true" || el.getAttribute("aria-pressed") === "true").catch(() => false);
            check(now && posts === before, `${id}: ...a question's answer applies at once, asking nothing (${val})`);
          }
          await page.locator("[data-describe-question]").scrollIntoViewIfNeeded().catch(() => {});
        }
        // Your team, one control (D4b round 1): where it's asked, the drawing and the sentence follow a tap at once; on the setup
        // screen's Your team, the same control.
        if (await page.locator('[data-describe-open-q="team"]').count()) {
          await unfold("team");
          const line = () => page.locator('[data-describe-open-q="team"] [data-team-line]').innerText().catch(() => "");
          const was = await line();
          const before = posts;
          await page.locator('[data-describe-open-q="team"] [data-team-way="best"]').click();
          await page.waitForTimeout(300);
          const now = await line();
          check(now !== was && /best/.test(now) && posts === before, `${id}: the team's way applies at once ("${was}" → "${now}")`);
          await page.locator('[data-describe-open-q="team"]').scrollIntoViewIfNeeded().catch(() => {});
          await page.waitForTimeout(200);
          await shot(`${id}-after-team`);
          await page.locator('[data-describe-game] [data-gallery-row="play"]').first().click().catch(() => {});
          await page.waitForTimeout(500);
          if (await page.locator("[data-gallery-done]").count()) {
            await page.locator('[data-gallery-choice="size"]').first().click().catch(() => {});
            await page.waitForTimeout(400);
            check((await page.locator("[data-team-control]").count()) === 1, `${id}: the setup screen's Your team is the same control`);
            await page.locator("[data-team-control]").first().scrollIntoViewIfNeeded().catch(() => {});
            await shot(`${id}-after-team-setup`);
            await page.locator("[data-gallery-done]").click();
            await page.waitForTimeout(400);
          }
        }
        // How everyone gets their castaways, one control (D4b round 2): another way's tap applies at once, its sentence follows, and
        // nothing is asked of the AI.
        if (await page.locator('[data-describe-open-q="draft"]').count()) {
          const Q = '[data-describe-open-q="draft"]';
          await unfold("draft");
          const line = () => page.locator(`${Q} [data-draft-line]`).innerText().catch(() => "");
          const was = await line();
          const before = posts;
          const to = await page.locator(`${Q} [data-draft-way]:not([data-quiet])[aria-checked="false"]`).first().getAttribute("data-draft-way");
          await page.locator(`${Q} [data-draft-way="${to}"]`).click();
          await page.waitForTimeout(300);
          const now = await line();
          check(now !== was && posts === before, `${id}: the draft's way applies at once ("${was}" → "${now}")`);
          await page.locator(Q).scrollIntoViewIfNeeded().catch(() => {});
          await page.waitForTimeout(200);
          await shot(`${id}-after-draft`);
          // Back to the answer's top, for the checks after that measure where the rows sit.
          await page.locator("[data-describe-question]").scrollIntoViewIfNeeded().catch(() => {});
          await page.waitForTimeout(200);
        }
        // A tap on another: the plate, the rules and Start move at once, asking nothing; the rows don't move.
        const other = opts.findIndex((o, i) => i !== first && o.state === "plays");
        if (other >= 0) {
          const before = posts;
          const rowsAt = () => page.locator("[data-describe-option]").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
          const at0 = await rowsAt();
          await tap(`[data-describe-option="${opts[other].base}"]`);
          check((await chosen()) === opts[other].base, `${id}: a tap on ${opts[other].base} chooses it`);
          check((await startText()).toLowerCase().includes(opts[other].name.toLowerCase()), `${id}: ...Start follows ("${await startText()}")`);
          check((await titleText()).toLowerCase().includes(opts[other].name.toLowerCase()), `${id}: ...and its screen under the answer ("${await titleText()}")`);
          check(posts === before, `${id}: ...asking nothing (${posts - before} builds)`);
          const at1 = await rowsAt();
          check(JSON.stringify(at0) === JSON.stringify(at1), `${id}: ...and no row moves (${at0.join(",")} → ${at1.join(",")})`);
          // A double tap, as a hurried thumb gives: the same game, never the next one down.
          await page.locator(`[data-describe-option="${opts[first].base}"]`).dblclick();
          await page.waitForTimeout(250);
          check((await chosen()) === opts[first].base, `${id}: a double tap on ${opts[first].base} chooses it and nothing else (${await chosen()})`);
          await tap(`[data-describe-option="${opts[other].base}"]`);
          await shot(`${id}-after-tapped`);
          // The arrows move it, past a game that isn't built yet.
          await page.locator(`[data-describe-option="${opts[other].base}"]`).focus();
          await page.keyboard.press("ArrowDown");
          await page.waitForTimeout(150);
          const next = await chosen();
          check(!!next && opts.find((o) => o.base === next)?.state === "plays", `${id}: ...ArrowDown moves the choice to a game that plays (${next})`);
          // Its settings below, each a tap from its control; Done comes back to the answer as it was.
          const was = await chosen();
          await page.locator("[data-describe-game] [data-gallery-rows]").first().scrollIntoViewIfNeeded().catch(() => {});
          await page.waitForTimeout(300);
          await shot(`${id}-after-settings`);
          await tap("[data-describe-game] [data-gallery-row]");
          await page.locator("[data-gallery-done]").waitFor({ timeout: 10000 }).catch(() => {});
          check((await page.locator("[data-gallery-done]").count()) === 1, `${id}: a setting opens its control`);
          await shot(`${id}-after-setting`);
          await tap("[data-gallery-done]");
          await page.locator('[data-gallery-describe="choice"]').waitFor({ timeout: 10000 }).catch(() => {});
          await page.waitForTimeout(300);
          await shot(`${id}-after-back`);
          check((await chosen()) === was, `${id}: ...and Done comes back to the answer, ${was} still picked (${await chosen()})`);
          // Change the words, then Back to the answer.
          await tap("[data-gallery-describe-words-again]");
          await shot(`${id}-after-words`);
          check((await page.locator("[data-gallery-describe-back]").count()) === 1, `${id}: Change the words offers Back to the answer`);
          await tap("[data-gallery-describe-back]");
          check((await chosen()) === was, `${id}: ...which comes back to the choice as it was`);
        }
        const coming = opts.findIndex((o) => o.state !== "plays");
        if (coming >= 0) {
          const el = page.locator(`[data-describe-option="${opts[coming].base}"]`);
          check((await el.getAttribute("aria-disabled")) === "true", `${id}: ${opts[coming].base} (${opts[coming].state}) is shown and can't be chosen`);
          const before = await chosen();
          await el.click({ force: true }).catch(() => {});
          await page.waitForTimeout(300);
          check((await chosen()) === before, `${id}: ...a tap on it changes nothing`);
          const said = await page.locator("[data-toast]").last().innerText().catch(() => "");
          check(/coming|ready|needs|bid/i.test(said), `${id}: ...but says why ("${said.replace(/\n/g, " ").slice(0, 80)}")`);
        }
      } else if (result.meant) {
        const q = await page.locator("[data-describe-question]").innerText().catch(() => "");
        check(new RegExp(result.meant.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i").test(q), `${id}: not built yet names the game ("${q}")`);
        const playable = (result.choices || []).some((o) => o.state === "plays");
        const radios = await page.locator("[data-describe-option]").count();
        check(playable && radios > 0, `${id}: ...and offers what plays now as the same choice (${radios} games)`);
        const first = (result.choices || []).find((o) => o.state === "plays");
        if (first) {
          check((await chosen()) === first.base, `${id}: ...the first chosen to begin with (${await chosen()})`);
          check((await startText()).toLowerCase().includes(first.name.toLowerCase()), `${id}: ...with Start naming it ("${await startText()}")`);
        }
      }
    }
    fs.writeFileSync(path.join(out, "overlaps.json"), JSON.stringify(overlaps, null, 1));
    check(!overlaps.length, `no words over words in any frame (${overlaps.length} with some: overlaps.json)`);
    const errs = b.errors.filter((e) => !/Download the React DevTools|Fast Refresh/.test(e));
    check(errs.length === 0, "no errors in the page", errs.slice(0, 3).join(" | "));
  } finally {
    if (browser) await browser.close();
    await bot.close();
    if (fx && !KEEP) await fixture.down(pool);
    await pool.end();
  }
  console.log(failures ? `\n${failures} FAILED` : "\nALL PASS");
  process.exit(failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
