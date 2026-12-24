// Dev-only test bank: a walk of Start a game for one matchup at 390 (PLAN-e2e-games.md row 28, "One matchup, made your way"), shot
// level by level, so a design round sees where each of the user's games can or can't be said: who you pick from (the two teams, one
// team), which positions, what scores (fantasy points, or one stat: touchdowns, yards). Read-only on the app's side: it opens sheets
// and levels and never taps Start.
//
//   node scripts/dev-test/e2e-play.js explore --mark=made --base=matchup --name=matchup-couch-own --seats=5 --base-url=http://localhost:3131
//   node scripts/dev-test/matchup-walk.js --league=football/zt-e2e-matchup-couch-own --event=401772795 --user=zt_e2e_s5_maker
//        --couch=<couch id explore printed> [--base-url=http://localhost:3131] [--out=.ui-atlas/e2e/matchup-walk]
//   node scripts/dev-test/e2e-play.js explore --done …
//
// Each step is tried on its own: a level that isn't there is written down (walk.json `missing`), never faked. Shots are
// <n>-<step>.jpg (first view) and -full.jpg (the whole sheet). zt accounts only (the explored run's).
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const path = require("path");
const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const BASE = opt("base-url", "http://localhost:3131");
process.env.BASE = BASE;
const LEAGUE = opt("league");
const EVENT = opt("event", "401772795");
const USER = opt("user");
const COUCH = opt("couch");
const OUT = path.resolve(opt("out", ".ui-atlas/e2e/matchup-walk"));
if (!LEAGUE || !/^[a-z]+\/zt-/.test(LEAGUE) || !USER || !/^zt_/.test(USER)) throw new Error("--league=<a zt league> --user=<a zt account> --couch=<id>");
const E2E = require("./e2e-create");
const Tab = require("./league-tab");

async function main() {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  const { open } = require("./browser");
  const b = await open({ user: USER, pass: "zt-pass-12345", width: 390, height: 844, motion: "off", keep: true });
  const p = b.page;
  const walk = { steps: [], missing: [] };
  let n = 0;
  const shoot = async (name, whole = true) => {
    n++;
    await E2E.shot(p, path.join(OUT, `${String(n).padStart(2, "0")}-${name}.jpg`));
    if (whole) await E2E.shot(p, path.join(OUT, `${String(n).padStart(2, "0")}-${name}-full.jpg`), { whole: true });
    walk.steps.push(name);
  };
  const step = async (name, fn) => {
    try {
      await fn();
    } catch (e) {
      walk.missing.push({ step: name, why: String(e.message).split("\n")[0] });
      await shoot(`x-${name}`, false).catch(() => {});
    }
  };
  const gamesTab = async () => {
    await p.goto(`${BASE}/home`, { waitUntil: "domcontentloaded" });
    if (COUCH) await p.evaluate((id) => localStorage.setItem("gys.couch", id), COUCH);
    await p.goto(`${BASE}/league/${LEAGUE}/games`, { waitUntil: "domcontentloaded" });
    await p.locator("[data-league-games-tab]:not([data-loading])").waitFor({ timeout: 90000 });
  };
  /** Start a game on this one, on that kind; or the matchup's own Make a game. */
  const tile = async (key) => {
    await gamesTab();
    if (key !== "make") await Tab.start(p, { event: EVENT, kind: key });
    else {
      await p.goto(`${BASE}/league/${LEAGUE}/game/${EVENT}`, { waitUntil: "domcontentloaded" });
      await p.locator("[data-make-door]").first().click({ timeout: 60000 });
    }
    await p.locator('[data-gallery="base"]:visible, [role=dialog]:visible').first().waitFor({ timeout: 30000 });
    await p.waitForTimeout(1500);
  };
  // 1. The Game-night draft as it opens: who it drafts from, the team, who scores, the points.
  await step("draft", async () => {
    await tile("sp-game-draft");
    await p.locator('[data-gallery="base"]').waitFor({ timeout: 20000 });
    await shoot("draft");
  });
  // 2. Who's in the pool (More rules): its choices, then "A team's players" and "A position" as chosen.
  for (const [v, name] of [["", "pool"], ["teams", "pool-team"], ["positions", "pool-position"]])
    await step(name, async () => {
      await E2E.openRow(p, "pool");
      if (v) await E2E.tap(p, `[data-gallery-option="where-${v}"], [data-seg="where"] [data-value="${v}"]`, `Pick from › ${v}`).catch(async () => p.getByRole("button", { name: v === "teams" ? /a team's players/i : /a position/i }).first().click());
      await p.waitForTimeout(600);
      await shoot(name);
      await E2E.toBase(p);
    });
  // 3. Who scores: "You choose who plays" (a lineup: are there positions to set?).
  await step("who-plays", async () => {
    await p.getByRole("button", { name: /you choose who plays/i }).first().click();
    await p.waitForTimeout(800);
    await shoot("who-plays");
  });
  // 4. The points: every stat that scores opened (where touchdowns and yards sit).
  await step("all-stats", async () => {
    await tile("sp-game-draft");
    const all = p.getByRole("button", { name: /all \d+ score/i }).first();
    await all.click();
    await p.waitForTimeout(600);
    await shoot("all-stats");
  });
  // 5. More on it › a pool: What counts (touchdowns? yards?), Players each, How you pick.
  await step("more-on-it", async () => {
    await tile("make");
    await shoot("more-on-it");
  });
  await step("make-pool", async () => {
    const pool = p.locator('[data-make-square*="pool"], [data-make="pool"]').first();
    if (await pool.count()) await pool.click();
    else await p.getByRole("button", { name: /pool/i }).first().click();
    await p.waitForTimeout(1000);
    await shoot("make-pool");
  });
  await step("make-stat", async () => {
    await p.locator('[data-make-stat]').first().click();
    await p.waitForTimeout(600);
    await shoot("make-stat");
  });
  fs.writeFileSync(path.join(OUT, "walk.json"), JSON.stringify(walk, null, 1));
  console.log(`walked ${walk.steps.length} levels into ${OUT}; missing: ${walk.missing.map((m) => `${m.step} (${m.why})`).join("; ") || "none"}`);
  await b.close();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
