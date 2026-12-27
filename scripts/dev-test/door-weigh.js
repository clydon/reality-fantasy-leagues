/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// Dev-only: what gameyourshow.com/play's door costs a slow phone, one build beside another: what's asked for before it can be used and after, how long till a tap does something, and how it
// scrolls with its phones going. A processor four times slower than this PC's, and a slow line (1.6 megabits, 150 ms there and back). Reads and writes nothing of the app's: ESPN and the rooms
// are answered here.
//
//   node scripts/dev-test/door-weigh.js <built folder> [<another>] [--runs=3] [--cpu=4]        (scripts/play/build.js --out=<folder>; a release's own is its play folder)
//
// Says, for each, the middle of its runs: `usable`: the letters and the games answer a tap. `asked before`, `after`: how many, and how much on the wire, by what they are. `frames`: how long each
// took while a finger scrolled from top to foot and back. `out of sight`: what changed in the phones in four seconds with them scrolled away (nothing should).
const path = require("path");
const { launch } = require("./browser");
const { serve } = require("../play/serve");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const [RUNS, CPU] = [Number(arg("runs", "3")), Number(arg("cpu", "4"))];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const mid = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const TEAMS = [["27", "Buccaneers", "bd1c36", "1", "Falcons", "a71930"], ["24", "Chargers", "0080c6", "15", "Dolphins", "008e97"], ["22", "Cardinals", "a40227", "18", "Saints", "d3bc8d"], ["17", "Patriots", "002a5c", "20", "Jets", "115740"], ["29", "Panthers", "0085ca", "23", "Steelers", "101820"]];
const board = () => ({ season: { year: 2026, type: 2 }, week: { number: 16 }, leagues: [{ season: { year: 2026 }, calendar: [] }], events: TEAMS.map(([a, an, ac, h, hn, hc], i) => ({ id: `40187${2000 + i}`, date: new Date(Date.now() + 4 * 3_600_000).toISOString(), competitions: [{ status: { type: { name: "STATUS_SCHEDULED", state: "pre" } }, competitors: [{ homeAway: "away", team: { id: a, name: an, color: ac } }, { homeAway: "home", team: { id: h, name: hn, color: hc } }] }] })) });

