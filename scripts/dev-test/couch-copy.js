// Dev-only: the biggest couch on a local copy of production's backup, walked as each person on it at a phone's size before a release (docs/RELEASE-5.md):
// Home as they have it and with Channels, Games, and for each show they follow Tonight, Games, Episodes, Cast; one game's page of every kind
// they play, one tab at a time; a league's three tabs, a matchup, and one game's page of every kind on it; then Start a game on their show, made with
// its first move, and undone. A picture of each first view (and of the whole page), its words, and what's wrong with it: a page error, a console
// error, an answer of 500, words like undefined or NaN, words cut short with no way to read them, anything wider than the phone, a picture that
// didn't load, a page that never settles.
//
//   node scripts/dev-test/couch-copy.js --db=restore_<name> --port=<port> --shots=<dir> [--who=1,2,3] [--height=844] [--only=home,games,shows,sport,start]
//
// It moves nobody's mark; the game it makes is undone, and a restore_ database on this machine is the only one it takes. The pictures have real
// people's faces and names: never committed. Prints people by number and pages by what they are. Exit 1 on a finding.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const DB = arg("db", "");
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^restore_\w+$/.test(DB) || !/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("--db=restore_<name>, on this machine");
url.pathname = `/${DB}`;
process.env.BASE = `http://localhost:${arg("port", "3152")}`;
const { open, BASE } = require("./browser");
const OUT = arg("shots", "");
const HEIGHT = Number(arg("height", "844"));
const ONLY = arg("only", "home,games,shows,sport,start").split(",");
const WHO = arg("who", "").split(",").filter(Boolean).map(Number);

let pages = 0;
let bad = 0;
const found = (where, what) => (bad++, console.log(`LOOK  ${where}: ${what}`));

/** What's wrong with the page as it stands: words first, then what sticks out, then pictures. */
const wrongs = () => {
  const text = document.body.innerText;
  const out = [];
  const odd = /\b(undefined|NaN|null|\[object Object\]|Invalid Date)\b/.exec(text);
  if (odd) out.push(`says "${text.slice(Math.max(0, odd.index - 40), odd.index + 30).replace(/\s+/g, " ")}"`);
  if (/Something went wrong|This page couldn.t load|Application error|didn.t load/i.test(text)) out.push("an error screen or a part that didn't load");
  if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`${document.documentElement.scrollWidth} px wide on a phone of ${innerWidth}`);
  const seen = (e) => {
    const r = e.getBoundingClientRect();
    return r.width > 4 && r.height > 4 && r.right > 0 && r.left < innerWidth && getComputedStyle(e).visibility !== "hidden";
  };
  const pics = [...document.images].filter((i) => seen(i) && i.complete && !i.naturalWidth && i.getBoundingClientRect().top < innerHeight * 3);
  if (pics.length) out.push(`${pics.length} pictures missing (${pics[0].currentSrc.slice(0, 80)})`);
  return out;
};

