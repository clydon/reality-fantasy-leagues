// Dev-only: a sports lineup that's due, walked whole at 390 (lane 6 part 57; src/lib/sports/lineup-due.js is the rule): a person held
// weeks behind whose open week's lineup is short is told so on Home's hero, one tap opens that week's lineup (never the locked one),
// filling it and saving works through the real route, and Home's hero then says it's all set.
//
//   node scripts/dev-test/sports-cats-world.js up --games=season --recent=2
//   MSYS_NO_PATHCONV=1 BASE=http://localhost:3028 node scripts/dev-test/sports-lineup-due-check.js [--who=ann] [--short=2] [--own]
//        [--world=.ui-atlas/sports-cats/world.json] [--out=<folder for frames>]
//
// --own: the game made one at its own pace first, the person held at their results mark (straight in the world's row: a zt- league only,
// which the world's `down` takes away), since rule 2 has them set the open week as anyone does. Needs the app at BASE and the lane's
// database (.env.local). It leaves the lineup full, as the world made it.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { open, BASE } = require("./browser");
const { Pool } = require("pg");

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;
const WORLD = arg("world", ".ui-atlas/sports-cats/world.json");
const WHO = arg("who", "ann");
const SHORT = Number(arg("short", 2));
const OUT = arg("out", "");

(async () => {
  const w = JSON.parse(fs.readFileSync(WORLD, "utf8"));
  const g = w.games.season;
  const user = g?.users?.[WHO];
  if (!user) throw new Error(`No season game with ${WHO} in ${WORLD}`);
  let failed = 0;
  const ok = (cond, what, got = "") => {
    if (!cond) failed++;
    console.log(`${cond ? "ok  " : "FAIL"} ${what}${cond || !got ? "" : `: ${got}`}`);
  };
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  if (process.argv.includes("--own")) {
    const { rows } = await pool.query(
      `SELECT l.state, m.player_id, m.results_seen_through AS mark FROM leagues l JOIN league_memberships m ON m.league_id = l.id JOIN "user" u ON u.id = m.user_id WHERE l.id = $1 AND u.username = $2 AND u.username LIKE '%\\_ztgb%'`,
      [g.leagueId, user]
    );
    const { state, player_id: seat, mark } = rows[0];
    delete state.settings.lockAtAir;
    state.settings.ownPace = true;
    for (const p of state.players) p.lateJoin = p.id === seat ? { startEpisode: 1, catchingUp: true, seenThrough: mark } : { startEpisode: 1, catchingUp: false, seenThrough: 4 };
    await pool.query("UPDATE leagues SET state = $2 WHERE id = $1", [g.leagueId, state]);
    console.log(`the game at its own pace, ${WHO} held at Week ${mark}`);
  }
  await pool.end();
  console.log(execFileSync("node", [path.join(__dirname, "sports-push-check.js"), `--world=${WORLD}`, "--games=season", "--lineups", `--empty=${WHO}:${SHORT}`], { encoding: "utf8" }).split("\n")[0]);
  const { page, close } = await open({ user, pass: w.password, headers: w.headers ?? {} });
  const shot = async (name) => OUT && (fs.mkdirSync(OUT, { recursive: true }), await page.screenshot({ path: path.join(OUT, `${name}.png`) }));
  const hero = async () => {
    await page.goto(`${BASE}/home`, { waitUntil: "domcontentloaded" });
    const plate = page.locator("a").filter({ hasText: /(your .* lineup|All set)/ }).first();
    await plate.waitFor({ timeout: 60000 });
    await page.waitForTimeout(1500);
    return { plate, text: (await plate.innerText()).replace(/\s+/g, " ") };
  };
  try {
    const due = await hero();
    ok(/Set your Week \d+ lineup/.test(due.text), "Home's hero says to set the open week's lineup", due.text);
    ok(new RegExp(`${SHORT} empty slots? · locks `).test(due.text), "and why, and when it locks", due.text);
    const week = /Week (\d+)/.exec(due.text)?.[1];
    await shot("1-home-due");
    await due.plate.click();
    const sheet = page.locator("[role=dialog]").last();
    await sheet.getByText(/Tap to start or bench/).waitFor({ timeout: 60000 });
    const said = (await sheet.innerText()).replace(/\s+/g, " ");
    ok(new RegExp(`^Week ${week} lineup`, "i").test(said), "one tap opens that week's lineup", said.slice(0, 80));
    await page.waitForTimeout(1200);
    await shot("2-lineup");
    for (let i = 0; i < SHORT; i++) await sheet.locator("button").filter({ hasText: /Bench/i }).first().click();
    await page.waitForTimeout(400);
    await shot("3-filled");
    await sheet.getByRole("button", { name: /^Save/ }).click();
    await page.waitForFunction(() => !document.querySelector("[role=dialog]"), null, { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(2500);
    await shot("4-page-after");
    const body = (await page.locator("body").innerText()).replace(/\s+/g, " ");
    ok(!/empty slot/.test(body), "the game's page has nothing due");
    ok(new RegExp(`Change your (Wk ${week} )?lineup`).test(body), "and still a way to change it");
    const done = await hero();
    ok(/All set for/.test(done.text), "Home's hero then says it's all set", done.text);
    await shot("5-home-set");
  } catch (e) {
    ok(false, "walked", e.message.split("\n")[0]);
    await shot("failed");
  }
  await close();
  process.exit(failed ? 1 : 0);
})();
