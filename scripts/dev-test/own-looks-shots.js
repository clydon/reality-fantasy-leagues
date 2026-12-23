// Dev-only: a moment a couch adds, on the screens, at --width (390 by default), on new-fixture.js's couch with a stand-in bot (fake-bot.js:
// nothing real is ever asked), through the app itself (the rules are check-own-looks.js's):
//   1 scoring     Start a game › Fantasy league › Scoring: two of alex's own, one every time it happens
//   2 rules       the show's rules, before one is added; 3 add, the Add a moment sheet
//   4 checked     what the short check said, on each moment; 5 better, the other words taken with a tap
//   6 episode     Episode 5's page: found, nobody, couldn't tell (asked of the couch), rarely mentioned; 7 fix, its sheet
// and checks what's said: nothing about the couch answering, voting or confirming, nothing wider than the screen, no failed request.
//
//   BETTER_AUTH_URL=http://localhost:3035 npx next dev -p 3035     (another terminal; next dev, for the stand-in bot)
//   BASE=http://localhost:3035 node scripts/dev-test/own-looks-shots.js <outDir> [--width=390] [--keep]
//
// Brings new-fixture.js up (with --art) and takes it down (--keep leaves it); zt rows only; refuses a non-local database. Never beside
// another check on new-fixture's couch. PNGs in <outDir>, PASS/FAIL printed.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open } = require("./browser");
const fixture = require("./new-fixture");
const fakeBot = require("./fake-bot");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("own-looks-shots runs against a local database only");
const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--"));
if (!out) throw new Error("usage: own-looks-shots.js <outDir> [--width=390] [--keep]");
const width = Number((args.find((a) => a.startsWith("--width=")) || "--width=390").slice(8));
let failures = 0;
const check = (ok, what, detail = "") => {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${detail})` : ""}`);
};
/** What no screen says any more of a show's moment. */
const COUCH_SAYS = /the couch (answers|settles|says|confirms)|two (of you )?agree|your word settles|waiting for a second/i;

