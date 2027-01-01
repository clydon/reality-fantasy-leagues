// Dev-only: Start a game's wall on real pages (src/new/start; docs/design-round/game-board-shape.md), tapped as a thumb would: opened from a show's Games tab, a league's and a matchup, how
// long, the groups, finding one, Back to where you were, a game started and taken away again, and how many taps that took.
// `--only=kinds` takes a picture of each kind's own page on every show named, and of what each thing typed into the find comes to (the kinds no longer on the wall).
//
//   BASE=http://localhost:<port> node scripts/dev-test/check-start-wall.js --who=zt_es_alex --show=<season id> [--more=crew:<id>,challenge:<id>] [--league=football/nfl,basketball/nba] [--width=412 --height=844] [--out=<dir>] [--only=show,start,more,sport,kinds] [--kinds=picks,coop] [--say="survival pool,best ball"]
//
// Needs a server on this folder's own local database and a zt_ person in it (every-show-world.js's couch, say); pictures of real casts go outside the repo or in an ignored folder.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const Show = require("./show-tab");
const Start = require("./start-page");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const only = arg("only", "show,start,more,sport").split(",");
const out = path.resolve(arg("out", ".ui-atlas/wall/real"));
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.AUTH_DATABASE_URL) || !/^zt_/.test(arg("who"))) throw new Error("a local database, and a zt_ person");

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL, max: 1 });
  const { page, close, errors, quiet } = await open({ user: arg("who"), pass: arg("pass", "zt-pass-12345"), width: Number(arg("width", "412")), height: Number(arg("height", "844")) });
  page.setDefaultTimeout(45000);
  let bad = 0;
  const ok = (is, what, saw) => (is || bad++, console.log(`${is ? "ok  " : "FAIL"} ${what}${is || saw === undefined ? "" : `: ${JSON.stringify(saw)}`}`));
  const shot = (name) => page.screenshot({ path: path.join(out, `${name}.png`) });
  const wall = page.locator("[data-wall]");
  const ids = () => page.$$eval("[data-kinds] [data-kind]", (x) => x.map((e) => e.dataset.kind));
  const top = () => page.$eval("[data-start-scroll]", (e) => Math.round(e.scrollTop));
  const settle = async () => (await quiet(500, 20000), await page.waitForTimeout(500));
  const all = async () => Number((await page.locator("[data-group=all]").innerText()).replace(/\D/g, ""));
  const show = async (id) => {
    await page.goto(`${BASE}/show/${id}/games`, { waitUntil: "domcontentloaded" });
    await Show.start(page);
    await wall.waitFor();
    await settle();
  };
  try {
    if (only.includes("show")) {
      await show(arg("show"));
      await shot("show");
      const season = await ids();
      ok(season.length === (await all()), "All's number is what's on the wall", [season.length, await all()]);
      ok(!(await page.$$eval("[data-kind]", (x) => x.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.dataset.kind))).length, "nothing runs over its cover");
      const last = season.at(-3);
      await page.locator(`[data-kind="${last}"]`).scrollIntoViewIfNeeded();
      await page.waitForTimeout(500);
      const at = await top();
      await page.locator(`[data-kind="${last}"]`).click();
      await page.locator(Start.ONE).waitFor();
      await page.waitForTimeout(500);
      await shot("show-kind");
      await page.goBack();
      await page.locator(Start.ONE).waitFor({ state: "detached" });
      await page.waitForTimeout(500);
      ok(Math.abs((await top()) - at) < 3, "the phone's Back from a kind is where you were on the wall", [at, await top()]);
      ok(await wall.isVisible(), "and the wall's still up");
      await page.locator("[data-length=next]").click();
      await page.waitForTimeout(400);
      const night = await ids();
      ok(night.length && night.length !== season.length && night.length === (await all()), "just the one: its own kinds, counted", night.length);
      await shot("show-night");
      await page.locator("[data-group=bets]").click();
      const bets = await ids();
      await page.locator("[data-kind=bank]").click();
      await page.locator(Start.ONE).waitFor();
      ok(((g) => g.span.from === g.span.to)(await Start.game(page)), "a kind tapped there runs just the one");
      await page.keyboard.press("Escape");
      await page.locator(Start.ONE).waitFor({ state: "detached" });
      ok(JSON.stringify(await ids()) === JSON.stringify(bets) && (await page.locator("[data-wall=next]").count()) === 1, "Escape closes the kind alone: the same length and group", await ids());
      await page.locator("[data-find]").fill("draft");
      await page.waitForTimeout(400);
      ok((await page.locator("[data-found] [data-kind=auction]").count()) === 1 && (await page.locator("[data-make-it]").count()) === 1, "typing finds kinds of any length, with Make it under them");
      await shot("show-find");
      await page.locator("[data-find-clear]").click();
      await page.locator("[data-surprise]").click();
      await page.locator(Start.ONE).first().waitFor();
      ok(true, "surprise us puts one up");
      await page.goBack();
      await page.waitForTimeout(600);
      await page.goBack();
      await wall.waitFor({ state: "detached" });
      ok(/\/games/.test(page.url()), "Back from the wall is the page it was opened on", page.url());
    }
    if (only.includes("start")) {
      await page.goto(`${BASE}/show/${arg("show")}/games`, { waitUntil: "domcontentloaded" });
      await Show.canStart(page);
      await settle();
      let taps = 0;
      const tap = async (sel) => (taps++, await page.locator(sel).first().click());
      await tap(Show.START);
      await wall.waitFor();
      await settle();
      // (Three, where its whole first move is one: Start a game, the cover, the face.)
      if (await page.locator("[data-length=next]").count()) await page.locator("[data-length=next]").click();
      await tap("[data-kind=picks]");
      await page.locator("[data-tap]").first().waitFor();
      await shot("one-tap");
      await tap("[data-tap]");
      await page.waitForURL(/\/game\//, { timeout: 60000 });
      const id = page.url().split("/game/")[1].split(/[?#]/)[0];
      const { rows } = await pool.query("SELECT name FROM leagues WHERE id = $1", [id]);
      ok(rows.length === 1 && taps === 3, `started in ${taps} taps from the Games tab, called ${rows[0]?.name}`);
      await page.waitForTimeout(1500);
      const said = (await page.locator("[data-game-page] h1").first().innerText()).replace(/\s+/g, " ");
      ok(!/ · \S+ \d+$/.test(said), "its page's name leaves the episode to the line under it", said);
      await shot("started");
      await pool.query("DELETE FROM leagues WHERE id = $1", [id]);
    }
    if (only.includes("more"))
      for (const x of arg("more").split(",").filter(Boolean)) {
        const [name, id] = x.split(":");
        await show(id);
        await shot(`more-${name}`);
        const n = (await ids()).length;
        ok(n > 5 && n === (await all()), `${name}: ${n} kinds, All says so`);
      }
    if (only.includes("kinds"))
      for (const [name, id] of [["show", arg("show")], ...arg("more").split(",").filter(Boolean).map((x) => x.split(":"))]) {
        await show(id);
        await shot(`${name}-wall`);
        for (const words of arg("say").split(",").filter(Boolean)) {
          await page.locator("[data-find]").fill(words);
          await page.waitForTimeout(400);
          console.log(`${name}: "${words}" finds`, await page.$$eval("[data-found] [data-kind]", (x) => x.map((e) => e.dataset.kind)));
          await shot(`${name}-find-${words.replace(/\W+/g, "-")}`);
          await page.locator("[data-find-clear]").click();
        }
        for (const kind of arg("kinds", "picks").split(",")) {
          if (!(await page.locator(Start.KIND(kind)).count())) {
            console.log(`${name}: no ${kind} on the wall`);
            continue;
          }
          await Start.pick(page, kind);
          await page.waitForTimeout(700);
          await shot(`${name}-${kind}`);
          await page.goBack();
          await page.locator(Start.ONE).waitFor({ state: "detached" });
        }
      }
    if (only.includes("sport"))
      for (const league of arg("league", "football/nfl").split(",")) {
        const name = league.split("/")[1];
        await page.goto(`${BASE}/league/${league}/games`, { waitUntil: "domcontentloaded" });
        await page.locator("[data-start-a-game], [data-play-start]").first().click();
        await wall.waitFor({ timeout: 120000 });
        await settle();
        await page.waitForTimeout(2500);
        for (const len of await page.$$eval("[data-length]", (x) => x.map((e) => e.dataset.length))) {
          await page.locator(`[data-length=${len}]`).click();
          await settle();
          await page.waitForTimeout(1500);
          const n = (await ids()).length;
          ok(n >= 2 && n === (await all()), `${name}, ${len}: ${n} kinds`, await ids());
          await shot(`${name}-${len}`);
        }
        await page.locator("[data-length=game]").click().catch(() => {});
        await settle();
        if (await page.locator("[data-kind=mk-winner]").count()) {
          await Start.pick(page, "mk-winner");
          await page.locator("[data-tap]").first().waitFor({ timeout: 20000 }).catch(() => {});
          ok((await page.locator("[data-tap]").count()) === 2, `${name}: who wins, its two sides a tap each`);
          await shot(`${name}-winner`);
          await page.goBack();
          await page.waitForTimeout(600);
          await Start.pick(page, "sp-game-draft", { timeout: 120000 });
          ok(!!(await page.locator("[data-one-page] [data-cell=team]").count()), `${name}: a draft on the matchup, its block with it`);
          await shot(`${name}-draft`);
        }
      }
  } catch (e) {
    bad++;
    console.log("FAIL", String(e.stack ?? e).split("\n").slice(0, 4).join(" "));
    await shot("stopped").catch(() => {});
  } finally {
    const said = [...new Set(errors)].filter((x) => !/image\.tmdb|ERR_|favicon|hydrat/i.test(x));
    if (said.length) console.log("page errors:", said.slice(0, 6).join("\n  "));
    await close();
    await pool.end();
  }
  process.exit(bad ? 1 : 0);
})();
