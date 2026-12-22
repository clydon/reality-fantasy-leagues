// Dev-only check of a game's Players sheet through its start, the page left open: a real game replayed as starting in a minute and a half
// (espn-start.js). Before it: who's expected to start (football), or everyone by position. After it, without a reload: who started, how
// long that took, and the same once the page's opened again. A shot of each.
//
//   BASE=http://localhost:3035 node scripts/dev-test/check-players-start.js --game=football/nfl:401873139:17 [--game=basketball/nba:401910160:5 ...]
//       [--wait=240 (seconds after the start)] [--list=20 (football's list is out so long after it)] [--out=.ui-atlas/players-start]
// Needs a dev server (BASE), ESPN to ask, and new-fixture.js up on its database. Prints PASS/FAIL.
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, api } = require("./browser");
const fixture = require("./new-fixture");
const espnStart = require("./espn-start");
const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const OUT = path.resolve(opt("out", ".ui-atlas/players-start"));
const WAIT = Number(opt("wait", "240")) * 1000;
const STARTED = /^(Starters|Batting order)/;
const who = { user: fixture.username("alex"), pass: fixture.PASSWORD };
let failures = 0;
const check = (ok, what, more = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${more ? `  (${more})` : ""}`);
  if (!ok) failures++;
};

async function through(league, event, team) {
  // What a stand-in answered before (the run before's list of who started).
  const db = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  await db.query("DELETE FROM sports_cache WHERE key LIKE 'zt-standin:%'");
  await db.end();
  const w = await espnStart.start({ league, event, listMs: Number(opt("list", "20")) * 1000 });
  const { page, errors, close } = await open({ ...who, headers: w.headers });
  const me = await api({ ...who, headers: w.headers });
  const name = league.split("/")[1];
  const go = async () => {
    await page.goto(`${process.env.BASE}/league/${league}/game/${event}`, { waitUntil: "domcontentloaded", timeout: 120_000 });
    await page.waitForSelector("[data-stats-doors]", { timeout: 60_000 });
    await page.waitForTimeout(1500);
    await page.locator(`[data-stats-roster="${team}"]`).click();
    await page.waitForSelector("[data-team-sheet] [data-team-player]", { timeout: 20_000 });
  };
  const sheet = () =>
    page.evaluate(() => {
      const b = document.querySelector("[data-team-sheet]");
      const g = b?.querySelector("[data-team-group]");
      return b ? { line: b.closest("[role=dialog]").querySelector(".type-sub")?.textContent ?? "", first: g?.querySelector("h3").textContent ?? "", n: g?.querySelectorAll("[data-team-player]").length ?? 0 } : { line: "", first: "", n: 0 };
    });
  const id = (home) => w.sides.find((s) => s.home === home).id;
  const read = async () => (await me.call("GET", `/api/sports/matchup?league=${encodeURIComponent(league)}&event=${event}&away=${id(false)}&home=${id(true)}`)).body;
  const asks = [];
  page.on("response", async (r) => {
    if (r.url().includes("/api/sports/matchup?")) asks.push(`${Math.round((Date.now() - w.startsAt) / 1000)} s ${(await r.json().catch(() => ({}))).lineups ?? "nothing due"}`);
  });
  try {
    await me.call("DELETE", "/api/sports/shown", { league, event });
    await go();
    const before = await sheet();
    console.log(`\n${name}: ${Math.round((w.startsAt - Date.now()) / 1000)} s before the start: ${JSON.stringify(before)}, ${(await read()).lineups ?? "nothing due"}`);
    await page.screenshot({ path: path.join(OUT, `${name}-1-before.png`) });
    check(!STARTED.test(before.first), `${name}: nobody has started yet`, before.first);
    let s = before;
    while (Date.now() < w.startsAt + WAIT && !STARTED.test((s = await sheet()).first)) await page.waitForTimeout(3000);
    check(STARTED.test(s.first), `${name}: the sheet left open says who started`, `${Math.round((Date.now() - w.startsAt) / 1000)} s after the start: ${JSON.stringify(s)}`);
    console.log(`       the page asked, from the start: ${asks.join(", ")}`);
    await page.screenshot({ path: path.join(OUT, `${name}-2-after.png`) });
    await go();
    s = await sheet();
    check(STARTED.test(s.first), `${name}: opened again`, `${JSON.stringify(s)}, ${(await read()).lineups ?? "nothing due"}`);
    await page.screenshot({ path: path.join(OUT, `${name}-3-again.png`) });
    check(!errors.length, `${name}: no errors in the page`, errors.slice(0, 2).join(" | ").slice(0, 300));
  } catch (e) {
    check(false, name, String(e.message).slice(0, 300));
    await page.screenshot({ path: path.join(OUT, `${name}-failed.png`) }).catch(() => {});
  } finally {
    await close();
    await w.close();
  }
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  for (const g of args.filter((a) => a.startsWith("--game="))) await through(...g.slice(7).split(":"));
  console.log(failures ? `\n${failures} failed` : "\nall passed");
  process.exitCode = failures ? 1 : 0;
})();
