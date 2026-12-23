// Dev-only: every page a person can reach, on a local copy of production's backup (docs/RELEASE-2.md): as each person in it, Home, the
// bell, Settings, each show's five tabs, each game's page, at a phone's size, looking for what breaks on real, old data: a page error, a console
// error, a read that answers 5xx, a page that never settles, words like undefined or NaN, anything wider than the screen, an error screen.
//
//   node scripts/dev-test/crawl-copy.js --port=<port> --db=restore_<name> [--shows=<slug,slug>] [--height=844] [--shots=<dir>] [--sports=2] [--deep]
//     [--max-minutes=<n>]
//
// Needs a server on that database (next start or next dev). The database must be a local restore_ one (scripts/restore-leagues.js): reading
// a page can settle what's come due in it, so never the dev database's real leagues. Sessions it makes go when it ends. --sports: how many
// of a sport's seasons a person opens (each week is one). --deep: a show's own pages too (release 3): each episode of its Episodes tab, Stats,
// every stat both ways, the table, each person, two side by side. --max-minutes: it stops there by itself and says how far it got (exit 2).
// Never a shell `timeout` instead: that kills the browser first, and reads as "Page crashed" (browser.js). Prints people by number and games by id, never a name. Exit 1 on a finding.
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const DB = arg("db", "");
if (!/^restore_\w+$/.test(DB)) throw new Error("--db=restore_<name>: a local copy of a backup");
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("local databases only");
url.pathname = `/${DB}`;
process.env.BASE = `http://localhost:${arg("port", "3045")}`;
const { open, BASE } = require("./browser");
const SHOWS = arg("shows", "").split(",").filter(Boolean);
const SHOTS = arg("shots", "");
const HEIGHT = Number(arg("height", "844"));

