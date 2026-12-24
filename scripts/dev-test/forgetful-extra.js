// Dev-only: what forgetful-walk.js doesn't stop at (docs/PLAN-games-due.md part 3), on the built app: a line opened in the ten games' list, "If you
// like" put away and brought back, the same screens at 320 and with the phone's text at twice its size, and the Games tab loading slowly. Looks for
// words cut or running past the screen's edge, and for two yellows at once, in every one.
//
//   BASE=http://127.0.0.1:3046 node scripts/dev-test/forgetful-extra.js [--only=line,away,small,big,slow]
//
// Needs the app at BASE on the world's clock (as forgetful-walk.js). Frames in .ui-atlas/josie/extra/.
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const World = require("./forgetful-world");
const Walk = require("./forgetful-walk");
const OUT = path.join(World.DIR, "extra");
const only = (process.argv.find((a) => a.startsWith("--only=")) ?? "").slice(7).split(",").filter(Boolean);
const want = (k) => !only.length || only.includes(k);

/** What's wrong on the screen as it stands: wider than the phone, a word cut, more than one yellow fill of a button's size. */
const faults = (page) =>
  page.evaluate(() => {
    const out = [];
    if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`scrolls sideways: ${document.documentElement.scrollWidth}`);
    const seen = (e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && e.getBoundingClientRect().top < innerHeight && e.getBoundingClientRect().bottom > 0;
    for (const e of document.querySelectorAll("[data-todo] *, [data-game-lines] *, [data-if-you-like] *, [data-night-plate] *, [data-upnext] *, [data-strip] *"))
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
  const world = async (m, games = 3) => {
    const w = { ...(await World.up(pool, m, { games })), pool };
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
