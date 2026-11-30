// Dev-only: the live view's adjustable split (src/new/sports/live-view.tsx, the seam between the game and the chat; the user,
// 2026-11-29: "we should have the adjustable split"). On a real game that's on now, signed in as new-fixture.js's alex (its up()
// run when alex isn't there yet, under watch-live.js's lock; nothing real is touched), at --width: the split starts at 60/40;
// dragging the seam up gives the chat more and the page doesn't move; the share is kept across a reload (on this phone); the arrow
// keys move it 5 points; a double tap puts it back to 60/40; it never goes past 20/80. Shots in --out.
//
//   node scripts/dev-test/check-live-split.js [--game=football/nfl:401873086] [--width=390] [--out=<dir>]
//   --game=now (the default)  the first game ESPN has on now in the NFL, NBA, NHL, MLB or college football
//
// Needs the dev server (BASE) running this checkout, the local database and a game on (real ESPN). Exit code: the failures.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const fixture = require("./new-fixture");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const W = Number(arg("width", "390"));
const OUT = arg("out", path.join(os.tmpdir(), "check-live-split"));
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
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const client = await pool.connect();
  await client.query("SELECT pg_advisory_lock(731201)");
  try {
    const { rows } = await client.query('SELECT 1 FROM "user" WHERE username = $1', [fixture.username("alex")]);
    if (!rows.length) await fixture.up(pool);
  } finally {
    await client.query("SELECT pg_advisory_unlock(731201)");
    client.release();
  }
  await pool.end();
  const want = arg("game", "now");
  const g = want === "now" ? await gameNow() : { league: want.split(":")[0], event: want.split(":")[1] };
  if (!g) {
    console.log("No game on now: nothing to check.");
    return;
  }
  const b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: W, height: 844 });
  const p = b.page;
  await p.context().addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      const s = document.createElement("style");
      s.textContent = "nextjs-portal{display:none!important}";
      document.head.appendChild(s);
    });
  });
  const url = `${BASE}/home?page=live&league=${encodeURIComponent(g.league)}&event=${g.event}`;
  await p.goto(url, { waitUntil: "load" });
  await p.evaluate(() => localStorage.removeItem("gys-live-split"));
  await p.reload({ waitUntil: "load" });
  const seam = p.locator("[data-live-split]");
  await seam.waitFor({ timeout: 60000 });
  await p.waitForTimeout(3000);
  const share = () =>
    p.evaluate(() => {
      const t = document.querySelector("[data-sport-top]").getBoundingClientRect().height;
      const c = document.querySelector("[data-sport-chat]").parentElement.getBoundingClientRect().height;
      return { share: Math.round((100 * t) / (t + c)), value: Number(document.querySelector("[data-live-split]").getAttribute("data-live-split")), scrollY: window.scrollY };
    });
  const shot = (n) => p.screenshot({ path: path.join(OUT, `${n}.png`) });

  const s0 = await share();
  await shot("1-start");
  check(Math.abs(s0.share - 60) <= 3 && s0.value === 60, "it starts at 60/40", s0);

  const box = await seam.boundingBox();
  const y = box.y + box.height / 2;
  await p.mouse.move(W / 2, y);
  await p.mouse.down();
  for (let i = 1; i <= 10; i++) await p.mouse.move(W / 2, y - i * 15);
  await p.mouse.up();
  await p.waitForTimeout(600);
  const s1 = await share();
  await shot("2-dragged-up");
  const fingerAt = await p.evaluate(() => document.querySelector("[data-live-split]").getBoundingClientRect());
  check(s1.share < s0.share - 10, "dragging the seam up 150 px gives the chat more", s1);
  check(Math.abs(fingerAt.y + fingerAt.height / 2 - (y - 150)) <= 4, "the seam ends under the finger", { seam: Math.round(fingerAt.y + fingerAt.height / 2), finger: y - 150 });
  check(s1.scrollY === s0.scrollY, "the page doesn't move", { before: s0.scrollY, after: s1.scrollY });

  await p.reload({ waitUntil: "load" });
  await seam.waitFor({ timeout: 60000 });
  await p.waitForTimeout(2500);
  const s2 = await share();
  check(Math.abs(s2.share - s1.share) <= 2, "kept across a reload, on this phone", s2);

  await seam.focus();
  await p.keyboard.press("ArrowDown");
  await p.waitForTimeout(300);
  const s3 = await share();
  check(s3.value === s2.value + 5, "ArrowDown gives the game 5 more", s3);

  const b2 = await seam.boundingBox();
  await p.mouse.move(W / 2, b2.y + b2.height / 2);
  await p.mouse.down();
  await p.mouse.move(W / 2, 830, { steps: 8 });
  await p.mouse.up();
  await p.waitForTimeout(400);
  const s4 = await share();
  await shot("3-dragged-down");
  check(s4.value === 80, "dragged to the bottom, it stops at 80/20", s4);

  await seam.dblclick();
  await p.waitForTimeout(400);
  const s5 = await share();
  await shot("4-reset");
  check(s5.value === 60 && Math.abs(s5.share - 60) <= 3, "a double tap puts it back to 60/40", s5);

  await b.close();
  console.log(`\n${failures ? `${failures} failed` : "All passed"} · shots in ${OUT}`);
  process.exitCode = failures;
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
