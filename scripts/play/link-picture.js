// The picture a link to gameyourshow.com shows in a text (docs/PLAN-front-door.md): the front page itself as built, its first screen at the size
// links take. Nobody draws one. Run it after changing what the first screen looks like, then build again: the page carries the picture.
//
//   node scripts/play/build.js --front && node scripts/play/link-picture.js && node scripts/play/build.js --front
//   node scripts/play/link-picture.js --check     says whether the one kept still looks like the page (scripts/dev-test/check-front.js asks this)
//
//   node scripts/play/build.js && node scripts/play/link-picture.js --party && node scripts/play/build.js
//     a link to gameyourshow.com/play's own (src/play/link.jpg): the front page's party (src/front2/yours/party.js), as its question's answered. It has to have
//     been built once with some picture there; made-up friends, and our own drawn field (public/art/generated/football-night-v1.png).
//
// Writes src/app/opengraph-image.jpg: Next puts it on every page of the app that hasn't its own, and scripts/play/build.js on the front page.
const fs = require("fs");
const path = require("path");
const { open } = require("../dev-test/browser");
const { serve } = require("./serve");

const FILE = path.join(__dirname, "..", "..", "src", "app", "opengraph-image.jpg");
const SIZE = { width: 1200, height: 630 };

async function shoot() {
  const s = await serve({ port: 0 });
  const t = await open({ ...SIZE, motion: "reduce" });
  await t.page.goto(s.front, { waitUntil: "load" });
  await t.page.waitForFunction(() => window.__here && document.querySelector("[data-fp-svg]")?.childElementCount);
  await t.page.evaluate(() => document.fonts.ready);
  // A picture has no button to press, and says whose it is large.
  await t.page.addStyleTag({ content: "[data-signin],[data-keep-playing]{display:none!important}.fd-first{height:630px}.fd-hero{min-height:0!important;height:540px;gap:40px!important}.fd-top{padding-top:30px!important}.fd-top>span{transform:scale(1.35)!important}" });
  await t.page.waitForTimeout(400);
  const now = await t.page.screenshot({ type: "jpeg", quality: 86, scale: "css" });
  return { t, s, now };
}

/** The party, off the front page as it's handed out: everybody's answer to one question, with nothing to press. */
async function party() {
  const s = await serve({ port: 0, rooms: true });
  const t = await open({ ...SIZE, motion: "reduce" });
  await t.page.goto(s.front, { waitUntil: "load" });
  await t.page.evaluate(() => document.fonts.ready);
  await t.page.addStyleTag({ content: ".k-ways,.y-bar,.y-party .k-go,.y-party .p-alone,.k-steps,.y-steps{display:none!important}" });
  // Its second state of three: the question, answered (party.js's heads).
  await t.page.evaluate(() => {
    const e = document.querySelector('[data-part="party"]');
    // What whoever's sent it would ask next, in place of the page's own line there.
    for (const p of e.querySelectorAll(".y-say p")) p.textContent = "The same question on every phone, at the same moment. Free, no account.";
    scrollTo(0, e.getBoundingClientRect().top + scrollY + (e.offsetHeight - innerHeight) / 2);
  });
  await t.page.waitForTimeout(3_500);
  const now = await t.page.screenshot({ type: "jpeg", quality: 84, scale: "css" });
  await t.close();
  await s.close();
  return now;
}

/** How far apart two pictures are: the share of a small copy's points that differ by more than a shade. */
const apart = (page, a, b) =>
  page.evaluate(
    async (srcs) => {
      const [x, y] = await Promise.all(
        srcs.map(async (src) => {
          const i = new Image();
          i.src = src;
          await i.decode();
          const c = document.createElement("canvas");
          [c.width, c.height] = [240, 126];
          const g = c.getContext("2d");
          g.drawImage(i, 0, 0, 240, 126);
          return g.getImageData(0, 0, 240, 126).data;
        })
      );
      let n = 0;
      for (let k = 0; k < x.length; k += 4) if (Math.abs(x[k] - y[k]) + Math.abs(x[k + 1] - y[k + 1]) + Math.abs(x[k + 2] - y[k + 2]) > 60) n++;
      return n / (x.length / 4);
    },
    [a, b].map((x) => `data:image/jpeg;base64,${x.toString("base64")}`)
  );

/** Whether the kept picture is still the page: { ok, off }. */
async function same() {
  const { t, s, now } = await shoot();
  await t.page.goto("about:blank");
  const off = fs.existsSync(FILE) ? await apart(t.page, fs.readFileSync(FILE), now) : 1;
  await t.close();
  await s.close();
  return { ok: off < 0.02, off };
}
module.exports = { same };

if (require.main === module)
  (async () => {
    if (process.argv.includes("--check")) {
      const { ok, off } = await same();
      console.log(ok ? "the link's picture is the page" : `the link's picture isn't the page any more (${(off * 100).toFixed(1)}% differs): run scripts/play/link-picture.js`);
      process.exit(ok ? 0 : 1);
    }
    if (process.argv.includes("--party")) {
      const now = await party();
      const file = path.join(__dirname, "..", "..", "src", "play", "link.jpg");
      fs.writeFileSync(file, now);
      return console.log(`${path.relative(process.cwd(), file)}: ${(now.length / 1024).toFixed(0)} KB`);
    }
    const { t, s, now } = await shoot();
    fs.writeFileSync(FILE, now);
    await t.close();
    await s.close();
    console.log(`${path.relative(process.cwd(), FILE)}: ${(now.length / 1024).toFixed(0)} KB`);
  })();
