// Dev-only: a real game's own kinds in Start a game (src/new/start/match.tsx, sport-wall.tsx), in every sport with a recording (sport-live-fixture.js: football, basketball, hockey, baseball), before
// it starts and while it's on: each kind tapped on the wall, its first tap taken (a side, a player, over or under) or Start it where there's none, what the server kept of it, and Undo.
//
//   BASE=http://localhost:<port> node scripts/dev-test/check-match-start.js [--sports=nfl,nba,nhl,mlb] [--when=before,on] [--kinds=mk-winner,...] [--width=412] [--out=<dir>]
//
// --kinds: those alone; without it every one of the game's own (mk-), and a draft on the game from both teams and from one.
// Needs a development server on this checkout and a local database. Everything's on new-fixture's couch and the stand-in leagues, taken down at the end: never beside another check on them.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const fixture = require("./new-fixture");
const live = require("./sport-live-fixture");
const Start = require("./start-page");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const list = (k, d) => arg(k, d).split(",").filter(Boolean);
const out = path.resolve(arg("out", ".ui-atlas/wall/match"));
const W = Number(arg("width", "412"));
/** The teams a game picks from, where that's fewer than everybody. */
const teamsIn = (s) => s?.pool?.where?.teams ?? null;
/** How many there are to tap, where that's always the same. */
const TAPS = { "mk-winner": 2, "mk-total": 2, "mk-player": 2 };

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL, max: 2 });
  let bad = 0;
  const ok = (is, what, saw) => (is || bad++, console.log(`${is ? "ok  " : "FAIL"} ${what}${is || saw === undefined ? "" : `: ${JSON.stringify(saw)}`}`));

  const walk = async (w, sport, when) => {
    const { page, close, errors, quiet } = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: W, height: 844, headers: w.headers });
    page.setDefaultTimeout(45000);
    const at = `${sport}, ${when === "on" ? "on now" : "before it starts"}`;
    const shot = (n) => page.screenshot({ path: path.join(out, `${sport}-${when}-${n}.png`) });
    const wall = async () => {
      await page.goto(`${BASE}/league/${w.league}/games`, { waitUntil: "domcontentloaded" });
      await page.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
      await page.locator("[data-start-a-game], [data-play-start]").first().click({ timeout: 120000 });
      await Start.up(page, { timeout: 120000 });
      const one = page.locator("[data-length=game]");
      if (await one.count()) await one.click();
      await quiet(500, 20000);
      await page.waitForTimeout(1500);
    };
    /** The newest on the couch that wasn't there before. */
    const made = async (had) => (await pool.query("SELECT id, name, state FROM leagues WHERE couch_id = $1 AND deleted_at IS NULL AND NOT (id = ANY($2::uuid[])) ORDER BY created_at DESC", [w.couchId, had])).rows;
    const ids = async () => (await pool.query("SELECT id FROM leagues WHERE couch_id = $1", [w.couchId])).rows.map((r) => r.id);
    const mine = async (id) => (await pool.query("SELECT a.question, a.answer FROM game_answers a WHERE a.league_id = $1", [id])).rows;

    /** Started by `tap`: what the server has of it, then taken back by the toast. */
    const through = async (name, tap, { tapped = null, spec: like = null } = {}) => {
      const had = await ids();
      await tap();
      const toast = page.locator("[data-toast]").getByRole("button", { name: /^undo$/i });
      const up = await toast.waitFor({ timeout: 60000 }).then(() => true, () => false);
      const said = (await page.locator("[data-toast]").first().innerText().catch(() => "")).replace(/\s+/g, " ");
      const [g, ...more] = await made(had);
      ok(!!g && !more.length, `${at}, ${name}: started once`, { said, made: more.length + (g ? 1 : 0) });
      if (!g) return shot(`${name}-stopped`);
      const spec = g.state.settings?.game ?? null;
      const answers = await mine(g.id);
      const team = Object.values(g.state.rosters ?? g.state.picks ?? {}).flat().length;
      console.log(`       "${g.name}"${tapped ? `, tapped ${tapped}` : ""}, kept ${JSON.stringify(answers.map((a) => [a.question, a.answer])).slice(0, 160)}${team ? `, ${team} held` : ""}`);
      if (tapped) ok(answers.length > 0 || JSON.stringify(g.state).includes(tapped), `${at}, ${name}: the tap is their pick`, tapped);
      if (like) ok(like(spec), `${at}, ${name}: the server has it as it was set`, spec?.pool);
      ok(up, `${at}, ${name}: Undo's there`, said);
      if (up) {
        await page.waitForTimeout(700); // (An Undo takes no tap in its first half second.)
        await toast.click({ timeout: 6000 }).catch(() => {});
        await page.waitForTimeout(1800);
        const left = (await made(had)).length;
        ok(!left, `${at}, ${name}: and it takes it back`, await page.locator("[data-toast]").first().innerText().catch(() => ""));
        if (left) await pool.query("UPDATE leagues SET deleted_at = now() WHERE id = $1", [g.id]);
      } else await pool.query("UPDATE leagues SET deleted_at = now() WHERE id = $1", [g.id]);
    };

    try {
      await wall();
      const there = await page.$$eval("[data-kinds] [data-kind]", (x) => [...new Set(x.map((e) => e.dataset.kind))]);
      await shot("wall");
      const want = list("kinds", "");
      const own = there.filter((k) => (want.length ? want.includes(k) : k.startsWith("mk-")));
      console.log(`     ${at}: ${there.join(" ")}`);
      ok(own.length >= (want.length ? 1 : 3), `${at}: the game's own kinds are on the wall`, there);
      for (const k of own) {
        await wall();
        await Start.pick(page, k, { long: "game", timeout: 60000 }).catch((e) => ok(false, `${at}, ${k}: opens`, String(e.message).split("\n")[0]));
        if (!(await page.locator(Start.ONE).count())) continue;
        const taps = page.locator("[data-tap]");
        if (k in TAPS) await taps.first().waitFor({ timeout: 20000 }).catch(() => {});
        else await page.waitForTimeout(2500);
        const n = await taps.count();
        await shot(k);
        if (k in TAPS) ok(n === TAPS[k], `${at}, ${k}: ${TAPS[k]} to tap`, n);
        if (k === "mk-most") ok(n > 3, `${at}, ${k}: faces to tap`, n);
        const wide = await page.evaluate(() => [...document.querySelectorAll("[data-one-page] *")].filter((e) => e.getBoundingClientRect().right > innerWidth + 1 && !e.closest("[data-scroll-x]")).length);
        ok(!wide, `${at}, ${k}: nothing past the edge`, wide);
        if (n) {
          const id = await taps.first().getAttribute("data-tap");
          await through(k, () => taps.first().click(), { tapped: id });
        } else await through(k, () => Start.begin(page));
      }
      // A draft on this game alone: both teams' players, and one's.
      if ((!want.length || want.includes("sp-game-draft")) && there.includes("sp-game-draft"))
        for (const which of ["both", "one"]) {
          await wall();
          await Start.pick(page, "sp-game-draft", { long: "game", timeout: 120000 });
          await page.locator("[data-one-page] [data-cell=team], [data-one-page] [data-cell=pick]").first().click();
          const from = page.locator('[role=group][aria-label="Pick from"] [data-pick]');
          const got = await from.first().waitFor({ timeout: 8000 }).then(() => from.count(), () => 0);
          await shot(`draft-${which}-from`);
          ok(got === 3, `${at}, a draft: both teams or either one`, got);
          if (!got) break;
          const was = JSON.stringify((await Start.game(page))?.spec?.pool);
          await from.nth(which === "both" ? 0 : 1).click();
          await page.waitForTimeout(500);
          const now = (await Start.game(page))?.spec;
          if (which === "one") ok(JSON.stringify(now?.pool) !== was, `${at}, a draft from one team: the game changes`, now?.pool);
          await page.keyboard.press("Escape");
          await page.waitForTimeout(700);
          await shot(`draft-${which}`);
          await through(`a draft, ${which === "both" ? "both teams" : "one team"}`, () => Start.begin(page), { spec: (s) => JSON.stringify(teamsIn(s)) === JSON.stringify(teamsIn(now)) });
        }
    } catch (e) {
      bad++;
      console.log("FAIL", at, String(e.stack ?? e).split("\n").slice(0, 4).join(" "));
      await shot("stopped").catch(() => {});
    } finally {
      const said = [...new Set(errors)].filter((x) => !/image\.tmdb|ERR_|favicon|hydrat|a\.espncdn/i.test(x));
      if (said.length) console.log(`     page errors, ${at}:`, said.slice(0, 6).join("\n       "));
      await close();
    }
  };

  const when = list("when", "before,on");
  for (const sport of list("sports", "nfl,nba,nhl,mlb")) {
    let w = null;
    try {
      w = await live.up(pool, { sport, into: 30, before: when.includes("before") ? (x) => walk(x, sport, "before") : null });
      if (when.includes("on")) await walk(w, sport, "on");
    } catch (e) {
      bad++;
      console.log("FAIL", sport, String(e.stack ?? e).split("\n").slice(0, 3).join(" "));
    } finally {
      await live.down(pool, w && { ...w, appPool: null }).catch((e) => console.log("not cleared up:", e.message));
    }
  }
  await pool.end();
  console.log(bad ? `\n${bad} FAIL` : "\nALL PASS");
  process.exit(bad ? 1 : 0);
})();
