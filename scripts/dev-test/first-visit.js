/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: Channels on a phone that's never been to Home (docs/PLAN-hub.md, "The first visit"): when the page is there and what it says then,
// everything that changes in its first view after, and what the visit cost: calls and how many deep they wait on one another, bytes, queries,
// the server's CPU. The processor slowed and a phone's network, both by CDP, so two builds can be told apart on this PC.
//
//   node scripts/dev-test/hub-i-world.js up --stage=G3 --teams=alex:football/nfl:17,alex:hockey/nhl:1,riley:football/nfl:17   (then user_settings.hub)
//   (a production build on the world's clock, its database through db-far.js and its sports from espn-at.js, node --inspect=9346: one server at a time)
//   BASE=http://localhost:3036 node scripts/dev-test/first-visit.js [--who=alex,casey] [--times=3] [--slow=4] [--rtt=60] [--down=8] [--up=3]
//        [--inspect=9346] [--far=5444] [--said] (every change in the first view, in words) [--shots=<dir>] (as it's first there, and a moment after)
//        [--files] (the app's own files are on the phone already, and nothing it has read: what's left is the reads and the drawing)
//        [--out=<file> --label=<build>] (a line a visit: two builds are only told apart taken in turns, one server at a time)
//        [--cold] (nothing of any league's games in hand on the server: the world's kept scoreboards are dropped before each visit)
//
// Each visit is a fresh browser with only its session's cookie; one a person goes first, uncounted, so the server is warm. Writes nothing but
// --cold's rows (zt-tape: ones). Local only.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");
const { open, BASE } = require("./browser");
const { inspector } = require("./cpu-cost");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const has = (k) => args.includes(`--${k}`);
const [TIMES, SLOW, RTT, DOWN, UP] = [["times", 3], ["slow", 4], ["rtt", 60], ["down", 8], ["up", 3]].map(([k, d]) => Number(arg(k, d)));
const SHOTS = arg("shots", "");
const url = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(url)) throw new Error("a local database only");
const DB = new URL(url).pathname.slice(1);
const queries = async () => (await (await fetch(`http://127.0.0.1:${arg("far", "5444")}/`)).json().catch(() => ({ queries: {} }))).queries[DB] ?? 0;
const median = (xs) => xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)];

/** In the page, before any of it: the world's clock (`off`: how far it's from the real one; null: it's moved some other way), and the first view
 *  written down in window.__seen each time a frame would draw it differently. */
