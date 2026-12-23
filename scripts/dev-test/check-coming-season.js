// Dev-only check: the page of a season that hasn't started (docs/design-round/coming-season.md; src/new/show/tonight/coming.tsx), against the dev
// server, on new-fixture.js's couch with a made-up season that starts in 16 days (library-fixture.js), brought in with nobody announced and then
// with its people. At --width (390 by default), as alex:
//   - not on your shows: Add to my shows is what's next, nothing about games;
//   - nobody announced: how long until it starts and the day once, the couch, a game next, and it says nobody's been announced; Start a game
//     says a team drafts later;
//   - Just watching: nothing left undone and no yellow, still so after a reload; Play along after all brings the game back;
//   - a game started with nobody in it: ticked, its page waits for the people with no way to set up a draft of nobody; no yellow is left;
//   - announced: whoever's in the game is told once, their faces are on the page, and nothing says it's waiting any more.
// Screenshots go to <outDir>.
//
//   npm run dev                                             (in another terminal; BASE for another port)
//   node scripts/dev-test/check-coming-season.js <outDir> [--width=390] [--keep]
//
// Brings the fixture and the season up and takes both down (--keep leaves them); touches zt rows only; refuses a non-local database. Prints PASS/FAIL.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("a local database only");
for (const k of ["LLM_BROWSER_API_URL", "TMDB_READ_TOKEN", "VAPID_PRIVATE_KEY", "ANTHROPIC_API_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY"]) process.env[k] = "";
globalThis.__afterPending = [];
const { open, BASE } = require("./browser");
const fixture = require("./new-fixture");
const { fileOf, day } = require("./library-fixture");
const root = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src"), "@db": path.join(root, "db"), "next/server": path.join(__dirname, "next-after-stub.js") } });
const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--")) ?? path.join(require("os").tmpdir(), "coming-season");
const width = Number(args.find((a) => a.startsWith("--width="))?.slice(8) ?? 390);

let failures = 0;
const check = (ok, what, detail) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail !== undefined ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail)?.slice(0, 500)})` : ""}`);
  if (!ok) failures++;
};