(async () => {
  const pool = new Pool({ connectionString: DB });
  fs.mkdirSync(out, { recursive: true });
  const rate = (t) =>
    /sad vibes/i.test(t)
      ? { reliable: "low", why: "Opinion.", about: "person", question: "Who had sad vibes?", label: "Sad vibes", better: { label: "Somebody cries at the Tribal Council", question: "This episode, who cried at the Tribal Council?" } }
      : /whispers/i.test(t)
        ? { reliable: "low", why: "Never written.", about: "person", question: "This episode, who whispered to the camera?", label: "Whispers", better: null }
        : { reliable: "medium", why: "Usually said.", about: "person", question: "This episode, who did it?", label: "x", better: null };
  const bot = await fakeBot.start({
    answer: (prompt) => {
      if (!/Rate how reliably/.test(prompt)) return "{}";
      const said = prompt.split("Rate how reliably")[0].split(/^\d+\. /m).slice(1);
      return JSON.stringify((said.length ? said : [prompt]).map(rate));
    },
  });
  let page = null;
  try {
    const fx = await fixture.up(pool, { art: true });
    const sid = fx.seasonId;
    await pool.query("UPDATE shows SET art_url = '/mock/showcase/art/survivor.jpg' WHERE slug = 'zt-nd-survivor'");
    await pool.query("INSERT INTO user_settings (user_id, ui) SELECT unnest($1::text[]), 'new' ON CONFLICT (user_id) DO UPDATE SET ui = 'new'", [Object.values(fx.users)]);
    page = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width, height: 844, headers: { "x-gys-bot": bot.url } });
    const p = page.page;
    p.setDefaultNavigationTimeout(180000);
    const failed = [];
    p.on("response", (r) => r.status() >= 400 && !/favicon/.test(r.url()) && failed.push(`${r.status()} ${r.url().replace(page.BASE, "")}`));
    const tap = async (sel) => {
      const el = p.locator(sel).first();
      await el.waitFor({ timeout: 30000 });
      await el.evaluate((e) => e.scrollIntoView({ block: "center" }));
      await el.click();
      await p.waitForTimeout(450);
    };
    const shot = async (name, region) => {
      await p.addStyleTag({ content: "nextjs-portal{display:none!important}" });
      if (region) await p.locator(region).first().evaluate((e) => e.scrollIntoView({ block: "center" }));
      await p.waitForTimeout(700);
      await p.screenshot({ path: path.join(out, `${width}-${name}.png`) });
      const wide = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(wide <= 0, `${name}: nothing wider than the screen`, `${wide}px`);
      if (region) {
        const t = await p.locator(region).first().innerText();
        check(!COUCH_SAYS.test(t), `${name}: nothing about the couch answering, voting or confirming`, (t.match(COUCH_SAYS) ?? [])[0]);
      }
    };

    // ---- Start a game › Scoring ----
    await p.goto(`${page.BASE}/show/${sid}/games?start=1`);
    if (!(await p.locator('[data-gallery-base="fantasy"]').first().waitFor({ timeout: 15000 }).then(() => true, () => false))) {
      await p.goto(`${page.BASE}/show/${sid}/games`);
      await tap("[data-start-game], [data-games-start], button:has-text('Start a game')");
    }
    await tap('[data-gallery-base="fantasy"]');
    await tap("[data-setup-row=scoring]");
    const own = p.locator("[data-gallery-own-input]");
    for (const w of ["Cries on camera", "Somebody falls in the water"]) {
      await own.fill(w);
      await own.press("Enter");
      await p.waitForTimeout(250);
    }
    await tap('[data-setup-seg="own-counted-0"] [data-option="eachTime"]');
    await shot("1-scoring", "[data-gallery-own-moments]");

    // ---- the show's rules ----
    const call = (body) => p.evaluate(([u, b]) => fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) }).then((r) => r.json()), [`/api/seasons/${sid}/backstage/rules?couch=${fx.couchId}`, body]);
    await call({ action: "ours" });
    await p.goto(`${page.BASE}/show/${sid}/backstage/rules`);
    await p.locator("[data-add-moment]").waitFor({ timeout: 60000 });
    await shot("2-rules", "[data-add-moment]");
    await tap("[data-add-moment]");
    await p.locator("[data-moment-label]").fill("sad vibes");
    await shot("3-add", "[data-add-sheet]");
    await tap("[data-add-it]");
    await p.locator("[data-own-ai=rare]").waitFor({ timeout: 40000 });
    check(true, "the check's word lands on the moment while the page is open");
    for (const label of ["Cries on camera", "Falls in the water", "Whispers to the camera"]) await call({ action: "moment", add: { label, counted: label.startsWith("Cries") ? "eachTime" : "yesNo", points: 1 } });
    await p.waitForTimeout(2500);
    await p.reload();
    await p.locator("[data-own-better]").waitFor({ timeout: 40000 });
    const section = "section:has([data-what-counts])";
    await shot("4-checked", section);
    await tap("[data-own-better]");
    await p.locator("[data-own-moment]:has-text('Somebody cries at the Tribal Council')").waitFor({ timeout: 20000 });
    await shot("5-better", section);

    // ---- an episode's page: Episode 5 as if they'd been looked for in it ----
    const { rows: books } = await pool.query("SELECT id, blocks FROM rulebooks WHERE provenance->>'ours' = 'true' AND provenance->>'couchId' = $1 AND status <> 'archived'", [fx.couchId]);
    const mine = books[0].blocks.customMoments.filter((m) => m.answeredBy === "league");
    await pool.query("UPDATE rulebooks SET blocks = jsonb_set(blocks, '{customMoments}', $2::jsonb) WHERE id = $1", [books[0].id, JSON.stringify(books[0].blocks.customMoments.map((m) => (m.aiFrom ? { ...m, aiFrom: 5 } : m)))]);
    const { rows: inIt } = await pool.query("SELECT name FROM season_cast WHERE season_id = $1 AND lower(name) NOT IN (SELECT lower(castaway_name) FROM season_decisions WHERE season_id = $1 AND kind = 'elimination') ORDER BY name LIMIT 2", [sid]);
    const looked = { "Cries on camera": ["yes", [{ name: inIt[0].name, times: 2 }, { name: inIt[1].name }]], "Falls in the water": ["no", []], "Somebody cries at the Tribal Council": ["unknown", []] };
    bot.down = true; // The one never looked for stays so.
    for (const m of mine)
      if (looked[m.label]) await pool.query("INSERT INTO couch_moment_looks (couch_id, season_id, episode_number, moment_id, happened, picks, answered_at) VALUES ($1, $2, 5, $3, $4, $5::jsonb, now())", [fx.couchId, sid, m.id, looked[m.label][0], JSON.stringify(looked[m.label][1])]);
    await p.goto(`${page.BASE}/show/${sid}/episodes`);
    await tap('[data-strip-ep="5"]');
    await p.locator("[data-couch-moments='5']").waitFor({ timeout: 30000 });
    await shot("6-episode", "[data-couch-moments='5']");
    const first = await p.locator("[data-couch-moment]").first().innerText();
    check(/Tribal Council[\s\S]*couldn't tell/i.test(first), "what our AI couldn't tell is asked first", first);
    check((await p.locator("[data-couch-moment]:has-text('Falls in the water') [data-couch-mark]").getAttribute("data-couch-mark")) === "nobody", "nobody did it: no green tick");
    await tap("[data-couch-ai=found] [data-couch-answer]");
    await p.locator("[data-answer-sheet]").waitFor();
    check((await p.locator("[data-answer-sheet] [aria-pressed=true]").count()) === 2, "Fix it opens on what our AI found");
    await shot("7-fix");
    check(!failed.length, "no request failed", failed.join(", "));
  } catch (e) {
    failures++;
    console.log(`FAIL  ${e.stack || e}`);
    if (page) await page.page.screenshot({ path: path.join(out, "failed.png") }).catch(() => undefined);
  } finally {
    if (page) await page.close();
    await bot.close();
    if (!args.includes("--keep")) await fixture.down(pool).catch((e) => console.log(`down: ${e.message}`));
    await pool.end();
    console.log(failures ? `${failures} FAILED` : "ALL PASS");
    process.exit(failures ? 1 : 0);
  }
})();
