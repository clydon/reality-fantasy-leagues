/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// How fast each page paints on a slow connection, and how steadily it moves under a thumb on a middling phone (scripts/front/build.js --serve=3033 running).
//
//   node scripts/front/speed.js [cast couch yours] [--slow=4] [--size=390x844]
//
// Paint: slow 4G (1.6 Mbit/s, 150 ms there and back) and the processor slowed `--slow` times: when the first words and the biggest thing on the screen are
// drawn. Movement: the whole page scrolled at 1,100 px a second, slowed the same; how many frames came late (over 20 ms and over 34), and the page's worst
// stretch. A busy PC reads worse than the phone would: run it when nothing else is.
const { open } = require("../dev-test/browser");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const names = args.filter((a) => !a.startsWith("--"));
const [width, height] = arg("size", "390x844").split("x").map(Number);
const slow = Number(arg("slow", 4));

(async () => {
  for (const name of names.length ? names : ["cast", "couch", "yours"]) {
    const { page, close } = await open({ width, height });
    try {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Network.enable");
      await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6e6 / 8) * 0.9, uploadThroughput: (750e3 / 8) * 0.9 });
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: slow });
      await page.addInitScript(() => {
        window.__big = 0;
        new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.__big = e.startTime))).observe({ type: "largest-contentful-paint", buffered: true });
      });
      // The hash holds the page on its first show: how fast one is, not how fast six are.
      await page.goto(`http://localhost:3033/${name}/#survivor`, { waitUntil: "load" });
      await page.waitForTimeout(3000);
      const paint = await page.evaluate(() => [performance.getEntriesByName("first-contentful-paint")[0]?.startTime, window.__big, performance.getEntriesByType("resource").filter((r) => r.startTime < 1500).reduce((n, r) => n + r.transferSize, 0)]);
      await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
      const go = () =>
        page.evaluate(async () => {
          const late = [];
          const all = [];
          let t = performance.now();
          const end = document.documentElement.scrollHeight - innerHeight;
          let y = 0;
          while (y < end) {
            await new Promise((r) => requestAnimationFrame(r));
            const now = performance.now();
            const ms = now - t;
            t = now;
            y = Math.min(end, y + Math.min(60, (1100 * ms) / 1000));
            scrollTo(0, y);
            all.push(ms);
            if (ms > 34) late.push([Math.round(y), Math.round(ms)]);
          }
          return { n: all.length, over20: all.filter((m) => m > 20).length, late, mean: all.reduce((a, b) => a + b, 0) / all.length };
        });
      await go();
      await page.evaluate(() => scrollTo(0, 0));
      const move = await go();
      const worst = [...move.late].sort((a, b) => b[1] - a[1]).slice(0, 4);
      console.log(`${name}: first words ${Math.round(paint[0])} ms, biggest thing ${Math.round(paint[1])} ms; ${(1000 / move.mean).toFixed(0)} frames a second, ${move.over20} of ${move.n} late (${move.late.length} over 34 ms${worst.length ? `; worst ${worst.map((w) => `${w[1]} ms at ${w[0]}`).join(", ")}` : ""})`);
    } finally {
      await close();
    }
  }
})();
