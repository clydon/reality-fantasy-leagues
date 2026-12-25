/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
// Dev-only browser check of a show's Games tab, one card a game (docs/design-round/tonight-a2/games-shape.md; before it the launcher's,
// docs/PLAN-start-a-game-redo.md B3), its finished games' page, Tonight's night and Again, on short-games-fixture.js's busy season at a
// phone's width:
//   alex (caught up, Episode 20 next): the Games tab opens on Episode 20's three one-episode games (each with its answer), then the
//     season's games a card each, Episode 19's results, Start a game and the row for who's won here; the season's own page (57 one-episode
//     games as one, whose the most were, then each); one of them opens the finished game's page (read by itself: the
//     running read doesn't carry it); Tonight has no game cards; nothing wider than the screen.
//   sam (two behind): the one-episode games waiting on a reveal are one row, nothing past their mark (the season's page ends at 17).
//   --no-next run (the next episode with no games yet): Again on the tab's results (one button a kind) and on the newest game's page.
//
//   node scripts/lane.js dev   (or npm run dev; BASE from .env.local)
//   node scripts/dev-test/check-whats-on.js [--width=390] [--keep]
//
// Brings the fixture up and takes it down twice (with and without the next episode's games); zt-nd rows only; refuses a non-local
// database. Shares new-fixture's zt_nd_ couch: never run beside another check on it.
require("dotenv").config({ path: ".env.local", quiet: true });
const { Pool } = require("pg");
const { open } = require("./browser");
const shortGames = require("./short-games-fixture");
const fixture = require("./new-fixture");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-whats-on runs against a local database only");
const args = process.argv.slice(2);
const W = Number((args.find((a) => a.startsWith("--width=")) || "--width=390").split("=")[1]);
const KEEP = args.includes("--keep");

