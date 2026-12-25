/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// The front page as a thumb goes through it (the user, 2026-12-24: "Image someone swiping up 1/3 of the screen with their thumbs. Make sure it shows the story in a
// good pacing as they would expect"): one swipe after another from the top, each from the lower third and a third of the screen long, the browser's own momentum
// left on, a second to read between. After each: the part and what it says, how far the page went, when its words stood still and when all of it did (from the
// thumb's lift), and what was wrong: a swipe that changed nothing, one that stopped between two parts, went by a beat or stayed on one, or one still moving long
// after. What's meant to go by itself (ITSELF) is said, and isn't wrong. One browser; the page built and served (build.js --serve=3035).
//
//   node scripts/front/walk.js <name> [--page=yours] [--q=?a=10,30&plain] [--speed=1.1] [--far=290] [--size=412x826] [--up] [--bar] [--most=60] [--sheet=12]
//        --speed   px a millisecond: 0.45 a slow thumb, 1.1 an ordinary one, 2.4 a quick one
//        --up      then back up again, swipe by swipe
//        --bar     the phone's address bar goes on the way down and comes on the way up: the screen's 56 px taller, then shorter, just after a swipe
//        --bots, --rooms   with friends' rooms shut, or open
// Writes .ui-atlas/front2/walk/<name>/<n>.png, a still a swipe, and <name>.jpg, the film strip. Exits 1 with anything wrong.
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");
const { finger, open } = require("../dev-test/browser");
const { beat, strip } = require("./strip");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const name = args.find((a) => !a.startsWith("--")) ?? "walk";
const [width, height] = arg("size", "412x826").split("x").map(Number);
const [speed, far, most] = [Number(arg("speed", 1.1)), Number(arg("far", Math.round(height * 0.345))), Number(arg("most", 70))];
const dir = path.join(__dirname, "..", "..", ".ui-atlas", "front2", "walk", name);
/** What goes by itself on purpose, and for how long isn't a swipe's to answer for: a part, or one of its beats. */
const ITSELF = { hero: "shows go by", wall: "a name types itself", "made 0": "shows go by", "made 1": "a moment's typed", typed: "a game's typed", "party 0": "they arrive", "pace 1": "episodes go by", along: "the clock runs", watch: "shows go by", stats: "episodes go by" };

