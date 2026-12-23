/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: what a swipe from show to show costs the phone on Channels, the hub (docs/PLAN-hub.md, "The swipe"): real touches, the processor
// slowed. For each swipe, the page's own work (its main thread's tasks) while the thumb's on it, while it slides on by itself, and after it has
// landed, as this PC timed it and with its own other work taken out (a fixed sum is timed between swipes, against its best); then what drawing the channels either side ahead comes to (elements, pictures, bytes).
//   BASE=http://localhost:3035 node scripts/dev-test/hub-swipe-cost.js [--rate=4] [--who=alex] [--swipes=6] [--most=20]
// Needs the app at BASE, a production build (a dev one measures itself), on hub-i-world.js's world and its clock. Exit 1 where one frame in twenty
// under the thumb is over --most ms, the PC's other work taken out.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { finger, open, BASE } = require("./browser");

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
// (DrawFrame: a frame the browser put up, whoever moved it. A slide runs without the page, so its frames keep coming while the page draws.)
const gaps = (events, from, to) => {
  const at = events.filter((e) => e.name === "DrawFrame" && e.ts >= from && e.ts < to).map((e) => e.ts).sort((a, b) => a - b);
  const by = at.slice(1).map((t, i) => t - at[i]).sort((a, b) => b - a);
  return `${at.length} frames, the longest wait ${ms(by[0] ?? 0)} ms, ${by.filter((x) => x > 34000).length} over 34`;
};
const [RATE, SWIPES, MOST] = [Number(arg("rate", 4)), Number(arg("swipes", 6)), Number(arg("most", 20))];
const clock = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "hub-i", "clock.json"), "utf8"));
const NAMES = /^(UpdateLayoutTree|Layout|PrePaint|Paint|Layerize|Commit|FunctionCall|EventDispatch|HitTest|TimerFire|FireAnimationFrame|MinorGC|MajorGC|RunMicrotasks|Decode Image)$/;
const ms = (us) => Math.round(us / 100) / 10;