async function once(browser, url) {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 760 }, deviceScaleFactor: 2.6, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const send = async (r, body) => (await wait(250), r.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => {}));
  await ctx.route(/api\.espn\.com/, (r) => send(r, /week=|dates=/.test(r.request().url()) ? { events: [] } : board()));
  await ctx.route(/room\.gameyourshow\.com|localhost:8797/, (r) => (/lobbies/.test(r.request().url()) ? send(r, { on: true, games: {} }) : r.abort()));
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 1_600_000 / 8, uploadThroughput: 750_000 / 8 });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU });
  const got = new Map();
  cdp.on("Network.requestWillBeSent", (e) => got.set(e.requestId, { url: e.request.url, at: e.timestamp }));
  cdp.on("Network.loadingFinished", (e) => got.has(e.requestId) && Object.assign(got.get(e.requestId), { bytes: e.encodedDataLength, done: e.timestamp }));
  await page.addInitScript(() => {
    window.__at = {};
    new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.__at.lcp = Math.round(e.startTime)))).observe({ type: "largest-contentful-paint", buffered: true });
    window.__shift = 0;
    new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.__shift += e.value))).observe({ type: "layout-shift", buffered: true });
    const look = () => {
      const [box, game, up] = ["[data-code-box]", "[data-lobby]", '[data-up="true"]'].map((s) => document.querySelector(s));
      if (box && Object.keys(box).some((k) => k.startsWith("__reactProps"))) window.__at.wakes ??= Math.round(performance.now());
      if (game) window.__at.usable ??= Math.round(performance.now());
      if (up) window.__at.phones ??= Math.round(performance.now());
      setTimeout(look, 16);
    };
    look();
  });
  await page.goto(url, { waitUntil: "commit" });
  await page.waitForSelector("[data-lobby]", { timeout: 60_000 });
  await page.waitForSelector('[data-up="true"]', { timeout: 20_000 }).catch(() => {});
  await wait(6_000);
  const t = await page.evaluate(() => ({ ...window.__at, shift: Number(window.__shift.toFixed(3)), first: Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0) }));
  const all = [...got.values()].filter((x) => x.bytes != null && !x.url.startsWith("data:"));
  const t0 = Math.min(...[...got.values()].map((x) => x.at));
  const kind = (u) => (/\.woff2/.test(u) ? "fonts" : /\.js/.test(u) ? "code" : /\.(webp|jpg|png|svg)/.test(u) ? "pictures" : /espn|room/.test(u) ? "ESPN and the rooms" : "the page");
  const part = (xs) => Object.fromEntries([...new Set(xs.map((x) => kind(x.url)))].map((k) => [k, xs.filter((x) => kind(x.url) === k)]).map(([k, l]) => [k, `${l.length}, ${(l.reduce((n, x) => n + x.bytes, 0) / 1024).toFixed(0)} KB`]));
  const early = all.filter((x) => (x.at - t0) * 1000 <= t.usable);
  // A finger, from top to foot and back.
  const frames = page.evaluate(() => new Promise((ok) => {
    const at = [];
    const go = (now) => (at.push(now), window.__done ? ok(at.slice(1).map((x, i) => x - at[i])) : requestAnimationFrame(go));
    requestAnimationFrame(go);
  }));
  for (const d of [-2600, -2600, 2600, 2600]) await cdp.send("Input.synthesizeScrollGesture", { x: 200, y: 400, yDistance: d, speed: 1800, gestureSourceType: "touch" }), await wait(150);
  await page.evaluate(() => void (window.__done = true));
  const f = await frames;
  await page.evaluate(() => document.querySelector("[data-small]").scrollIntoView());
  await wait(900);
  const still = await page.evaluate(() => new Promise((ok) => {
    const el = document.querySelector(".pl-two");
    if (!el) return ok("no phones");
    let n = 0;
    const o = new MutationObserver((l) => (n += l.length));
    o.observe(el, { subtree: true, childList: true, attributes: true });
    setTimeout(() => (o.disconnect(), ok(n + el.getAnimations({ subtree: true }).filter((a) => a.playState === "running").length)), 4_000);
  }));
  await ctx.close();
  return { t, before: part(early), after: part(all.filter((x) => !early.includes(x))), frames: { middle: mid(f), slow: [...f].sort((a, b) => a - b)[Math.floor(f.length * 0.95)], over: f.filter((x) => x > 34).length, of: f.length }, still };
}

(async () => {
  const browser = await launch();
  for (const dir of args.filter((a) => !a.startsWith("--"))) {
    const site = await serve({ port: 0, dir: path.resolve(dir), rooms: true });
    const runs = [];
    for (let i = 0; i < RUNS; i++) runs.push(await once(browser, site.url));
    const m = (k) => mid(runs.map((r) => r.t[k] ?? NaN));
    console.log(`${dir}\n  words up ${m("first")} ms, the largest thing ${m("lcp")} ms, awake ${m("wakes")} ms, usable ${m("usable")} ms, its phones up ${m("phones")} ms, moved about ${m("shift")}`);
    console.log(`  asked before  ${JSON.stringify(runs[0].before)}\n  asked after   ${JSON.stringify(runs[0].after)}`);
    console.log(`  frames: ${mid(runs.map((r) => r.frames.middle)).toFixed(1)} ms in the middle, ${mid(runs.map((r) => r.frames.slow)).toFixed(1)} at the slow end, over 34 ms: ${runs.map((r) => `${r.frames.over} of ${r.frames.of}`).join(", ")}\n  out of sight: ${runs.map((r) => r.still).join(", ")}`);
    await site.close();
  }
  await browser.close();
  process.exit(0);
})();
