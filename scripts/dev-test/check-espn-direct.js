// Dev-only: a live game while ESPN refuses our server and answers the phone (src/lib/sports/direct.ts; 2026-12-21), in a browser at 390.
// Needs a sports-cats-live.js world up with its game on (its stand-in ESPN in world.json's x-gys-sports), Ann shown everything and Bo not:
//
//   BASE=http://localhost:3028 node scripts/dev-test/sports-cats-world.js up --games=season --recent=30 --shown=ann
//   node scripts/dev-test/sports-cats-live.js up --game=season        (runs until stopped)
//   BASE=http://localhost:3028 node scripts/dev-test/check-espn-direct.js [--out=.ui-atlas/espn-direct]
//
// A front before the stand-in answers our server (its User-Agent, GameYourShow) 403 and anyone else as the stand-in does; the phone's
// own asks of site.api.espn.com and site.web.api.espn.com are routed to it (nothing reaches ESPN). Checks: the game's page and the
// watch along say the game (score, plays, stats), the phone asked ESPN's page no oftener than every 15 s, nothing it read went to the
// server, Bo's page (scores held) says no score, and with the server answered again the phone never asks ESPN.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const http = require("http");
const path = require("path");
const { open } = require("./browser");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;
const OUT = arg("out", ".ui-atlas/espn-direct");
const w = JSON.parse(fs.readFileSync(arg("world", ".ui-atlas/sports-cats/world.json"), "utf8"));
const g = w.games[arg("game", "season")];
const standIn = w.headers["x-gys-sports"];
let failed = 0;
const check = (ok, words) => (ok || failed++, console.log(`${ok ? "ok  " : "FAIL"} ${words}`));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  let refuse = true;
  let refusals = 0;
  const front = http.createServer(async (q, s) => {
    if (refuse && /GameYourShow/.test(q.headers["user-agent"] ?? "")) return refusals++, s.writeHead(403), s.end("Access Denied");
    const r = await fetch(standIn + q.url);
    s.writeHead(r.status, { "content-type": "application/json", "access-control-allow-origin": "*" });
    s.end(await r.text());
  });
  await new Promise((r) => front.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${front.address().port}`;
  const look = async (who, run) => {
    const b = await open({ user: g.users[who], pass: w.password, headers: { ...w.headers, "x-gys-sports": url } });
    const asked = [];
    const sent = [];
    await b.page.route(/^https:\/\/site\.(web\.)?api\.espn\.com\//, async (route) => {
      const u = new URL(route.request().url());
      asked.push({ at: Date.now(), url: u.href });
      const r = await fetch(url + u.pathname + u.search, { headers: { "user-agent": "phone" } });
      await route.fulfill({ status: r.status, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "content-type": "application/json" }, body: await r.text() });
    });
    b.page.on("request", (q) => q.method() !== "GET" && q.url().startsWith(b.BASE) && sent.push(q.postData() ?? ""));
    try {
      await run(b.page, asked, sent, b.BASE);
    } catch (e) {
      await b.page.screenshot({ path: path.join(OUT, "failed.png") }).catch(() => {});
      console.log(who, b.page.url(), (await text(b.page)).slice(0, 600), b.errors.slice(0, 8), asked.map((a) => a.url));
      throw e;
    } finally {
      await b.close();
    }
  };
  const game = `/league/${g.league}/game/${g.event}`;
  const text = (p) => p.locator("body").evaluate((b) => b.innerText + b.textContent);
  const summaries = (asked) => asked.filter((a) => /\/summary\?/.test(a.url));

  await look("ann", async (p, asked, sent, BASE) => {
    await p.goto(BASE + game);
    await p.locator("[data-matchup-watch]").first().waitFor({ timeout: 60_000 });
    await p.waitForTimeout(3000);
    const page = await text(p);
    check(refusals > 0, `the server was refused (${refusals} asks)`);
    check(/17/.test(page) && /23/.test(page) && !/isn.t loading|isn.t on the schedule/.test(page), "the game's page says its score, 17–23");
    await p.screenshot({ path: path.join(OUT, "page.png") });
    await p.locator("[data-matchup-watch]").first().click();
    await p.waitForTimeout(2500);
    const other = p.locator('[data-watch-other="live"]').first();
    if (await other.count()) await other.click();
    await p.waitForTimeout(800);
    const show = p.locator("[data-watch-show]").first();
    if (await show.count()) await show.click();
    await p.waitForTimeout(35_000);
    const live = await text(p);
    check(/Plays/.test(live) && /17/.test(live) && /23/.test(live), "the watch along is on: its score and plays");
    await p.screenshot({ path: path.join(OUT, "live.png") });
    await p.getByRole("button", { name: /^Stats/ }).or(p.getByText(/^Stats$/)).first().click();
    await p.waitForTimeout(2000);
    await p.screenshot({ path: path.join(OUT, "stats.png") });
    check(/leaders so far/i.test(await text(p)) && /yds/.test(await text(p)), "its stats");
    const s = summaries(asked);
    const gaps = s.slice(1).map((a, i) => a.at - s[i].at);
    check(s.length >= 3 && Math.min(...gaps) >= 14_900, `the phone asked ESPN ${s.length} times, at least 15 s apart (${gaps.map((x) => (x / 1000).toFixed(1)).join(", ")})`);
    check(!sent.some((x) => /boxscore|drives|header/.test(x)), `nothing it read was sent to the server (${sent.length} writes)`);
  });
  await look("bo", async (p, asked, _, BASE) => {
    await p.goto(BASE + game);
    await p.locator("[data-matchup-screen]").first().waitFor({ timeout: 60_000 });
    await p.waitForTimeout(6000);
    const page = await text(p);
    check(summaries(asked).length > 0 && /hidden/i.test(page) && !/\b17\b[^\n]*\n*[^\n]*\b23\b/.test(page.split("\n").slice(0, 14).join("\n")), "Bo's page (scores held) says it's hidden, no score");
    await p.screenshot({ path: path.join(OUT, "held.png") });
  });
  refuse = false;
  await look("ann", async (p, asked, _, BASE) => {
    await p.goto(BASE + game);
    await p.locator("[data-matchup-watch]").first().waitFor({ timeout: 60_000 });
    await p.waitForTimeout(6000);
    check(summaries(asked).length === 0, "the server answered again: the phone never asks ESPN");
  });
  front.close();
  console.log(failed ? `${failed} failed` : "all passed");
  process.exit(failed ? 1 : 0);
})().catch((e) => (console.error(e), process.exit(1)));