(async () => {
  const { page, close } = await open({ user: `zt_hi_${arg("who", "alex")}`, pass: "zt-pass-12345", width: 390, height: 844, motion: "on", keep: true });
  let bad = false;
  let result = "";
  try {
    await page.clock.setFixedTime(Date.parse(clock.at) + (Date.now() - clock.set));
    const got = [];
    page.on("response", async (r) => /\/cut\?|image\.tmdb|\/art\//.test(r.url()) && got.push([r.url(), Number(r.headers()["content-length"] ?? 0)]));
    await page.goto(`${BASE}/home`, { waitUntil: "load" });
    await page.locator("[data-channels]").waitFor({ timeout: 60000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(2500);
    const ahead = await page.evaluate(() => ({ all: document.querySelectorAll("*").length, stage: document.querySelectorAll("[data-stage] *").length, words: document.querySelectorAll("[data-beside] *").length, drawn: document.querySelectorAll("[data-part=words]").length }));
    console.log(`drawn: ${ahead.drawn} channels; the ones beside it have ${ahead.words} elements of words, of ${ahead.stage} in the first view and ${ahead.all} on the page; ${got.length} pictures came, ${Math.round(got.reduce((n, x) => n + x[1], 0) / 1024)} KB`);

    // A sum that always takes as long: the best of many is this PC with nothing else to do.
    const sum = (times) => page.evaluate((times) => { const out = []; for (let i = 0; i < times; i++) { const t = new Event("x").timeStamp; let x = 0; for (let k = 0; k < 4e6; k++) x += k % 7; out.push(new Event("x").timeStamp - t + (x < 0 ? 1 : 0)); } return out.sort((a, b) => a - b); }, times);
    const best = (await sum(60))[0];
    const all = [];
    const f = await finger(page);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: RATE });
    await page.waitForTimeout(1500);
    const events = [];
    cdp.on("Tracing.dataCollected", (e) => events.push(...e.value));
    const mark = (name) => page.evaluate((n) => console.timeStamp(n), name);
    for (let k = 0; k < SWIPES; k++) {
      const now = await sum(15);
      const busy = Math.max(1, now[7] / (best * RATE));
      const [x0, x1] = k % 4 < 2 ? [330, 110] : [60, 280];
      events.length = 0;
      await cdp.send("Tracing.start", { transferMode: "ReportEvents", categories: "devtools.timeline,disabled-by-default-devtools.timeline,disabled-by-default-devtools.timeline.frame,devtools.timeline.frame,toplevel" });
      await mark("t-down");
      await f.drag([x0, 320], [x1, 326], { ms: 450, steps: 27 });
      await mark("t-up");
      await page.waitForFunction(() => !("turning" in document.querySelector("[data-stage]").dataset), null, { polling: 100, timeout: 8000 });
      await mark("t-land");
      await page.waitForTimeout(900);
      const done = new Promise((ok) => cdp.once("Tracing.tracingComplete", ok));
      await cdp.send("Tracing.end");
      await done;
      const at = Object.fromEntries(events.filter((e) => e.name === "TimeStamp" && e.args.data?.message).map((e) => [e.args.data.message, e]));
      const { pid, tid } = at["t-down"];
      const mine = events.filter((e) => e.pid === pid && e.tid === tid && e.ph === "X");
      const tasks = mine.filter((e) => e.name === "RunTask" && e.dur > 1000);
      const line = (name, from, to) => {
        const xs = tasks.filter((t) => t.ts >= from && t.ts < to).sort((a, b) => b.dur - a.dur);
        const by = {};
        if (xs[0]) for (const e of mine) if (NAMES.test(e.name) && e.ts >= xs[0].ts && e.ts + (e.dur || 0) <= xs[0].ts + xs[0].dur) by[e.name === "EventDispatch" ? `on ${e.args.data.type}` : e.name] = (by[e.name === "EventDispatch" ? `on ${e.args.data.type}` : e.name] || 0) + e.dur;
        const what = Object.entries(by).filter(([, v]) => v > 2000).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([n, v]) => `${n} ${ms(v)}`).join(", ");
        console.log(`  ${name}: ${xs.length} tasks, the longest ${ms(xs[0]?.dur ?? 0)} ms${xs[0]?.dur > MOST * 1000 ? ` (${what})` : ""}, over ${MOST} ms: ${xs.filter((t) => t.dur > MOST * 1000).map((t) => ms(t.dur)).join(", ") || "none"}`);
        return (xs[0]?.dur ?? 0) / 1000;
      };
      console.log(`swipe ${k + 1}, to ${await page.locator("[data-channels]").getAttribute("data-channels")} (the PC ${busy.toFixed(1)} times slower than its best)`);
      all.push(...tasks.filter((t) => t.ts >= at["t-down"].ts && t.ts < at["t-up"].ts && mine.some((e) => e.name === "UpdateLayoutTree" && e.ts >= t.ts && e.ts < t.ts + t.dur)).map((t) => t.dur / 1000 / busy));
      console.log(`  frames under the thumb: ${gaps(events, at["t-down"].ts, at["t-up"].ts)}; sliding on: ${gaps(events, at["t-up"].ts, at["t-land"].ts)}`);
      // (Its own reading back of what it marked is in the last part, not the swipe's.)
      line("under the thumb", at["t-down"].ts, at["t-up"].ts);
      line("sliding on", at["t-up"].ts, at["t-land"].ts);
      line("landed", at["t-land"].ts, Infinity);
    }
    all.sort((a, b) => a - b);
    const p = (x) => all[Math.min(all.length - 1, Math.floor(all.length * x))].toFixed(1);
    bad = Number(p(0.95)) > MOST;
    result = `under the thumb, ${all.length} frames of the page's own work, the PC's other work taken out: half within ${p(0.5)} ms, 19 in 20 within ${p(0.95)}, the longest ${p(1)}`;
  } finally {
    await close();
  }
  console.log(result);
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
