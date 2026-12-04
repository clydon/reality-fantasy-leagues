// Dev-only check: the Games tab's "This week · Pick'em" tile (league-games.tsx week-pickem, start.ts useStartSport: { league,
// slate: {}, game: "pickem", only: true }), tapped as a person on a couch would, then the page loaded again. The user, 2026-12-03, on
// production a few minutes before Thursday's game: "as I tapped the square nothing happened. Then I refreshed" and the Games tab
// showed "You don't play a game in NFL yet" (the no-couch view: home didn't load).
//
// On nfl-slate-fixture.js (the recorded NFL season through its stand-in ESPN), as zt_nfl_ann, the clock --before minutes ahead of
// --week's first game: the league's Games tab, the tile tapped, what the start answered and how long it took, the page after, a
// reload, and /api/me/home's answer; the tile is tapped twice, and one start must go out (five taps made five games on production).
// --slow=<ms> holds the start back that long (production's took up to 21 s that night): the shots then show the working toast and
// the tile's spinner (2-just-tapped), and "Still starting" after six seconds (2b-still). Shots and the network lines go to --out.
//
//   BASE=http://localhost:3013 node scripts/dev-test/check-week-pickem-tile.js [--week=11] [--before=5] [--slow=8000] [--width=390] [--out=<dir>] [--keep]
//
// Needs the app (BASE), the local database and the NFL recording. Brings the fixture up and takes it down after unless --keep. Never
// beside another check on nfl-slate-fixture.js.
const fs = require("fs");
const os = require("os");
const path = require("path");
const fx = require("./nfl-slate-fixture");
const { open } = require("./browser");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const WEEK = Number(opt("week", 11));
const BEFORE = Number(opt("before", 5));
const W = Number(opt("width", 390));
const OUT = opt("out", path.join(os.tmpdir(), "week-pickem-tile"));
const KEEP = args.includes("--keep");
const SLOW = Number(opt("slow", 0));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  // Up as the recording was made (Week 10's Saturday), then the clock on to just before the week's first game (a later week).
  const w = await fx.up({ people: 4 });
  const week = w.weeks.find((x) => x.n === WEEK);
  if (!week) throw new Error(`no week ${WEEK}`);
  const at = new Date(Date.parse(week.first) - BEFORE * 60_000).toISOString();
  if (Date.parse(at) <= Date.now()) throw new Error(`week ${WEEK} has begun on the recording's clock: pick a later one`);
  await w.advance(at);
  console.log(`clock: ${at} (week ${WEEK}'s first game at ${week.first})`);
  let failed = false;
  try {
    const b = await open({ user: "zt_nfl_ann", pass: fx.PASSWORD, width: W, height: 844, motion: "reduce", headers: { "x-gys-sports": w.espn.url } });
    const p = b.page;
    const log = [];
    p.on("response", async (r) => {
      const u = r.url();
      if (!/\/api\/(sports\/start|me\/home)/.test(u)) return;
      let body = "";
      try {
        body = (await r.text()).slice(0, 300);
      } catch {}
      log.push(`${new Date().toISOString()} ${r.request().method()} ${u.replace(b.BASE, "")} ${r.status()} ${r.status() >= 400 ? body : ""}`);
    });
    p.on("pageerror", (e) => log.push(`PAGEERROR ${e.message}`));
    if (SLOW) await p.route("**/api/sports/start?*", async (route) => (route.request().method() === "POST" ? (await sleep(SLOW), route.continue()) : route.continue()));
    try {
      await p.goto(`${b.BASE}/league/${fx.LEAGUE}/games`, { waitUntil: "domcontentloaded", timeout: 90000 });
      const tile = p.locator('[data-game-tile="week-pickem"]');
      await tile.waitFor({ timeout: 90000 });
      await tile.scrollIntoViewIfNeeded();
      await p.screenshot({ path: path.join(OUT, `1-before-${W}.png`) });
      const t0 = Date.now();
      await tile.click();
      // A second tap straight after, as an impatient person's: it must not start a second game.
      await tile.click({ timeout: 2000 }).catch(() => {});
      // What the person sees while it starts.
      await sleep(300);
      const shown = await tile.textContent().catch(() => "");
      console.log(`the tile while it starts: ${/Starting/.test(shown || "") ? "says Starting…" : "says nothing new"}`);
      await sleep(1200);
      await p.screenshot({ path: path.join(OUT, `2-just-tapped-${W}.png`) });
      const said = await p.locator('[data-toast="working"]').textContent().catch(() => null);
      console.log(`the toast while it starts: ${said ?? "none"}`);
      if (SLOW > 7000) {
        await sleep(5500);
        await p.screenshot({ path: path.join(OUT, `2b-still-${W}.png`) });
        console.log(`the toast after six seconds: ${(await p.locator('[data-toast="working"]').textContent().catch(() => null)) ?? "none"}`);
      }
      await p.waitForURL(/\/game\//, { timeout: 120000, waitUntil: "commit" }).catch(() => {});
      console.log(`after the tap: ${p.url().replace(b.BASE, "")} (${Date.now() - t0} ms)`);
      // Named by the slate's week ("Pick'em · Week 11"), never the sport's word ("Pick'em · Game 11": the user, 2026-12-03).
      const made = p.url().match(/\/game\/([0-9a-f-]{36})/)?.[1];
      const { rows: named } = made ? await w.pool.query("SELECT name FROM leagues WHERE id = $1", [made]) : { rows: [] };
      const name = named[0]?.name ?? "?";
      // (The app runs on the real clock, not the fixture's: its week is the real one's, so any week will do here.)
      console.log(/· Week \d+$/.test(name) ? `PASS named "${name}"` : `FAIL named "${name}"`);
      if (!/· Week \d+$/.test(name)) failed = true;
      await sleep(1500);
      await p.screenshot({ path: path.join(OUT, `3-after-${W}.png`) });
      await p.goto(`${b.BASE}/league/${fx.LEAGUE}/games`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await p.locator("[data-league-games-tab]").waitFor({ timeout: 90000 });
      await sleep(4000);
      await p.screenshot({ path: path.join(OUT, `4-reloaded-${W}.png`) });
      const solo = await p.locator("[data-games-solo]").count();
      const home = await p.evaluate(async () => {
        const r = await fetch("/api/me/home");
        return `${r.status} ${r.ok ? "" : (await r.text()).slice(0, 400)}`;
      });
      console.log(`home: ${home}`);
      console.log(solo ? "FAIL the Games tab shows the no-couch view after a reload" : "PASS the Games tab shows the couch's games after a reload");
      const starts = log.filter((l) => /POST \/api\/sports\/start/.test(l)).length;
      console.log(starts === 1 ? "PASS one start for two taps" : `FAIL ${starts} starts for two taps`);
      if (solo || !home.startsWith("200") || starts !== 1) failed = true;
    } finally {
      for (const l of log) console.log(l);
      await b.close();
    }
  } finally {
    await fx.finish(w, { keep: KEEP });
  }
  console.log(`shots: ${OUT}`);
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
