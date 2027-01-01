// Dev-only: the live view's adjustable split (src/new/ui/live-chat.tsx's seam, shared by a sport's live view and a show's watch
// along since docs/PLAN-watch-along-split.md W1; the user, 2026-11-29: "we should have the adjustable split"). On a real game that's on now, signed in as new-fixture.js's alex (its up()
// run when alex isn't there yet, under watch-live.js's lock; nothing real is touched), at --width: the split starts at its overview's own
// height (its stops: live-chat.tsx useStops); dragging the seam up gives the chat its most and the page doesn't move; that's kept across a
// reload (on this phone); an arrow key goes a stop; dragged to the bottom, the chat keeps a fifth; a double tap puts it back. Shots in --out.
// --show: the same on a show, new-fixture.js's ZT Survivor 51 with Episode 6 on air 30 minutes in (alex joins the live airing), plus
// Reddit's word on the talk's edge: a tap opens its panel and moves nothing. The season's air time is put back after.
//
//   node scripts/dev-test/check-live-split.js [--game=football/nfl:401873086] [--width=390] [--out=<dir>]
//   node scripts/dev-test/check-live-split.js --show [--width=390] [--out=<dir>]
//   --game=now (the default)  the first game ESPN has on now in the NFL, NBA, NHL, MLB or college football
//
// Needs the dev server (BASE) running this checkout and the local database; sports need a game on (real ESPN). Exit code: the
// failures.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const fixture = require("./new-fixture");
const { ensureSeasonRulebook } = require("../../db/rulebooks.js");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const W = Number(arg("width", "390"));
const SHOW = args.includes("--show");
const OUT = arg("out", path.join(os.tmpdir(), SHOW ? "check-live-split-show" : "check-live-split"));
fs.mkdirSync(OUT, { recursive: true });
const ESPN = "https://site.api.espn.com/apis/site/v2/sports";

