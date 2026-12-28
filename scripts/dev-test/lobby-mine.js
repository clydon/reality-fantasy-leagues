// Dev-only: the public lobbies as somebody who has a couch and shows of their own (docs/PLAN-lobbies.md): Games' way in, the front page signed in, one joined, started, looked in on and left; and that nothing of it's
// anywhere else of theirs. Their Home, their show, their league and the couch say the same words after as before, and not one row of theirs has changed but the lobbies' own.
//
//   BASE=http://localhost:<port> node scripts/dev-test/lobby-mine.js [--who=1,2] [--season=survivor:51] [--episode=3] [--out=<dir>] [--size=412x760]
//
// Needs the app at BASE on a local copy of production (AUTH_DATABASE_URL), and an episode they've all seen. A session for them, their seat and what's kept of it are taken out again. Prints people by number, and
// names a table and never what's in it. The pictures have real people in them: they stay on this PC. Exit 1 on a finding.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.AUTH_DATABASE_URL ?? "")) throw new Error("a database on this PC, never the real one");
const OUT = path.resolve(arg("out", ".ui-atlas/lobby-mine"));
const [width, height] = arg("size", "412x760").split("x").map(Number);
const EP = Number(arg("episode", "3"));
let bad = 0;
const ok = (is, what, saw) => (is || bad++, console.log(`${is ? "  ok  " : "  NO  "}${what}${is || saw === undefined ? "" : `: ${JSON.stringify(saw).slice(0, 900)}`}`), is);

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const q = async (s, p) => (await pool.query(s, p)).rows;
  const [{ couch_id: couch }] = await q("SELECT couch_id FROM couch_members WHERE user_id NOT IN (SELECT id FROM \"user\" WHERE username LIKE 'zt%') GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 1");
  const people = await q("SELECT user_id AS id FROM couch_members WHERE couch_id = $1 ORDER BY joined_at", [couch]);
  const [slug, number] = arg("season", "survivor:51").split(":");
  const [{ id: season }] = await q("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = $1 AND ss.season_number = $2", [slug, Number(number)]);
  // Every table that's somebody's, a couch's, a game's or a show's schedule, but the lobbies' own, who's signed in, and what counts visits.
  const tables = (
    await q(
      `SELECT DISTINCT c.table_name AS t FROM information_schema.columns c JOIN information_schema.tables b USING (table_schema, table_name)
        WHERE c.table_schema = 'public' AND b.table_type = 'BASE TABLE' AND c.column_name IN ('user_id', 'userId', 'couch_id', 'league_id', 'follower_id') AND c.table_name !~ '^(lobb|step|session$|visit|user_about|new_accounts|user_visits|user_last_seen$|user_steps$)' ORDER BY 1`
    )
  ).map((r) => r.t);
  const rowsNow = async () => new Map(await Promise.all(tables.map(async (t) => [t, (await q(`SELECT count(*)::int || ' ' || COALESCE(sum(hashtextextended(x::text, 0)), 0) AS h FROM "${t}" x`))[0].h])));
  try {
    for (const n of arg("who", "1").split(",").map(Number)) {
      const me = people[n - 1].id;
      const t0 = (await q("SELECT now() AS t"))[0].t;
      const [mark] = await q("SELECT seen_through AS s FROM show_follows WHERE user_id = $1 AND season_id = $2", [me, season]);
      if (!ok(!mark || mark.s === null || mark.s >= EP, `person ${n}: has seen Episode ${EP}, or doesn't follow it`)) continue;
      const token = crypto.randomBytes(24).toString("base64url");
      const sid = crypto.randomUUID();
      await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '1 hour', now(), now())`, [sid, token, me]);
      const phone = await open({ width, height, motion: "reduce" });
      const { page } = phone;
      page.setDefaultTimeout(20_000);
      const shot = (name, fullPage = false) => page.screenshot({ path: path.join(OUT, `p${n}-${name}.png`), fullPage });
      try {
        await page.context().addCookies([{ name: "better-auth.session_token", value: encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`), url: BASE }]);
        const rest = async () => {
          let [was, still] = ["", 0];
          for (const end = Date.now() + 30_000; Date.now() < end && still < 4; await page.waitForTimeout(400)) {
            const now = await page.evaluate(() => `${document.querySelectorAll('[aria-busy="true"], .animate-pulse').length}|${document.body.innerText}`).catch(() => "");
            still = now === was && now.startsWith("0|") && now.length > 30 ? still + 1 : 0;
            was = now;
          }
          // (A clock's own ticking isn't news.)
          return was.replace(/\b\d+\s?(?:min|sec|hr|h|m|s)\b|\b\d{1,2}:\d{2}(?::\d{2})?\b/g, "#");
        };
        const theirs = { home: "/home", show: `/show/${season}/tonight`, games: `/show/${season}/games`, chat: `/chat?couch=${couch}` };
        const read = async (tag) => {
          const out = {};
          for (const [k, to] of Object.entries(theirs)) {
            await page.goto(BASE + to, { waitUntil: "load" });
            out[k] = await rest();
            if (tag) await shot(`${k}-${tag}`);
          }
          return out;
        };
        // (Twice: a first visit writes what a visit writes, a mark caught up or a page said to have been read.)
        await read();
        const said = await read();
        const rows = await rowsNow();

        await page.goto(`${BASE}/games`, { waitUntil: "load" });
        await rest();
        ok((await page.locator("[data-open-lobbies] [data-lobby]").count()) >= 1, `person ${n}: Games has a way to the lobbies`);
        await shot("games", true);
        await page.locator("[data-open-lobbies]").screenshot({ path: path.join(OUT, `p${n}-games-lobbies.png`) });
        await page.locator("[data-all-lobbies]").click();
        await page.waitForSelector(".l-poster");
        ok((await page.locator(".k-ways a").allInnerTexts()).join() === "Games", `person ${n}: the front page asks nobody with an account to sign up`);
        await shot("front");

        await page.goto(`${BASE}/lobbies/show/${season}/few?episode=${EP}`, { waitUntil: "load" });
        await page.waitForTimeout(1200);
        await shot("door");
        await page.locator('[data-next="join"]').click();
        await page.waitForSelector("[data-picking], [data-lobby-in]", { timeout: 60_000 });
        const id = new URL(page.url()).pathname.split("/").pop();
        await page.waitForTimeout(900);
        for (let i = 0; i < 3; i++) await page.locator("[data-cast]").nth(i * 2).click();
        await page.waitForTimeout(1200);
        await shot("picks");
        const l = await page.evaluate((x) => fetch(`/api/lobbies/${x}`).then((r) => r.json()), id);
        ok(l.who.filter((w) => w.you).length === 1 && !l.you.guest, `person ${n}: in it as themself, on their own account`);
        await page.goto(`${BASE}/games`, { waitUntil: "load" });
        await rest();
        ok(/You’re in/.test(await page.locator("[data-open-lobbies]").innerText()), `person ${n}: Games says they're in it`);
        await page.locator("[data-open-lobbies]").screenshot({ path: path.join(OUT, `p${n}-games-in.png`) });
        await page.goto(`${BASE}/lobbies/${id}`, { waitUntil: "load" });
        await page.locator('[data-next="begin"]').click();
        await page.waitForSelector("[data-watch-clock]", { timeout: 60_000 });
        await page.waitForTimeout(2500);
        ok((await page.locator("form[data-watch-bar]:visible, [data-live-top]:visible").count()) === 0 && (await page.locator("[data-lobby-foot]").count()) === 1, `person ${n}: its watch along has nothing of the couch's on it`);
        await shot("watching");
        const during = await rowsNow();
        ok(!tables.some((t) => during.get(t) !== rows.get(t)), `person ${n}: and nobody's told they're watching`, tables.filter((t) => during.get(t) !== rows.get(t)));
        await page.locator('button[aria-label="Close"]').click();
        await page.waitForSelector("[data-lobby-in]", { timeout: 30_000 });
        ok((await page.evaluate((x) => fetch(`/api/lobbies/${x}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ do: "leave" }) }).then((r) => r.status), id)) < 300, `person ${n}: and out of it`);
        // The way back into a watch along that's going is this phone's own, and isn't what's looked for.
        await page.evaluate(() => Object.keys(localStorage).filter((k) => /watch/i.test(k)).forEach((k) => localStorage.removeItem(k)));

        const now = await rowsNow();
        const changed = tables.filter((t) => now.get(t) !== rows.get(t));
        ok(!changed.length, `person ${n}: nothing of theirs, the couch's or a game's has changed, in ${tables.length} tables`, changed);
        const after = await read("after");
        for (const k of Object.keys(theirs)) {
          const lost = said[k].split("\n").filter((x) => !after[k].includes(x)).concat(after[k].split("\n").filter((x) => !said[k].includes(x)).map((x) => `+${x}`));
          ok(!lost.length && !/lobb/i.test(after[k]), `person ${n}: ${k} says what it said (${after[k].length} letters)`, lost.slice(0, 6));
        }
        ok(!phone.errors.length, `person ${n}: no errors`, phone.errors.slice(0, 4));
      } catch (e) {
        await shot("stopped").catch(() => {});
        ok(false, `person ${n}: it ran to its end`, `${page.url().replace(BASE, "")} ${e.message.split("\n").slice(0, 2).join(" ")}`);
      } finally {
        await phone.close();
        await q("DELETE FROM lobby_seats WHERE user_id = $1 AND came_at >= $2", [me, t0]);
        await q("DELETE FROM lobby_started WHERE user_id = $1 AND season_id = $2 AND episode = $3 AND locked_at >= $4", [me, season, EP, t0]);
        await q("DELETE FROM session WHERE id = $1", [sid]);
      }
    }
  } finally {
    await q("DELETE FROM lobbies l WHERE made_at >= now() - interval '1 hour' AND NOT EXISTS (SELECT 1 FROM lobby_seats s WHERE s.lobby_id = l.id)");
    await pool.end();
  }
  process.exit(bad ? 1 : 0);
})().catch((e) => (console.error(e), process.exit(1)));