const TV = 9900021;
function coming(o = {}) {
  const f = fileOf({ cast: null, episodes: [], unknown: ["Who's in it hasn't been announced"], ...o });
  Object.assign(f.show.tv, { id: TV, name: "ZT Coming House" });
  f.show.tmdb = 990021;
  f.season.tv = { id: 9900023, number: 3, episodeOrder: 10, premiereDate: day(16), endDate: null };
  f.season.episodes = [{ id: 9900300, season: 3, number: 1, type: "regular", name: "Night 1", airdate: day(16), airstamp: `${day(17)}T01:00:00Z`, runtime: 60 }];
  return f;
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const pool = new Pool({ connectionString: DB });
  const gone = async () => {
    await pool.query("DELETE FROM leagues WHERE settings->>'showId' IN (SELECT slug FROM shows WHERE tvmaze_id = $1)", [TV]);
    await pool.query("DELETE FROM library_imports WHERE tvmaze_id = $1", [TV]);
    await pool.query("DELETE FROM shows WHERE tvmaze_id = $1", [TV]);
  };
  let close = async () => {};
  try {
    await gone();
    const fx = await fixture.up(pool);
    const I = jiti("../../src/lib/server/library/import.ts");
    let r = await I.importSeason(coming(), { go: true });
    if (!r.kept) throw new Error(`the season didn't go in: ${JSON.stringify(r.problems)}`);
    const id = r.seasonId;
    await pool.query("INSERT INTO show_follows (user_id, season_id, following) VALUES ($1, $2, true)", [fx.users.riley, id]);

    const C = await open({ user: "zt_nd_alex", pass: fixture.PASSWORD, width, height: 844, motion: "off", front: true });
    close = C.close;
    const { page } = C;
    const go = async () => {
      await page.goto(`${BASE}/show/${id}/tonight`);
      await page.locator("[data-ready]").waitFor({ timeout: 90000 });
      // The page opens on what this phone kept, then its own read lands.
      await page.waitForLoadState("networkidle").catch(() => {});
      await page.waitForTimeout(1500);
    };
    const shot = (name) => page.screenshot({ path: path.join(out, `${name}.png`), fullPage: true });
    const rows = () => page.locator("[data-ready-row]").evaluateAll((els) => els.map((e) => `${e.getAttribute("data-ready-row")}${e.hasAttribute("data-done") ? "+" : "-"}`).join(" "));
    const next = async () => ((await page.locator("[data-ready-next]").count()) ? (await page.locator("[data-ready-next]").innerText()).trim() : null);

    await go();
    check((await next()) === "Add to my shows" && !/game/.test(await rows()), "not on your shows: adding it is what's next", { next: await next(), rows: await rows() });
    await shot("1-not-added");

    await page.request.put(`${BASE}/api/me/follows/${id}`, { data: { following: true } });
    await go();
    const big = (await page.locator("[data-coming-big]").innerText()).toLowerCase().trim();
    const when = await page.locator("[data-coming-when]").innerText();
    check(/^in 1[67] days$/.test(big) && / on ZTV$/.test(when), "how long, then the day and the channel once", { big, when });
    check((await rows()) === "couch+ game-" && (await next()) === "Pick a game", "the couch is in; a game is next", { rows: await rows(), next: await next() });
    check((await page.locator("[data-coming-people='0']").innerText()).includes("been announced yet"), "it says nobody's been announced");
    const text = await page.locator("main").innerText();
    check(!/haven.t started|Watch along|bingo|from this cast/i.test(text), "nothing that can't be used yet", text.slice(0, 300));
    await shot("2-nobody-announced");
    await page.locator("[data-ready-next]").click();
    await page.locator("[data-range-front]").waitFor({ timeout: 60000 });
    const line = async () => (await page.locator("[data-range-front] [data-ready-line], [data-range-front] [data-ready-note]").allInnerTexts()).join(" ");
    check(/haven’t been announced yet\. Start it now, and /.test(await line()), "Start a game: the game that's up starts now, and says what waits for them", await line());
    await shot("3-start-a-game");
    const kind = async (id) => {
      await page.locator("[data-range-all]").click();
      await page.locator("[data-range-page]").waitFor();
      const lead = await page.locator("[data-range-later]").innerText();
      await page.locator(`[data-range-page] [data-range-kind=${id}]`).click();
      await page.locator(`[data-range-front=${id}]`).waitFor();
      return lead;
    };
    check(/Start any of these now/.test(await kind("fantasy")) && /draft your team once they are/.test(await line()), "a team drafts once they're announced", await line());
    await kind("overunder");
    check(!/wait/.test(await line()) && (await page.locator("[data-ready-answer]").count()) === 2 && !(await page.locator("[data-ready-face]").count()), "a question that isn't about somebody is answered now", await line());
    await shot("3b-a-guess-now");
    await page.locator("[data-ready-answer=over]").click();
    const first = async () => (await pool.query("SELECT id FROM leagues WHERE state->'settings'->>'showId' = (SELECT slug FROM shows WHERE tvmaze_id = $1) AND deleted_at IS NULL", [TV])).rows;
    const said = page.getByText(/You said Over/);
    await said.waitFor({ timeout: 60000 }).catch(() => {});
    const [game] = await first();
    check(!!game && (await said.count()) === 1, "and the tap starts it, with that guess in it", { games: (await first()).length });
    await page.waitForTimeout(800);
    await shot("3c-started");
    if (game) await pool.query("DELETE FROM leagues WHERE id = $1", [game.id]);

    await go();
    await page.locator("[data-ready-quiet=watch]").click();
    await page.locator("[data-ready-quiet=play]").waitFor({ timeout: 45000 });
    check((await rows()) === "couch+ watch+" && (await next()) === null, "Just watching: nothing undone, no yellow", await rows());
    await shot("4-just-watching");
    await go();
    check((await rows()) === "couch+ watch+", "and it's kept");
    await page.locator("[data-ready-quiet=play]").click();
    await page.locator("[data-ready-next]").waitFor({ timeout: 20000 });
    check((await next()) === "Pick a game", "Play along after all");

    const made = await page.request.post(`${BASE}/api/seasons/${id}/start?couch=${fx.couchId}`, { data: { game: "outlast", tell: false } });
    const league = (await made.json()).leagueId;
    check(!!league, "a game starts with nobody in it", String(made.status()));
    await go();
    check((await rows()) === "couch+ game+" && (await next()) === null, "a game picked: ticked, and nothing left to do", { rows: await rows(), next: await next() });
    const waits = await page.locator("[data-ready-row=game]").innerText();
    check(/once they're announced/.test(waits), "it says when it drafts", waits);
    await shot("5-game-waiting");
    await page.goto(`${BASE}/show/${id}/game/${league}`);
    const waiting = page.locator("[data-mine-panel=draft-waiting]");
    await waiting.waitFor({ timeout: 90000 });
    check(/Waiting for the/.test(await waiting.innerText()) && !(await page.locator("[data-draft-start]").count()), "its own page waits for them, with no draft of nobody to set up", await waiting.innerText());
    await shot("6-game-page");

    r = await I.importSeason(coming({ cast: fileOf().cast, unknown: [] }), { go: true });
    while (globalThis.__afterPending.length) await globalThis.__afterPending.shift();
    const told = (await pool.query("SELECT user_id, title FROM notifications WHERE key = $1", [`castin:${id}`])).rows;
    check(r.kept && told.length === 1 && told[0].user_id === fx.users.alex, "announced: whoever's in the game is told once, and nobody else", { r: r.problems, told });
    await go();
    check((await page.locator("[data-coming-people='10']").count()) === 1, "their faces are on the page");
    const now = await page.locator("[data-ready]").innerText();
    check(!/announced/.test(now) && /draft/i.test(now), "and the list is about the draft, no longer waiting", now);
    await shot("7-announced");
    check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "nothing scrolls sideways");
  } catch (e) {
    failures++;
    console.log("FAIL  threw:", e.stack || e);
  } finally {
    await close().catch(() => {});
    if (!args.includes("--keep")) {
      await gone();
      await fixture.down(pool);
    }
    await pool.end();
    console.log(failures ? `\n${failures} FAILED` : "\nALL PASS");
    process.exit(failures ? 1 : 0);
  }
})();
