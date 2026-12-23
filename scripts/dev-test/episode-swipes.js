// Dev-only: what turning a show's episodes costs (docs/PLAN-episodes-tab.md, "The swipe"; src/new/show/record/beside.tsx), on one build at a time:
//
//   the server   every read made opening the tab, then turning back five episodes one after another, on a phone that has kept nothing; each read
//                asked again alone, warm: its queries, how many wait on one another, its processor time here, and what that is on the live
//                server ((in a row x 16 ms) + (processor x 3.2), docs/PLAN-speed.md)
//   the phone    a real touch; the longest the page holds the phone in one go while a finger drags, from letting go to the page being there, and drawing the
//                next ones in the quiet after it: by its own processor time as a processor --cpu times slower would take (the same however busy this PC is), and
//                by the clock with the browser slowed that much (it isn't: a busy PC doubles it)
//   frames       --only=frames --out=<dir>: a picture with the finger part of the way across and one after it, for each of --moves: where the page is
//                scrolled to and which way ("0:back,1100:next,end:back"; "stay": as the last one left it), --who, --width, --height, --page=9
//
//   node scripts/dev-test/episodes-lab-world.js up --stage=complete
//   next build, then on the world's clock (tonight-lab-world.js's header), with the inspector and the query log:
//     QUERY_LOG=<file> GYS_CLOCK_FILE=.ui-atlas/ti/clock.json node --inspect=9443 --require <abs>/scripts/dev-test/fake-clock.cjs
//       --require <abs>/scripts/dev-test/query-log.js node_modules/next/dist/bin/next start -p 3043
//   BASE=http://localhost:3043 node scripts/dev-test/episode-swipes.js --log=<file> --inspect=9443 [--only=server,phone] [--by=tap] [--cpu=4] [--rounds=2]
//
// --by=tap turns them by the strip, for a build with no swipe. zt people only; reads, never writes. Numbers, no verdict.
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open, finger, BASE } = require("./browser");
const { inspector, signIn } = require("./cpu-cost");

const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const W = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "world.json"), "utf8"));
const C = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "clock.json"), "utf8"));
const only = arg("only", "server,phone").split(",");
const tap = arg("by") === "tap";
const rest = (ms) => new Promise((ok) => setTimeout(ok, ms));
const median = (xs) => xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;
const short = (p) => p.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, "<id>").replace(/[?&](couch|tz|running)=[^&]*/g, "").replace(/^\/api\/(seasons\/<id>\/)?/, "");

/** A phone on the world's clock, with episodes drawn beside the one it's on as people have them. */
async function visit({ who = "alex", width = 390, height = 844 } = {}) {
  const b = await open({ user: `zt_nd_${who}`, pass: "zt-pass-12345", width, height, motion: "on", keep: true, beside: true });
  await b.page.addInitScript((by) => {
    const D = Date;
    window.Date = class extends D {
      constructor(...a) {
        if (a.length) super(...a);
        else super(D.now() + by);
      }
      static now() {
        return D.now() + by;
      }
    };
  }, Date.parse(C.at) - C.set);
  return b;
}
const at = (page) => page.evaluate(() => Number(document.querySelector("[data-episode-head]")?.dataset.episodeHead));
/** One episode back, by a finger or by the strip; settled, and what's beside it drawn again. */
async function turn(page, f, n) {
  if (tap) {
    await page.evaluate(() => scrollTo(0, 0));
    await page.locator(`[data-strip-ep="${n - 1}"]`).click();
  } else await f.drag([90, 520], [330, 528], { ms: 240, steps: 15 });
  await page.waitForFunction((k) => Number(document.querySelector("[data-episode-head]")?.dataset.episodeHead) === k && !document.querySelector("[data-turning]") && document.querySelector(`[data-record="${k}"]`), n - 1, { timeout: 30000 });
}
const besides = (page) =>
  tap
    ? Promise.resolve()
    : page.waitForFunction(() => {
        const n = Number(document.querySelector("[data-page]:not([aria-hidden])").dataset.page);
        const drawn = [...document.querySelectorAll("[data-page]")].map((x) => Number(x.dataset.page));
        return n === 0 || drawn.includes(n - 1);
      }, null, { timeout: 30000 });