function watch(off) {
  const Real = Date;
  if (off != null)
    window.Date = class extends Real {
      constructor(...a) {
        if (a.length) super(...a);
        else super(Real.now() + off);
      }
      static now() {
        return Real.now() + off;
      }
    };
  const seen = (window.__seen = []);
  const text = (e) => (e ? e.innerText.replace(/\s+/g, " ").trim() : null);
  const colours = (e) => [...e.querySelectorAll("[style*=background]")].map((x) => x.style.background).join(" ").match(/#[0-9a-f]{3,8}|rgba?\([^)]*\)/gi)?.join(" ") ?? "";
  const now = () => {
    const page = document.querySelector("[data-channels]");
    if (!page) return null;
    const [c, on] = [page.querySelector("[data-channel]"), page.querySelector('[data-picture="on"]')];
    return {
      channel: c?.dataset.channel,
      name: page.querySelector("h1")?.textContent,
      says: text(c?.querySelector("[data-says]")),
      words: text(c),
      picture: on && [on.querySelector("[data-art]")?.getAttribute("src") ?? "", colours(on)].join(" "),
      marks: on && [...on.querySelectorAll("[data-team-mark]")].map((x) => (x.dataset.teamMark === "picture" ? new URL(x.src).searchParams.get("key") : `(${x.textContent})`)).join(" "),
      row: [...page.querySelectorAll("[data-tile]")].map((x) => x.dataset.tile).join(" "),
      tags: [...page.querySelectorAll("[data-tile]")].map((x) => text(x)).join(" | "),
      leagues: text(page.querySelector("[data-leagues]")),
      // Where each line of the channel stands, and the row.
      places: ["[data-says], [data-coming] > [aria-hidden]", "[data-act]", "[data-living], [data-quiet=held]", "[data-row]"].map((q) => ((e) => (e ? Math.round(e.getBoundingClientRect().bottom) : null))(page.querySelector(q))).join(" "),
    };
  };
  let [last, due] = ["", false];
  const look = () => {
    due = false;
    const s = now();
    const said = JSON.stringify(s);
    if (s && said !== last) {
      last = said;
      seen.push({ at: Math.round(performance.now()), ...s });
    }
  };
  new MutationObserver(() => {
    if (due) return;
    due = true;
    requestAnimationFrame(look);
  }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
  window.__moved = [];
  new PerformanceObserver((l) => window.__moved.push(...l.getEntries().map((e) => [Math.round(e.startTime), Number(e.value.toFixed(4))]))).observe({ type: "layout-shift", buffered: true });
}

async function visit(who, cpu, shot) {
  const b = await open({ user: `zt_hi_${who}`, pass: "zt-pass-12345", width: 390, height: 844, motion: "on", keep: true });
  try {
    const clock = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "hub-i", "clock.json"), "utf8"));
    await b.page.addInitScript(watch, Date.parse(clock.at) - clock.set);
    const cdp = await b.page.context().newCDPSession(b.page);
    await cdp.send("Network.enable");
    if (has("files")) {
      await cdp.send("Network.setBlockedURLs", { urls: ["*/api/*"] });
      await b.page.goto(`${BASE}/home`, { waitUntil: "load" });
      await b.page.waitForTimeout(1500);
      await b.page.evaluate(() => (localStorage.clear(), sessionStorage.clear()));
      await cdp.send("Network.setBlockedURLs", { urls: [] });
      await b.page.goto("about:blank");
      b.errors.length = 0;
    }
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: RTT, downloadThroughput: (DOWN * 1e6) / 8, uploadThroughput: (UP * 1e6) / 8 });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: SLOW });
    const calls = new Map();
    let from = null;
    let bytes = 0;
    cdp.on("Network.requestWillBeSent", (e) => {
      from ??= e.timestamp;
      const u = new URL(e.request.url);
      if (u.pathname.startsWith("/api/")) calls.set(e.requestId, { url: decodeURIComponent(u.pathname + u.search), at: (e.timestamp - from) * 1000, end: null, bytes: 0 });
    });
    cdp.on("Network.loadingFinished", (e) => {
      bytes += e.encodedDataLength;
      const c = calls.get(e.requestId);
      if (c) Object.assign(c, { end: (e.timestamp - from) * 1000, bytes: e.encodedDataLength });
    });
    const [q0, c0] = [await queries(), await cpu.cpu()];
    await b.page.goto(`${BASE}/home`, { waitUntil: "commit" });
    await b.page.locator("[data-channels]").waitFor({ timeout: 60000 });
    if (shot) await b.page.screenshot({ path: `${shot}-first.png` });
    await b.quiet(900, 20000);
    await b.page.waitForTimeout(400);
    const [q1, c1] = [await queries(), await cpu.cpu()];
    if (shot) await b.page.screenshot({ path: `${shot}-after.png` });
    const { seen, moved, loading } = await b.page.evaluate(() => ({ seen: window.__seen, moved: window.__moved, loading: Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0) }));
    // How deep the calls wait on one another: one asked after another had answered is a wave further on (but for two that nothing waits on).
    const list = [...calls.values()].filter((c) => c.end != null).sort((x, y) => x.at - y.at);
    for (const c of list) c.wave = 1 + Math.max(0, ...list.filter((o) => o.end <= c.at && o.wave && !/sports\/places|league-art/.test(o.url)).map((o) => o.wave));
    const pictures = (c) => /\/(pictures|picture|avatar)\b/.test(c.url);
    const reads = list.filter((c) => !pictures(c));
    const there = seen[0].at;
    return {
      loading, there,
      // Everything in its first view as it stays.
      settled: seen.at(-1).at,
      waves: Math.max(0, ...reads.filter((c) => c.end <= there).map((c) => c.wave)),
      all: Math.max(...reads.map((c) => c.wave)),
      calls: reads.length, kb: reads.reduce((t, c) => t + c.bytes, 0) / 1024, home: (reads.find((c) => /me\/home/.test(c.url))?.bytes ?? 0) / 1024, page: bytes / 1024,
      queries: q1 - q0, cpu: c1 - c0,
      // The row's order and the picture, each time they changed once something was up.
      places: new Set(seen.map((s) => s.row)).size - 1, pictures: new Set(seen.map((s) => `${s.channel} ${s.picture}`)).size - 1, marks: new Set(seen.map((s) => s.marks)).size - 1,
      shift: moved.filter(([t]) => t >= there).reduce((t, [, v]) => t + v, 0),
      seen, reads, errors: b.errors,
    };
  } finally {
    await b.close();
  }
}

