/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// How much a frame of the front page asks of a phone, a part at a time: the main thread's own processor time, not the clock's, so a busy PC doesn't change it.
// A phone has 16.7 ms a frame for 60 a second; a middling one is taken to be four times slower than this PC (--slow).
//
//   node scripts/front/work.js [cast couch yours] [--size=390x844] [--slow=4] [--part=games]        (built: scripts/front/build.js; it's served here)
//
// A page that goes a beat at a time under a thumb (yours, on a phone's size) is swiped through, a beat a swipe; any other's scrolled steadily.
// Prints each part's middle frame and its slowest one in twenty, in that phone's milliseconds; exits 1 when a middle one is over 16.7 (or --most).
const { spawn } = require("child_process");
const path = require("path");
const { finger, open } = require("../dev-test/browser");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const names = args.filter((a) => !a.startsWith("--"));
const [width, height] = arg("size", "390x844").split("x").map(Number);
const [slow, most, only] = [Number(arg("slow", 4)), Number(arg("most", 16.7)), arg("part", "")];

(async () => {
  const srv = spawn(process.execPath, [path.join(__dirname, "build.js"), "none", "--serve=3033"], { stdio: ["ignore", "pipe", "inherit"] });
  await new Promise((r) => srv.stdout.once("data", r));
  let bad = 0;
  for (const name of names.length ? names : ["yours"]) {
    const { page, close } = await open({ width, height });
    try {
      const cdp = await page.context().newCDPSession(page);
      await page.goto(`http://localhost:3033/${name}/`);
      await page.waitForTimeout(5000);
      const parts = await page.evaluate(() => {
        const l = [...document.querySelectorAll("[data-part]")].filter((e) => !e.hidden).map((e) => [e.dataset.part, e.getBoundingClientRect().top + scrollY, e.offsetHeight, e.querySelectorAll(".y-stop").length || 1]);
        return l.length ? l : [["page", innerHeight, document.documentElement.scrollHeight - innerHeight]];
      });
      const beats = await page.evaluate(() => document.documentElement.classList.contains("thumb"));
      const thumb = await finger(page);
      for (const [part, top, h, n] of parts) {
        if (only && part !== only) continue;
        const ev = [];
        cdp.removeAllListeners("Tracing.dataCollected");
        cdp.on("Tracing.dataCollected", (d) => ev.push(...d.value));
        await page.evaluate((y) => scrollTo(0, y), Math.max(0, top - height));
        await page.waitForTimeout(500);
        await cdp.send("Tracing.start", { traceConfig: { includedCategories: ["toplevel", "devtools.timeline", "blink.user_timing"] } });
        // A scroll as the browser hears one from outside: the page finds out where it is, and nobody asks it to work itself out first.
        const from = await page.evaluate(() => scrollY);
        for (let i = 0; beats && i < n; i++) {
          await thumb.swipe([width * 0.6, height * 0.76], [width * 0.6, height * 0.42], 1.1);
          await page.waitForTimeout(900);
        }
        if (!beats) await cdp.send("Input.synthesizeScrollGesture", { x: width / 2, y: height * 0.6, yDistance: -Math.min(h, 4000), speed: 1100, gestureSourceType: "mouse" });
        const went = (await page.evaluate(() => scrollY)) - from;
        const done = new Promise((r) => cdp.once("Tracing.tracingComplete", r));
        await cdp.send("Tracing.end");
        await done;
        const main = ev.find((e) => e.name === "Layerize")?.tid;
        const frames = ev.filter((e) => e.tid === main && e.ph === "X" && (e.name === "ThreadControllerImpl::RunTask" || e.name === "RunTask") && (e.tdur ?? 0) > 0).sort((a, b) => a.ts - b.ts);
        // A frame's the work from one drawing of it to the next.
        const draws = ev.filter((e) => e.tid === main && e.name === "Layerize").map((e) => e.ts).sort((a, b) => a - b);
        const per = draws.slice(1).map((t, i) => frames.filter((f) => f.ts > draws[i] && f.ts <= t).reduce((n, f) => n + f.tdur, 0) / 1000);
        const sorted = [...per].sort((a, b) => a - b);
        const at = (q) => ((sorted[Math.floor(sorted.length * q)] ?? 0) * slow).toFixed(1);
        if (Number(at(0.5)) > most) bad++;
        console.log(`${name} ${part.padEnd(7)} ${String(per.length).padStart(4)} frames: ${at(0.5).padStart(5)} ms, one in twenty over ${at(0.95)} (${Math.round(went)} px of ${h})`);
      }
    } finally {
      await close();
    }
  }
  srv.kill();
  process.exit(bad ? 1 : 0);
})();
