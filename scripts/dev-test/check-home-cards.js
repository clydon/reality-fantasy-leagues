// Dev-only check of three things the user hit on 2026-12-21 (10:33 and 10:36 PM), in a real browser at a phone's size:
//   strip     Home's Scores strip: the game on now is the first one you see, over yesterday's finals, also when their results land late
//             (the results read held back --late ms: the strip had reordered under the browser's snap and stayed on a day-old final)
//   champion  a season's end card with three long game names: a row a game, nothing over anything, "You won ... and 2 more"
//   picks     a week's Pick'em opened from the matchup's On this game: that game's row on top, every other game open under it (no "See
//             them"), the standings after; opened any other way, the finals fold as before
// On pickem-week-world.js (a stand-in ESPN; the real one is never asked) over new-fixture.js's zt_nd couch. alex runs the Pick'em, riley
// and jordan play, sam only watches. The champion card's three games are written into Home's own read as it reaches the page.
//
//   BASE=http://localhost:3035 node scripts/dev-test/check-home-cards.js [--out=.ui-atlas/home-cards] [--width=390 --height=844] [--late=2500] [--keep]
//
// Needs the app (BASE) and the local database (AUTH_DATABASE_URL, the app's own). One check at a time on the zt_nd couch.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open } = require("./browser");
const { overlapsIn } = require("./overlaps");
const fixture = require("./new-fixture");
const pickemWorld = require("./pickem-week-world");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const OUT = path.resolve(opt("out", ".ui-atlas/home-cards"));
const W = Number(opt("width", 390));
const H = Number(opt("height", 844));
const LATE = Number(opt("late", "2500"));
const BASE = process.env.BASE || "http://localhost:3035";
const FB = pickemWorld.FB;
let failures = 0;
const check = (ok, what, detail) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail !== undefined ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail).slice(0, 500)})` : ""}`);
  if (!ok) failures++;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** A game of the world's over, `hoursAgo` from its start. */