module.exports = { watch };
if (require.main === module) (async () => {
  const cpu = await inspector(arg("inspect", "9346"));
  const db = new Client({ connectionString: url });
  await db.connect();
  const drop = () => (has("cold") ? db.query("DELETE FROM sports_cache WHERE key LIKE 'zt-tape:%:events:%'") : null);
  try {
    for (const who of arg("who", "alex,casey").split(",")) {
      if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
      await visit(who, cpu, null);
      const got = [];
      for (let k = 0; k < TIMES; k++) {
        await drop();
        got.push(await visit(who, cpu, SHOTS && k === TIMES - 1 ? path.join(SHOTS, who) : null));
        const { seen, reads, errors, ...x } = got.at(-1);
        if (arg("out", "")) fs.appendFileSync(arg("out", ""), `${JSON.stringify({ label: arg("label", ""), who, ...x, first: seen[0].channel, calls: reads.length, errors: errors.length })}\n`);
      }
      const of = (k, n = 0) => `${median(got.map((x) => x[k])).toFixed(n)} (${got.map((x) => x[k].toFixed(n)).join(" ")})`;
      console.log(`\n${who}: loading said ${of("loading")} · there ${of("there")} ms · settled ${of("settled")} ms`);
      console.log(`  waves before it's there ${of("waves")}, in all ${of("all")} · calls ${of("calls")} · reads ${of("kb", 1)} KB (home ${of("home", 1)}), the page whole ${of("page")} KB`);
      console.log(`  queries ${of("queries")} · server CPU ${of("cpu")} ms · the row changed ${of("places")}, the picture ${of("pictures")}, its marks ${of("marks")} · shifted ${of("shift", 3)}`);
      const one = got.at(-1);
      console.log(`  first: ${one.seen[0].channel} · ${one.seen[0].name} · ${one.seen[0].says} · row ${one.seen[0].row.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, (x) => x.slice(0, 4))}`);
      if (has("said")) {
        for (const c of one.reads) console.log(`    ${String(c.wave).padStart(2)}  ${String(Math.round(c.at)).padStart(5)} to ${String(Math.round(c.end)).padStart(5)}  ${(c.bytes / 1024).toFixed(1).padStart(5)} KB  ${c.url.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, "<id>").replace("/api/", "").slice(0, 260)}`);
        one.seen.forEach((s, i) => {
          const was = i ? one.seen[i - 1] : {};
          for (const k of Object.keys(s)) if (k !== "at" && s[k] !== was[k]) console.log(`    ${String(s.at).padStart(5)}  ${k}: ${String(s[k]).slice(0, 260)}`);
        });
      }
      const wrong = [...new Set(got.flatMap((x) => x.errors))];
      if (wrong.length) console.log(`  ERRORS: ${wrong.join(" | ").slice(0, 600)}`);
    }
  } finally {
    cpu.close();
    await db.end();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
