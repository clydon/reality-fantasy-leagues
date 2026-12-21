// Dev-only test bank: a show's Tonight and Games tabs at a phone's width, for a design round's before and after (show games slice 2:
// Tonight's board, the Games tab's cards, every move as a sheet). It needs a glance world in the local database and the app running:
//   node scripts/dev-test/glance-world.js --out=.ui-atlas/glance/world.json --episodes=8 --dress=real --live
//   BASE=http://localhost:3022 node scripts/dev-test/tonight-shots.js --world=.ui-atlas/glance/world.json --who=conor
//        --out=.ui-atlas/stories/glance/build/tonight-after/conor [--width=390]
// As that person of the world (their zt-gb- sign-in, password zt-pass-12345), motion off, it keeps:
//   tonight-games.jpg   Tonight scrolled to its game section (the board, or today's longer-game cards)
//   tonight-open.jpg    the same with its first longer game opened in place
//   strip.jpg           the strip tapped (the sheet it opens)
//   strip-move.jpg      that sheet's first due row tapped, where there is a list (the move's own editor over it)
//   games.jpg           the Games tab at its longer games; games-more.jpg a screen further down;
//   games-move.jpg      the first card's move chip tapped, where there are cards
// Today's markup and the new are both found (it shoots what's there), so the same run makes a before on an older commit. Reads only:
// nothing is saved (a sheet is opened and shut, never saved). Take the world down after: glance-world.js down <key>.
process.env.BASE = process.env.BASE || "http://localhost:3000";
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const w = JSON.parse(fs.readFileSync(opt("world", ".ui-atlas/glance/world.json"), "utf8"));
const WHO = opt("who", "conor");
const OUT = path.resolve(opt("out", `.ui-atlas/stories/glance/build/tonight/${WHO}`));
const S = w.live.seasonId;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const { page: p, close } = await open({ user: w.live.users[WHO], pass: "zt-pass-12345", width: Number(opt("width", "390")), height: 844, motion: "off" });
  const hide = () => p.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => null);
  const shot = async (name) => {
    await p.screenshot({ path: path.join(OUT, `${name}.jpg`), quality: 80 });
    console.log(`shot ${name}`);
  };
  const first = async (sels) => {
    for (const s of sels) if ((await p.locator(s).count()) > 0) return p.locator(s).first();
    return null;
  };
  try {
    await p.goto(`${BASE}/show/${S}`, { waitUntil: "load" });
    await p.waitForTimeout(6000);
    await hide();
    // (A sport's: a show's nights are its Games tab's cards since Tonight A 2.0's part 3, shot below.)
    const section = await first(['[data-night-group="longer"]', "[data-your-night]", "[data-couch-games]"]);
    if (section) {
      await section.scrollIntoViewIfNeeded();
      await p.evaluate(() => window.scrollBy(0, -80));
      await p.waitForTimeout(800);
      await shot("tonight-games");
      const toggle = await first(["[data-glance-row] [data-board-toggle]", "[data-night-card] [data-night-toggle]"]);
      if (toggle) {
        await toggle.click();
        await p.waitForTimeout(1200);
        await toggle.scrollIntoViewIfNeeded();
        await p.evaluate(() => window.scrollBy(0, -60));
        await shot("tonight-open");
      }
    }
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(400);
    const strip = await first(["[data-strip] button"]);
    if (strip) {
      await strip.click();
      await p.waitForTimeout(1500);
      await shot("strip");
      const row = await first(['[data-moves-row][data-due="yes"]']);
      if (row) {
        await row.click();
        await p.waitForTimeout(1500);
        await shot("strip-move");
        await p.goBack();
        await p.waitForTimeout(600);
      }
      await p.goBack();
      await p.waitForTimeout(600);
    }
    await p.goto(`${BASE}/show/${S}/games`, { waitUntil: "load" });
    await p.waitForTimeout(6000);
    await hide();
    const longer = await first(["[data-game-card]", "[data-game-row]", "[data-games-join-season]", "[data-join-row]"]);
    if (longer) {
      await longer.scrollIntoViewIfNeeded();
      await p.evaluate(() => window.scrollBy(0, -90));
      await p.waitForTimeout(600);
    }
    await shot("games");
    const night = await first(["[data-game-card] [data-board-toggle]"]);
    if (night) {
      await night.click();
      await p.waitForTimeout(1200);
      await shot("games-open");
      await night.click();
      await p.waitForTimeout(400);
    }
    await p.evaluate(() => window.scrollBy(0, 640));
    await p.waitForTimeout(500);
    await shot("games-more");
    await p.evaluate(() => window.scrollBy(0, -640));
    await p.waitForTimeout(300);
    const chip = await first(["[data-game-card] [data-card-move]:not([data-card-move=none])"]);
    if (chip) {
      await chip.click();
      await p.waitForTimeout(1500);
      await shot("games-move");
    }
  } finally {
    await close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
