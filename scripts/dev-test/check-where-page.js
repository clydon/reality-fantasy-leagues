/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
// Where everyone is on a season (src/new/watching/where-you-are.tsx; the user, 2026-12-25), by each of its doors, in the app's own pages from this
// checkout's source (page-here.js), on new-fixture.js's couch with real names, the shows in the real ones' pictures, and more people beside them:
//   Kim only watches Survivor (at 4 of 5 out), Sam plays it (at 3, results in to 5); Riley, Alex and Jordan are further on, Jordan not saying where.
//
//   watch   Kim: everybody's face on their number, and by name with what they've still to watch, nobody ever "behind"; one ahead tapped, one back tapped,
//           before the first one: the yellow says what it shows or hides, and nothing's sent till it's pressed; then it's saved, and Undo puts it back
//   plays   Sam: nothing before 3 to tap; 4, then 5 tapped: their reveals are next, and nothing's sent; pressed, his reveal of Episode 4 opens
//   home    Home's faces open it too, with what else Home has: a note for whoever's further back, my games, the story so far
//   person  somebody's row opens them, and back is here
//   crowd   twelve on it   long   30 episodes, 26 of them out   team   a team's season of games
//
//   node scripts/dev-test/check-where-page.js <pictures folder> [--w=412 --h=760] [--only=watch,plays] [--root=<another checkout's src and db>: its pictures
//        alone, for a before beside an after] [--port=3168]
//
// A local database only (.env.local), migrated; every row is zt's and is taken out after. Through the turn queue: a browser. Exit 1 on a failure.
const fs = require("fs");
const path = require("path");
const args = process.argv.slice(2);
const arg = (k, d = "") => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
require("dotenv").config({ path: path.join(__dirname, "..", "..", ".env.local"), quiet: true });
const { Pool } = require("pg");
const OUT = args.find((a) => !a.startsWith("--"));
if (!OUT) throw new Error("check-where-page.js <a folder for the pictures>");
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!["localhost", "127.0.0.1"].includes(url.hostname)) throw new Error("a local database only");
const PORT = Number(arg("port", "3168"));
const [W, H] = [Number(arg("w", "412")), Number(arg("h", "760"))];
const ONLY = arg("only").split(",").filter(Boolean);
/** Another checkout's pages: looked at, not checked. */
const BEFORE = !!arg("root");
process.env.BASE = `http://127.0.0.1:${PORT}`;
for (const k of ["ANTHROPIC_API_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY", "XAI_API_KEY", "LLM_BROWSER_API_URL", "LLM_BROWSER_API_KEY", "RESEND_API_KEY", "VAPID_PRIVATE_KEY", "NEXT_PUBLIC_VAPID_PUBLIC_KEY"]) process.env[k] = "";

