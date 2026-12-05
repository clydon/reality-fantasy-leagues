// Dev-only: BACKLOG 345 and 344's screens at a phone's size, on nfl-slate-fixture.js mid-week (an hour before the week's first Sunday
// game: Thursday's begun), as zt_nfl_ann, the app's sports reads pointed at the stand-in ESPN (x-gys-sports):
//   tile        the league's Games tab: This week's Pick'em tile ("Every game this week", the games still to come)
//   confidence  its Confidence tile tapped: Start a game's sheet at How long? (BACKLOG 383: the rest of the week under way)
//   started     the tile tapped: the game's page (the week's games, the begun ones locked)
//   picks       its picks, scrolled to the first game
//   again       the tile tapped again: the toast "... is on your couch already" with Start another, on the game's page
// For each it keeps <id>.jpg, <id>.full.jpg and <id>.txt under --out, and prints OVERLAP lines (overlaps.js).
//
// Needs: the dev server running this checkout ON THE FIXTURE'S CLOCK, the local database and the NFL recording:
//   NODE_OPTIONS="--require <this folder>/scripts/dev-test/sim-clock.js" SIM_CLOCK_FILE=<clock file> node scripts/lane.js dev
// with the same --clock=<clock file> here (default .session-loop/slate-midweek-clock.txt; this run writes the moment into it and
// empties it at the end, so the server goes back to the real time). Brings the fixture up and takes it down after unless --keep.
// Never beside another check on nfl-slate-fixture.js.
//   page        that page read again, settled
// --when=start takes the same frames an hour before the week's first game (the control: nothing begun).
// Run:   node scripts/dev-test/story-slate-midweek.js --out=.ui-atlas/stories/slate-midweek [--week=9] [--when=start] [--width=390 --height=844] [--keep]
const fs = require("fs");
const path = require("path");
const fx = require("./nfl-slate-fixture");
const { open } = require("./browser");
const { overlapsIn } = require("./overlaps");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const keep = args.includes("--keep");
const OUT = path.resolve(opt("out", ".ui-atlas/stories/slate-midweek"));
const CLOCK = path.resolve(opt("clock", ".session-loop/slate-midweek-clock.txt"));
const WEEK = Number(opt("week", "9"));
const W = Number(opt("width", 390));
const H = Number(opt("height", 844));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function frame(page, id) {
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  await sleep(600);
  await page.screenshot({ path: path.join(OUT, `${id}.jpg`), type: "jpeg", quality: 84 });
  await page.screenshot({ path: path.join(OUT, `${id}.full.jpg`), type: "jpeg", quality: 78, fullPage: true });
  fs.writeFileSync(path.join(OUT, `${id}.txt`), await page.evaluate(() => document.body.innerText));
  for (const [a, b] of await overlapsIn(page, H)) console.log(`OVERLAP ${id}: "${a}" on "${b}"`);
  console.log(`PASS ${id}`);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  fs.mkdirSync(path.dirname(CLOCK), { recursive: true });
  const week = fx.weeksOf(fx.recording().input).find((x) => x.n === WEEK);
  const sunday = week?.games.find((g) => new Date(Date.parse(g.at) - 5 * 3600_000).getUTCDay() === 0);
  if (!sunday) throw new Error(`--week=${WEEK} has no Sunday game`);
  // --when=start: the control, an hour before the week's first game (nothing begun).
  const at = new Date(Date.parse(opt("when", "midweek") === "start" ? week.first : sunday.at) - 3600_000);
  const w = await fx.up({ at: at.toISOString() });
  fx.clock.share(CLOCK, at);
  try {
    const b = await open({ user: "zt_nfl_ann", pass: fx.PASSWORD, width: W, height: H, motion: "reduce", headers: { "x-gys-sports": w.espn.url } });
    // The page's own clock on the fixture's moment too (the tiles count the games still to come by it), running on from there.
    // Only Date moves (as sim-clock.js does on the server); timers run as ever (Playwright's clock.install stalled the page's reads).
    await b.page.context().addInitScript((at) => {
      const Real = Date;
      const off = at - Real.now();
      class Sim extends Real {
        constructor(...a) {
          if (a.length) super(...a);
          else super(Real.now() + off);
        }
        static now() {
          return Real.now() + off;
        }
      }
      globalThis.Date = Sim;
    }, at.getTime());
    try {
      const games = `${b.BASE}/league/${fx.LEAGUE}/games`;
      const tile = async () => {
        await b.page.goto(games, { waitUntil: "domcontentloaded", timeout: 90000 });
        const t = b.page.locator('[data-tile="week-pickem"], [data-game-tile="week-pickem"], [data-week-pickem]').first();
        await t.waitFor({ timeout: 90000 }).catch(() => {});
        await sleep(1200);
        return t;
      };
      let t = await tile();
      if (await t.count()) await t.scrollIntoViewIfNeeded();
      await frame(b.page, "tile");
      // BACKLOG 383: the Confidence tile's Start a game sheet, at How long? (the rest of the week under way, offered and chosen).
      const conf = b.page.locator('[data-game-tile="week-confidence"]').first();
      if (await conf.count()) {
        await conf.click();
        const length = b.page.locator("[data-gallery-length]").first();
        await length.waitFor({ timeout: 90000 }).catch(() => {});
        await sleep(1500);
        if (await length.count()) await length.scrollIntoViewIfNeeded();
        await frame(b.page, "confidence");
        await b.page.keyboard.press("Escape");
        await sleep(800);
        t = await tile();
      } else console.log("SKIP confidence: no Confidence tile");
      await t.click();
      await b.page.waitForURL(/\/game\//, { timeout: 60000 });
      await sleep(2500);
      await frame(b.page, "started");
      const first = b.page.locator("[data-slate-game], [data-pick-game]").first();
      if (await first.count()) await first.scrollIntoViewIfNeeded();
      await frame(b.page, "picks");
      t = await tile();
      await t.click();
      await b.page.waitForURL(/\/game\//, { timeout: 60000 });
      await sleep(900);
      await frame(b.page, "again");
      // The game's page read fresh, settled.
      await b.page.reload({ waitUntil: "networkidle", timeout: 90000 }).catch(() => {});
      await sleep(4000);
      await frame(b.page, "page");
      if (b.errors.length) console.log(`ERRORS: ${b.errors.slice(0, 3).join(" | ")}`);
    } finally {
      await b.close();
    }
  } finally {
    fx.clock.share(CLOCK, null);
    await fx.finish(w, { keep });
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