async function server() {
  const log = path.resolve(arg("log"));
  const cpu = await inspector(arg("inspect", "9443"));
  const { cookies, done } = await signIn([W.users.alex]);
  const { page, close, quiet } = await visit();
  const calls = [];
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (r.method() === "GET" && u.pathname.startsWith("/api/")) calls.push(u.pathname + u.search);
  });
  /** One call alone: what it costs. */
  const cost = async (url) => {
    const ms = [];
    let [queries, row] = [0, 0];
    for (let i = 0; i < 7; i++) {
      fs.writeFileSync(log, "");
      const from = await cpu.cpu();
      await (await fetch(`${BASE}${url}`, { headers: { cookie: cookies.get(W.users.alex) } })).arrayBuffer();
      ms.push((await cpu.cpu()) - from);
      await rest(60);
      const qs = fs.readFileSync(log, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)).sort((a, b) => a.t - b.t);
      let end = 0;
      [queries, row] = [qs.length, 0];
      for (const q of qs) {
        const after = q.t >= end - 0.5;
        if (after) row++;
        end = after ? q.t + q.ms : Math.min(end, q.t + q.ms);
      }
    }
    const work = median(ms.slice(2));
    return { queries, row, work, live: Math.round(row * 16 + work * 3.2) };
  };
  try {
    const f = await finger(page);
    const parts = {};
    const part = async (name, fn) => {
      calls.length = 0;
      await fn();
      await quiet(2500, 40000);
      parts[name] = [...calls];
    };
    await part("opening the tab", async () => {
      await page.goto(`${BASE}/show/${W.seasonId}/episodes`, { waitUntil: "load" });
      await page.locator("[data-loaded] [data-record]").first().waitFor({ timeout: 60000 });
      await besides(page);
    });
    await part("five episodes back, one after another", async () => {
      for (let i = 0; i < 5; i++) {
        await turn(page, f, await at(page));
        await besides(page);
        await rest(500);
      }
      await rest(1000);
    });
    await part("and staying on the last of them", async () => rest(5000));
    for (const [name, urls] of Object.entries(parts)) {
      let [q, row, work, live] = [0, 0, 0, 0];
      console.log(`\n${name}: ${urls.length} calls`);
      for (const url of urls) {
        const c = await cost(url);
        [q, row, work, live] = [q + c.queries, row + c.row, work + c.work, live + c.live];
        const names = url.startsWith("/api/screen") ? new URL(url, BASE).searchParams.getAll("p").map(short).join(" + ") : short(url);
        console.log(`  ${String(c.queries).padStart(3)} queries ${String(c.row).padStart(3)} in a row ${c.work.toFixed(0).padStart(4)} ms here ${String(c.live).padStart(5)} ms live  ${names}`);
      }
      console.log(`  ${String(q).padStart(3)} queries ${String(row).padStart(3)} in a row ${work.toFixed(0).padStart(4)} ms here ${String(live).padStart(5)} ms live  in all`);
    }
  } finally {
    await close();
    cpu.close();
    await done();
  }
}

