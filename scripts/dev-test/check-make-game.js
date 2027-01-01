// Dev-only: Make a game at 390 (docs/PLAN-make-a-game.md step 4; src/new/sports/make-game.tsx), on sport-week-world.js's stand-in
// football league (the Eagles on now at the Jets in the 3rd quarter, the Cowboys at the Eagles to come). Walks its doors and views
// as a person does and shoots each: the game sheet's door (on now and before), the menu and its chips, a square's setup, How you pick
// (round 7), All stats, a player's over/under, the When timeline, Start, then Your pick or Your call; the live view's game button;
// the Games tab's On now. Mis-taps and Back on the way (journey paths 2-4).
//
//   node scripts/dev-test/check-make-game.js [--width=390] [--out=<dir>] [--keep] [--start]
//
// Needs the dev server (BASE, e.g. BASE=http://localhost:3013) on this checkout and the local database. --start also starts a pool
// and an over/under (zt rows only: new-fixture's couch, the stand-in leagues), Undo-ing nothing: --keep leaves them, else the world
// is taken down. Never run beside another check on new-fixture's couch.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const fixture = require("./new-fixture");
const tv = require("./sport-where");
const world = require("./sport-week-world");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const W = Number(arg("width", "390"));
const OUT = arg("out", path.join(os.tmpdir(), "make-game"));
fs.mkdirSync(OUT, { recursive: true });
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-make-game runs against a local database only");

let n = 0;
const notes = [];
async function shot(p, name, what) {
  n++;
  const file = `${String(n).padStart(2, "0")}-${name}.png`;
  await p.waitForTimeout(500);
  await p.screenshot({ path: path.join(OUT, file) });
  const text = await p.locator("[role=dialog]").last().textContent().catch(() => "");
  notes.push({ file, what, text: (text || "").replace(/\s+/g, " ").slice(0, 220) });
  console.log(`  ${file}  ${what}`);
}
const sheet = (p) => p.locator("[data-make-game]");

