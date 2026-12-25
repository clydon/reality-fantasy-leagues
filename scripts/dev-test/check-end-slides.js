// Dev-only: a game that ends before its season does says who won in the reveal (reveal.tsx useRevealPlay, 2026-12-22: the game left the
// running list the moment the viewer's mark passed its end, so its end slide had no game to read; every one- to three-episode game).
// On short-games-fixture.js's couch (ZT Survivor 51), in a real browser at a phone's size, through the app's own reveal:
//   short   a one-episode game and a three-episode game both ending at Episode 19 of 20: their end slide comes up in Episode 19's reveal
//           for each person (whoever won, everyone who lost), and for sam, two behind, when he gets there (Episode 18's reveal first,
//           which says nothing of who won), and after two or more, all of them in one, which says which it counts and how many you won, as
//           Who's won counts a win (src/lib/game/whos-won.ts)
//   season  the season's finale: the season-long games' end slides, as before; then Tonight's line says as many won, of as many, as Who's won does
// What each slide should say (who's first, your place) is the game's own page read (/api/seasons/<id>/games?only=).
//
//   BASE=http://localhost:3035 node scripts/dev-test/check-end-slides.js [--only=short|season] [--height=844] [--out=<dir>] [--keep]
//
// Brings the fixture up and takes it down. It IS new-fixture's zt_nd couch: never beside another check on it. Local database only.
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE, tapStage } = require("./browser");
const short = require("./short-games-fixture");
const fixture = require("./new-fixture");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const ONLY = arg("only", "");
const OUT = arg("out", "");
const HEIGHT = Number(arg("height", "844"));
let failures = 0;
const ok = (yes, what, why = "") => {
  if (!yes) failures++;
  console.log(`  ${yes ? "ok  " : "FAIL"} ${what}${!yes && why ? ` (${why})` : ""}`);
};

/** Reveal Episode `n` as someone, card by card to the last: each beat's key and words. */
async function reveal(page, seasonId, n, shot) {
  await page.goto(`${BASE}/show/${seasonId}/tonight?page=reveal&ep=${n}&watched=1`);
  const beat = page.locator("[data-beat]").first();
  const stage = page.locator('[aria-label="The reveal"] [data-stage]').first();
  // (Its first card stands before its answer is in; a tap then goes nowhere.)
  await page.locator("[data-beat]:not([aria-busy])").first().waitFor({ timeout: 60_000 });
  // The reads after the write (the running list again, then the ended games alone) land while the first cards are up.
  await page.waitForLoadState("networkidle").catch(() => {});
  const beats = [];
  for (let k = 0; k < 40; k++) {
    const key = await beat.getAttribute("data-beat");
    const end = /^(winner|season)/.test(key);
    await page.waitForTimeout(end ? 2600 : 250);
    beats.push([key, (await beat.innerText()).replace(/\s+/g, " ")]);
    if (OUT && end) {
      fs.mkdirSync(OUT, { recursive: true });
      await page.screenshot({ path: path.join(OUT, `${shot}-${key.slice(0, 15)}.png`) });
    }
    // Its stage says "Episode 19: next" till the last one.
    if (!/: next$/.test((await stage.getAttribute("aria-label")) ?? "")) break;
    await tapStage(stage);
    await page.waitForFunction((was) => document.querySelector("[data-beat]")?.getAttribute("data-beat") !== was, key, { timeout: 8000 }).catch(() => {});
    if ((await beat.getAttribute("data-beat")) === key) break;
  }
  return beats;
}
const viewOf = (page, seasonId, id) => page.evaluate(async ([s, l]) => (await (await fetch(`/api/seasons/${s}/games?only=${l}`)).json()).games[0], [seasonId, id]);

