// Dev-only: a squares game's take move through the page (lane 6 S5: src/new/sports/squares.tsx), on the redesign world's --squares
// (redesign-map-world.js: Cowboys at Giants still to come, alex with no squares). As alex at 390: the Games sheet's row asks "Take
// your squares"; on the game's page, a tap on a taken square says whose; tap three open squares, Take; the board shows them as his and the row's move is gone; a square
// someone holds can't be tapped; then they're given back (the route, as Undo does) so the world is as it was.
//
//   BASE=http://localhost:3028 node scripts/dev-test/check-squares.js [--world=.ui-atlas/redesign-map/world.json] [--who=alex]
//
// Needs redesign-map-world.js up with --squares (its stand-in ESPN running) and the app at BASE. zt people only.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const { open, api } = require("./browser");

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;
const W = JSON.parse(fs.readFileSync(arg("world", ".ui-atlas/redesign-map/world.json"), "utf8"));
const WHO = arg("who", "alex");
const fails = [];
const check = (ok, what) => (ok ? console.log(`ok   ${what}`) : (fails.push(what), console.log(`FAIL ${what}`)));

(async () => {
  const g = W.games.squaresCG;
  if (!g) throw new Error("the world has no Squares on Cowboys at Giants: bring it up with --squares");
  const user = `zt_nd_${WHO}`;
  const me = await api({ user, pass: W.password, headers: W.headers });
  const view = async () => (await me.call("GET", `/api/seasons/${g.seasonId}/games?only=${g.leagueId}`)).body.games[0];
  const before = await view();
  if (before.squares.mine.length) await me.call("PUT", `/api/leagues/${g.leagueId}/squares`, { playerId: before.playerId, cells: [] });
  const { page, close } = await open({ user, pass: W.password, width: 390, height: 844, headers: W.headers });
  try {
    // The Games sheet's row: the move.
    await page.goto(`${process.env.BASE || "http://localhost:3000"}/home`, { waitUntil: "networkidle" });
    await page.locator("[data-top-start]").first().click();
    await page.waitForTimeout(2500);
    const sheet = await page.locator("body").innerText();
    check(/Take your squares/.test(sheet), "the Games sheet asks for squares");

    await page.goto(`${process.env.BASE || "http://localhost:3000"}/show/${g.seasonId}/game/${g.leagueId}`, { waitUntil: "networkidle" });
    await page.locator("[data-squares-grid]").waitFor({ timeout: 20000 });
    check((await page.locator("[data-squares-lead]").innerText()) === "Take your squares", "the board's lead asks");
    const free = page.locator('[data-squares-grid] button[data-cell]:not([data-taken]):not([data-mine])');
    const taken = page.locator('[data-squares-grid] button[data-cell][data-taken]');
    check((await taken.count()) === 66, `66 squares held by others can't be taken (${await taken.count()})`);
    // A tap on one answers whose it is, and takes nothing.
    await taken.first().click();
    await page.waitForTimeout(400);
    check(/'s square/.test(await page.locator("body").innerText()), "a tap on a taken square says whose");
    const cells = [];
    for (let i = 0; i < 3; i++) {
      const b = free.nth(i * 3);
      cells.push(Number(await b.getAttribute("data-cell")));
      await b.click();
    }
    check(/Take 3 squares/.test(await page.locator("[data-squares-take] button").innerText()), "the button counts them");
    await page.locator("[data-squares-take] button").click();
    await page.waitForTimeout(2500);
    const after = await view();
    check(JSON.stringify(after.squares.mine) === JSON.stringify(cells.sort((a, b) => a - b)), `the route kept them (${after.squares.mine})`);
    check((await page.locator("[data-squares-lead]").innerText()) === "You have 3 squares", "the lead says so");
    check((await page.locator("[data-squares-grid] [data-mine]").count()) === 3, "the board lights them");
  } finally {
    await me.call("PUT", `/api/leagues/${g.leagueId}/squares`, { playerId: before.playerId, cells: before.squares.mine });
    await close();
  }
  console.log(fails.length ? `${fails.length} failed` : "all passed");
  process.exit(fails.length ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
