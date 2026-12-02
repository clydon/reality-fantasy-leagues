// Dev-only: a league tab at an earlier episode (the episode stepper's "the episode before", tapped back from the latest), at a phone's
// width, on a glance world: for a story's frame of a night that isn't the last one (bingo's Ep 3, when someone got lines).
//   BASE=http://localhost:3022 node scripts/dev-test/episode-shot.js --world=.ui-atlas/glance/world.json --who=conor --game=card
//        --tab=scores --back=5 --out=<file.jpg> [--full]
// Reads only. Writes <out> and <out>.txt (the page's words).
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const w = JSON.parse(fs.readFileSync(path.resolve(opt("world", ".ui-atlas/glance/world.json")), "utf8"));
const WHO = opt("who", "conor");
const OUT = path.resolve(opt("out", ".ui-atlas/episode-shot.jpg"));

(async () => {
  const { page: p, close } = await open({ user: w.live.users[WHO], pass: "zt-pass-12345", width: 390, height: 844, motion: "off" });
  try {
    await p.goto(`${BASE}/show/${w.live.seasonId}/game/${w.live.leagues[opt("game", "lineup")]}?tab=${opt("tab", "scores")}`, { waitUntil: "domcontentloaded" });
    await p.waitForSelector("[data-game-page]", { timeout: 60000 }).catch(() => null);
    await p.waitForTimeout(2500);
    await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => null);
    for (let i = 0; i < Number(opt("back", "1")); i++) {
      await p.locator("[data-ep-prev]").first().click();
      await p.waitForTimeout(900);
    }
    await p.evaluate(() => window.scrollTo(0, 0));
    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    await p.screenshot({ path: OUT, quality: 80, fullPage: args.includes("--full") });
    fs.writeFileSync(`${OUT}.txt`, (await p.locator("body").innerText()).replace(/\n{2,}/g, "\n"));
    console.log(`shot ${OUT}`);
  } finally {
    await close();
  }
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