(async () => {
  const pool = new Pool({ connectionString: DB });
  await fixture.up(pool);
  const w = await world.up(pool, fixture);
  const { FB } = world;
  const b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: W, height: 844, headers: w.headers });
  const p = b.page;
  await p.context().addInitScript(() =>
    document.addEventListener("DOMContentLoaded", () => {
      const st = document.createElement("style");
      st.textContent = "nextjs-portal{display:none!important}";
      document.head.appendChild(st);
    })
  );
  const week = `${BASE}/league/${FB}/week`;
  const openWeek = () => p.goto(week, { waitUntil: "load" }).then(() => p.locator("[data-game-card]").first().waitFor({ timeout: 30000 }));
  // A game's page has its door last, once the score isn't held: Start a game on this one.
  const door = p.locator("[data-matchup-start]").first();
  const unheld = async () => {
    const show = p.locator("[data-matchup-show-open]");
    await show.or(door).first().waitFor({ timeout: 20000 });
    if (!(await show.count())) return;
    await show.click();
    await p.waitForTimeout(600);
    await p.locator("[data-matchup-show]").click();
    await door.waitFor({ timeout: 20000 });
  };
  try {
    // 1. The live game's page: the door.
    await openWeek();
    await p.locator('[data-game-card="93202"] [data-card-open]').click({ timeout: 8000 });
    await unheld();
    await door.scrollIntoViewIfNeeded();
    await shot(p, "door-live", "The live game's page, its score shown: Start a game on this one, last");
    await door.click();
    await sheet(p).waitFor({ timeout: 10000 });
    await p.locator("[data-make-square]").first().waitFor({ timeout: 15000 });
    await shot(p, "menu-now", "Make a game: For now's squares, at the 3rd quarter");
    for (const c of ["ou", "players", "score"]) {
      await p.locator(`[data-make-chip="${c}"]`).click();
      await shot(p, `menu-${c}`, `The ${c} chip`);
    }
    await p.locator('[data-make-chip="now"]').click();
    // 2. A pool's setup, How you pick, a mis-tap undone, All stats, Back.
    await p.locator('[data-make-square^="pool-"]').first().locator("button").first().click();
    await p.locator("[data-make-setup]").waitFor({ timeout: 5000 });
    await shot(p, "pool-setup", "The pool's setup: what counts, players each, how you pick, when; the sentence above Start");
    await p.locator('[data-make-how="draft"]').click();
    await shot(p, "pool-draft", "Draft in turns chosen: the tile fills, the sentence says drafts, the line says a minute a pick");
    await p.locator('[data-make-how="pick"]').click();
    await p.getByRole("button", { name: /^More: 2/ }).click();
    await shot(p, "pool-two", "Back to Pick in private; 2 each");
    await p.locator('[data-make-counts="all"]').click();
    await p.locator("[data-make-stats]").waitFor({ timeout: 5000 });
    await shot(p, "stats", "All stats: most likely first, live only (mid-game)");
    await p.screenshot({ path: path.join(OUT, `${String(++n).padStart(2, "0")}-stats-full.png`), fullPage: true });
    await p.locator('[data-make-stat="SACK"]').click();
    await shot(p, "pool-sack", "A sack picked from All stats: back on the setup, the sentence changed");
    await p.keyboard.press("Escape").catch(() => {});
    await p.waitForTimeout(800);
    const stillOpen = await sheet(p).count();
    notes.push({ file: "-", what: `Escape on the setup: ${stillOpen ? "still open" : "closed"}`, text: "" });
    // 3. An over/under: its player and line, the When timeline.
    if (!stillOpen) {
      await door.click();
      await p.locator("[data-make-square]").first().waitFor({ timeout: 15000 });
    } else await p.getByRole("button", { name: "Back" }).first().click();
    const ou = p.locator('[data-make-square="ou-score"] button').first();
    await ou.click();
    await p.locator("[data-make-setup]").waitFor({ timeout: 5000 });
    await shot(p, "ou-setup", "Points, over/under: the line from the game's line over the part, the timeline");
    const playerSq = p.locator('[data-make-square^="ou-"]:not([data-make-square="ou-score"])');
    await p.getByRole("button", { name: "Back" }).first().click();
    if (await playerSq.count()) {
      await playerSq.first().locator('[data-make-slot="player"]').click();
      await p.locator("[data-make-players]").waitFor({ timeout: 5000 });
      await shot(p, "ou-players", "A player's slot: whose number, the stat's positions first");
      await p.locator("[data-make-players] [data-ring]").nth(1).click();
      await shot(p, "ou-player", "Another player chosen: the line from their average over the part");
    } else await ou.click();
    if (args.includes("--start")) {
      await p.locator("[data-make-start]").click();
      await p.locator('[data-make-view="started"]').waitFor({ timeout: 20000 });
      await shot(p, "ou-call", "Started: the toast's Undo, Your call");
      const over = p.locator('[data-make-call="over"]');
      if (await over.count()) {
        await over.click();
        await shot(p, "ou-called", "Over called");
      }
      await p.keyboard.press("Escape").catch(() => {});
    }
    // 4. The live view's game button. The live view opens on Watch from since BACKLOG 306 (2026-11-30): Go live, as a person would.
    await p.goto(`${week}?page=live&league=${encodeURIComponent(FB)}&event=93202`, { waitUntil: "load" });
    const goLive = p.locator('[data-watch-other="live"]');
    if (await goLive.waitFor({ timeout: 8000 }).then(() => true, () => false)) await goLive.click();
    await p.locator("[data-night]").waitFor({ timeout: 20000 });
    await tv.games(p, "make");
    await p.locator("[data-make-square]").first().waitFor({ timeout: 15000 });
    await shot(p, "live-door", "The live view's game button: the same sheet, over the live view");
    if (args.includes("--start")) {
      await p.locator('[data-make-square^="pool-"]').first().locator("button").first().click();
      await p.locator("[data-make-start]").click();
      await p.locator('[data-make-view="started"]').waitFor({ timeout: 20000 });
      await p.waitForTimeout(2500);
      await shot(p, "pool-pick", "Started: Your pick, likely positions first");
      // A ring picks (docs/PLAN-player-stats.md: the name opens the player, the ring picks).
      const first = p.locator("[data-ring]").first();
      if (await first.count()) {
        await first.click();
        await shot(p, "pool-picked", "One picked: the foot says who, Lock in");
      }
    }
    await p.keyboard.press("Escape").catch(() => {});
    // 5. Before kickoff: Cowboys at Eagles.
    await openWeek();
    await p.locator('[data-game-card="93203"] [data-card-open]').click({ timeout: 8000 });
    await door.waitFor({ timeout: 20000 });
    await door.scrollIntoViewIfNeeded();
    await shot(p, "door-pre", "Before kickoff: the same door");
    await door.click();
    await p.locator('[role=dialog][aria-hidden="false"]').first().waitFor({ timeout: 15000 });
    await p.waitForTimeout(1200);
    await shot(p, "start-pre", "Before kickoff it opens Start a game, on this one");
    await p.keyboard.press("Escape").catch(() => {});
    // 6. The Games tab: On now.
    await p.goto(`${BASE}/league/${FB}/games`, { waitUntil: "load" });
    await p.locator('[data-on-group="now"]').waitFor({ timeout: 20000 }).catch(() => {});
    await shot(p, "games-on-now", "The Games tab: On now leads");
    console.log(`\nerrors: ${b.errors?.length ? b.errors.slice(0, 5).join(" | ") : "none"}`);
  } catch (e) {
    console.error("stopped:", e.message);
    await shot(p, "stopped", `Stopped: ${e.message.slice(0, 80)}`).catch(() => {});
  } finally {
    fs.writeFileSync(path.join(OUT, "notes.json"), JSON.stringify(notes, null, 1));
    await b.close().catch(() => {});
    await w.close?.().catch?.(() => {});
    if (!args.includes("--keep")) {
      await world.cleanup(pool);
      await fixture.down(pool);
    }
    await pool.end();
  }
})();
