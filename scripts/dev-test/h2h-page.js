/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// Dev-only: pictures of a head to head league's own pages in the app (docs/design-round/h2h-spec.md), in every state its episodes give. Needs the league
// `h2h-world.js up` makes (--kind for how many play it) and a server on that database:
//
//   BASE=http://localhost:<port> node scripts/dev-test/h2h-page.js --db=restore_<name> --out=<dir> [--width=412] [--height=760] [--at=5,1,12] [--others=3]
//        [--only=matchup,last,team,season,person,other,games,tonight,reveal,along,watcher] [--name=<prefix>]
//
// --at: the episode everybody's seen, one set of pictures each (by default, where `up` left them); --others: everybody else's own, so a game waits for them.
// Each is the first view, <name>.png, and the whole page, <name>-whole.png. It says what doesn't fit: anything wider than the phone, and a name cut off.
// The marks it moves and the watcher it makes are put back.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Client } = require("pg");
const { open, BASE } = require("./browser");
const { marksOf } = require("./h2h-marks");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!["localhost", "127.0.0.1"].includes(url.hostname) || !/^restore_\w+$/.test(arg("db"))) throw new Error("--db=restore_<name>, on this machine");
url.pathname = `/${arg("db")}`;
const w = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "..", ".ui-atlas", "h2h-lab", "world.json"), "utf8"));
const OUT = arg("out", path.join(__dirname, "..", "..", ".ui-atlas", "h2h-lab", "page"));
const only = arg("only").split(",").filter(Boolean);
const WIDTH = Number(arg("width", "412"));
const WATCHER = "zt_h2hw_watch";

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const db = new Client({ connectionString: url.toString() });
  await db.connect();
  const q = async (sql, p) => (await db.query(sql, p)).rows;
  const { members, set: mark, back } = await marksOf(q, w);
  const { page, quiet, errors, close } = await open({ width: WIDTH, height: Number(arg("height", "760")) });
  const as = async (cookie) => {
    await page.context().clearCookies();
    await page.context().addCookies([{ name: cookie.slice(0, cookie.indexOf("=")), value: cookie.slice(cookie.indexOf("=") + 1), url: BASE }, { name: "gys_tour", value: "off", url: BASE }]);
  };
  const game = `/show/${w.seasonId}/game/${w.league}`;
  const shot = async (n) => {
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(OUT, `${n}.png`) });
    await page.screenshot({ path: path.join(OUT, `${n}-whole.png`), fullPage: true });
    const off = await page.evaluate(() => {
      const out = [], wide = document.documentElement.clientWidth;
      if (document.documentElement.scrollWidth > wide + 1) out.push(`the page is ${document.documentElement.scrollWidth} wide`);
      const roots = [...document.querySelectorAll('[role="dialog"]'), ...document.querySelectorAll('[role="tabpanel"]')];
      for (const e of roots.flatMap((r) => [...r.querySelectorAll("*")])) {
        const b = e.getBoundingClientRect();
        if (!b.width || !e.innerText || e.children.length) continue;
        if (b.right > wide + 1 || b.left < -1) out.push(`off the side: ${e.innerText.slice(0, 40)}`);
        const s = getComputedStyle(e);
        if (e.scrollWidth > e.clientWidth + 1 && s.overflow !== "visible" && s.textOverflow === "ellipsis") out.push(`cut off: ${e.innerText.slice(0, 40)}`);
      }
      return [...new Set(out)].slice(0, 8);
    });
    console.log(`${n}: ${(await page.evaluate(() => ([...document.querySelectorAll('[role="dialog"]')].map((d) => d.innerText).filter((t) => t.trim()).at(-1) ?? document.querySelector('[role="tabpanel"]')?.innerText ?? document.body.innerText))).replace(/\s+/g, " ").slice(0, 420)}${off.length ? `\n   !! ${off.join(" / ")}` : ""}`);
  };
  const go = async (u) => {
    await page.goto(`${BASE}${u}`, { waitUntil: "load", timeout: 180000 });
    await quiet(700, 40000);
    await page.locator('[role="tabpanel"]').first().waitFor({ timeout: 60000 }).catch(() => console.log(`nothing came at ${u.split("?")[1] ?? "the page"}`));
    await page.locator('[data-h2h-page="loading"]').waitFor({ state: "detached", timeout: 30000 }).catch(() => {});
  };
  const wants = (k) => !only.length || only.includes(k);
  try {
    const pre = arg("name");
    for (const at of (arg("at") || String(w.through)).split(",").map(Number)) {
      for (const m of members) await mark(m.id, m.id === w.user ? at : Number(arg("others") || at));
      const n = `${pre ? `${pre}-` : ""}${String(at).padStart(2, "0")}`;
      await as(w.cookie);
      if (wants("matchup")) { await go(game); await shot(`${n}-matchup`); }
      if (wants("last") && at > 0) { await go(`${game}?tab=matchup&ep=${at}`); await shot(`${n}-last`); }
      if (wants("other") && at > 0) {
        await go(`${game}?tab=matchup&ep=${at}`);
        const row = page.locator("[data-h2h-rest] button").first();
        if (await row.count()) { await row.click(); await page.waitForTimeout(1500); await shot(`${n}-other`); }
      }
      if (wants("team")) { await go(`${game}?tab=mine`); await shot(`${n}-team`); }
      if (wants("season")) { await go(`${game}?tab=standings`); await shot(`${n}-season`); }
      if (wants("person")) {
        await go(`${game}?tab=standings`);
        const row = page.locator("[data-h2h-stands]:not(.chosen)").first();
        if (await row.count()) { await row.click(); await page.waitForTimeout(1500); await shot(`${n}-person`); }
      }
      // The same matchup away from its page: the Games tab, Tonight, and the watch along's games while the next one's on.
      if (wants("games")) { await go(`/show/${w.seasonId}/games`); await shot(`${n}-games`); }
      if (wants("tonight")) { await go(`/show/${w.seasonId}/tonight`); await shot(`${n}-tonight`); }
      // The episode's reveal, played again from the Episodes tab, as far as this game's card.
      if (wants("reveal") && at > 0) {
        await page.goto(`${BASE}/show/${w.seasonId}/episodes`, { waitUntil: "load", timeout: 180000 });
        await quiet(700, 40000);
        await page.locator(`[data-ep-replay="${at}"], [data-replay-reveal]`).first().click().catch(() => console.log("no reveal to play again"));
        await page.locator("[data-stage]").waitFor({ timeout: 60000 }).catch(() => {});
        await quiet(700, 40000);
        const card = page.locator("[data-reveal-duel]");
        for (let i = 0; i < 20 && !(await card.count()); i++) { await page.locator("[data-stage]").focus({ timeout: 2000 }).catch(() => {}); await page.keyboard.press("ArrowRight"); await page.waitForTimeout(700); }
        if (await card.count()) {
          await shot(`${n}-reveal`);
          const more = await page.evaluate(() => { const s = document.querySelector("[data-stage]"); return s.scrollHeight - s.clientHeight; });
          const size = page.viewportSize();
          await page.setViewportSize({ width: size.width, height: size.height + more });
          await page.waitForTimeout(500);
          await page.screenshot({ path: path.join(OUT, `${n}-reveal-whole.png`) });
          await page.setViewportSize(size);
        } else { console.log("no head to head in the reveal"); await shot(`${n}-reveal-none`); }
      }
      if (only.includes("along")) {
        await go(`/show/${w.seasonId}/tonight?page=watch&ep=${at + 1}`);
        // (It starts watching it for real, so it's the last of a run.)
        await page.locator('[data-start="stream"]').first().click().catch(() => console.log("the watch along didn't start"));
        await page.waitForTimeout(4000);
        await quiet(700, 40000);
        await shot(`${n}-along-start`);
        const door = page.locator(`[data-wa-door="${w.league}"]`).first();
        if (await door.count()) { await door.click().catch(() => {}); await page.waitForTimeout(1500); } else console.log("no game of theirs in the watch along");
        await shot(`${n}-along`);
      }
      if (only.includes("watcher")) {
        const token = crypto.randomBytes(24).toString("hex");
        await q(`INSERT INTO "user" (id, name, username, "displayUsername", email, "emailVerified", "createdAt", "updatedAt") VALUES ($1, 'Wes', $1, $1, $1 || '@example.com', true, now(), now()) ON CONFLICT DO NOTHING`, [WATCHER]);
        await q("INSERT INTO couch_members (couch_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING", [w.couch, WATCHER]);
        await q("INSERT INTO show_follows (user_id, season_id, following, seen_through) VALUES ($1, $2, true, $3) ON CONFLICT (user_id, season_id) DO UPDATE SET seen_through = $3", [WATCHER, w.seasonId, at]);
        await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '1 hour', now(), now())`, [crypto.randomUUID(), token, WATCHER]);
        await as(`better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}`);
        await go(game); await shot(`${n}-watcher`);
        await go(`${game}?tab=matchup`); await shot(`${n}-watcher-matchup`);
        await go(`${game}?tab=standings`); await shot(`${n}-watcher-season`);
      }
    }
    if (errors.length) console.log("page errors:", [...new Set(errors)].slice(0, 5).join(" / ").slice(0, 600));
  } finally {
    await back();
    await q(`DELETE FROM "user" WHERE id = $1`, [WATCHER]);
    await db.end();
    await close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
