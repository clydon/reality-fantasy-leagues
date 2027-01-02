// Dev-only: a real game that's on right now, in its watch along, with the real ESPN behind it (src/new/sports/live-view.tsx): the page before you're in, live, paused, somewhere earlier by what a television would say, and
// live again; what the top says each time beside what ESPN says itself. For a look at a built release before it goes out (scripts/server/try-release.sh up), or at any server of this app.
//
//   BASE=http://localhost:3158 node scripts/dev-test/real-game.js --league=football/nfl [--event=<ESPN's id; else the first that's on, or --over the last that's ended>] [--widths=412,360] [--heights=760,640] [--out=.ui-atlas/real-game]
//
// new-fixture.js's alex, zt rows only, taken out after. Exits 1 on a page error, a 500, or a top that isn't what ESPN has (a play or two late is late, not wrong).
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const fixture = require("./new-fixture");
const tv = require("./sport-where");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const LEAGUE = arg("league", "football/nfl"), OUT = path.resolve(arg("out", ".ui-atlas/real-game"));
const SIZES = arg("widths", "412,360").split(",").map((w, i) => [Number(w), Number(arg("heights", "760,640").split(",")[i] ?? 760)]);
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.AUTH_DATABASE_URL ?? "")) throw new Error("a local database only");
fs.mkdirSync(OUT, { recursive: true });
let wrong = 0;
const ok = (cond, what, more = "") => (!cond && wrong++, console.log(`${cond ? "  ok  " : "  NO  "}${what}${cond || !more ? "" : `: ${more}`}`));
const espn = async (q) => (await fetch(`https://site.api.espn.com/apis/site/v2/sports/${LEAGUE}/${q}`)).json();

/** What ESPN has of it: its score, its period and clock, and how it stands. */
async function theirs(event) {
  const c = (await espn(`summary?event=${event}`)).header.competitions[0];
  return { score: Object.fromEntries(c.competitors.map((t) => [t.team.abbreviation, Number(t.score)])), at: `${c.status.period} ${c.status.displayClock}`, state: c.status.type.state, word: c.status.type.shortDetail };
}
async function main() {
  const games = (await espn("scoreboard")).events.map((e) => ({ id: e.id, name: e.shortName, state: e.status.type.state, period: e.status.period }));
  const event = arg("event") || (process.argv.includes("--over") ? games.filter((g) => g.state === "post").at(-1) : games.filter((g) => g.state === "in").sort((a, b) => b.period - a.period)[0])?.id;
  if (!event) return console.log(`nothing's on in ${LEAGUE}: ${games.map((g) => `${g.name} ${g.state}`).join(", ") || "no games today"}`);
  console.log(`${games.find((g) => g.id === event)?.name ?? event}: ${JSON.stringify(await theirs(event))}`);
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  await fixture.up(pool);
  let b = null;
  try {
    b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: SIZES[0][0], height: SIZES[0][1] });
    const p = b.page;
    p.on("pageerror", (e) => ok(false, "no page errors", (e.stack ?? e.message).slice(0, 400)));
    p.on("response", (r) => r.url().startsWith(BASE) && r.status() >= 500 && ok(false, "no 500s", `${r.status()} ${r.url().slice(BASE.length, BASE.length + 120)}`));
    const shot = async (name) => {
      for (const [width, height] of SIZES) {
        await p.setViewportSize({ width, height });
        await p.waitForTimeout(400);
        await p.screenshot({ path: path.join(OUT, `${name}-${width}.png`) });
      }
      await p.setViewportSize({ width: SIZES[0][0], height: SIZES[0][1] });
      await p.waitForTimeout(300);
    };
    const top = () => p.evaluate(() => Object.fromEntries([...document.querySelectorAll("[data-sport-live-top] [data-sport-score], [data-sport-top] [data-sport-score]")].map((e) => [e.dataset.sportScore, Number(e.textContent)])));
    const beside = async (what) => {
      const [x, y] = [await top(), await theirs(event)], m = await tv.mode(p).catch(() => ({}));
      console.log(`      ${what}: the top ${JSON.stringify(x)} at ${await tv.corner(p)} (${m.clock}, ${m.stand}); ESPN ${JSON.stringify(y.score)} at ${y.at}`);
      return { x, y };
    };
    await p.goto(`${BASE}/league/${LEAGUE}/week?page=live&league=${encodeURIComponent(LEAGUE)}&event=${event}`, { waitUntil: "load", timeout: 90_000 });
    await p.locator('[data-play="watch-from"]').filter({ visible: true }).waitFor({ timeout: 60_000 });
    await p.waitForTimeout(2500);
    await shot("start");
    await tv.start(p, "live");
    await p.waitForTimeout(9000);
    const live = await beside("live");
    ok(Object.keys(live.x).length === 2 && Object.entries(live.x).every(([k, n]) => n <= (live.y.score[k] ?? Infinity)), "live: nobody has more than ESPN gives them", JSON.stringify(live));
    await shot("live");
    await p.locator("[data-pause]").filter({ visible: true }).first().click();
    await p.waitForTimeout(1000);
    const stopped = await beside("paused");
    await shot("paused");
    await p.waitForTimeout(45_000);
    const still = await beside("paused, 45 s on");
    ok(JSON.stringify(still.x) === JSON.stringify(stopped.x), "paused: the score stays as it was", JSON.stringify([stopped.x, still.x]));
    await p.locator("[data-go]").filter({ visible: true }).first().click();
    await p.waitForTimeout(1500);
    await beside("going again, 45 s behind");
    // Back to the first part of the game, at two minutes to go.
    const baseball = LEAGUE.startsWith("baseball/");
    await tv.set(p, baseball ? { part: 1, half: "bottom", outs: 1, copy: "rec" } : { part: 1, clock: "2:00", copy: "rec" });
    await p.waitForTimeout(6000);
    const then = await beside("put at the 1st, 2:00 to go, a recording");
    ok(baseball || /^(Q1|P1|1st)/.test(await tv.corner(p)), "the top's in the 1st", await tv.corner(p));
    ok(Object.entries(then.x).every(([k, n]) => n <= (then.y.score[k] ?? Infinity)), "and its score's from then", JSON.stringify(then));
    await shot("back");
    await tv.set(p, "live");
    await p.waitForTimeout(6000);
    await beside("live again");
    ok((await tv.mode(p)).clock === "live", "live again", JSON.stringify(await tv.mode(p)));
    await shot("live-again");
  } catch (e) {
    await b?.page.screenshot({ path: path.join(OUT, "stopped-here.png") }).catch(() => {});
    throw e;
  } finally {
    await b?.close().catch(() => {});
    await fixture.down(pool).catch((e) => console.error(e));
    await pool.end();
  }
  console.log(wrong ? `${wrong} wrong` : "ALL RIGHT");
  if (wrong) process.exitCode = 1;
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
