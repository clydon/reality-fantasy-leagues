// Shoots a mock page's frames for a screenshot story: a standalone HTML mock (no app, no database) that shows one frame per
// ?f=<id> and lists its frames in window.FRAMES ([{ id, title, full }]), like .impeccable/mocks/admin-r1/index.html. For each
// frame it keeps <id>.jpg (the first phone view), <id>.full.jpg (unless the frame says full: false), <id>.txt (its words), and
// prints OVERLAP lines (words over words: overlaps.js) so a story never ships a collision unseen; then index.json.
// A mock marks a bar it keeps on screen (a sticky tab bar) data-full-static, and the whole-page shot shows it where it falls instead.
//
// Needs: Playwright's Chromium (browser.js finds it); nothing else. Touches no database and no account.
// Run:   node scripts/dev-test/story-mock.js --file=.impeccable/mocks/admin-r1/index.html --out=.ui-atlas/stories/admin-r1/after
//        [--only=<regex on the id>] [--width=390 --height=844] [--motion=reduce|on] [--video=<ms>] [--css=<rules>]
// --css adds rules to every frame before it's shot (a mock's frame that hides itself under its own backdrop: create-a-game's
// c-card needs --css='.livecard{position:relative;z-index:50}').
// --motion=on shoots frames as people see them (default reduce: end states only). A frame may freeze its own animations with
// ?t=<ms> (the mock's job; it plays instead under &film=1). --video=<ms> also films each frame's first <ms> with motion on as <id>.webm (a motion-rich design).
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const { open } = require("./browser");
const { overlapsIn } = require("./overlaps");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const FILE = path.resolve(opt("file", ""));
const OUT = path.resolve(opt("out", ".ui-atlas/stories/mock"));
const ONLY = opt("only", null);
const W = Number(opt("width", 390)), H = Number(opt("height", 844));
const MOTION = opt("motion", "reduce");
const VIDEO = Number(opt("video", 0));
const CSS = opt("css", null);
if (!fs.existsSync(FILE)) throw new Error(`no mock at ${FILE}: pass --file=<the mock's index.html>`);

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await open({ width: W, height: H, motion: MOTION });
  const url = (id) => `${pathToFileURL(FILE).href}?f=${encodeURIComponent(id)}`;
  let overlaps = 0;
  try {
    await b.page.goto(url(""), { waitUntil: "networkidle" });
    const frames = (await b.page.evaluate(() => window.FRAMES || [])).filter((f) => !ONLY || new RegExp(ONLY).test(f.id));
    if (!frames.length) throw new Error("the mock lists no frames (window.FRAMES)");
    for (const f of frames) {
      await b.page.goto(url(f.id), { waitUntil: "networkidle" });
      if (CSS) await b.page.addStyleTag({ content: CSS });
      await b.page.evaluate(() => document.fonts.ready);
      await b.page.waitForTimeout(250);
      await b.page.screenshot({ path: path.join(OUT, `${f.id}.jpg`), type: "jpeg", quality: 88 });
      if (f.full) {
        // A bar a mock keeps on the phone's screen (a sticky or fixed tab bar) would land mid-page in a whole-page shot: an element marked
        // data-full-static sits where it falls in the page instead, for this shot only.
        await b.page.evaluate(() => document.querySelectorAll("[data-full-static]").forEach((el) => (el.style.position = "static")));
        await b.page.screenshot({ path: path.join(OUT, `${f.id}.full.jpg`), type: "jpeg", quality: 84, fullPage: true });
      }
      fs.writeFileSync(path.join(OUT, `${f.id}.txt`), await b.page.evaluate(() => document.body.innerText));
      for (const [a, c] of await overlapsIn(b.page, H)) {
        overlaps++;
        console.log(`OVERLAP ${f.id}: "${a}" on "${c}"`);
      }
      console.log(`PASS ${f.id}`);
    }
    if (VIDEO) await film(frames, url);
    fs.writeFileSync(path.join(OUT, "index.json"), JSON.stringify(frames, null, 2));
    console.log(`${frames.length} frames${overlaps ? `, ${overlaps} overlaps` : ""}`);
  } finally {
    await b.close();
  }
}

// Each frame's first VIDEO ms with motion on, as <id>.webm beside its stills.
async function film(frames, url) {
  for (const f of frames) {
    const dir = path.join(OUT, ".video-" + f.id);
    const v = await open({ width: W, height: H, motion: "on", video: dir });
    try {
      await v.page.goto(url(f.id) + "&film=1", { waitUntil: "networkidle" });
      await v.page.waitForTimeout(VIDEO);
    } finally {
      // saveAs waits for the recording to finish (a rename right after close can hit a still-locked file on Windows).
      const video = v.page.video();
      const saving = video ? video.saveAs(path.join(OUT, `${f.id}.webm`)) : null;
      await v.page.close();
      await saving;
      await v.close();
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    }
    console.log(`FILMED ${f.id}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
