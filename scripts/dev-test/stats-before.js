// Dev-only test bank: the "before" frames for a stats-table design round (docs/PLAN-player-stats.md's parts as the app draws them
// today), on the same world as the glance mock, so a story's before and after show the same castaways and numbers. It needs the
// world written to the local database and the app running (BASE; a second server with NEXT_DIST_DIR and the paid keys blanked is
// fine):
//   node scripts/dev-test/glance-world.js --out=.ui-atlas/glance/world.json --episodes=8 --dress=real --live
//   BASE=http://localhost:3013 node scripts/dev-test/stats-before.js --world=.ui-atlas/glance/world.json --who=conor
//        --out=.ui-atlas/stories/<round>/before [--pool=pool] [--lineup=lineup]
// As that person (their zt-gb- sign-in, password zt-pass-12345) at 390 x 844, motion off, it shoots, each with its words (.txt):
//   cast.faces, cast.stats (+ .full), cast.chip (the second chip), cast.who and cast.when (the calm top's panels, W7; SKIP before it),
//   cast.head (a head cut at three lines, tapped: sorted, shown whole), cast.sheet (a castaway's sheet from the table);
//   pick.<pool> and pick.<pool>.stats (Your moves, opened from the game's page on that game's tab: Pick · Stats);
//   pick.<lineup> and pick.<lineup>.stats (Lineup · Stats; its editor opened from the game's page), each .who once the calm top's there;
//   pick.<pool>.person: a row's castaway sheet, its episodes in full words; game.castaways (+ .who): the lineup game's Castaways tab.
// A frame that can't be reached prints SKIP and the run carries on. Reads only; writes the frames. Take the world down after:
// node scripts/dev-test/glance-world.js down <key>.
process.env.BASE = process.env.BASE || "http://localhost:3000";
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const WORLD = opt("world", ".ui-atlas/glance/world.json");
const WHO = opt("who", "conor");
const OUT = path.resolve(opt("out", ".ui-atlas/stories/stats/before"));
const POOL = opt("pool", "pool");
const LINEUP = opt("lineup", "lineup");