(async () => {
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const people = (await c.query('SELECT id FROM "user" ORDER BY username')).rows;
  const tokens = [];
  let pages = 0;
  let bad = 0;
  const until = Date.now() + Number(arg("max-minutes", "0") || Infinity) * 60000;
  let short = false;
  try {
    for (const [i, u] of people.entries()) {
      const token = crypto.randomBytes(24).toString("base64url");
      await c.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '3 hours', now(), now())`, [crypto.randomUUID(), token, u.id]);
      tokens.push(token);
      const value = encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`);
      const seasons = (
        await c.query(
          `SELECT DISTINCT ss.id, s.slug, s.kind, ss.season_number FROM show_seasons ss JOIN shows s ON s.id = ss.show_id
            WHERE EXISTS (SELECT 1 FROM show_follows f WHERE f.season_id = ss.id AND f.user_id = $1)
               OR EXISTS (SELECT 1 FROM league_memberships m JOIN leagues l ON l.id = m.league_id WHERE m.user_id = $1 AND l.deleted_at IS NULL AND l.state->'settings'->>'showId' = s.slug AND l.state->'settings'->>'wikiSeason' = ss.season_number::text)
            ORDER BY s.slug, ss.season_number DESC`,
          [u.id]
        )
      ).rows.filter((s) => !SHOWS.length || SHOWS.includes(s.slug));
      const sports = seasons.filter((s) => s.kind === "sport").slice(0, Number(arg("sports", "2")));
      const list = ["/", "/ (the bell)", "/settings"];
      for (const s of [...seasons.filter((x) => x.kind !== "sport"), ...sports]) {
        for (const t of ["tonight", "games", "episodes", "cast", "chat"]) list.push(`/show/${s.id}/${t}`);
        const games = (await c.query(`SELECT l.id FROM leagues l JOIN league_memberships m ON m.league_id = l.id WHERE m.user_id = $1 AND l.deleted_at IS NULL AND l.state->'settings'->>'showId' = $2 AND l.state->'settings'->>'wikiSeason' = $3 ORDER BY l.created_at`, [u.id, s.slug, String(s.season_number)])).rows;
        for (const g of games) list.push(`/show/${s.id}/game/${g.id}`);
        if (args.includes("--deep") && s.kind !== "sport") {
          const read = async (p) => (await fetch(`${BASE}/api/seasons/${s.id}/${p}`, { headers: { cookie: `better-auth.session_token=${value}` } })).json();
          const couch = (await c.query("SELECT m.couch_id AS id FROM couch_members m JOIN leagues l ON l.couch_id = m.couch_id WHERE m.user_id = $1 AND l.deleted_at IS NULL AND l.settings->>'showId' = $2 LIMIT 1", [u.id, s.slug])).rows[0]?.id;
          const q = couch ? `?couch=${couch}` : "";
          const [stats, eps] = [await read(`every-stat${q}`), (await c.query("SELECT number FROM season_episodes WHERE season_id = $1 ORDER BY number", [s.id])).rows];
          for (const e of eps) list.push(`/show/${s.id}/episodes?page=ep${e.number}`);
          const base = `/show/${s.id}/cast`;
          list.push(`${base}?view=stats`, `${base}?view=faces`, `${base}/table`);
          const kinds = (stats.parts ?? []).flatMap((p) => p.stats.map((x) => x.key)).concat(stats.votes?.length ? ["votes:stayed", "votes:against", "votes:most", "votes:right", "votes:chart"] : [], (stats.games ?? []).map((g) => `points:${g.id}`));
          for (const k of kinds) list.push(`${base}/stats/${encodeURIComponent(k)}`, `${base}/stats/${encodeURIComponent(k)}?by=episode`);
          const who = (stats.people ?? []).map((x) => encodeURIComponent(x.name));
          for (const w of who) list.push(`${base}/people/${w}`);
          if (who.length > 1) list.push(`${base}/people/${who[0]}/with/${who[who.length - 1]}`);
        }
      }
      const { page, close } = await open({ width: 390, height: HEIGHT });
      await page.context().addCookies([{ name: "better-auth.session_token", value, url: BASE }]);
      let found = [];
      page.on("pageerror", (e) => found.push(`page error: ${e.message.slice(0, 200)}`));
      page.on("console", (m) => m.type() === "error" && !/Failed to load resource|favicon|blocked by CORS policy/.test(m.text()) && found.push(`console: ${m.text().slice(0, 200)}`));
      page.on("response", (r) => r.status() >= 500 && found.push(`${r.status()} ${new URL(r.url()).pathname}`));
      for (const at of list) {
        if (Date.now() > until) { short = true; break; }
        found = [];
        pages++;
        await page.goto(`${BASE}${at.split(" ")[0]}`, { waitUntil: "domcontentloaded" });
        if (at.endsWith("(the bell)")) await page.locator('button[aria-label^="Notifications"]').first().click({ timeout: 20000 }).catch(() => console.log(`       person ${i + 1} has no bell (nobody lets them in yet, or no couch)`));
        let last = "";
        let since = Date.now();
        const t0 = Date.now();
        // Settled: nothing on it says it's loading, there are words, and they've stood still a second.
        while (Date.now() - since < 1000 && Date.now() - t0 < 30000) {
          const now = await page.evaluate(() => ({ words: document.body.innerText.replace(/\d+/g, "#"), busy: [...document.querySelectorAll('[aria-busy="true"]')].some((e) => e.getClientRects().length) })).catch(() => ({ words: "", busy: true }));
          if (now.words !== last || now.busy || now.words.trim().length < 60) { last = now.words; since = Date.now(); }
          await page.waitForTimeout(120);
        }
        const s = await page.evaluate(() => ({ words: document.body.innerText, wide: document.documentElement.scrollWidth - innerWidth, error: !!document.querySelector("[data-tab-error],[data-error-page]"), busy: [...document.querySelectorAll('[aria-busy="true"]')].some((e) => e.getClientRects().length) }));
        if (/\b(undefined|NaN|\[object Object\])\b|Application error|Something went wrong/.test(s.words)) found.push(`words: ${(/.{0,40}(undefined|NaN|\[object Object\]|Application error|Something went wrong).{0,40}/.exec(s.words) || [""])[0].replace(/\s+/g, " ")}`);
        // An address that isn't a page's falls back to the tab, which would read as that page being well (each game's did, till 2026-12-22). One game of a
        // sport's is on its matchup's page.
        const there = await page.evaluate(() => location.pathname + location.search);
        if (/\/game\/|\?page=|\/stats\/|\/people\//.test(at) && decodeURIComponent(there) !== decodeURIComponent(at) && !/^\/league\/.*\/game\//.test(there)) found.push(`ended up at ${there}`);
        if (s.wide > 1) found.push(`${s.wide} px wider than the screen`);
        if (s.error) found.push("an error screen");
        if (s.busy) found.push("still loading after it settled");
        if (s.words.trim().length < 60) found.push(`nearly empty: ${s.words.trim().length} characters`);
        if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, `p${i + 1}-${String(pages).padStart(3, "0")}.png`), fullPage: true }); }
        if (found.length) { bad++; console.log(`p${i + 1} #${pages} ${at}\n    ${[...new Set(found)].join("\n    ")}`); }
      }
      await close();
      if (short) { console.log(`stopped at ${arg("max-minutes")} minutes: person ${i + 1}, with ${pages} pages seen`); break; }
      console.log(`person ${i + 1}: ${list.length} pages`);
    }
  } finally {
    await c.query("DELETE FROM session WHERE token = ANY($1::text[])", [tokens]);
    await c.end();
  }
  console.log(`${pages} pages, ${bad} with something to look at`);
  process.exit(bad ? 1 : short ? 2 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
