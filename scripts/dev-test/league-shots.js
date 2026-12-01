// Dev-only test bank: the league page (docs/design-round/show-games-build.md, slice 1), shot at a phone's width on a glance world in
// the local database, for comparing with the mock's frames (story-mock.js on .impeccable/mocks/glance) and for the slice's story.
// It needs the world written to the lane's database and the app running:
//   node scripts/dev-test/glance-world.js --out=.ui-atlas/glance/world.json --episodes=8 --dress=real --live
//   BASE=http://localhost:3022 node scripts/dev-test/league-shots.js --world=.ui-atlas/glance/world.json --who=conor
//        --out=.ui-atlas/stories/glance/build/after/conor [--games=lineup,pool] [--tabs=mine,scores,standings,castaways]
//        [--width=390] [--full] [--motion=off]
// For each game (every game in the world by default) and each of its tabs (?tab=, every tab the page has by default) it keeps
// <game>~<tab>.jpg (the first view; --full the whole page too, <game>~<tab>.full.jpg) and <game>~<tab>.txt (its words), and prints
// OVERLAP lines (words over words: overlaps.js). Signs in as that person of the world (their zt-gb- sign-in, password
// zt-pass-12345). Reads only: no move is made, nothing is saved. Take the world down after: glance-world.js down <key>.
process.env.BASE = process.env.BASE || "http://localhost:3000";
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");
const { overlapsIn } = require("./overlaps");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const WORLD = opt("world", ".ui-atlas/glance/world.json");
const WHO = opt("who", "conor");
const OUT = path.resolve(opt("out", `.ui-atlas/stories/glance/build/after/${WHO}`));
const WIDTH = Number(opt("width", "390"));
const FULL = args.includes("--full");
const ONLY = opt("games", null)?.split(",") ?? null;
const TABS = opt("tabs", null)?.split(",") ?? null;

const w = JSON.parse(fs.readFileSync(WORLD, "utf8"));
if (!w.live) throw new Error("this world isn't in the database: run glance-world.js with --live first");
const S = w.live.seasonId;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const { page: p, close } = await open({ user: w.live.users[WHO], pass: "zt-pass-12345", width: WIDTH, height: 844, motion: opt("motion", "off") });
  let bad = 0;
  try {
    for (const [id, league] of Object.entries(w.live.leagues)) {
      if (ONLY && !ONLY.includes(id)) continue;
      await p.goto(`${BASE}/show/${S}/game/${league}`, { waitUntil: "domcontentloaded" });
      await p.waitForSelector("[data-game-page]", { timeout: 60000 }).catch(() => null);
      await p.waitForTimeout(2500);
      // Next's dev button (dev only) would sit over the page's words.
      await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => null);
      const layout = await p.locator("[data-game-page]").getAttribute("data-game-layout").catch(() => null);
      const tabs = layout === "league" ? await p.locator("[data-league-tab-button]").evaluateAll((els) => els.map((e) => e.getAttribute("data-league-tab-button"))) : ["page"];
      for (const tab of tabs) {
        if (TABS && !TABS.includes(tab)) continue;
        if (tab !== "page" && tab !== "mine") {
          await p.locator(`[data-league-tab-button="${tab}"]`).click();
          await p.waitForTimeout(tab === "castaways" ? 2500 : 900);
        } else if (tab === "mine") {
          await p.locator('[data-league-tab-button="mine"]').click().catch(() => null);
          await p.waitForTimeout(600);
        }
        await p.evaluate(() => window.scrollTo(0, 0));
        const name = `${id}~${tab}`;
        await p.screenshot({ path: path.join(OUT, `${name}.jpg`), quality: 80 });
        if (FULL) await p.screenshot({ path: path.join(OUT, `${name}.full.jpg`), quality: 75, fullPage: true });
        fs.writeFileSync(path.join(OUT, `${name}.txt`), (await p.locator("body").innerText()).replace(/\n{2,}/g, "\n"));
        const over = await overlapsIn(p).catch(() => []);
        for (const o of over) {
          bad++;
          console.log(`OVERLAP ${name}: ${o}`);
        }
        console.log(`shot ${name}`);
      }
    }
  } finally {
    await close();
  }
  if (bad) console.log(`${bad} overlaps`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