async function phone() {
  const rate = Number(arg("cpu", "4"));
  const { page, close, quiet } = await visit();
  try {
    await page.goto(`${BASE}/show/${W.seasonId}/episodes`, { waitUntil: "load" });
    await page.locator("[data-loaded] [data-record]").first().waitFor({ timeout: 60000 });
    await quiet(1500, 30000);
    const f = await finger(page);
    const cdp = await page.context().newCDPSession(page);
    // Every frame the page makes, and which part of a turn it's in, which the browser's own trace is told too.
    await page.evaluate(() => {
      const F = (window.__frames = []);
      let part = "still";
      let last = performance.now();
      const say = (p) => {
        part = p;
        performance.mark(`turn:${p}`);
      };
      window.addEventListener("touchstart", () => say("drag"), true);
      window.addEventListener("touchend", () => say("slide"), true);
      const frame = (now) => {
        F.push([part, now - last]);
        if (part === "slide" && !document.querySelector("[data-turning]")) say("after");
        last = now;
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
    /** What each task of the page's own took of the processor over `run`, by the part of the turn it began in. */
    const tasks = async (run) => {
      const events = [];
      const on = (e) => events.push(...e.value);
      cdp.on("Tracing.dataCollected", on);
      await cdp.send("Tracing.start", { transferMode: "ReportEvents", categories: "devtools.timeline,disabled-by-default-devtools.timeline,toplevel,blink.user_timing" });
      await run();
      const done = new Promise((ok) => cdp.once("Tracing.tracingComplete", ok));
      await cdp.send("Tracing.end");
      await done;
      cdp.off("Tracing.dataCollected", on);
      const marks = events.filter((e) => /^turn:/.test(e.name)).sort((a, b) => a.ts - b.ts);
      const { pid, tid } = marks[0];
      return events.filter((e) => e.name === "RunTask" && e.pid === pid && e.tid === tid && e.tdur).map((e) => [marks.filter((m) => m.ts <= e.ts + e.dur).at(-1)?.name.slice(5) ?? "still", (e.tdur / 1000) * rate]);
    };
    const parts = { drag: "dragging", slide: "from letting go to there", after: "in the quiet after" };
    for (const by of ["its own processor time", "the clock"]) {
      const clock = by === "the clock";
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: clock ? rate : 1 });
      const seen = { drag: [], slide: [], after: [] };
      for (let r = 0; r < Number(arg("rounds", "2")); r++) {
        await page.locator("[data-strip-ep]:has(img)").last().evaluate((el) => el.click());
        await rest(4000);
        for (let i = 0; i < 4; i++) {
          await besides(page);
          await rest(1500);
          const n = await at(page);
          await page.evaluate(() => (window.__frames.length = 0));
          const go = async () => {
            await turn(page, f, n);
            await rest(2600);
          };
          const rows = clock ? (await go(), await page.evaluate(() => window.__frames)) : await tasks(go);
          for (const p of Object.keys(parts)) seen[p].push(Math.round(Math.max(0, ...rows.filter((x) => x[0] === p).map((x) => x[1]))));
        }
      }
      console.log(`\na processor ${rate} times slower, by ${by}: the longest of each turn, the median and the worst of ${seen.drag.length}`);
      for (const [p, what] of Object.entries(parts)) console.log(`  ${what.padEnd(26)} ${median(seen[p])} ms, ${Math.max(...seen[p])}  (${seen[p].join(" ")})`);
    }
  } finally {
    await close();
  }
}

/** The middle of a swipe, and after it. */
async function frames() {
  const out = arg("out", path.join(".ui-atlas", "episode-swipes"));
  fs.mkdirSync(out, { recursive: true });
  const [width, height] = [Number(arg("width", "390")), Number(arg("height", "844"))];
  const { page, close, quiet, errors } = await visit({ who: arg("who", "alex"), width, height });
  try {
    await page.goto(`${BASE}/show/${W.seasonId}/episodes${arg("page") ? `?page=ep${arg("page")}` : ""}`, { waitUntil: "load" });
    await page.locator("[data-loaded] [data-swipe-pages]").waitFor({ timeout: 60000 });
    await quiet(2500, 30000);
    const f = await finger(page);
    for (const move of arg("moves", "0:back,0:next").split(",")) {
      const [y, way] = move.split(":");
      if (y !== "stay") await page.evaluate((to) => scrollTo(0, to === "end" ? document.documentElement.scrollHeight : Number(to)), y);
      await rest(1800);
      const n = await at(page);
      const [from, to] = way === "back" ? [width * 0.2, width * 0.78] : [width * 0.8, width * 0.22];
      await f.drag([from, height * 0.6], [to, height * 0.61], { ms: 420, steps: 24, hold: 120, keep: true });
      const name = path.join(out, `${arg("name", W.stage)}-${n}-${y}-${way}`);
      await page.screenshot({ path: `${name}-1.png` });
      await f.up();
      await rest(900);
      await page.screenshot({ path: `${name}-2.png` });
      console.log(`  Ep ${n}, ${way} from ${y}: now Ep ${await at(page)} at ${await page.evaluate(() => Math.round(scrollY))}  ${name}-1.png`);
    }
    if (errors.length) console.log("  errors:", errors.slice(0, 4));
  } finally {
    await close();
  }
}

(async () => {
  if (only.includes("server")) await server();
  if (only.includes("phone")) await phone();
  if (only.includes("frames")) await frames();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
