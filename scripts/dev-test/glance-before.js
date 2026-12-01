// Dev-only test bank: the "before" frames for a show games design round, today's app on the same world as the glance mock, so a
// story's before and after show identical games. It needs a world written to the local database:
//   node scripts/dev-test/glance-world.js --out=.ui-atlas/glance/world.json --episodes=8 --dress=real --live
// and the app running (BASE; a second server on another port with NEXT_DIST_DIR and the paid keys blanked is fine). As a person of that
// world (their zt-gb- sign-in, password zt-pass-12345) at 390 × 844, motion off, it shoots:
//   tonight.top/.full, games.top/.full, and page.<game>.jpg for every game (a game page's first view), each with its words (.txt);
//   with --compare: Tonight's first game row opened (everyone's night), that row's episode sheet, and a friend's sheet from the first
//   game's season grid (compare.tonight-row-open, compare.episode-sheet, compare.person-sheet).
//
//   BASE=http://localhost:3016 node scripts/dev-test/glance-before.js --world=.ui-atlas/glance/world.json --who=conor
//        --out=.ui-atlas/stories/<round>/before/<who> [--pages=0] [--compare] [--extra=draft,blind,waivers] [--only=<game ids>]
// --extra: also the show's pages pushed over it (/show/<season>/<page>: the draft room, the blind draft, Waivers), page.<name>.jpg.
// --only: the game pages of just these games (the world's ids). --pages=0 skips the game pages, --top=0 Tonight and Games.
// Reads only; writes the frames. Take the world down after: node scripts/dev-test/glance-world.js down <key>.
process.env.BASE = process.env.BASE || "http://localhost:3000";
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const WORLD = opt("world", ".ui-atlas/glance/world.json");
const WHO = opt("who", "conor");
const OUT = path.resolve(opt("out", `.ui-atlas/stories/glance/before/${WHO}`));
const PAGES = opt("pages", "1") !== "0";
const COMPARE = args.includes("--compare");
const EXTRA = opt("extra", "").split(",").filter(Boolean);
const ONLY = opt("only", "").split(",").filter(Boolean);
const TOP = opt("top", "1") !== "0";

const w = JSON.parse(fs.readFileSync(WORLD, "utf8"));
if (!w.live) throw new Error("this world isn't in the database: run glance-world.js with --live first");
const S = w.live.seasonId;
const words = async (p, f) => fs.writeFileSync(path.join(OUT, `${f}.txt`), (await p.locator("body").innerText()).replace(/\n{2,}/g, "\n"));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const { page: p, close } = await open({ user: w.live.users[WHO], pass: "zt-pass-12345", width: 390, height: 844, motion: "off" });
  try {
    for (const [name, url] of TOP ? [["tonight", `/show/${S}`], ["games", `/show/${S}/games`]] : []) {
      await p.goto(`${BASE}${url}`, { waitUntil: "domcontentloaded" });
      await p.waitForTimeout(7000);
      await p.screenshot({ path: path.join(OUT, `${name}.top.jpg`), quality: 80 });
      await p.screenshot({ path: path.join(OUT, `${name}.full.jpg`), quality: 75, fullPage: true });
      await words(p, name);
      console.log("shot", name);
    }
    if (PAGES)
      for (const [id, leagueId] of Object.entries(w.live.leagues).filter(([id]) => !ONLY.length || ONLY.includes(id))) {
        await p.goto(`${BASE}/show/${S}/game/${leagueId}`, { waitUntil: "domcontentloaded" });
        await p.waitForTimeout(4500);
        await p.screenshot({ path: path.join(OUT, `page.${id}.jpg`), quality: 80 });
        await words(p, `page.${id}`);
        console.log("shot page", id);
      }
    for (const name of EXTRA) {
      await p.goto(`${BASE}/show/${S}/${name}`, { waitUntil: "domcontentloaded" });
      await p.waitForTimeout(5000);
      await p.screenshot({ path: path.join(OUT, `page.${name}.jpg`), quality: 80 });
      await p.screenshot({ path: path.join(OUT, `page.${name}.full.jpg`), quality: 75, fullPage: true });
      await words(p, `page.${name}`);
      console.log("shot", name);
    }
    if (COMPARE) {
      const first = Object.keys(w.live.leagues)[0];
      const name = w.games[first].name;
      await p.goto(`${BASE}/show/${S}`, { waitUntil: "domcontentloaded" });
      await p.waitForTimeout(8000);
      const row = p.locator("[data-night-open]").filter({ has: p.locator("[data-night-name]", { hasText: name }) }).first();
      await row.scrollIntoViewIfNeeded();
      await row.locator("[data-night-toggle]").click();
      await p.waitForTimeout(1500);
      await row.evaluate((el) => el.scrollIntoView({ block: "start" }));
      await p.screenshot({ path: path.join(OUT, "compare.tonight-row-open.jpg"), quality: 80 });
      await words(p, "compare.tonight-row-open");
      if (await row.locator("[data-night-all]").count()) {
        await row.locator("[data-night-all]").first().click();
        await p.waitForTimeout(2500);
        await p.screenshot({ path: path.join(OUT, "compare.episode-sheet.jpg"), quality: 80 });
        await words(p, "compare.episode-sheet");
        await p.keyboard.press("Escape");
      }
      const friend = w.people.find((x) => x.id !== WHO)?.name;
      await p.goto(`${BASE}/show/${S}/game/${w.live.leagues[first]}`, { waitUntil: "domcontentloaded" });
      await p.waitForTimeout(6000);
      const btn = p.getByRole("button", { name: new RegExp(friend) }).first();
      await btn.scrollIntoViewIfNeeded();
      await btn.click();
      await p.waitForTimeout(2500);
      await p.screenshot({ path: path.join(OUT, "compare.person-sheet.jpg"), quality: 80 });
      await words(p, "compare.person-sheet");
      console.log("shot the comparison sheets");
    }
  } finally {
    await close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