(async () => {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const { page, close } = await open({ width, height });
  const wrong = [];
  try {
    page.on("pageerror", (e) => wrong.push(`page: ${e.message}`));
    await page.goto(`http://localhost:${arg("port", 3035)}/${arg("page", "yours")}/${arg("q", "")}${args.includes("--bots") ? "#see-bots" : args.includes("--rooms") ? "#see-rooms" : ""}`);
    await page.waitForTimeout(3200);
    // What runs by itself for good isn't somebody's swipe still going: the posters, the words behind the number.
    await page.addStyleTag({ content: ".y-lane>div,.g-lanes>div>div,.lift{animation:none!important}" });
    // When what's read last moved, a frame at a time: the page itself, and every heading that's on the screen.
    await page.evaluate(() => {
      const w = (window.walked = { lift: 0, last: 0 });
      addEventListener("touchend", () => (w.lift = performance.now()), { capture: true, passive: true });
      let was = "";
      const f = () => {
        const now = [...document.querySelectorAll("h2, .y-last, .g-wedge, .g-count .cap")].map((e) => { const b = e.getBoundingClientRect(); return b.bottom > 60 && b.top < innerHeight && b.width && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) ? `${Math.round(b.top)} ${Math.round(b.left)}` : ""; }).join() + Math.round(scrollY);
        if (now !== was) [was, w.last] = [now, performance.now()];
        requestAnimationFrame(f);
      };
      f();
    });
    const words = () => page.evaluate(() => Math.max(0, Math.round(window.walked.last - window.walked.lift)));
    const thumb = await finger(page);
    const cdp = await page.context().newCDPSession(page);
    const eye = async () => sharp(Buffer.from((await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 60, optimizeForSpeed: true })).data, "base64")).resize(103).greyscale().raw().toBuffer();
    const apart = (a, b) => { let d = 0; for (let i = 0; i < Math.min(a.length, b.length); i++) d += Math.abs(a[i] - b[i]) > 14; return (100 * d) / a.length; };
    /** Where it is, and of the headings and the big words on the screen, what somebody would read first. */
    const seen = async () => ({
      ...(await page.evaluate(beat)),
      ...(await page.evaluate(() => {
        const up = (e) => { for (let x = e; x && x !== document.body; x = x.parentElement) { const s = getComputedStyle(x); if (s.visibility === "hidden" || s.display === "none" || Number(s.opacity) < 0.5) return false; } const b = e.getBoundingClientRect(); return b.bottom > 84 && b.top < innerHeight - 90 && b.width > 0; };
        const words = [...document.querySelectorAll("#hero .y-into, [data-part] h2, [data-part] .cap, .y-day b, .y-clock b")].filter((e) => up(e) && parseFloat(getComputedStyle(e).fontSize) > 27).map((e) => e.textContent.trim().replace(/\s+/g, " ")).filter(Boolean);
        return { says: [...new Set(words)].slice(0, 3).join(" | ").slice(0, 78), end: scrollY + innerHeight >= document.documentElement.scrollHeight - 3 };
      })),
    });
    let n = 0;
    const still = async () => page.screenshot({ path: path.join(dir, `${String(n).padStart(2, "0")}.png`) });
    const say = (w, went, said, ms, itself, bad) => console.log(`${String(n).padStart(2)}  ${`${w.part}${w.state == null ? "" : ` ${w.state}`}`.padEnd(8)} ${w.says.padEnd(78)} ${String(went).padStart(6)} px, words still at ${String(said).padStart(4)} ms, all of it at ${String(ms).padStart(4)}${itself ? ` (${itself})` : ""}${bad.length ? `   <- ${bad.join("; ")}` : ""}`);
    let was = await seen();
    let pic = await eye();
    say(was, 0, 0, 0, "", []);
    await still();
    const go = async (down) => {
      n++;
      const x = width * 0.62;
      const from = down ? height * 0.78 : height * 0.36;
      await thumb.swipe([x, from], [x, from + (down ? -far : far)], speed);
      const t0 = Date.now();
      if (args.includes("--bar") && (n === 4 || n === 9)) {
        await page.waitForTimeout(90);
        await page.setViewportSize({ width, height: height + (down ? 56 : 0) });
      }
      // Till nothing moves: two looks alike, a tenth of a second apart, and again.
      let [last, moved, quiet] = [await eye(), 0, 0];
      while (Date.now() - t0 < 3600 && quiet < 4) {
        await page.waitForTimeout(70);
        const now = await eye();
        const d = apart(now, last);
        if (d > 0.7) [moved, quiet] = [Date.now() - t0, 0];
        else quiet++;
        last = now;
      }
      await page.waitForTimeout(Math.max(0, 1000 - (Date.now() - t0)));
      const w = await seen();
      const now = await eye();
      const bad = [];
      const changed = apart(now, pic);
      if (changed < 1.2) bad.push("changed nothing");
      if (!w.last && Math.abs(w.off) > 24) bad.push(`stopped between two (${w.off} px off)`);
      const step = w.n == null ? null : w.n - was.n;
      if (step != null && !(w.last && !step) && step !== (down ? 1 : -1)) bad.push(step ? `went ${step} beats` : "stayed on the same beat");
      const itself = ITSELF[w.part] ?? ITSELF[`${w.part} ${w.state}`];
      const read = await words();
      if (read > 1000) bad.push(`its words still moving at ${read} ms`);
      if (moved > 1500 && !itself) bad.push(`still moving at ${moved} ms`);
      say(w, w.y - was.y, read, moved, itself, bad);
      wrong.push(...bad.map((b) => `${n}, ${w.part}: ${b}`));
      await still();
      [was, pic] = [w, now];
      return w;
    };
    let w = was;
    while (n < most && !w.end) w = await go(true);
    const down = n;
    console.log(`${name}: ${down} swipes to the end, ${far} px of thumb at ${speed} px/ms`);
    if (args.includes("--up")) {
      while (n < most * 2 && w.y > 3) w = await go(false);
      console.log(`${name}: ${n - down} back up`);
    }
    await strip(dir, Number(arg("sheet", 12)));
  } finally {
    await close();
  }
  console.log(wrong.length ? `${wrong.length} wrong:\n  ${wrong.join("\n  ")}` : "nothing wrong");
  process.exitCode = wrong.length ? 1 : 0;
})();
