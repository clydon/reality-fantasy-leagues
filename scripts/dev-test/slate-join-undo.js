// Dev-only check: a join from the week's slate is undone whole (the redesign lane, session 8; memory human-guards: "a mis-tap without a
// question has Undo"). Someone on the couch who isn't playing taps a team on a game still open on the week's Pick'em page: that pick
// joins them (BACKLOG 552). The toast says so with Undo; Undo takes the pick back and the seat with it, so nothing of theirs is left in
// the game (no membership, no seat, no answer) and the page says "You're not playing" again. Then the same for the plain Join button.
//
//   node scripts/dev-test/slate-join-undo.js [--who=casey] [--world=.ui-atlas/redesign-map/world.json] [--shots=<dir>]
//
// Needs redesign-map-world.js up (its world file: the week's Pick'em and the stand-in ESPN's header) and the app at BASE. Writes only
// through the real routes as zt_nd_<who>, who must be on the couch and in no seat of the week's Pick'em; leaves them as it found them.
// Exits 1 on a failure. --shots saves the toast and the page after Undo (two frames).
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const WHO = arg("who", "casey");
const WORLD = JSON.parse(fs.readFileSync(arg("world", path.join(".ui-atlas", "redesign-map", "world.json")), "utf8"));
const SHOTS = arg("shots", "");
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/localhost|127\.0\.0\.1/.test(DB)) throw new Error("refusing a non-local database");

const user = WORLD.people[WHO];
const week = WORLD.games.week;
const fails = [];
const ok = (cond, what) => {
  console.log(`${cond ? "PASS" : "FAIL"} ${what}`);
  if (!cond) fails.push(what);
};

async function inGame(pool) {
  const { rows } = await pool.query(
    `SELECT m.player_id FROM league_memberships m JOIN "user" u ON u.id = m.user_id WHERE m.league_id = $1 AND u.username = $2`,
    [week.leagueId, user]
  );
  const st = await pool.query("SELECT state FROM leagues WHERE id = $1", [week.leagueId]);
  const players = st.rows[0]?.state?.players ?? [];
  const seat = players.find((p) => (p.name || "").toLowerCase() === WHO || (p.formerName || "").toLowerCase() === WHO || p.userId === user);
  return { member: rows.length > 0, seat: seat ? { id: seat.id, disabled: !!seat.disabled } : null };
}

(async () => {
  const pool = new Pool({ connectionString: DB });
  const before = await inGame(pool);
  if (before.member) throw new Error(`${user} is already in the week's Pick'em: take the world down and up first`);
  const { page, close, errors } = await open({ user, pass: WORLD.password, headers: WORLD.headers, keep: true });
  try {
    const url = `/show/${week.seasonId}/game/${week.leagueId}`;
    const load = async () => {
      await page.goto(BASE + url);
      await page.locator("[data-slate-watcher]").waitFor({ timeout: 30000 });
      await page.locator("[data-slate-pick]").first().waitFor({ timeout: 30000 });
    };
    await load();

    // 1. A team tapped joins with that pick; Undo takes both back.
    await page.locator("[data-slate-pick]").first().click();
    const toast = page.getByText(/You're in/);
    await toast.waitFor({ timeout: 20000 });
    const mid = await inGame(pool);
    ok(mid.member, "the pick joined (a membership)");
    if (SHOTS) {
      fs.mkdirSync(SHOTS, { recursive: true });
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(SHOTS, "01-joined-toast.png") });
    }
    await page.waitForTimeout(700); // the toast's Undo takes no tap for its first half second
    await page.getByRole("button", { name: /^Undo$/ }).click();
    await page.getByText(/Undone · you're not playing/).waitFor({ timeout: 20000 });
    await page.locator("[data-slate-watcher]").waitFor({ timeout: 20000 });
    const after = await inGame(pool);
    ok(!after.member, "Undo: no membership left");
    ok(!after.seat, `Undo: no seat left (${after.seat ? JSON.stringify(after.seat) : "none"})`);
    ok(await page.locator("[data-slate-watcher]").isVisible(), "Undo: the page says You're not playing again");
    if (SHOTS) {
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(SHOTS, "02-after-undo.png") });
    }

    // 2. The plain Join, then its Undo.
    await load();
    const join = page.locator("[data-slate-join]");
    if (await join.count()) {
      await join.click();
      await page.getByText(/You're in/).first().waitFor({ timeout: 20000 });
      ok((await inGame(pool)).member, "Join: a membership");
      await page.waitForTimeout(700);
      await page.getByRole("button", { name: /^Undo$/ }).click();
      await page.getByText(/Undone · you're not playing/).waitFor({ timeout: 20000 });
      const out = await inGame(pool);
      ok(!out.member && !out.seat, "Join's Undo: no membership or seat left");
    } else ok(false, "Join: the button is on the page");
    ok(!errors.length, `no page errors${errors.length ? `: ${errors.slice(0, 3).join(" | ")}` : ""}`);
  } finally {
    await close();
    await pool.end();
  }
  if (fails.length) process.exit(1);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
