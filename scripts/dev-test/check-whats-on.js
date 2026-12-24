// Dev-only browser check of a show's Games tab, one card a game (docs/design-round/tonight-a2/games-shape.md; before it the launcher's,
// docs/PLAN-start-a-game-redo.md B3), its finished games' page, Tonight's night and Again, on short-games-fixture.js's busy season at a
// phone's width:
//   alex (caught up, Episode 20 next): the Games tab opens on Episode 20's three one-episode games (each with its answer), then the
//     season's games a card each, Episode 19's results, Start a game and the record row; the finished games' page (record,
//     kinds, an episode a section, the next page by its button); a result row opens the finished game's page (read by itself: the
//     running read doesn't carry it); Tonight has no game cards; nothing wider than the screen.
//   sam (two behind): the one-episode games waiting on a reveal are one row, nothing past their mark (the archive starts at 17).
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
  const b = await open({ user: fixture.username(who), pass: fixture.PASSWORD, width: W, height: 844, motion: "reduce" });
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
      await p.locator("[data-games-record]").waitFor({ timeout: 30000 });
      check((await count(p, "[data-games-season] [data-night-row]")) === 3, "alex · Episode 20's three one-episode games are in Your games");
      check((await count(p, "[data-games-season] [data-night-move]")) === 3, "alex · each with its answer a tap away");
      // What's due leads, in the strip's own order (games-due-spec.md); past five games the rest are behind a row.
      const asked = (await text(p, "[data-strip-title]")).split(" · ")[0].trim();
      const leads = (await text(p, "[data-games-season] > *")).replace(/\s+/g, " ");
      check(!!asked && leads.startsWith(asked), "alex · and the game the strip asks about leads it", `${asked} | ${leads.slice(0, 60)}`);
      if (await count(p, "[data-games-fold]")) await p.locator("[data-games-fold]").click();
      check((await count(p, '[data-start-row="start"]')) === 1, "alex · one Start a game");
      check((await count(p, "[data-games-season] [data-game-card]")) === 3, "alex · the three season games, a card each");
      check((await count(p, "[data-game-card]")) === 3, "alex · no game has two cards on the tab");
      check((await count(p, "[data-game-card] .bg-chyron")) === 0, "alex · no yellow on a card (the strip's)");
      check((await count(p, "[data-night-results] [data-night-quick]")) >= 2, "alex · Episode 19's one-episode games, led by who won");
      const door = await text(p, "[data-games-record]");
      check(/57\s*Finished games/.test(door), "alex · the record row counts 57 finished games", door);
      check(!(await wide(p)), "alex · the tab fits the screen");
      await p.locator("[data-archive-open]").click();
      await p.locator("[data-archive] [data-record]").waitFor({ timeout: 30000 });
      check(/of 57|57 finished/i.test(await text(p, "[data-archive-lead]")), "alex · how many of the 57 are won leads the page", await text(p, "[data-archive-lead]"));
      check((await count(p, "[data-archive-winners] [data-winner]")) === 4, "alex · then who on the couch has won how many, all four");
      await p.locator("[data-record-fold]").click();
      check((await count(p, "[data-record-person]")) === 3, "alex · a split bar for each of the three others");
      await p.locator("[data-archive-filter]").click();
      check((await count(p, "[data-archive-kinds] button")) === 4, "alex · one word opens All and the three kinds");
      const lines = await p.locator("[data-archive] [data-result-row] b.type-row").allInnerTexts();
      check(lines.length > 0 && lines.every((x) => !/\[object|undefined|null/.test(x)) && lines.some((x) => / won by \d/.test(x)), "alex · each says who won it, and by how much", lines.slice(0, 4).join(" | "));
      const first = await p.locator("[data-archive-ep]").first().getAttribute("data-archive-ep");
      const eps = await count(p, "[data-archive-ep]");
      check(first === "19", "alex · the archive's newest episode is 19", first);
      await p.locator("[data-archive-more]").click();
      await p.waitForFunction((n) => document.querySelectorAll("[data-archive-ep]").length > n, eps, { timeout: 30000 }).catch(() => {});
      check((await count(p, "[data-archive-ep]")) > eps, "alex · the next page comes under it");
      check(!(await wide(p)), "alex · the archive fits the screen");
      await p.locator("[data-archive] [data-result-row]").first().click();
      await p.locator("[data-game-page]").waitFor({ timeout: 30000 });
      check((await count(p, "[data-game-page]")) === 1, "alex · a finished game's page opens from the archive (read by itself)");
      check(!(await count(p, "[data-strip-ep]")), "alex · a one-episode game's page has no week by week");
    });
    await as("alex", `/show/${S}`, async (p) => {
      await p.locator("[data-a2-answer] h1").waitFor({ timeout: 45000 });
      check((await count(p, "[data-game-card], [data-night-card], [data-night-quick]")) === 0, "alex · Tonight has no game cards (they're the Games tab's)");
    });
    await as("sam", `/show/${S}/games`, async (p) => {
      await p.locator("[data-whats-on]").waitFor({ timeout: 45000 });
      await p.locator("[data-games-record]").waitFor({ timeout: 30000 });
      check(/reveal Eps 18 and 19/.test(await text(p, "[data-games-waiting]")), "sam · the games waiting on Episodes 18 and 19 are one row", await text(p, "[data-games-waiting]"));
      check((await p.locator("[data-night-results]").getAttribute("data-night-results").catch(() => null)) === "17", "sam · the results on the tab are Episode 17's");
      await p.locator("[data-archive-open]").click();
      await p.locator("[data-archive-ep]").first().waitFor({ timeout: 30000 });
      check((await p.locator("[data-archive-ep]").first().getAttribute("data-archive-ep")) === "17", "sam · the archive starts at Episode 17");
    });
    await shortGames.down(pool);

    const fx2 = await shortGames.up(pool, { open: true, next: false });
    const S2 = fx2.seasonId;
    const newest = fx2.games.filter((g) => g.episode === 19)[0];
    await as("alex", `/show/${S2}/games`, async (p) => {
      await p.locator("[data-again-line]").waitFor({ timeout: 45000 });
      check((await count(p, "[data-again-line] [data-again]")) === 3, "alex, no Episode 20 games yet · Again for each of Episode 19's three");
      check(/Again for Episode 20/.test(await text(p, "[data-again-line]")), "alex · Again names Episode 20");
    });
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
