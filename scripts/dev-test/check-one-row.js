/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
// Add a show where a show has fifty seasons (src/lib/find-shows.ts, new/watching/search.tsx): one row a show, the season most people mean chosen and any
// other a pick away, a season by its number, a show with one season saying nothing of seasons, and what somebody who follows one already reads.
//
//   node scripts/dev-test/check-one-row.js --db=restore_<name> --shots=<a folder outside the repo> [--port=3158] [--w=390] [--h=844]
//
// Runs on a restore_ copy with the back seasons in it (scripts/library.js try <name> --go --db=...), as two people of its own (zt_onerow_new, new
// to Survivor, and zt_onerow_has, on the season that's on). The pages are this checkout's source (page-here.js): no build, no dev server. The TV listings are
// asked for real. What it adds it takes out. One browser at a time: run it through the turn queue.
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const args = process.argv.slice(2);
const arg = (k, d = "") => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
require("dotenv").config({ path: path.join(__dirname, "..", "..", ".env.local"), quiet: true });
const { Client } = require("pg");
const DB = arg("db");
const SHOTS = arg("shots");
if (!/^restore_\w+$/.test(DB) || !SHOTS) throw new Error("--db=restore_<name> --shots=<folder>");
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!["localhost", "127.0.0.1"].includes(url.hostname)) throw new Error("A local database only");
url.pathname = `/${DB}`;
process.env.AUTH_DATABASE_URL = url.toString();
const PORT = Number(arg("port", "3158"));
const [W, H] = [Number(arg("w", "390")), Number(arg("h", "844"))];
process.env.BASE = `http://127.0.0.1:${PORT}`;
// Nothing here may reach a paid key, our bot or a person.
for (const k of ["ANTHROPIC_API_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY", "XAI_API_KEY", "LLM_BROWSER_API_URL", "LLM_BROWSER_API_KEY", "RESEND_API_KEY", "VAPID_PRIVATE_KEY", "NEXT_PUBLIC_VAPID_PUBLIC_KEY"]) process.env[k] = "";
let bad = 0;
const say = (ok, what) => (ok || bad++, console.log(`${ok ? "PASS" : "FAIL"}  ${what}`));

