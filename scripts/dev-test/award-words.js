// Every page of an award show, and one tap into everything on each: what's said on it, and to a screen reader, that isn't true of an award show (episode, finale, premiere, season, cast). It has one
// night, nobody goes home from it, and there's nothing to come back to next week.
//
// Needs a server running on a throwaway database (it taps things, and some of them write), somebody in it who follows the show, and what its pages are.
//   BASE=http://localhost:3297 DB=<its address> BETTER_AUTH_SECRET=<its secret> node scripts/dev-test/award-words.js --season=<id> --user=<id> [--width=412] [--tag=before] [--out=<folder>] [--only=tonight,games]
//     [--no-taps] [--all-pictures]
// Writes <out>/<tag>-<width>-<page>.png, one more for each tap that says something it shouldn't, and <out>/<tag>-<width>.json. Prints what it found, each line once. Exits 1 if anything was.
/* eslint-disable @typescript-eslint/no-require-imports -- a plain node script */
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");
const { open } = require("./browser");

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `=${d}`).split("=").slice(1).join("=");
const has = (k) => process.argv.includes(`--${k}`);
const [season, user, width, tag, out] = [arg("season"), arg("user"), Number(arg("width", 412)), arg("tag", "walk"), arg("out", "award-words")];
const BASE = process.env.BASE;
const WRONG = /\b(shows? \d+|episodes?|eps?\.? ?\d+|finales?|premieres?|premiered|seasons?|cast|castaways?|regulars?|made with chatgpt|who went home|went home|eliminat\w+|voted out)\b/i;
// What a walk never taps: it would end the walk, or reach somebody outside.
const NEVER = /^you: |^(about|privacy|help|terms|game your show)\b|\b(nfl|nba|mlb|nhl)\b|sign out|log out|delete|end (this|the) game|leave|remove|unfollow|stop following|share|copy|download|trailer|imdb|youtube|install/i;
// What changes where they are is tapped last on a page (and only looked into: its own Yes isn't tapped).
const LAST = /seen it|seen up to|not yet|watched/i;

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const db = new Client({ connectionString: process.env.DB });
  await db.connect();
  const q = async (...x) => (await db.query(...x)).rows;
  const token = crypto.randomBytes(24).toString("base64url");
  await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '6 hours', now(), now())`, [crypto.randomUUID(), token, user]);
  const games = await q("SELECT l.id, l.name FROM leagues l JOIN league_memberships m ON m.league_id = l.id AND m.user_id = $2 JOIN show_seasons ss ON ss.id = $1 JOIN shows s ON s.id = ss.show_id AND s.slug = l.settings->>'showId' AND ss.season_number::text = l.settings->>'wikiSeason' ORDER BY l.created_at, l.name", [season, user]);
  const s = `/show/${season}`;
  const pages = [
    ["home", "/home"], ["games-all", "/games"], ["chat-all", "/chat"],
    ["tonight", `${s}/tonight`], ["episodes", `${s}/episodes`], ["games", `${s}/games`], ["chat", `${s}/chat`],
    ["rules", `${s}/games?page=how-it-works`], ["extras", `${s}/games?page=extras`], ["record", `${s}/episodes?page=record&ep=1`], ["watch", `${s}/tonight?page=watch&ep=1`], ["reveal", `${s}/tonight?page=reveal&ep=1`], ["stats", `${s}/episodes?page=stats`],
    ["backstage", `${s}/backstage`], ["start", `${s}/games`, "Start a game"], ["lobbies", `/lobbies/show/${season}`],
    ...games.flatMap((g, i) => [[`game${i + 1}`, `${s}/game/${g.id}`], [`game${i + 1}-settings`, `${s}/game/${g.id}?page=game-settings`]]),
  ].filter(([n]) => arg("only", "") === "" || arg("only", "").split(",").includes(n));
  const b = await open({ width, height: 760 });
  const { page } = b;
  const found = new Map();
  const broke = [];
  page.on("pageerror", (e) => broke.push(`page error: ${e.message.slice(0, 200)}`));
  page.on("response", (r) => r.status() >= 500 && r.url().startsWith(BASE) && broke.push(`${r.status()} ${r.url().replace(BASE, "").slice(0, 120)}`));
  // What the page says, each piece once: what's drawn, and what's only said aloud or shown in a field.
  const says = () =>
    page.evaluate(() => {
      const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden"; };
      const lines = document.body.innerText.split("\n").map((t) => t.replace(/\s+/g, " ").trim()).filter(Boolean);
      const aloud = [...document.querySelectorAll("[aria-label],[title],[alt],[placeholder],[aria-description]")].flatMap((e) => ["aria-label", "title", "alt", "placeholder", "aria-description"].map((a) => e.getAttribute(a)).filter(Boolean).map((t) => `(aloud) ${t}`));
      const hidden = [...document.querySelectorAll(".sr-only")].map((e) => `(aloud) ${e.textContent}`);
      return { lines: [...new Set([...lines, ...aloud, ...hidden, `(tab) ${document.title}`])], wide: document.documentElement.scrollWidth > innerWidth + 1, any: [...document.querySelectorAll("button")].some(seen) };
    });
  // Another show's line ("Survivor 51, Ep 1" on Games) is right to say episode.
  const others = (await q("SELECT DISTINCT s.name FROM shows s JOIN show_seasons ss ON ss.show_id = s.id WHERE s.kind <> 'awards'")).map((r) => r.name.replace(/^The /, "").toLowerCase()).filter((n) => n.length > 3);
  const note = (where, lines) => lines.filter((l) => WRONG.test(l) && !others.some((n) => l.toLowerCase().includes(n))).filter((l) => !found.has(l) && found.set(l, where));
  const TAPS = 'button:visible, a:visible, [role="button"]:visible, [role="tab"]:visible, [role="switch"]:visible, summary:visible';
  // Filled in: what it says hasn't changed for two seconds, and it's more than its frame (a busy computer takes its time).
  const settled = async () => {
    for (let i = 0, was = "", same = 0; i < 60 && same < 4; i++) {
      const now = await page.evaluate(() => document.body.innerText).catch(() => "");
      same = now === was && now.split("\n").length > 6 && !(await page.locator(".animate-pulse:visible, [aria-busy=true]:visible").count().catch(() => 1)) ? same + 1 : 0;
      was = now;
      await page.waitForTimeout(500);
    }
  };
  const load = async (to) => {
    await page.goto(BASE + to, { timeout: 180000, waitUntil: "domcontentloaded" }).catch((e) => broke.push(`${to}: ${e.message.slice(0, 120)}`));
    await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
    await settled();
  };
  const labelOf = (el) => el.evaluate((e) => ((e.getAttribute("aria-label") || e.innerText || "") + "").replace(/\s+/g, " ").trim().slice(0, 80)).catch(() => "");
  const shot = (n) => page.screenshot({ path: path.join(out, `${tag}-${width}-${n}.png`) }).catch(() => {});
  const all = {};
  try {
    const value = encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`);
    await page.context().addCookies([{ name: "better-auth.session_token", value, url: BASE }, { name: "gys_tour", value: "off", url: BASE }]);
    for (const [name, to, first] of pages) {
      // (`first`: what's tapped on it to get there. Start a game is a page over the one you're on.)
      const go = async (x) => { await load(x); if (first) { await page.getByRole("button", { name: first }).first().click({ timeout: 8000 }).catch(() => broke.push(`${name}: no "${first}" to tap`)); await settled(); } };
      await go(to);
      const base = await says();
      all[name] = base.lines;
      if (base.wide) broke.push(`${name}: wider than the phone`);
      const bad = note(name, base.lines);
      await shot(name);
      console.log(`== ${name}: ${base.lines.length} lines, ${bad.length} wrong`);
      bad.forEach((l) => console.log(`   ${l.slice(0, 220)}`));
      if (has("no-taps")) continue;
      const els = page.locator(TAPS);
      const labels = [];
      for (let i = 0, n = await els.count(); i < n; i++) labels.push({ i, l: await labelOf(els.nth(i)) });
      const once = labels.filter((x, i) => x.l && !NEVER.test(x.l) && labels.findIndex((y) => y.l === x.l) === i).sort((a, z) => Number(LAST.test(a.l)) - Number(LAST.test(z.l)));
      const tabs = new Set(["Home", "Games", "Chat", "Parties", "Settings", "Back"]);
      for (const { i, l } of once) {
        if (tabs.has(l)) continue;
        const at = page.locator(TAPS).nth(i);
        if ((await labelOf(at)) !== l) await go(to);
        const el = page.locator(TAPS).nth(i);
        if ((await labelOf(el)) !== l) continue;
        const was = page.url();
        if (!(await el.click({ timeout: 3000 }).then(() => true, () => false))) continue;
        await page.waitForTimeout(900);
        await page.waitForLoadState("networkidle", { timeout: 4000 }).catch(() => {});
        const now = await says();
        const key = `${name} > ${l.slice(0, 50)}`;
        all[key] = now.lines.filter((x) => !base.lines.includes(x));
        if (now.wide) broke.push(`${key}: wider than the phone`);
        // (A tap on the show's own page that goes to somebody else's, a sport's tab say, isn't about it.)
        const away = to.includes(season) && !page.url().includes(season);
        const wrong = away ? [] : note(key, all[key]);
        if (wrong.length || has("all-pictures")) await shot(`${name}-${l.replace(/[^a-z0-9]+/gi, "-").slice(0, 30)}`);
        if (wrong.length) console.log([` > ${l.slice(0, 60)}`, ...wrong.map((x) => `   ${x.slice(0, 220)}`)].join("\n"));
        if (page.url() !== was || all[key].length) await go(to);
      }
    }
  } finally {
    fs.writeFileSync(path.join(out, `${tag}-${width}.json`), JSON.stringify({ found: [...found], broke: [...new Set(broke)], all }, null, 1));
    await b.close();
    await q("DELETE FROM session WHERE token = $1", [token]);
    await db.end();
  }
  console.log(`\n${found.size} things said that aren't true of an award show`);
  [...new Set(broke)].forEach((x) => console.log("BROKE", x));
  process.exit(found.size ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