const w = JSON.parse(fs.readFileSync(WORLD, "utf8"));
if (!w.live) throw new Error("this world isn't in the database: run glance-world.js with --live first");
const S = w.live.seasonId;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const { page: p, close } = await open({ user: w.live.users[WHO], pass: "zt-pass-12345", width: 390, height: 844, motion: "off" });
  const shot = async (name, full = false) => {
    await p.screenshot({ path: path.join(OUT, `${name}.jpg`), quality: 80 });
    if (full) await p.screenshot({ path: path.join(OUT, `${name}.full.jpg`), quality: 75, fullPage: true });
    fs.writeFileSync(path.join(OUT, `${name}.txt`), (await p.locator("body").innerText()).replace(/\n{2,}/g, "\n"));
    console.log("shot", name);
  };
  const tap = async (sel, name) => {
    const el = p.locator(sel).first();
    if (!(await el.count())) return console.log(`SKIP ${name}: no ${sel}`), false;
    await el.scrollIntoViewIfNeeded();
    await el.click();
    await p.waitForTimeout(1500);
    return true;
  };
  try {
    // The show's Cast tab: Faces, then Stats, a second chip, and a castaway opened from the table.
    await p.goto(`${BASE}/show/${S}/cast`, { waitUntil: "domcontentloaded" });
    await p.waitForTimeout(7000);
    if (await tap('[data-two-way="faces"]', "cast.faces")) await shot("cast.faces");
    if (await tap('[data-two-way="stats"]', "cast.stats")) {
      await shot("cast.stats", true);
      const chips = p.locator("[data-table-chip], [data-stat-chip], [data-chip]");
      if ((await chips.count()) > 1) {
        await chips.nth(1).click();
        await p.waitForTimeout(1500);
        await shot("cast.chip", true);
      } else console.log("SKIP cast.chip: one chip");
      // The calm top (docs/PLAN-watch-along-split.md W7): Who's panel, When's, then a head that's cut tapped (sorted: shown whole).
      if (await tap('[data-calm-button="who"]', "cast.who")) await shot("cast.who"), await tap('[data-calm-button="who"]', "cast.who");
      if (await tap('[data-calm-button="when"]', "cast.when")) await shot("cast.when"), await tap('[data-calm-button="when"]', "cast.when");
      const cut = await p.evaluate(() => {
        const h = [...document.querySelectorAll("[data-stat-col]:not([data-stat-sorted]) [data-stat-head]")].find((e) => e.scrollHeight > e.clientHeight + 1);
        if (h) h.closest("button").click();
        return !!h;
      });
      if (cut) await p.waitForTimeout(800), await shot("cast.head");
      else console.log("SKIP cast.head: no head cut at three lines on this chip");
      if (await tap("[data-cast-open], [data-open-row]", "cast.sheet")) await shot("cast.sheet", true);
    }
    // A pick's and a lineup's sheet, each with its Stats side: the game's page, its move (Your moves, a tab per game), its tab.
    for (const id of [POOL, LINEUP]) {
      const league = w.live.leagues[id];
      if (!league) { console.log(`SKIP pick.${id}: no such game in the world`); continue; }
      await p.goto(`${BASE}/show/${S}/game/${league}`, { waitUntil: "domcontentloaded" });
      await p.waitForTimeout(7000);
      // Your moves: a sheet from the game's strip, or (since the moves sit in place on a game's page) the page itself.
      if (await p.locator("[data-game-strip] button").count()) {
        await tap("[data-game-strip] button", `pick.${id}`);
        const sheet = p.locator('[role="dialog"]').last();
        const tabBtn = sheet.getByRole("button", { name: w.games[id].name, exact: true }).first();
        if (await tabBtn.count()) { await tabBtn.click(); await p.waitForTimeout(1500); }
      } else {
        // A lineup's editor opens from its page ("Edit lineup"); a pick's sits in place.
        const edit = p.getByRole("button", { name: /^(Edit|Set) (your )?lineup/i }).first();
        if (!(await p.locator('[data-two-way="stats"]').count()) && (await edit.count())) await edit.click(), await p.waitForTimeout(1800);
        const sw = p.locator('[data-two-way="stats"]').first();
        if (!(await sw.count())) { console.log(`SKIP pick.${id}: no moves on the page`); continue; }
        await sw.scrollIntoViewIfNeeded();
        await p.evaluate(() => window.scrollBy(0, -120));
      }
      await shot(`pick.${id}`);
      // The sheet swipes between games, the others' panels inert: click the Stats half of the one in view.
      const stats = await p.evaluate(() => {
        const b = [...document.querySelectorAll('[role="dialog"] [data-two-way="stats"]'), ...document.querySelectorAll('[data-two-way="stats"]')].find((x) => !x.closest("[inert]") && x.getBoundingClientRect().width > 0);
        if (b) b.click();
        return !!b;
      });
      if (!stats) console.log(`SKIP pick.${id}.stats: no Stats half in view`);
      else {
        await p.waitForTimeout(1500);
        await shot(`pick.${id}.stats`, true);
        if (await tap('[data-calm-button="who"]', `pick.${id}.who`)) await shot(`pick.${id}.who`), await tap('[data-calm-button="who"]', `pick.${id}.who`);
        // A row's castaway sheet (show-pick.tsx PersonSheet): each episode a line in the rulebook's full words.
        if (id === POOL && (await tap("[data-pick-stats] [data-cast-open], [data-pick-stats] [data-open-row]", `pick.${id}.person`))) {
          await p.locator("[data-person-episodes]").first().scrollIntoViewIfNeeded().catch(() => {});
          await shot(`pick.${id}.person`);
          await p.keyboard.press("Escape");
          await p.waitForTimeout(800);
        }
      }
    }
    // A game's Castaways tab (the lineup game's: who has whom, Free where one owner each).
    const lg = w.live.leagues[LINEUP];
    if (lg) {
      await p.goto(`${BASE}/show/${S}/game/${lg}`, { waitUntil: "domcontentloaded" });
      await p.waitForTimeout(7000);
      const tab = p.getByRole("button", { name: "Castaways", exact: true }).or(p.getByRole("link", { name: "Castaways", exact: true })).or(p.getByRole("tab", { name: "Castaways", exact: true })).first();
      if (await tab.count()) {
        await tab.click();
        await p.waitForTimeout(2500);
        await shot("game.castaways", true);
        if (await tap('[data-calm-button="who"]', "game.castaways.who")) await shot("game.castaways.who");
      } else console.log("SKIP game.castaways: no Castaways tab");
    }
  } finally {
    await close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