(async () => {
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const q = async (sql, p) => (await c.query(sql, p)).rows;
  fs.mkdirSync(SHOTS, { recursive: true });
  const down = () => q(`DELETE FROM "user" WHERE id LIKE 'zt_onerow%'`);
  await down();
  const seasonOf = async (slug, n) => (await q("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = $1 AND ss.season_number = $2", [slug, n]))[0]?.id;
  const on = await seasonOf("survivor", 51);
  const other = await seasonOf("the-challenge", 42);
  let app, b;
  try {
    const cookies = {};
    for (const [id, name] of [["zt_onerow_new", "Alex"], ["zt_onerow_has", "Riley"]]) {
      await q(`INSERT INTO "user" (id, name, username, "displayUsername", email, "emailVerified", "createdAt", "updatedAt") VALUES ($1, $2, $1, $1, $1 || '@example.com', true, now(), now())`, [id, name]);
      const token = crypto.randomBytes(24).toString("base64url");
      await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '3 hours', now(), now())`, [crypto.randomUUID(), token, id]);
      cookies[id] = encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`);
    }
    await q("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ('zt_onerow_has', $1, 3)", [on]);
    // Somebody with nothing at all has no Add a show: Home sends them to first run, which is the last part here. This one has another show.
    await q("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ('zt_onerow_new', $1, 1)", [other]);
    app = await require("./page-here").serve({ port: PORT, db: DB });
    const { open } = require("./browser");
    b = await open({ width: W, height: H });
    const { page, quiet } = b;
    const as = async (id) => {
      await page.context().clearCookies();
      if (id) await page.context().addCookies([{ name: "better-auth.session_token", value: cookies[id], url: process.env.BASE }]);
    };
    const sheet = page.locator("[role=dialog]:has([data-add-show])");
    const shot = async (name) => {
      await quiet(500, 15000).catch(() => undefined);
      await page.screenshot({ path: path.join(SHOTS, `${W}-${name}.png`) });
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      say(wide <= 0, `${name}: nothing wider than the phone`);
    };
    const find = async (words) => {
      await page.goto(`${process.env.BASE}/home`, { waitUntil: "domcontentloaded" });
      await page.locator("[data-add-show-poster]").first().click({ timeout: 40000 });
      await sheet.locator("[data-add-input]").fill(words);
      await sheet.locator("[data-hit]").first().waitFor({ timeout: 20000 });
      await quiet(700, 20000).catch(() => undefined);
      return sheet.locator("[data-hit]").evaluateAll((els) => els.map((e) => ({ title: e.dataset.hit, kind: e.dataset.hitKind, season: e.dataset.hitSeason, sub: e.querySelector("small").innerText, end: e.querySelector("[data-row-end]").innerText })));
    };
    const picker = sheet.locator("[data-where-season-pick]");
    const label = () => sheet.locator("[data-where]").getAttribute("data-where");
    // (The picker's on its head and the yellow in its foot, outside what scrolls.)

    // ---- somebody new ----
    await as("zt_onerow_new");
    let rows = await find("Survivor");
    await shot("1-survivor");
    let mine = rows.filter((r) => r.kind === "season");
    say(mine.length === new Set(mine.map((r) => r.title)).size && mine[0].title === "Survivor" && mine[0].season === "Survivor 51" && /^Season 51 on now · pick any season$/.test(mine[0].sub) && mine[0].end === "Add", `a show is one row: ${mine.map((r) => `${r.title} (${r.sub})`).join(" | ")}`);
    say(!rows.some((r) => r.kind === "listing" && r.title === "Survivor" && /CBS/.test(r.sub)), "and its own TV listing isn't there a second time");
    await sheet.locator('[data-hit="Survivor"][data-hit-kind="season"]').click();
    await picker.waitFor({ timeout: 20000 });
    await shot("2-which-season");
    const box = async (sel) => (await sheet.locator(sel).first().boundingBox())?.y ?? -1;
    say((await picker.inputValue()) === "51" && (await box("[data-where-season]")) < (await box("[data-where]")), "a tap says which season first, on the one that's on now");
    const options = await picker.locator("option").allInnerTexts();
    say(options.length >= 51 && options.filter((o) => !/ · (\d{4}|On now|Coming)/.test(o)).length === 0, `all ${options.length} of them, each with its year: ${options.find((o) => /^Season 20\b/.test(o))}`);
    const what = () => sheet.locator("[data-numbers]").getAttribute("data-numbers");
    const before = await what();
    await picker.selectOption("20");
    await page.waitForFunction(() => /20$/.test(document.querySelector("[data-add-show] [data-where]")?.getAttribute("data-where") ?? ""), null, { timeout: 20000 });
    await shot("3-season-20");
    say((await label()) === "Survivor 20" && (await what()) === "14" && before !== "14", `another season is asked about as itself: ${await what()} episodes (it was ${before})`);
    say((await picker.inputValue()) === "20" && (await sheet.locator("[data-where-save]").isEnabled()), "the picker is on it, and it can be added");
    // One that isn't here is read from its listing.
    await picker.selectOption("22");
    await page.waitForFunction(() => /22$/.test(document.querySelector("[data-add-show] [data-where]")?.getAttribute("data-where") ?? ""), null, { timeout: 30000 });
    say((await picker.inputValue()) === "22" && (await label()) === "Survivor 22", "a season nobody has made yet is there too");
    // And back to one that hasn't started: asked, never added behind the picker.
    await picker.selectOption("52");
    await page.waitForFunction(() => /52$/.test(document.querySelector("[data-add-show] [data-where]")?.getAttribute("data-where") ?? ""), null, { timeout: 30000 });
    say((await sheet.locator("[data-numbers], [data-far]").count()) === 0 && /^Starts |^Coming up/.test(await sheet.locator("[data-go-line]").innerText()) && !(await q("SELECT 1 FROM show_follows WHERE user_id = 'zt_onerow_new' AND season_id <> $1", [other])).length, "one that hasn't started says so, and nothing's added by looking");
    await picker.selectOption("20");
    await page.waitForFunction(() => /20$/.test(document.querySelector("[data-add-show] [data-where]")?.getAttribute("data-where") ?? ""), null, { timeout: 20000 });
    await sheet.locator("[data-where-save]").click();
    for (let i = 0; i < 40 && !(await q("SELECT 1 FROM show_follows WHERE user_id = 'zt_onerow_new' AND season_id <> $1", [other])).length; i++) await page.waitForTimeout(250);
    say((await q("SELECT season_id FROM show_follows WHERE user_id = 'zt_onerow_new' AND season_id <> $1", [other]))[0]?.season_id === (await seasonOf("survivor", 20)), "Season 20 is what's on their list");

    rows = await find("Survivor 12");
    await shot("4-survivor-12");
    say(rows[0].title === "Survivor 12" && /^Finished · CBS$/.test(rows[0].sub) && rows.filter((r) => r.kind === "season").length === 1 && !(await sheet.locator("[data-add-new]").count()), `a season by its number: ${rows[0].title} (${rows[0].sub})`);
    await sheet.locator("[data-hit]").first().click();
    await picker.waitFor({ timeout: 20000 });
    say((await picker.inputValue()) === "12", "and the picker is on that one");

    // A show whose next season hasn't started: a tap has to ask, since there are others.
    rows = await find("Australian Survivor");
    await shot("5-coming-up");
    say(/^\S.* starts [A-Z][a-z]{2} \d+ · pick any season$/.test(rows[0].sub), `one that's coming up: ${rows[0].title} (${rows[0].sub})`);
    await sheet.locator("[data-hit]").first().click();
    await picker.waitFor({ timeout: 20000 });
    await shot("6-coming-up-asked");
    say((await q("SELECT count(*)::int AS n FROM show_follows WHERE user_id = 'zt_onerow_new'"))[0].n === 2, "asks which, and adds nothing by itself");

    // A show with one season.
    const one = (await q("SELECT s.name FROM shows s JOIN show_seasons ss ON ss.show_id = s.id WHERE s.kind IS DISTINCT FROM 'sport' AND s.tvmaze_id IS NOT NULL GROUP BY s.id, s.name HAVING count(*) = 1 AND max(ss.season_number) = 1 ORDER BY s.name LIMIT 1"))[0]?.name.replace(/\s*\([^)]*\)\s*$/, "");
    if (one) {
      rows = await find(one);
      await shot("7-one-season");
      say(rows[0].title === one && !/season|\b1\b/i.test(rows[0].sub), `a show with one season says nothing about seasons: ${rows[0].title} (${rows[0].sub})`);
    } else console.log("  (no show here has just the one season)");

    // ---- somebody on Survivor 51 ----
    await as("zt_onerow_has");
    rows = await find("Survivor");
    await shot("8-on-your-list");
    say(rows[0].title === "Survivor" && rows[0].sub === "Season 51 is on your list · pick another" && rows[0].end === "Add", `somebody who follows it: ${rows[0].title} (${rows[0].sub}), ${rows[0].end}`);
    await sheet.locator('[data-hit="Survivor"][data-hit-kind="season"]').click();
    await picker.waitFor({ timeout: 20000 });
    await shot("9-pick-another");
    const title = await page.locator("[role=dialog] h2").first().innerText();
    say(/^survivor$/i.test(title) && (await picker.inputValue()) === "51" && /on your list/i.test(await sheet.locator("[data-sheet-kicker]").innerText()), `whoever has it is told so, on the one they have: ${title}`);
    say(!(await sheet.locator("[data-where-save], [data-far]").count()) && (await sheet.locator("[data-where-go-to]").count()) === 1, "there's nothing to add or answer, only its page to go to, till they pick another");
    const had = (await picker.locator("option").evaluateAll((els) => els.filter((o) => o.value && o.disabled).map((o) => o.textContent))).join(" | ");
    say(/^Season 51\b[^|]* · On your list$/.test(had), `the one they have is there and says so, and can't be picked: ${had}`);
    await picker.selectOption("50");
    await page.waitForFunction(() => /50$/.test(document.querySelector("[data-add-show] [data-where]")?.getAttribute("data-where") ?? ""), null, { timeout: 20000 });
    await shot("9b-picked-50");
    say((await sheet.locator("[data-where-save]").isEnabled()) && (await picker.inputValue()) === "50" && (await picker.locator("option[value='51']").evaluate((o) => o.disabled)), "a pick goes on to how far they are in it, ready to add, and theirs still can't be picked");

    // ---- first run: a tap takes the row's season ----
    await as(null);
    await page.goto(`${process.env.BASE}/start/1`, { waitUntil: "domcontentloaded" });
    await page.locator("[data-search-shows]").first().click({ timeout: 30000 });
    await page.locator("[data-search-input]").fill("Survivor");
    await page.locator("[role=dialog] [data-hit]").first().waitFor({ timeout: 20000 });
    await quiet(700, 20000).catch(() => undefined);
    await shot("10-first-run");
    const first = await page.locator("[role=dialog] [data-hit]").first().innerText();
    say(/^Survivor 51\n.+ · or type another season’s number$/.test(first), `first run names the season it takes, and says how to get another: ${first.replace(/\n/g, " / ")}`);
  } catch (e) {
    bad++;
    console.log("FAIL ", e.message.split("\n").slice(0, 3).join(" "));
    if (b) await b.page.screenshot({ path: path.join(SHOTS, `${W}-stopped.png`) }).catch(() => undefined);
  } finally {
    if (b) await (b.browser ?? b).close().catch(() => undefined);
    if (app) await app.close().catch(() => undefined);
    await down();
    await c.end();
  }
  console.log(bad ? `${bad} to look at` : "ALL PASS");
  process.exit(bad ? 1 : 0);
})();
