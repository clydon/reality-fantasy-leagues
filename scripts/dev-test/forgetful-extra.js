// Dev-only: what forgetful-walk.js doesn't stop at (docs/PLAN-games-due.md part 3), on the built app: a line opened in the ten games' list, "If you
// like" put away and brought back, the same screens at 320 and with the phone's text at twice its size, and the Games tab loading slowly. Looks for
// words cut or running past the screen's edge, and for two yellows at once, in every one. `own`: a pick made on its
// game's own page brings the next game's, and taking it back puts that away; a missed one there and on Home. `likes`: a swap, trivia and calls in
// one line, each put away on its own.
//
//   BASE=http://127.0.0.1:3046 node scripts/dev-test/forgetful-extra.js [--only=yellow,line,away,own,likes,since,small,big,slow]
//
// Needs the app at BASE on the world's clock (as forgetful-walk.js). Frames in .ui-atlas/josie/extra/.
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const World = require("./forgetful-world");
const Walk = require("./forgetful-walk");
const Home = require("./home-ways");
const OUT = path.join(World.DIR, "extra");
const only = (process.argv.find((a) => a.startsWith("--only=")) ?? "").slice(7).split(",").filter(Boolean);
const want = (k) => !only.length || only.includes(k);

/** What's wrong on the screen as it stands: wider than the phone, a word cut, more than one yellow fill of a button's size. */
const faults = (page) =>
  page.evaluate(() => {
    const out = [];
    if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`scrolls sideways: ${document.documentElement.scrollWidth}`);
    const seen = (e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && e.getBoundingClientRect().top < innerHeight && e.getBoundingClientRect().bottom > 0;
    for (const e of document.querySelectorAll("[data-todo] *, [data-game-lines] *, [data-if-you-like] *, [data-night-plate] *, [data-channel] *, [data-strip] *"))
      if (e.childElementCount === 0 && e.textContent.trim() && seen(e) && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow !== "visible" && !e.closest(".sr-only")) out.push(`cut: "${e.textContent.trim().slice(0, 50)}"`);
    const yellow = [...document.querySelectorAll("a, button, span, div")].filter((e) => {
      if (!seen(e) || e.closest("nav")) return false;
      const r = e.getBoundingClientRect();
      const at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return r.width > 30 && r.height > 24 && getComputedStyle(e).backgroundColor === "rgb(255, 197, 49)" && at && (e.contains(at) || at.contains(e));
    });
    if (yellow.length > 1) out.push(`${yellow.length} yellows: ${yellow.map((e) => e.textContent.trim().slice(0, 24)).join(" | ")}`);
    return out;
  });

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const world = async (m, games = 3, more = false) => {
    const w = { ...(await World.up(pool, m, { games, more })), pool };
    await new Promise((r) => setTimeout(r, 1500));
    return w;
  };
  const say = (what, f) => console.log(`${f.length ? "FAULT" : "ok   "} ${what}${f.length ? `: ${f.join("; ")}` : ""}`);
  const shot = async (p, name, full = false) => p.page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: full });

  // Every moment by every page: never two yellows.
  if (want("yellow"))
    for (const m of Object.keys(World.MOMENTS)) {
      const w = await world(m);
      const p = await Walk.phone(w);
      for (const [way, to] of Object.entries(Walk.WAYS(w))) {
        await p.go(to);
        say(`${m} ${way}`, await faults(p.page));
      }
      await p.close();
    }
  if (want("line")) {
    const w = await world("two", 10);
    const p = await Walk.phone(w);
    await p.go(Walk.WAYS(w).games);
    const row = p.page.locator(`[data-game-line="${w.leagues.W2}"] > button`);
    await row.scrollIntoViewIfNeeded();
    await row.click();
    await Walk.settled(p);
    await p.page.evaluate((id) => document.getElementById(`game-${id}`).scrollIntoView({ block: "start" }), w.leagues.W2);
    await p.page.waitForTimeout(500);
    await shot(p, "line-open");
    say("a line opened", await faults(p.page));
    await p.close();
  }
  if (want("away")) {
    const w = await world("swaps");
    const p = await Walk.phone(w);
    await p.go(Walk.WAYS(w).games);
    await shot(p, "away-1");
    await p.page.locator("[data-like-away]").click();
    await p.page.locator("[data-if-you-like]").waitFor({ state: "detached", timeout: 10000 });
    await p.page.waitForTimeout(400);
    await shot(p, "away-2");
    say(`put away: ${(await p.page.locator("[data-toast]").innerText()).replace(/\n/g, " ")}; in the card now: ${await p.page.getByText("You can still swap a player").count()}`, []);
    // (The toast won't take an Undo in the moment it rises, by the page's clock, which stands still here.)
    await p.page.clock.setFixedTime(Date.parse(w.at) + 23_000);
    await p.page.locator("[data-toast] button").first().click();
    await p.page.locator("[data-if-you-like]").waitFor({ timeout: 10000 });
    say("Undo brings it back", []);
    await p.page.locator("[data-like-away]").click();
    await p.page.locator("[data-if-you-like]").waitFor({ state: "detached", timeout: 10000 });
    await p.go(Walk.WAYS(w).tonight);
    say("gone from Tonight too", (await p.page.locator("[data-if-you-like]").count()) ? ["still there"] : []);
    await p.close();
  }
  // A pick on its game's own page: the next game's sheet rises, and its toast's Take it back puts both away.
  if (want("own")) {
    const w = await world("two");
    const p = await Walk.phone(w);
    const { page } = p;
    const sheet = page.locator('[role="dialog"]:visible');
    const pick = () => page.locator("[data-pick]:not([disabled]):visible").first();
    await p.go(`/show/${w.seasonId}/game/${w.leagues.W2}`);
    await pick().click();
    await sheet.waitFor({ timeout: 15000 });
    await page.waitForTimeout(700);
    await shot(p, "own-1-next");
    const words = (await sheet.innerText()).replace(/\n/g, " | ").slice(0, 120);
    say(`the next rises: ${words}`, [...(await faults(page)), .../2 of 2/.test(words) ? [] : ["not the second of two"]]);
    await page.clock.setFixedTime(Date.parse(w.at) + 23_000);
    await page.locator("[data-toast] button").click();
    await sheet.waitFor({ state: "detached", timeout: 10000 }).catch(() => {});
    await Walk.settled(p);
    await shot(p, "own-2-taken-back");
    say("taken back", [...((await sheet.count()) ? ["the sheet's still up"] : []), ...((await page.getByText("Pick who stays in Ep 6").count()) ? [] : ["the pick isn't asked again"])]);
    await pick().click();
    await sheet.waitFor({ timeout: 15000 });
    await page.waitForTimeout(700);
    await sheet.locator('[data-starter][aria-pressed="false"]:not([disabled])').first().click();
    await sheet.locator("[data-moves-save] button").click();
    await page.waitForTimeout(900);
    await shot(p, "own-3-all-set");
    say(`the last saved: ${(await page.locator("[data-toast]").innerText()).replace(/\n/g, " ")}`, []);
    await page.waitForTimeout(2500);
    await shot(p, "own-4-after");
    await p.close();
    const x = await world("missed");
    const q = await Walk.phone(x);
    await q.go(`/show/${x.seasonId}/game/${x.leagues.W2}`);
    await shot(q, "own-5-missed");
    say(`missed: ${(await q.page.locator('[data-mine-panel="pick"]').innerText()).replace(/\n/g, " | ")}`, await faults(q.page));
    await q.go("/home");
    await shot(q, "own-6-missed-home");
    await Home.tune(q.page, x.seasonId);
    const says = (await q.page.locator("[data-channel]").innerText()).split("\n").filter((t) => /went in|no pick|no lineup|missed/i.test(t)).join(" | ");
    say(`missed, Home: ${says || "nothing said"}`, await faults(q.page));
    await q.close();
  }
  // The story's frames of what came after the yes, on either build: --only=since --tag=before|after.
  if (only.includes("since")) {
    const dir = path.join(World.DIR, `since-${(process.argv.find((a) => a.startsWith("--tag=")) ?? "--tag=after").slice(6)}`);
    fs.mkdirSync(dir, { recursive: true });
    const take = (p, name) => p.page.screenshot({ path: path.join(dir, `${name}.png`) });
    let w = await world("two");
    let p = await Walk.phone(w);
    await p.go(`/show/${w.seasonId}/game/${w.leagues.W2}`);
    await p.page.locator("[data-pick]:not([disabled]):visible").first().click();
    await p.page.waitForTimeout(3200);
    await take(p, "own-saved");
    await p.close();
    w = await world("missed");
    p = await Walk.phone(w);
    await p.go(`/show/${w.seasonId}/game/${w.leagues.W2}`);
    await take(p, "own-missed");
    await p.go("/home");
    await take(p, "home-missed");
    await p.close();
    w = await world("swaps", 3, true);
    p = await Walk.phone(w);
    await p.go(Walk.WAYS(w).games);
    await take(p, "likes");
    const line = p.page.locator("[data-if-you-like=\"2\"], [data-if-you-like=\"3\"]").locator("button").first();
    if (await line.count()) {
      await line.click();
      await p.page.waitForTimeout(900);
      await take(p, "likes-list");
    }
    await p.close();
  }
  if (want("likes")) {
    const w = await world("swaps", 3, true);
    const p = await Walk.phone(w);
    const { page } = p;
    const line = page.locator("[data-if-you-like]");
    await p.go(Walk.WAYS(w).games);
    await shot(p, "likes-1-line");
    say(`the line: ${await line.innerText()}`, await faults(page));
    await line.locator("button, a").first().click();
    await page.locator("[data-like-list]").waitFor();
    await page.waitForTimeout(600);
    await shot(p, "likes-2-list");
    say(`the list: ${(await page.locator("[data-like-list]").innerText()).replace(/\n+/g, " | ")}`, await faults(page));
    const put = (k) => page.locator(`[data-like^="${k}"] [data-like-away]`);
    await put("swap").click();
    await put("swap").and(page.locator("[data-gone]")).waitFor({ timeout: 10000 });
    await shot(p, "likes-3-one-away");
    await put("swap").click();
    await put("swap").and(page.locator("[data-gone]")).waitFor({ state: "detached", timeout: 10000 });
    say("put back", []);
    await put("swap").click();
    await put("trivia").click();
    await put("trivia").and(page.locator("[data-gone]")).waitFor({ timeout: 10000 });
    await page.keyboard.press("Escape");
    await page.locator('[data-if-you-like="1"]').waitFor({ timeout: 10000 });
    await Walk.settled(p);
    await shot(p, "likes-4-one-left");
    say(`one left: ${await line.innerText()}`, await faults(page));
    await line.locator("button, a").first().click();
    await Walk.settled(p);
    await shot(p, "likes-5-opened");
    await p.go(Walk.WAYS(w).games);
    say(`after a reload: ${await line.innerText()}`, []);
    await line.locator("[data-like-away]").click();
    await line.waitFor({ state: "detached", timeout: 10000 });
    say("the last put away", []);
    await p.close();
    const s = await world("swaps", 3, true);
    const small = await Walk.phone(s, 320);
    await small.go(Walk.WAYS(s).games);
    await shot(small, "likes-6-320");
    say("at 320", await faults(small.page));
    await small.close();
  }
  for (const [k, width, text] of [["small", 320, null], ["big", 390, "2"]]) {
    if (!want(k)) continue;
    if (text) process.env.TEXT = text;
    for (const [m, games] of [["two", 3], ["two", 10], ["missed", 3], ["owed", 3]]) {
      const w = await world(m, games);
      const p = await Walk.phone(w, width);
      for (const way of ["home", "tonight", "games"]) {
        await p.go(Walk.WAYS(w)[way]);
        await shot(p, `${k}-${m}${games > 3 ? "-10" : ""}-${way}`);
        say(`${k} ${m} ${games} ${way}`, await faults(p.page));
      }
      await p.close();
    }
    delete process.env.TEXT;
  }
  if (want("slow")) {
    const w = await world("two", 10);
    const p = await Walk.phone(w);
    // Each of the page's reads held: what's there early may not go, or change its meaning, later (DESIGN-PROCESS.md, the slow filmstrip).
    let k = 0;
    await p.page.route(/\/api\//, async (r) => {
      const wait = /\/api\/me(\?|$)/.test(r.request().url()) ? 0 : 1500 + (k++ % 5) * 2500;
      await new Promise((ok) => setTimeout(ok, wait));
      await r.continue().catch(() => {});
    });
    const t0 = Date.now();
    void p.page.goto(`${process.env.BASE}${Walk.WAYS(w).games}`).catch(() => {});
    for (const at of [1000, 4000, 7000, 10000, 16000, 24000]) {
      await p.page.waitForTimeout(Math.max(0, at - (Date.now() - t0)));
      await shot(p, `slow-${String(at / 1000).padStart(2, "0")}`);
    }
    await p.close();
  }
  await pool.end();
  process.exit();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