(async () => {
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const q = async (s, p) => (await c.query(s, p)).rows;
  const [{ couch_id: couch }] = await q("SELECT couch_id FROM couch_members GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 1");
  const people = await q(`SELECT m.user_id AS id FROM couch_members m WHERE m.couch_id = $1 ORDER BY m.joined_at`, [couch]);
  const tokens = [];
  try {
    for (const [i, u] of people.entries()) {
      const n = i + 1;
      if (WHO.length && !WHO.includes(n)) continue;
      const token = crypto.randomBytes(24).toString("base64url");
      await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '3 hours', now(), now())`, [crypto.randomUUID(), token, u.id]);
      tokens.push(token);
      const value = encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`);
      const read = async (p) => (await fetch(`${BASE}${p}`, { headers: { cookie: `better-auth.session_token=${value}` } })).json();
      const phone = await open({ width: 390, height: HEIGHT, motion: "reduce", front: true });
      const p = phone.page;
      await p.context().addCookies([{ name: "better-auth.session_token", value, url: BASE }]);
      let errors = [];
      p.on("pageerror", (e) => errors.push(`error: ${e.message.slice(0, 160)}`));
      p.on("console", (m) => m.type() === "error" && !/Failed to load resource|image\.tmdb\.org.*blocked by CORS/.test(m.text()) && errors.push(`console: ${m.text().slice(0, 160)}`));
      p.on("response", (r) => r.status() >= 500 && errors.push(`${r.status()} ${new URL(r.url()).pathname}`));
      const dir = path.join(OUT || ".", `p${n}`);
      if (OUT) fs.mkdirSync(dir, { recursive: true });
      const words = {};
      /** The page as it is now: settled, looked over, photographed. */
      const look = async (name) => {
        pages++;
        let was = "";
        let still = 0;
        for (const end = Date.now() + 25_000; Date.now() < end && still < 3; await p.waitForTimeout(450)) {
          const at = await p.evaluate(() => `${document.querySelectorAll('[aria-busy="true"], [data-loading], .animate-pulse').length}|${document.body.innerText}`).catch(() => "");
          still = at === was && at.startsWith("0|") && at.length > 30 ? still + 1 : 0;
          was = at;
        }
        if (still < 3) errors.push("never settled in 25 s");
        for (const w of [...(await p.evaluate(wrongs)), ...errors]) found(`person ${n}, ${name}`, w);
        errors = [];
        words[name] = (await p.evaluate(() => document.body.innerText)).replace(/\s*\n+\s*/g, " · ");
        if (!OUT) return;
        const file = path.join(dir, `${String(pages).padStart(3, "0")}-${name.replace(/[^\w]+/g, "-")}`);
        await p.screenshot({ path: `${file}.png` });
        await p.screenshot({ path: `${file}-whole.png`, fullPage: true });
      };
      const go = async (to, name) => {
        await p.goto(BASE + to, { waitUntil: "load" });
        await look(name);
      };

      if (ONLY.includes("home")) {
        const [was] = await q("SELECT hub FROM user_settings WHERE user_id = $1", [u.id]);
        for (const hub of ["channels", null]) {
          await q("INSERT INTO user_settings (user_id, hub) VALUES ($1, $2) ON CONFLICT (user_id) DO UPDATE SET hub = $2", [u.id, hub]);
          // Once unseen: a phone opens on the Home it kept, and hears which one is theirs as it does.
          await p.goto(`${BASE}/home`, { waitUntil: "load" });
          await p.waitForTimeout(2500);
          await go("/home", hub ? "home, channels" : "home");
        }
        await q("UPDATE user_settings SET hub = $2 WHERE user_id = $1", [u.id, was?.hub ?? null]);
        await go("/home?page=break", "every game");
        await go("/settings", "settings");
      }
      if (ONLY.includes("games")) await go("/games", "games page");

      const seasons = await q(
        `SELECT s.id, sh.slug, sh.kind, s.season_number AS n, (f.season_id IS NOT NULL) AS follows,
                (SELECT count(*)::int FROM league_memberships m JOIN leagues l ON l.id = m.league_id WHERE m.user_id = $1 AND l.deleted_at IS NULL AND l.settings->>'showId' = sh.slug AND l.settings->>'wikiSeason' = s.season_number::text) AS plays
           FROM show_seasons s JOIN shows sh ON sh.id = s.show_id LEFT JOIN show_follows f ON f.season_id = s.id AND f.user_id = $1
          WHERE f.season_id IS NOT NULL OR EXISTS (SELECT 1 FROM league_memberships m JOIN leagues l ON l.id = m.league_id WHERE m.user_id = $1 AND l.deleted_at IS NULL AND l.settings->>'showId' = sh.slug AND l.settings->>'wikiSeason' = s.season_number::text)
          ORDER BY (f.seen_through > 0) DESC NULLS LAST, plays DESC, sh.slug, s.season_number DESC`,
        [u.id]
      );
      const kindOf = (g) => String(g.gameType ?? "") + (g.name ?? "").split(" · ")[0].replace(/\d+/g, "");
      if (ONLY.includes("shows"))
        for (const s of seasons.filter((x) => x.kind !== "sport").slice(0, 6)) {
          for (const t of ["tonight", "games", "episodes", "cast"]) await go(`/show/${s.id}/${t}`, `${s.slug} ${s.n} ${t}`);
          const { games = [] } = await read(`/api/seasons/${s.id}/games?couch=${couch}`);
          const kinds = new Set();
          for (const g of games) {
            if (kinds.has(kindOf(g))) continue;
            kinds.add(kindOf(g));
            await go(`/show/${s.id}/game/${g.leagueId}`, `${s.slug} ${s.n} game ${kinds.size} ${g.gameType}`);
            // Its other tabs, as a tap opens them.
            const tabs = await p.locator('[role="tablist"] [role="tab"][aria-selected="false"]').evaluateAll((x) => x.map((t) => t.textContent.trim()));
            for (const t of tabs.slice(0, 4)) {
              await p.getByRole("tab", { name: t, exact: true }).first().click({ timeout: 5000 }).catch(() => {});
              await look(`${s.slug} ${s.n} game ${kinds.size} ${g.gameType} ${t}`);
            }
          }
        }
      if (ONLY.includes("sport")) {
        const L = seasons.find((x) => x.kind === "sport" && x.plays);
        if (L) {
          const league = (await q("SELECT league FROM season_events WHERE season_id = $1 LIMIT 1", [L.id]))[0]?.league ?? "football/nfl";
          for (const t of ["schedule", "games", "players"]) await go(`/league/${league}/${t}`, `${league} ${t}`);
          const events = await q(
            `SELECT e.event_id AS id, (e.starts_at > now()) AS ahead FROM season_events e WHERE e.league = $1 AND abs(extract(epoch FROM e.starts_at - now())) < 6 * 86400 ORDER BY abs(extract(epoch FROM e.starts_at - now()))`,
            [league]
          );
          for (const [k, e] of [["to come", events.find((x) => x.ahead)], ["begun", events.find((x) => !x.ahead)]]) if (e) await go(`/league/${league}/game/${e.id}`, `a matchup ${k}`);
          const kinds = new Set();
          for (const s of seasons.filter((x) => x.kind === "sport" && x.plays)) {
            const { games = [] } = await read(`/api/seasons/${s.id}/games?couch=${couch}`);
            for (const g of games) {
              if (kinds.has(kindOf(g)) || !g.you) continue;
              kinds.add(kindOf(g));
              await go(`/show/${s.id}/game/${g.leagueId}`, `a sport's game ${kinds.size} ${kindOf(g)}`);
            }
          }
        }
      }
      if (ONLY.includes("start")) {
        const before = (await q("SELECT id FROM leagues WHERE deleted_at IS NULL")).map((x) => x.id);
        // Everybody's place on every show, and when it last moved: a game made and taken back leaves them as they were.
        const places = async () => JSON.stringify(await q("SELECT user_id, season_id, seen_through, keep_up, seen_at FROM show_follows ORDER BY 1, 2"));
        const stood = await places();
        const s = seasons.find((x) => x.kind !== "sport" && x.follows);
        await go(`/show/${s.id}/games`, "start: its show's Games");
        await p.locator("[data-start-row]").first().click({ timeout: 10_000 });
        await look("start: the front");
        const face = p.locator("[data-ready-face]:visible, [data-ready-answer]:visible, [data-ready-start]:visible, [data-gallery-start]:visible").first();
        if (!(await face.count())) found(`person ${n}, start`, "nothing on the front to begin a game with");
        else {
          await face.click({ timeout: 10_000 });
          // A season they've seen whole asks first; Leave it leaves everything as it was.
          if (await p.locator("[data-again-ask]").waitFor({ timeout: 2500 }).then(() => true, () => false)) {
            await look("start: watch it again?");
            await p.locator("[data-again-no]").click();
            await p.waitForTimeout(1500);
            const none = (await q("SELECT id FROM leagues WHERE deleted_at IS NULL")).filter((x) => !before.includes(x.id)).length === 0;
            if (!none || (await places()) !== stood) found(`person ${n}, start`, "Leave it started one, or moved a place");
            await face.click({ timeout: 10_000 });
            await p.locator("[data-again-yes]").waitFor({ timeout: 5000 });
            await p.waitForTimeout(700);
            await p.locator("[data-again-yes]").click();
          }
          const made = await p.locator("[data-made-undo]").first().waitFor({ timeout: 25_000 }).then(() => true, () => false);
          if (!made) await look("start: after the first tap");
          else {
            // Undo is there for ten seconds: a picture of it, then Undo, and the page after.
            if (OUT) await p.screenshot({ path: path.join(dir, `${String(++pages).padStart(3, "0")}-start-made.png`) });
            const now = (await q("SELECT id FROM leagues WHERE deleted_at IS NULL")).filter((x) => !before.includes(x.id));
            if (now.length !== 1) found(`person ${n}, start`, `${now.length} games made by one tap`);
            await p.locator("[data-made-undo]").first().click({ timeout: 10_000 });
            await p.waitForTimeout(3000);
            await look("start: undone");
            const left = (await q("SELECT id FROM leagues WHERE deleted_at IS NULL")).filter((x) => !before.includes(x.id));
            if (left.length) found(`person ${n}, start`, "the game's still there after Undo");
            if ((await places()) !== stood) found(`person ${n}, start`, "Undo didn't put somebody's place on a show back where it was");
          }
        }
      }
      if (OUT) fs.writeFileSync(path.join(dir, "words.json"), JSON.stringify(words, null, 1));
      await phone.close();
      console.log(`person ${n}: done, ${pages} pages so far`);
    }
  } finally {
    await q("DELETE FROM session WHERE token = ANY($1)", [tokens]);
    await c.end();
  }
  console.log(`${pages} pages, ${bad} to look at`);
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