(async () => {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const back = async (fx, who, n) => {
    await pool.query("UPDATE league_memberships SET results_seen_through = $2 WHERE user_id = $1", [fx.users[who], n]);
    await pool.query("UPDATE show_follows SET seen_through = $3, early_seen = NULL WHERE user_id = $1 AND season_id = $2", [fx.users[who], fx.seasonId, n]);
  };
  const as = (who) => open({ user: `zt_nd_${who}`, pass: fixture.PASSWORD, width: 390, height: HEIGHT });
  /** The end slides of these games in a reveal, against each game's own read; your places in them. `at`: the episode they ended with, where the last slide
   *  adds them up. */
  const ends = async (page, fx, who, beats, games, at = null) => {
    const places = [];
    let won = 0;
    for (const { leagueId, name } of games) {
      const g = await viewOf(page, fx.seasonId, leagueId);
      const slide = beats.find(([k]) => k === `winner-${leagueId}`);
      const first = g.table.filter((x) => x.place === 1);
      const mine = g.table.find((x) => x.you);
      places.push(mine.place);
      if (!g.coop && mine.place === 1 && !g.table.every((x) => x.place === 1 && !x.total && !x.record?.wins)) won++;
      ok(!!slide, `${who}: ${name}'s end slide is up`, beats.map((b) => b[0]).join(" > "));
      if (!slide) continue;
      const winner = first.some((x) => x.you) ? /\b(you|tie)\b/i : new RegExp(first[0].name.split(" ")[0], "i");
      ok(winner.test(slide[1]), `${who}: it says who won (you ${mine.place} of ${g.table.length})`, slide[1].slice(0, 160));
    }
    if (at !== null) {
      const all = beats.find(([k]) => k === "season")?.[1] ?? "";
      ok(new RegExp(`^your games that ended with ep ${at}\\b`, "i").test(all) && (won ? new RegExp(`you won ${won} of ${games.length}\\b`, "i") : /how they ended/i).test(all), `${who}: the last slide adds them up, ${won} of ${games.length} won, and says which they are`, all.slice(0, 160));
    }
    return places;
  };
  try {
    if (!ONLY || ONLY === "short") {
      console.log("short: one and three episodes, ending at Episode 19 of 20");
      const fx = await short.up(pool, { episodes: 20, through: 19, each: 1, runs: [{ from: 17, to: 19, kind: "sheet" }] });
      const at19 = fx.games.filter((g) => g.episode === 19);
      ok(at19.length === 2 && at19.some((g) => g.from === 17), "a one-episode and a three-episode game end there");
      const places = [];
      for (const who of ["alex", "riley", "jordan"]) {
        await back(fx, who, 18);
        const { page, close } = await as(who);
        const beats = await reveal(page, fx.seasonId, 19, `short-${who}`);
        places.push(...(await ends(page, fx, who, beats, at19, 19)));
        await close();
      }
      const { page, close } = await as("sam");
      const first = await reveal(page, fx.seasonId, 18, "short-sam-18");
      places.push(...(await ends(page, fx, "sam, two behind, at Episode 18", first, fx.games.filter((g) => g.episode === 18))));
      ok(!first.some(([k]) => at19.some((g) => k === `winner-${g.leagueId}`)), "sam at 18: nothing of the games that end at 19");
      places.push(...(await ends(page, fx, "sam at Episode 19", await reveal(page, fx.seasonId, 19, "short-sam-19"), at19)));
      await close();
      ok(places.includes(1) && places.some((p) => p > 1), "a winner and someone who lost were both among them", places.join());
    }
    if (!ONLY || ONLY === "season") {
      console.log("season: the finale, the season-long games");
      const fx = await short.up(pool, { episodes: 20, through: 20, each: 0, next: false });
      await back(fx, "alex", 19);
      const { page, close } = await as("alex");
      const beats = await reveal(page, fx.seasonId, 20, "season-alex");
      const { rows } = await pool.query(
        // (Every one of hers, whichever couch it's on: a reveal is across all of somebody's games.)
        "SELECT l.id, l.name FROM leagues l JOIN league_memberships m ON m.league_id = l.id WHERE m.user_id = $1 AND l.deleted_at IS NULL AND l.state->'settings'->>'wikiSeason' = '51'",
        [fx.users.alex]
      );
      ok(rows.length >= 3, `${rows.length} season-long games`);
      await ends(page, fx, "alex", beats, rows.map((r) => ({ leagueId: r.id, name: r.name })), 20);
      await page.goto(`${BASE}/show/${fx.seasonId}/tonight`);
      await page.locator('[data-finals]:not([data-finals=""])').first().waitFor({ timeout: 45_000 }).catch(() => {});
      const line = ((await page.locator("[data-finals]").first().innerText().catch(() => "")) || "").replace(/\s+/g, " ");
      // The page's own numbers, from the couch's read: yours on this season, first in each, never one played together or that nobody scored in.
      const [won, of] = await page.evaluate(async ([couch, season, me]) => {
        const w = (await (await fetch(`/api/couches/${couch}/hub`)).json()).won;
        const i = w.people.findIndex((p) => p.id === me);
        const mine = w.games.filter((g) => g.seasonId === season && g.at[i] !== null);
        return [mine.filter((g) => g.at[i] === 1 && !g.together && !g.nobody).length, mine.length];
      }, [fx.couchId, fx.seasonId, fx.users.alex]);
      ok(of > 0 && line.startsWith(won ? `You won ${won} of your ${of} games` : `Your ${of} games are final`), `alex: Tonight says ${won} of ${of}, as Who's won does`, line.slice(0, 160));
      await close();
    }
  } finally {
    if (!args.includes("--keep")) await short.down(pool);
    await pool.end();
  }
  console.log(failures ? `\n${failures} failed` : "\nall passed");
  process.exit(failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