let failures = 0;
const check = (ok, what, extra) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}${extra !== undefined ? ` (${JSON.stringify(extra)})` : ""}`);
};

async function gameNow() {
  for (const league of ["football/nfl", "basketball/nba", "hockey/nhl", "baseball/mlb", "football/college-football"]) {
    const j = await fetch(`${ESPN}/${league}/scoreboard`).then((r) => r.json()).catch(() => ({}));
    const e = (j.events ?? []).find((x) => x.status?.type?.state === "in");
    if (e) return { league, event: String(e.id) };
  }
  return null;
}

(async () => {
  const DB = process.env.AUTH_DATABASE_URL || "";
  if (SHOW && !/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("--show runs against a local database only");
  const pool = new Pool({ connectionString: DB });
  const client = await pool.connect();
  let show = null;
  await client.query("SELECT pg_advisory_lock(731201)");
  try {
    const { rows } = await client.query('SELECT 1 FROM "user" WHERE username = $1', [fixture.username("alex")]);
    if (SHOW) show = await fixture.up(pool);
    else if (!rows.length) await fixture.up(pool);
  } finally {
    await client.query("SELECT pg_advisory_unlock(731201)");
    client.release();
  }
  let was = null;
  if (SHOW) {
    // Episode 6 on air, 30 minutes in (the season's weekly slot moved, as check-show-reddit.js does); put back after.
    // Its rulebook, so Score it is on (the chat's filter is then a chip on the seam; with nothing to score it sits in the bar).
    await ensureSeasonRulebook(pool, show.seasonId);
    ({ rows: was } = await pool.query("SELECT premiere_date, air_time FROM show_seasons WHERE id = $1", [show.seasonId]));
    await pool.query(
      `UPDATE show_seasons SET premiere_date = ((now() AT TIME ZONE air_tz) - interval '30 minutes')::date - 35,
         air_time = date_trunc('minute', (now() AT TIME ZONE air_tz) - interval '30 minutes')::time WHERE id = $1`,
      [show.seasonId]
    );
  } else await pool.end();
  const want = arg("game", "now");
  const g = SHOW ? null : want === "now" ? await gameNow() : { league: want.split(":")[0], event: want.split(":")[1] };
  if (!SHOW && !g) {
    console.log("No game on now: nothing to check.");
    return;
  }
  try {
  const b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: W, height: 844 });
  const p = b.page;
  await p.context().addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      const s = document.createElement("style");
      s.textContent = "nextjs-portal{display:none!important}";
      document.head.appendChild(s);
    });
  });
  const url = SHOW ? `${BASE}/show/${show.seasonId}/tonight?page=watch&ep=6` : `${BASE}/home?page=live&league=${encodeURIComponent(g.league)}&event=${g.event}`;
  await p.goto(url, { waitUntil: "load" });
  await p.evaluate(() => localStorage.removeItem("gys-live-split"));
  await p.reload({ waitUntil: "load" });
  // A show opens on its start: join the live airing (back in one started, it's as it was).
  const begin = async () => {
    if (!SHOW) return;
    const start = p.locator('[data-start="join-live"]').first();
    await start.or(p.locator("[data-talk]")).first().waitFor({ timeout: 60000 });
    if (await start.count()) await start.click();
  };
  await begin();
  const seam = p.locator("[data-live-split]");
  await seam.waitFor({ timeout: 60000 });
  await p.waitForTimeout(3000);
  const share = () =>
    p.evaluate(() => {
      const t = document.querySelector("[data-live-top]").getBoundingClientRect().height;
      const c = document.querySelector("[data-sport-chat], [data-watch-chat]").parentElement.getBoundingClientRect().height;
      return { share: Math.round((100 * t) / (t + c)), value: document.querySelector("[data-live-split]").getAttribute("data-live-split"), scrollY: window.scrollY };
    });
  const shot = (n) => p.screenshot({ path: path.join(OUT, `${n}.png`) });

  const s0 = await share();
  await shot("1-start");
  check(s0.value === "Overview" && s0.share < 60, "it starts at the overview's own height", s0);

  const box = await seam.boundingBox();
  const y = box.y + box.height / 2;
  await p.mouse.move(W / 2, y);
  await p.mouse.down();
  for (let i = 1; i <= 10; i++) await p.mouse.move(W / 2, y - i * 15);
  await p.mouse.up();
  await p.waitForTimeout(600);
  const s1 = await share();
  await shot("2-dragged-up");
  check(s1.share < s0.share - 5 && s1.value === "Chat largest", "dragging the seam up gives the chat its most", s1);
  check(s1.scrollY === s0.scrollY, "the page doesn't move", { before: s0.scrollY, after: s1.scrollY });

  await p.reload({ waitUntil: "load" });
  await begin();
  await seam.waitFor({ timeout: 60000 });
  await p.waitForTimeout(2500);
  const s2 = await share();
  check(Math.abs(s2.share - s1.share) <= 2, "kept across a reload, on this phone", s2);

  await seam.focus();
  await p.keyboard.press("ArrowDown");
  await p.waitForTimeout(300);
  const s3 = await share();
  check(s3.value === "Overview", "ArrowDown gives the top a stop more", s3);

  const b2 = await seam.boundingBox();
  await p.mouse.move(W / 2, b2.y + b2.height / 2);
  await p.mouse.down();
  await p.mouse.move(W / 2, 830, { steps: 8 });
  await p.mouse.up();
  await p.waitForTimeout(400);
  const s4 = await share();
  await shot("3-dragged-down");
  check(s4.value === "Overview open" && s4.share <= 88, "dragged to the bottom, the chat keeps its fifth", s4);

  await seam.dblclick();
  await p.waitForTimeout(400);
  const s5 = await share();
  await shot("4-reset");
  check(s5.value === "Overview" && Math.abs(s5.share - s0.share) <= 2, "a double tap puts it back", s5);

  if (SHOW) {
    // Reddit's word sits on the talk's edge, under the seam: a tap opens its panel, a tap outside closes it, and the split doesn't move.
    const word = p.locator("[data-talk-reddit]");
    await word.click();
    const panel = await p.locator("[data-reddit-panel]").waitFor({ timeout: 3000 }).then(() => true, () => false);
    await shot("5-reddit");
    const s6 = await share();
    check(panel && s6.value === s5.value && s6.share === s5.share, "a tap on Reddit's word opens its panel and moves nothing", s6);
    await p.mouse.click(W / 2, 200);
    check(await p.locator("[data-reddit-panel]").waitFor({ state: "detached", timeout: 3000 }).then(() => true, () => false), "a tap outside closes it");
  }

  await b.close();
  } finally {
    if (SHOW) {
      if (was?.[0]) await pool.query("UPDATE show_seasons SET premiere_date = $2, air_time = $3 WHERE id = $1", [show.seasonId, was[0].premiere_date, was[0].air_time]);
      await pool.end();
    }
  }
  console.log(`\n${failures ? `${failures} failed` : "All passed"} · shots in ${OUT}`);
  process.exitCode = failures;
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