let failed = 0;
const check = (ok, what, more) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}`);
  if (!ok) {
    failed++;
    if (more) console.log(`      ${more}`);
  }
};
const count = (page, sel) => page.locator(sel).count();
const text = (page, sel) => page.locator(sel).first().innerText().catch(() => "");
const wide = (page) => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);

async function as(who, go, fn) {
  // (A built server lets three sign in every ten seconds.)
  const phone = () => open({ user: fixture.username(who), pass: fixture.PASSWORD, width: W, height: 844, motion: "reduce" });
  const b = await phone().catch((e) => (/429/.test(e.message) ? new Promise((r) => setTimeout(r, 11_000)).then(phone) : Promise.reject(e)));
  try {
    await b.page.goto(b.BASE + go, { waitUntil: "networkidle", timeout: 90000 });
    await fn(b.page);
    if (b.errors.length) check(false, `${who} · no page errors`, b.errors.slice(0, 3).join(" | "));
  } catch (e) {
    check(false, `${who} · ${go}`, e.message.split("\n")[0]);
  } finally {
    await b.close();
  }
}

async function main() {
  const pool = new Pool({ connectionString: DB });
  try {
    const fx = await shortGames.up(pool, { open: true });
    const S = fx.seasonId;
    await as("alex", `/show/${S}/games`, async (p) => {
      await p.locator("[data-whats-on]").waitFor({ timeout: 45000 });
      await p.locator("[data-finished]").waitFor({ timeout: 30000 });
      const lines = '[data-our-game], [data-own-game], [data-on]';
      check((await p.locator('[data-on-group="night"]').locator(lines).count()) === 3, "alex · Episode 20's three one-episode games are under What's on");
      check(/20/.test(await text(p, '[data-on-group="night"]')), "alex · under their episode's name", await text(p, '[data-on-group="night"]'));
      check((await count(p, '[data-strip="due"] button')) >= 1, "alex · what's due stands over it, once");
      check((await count(p, "[data-start-a-game]")) === 1, "alex · one Start a game");
      check((await p.locator('[data-on-group="season"]').locator(lines).count()) === 3, "alex · the three season games, a line each");
      check((await count(p, "[data-doing-row][data-you] [data-doing-cell]")) === 3, "alex · and a place in each of them in the table");
      const once = await p.locator(lines).evaluateAll((xs) => xs.map((x) => x.dataset.ourGame ?? x.dataset.ownGame ?? x.dataset.on));
      check(new Set(once).size === once.length, "alex · no game is on the tab twice", once.join(" "));
      // (Everybody's answers are different every run, since they go by the games' own ids: all three can end level.)
      const results = await p.locator('[data-on-group="ended"]').locator(lines).allInnerTexts();
      const ended = results.length;
      check(ended >= 2 && results.every((t) => /\bwon\b|\btied\b|a tie|nobody scored/i.test(t)), "alex · Episode 19's one-episode games, and who won each", results.join(" | "));
      const door = await text(p, "[data-finished]");
      check(Number(/(\d+) finished games/.exec(door)?.[1]) + ended === 57, "alex · the row counts the rest of the 57 finished games", `${door}, and ${ended} over it`);
      check(!(await wide(p)), "alex · the tab fits the screen");
      // The season opens on its name and picture, which the tab has; its numbers are the couch's read, asked for once, however slow that is.
      let asked = 0;
      await p.route("**/api/couches/*/hub*", async (r) => {
        asked++;
        await new Promise((f) => setTimeout(f, 1500));
        await r.continue().catch(() => {});
      });
      await p.locator("[data-finished]").click();
      await p.waitForTimeout(450);
      const at = await p.evaluate(() => {
        // (The ones that are shut are in the document too.)
        const page = [...document.querySelectorAll('[role="dialog"]')].filter((d) => d.getAttribute("aria-hidden") !== "true" && d.getBoundingClientRect().width).pop();
        return { name: page?.querySelector("h1")?.innerText ?? "", waits: !!page?.querySelector('[aria-busy="true"]'), done: !!page?.querySelector("[data-season-page]") };
      });
      check(/\S/.test(at.name) && at.waits !== at.done, "alex · the season's name is up at once, over its games or what stands in for them", JSON.stringify(at));
      await p.locator("[data-season-page] [data-run]").waitFor({ timeout: 30000 });
      await p.waitForTimeout(600);
      check(asked <= 1, "alex · and the couch's read is asked for once at most", `${asked} times`);
      await p.unroute("**/api/couches/*/hub*");
      check(/won the most[\s\S]*of 57 games/i.test(await text(p, "[data-run]")), "alex · one-episode games are one thing: whose the most were, of 57", (await text(p, "[data-run]")).slice(0, 200));
      const each = await p.locator("[data-run-game]").allInnerTexts();
      check(each.length === 6 && each.every((x) => !/\[object|undefined|null/.test(x) && /won/i.test(x)), "alex · then the last six, each saying who won it", each.slice(0, 4).join(" | "));
      check((await p.locator("[data-run-game]").first().getAttribute("data-run-game")) === "Episode 19", "alex · the newest is Episode 19's", await p.locator("[data-run-game]").first().getAttribute("data-run-game"));
      await p.locator("[data-run-all]").click();
      check((await count(p, "[data-run-game]")) === 57, "alex · and all 57 a tap away");
      check(!(await wide(p)), "alex · the season's page fits the screen");
      await p.locator("[data-run-game]").first().click();
      await p.locator("[data-game-page]").waitFor({ timeout: 30000 });
      check((await count(p, "[data-game-page]")) === 1, "alex · a finished game's page opens from it (read by itself)");
      check(!(await count(p, "[data-strip-ep]")), "alex · a one-episode game's page has no week by week");
    });
    await as("alex", `/show/${S}`, async (p) => {
      await p.locator("[data-a2-answer] h1").waitFor({ timeout: 45000 });
      check((await count(p, "[data-game-card], [data-night-card], [data-night-quick]")) === 0, "alex · Tonight has no game cards (they're the Games tab's)");
    });
    await as("sam", `/show/${S}/games`, async (p) => {
      await p.locator("[data-whats-on]").waitFor({ timeout: 45000 });
      await p.locator("[data-finished]").waitFor({ timeout: 30000 });
      check(/17/.test(await text(p, '[data-on-group="ended"]')), "sam · the results on the tab are Episode 17's", await text(p, '[data-on-group="ended"]'));
      check(!/won/i.test(await text(p, '[data-on-group="night"]')), "sam · the games on Episodes 18 and 19 say nothing of how they went", await text(p, '[data-on-group="night"]'));
      await p.locator("[data-finished]").click();
      await p.locator("[data-run-game]").first().waitFor({ timeout: 30000 });
      check((await p.locator("[data-run-game]").first().getAttribute("data-run-game")) === "Episode 17", "sam · the season's page ends at Episode 17", await p.locator("[data-run-game]").first().getAttribute("data-run-game"));
    });
    await shortGames.down(pool);

    const fx2 = await shortGames.up(pool, { open: true, next: false });
    const S2 = fx2.seasonId;
    const newest = fx2.games.filter((g) => g.episode === 19)[0];
    await as("alex", `/show/${S2}/game/${newest.leagueId}`, async (p) => {
      await p.locator("[data-game-page]").waitFor({ timeout: 45000 });
      check((await count(p, `[data-again="${newest.leagueId}"]`)) === 1, "alex · Again on the newest finished game's page");
    });
  } finally {
    if (!KEEP) await shortGames.down(pool);
    await pool.end();
  }
  console.log(failed ? `\n${failed} FAILED` : "\nALL PASS");
  process.exitCode = failed ? 1 : 0;
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
