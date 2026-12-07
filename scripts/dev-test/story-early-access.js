// Dev-only: early access's screenshot story (the user, 2026-12-07: "how did you find us, what show are you interested in creating a
// game out of, so I can gauge interest and prep the app for their arrival"; src/lib/server/early-access.ts). Its own small world,
// keyed on zt_ea_ usernames and the zt-ea-show slug: a show ("ZT Love Island", season 7) that a waiting account follows, five
// accounts waiting to get in (four answered, one not), one let in since, and a desk admin. Frames, each a .png at --width:
//   questions     zt_ea_new at first run's last step: the two questions, its show preset          full page
//   questions-ok  the same, answered (a show typed, Somewhere else said), the button ready        full page
//   on-the-list   zt_ea_maya (answered): You're on the list, the shows said back
//   who-gets-in   the desk's Settings › Who gets in: the Waiting rows with their answers
//   tally         the same sheet scrolled to its tally (shows asked for, where people heard)
//   person        zt_ea_maya's page on the desk: Waiting to get in, with the answers
// Before this change the questions frames show the old "You're on the list" and the desk has no answers or tally (run it with
// master's src/new files for the before).
//
// Needs the app (BASE, default :3000) and the local database. Run:
//   BASE=http://localhost:3013 node scripts/dev-test/story-early-access.js --out=<dir> [--width=390] [--only=questions,tally] [--keep]
//   node scripts/dev-test/story-early-access.js down        (removes the world; the story does this itself unless --keep)
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("story-early-access.js runs on the local database only");
const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const OUT = path.resolve(opt("out", ".ui-atlas/stories/early-access/after"));
const W = Number(opt("width", 390));
const ONLY = opt("only", "") ? opt("only").split(",") : null;
const run = (n) => !ONLY || ONLY.includes(n);
const PASSWORD = "zt-pass-12345";
const SLUG = "zt-ea-show";
const U = (who) => `zt_ea_${who}`;
const id = () => Array.from(crypto.randomBytes(24), (b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");

// Who's waiting and what they said (null: not answered yet), oldest first; leo was let in since.
const PEOPLE = [
  { who: "leo", approved: true, ago: "9 days", asked: { shows: ["Survivor"], heard: "friend" } },
  { who: "ivy", ago: "4 days", asked: { shows: ["NFL", "Survivor"], heard: "other", other: "A group chat" } },
  { who: "theo", ago: "2 days", asked: { shows: ["The Bachelor", "Survivor", "Big Brother"], heard: "reddit" } },
  { who: "noor", ago: "20 hours", asked: { shows: ["Love Island", "Survivor"], heard: "tiktok" } },
  { who: "maya", ago: "3 hours", asked: { shows: ["Survivor", "The Traitors"], heard: "friend" } },
  { who: "new", ago: "2 minutes", asked: null },
  { who: "desk", approved: true, admin: true, ago: "30 days", asked: null },
];

async function down(pool) {
  await pool.query(`DELETE FROM "user" WHERE username LIKE 'zt\\_ea\\_%'`);
  await pool.query(`DELETE FROM show_seasons WHERE show_id IN (SELECT id FROM shows WHERE slug = $1)`, [SLUG]);
  await pool.query(`DELETE FROM shows WHERE slug = $1`, [SLUG]);
}

async function up(pool) {
  await down(pool);
  const { hashPassword } = await import("better-auth/crypto");
  const hash = await hashPassword(PASSWORD);
  const ids = {};
  for (const p of PEOPLE) {
    ids[p.who] = id();
    await pool.query(
      `INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", role, approved, "createdAt", "updatedAt")
       VALUES ($1, $2, $3, true, $2, $2, $4, $5, now() - $6::interval, now())`,
      [ids[p.who], U(p.who), `${U(p.who)}@example.invalid`, p.admin ? "admin" : "user", p.approved === true, p.ago]
    );
    await pool.query(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1, $2, 'credential', $2, $3, now(), now())`, [id(), ids[p.who], hash]);
    if (p.asked)
      await pool.query(`INSERT INTO early_access_answers (user_id, shows, heard, heard_other) VALUES ($1, $2, $3, $4)`, [ids[p.who], p.asked.shows, p.asked.heard, p.asked.other ?? null]);
    // The new design (first run sets it): a waiting account's pages are first run's.
    await pool.query(`INSERT INTO user_settings (user_id, ui) VALUES ($1, 'new') ON CONFLICT (user_id) DO UPDATE SET ui = 'new'`, [ids[p.who]]);
  }
  const show = (await pool.query(`INSERT INTO shows (slug, name, created_by) VALUES ($1, 'ZT Love Island', $2) RETURNING id`, [SLUG, ids.desk])).rows[0].id;
  const season = (await pool.query(
    `INSERT INTO show_seasons (show_id, season_number, name, status, premiere_date, air_time, air_tz, episode_minutes, episode_count)
     VALUES ($1, 7, 'ZT Love Island 7', 'airing', current_date - 14, '21:00', 'America/New_York', 60, 40) RETURNING id`,
    [show]
  )).rows[0].id;
  await pool.query(`INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, 3)`, [ids.new, season]);
  return ids;
}

async function main() {
  const pool = new Pool({ connectionString: DB });
  if (args[0] === "down") {
    await down(pool);
    await pool.end();
    return console.log("down: the zt_ea_ world is gone");
  }
  fs.mkdirSync(OUT, { recursive: true });
  const ids = await up(pool);
  const shot = async (page, name, full = false) => {
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: full });
    console.log(`  ${name}.png`);
  };
  try {
    if (run("questions") || run("questions-ok")) {
      const { page, close } = await open({ user: U("new"), pass: PASSWORD, width: W, height: 844 });
      await page.goto(`${BASE}/start/4`);
      await page.locator("[data-early-access], [data-waiting]").first().waitFor({ timeout: 20000 });
      await page.waitForTimeout(600);
      if (run("questions")) await shot(page, "questions", true);
      if (run("questions-ok") && (await page.locator("[data-early-access]").count())) {
        await page.locator("[data-ea-add]").fill("Big Brother");
        await page.locator("[data-ea-add]").press("Enter");
        await page.locator("[data-ea-heard='other']").click();
        await page.locator("[data-ea-other]").fill("A podcast");
        await page.locator("[data-ea-other]").blur();
        await shot(page, "questions-ok", true);
      }
      await close();
    }
    if (run("on-the-list")) {
      const { page, close } = await open({ user: U("maya"), pass: PASSWORD, width: W, height: 844 });
      await page.goto(`${BASE}/start/4`);
      await page.locator("[data-waiting]").waitFor({ timeout: 20000 });
      await shot(page, "on-the-list");
      await close();
    }
    if (run("who-gets-in") || run("tally") || run("person")) {
      const { page, close } = await open({ user: U("desk"), pass: PASSWORD, width: W, height: 844 });
      if (run("who-gets-in") || run("tally")) {
        await page.goto(`${BASE}/desk/settings`);
        await page.locator("[data-desk-row='signups']").click();
        await page.locator(`[data-signups-waiting] [data-waiting-row='${U("maya")}']`).waitFor({ timeout: 20000 });
        await page.locator("[data-signups-waiting]").scrollIntoViewIfNeeded();
        if (run("who-gets-in")) await shot(page, "who-gets-in");
        if (run("tally") && (await page.locator("[data-asked-tally]").count())) {
          await page.locator("[data-asked-tally]").scrollIntoViewIfNeeded();
          await page.locator("[data-tally-row='friend']").scrollIntoViewIfNeeded();
          await shot(page, "tally");
        }
      }
      if (run("person")) {
        await page.goto(`${BASE}/desk/person/${ids.maya}`);
        await page.locator("[data-person-state='waiting']").waitFor({ timeout: 20000 });
        await shot(page, "person");
      }
      await close();
    }
  } finally {
    if (!args.includes("--keep")) await down(pool);
    await pool.end();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