let bad = 0;
const say = (ok, what, saw = "") => {
  if (BEFORE) return;
  if (!ok) bad++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || saw === "" ? "" : `: ${JSON.stringify(saw).slice(0, 500)}`}`);
};
const flat = (t) => (t ?? "").replace(/\s+/g, " ").trim();

(async () => {
  const fixture = require("./new-fixture");
  const sports = require("./many-sports");
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const q = async (s, p) => (await pool.query(s, p)).rows;
  fs.mkdirSync(OUT, { recursive: true });
  await sports.down(pool);
  const fx = await fixture.up(pool, { art: true });
  let app;
  const phones = [];
  try {
    for (const [who, id] of Object.entries(fx.users)) await q(`UPDATE "user" SET name = $2 WHERE id = $1`, [id, who[0].toUpperCase() + who.slice(1)]);
    await q("UPDATE user_settings SET share_where = false WHERE user_id = $1", [fx.users.jordan]);
    /** Somebody more on the couch, who only watches. */
    const join = async (name, at) => {
      const id = `ztnd${name.toLowerCase()}${Math.random().toString(36).slice(2, 12)}`;
      const user = `zt_nd_${name.toLowerCase()}`;
      await q(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", "createdAt", "updatedAt") VALUES ($1, $2, $3, true, $4, $4, now(), now())`, [id, name, `${user}@example.invalid`, user]);
      await q(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") SELECT $1 || 'a', $1, 'credential', $1, password, now(), now() FROM account WHERE "userId" = $2`, [id, fx.users.alex]);
      await q("INSERT INTO user_settings (user_id) VALUES ($1) ON CONFLICT DO NOTHING", [id]);
      await q("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'member')", [fx.couchId, id]);
      for (const [season, seen] of at) await q("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, $3)", [id, season, seen]);
      return id;
    };
    const kim = await join("Kim", [[fx.seasonId, 4], [fx.traitorsSeasonId, 2]]);
    const markOf = async (user, season = fx.seasonId) => (await q("SELECT seen_through AS n FROM show_follows WHERE user_id = $1 AND season_id = $2", [user, season]))[0]?.n;

    app = await require("./page-here").serve({ port: PORT, db: url.pathname.slice(1) });
    const { open } = require("./browser");
    const phone = async (who) => {
      const b = await open({ user: `zt_nd_${who}`, pass: fixture.PASSWORD, width: W, height: H, motion: "reduce", keep: true });
      b.sent = [];
      b.page.on("request", (r) => !["GET", "HEAD"].includes(r.method()) && /\/api\//.test(r.url()) && !/watching|visits|here|seen-screen|client|push/.test(r.url()) && b.sent.push(`${r.method()} ${r.url().replace(process.env.BASE, "")}`));
      b.page.on("pageerror", (e) => say(false, "no error on the page", String(e).slice(0, 300)));
      phones.push(b);
      return b;
    };
    const shot = async (page, name) => (await page.waitForTimeout(650), await page.screenshot({ path: path.join(OUT, `${name}-${W}.png`) }));
    const sheetOf = (page) => page.locator("[role=dialog][data-open]").last();
    /** Its sheet, by where I am at the top of its Tonight (`faces`: by everybody's faces there). */
    const openOn = async (page, season, door = "[data-mark-door], [data-progress-mark]") => {
      await page.goto(`${process.env.BASE}/show/${season}/tonight`, { waitUntil: "domcontentloaded" });
      await page.locator(door).first().waitFor({ timeout: 60000 });
      await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(900);
      await page.locator(door).first().click();
      const s = sheetOf(page);
      await s.waitFor({ timeout: 15000 });
      if (!BEFORE) await s.locator("[data-where-ask]").waitFor({ timeout: 20000 });
      await page.waitForTimeout(900);
      return s;
    };
    const wide = (page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    const at = (s, n) => s.locator(`[data-episode="${n}"]`);
    const part = async (name, look) => {
      if (ONLY.length && !ONLY.includes(name)) return;
      try {
        await look();
      } catch (e) {
        if (BEFORE) return console.log(`      ${name}: ${String(e).slice(0, 200)}`);
        say(false, `${name}: it got to the end`, String(e.stack ?? e).slice(0, 500));
        await phones.at(-1)?.page.screenshot({ path: path.join(OUT, `failed-${name}-${W}.png`) }).catch(() => {});
      }
    };

    await part("watch", async () => {
      const b = await phone("kim");
      const s = await openOn(b.page, fx.seasonId);
      await shot(b.page, "watch");
      if (BEFORE) return;
      const text = flat(await s.innerText());
      say(/where everyone is/i.test(await s.locator("h2").innerText()) && /ZT Survivor 51/i.test(text), "its name, and the show's over it", text.slice(0, 80));
      say((await s.locator("[data-episode]").count()) === 5 && (await s.locator("[data-to-come-episode]").count()) === 8, "a number an episode: five out, eight to come");
      const rows = (await s.locator("[data-who-row]").allInnerTexts()).map(flat);
      say(JSON.stringify(rows) === JSON.stringify(["Alex All caught up", "Riley All caught up", "Sam 2 to watch"]), "everybody by name, the furthest first, with what's left to watch", rows);
      say(!/behind/i.test(text) && /Jordan plays here too, without saying where they are/.test(text), "nobody's behind, and whoever keeps it to themselves isn't placed", text.slice(-160));
      say((await at(s, 5).locator("[data-standing]").getAttribute("data-standing")) === "2" && (await at(s, 4).locator("[data-you-at]").count()) === 1, "their faces on the ones they're on, mine on mine");
      say(/^Episode 4, \w{3}, \w{3} \d+\. .+ left/.test(flat(await s.locator("[data-where-was]").innerText())), "what mine was: its day, and who left", flat(await s.locator("[data-where-was]").innerText()));
      say((await wide(b.page)) <= 0, "nothing wider than the phone");
      b.sent.length = 0;
      await at(s, 5).click();
      say(/I’m on 5.*Shows Episode 5$/i.test(flat(await s.locator("[data-where-save]").innerText())), "one on: what it shows", flat(await s.locator("[data-where-save]").innerText()));
      say(!/left/.test(await s.locator("[data-where-was]").innerText()), "and nothing of who left there");
      await shot(b.page, "ahead");
      await at(s, 2).click();
      say(/Hides Episodes 3 and 4 again/.test(await s.locator("[data-where-save]").innerText()), "back: what it hides", flat(await s.locator("[data-where-save]").innerText()));
      await shot(b.page, "back");
      await at(s, 1).click();
      await s.locator("[data-where-none]").click();
      say(/Hides all 4 again/.test(await s.locator("[data-where-save]").innerText()) && /haven’t started/i.test(await s.locator("[data-where-was]").innerText()), "and before the first", flat(await s.locator("[data-where-save]").innerText()));
      await shot(b.page, "not-started");
      await at(s, 4).click();
      say(!(await s.locator("[data-where-save]").count()) && (await s.locator("[data-where-hint]").count()) === 1, "back on mine there's nothing to save");
      say(!b.sent.length && (await markOf(kim)) === 4, "and nothing's been sent", b.sent);
      await at(s, 4).focus();
      await b.page.keyboard.press("ArrowRight");
      say((await b.page.evaluate(() => document.activeElement?.dataset?.episode)) === "5", "the arrows go along it");
      await at(s, 2).click();
      await s.locator("[data-where-save]").dblclick();
      await s.waitFor({ state: "hidden", timeout: 15000 });
      say((await markOf(kim)) === 2 && b.sent.length === 1, "pressed twice, it's saved once", b.sent);
      await b.page.waitForTimeout(900);
      await b.page.getByRole("button", { name: "Undo" }).first().click();
      await b.page.waitForTimeout(1500);
      say((await markOf(kim)) === 4, "Undo puts it back");
    });
    await part("person", async () => {
      const b = await phone("kim");
      let s = await openOn(b.page, fx.seasonId);
      if (BEFORE) return;
      await s.locator('[data-where-person="Sam"]').click();
      await b.page.locator('[data-person-sheet="Sam"]').waitFor({ timeout: 15000 });
      await b.page.waitForTimeout(700);
      await b.page.getByRole("button", { name: /Back to where everyone is/ }).click();
      s = sheetOf(b.page);
      await s.locator("[data-where-ask]").waitFor({ timeout: 15000 });
      say(true, "somebody's row opens them, and back is here");
    });
    await part("plays", async () => {
      const b = await phone("sam");
      const s = await openOn(b.page, fx.seasonId);
      await shot(b.page, "plays");
      if (BEFORE) return;
      say((await s.locator("[data-episode]:enabled").evaluateAll((e) => e.map((x) => x.dataset.episode).join())) === "3,4,5", "nothing before mine to tap, and on as far as the results are in");
      b.sent.length = 0;
      await at(s, 4).click();
      say(/I’ve seen it.*Its reveal is next/i.test(flat(await s.locator("[data-where-reveal]").innerText())), "one on: its reveal is next", flat(await s.locator("[data-where-reveal]").innerText()));
      await shot(b.page, "plays-ahead");
      await at(s, 5).click();
      say(/I’ve seen them.*Their reveals are next/i.test(flat(await s.locator("[data-where-reveal]").innerText())), "two on: their reveals are");
      say(!b.sent.length && (await markOf(fx.users.sam)) === 3, "and nothing's been sent", b.sent);
      await shot(b.page, "plays-two");
      await s.locator("[data-where-reveal]").click();
      await b.page.waitForTimeout(2500);
      await shot(b.page, "plays-reveal");
      const now = flat(await b.page.locator("body").innerText());
      say(/page=reveal/.test(b.page.url()) && /episode 4 1 of 2/i.test(now), "it goes into the reveal of the first of them", now.slice(0, 200));
      // (It's moved him on. Back where he was, for the ones after.)
      await b.page.goto("about:blank");
      await q("UPDATE show_follows SET seen_through = 3 WHERE user_id = $1 AND season_id = $2", [fx.users.sam, fx.seasonId]);
      await q("UPDATE league_memberships SET results_seen_through = 3 WHERE user_id = $1", [fx.users.sam]);
    });
    await part("home", async () => {
      const b = await phone("kim");
      await b.page.goto(`${process.env.BASE}/home`, { waitUntil: "domcontentloaded" });
      const line = b.page.locator(`[data-channel="${fx.seasonId}"] [data-where]`);
      await b.page.locator("[data-channel]").first().waitFor({ timeout: 60000 });
      await b.page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
      if (!(await line.count())) await b.page.locator(`[data-tile="${fx.seasonId}"]`).click();
      await line.waitFor({ timeout: 15000 });
      await b.page.waitForTimeout(900);
      await line.click();
      const s = sheetOf(b.page);
      await s.waitFor({ timeout: 15000 });
      await shot(b.page, "home");
      if (BEFORE) return;
      const text = flat(await s.innerText());
      say(/where everyone is/i.test(text) && (await s.locator("[data-episode]").count()) === 5, "Home's faces open it");
      say((await s.locator("[data-leave]").count()) === 1 && /The story so far/.test(text) && !/behind|ahead/.test(text), "with a note for whoever's further back, and the rest of what Home has", text.slice(0, 400));
      await at(s, 5).click();
      say(/Shows Episode 5/.test(await s.locator("[data-where-save]").innerText()), "and I can move from there");
      say((await wide(b.page)) <= 0, "nothing wider than the phone");
      await shot(b.page, "home-ahead");
    });
    await part("crowd", async () => {
      for (const [name, n] of [["Rose", 5], ["Mo", 5], ["Dev", 4], ["Ines", 4], ["Theo", 3], ["Bea", 2], ["Gus", 0]]) await join(name, [[fx.seasonId, n]]);
      const b = await phone("kim");
      const s = await openOn(b.page, fx.seasonId);
      await shot(b.page, "crowd");
      if (BEFORE) return;
      say((await s.locator("[data-who-row]").count()) === 10, "twelve on it: ten besides me and the one who doesn't say", await s.locator("[data-who-row]").count());
      say(flat(await at(s, 5).innerText()) === "5 +3" && flat(await at(s, 4).innerText()) === "4 +2", "sharing a number: a face, and how many more", [flat(await at(s, 5).innerText()), flat(await at(s, 4).innerText())]);
      say((await wide(b.page)) <= 0, "nothing wider than the phone");
      const over = await s.locator("[data-episode]").evaluateAll((els) => els.filter((e) => [...e.querySelectorAll("[data-face], span")].some((x) => x.getBoundingClientRect().right > e.getBoundingClientRect().right + 1)).length);
      say(over === 0, "and none of them past its square", over);
    });
    await part("long", async () => {
      await q("UPDATE show_seasons SET episode_count = 30, premiere_date = (now() AT TIME ZONE 'America/New_York')::date - 7 * 26 + 3 WHERE id = $1", [fx.traitorsSeasonId]);
      for (let n = 1; n <= 30; n++) await q("INSERT INTO season_episodes (season_id, number, air_at, source) VALUES ($1, $2, now() - interval '3 days' + ($2::int - 26) * interval '7 days', 'listing') ON CONFLICT (season_id, number) DO UPDATE SET air_at = EXCLUDED.air_at", [fx.traitorsSeasonId, n]);
      await q("UPDATE show_follows SET seen_through = 17 WHERE season_id = $1 AND user_id = $2", [fx.traitorsSeasonId, kim]);
      await q("UPDATE show_follows SET seen_through = 26 WHERE season_id = $1 AND user_id = $2", [fx.traitorsSeasonId, fx.users.riley]);
      for (const [who, n] of [["alex", 21], ["sam", 9]]) await q("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, $3)", [fx.users[who], fx.traitorsSeasonId, n]);
      const b = await phone("kim");
      const s = await openOn(b.page, fx.traitorsSeasonId);
      await shot(b.page, "long");
      if (BEFORE) return;
      say((await s.locator("[data-episode]").count()) === 26 && /4 to come/.test(flat(await s.innerText())), "thirty episodes: the 26 that are out, and how many more", await s.locator("[data-episode]").count());
      await at(s, 26).click();
      say(/Shows Episodes 18 to 26/.test(await s.locator("[data-where-save]").innerText()), "the last of them is a tap away", flat(await s.locator("[data-where-save]").innerText()));
      say((await s.locator("[data-where-save]").evaluate((e) => Math.round(e.getBoundingClientRect().bottom))) <= H, "with the yellow in sight");
      await shot(b.page, "long-ahead");
    });
    await part("team", async () => {
      const got = await sports.up(pool, kim, { teams: 1, slate: false });
      for (const [who, n] of [["alex", 13], ["sam", 11]]) await q("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, $3)", [fx.users[who], got.nfl[0], n]);
      await q("UPDATE show_follows SET seen_through = 12 WHERE season_id = $1 AND user_id = $2", [got.nfl[0], kim]);
      const b = await phone("kim");
      const s = await openOn(b.page, got.nfl[0]);
      await shot(b.page, "team");
      if (BEFORE) return;
      await at(s, 13).click();
      const text = flat(await s.innerText());
      say(/Game 13/.test(text) && !/Episode/i.test(text) && /Shows/.test(text), "a team's season is in games", text.slice(0, 300));
      await shot(b.page, "team-ahead");
    });
  } finally {
    for (const b of phones) await b.close().catch(() => {});
    await app?.close().catch(() => {});
    await sports.down(pool).catch(() => {});
    await fixture.down(pool);
    await pool.end();
  }
  console.log(bad ? `${bad} FAILED` : "all good");
  process.exit(bad ? 1 : 0);
})().catch((e) => (console.error(e), process.exit(1)));
