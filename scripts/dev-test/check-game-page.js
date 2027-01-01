// Dev-only: a game's own page, every tab of it (src/new/show/game-page.tsx, league-page.tsx), as one of its people sees it on a phone. For each game: a picture of each tab's first screen and of
// the whole of it, and what's asked of every screen: no sideways scroll, no "undefined", NaN or [object, no words over words (overlaps.js), at most one yellow button, and its tabs there.
// Buttons and links under 44px to a thumb are listed, and fail nothing. A line a game and a summary; exit 1 on any failure.
//
//   node scripts/dev-test/kinds-played.js up --on=<season id> --kinds=picks,coop --people=6      (or new-fixture.js, blind.js --keep: any zt fixture's games)
//   node scripts/dev-test/check-game-page.js --prefix zt-es- --user zt_es_alex [--only <leagueId,...>] [--width 412] [--height 760] [--out <dir>]
//
// Needs: this folder's dev server (BASE) on a local database. Pictures go to --out (the OS temp folder's gys-game-page/ by default, never the repo: it's public). Writes nothing.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const { overlapsDown } = require("./overlaps");

const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);
const WIDTH = +arg("--width", 412);
const HEIGHT = +arg("--height", 760);
const USER = arg("--user", "zt_pt_tinkerer");
const ONLY = arg("--only", null)?.split(",") ?? null;
const OUT = arg("--out", path.join(os.tmpdir(), "gys-game-page"));
const PREFIX = arg("--prefix", "zt-pt-");
if (!/^zt-[a-z]+-$/.test(PREFIX)) throw new Error("--prefix must be a zt fixture's (zt-pt-, zt-nd-): never real leagues");

/** What's wrong with the screen as it stands. */
const wrong = (page) =>
  page.evaluate(() => {
    const root = document.querySelector("[data-game-page]");
    if (!root) return ["no page"];
    const seen = (el) => el.getBoundingClientRect().width > 0 && getComputedStyle(el).visibility !== "hidden" && !el.closest("[inert]");
    // A target drawn smaller than it takes a tap: its ::before is the rest of it.
    const size = (el) => {
      const [r, b] = [el.getBoundingClientRect(), getComputedStyle(el, "::before")];
      const more = b.position === "absolute" && b.content !== "none";
      return [Math.max(r.width, more ? parseFloat(b.width) || 0 : 0), Math.max(r.height, more ? parseFloat(b.height) || 0 : 0)];
    };
    const small = [...root.querySelectorAll("button, a")].filter(seen).map((el) => ({ el, at: size(el) })).filter(({ at }) => at[0] < 43.5 || at[1] < 43.5);
    const yellow = [...root.querySelectorAll("button, a")].filter((el) => seen(el) && getComputedStyle(el).backgroundColor === "rgb(255, 197, 49)").length;
    return [
      document.documentElement.scrollWidth > window.innerWidth + 1 && "sideways scroll",
      /undefined|NaN|\[object/.test(document.body.innerText) && "undefined or NaN in its words",
      yellow > 1 && `${yellow} yellow buttons`,
      small.length && `(small targets: ${small.slice(0, 4).map(({ el, at }) => `${(el.getAttribute("aria-label") || el.textContent || el.tagName).trim().slice(0, 24)} ${at.map(Math.round).join("x")}`).join("; ")})`,
    ].filter(Boolean);
  });

async function main() {
  const DB = process.env.AUTH_DATABASE_URL;
  if (!DB || !/localhost|127\.0\.0\.1/.test(DB)) throw new Error("needs a local database (.env.local)");
  const pool = new Pool({ connectionString: DB });
  const games = (
    await pool.query(
      `SELECT l.id, l.name, l.couch_id, l.state->'settings'->>'leagueTypeId' AS type, ss.id AS season_id
         FROM leagues l
         JOIN league_memberships m ON m.league_id = l.id JOIN "user" u ON u.id = m.user_id
         JOIN shows s ON s.slug = l.state->'settings'->>'showId'
         JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number = (l.state->'settings'->>'wikiSeason')::int
        WHERE l.slug LIKE $2 AND l.deleted_at IS NULL AND l.stage_of IS NULL AND u.username = $1
        ORDER BY l.created_at`,
      [USER, PREFIX + "%"]
    )
  ).rows.filter((g) => !ONLY || ONLY.includes(g.id));
  await pool.end();
  if (!games.length) throw new Error(`no games for ${USER} under ${PREFIX}`);
  fs.mkdirSync(OUT, { recursive: true });
  const { page, errors, close, settle } = await open({ user: USER, pass: "zt-pass-12345", width: WIDTH, height: HEIGHT });
  const fails = [];
  try {
    for (const [i, g] of games.entries()) {
      // The show opens on the couch you chose last (data.ts gys.couch): this game's.
      await page.goto(`${BASE}/home`);
      await page.evaluate((c) => localStorage.setItem("gys.couch", c), g.couch_id);
      await page.goto(`${BASE}/show/${g.season_id}/game/${g.id}`);
      await page.waitForSelector("[data-game-page]", { timeout: 45000 }).catch(() => {});
      await settle();
      await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
      const tabs = await page.locator("[data-league-tab-button]").evaluateAll((els) => els.map((e) => e.getAttribute("data-league-tab-button")));
      const bad = [];
      for (const t of tabs.length ? tabs : ["page"]) {
        if (tabs.length) await page.locator(`[data-league-tab-button="${t}"]`).click();
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.waitForTimeout(500);
        const file = path.join(OUT, `${String(i + 1).padStart(2, "0")}-${g.id.slice(0, 8)}-${t}`);
        // The first tab is what the page opens on: "-first" and "-full", so a picture sheet finds them.
        const name = t === (tabs[0] ?? "page") ? file.replace(/-[a-z]+$/, "") : file;
        await page.screenshot({ path: `${name}-first.png` });
        await page.screenshot({ path: `${name}-full.png`, fullPage: true });
        const over = (await overlapsDown(page, HEIGHT)).slice(0, 3).map(([a, b]) => `"${a}" over "${b}"`);
        bad.push(...[...(await wrong(page)), ...(over.length ? [`words over words: ${over.join("; ")}`] : [])].map((x) => `${t}: ${x}`));
      }
      const failed = bad.some((b) => !b.includes(": (small targets"));
      if (failed) fails.push(`${g.name} (${g.id})`);
      console.log(`${failed ? "FAIL" : "ok  "} ${g.name} (${g.id.slice(0, 8)}) · ${tabs.join(", ") || "one page"}${bad.map((b) => `\n       ${b}`).join("")}`);
    }
  } finally {
    await close();
  }
  if (errors.length) console.log(`page errors (${errors.length}):\n  ${[...new Set(errors)].slice(0, 8).join("\n  ")}`);
  console.log(`\n${games.length} games, ${fails.length} failing; pictures in ${OUT}`);
  process.exit(fails.length || errors.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