async function finish(pool, w, id, hoursAgo, score) {
  const at = new Date(Date.now() - hoursAgo * 3600_000);
  Object.assign(w.espn.events.find((x) => x.id === id), { at: at.toISOString(), state: "post", score, clock: undefined });
  await pool.query("UPDATE season_events SET starts_at = $3 WHERE league = $1 AND event_id = $2", [FB, id, at]);
  await pool.query("UPDATE sports_events SET starts_at = $3, state = 'post' WHERE league = $1 AND event_id = $2", [FB, id, at]);
  await pool.query("DELETE FROM sports_cache WHERE key LIKE 'zt-standin:%'");
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const w = await pickemWorld.up(pool, { fixture: true });
  const shut = [];
  try {
    // The Pick'em's own week, as its sheet asks it.
    const sheet = (await (await w.call("alex")).call("GET", `/api/seasons/${w.game.seasonId}/answers?league=${w.game.leagueId}`)).body.questions.find((q) => q.each === "game");
    const week = sheet.games.map((g) => g.id);
    console.log(`      the week's games: ${week.map((id) => { const e = w.events.find((x) => x.id === id); return `${id} ${e.away} at ${e.home}`; }).join(", ")}`);
    await w.join("riley");
    await w.join("jordan");
    const side = (id, home) => { const e = w.events.find((x) => x.id === id); return home ? e.home : e.away; };
    await w.pick("alex", Object.fromEntries(week.map((id, i) => [id, side(id, i % 2 === 0)])));
    await w.pick("riley", Object.fromEntries(week.map((id, i) => [id, side(id, i % 3 !== 0)])));
    await w.pick("jordan", Object.fromEntries(week.map((id) => [id, side(id, true)])));
    // Yesterday's finals, one on now, the last still to come (the week's as long as the day it's run on leaves it: 4 games or more).
    const live = week[week.length - 2];
    const finals = week.slice(0, week.length - 2);
    for (const [i, id] of finals.entries()) await finish(pool, w, id, 30 - i * 2, [[24, 17], [10, 13], [31, 28], [20, 23]][i % 4]);
    await w.kickoff(live, 50);

    const as = async (who, o = {}) => {
      const b = await open({ user: fixture.username(who), pass: fixture.PASSWORD, width: W, height: H, headers: w.headers, ...o });
      shut.push(b.close);
      return b.page;
    };
    const shot = async (page, name, fullPage = false) => {
      await page.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
      await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage });
    };

    const ALEX = (await pool.query("SELECT id FROM \"user\" WHERE username = $1", [fixture.username("alex")])).rows[0]?.id;
    const CROWN = "00000000-0000-4000-8000-00000000c0c0";
    module.exports.run = { pool, w, as, shot, week, live, finals };
    if (args.includes("--hold")) {
      console.log("      held: the world is up");
      await sleep(3600_000);
    }

    // Holding sports scores is on by default (the spoiler shield); these are about people who see them.
    for (const who of ["alex", "sam"]) await (await w.call(who)).call("PUT", "/api/me/profile", { hideSportsScores: false });
    if (args.includes("--peek")) for (const who of ["alex", "sam"]) {
      const r = await (await w.call(who)).call("GET", `/api/sports/matchup/couch?couch=${w.couch}&league=${encodeURIComponent(FB)}&event=${live}`);
      console.log(`      ${who}: ${JSON.stringify(r.body).slice(0, 900)}`);
    }

    // picks: from the matchup.
    {
      const page = await as("sam");
      await page.goto(`${BASE}/league/${FB}/game/${live}`, { waitUntil: "domcontentloaded" });
      const row = page.locator(`[data-matchup-game="${w.game.leagueId}"]`);
      await row.waitFor({ timeout: 60_000 }).catch(() => {});
      await shot(page, "matchup", true);
      check((await row.count()) === 1, "the matchup's On this game has the week's picks (sam, not playing)");
      await row.click();
      await page.waitForURL(/\/game\//, { timeout: 30_000 }).catch(() => {});
      await page.locator("[data-slate-day]").first().waitFor({ timeout: 60_000 }).catch(() => {});
      await sleep(1200);
      const seen = await page.evaluate(() => ({
        url: location.pathname + location.search,
        days: [...document.querySelectorAll("[data-slate-day]")].map((d) => [d.getAttribute("data-slate-day"), d.querySelectorAll("[data-slate-row]").length]),
        fold: !!document.querySelector("[data-slate-finals]"),
        order: [...document.querySelectorAll("[data-slate-games],[data-slate-standings]")].map((x) => (x.hasAttribute("data-slate-games") ? "games" : "standings")),
        line: document.querySelector("[data-slate-line]")?.innerText.replace(/\s+/g, " "),
      }));
      await shot(page, "picks-from-the-game");
      await shot(page, "picks-from-the-game-whole", true);
      console.log("      ", JSON.stringify(seen));
      check(seen.url.includes(`on=${live}`), "the row opens the week on that game", seen.url);
      check(seen.days[0]?.[0] === "This game", "that game's row is on top", seen.days);
      check(!seen.fold, "the finals are open, nothing to tap", seen);
      check(seen.order.join() === "games,standings", "the standings come after the games", seen.order);
      for (const [a, b] of await overlapsIn(page, H)) check(false, `nothing over anything: "${a}" on "${b}"`);
      await page.goto(`${BASE}${w.formPath}`, { waitUntil: "domcontentloaded" });
      await page.locator("[data-slate-day]").first().waitFor({ timeout: 60_000 }).catch(() => {});
      await sleep(1200);
      await shot(page, "picks-any-other-way");
      const plain = await page.evaluate(() => ({ fold: document.querySelector("[data-slate-finals]")?.innerText ?? null, first: document.querySelector("[data-slate-day]")?.getAttribute("data-slate-day") }));
      check(!!plain.fold && plain.first !== "This game", "opened any other way, the finals fold as before", plain);
    }

    // strip: Home, its results landing late; the season's end card written into Home's own read.
    {
      const page = await as("alex");
      const asked = [];
      await page.route(/\/api\/sports\/(week|scores|results)[^/]*/, async (route) => {
        const url = route.request().url();
        asked.push(url.replace(BASE, "").slice(0, 120));
        // The schedule comes at once; the results --late ms after, as on a slow server.
        if (/score|result|only=|games=/.test(url)) await sleep(LATE);
        await route.continue();
      });
      let crowned = 0;
      const names = ["Avoid Elimination Streak", "Weekly Start/Bench", "Last Survivor Standing"];
      const crown = (hub) => {
        if (!hub || !Array.isArray(hub.games)) return;
        const me = hub.games.flatMap((g) => g.winners ?? []).find(() => true) ?? null;
        const from = hub.games.find((g) => g.showId) ?? hub.games[0];
        if (!from) return;
        const mine = { userId: ALEX, name: "zt_nd_alex" };
        hub.games = [
          ...names.map((name, i) => ({ ...from, leagueId: `${from.leagueId.slice(0, -1)}${i}`, seasonId: CROWN, name, life: "end", archived: false, ended: true, won: true, chip: "1st", line: "You won", winners: [mine], showId: "zt-crown" })),
          ...hub.games.filter((g) => g.seasonId !== CROWN),
        ];
        crowned++;
        return me;
      };
      await page.route(/\/api\/(screen|couches\/[^/]+\/hub)/, async (route) => {
        const r = await route.fetch();
        const text = await r.text();
        let body = null;
        try {
          body = JSON.parse(text);
        } catch {
          return route.fulfill({ response: r, body: text });
        }
        const walk = (x, depth = 0) => {
          if (!x || typeof x !== "object" || depth > 6) return;
          if (Array.isArray(x.games) && Array.isArray(x.feed ?? x.items ?? x.games) && x.games.some((g) => g && typeof g === "object" && "leagueId" in g && "through" in g && "life" in g)) crown(x);
          else for (const v of Object.values(x)) walk(v, depth + 1);
        };
        walk(body);
        return route.fulfill({ response: r, body: JSON.stringify(body) });
      });
      await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
      await page.locator("[data-scores-strip]").waitFor({ timeout: 60_000 }).catch(() => {});
      const read = () =>
        page.evaluate(() => {
          const reel = document.querySelector("[data-scores-reel]");
          if (!reel) return null;
          const box = reel.getBoundingClientRect();
          const bugs = [...reel.querySelectorAll("[data-bug]")];
          const first = bugs.find((b) => b.getBoundingClientRect().right > box.left + 40);
          return { left: Math.round(reel.scrollLeft), order: bugs.map((b) => `${b.getAttribute("data-bug")}${b.querySelector("[data-bug-live]") || b.hasAttribute("data-bug-live") ? ":live" : ""}`), first: first?.getAttribute("data-bug") ?? null };
        });
      const early = await read();
      await sleep(LATE + 3500);
      const late = await read();
      await shot(page, "home");
      await shot(page, "home-whole", true);
      console.log("      ", JSON.stringify({ early, late, asked: asked.length }));
      check(late?.first === live && late.left <= 2, "the game on now is the first one you see, after its results land late", late);
      // Touched, it stays where you put it.
      await page.locator("[data-scores-reel]").evaluate((r) => (r.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })), (r.scrollLeft = 220)));
      await sleep(700);
      check(((await read())?.left ?? 0) > 100, "once you've swiped it, it stays there", await read());

      const plate = page.locator("[data-champion]");
      check((await plate.count()) === 1, `the season's end card is up (its games written in ${crowned} time${crowned === 1 ? "" : "s"})`);
      if (await plate.count()) {
        const said = await plate.evaluate((p) => ({ title: p.querySelector("[data-champion-title]")?.textContent, rows: [...p.querySelectorAll("[data-champion-line]")].map((x) => x.innerText.replace(/\s+/g, " ")), box: p.getBoundingClientRect().toJSON() }));
        console.log("      ", JSON.stringify(said));
        check(/and 2 more/i.test(said.title ?? ""), "its title counts every win", said.title);
        // The redesign's card (lane 7 part 13): a row is its game's name and how it was won, where production's stand-in said "You won".
        check(said.rows.length === 3 && names.every((n, i) => said.rows[i].startsWith(`${n} `) && said.rows[i].length > n.length + 1), "a row a game, each with how it was won", said.rows);
        await plate.screenshot({ path: path.join(OUT, "champion.png") });
      }
      for (const [a, b] of await overlapsIn(page, H)) check(false, `nothing over anything on Home: "${a}" on "${b}"`);
    }
  } finally {
    for (const c of shut) await c().catch(() => {});
    await w.down({ keep: args.includes("--keep") });
    if (!args.includes("--keep")) await fixture.down(pool).catch((e) => console.log(`      fixture down: ${e.message}`));
    await pool.end().catch(() => {});
  }
  console.log(failures ? `\n${failures} failed` : "\nall ok");
  process.exit(failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
