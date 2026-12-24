/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: every way in, out and back of Channels, the hub (docs/PLAN-hub.md slice 1), on a phone at 390, on the world hub-i-world.js has
// up at stage A3 (alex: two moves due, one of theirs behind; casey only watches).
//   BASE=http://localhost:3035 node scripts/dev-test/check-hub-channels.js [--only=<words of a part>] [--shots=<dir>]
//
//   kept          opened again, the page is there from what the phone kept before the server has said a word, and nothing on it moves after; where the server
//                 never answers it stays, and says when it's from
//   row           a tap tunes; the lit poster's second tap goes in; back from the show lands on the channel it was left by, the row as it was
//   door          the button under every show's name, on seven phones and with the text at twice its size: its words, 38 tall and 44 or more to a thumb, 14 px under
//                 the name (10 on a short phone), clear of the words, there with the name from the first paint and never moved; it opens the show, a swipe
//                 begun on it is a swipe, once in the tab order and said with the show's name; the line that says how it stands is no link
//   thumb         a finger slid along the row (real touches, the CPU slowed 4 times): the show stays, nothing on the page is written, and how many
//                 frames came late (--where: what the page's own time went on)
//   swipe         a thumb across the page above the row (real touches): each part at its own speed, on, back, caught, one a flick, the ends, the
//                 phone's own edges, up and down, nothing under it tapped; a poster, the arrow keys, less motion, and the lean once a phone
//   in front      the person cut out of the picture stands in front of the name: whole letters in sight, never without what's behind them; a crowd,
//                 a name on two lines, the desk's switch, another picture since, and pictures that don't come: the name in front
//   twice         a double tap on the row or the bar does one thing
//   addresses     ?start=1, ?page=break, ?page=rankings, and ?page=guide, which is the week on Home now; the bell, the couch switcher, your picture
//   where         everyone on it, and someone opened from there
//   line          the fifth line: news with Ask, the last word where the bar has told the news, never a word past me; a channel with nothing
//                 to say closes its room
//   ask           a question from the line and from Who's seen what: posted once however often it's tapped, in the show's chat; the way in
//                 is the chat after
//   on the couch  the GIFs, the words, what waits, and each one's way in
//   below         the week: slid, its title is the day; a day's whole list, the day after it, and a night planned from its row; each of us, a tap
//                 opening their shelf; Who joins in, the trophy shelf and By the numbers from the couch's name, the story so far from who's on a show; and no More
//   seen          I've seen it on a show only watched: at once, once for a double tap, saved, Undo; one that doesn't save goes back; on a show
//                 played, its reveal, which asks first
//   notes         one left for me: its envelope, that it waits and where; I've seen it opens it, and it's been read; one of mine: left from Where
//                 everyone is, at the episode picked, once however often it's tapped, Undo, and taken back
//   afresh        put away for half an hour, it opens on what can't wait
//   tour          ?tour=1 plays through, each step lighting something of Channels'
//   no couch      someone on none: their shows, how to start one, and nothing of a couch's; the night their last one aired on Reddit (made up here),
//                 asked for after the page is up, there from the first paint the next time, its sheet, and nothing where nobody talked about it
//   the switch    whoever has never touched it, or has no settings at all, has the new Home from the first paint, and from what the phone kept; Settings puts
//                 the older one back and takes it off again, with Undo, and Home is the one it says from the first paint
// Needs the app at BASE on the world's clock (hub-i-world.js's header) and a local database; writes to zt_hi_ people only, and puts back what
// it changes. Exit 1 on a failure.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { finger, onScreen, open, BASE } = require("./browser");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const WORLD = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "hub-i", "world.json"), "utf8"));
const clock = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "hub-i", "clock.json"), "utf8"));
const SHOTS = arg("shots", "");
const url = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(url)) throw new Error("a local database only");
if (WORLD.stage !== "A3") throw new Error("needs hub-i-world.js up --stage=A3");
const pool = new Pool({ connectionString: url });
const q = (sql, v) => pool.query(sql, v).then((r) => r.rows);

let failed = 0;
const check = (ok, what, got) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || got === undefined ? "" : `  (${JSON.stringify(got)})`}`);
  if (!ok) failed++;
};
const shot = async (page, name) => SHOTS && (fs.mkdirSync(SHOTS, { recursive: true }), await page.screenshot({ path: path.join(SHOTS, `${name}.png`) }));

async function phone(who, o = {}) {
  const b = await open({ user: `zt_hi_${who}`, pass: "zt-pass-12345", width: 390, height: 844, motion: "on", keep: true, ...o });
  onScreen(b.page);
  if (o.clock !== false) await b.page.clock.setFixedTime(Date.parse(clock.at) + (Date.now() - clock.set));
  b.page.on("pageerror", (e) => check(false, "no page error", String(e).slice(0, 200)));
  return b;
}
const home = async (page, q = "") => {
  await page.goto(`${BASE}/home${q}`, { waitUntil: "load", timeout: 180000 });
  await page.locator("[data-channels]").waitFor({ timeout: 60000 });
};
const channel = (page) => page.locator("[data-channel]").getAttribute("data-channel");
const order = (page) => page.locator("[data-tile]").evaluateAll((es) => es.map((e) => e.dataset.tile));
const sheet = (page) => page.locator("[role=dialog][data-open]").first();
const shut = async (page) => {
  await page.keyboard.press("Escape");
  await page.locator("[role=dialog][data-open]").first().waitFor({ state: "detached", timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(300);
};
const ids = Object.fromEntries(Object.entries(WORLD.seasons).map(([k, s]) => [k, s.seasonId]));

/** A thumb on a poster, slid into sight first and the row at rest: Add stands over one that's at its edge, and a tap on a moving row only stops it. */
const tapTile = async (page, id) => {
  const tile = page.locator(`[data-tile="${id}"]`);
  await tile.evaluate((e) => ((r, w) => (r.left < w.left || r.right > w.right - 62) && e.scrollIntoView({ inline: "center", block: "nearest", behavior: "instant" }))(e.getBoundingClientRect(), e.parentElement.getBoundingClientRect()));
  await page.waitForTimeout(300);
  await tile.tap();
};
const PARTS = {
  kept: async () => {
    // (A release's service worker asks in the page's place, where a read can't be held back: browser.js.)
    const { page, close } = await phone("alex", { worker: false });
    try {
      await home(page);
      await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(1500);
      await page.route(/\/api\/(screen|couches|me|sports|seasons)/, async (r) => {
        if (r.request().method() === "GET") await new Promise((f) => setTimeout(f, 3000));
        await r.continue().catch(() => {});
      });
      const t = Date.now();
      await page.goto(`${BASE}/home`, { waitUntil: "commit" });
      await page.locator("[data-channels]").waitFor({ timeout: 2900 }).catch(() => {});
      const there = Date.now() - t;
      check(there < 2900 && (await page.locator("[data-channels]").count()) === 1, `the page from the phone, every read 3 s away (${there} ms on this server)`);
      const places = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll("[data-says],[data-where],[data-act],[data-living],[data-row]")].filter((e) => !e.closest("[data-beside]")).map((e) => [Object.keys(e.dataset)[0] + e.textContent.slice(0, 30), Math.round(e.getBoundingClientRect().top * 2) / 2])));
      const before = await places();
      await shot(page, "kept");
      await page.waitForTimeout(5500);
      const after = await places();
      check(Object.keys(before).length > 3 && JSON.stringify(before) === JSON.stringify(after), "and nothing in the first view moves, or says another thing, when the server answers", { before, after });
      await page.unrouteAll({ behavior: "ignoreErrors" });
      await page.route(/\/api\//, (r) => r.abort("failed").catch(() => {}));
      // Kept two hours ago: one kept a moment ago isn't asked for again.
      await page.addInitScript((k) => {
        const x = JSON.parse(localStorage.getItem(k) ?? "null");
        if (!x) return;
        x.at -= 7_200_000;
        for (const r of x.state.queries) r.state.dataUpdatedAt -= 7_200_000;
        localStorage.setItem(k, JSON.stringify(x));
      }, "gys.kept-reads");
      await page.goto(`${BASE}/home`, { waitUntil: "load" });
      // Said once its tries are over (one, two and four seconds apart).
      const words = await page.locator("[data-toast]", { hasText: "Try again" }).first().innerText({ timeout: 20000 }).catch(() => "nothing");
      await page.waitForTimeout(2000);
      check(/Couldn.t update\. This is from/.test(words) && (await page.locator("[data-channels]").count()) === 1 && !/Couldn.t load your couch/.test(await page.evaluate(() => document.body.innerText)), "no answer at all: the page stays, and says when it's from", words);
    } finally {
      await close();
    }
  },

  row: async () => {
    const { page, close } = await phone("alex");
    try {
      await home(page);
      await page.waitForTimeout(1200);
      const was = await order(page);
      check((await channel(page)) === ids.survivor && was[0] === ids.survivor, "it opens on the soonest move due");
      check((await page.locator("[data-act]").evaluate((e) => getComputedStyle(e.firstElementChild).backgroundColor)) !== "" && (await page.locator("[data-due]").evaluate((e) => getComputedStyle(e).backgroundColor)) === "rgb(255, 255, 255)", "the bar has the yellow, so Games' count is white");
      await tapTile(page, ids["the-traitors"]);
      await page.waitForTimeout(700);
      check((await channel(page)) === ids["the-traitors"], "a tap on another poster tunes to it");
      check((await page.locator("[data-due]").evaluate((e) => getComputedStyle(e).backgroundColor)) !== "rgb(255, 255, 255)", "nothing's due here: Games' count is the yellow");
      check(JSON.stringify(await order(page)) === JSON.stringify(was), "the row holds its order");
      await tapTile(page, ids["the-traitors"]);
      await page.waitForURL(/\/show\//, { timeout: 60000 });
      check(page.url().includes(ids["the-traitors"]), "a second tap on the lit poster goes in");
      const fold = page.locator(".nd-showbar").first();
      await fold.waitFor({ timeout: 60000 });
      await page.waitForTimeout(3500);
      await page.locator(".nd-showbar button, .nd-showbar a").first().tap();
      await page.waitForURL(/\/home/, { timeout: 30000 });
      await page.locator("[data-channels]").waitFor();
      await page.waitForTimeout(900);
      check((await channel(page)) === ids["the-traitors"], "back from the show: the channel it was left by");
      check(JSON.stringify(await order(page)) === JSON.stringify(was), "and the row as it was");
      await shot(page, "back");
      await page.locator("[data-enter]").first().click({ position: { x: 190, y: 150 } });
      await page.waitForURL(/\/show\//, { timeout: 60000 });
      check(true, "the picture goes in too");
      await page.waitForTimeout(2500);
      await page.goBack();
      await page.locator("[data-channels]").waitFor({ timeout: 30000 });
      check((await channel(page)) === ids["the-traitors"], "the phone's own back: the same channel");
    } finally {
      await close();
    }
  },

  door: async () => {
    /** Where the name ends, the button and what's first said stand, on the channel that's up: from the stage's top. */
    const stands = (page) => page.evaluate(() => {
      const s = document.querySelector("[data-stage]");
      const [top, p, d] = [s.getBoundingClientRect().top, document.querySelector("[data-channel]"), document.querySelector("[data-door] [data-go]")];
      const at = (e) => ((r) => [Math.round((r.top - top) * 10) / 10, Math.round((r.bottom - top) * 10) / 10])(e.getBoundingClientRect());
      const r = d.getBoundingClientRect();
      // The first of its words that can be seen.
      const words = [];
      for (let w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT), t; (t = w.nextNode()); ) {
        if (!t.data.trim() || t.parentElement.closest(".sr-only")) continue;
        const g = document.createRange();
        g.selectNodeContents(t);
        // (A team's number is set tighter than its letters' own box, which stands over it: its line is what's there.)
        const r = (t.parentElement.closest("[data-big] > span") ?? g).getBoundingClientRect();
        if (r.height > 2) words.push(r.top - top);
      }
      const hit = (dy) => document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2 + dy)?.closest("[data-go]") === d;
      const bar = p.querySelector("[data-act] .type-caption");
      const [name, up] = [s.querySelector(`[data-part="name"][data-of="${CSS.escape(p.dataset.channel)}"]`).firstElementChild, Array.from({ length: 41 }, (_, k) => k - 20).filter(hit).length === 41];
      const reach = [1, -1].reduce((t, way) => { let n = 0; while (n < 40 && hit(way * n)) n++; return t + n - 0.5; }, 0);
      return { says: [...d.firstElementChild.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join(""), tall: Math.round(r.height), reach: up ? Math.round(reach) : 0, left: Math.round(r.left - s.getBoundingClientRect().left), right: r.right <= s.getBoundingClientRect().right - 15, name: at(name), door: at(d), words: Math.round(Math.min(...words)), over: s.getBoundingClientRect().height, link: !!p.querySelector("[data-says]").closest("a, button") || !!p.querySelector("[data-says]").parentElement.querySelector("svg"),
        bar: bar && { says: bar.innerText, px: parseFloat(getComputedStyle(bar).fontSize), cut: bar.scrollWidth - bar.clientWidth } };
    });
    for (const [width, height, text] of [[390, 844], [412, 830], [390, 664], [360, 740], [360, 640], [375, 553], [320, 568], [390, 844, 2], [360, 640, 2]]) {
      if (text) process.env.TEXT = text;
      const { page, close } = await phone("alex", { width, height, motion: "reduce" });
      delete process.env.TEXT;
      try {
        await home(page);
        await page.waitForTimeout(1300);
        const [wrong, all] = [[], []];
        for (const id of (await order(page)).filter((x) => x !== "finished")) {
          await page.evaluate((id) => ((t) => t.hasAttribute("aria-current") || t.click())(document.querySelector(`[data-tile="${CSS.escape(id)}"]`)), id);
          await page.waitForFunction((id) => document.querySelector("[data-channel]").dataset.channel === id, id, { timeout: 8000, polling: 60 });
          // (Past the half second in which a second tap is the same one's.)
          await page.waitForTimeout(620);
          const s = await stands(page);
          all.push(s);
          const under = Math.round((s.door[0] - s.name[1]) * 10) / 10;
          if (s.left !== 16 || !s.right || Math.abs(under - (height < 740 ? 10 : 14)) > 0.6 || (text ? s.tall < 38 : s.tall !== 38) || s.reach < 44 || s.words - s.door[1] < 6 || s.link || !/^Go to \S/.test(s.says)) wrong.push({ id: id.slice(0, 30), under, ...s });
        }
        check(!wrong.length, `${width} by ${height}${text ? ", text at twice its size" : ""}: on all ${all.length}, ${[...new Set(all.map((s) => s.says))].join(", ")} under the name and clear of the words (${Math.min(...all.map((s) => Math.round(s.words - s.door[1])))} px at the least)`, wrong);
        // (At 320 a fifth line beside Ask is four lines, and the stage makes room for the one more.)
        if (!text) check(all.every((s) => Math.abs(s.over - Math.max(600, height - 46)) <= (width < 360 ? 24 : 1)), "and the stage is as tall as it was", all.map((s) => s.over));
        // (Only words too long even at the smallest they go are cut.)
        const bars = all.flatMap((s) => (s.bar ? [s.bar] : []));
        if (!text) check(bars.length > 0 && bars.every((b) => b.cut <= 0 || b.px <= 14), `and the one thing to do is said whole (${bars.map((b) => `${b.says} at ${Math.round(b.px)}`).join(", ")})`, bars.filter((b) => b.cut > 0));
      } finally {
        await close();
      }
    }
    const { page, close } = await phone("alex");
    try {
      // There with the name, and where it stays.
      await page.addInitScript(() => {
        window.__door = [];
        const look = () => {
          const [d, n] = [document.querySelector("[data-door] [data-go]"), document.querySelector('[data-picture="on"] [data-part="name"]')];
          const at = d && n && [d.getBoundingClientRect(), n.firstElementChild.getBoundingClientRect()].map((r) => Math.round(r.top * 2) / 2).join();
          if ((d || n) && window.__door.at(-1) !== at) window.__door.push(at ?? "one without the other");
          requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
      });
      await home(page);
      await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(1500);
      const places = await page.evaluate(() => window.__door);
      check(places.length === 1 && /,/.test(places[0]), "it's there with the name from the first paint, and neither moves after", places);
      // By keyboard: once, and with the show's name.
      await page.locator("[data-top-start]").focus();
      const stops = [];
      for (let k = 0; k < 9; k++) {
        await page.keyboard.press("Tab");
        stops.push(await page.evaluate(() => ((e) => (e.closest("[data-go]") ? "go" : e.closest("[data-enter]") ? "picture" : e.closest("[data-row]") ? "row" : (e.getAttribute("aria-label") ?? e.innerText).slice(0, 20)))(document.activeElement)));
      }
      check(stops.filter((x) => x === "go").length === 1 && !stops.includes("picture"), "in the tab order once, the picture not at all", stops);
      const said = await page.locator("[data-door] [data-go]").evaluate((e) => e.textContent);
      check(/^Go to show, .+ \d+$/.test(said), `a screen reader hears which show ("${said}")`);
      // Swiped from, tapped.
      const f = await finger(page);
      const row = await order(page);
      const b = await page.locator("[data-door] [data-go]").boundingBox();
      await f.drag([b.x + b.width - 12, b.y + 19], [b.x + b.width - 100, b.y + 23], { ms: 90, steps: 6 });
      await page.waitForFunction(() => !("turning" in document.querySelector("[data-stage]").dataset), null, { timeout: 8000, polling: 60 });
      await page.waitForTimeout(300);
      check(/\/home$/.test(page.url()) && (await channel(page)) === row[1], "a swipe that begins on it turns the show, and isn't a tap on it", [page.url(), await channel(page)]);
      await shot(page, "door");
      await page.waitForTimeout(500);
      await page.locator("[data-door] [data-go]").tap();
      check(await page.waitForURL(/\/show\//, { timeout: 60000 }).then(() => page.url().includes(row[1]), () => false), "a tap opens the show", page.url());
      await page.waitForTimeout(2500);
      await page.goBack();
      await page.locator("[data-channels]").waitFor({ timeout: 30000 });
      check((await channel(page)) === row[1], "and back is Home, on that show");
    } finally {
      await close();
    }
  },

  thumb: async () => {
    const { page, close } = await phone("alex");
    try {
      await home(page);
      await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(1000);
      const cdp = await page.context().newCDPSession(page);
      const box = await page.locator("[data-row]").boundingBox();
      const was = await channel(page);
      await page.evaluate(() => {
        const w = window;
        w.__frames = [];
        const tick = (t) => (w.__frames.push(t), requestAnimationFrame(tick));
        requestAnimationFrame(tick);
        w.__wrote = [];
        w.__shift = 0;
        new PerformanceObserver((l) => l.getEntries().forEach((e) => (w.__shift += e.hadRecentInput ? 0 : e.value))).observe({ type: "layout-shift" });
        new MutationObserver((l) => l.forEach((m) => w.__wrote.push(`${m.type} ${m.attributeName ?? ""} on ${m.target.nodeName}`))).observe(document.querySelector("[data-channels]"), { subtree: true, childList: true, attributes: true });
      });
      const slide = async (from, to) => {
        const y = box.y + 60;
        await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: from, y }] });
        const n = 40;
        for (let k = 1; k <= n; k++) {
          await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: from + ((to - from) * k) / n, y }] });
          await new Promise((f) => setTimeout(f, 14));
        }
        await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      };
      await slide(370, 60);
      await page.waitForTimeout(500);
      await slide(60, 370);
      await page.waitForTimeout(500);
      await page.evaluate(() => (window.__frames.length = 0));
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: Number(arg("cpu", "4")) });
      // --selectors: which of the stylesheet's rules the styling's time goes on (asking slows it: its times aren't the others').
      await cdp.send("Tracing.start", { categories: `devtools.timeline,toplevel,disabled-by-default-devtools.timeline${args.includes("--selectors") ? ",disabled-by-default-blink.debug" : ""}`, transferMode: "ReportEvents" });
      const events = [];
      cdp.on("Tracing.dataCollected", (e) => events.push(...e.value));
      for (let r = 0; r < 2; r++) {
        await slide(370, 60);
        await page.waitForTimeout(400);
        await slide(60, 370);
        await page.waitForTimeout(400);
      }
      const done = new Promise((f) => cdp.once("Tracing.tracingComplete", f));
      await cdp.send("Tracing.end");
      await done;
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
      const gaps = (await page.evaluate(() => window.__frames)).map((t, k, a) => (k ? t - a[k - 1] : 0)).slice(1).sort((a, b) => a - b);
      const busy = events.filter((e) => /RunTask/.test(e.name)).reduce((t, e) => t + (e.dur || 0), 0) / 1000;
      const seen = await page.evaluate(() => ({ wrote: window.__wrote, shift: window.__shift }));
      check((await channel(page)) === was, "a thumb along the row, three times there and back: the show it was on", await channel(page));
      // (But for Add's own mark, as it comes to be a card at the row's end, or stops being one.)
      const wrote = seen.wrote.filter((w) => w !== "attributes data-card on BUTTON");
      check(!wrote.length, "and nothing on the page was written as it went", [wrote.length, ...new Set(wrote)].slice(0, 6));
      check(seen.shift < 0.02, "nothing was laid out anew under it", seen.shift);
      if (args.includes("--selectors")) {
        const by = new Map();
        for (const e of events) for (const t of e.args?.selector_stats?.selector_timings ?? []) {
          const x = by.get(t.selector) ?? { ms: 0, tried: 0, hit: 0 };
          by.set(t.selector, { ms: x.ms + t["elapsed (us)"] / 1000, tried: x.tried + t.match_attempts, hit: x.hit + t.match_count });
        }
        const all = [...by.entries()].sort((a, b) => b[1].ms - a[1].ms);
        console.log(`      ${all.length} rules tried, ${Math.round(all.reduce((t, [, x]) => t + x.ms, 0))} ms:`);
        for (const [k, x] of all.slice(0, 14)) console.log(`      ${x.ms.toFixed(1)} ms, tried ${x.tried}, matched ${x.hit}: ${k.slice(0, 160)}`);
      }
      if (args.includes("--where")) {
        // Where the time went on the page's own thread, by kind; and the longest tasks' parts.
        const main = events.find((e) => e.name === "UpdateLayoutTree" || e.name === "Layout")?.tid;
        const by = {};
        for (const e of events) if (e.tid === main && e.dur) by[e.name] = (by[e.name] ?? 0) + e.dur / 1000;
        console.log(Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 16).map(([k, v]) => `${k} ${Math.round(v)}`).join(", "));
        for (const t of events.filter((e) => e.tid === main && /RunTask/.test(e.name) && e.dur > 60_000).sort((a, b) => b.dur - a.dur).slice(0, 4)) console.log(`  ${Math.round(t.dur / 1000)} ms:`, events.filter((e) => e.tid === main && e !== t && e.ts >= t.ts && e.ts + (e.dur || 0) <= t.ts + t.dur && e.dur > 8000).map((e) => `${e.name} ${Math.round(e.dur / 1000)}${e.args?.data?.functionName ? ` ${e.args.data.functionName}` : e.args?.elementCount ? ` (${e.args.elementCount} elements)` : ""}`).join(", "));
      }
      const long = events.filter((e) => /RunTask/.test(e.name) && e.dur > 50_000).map((e) => Math.round(e.dur / 1000)).sort((a, b) => b - a);
      const [layout, styling] = ["Layout", "UpdateLayoutTree"].map((k) => events.filter((e) => e.name === k).reduce((t, e) => t + (e.dur || 0), 0) / 1000);
      console.log(`      at a ${arg("cpu", "4")}x slower CPU: ${gaps.length} frames, half within ${Math.round(gaps[gaps.length >> 1])} ms, 19 in 20 within ${Math.round(gaps[Math.floor(gaps.length * 0.95)])} ms, the longest ${Math.round(gaps.at(-1))} ms; tasks over 50 ms: ${long.length ? long.join(", ") : "none"}; styling ${Math.round(styling)} ms and layout ${Math.round(layout)} of ${Math.round(busy)} ms of work (no graphics card in a headless browser: a phone's own draws the pictures and their blur)`);
    } finally {
      await close();
    }
  },

  swipe: async () => {
    const { page, close } = await phone("alex");
    try {
      await home(page);
      await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(1200);
      const f = await finger(page);
      const row = await order(page);
      const on = () => channel(page);
      const rested = async () => {
        await page.waitForFunction(() => !("turning" in document.querySelector("[data-stage]").dataset), null, { timeout: 8000, polling: 60 });
        await page.waitForTimeout(250);
      };
      const flick = async (from, to, ms = 90) => (await f.drag([from, 320], [to, 326], { ms, steps: 6 }), await rested());
      /** Where the parts of one stand, px off their place, and how much of them is there. */
      const stands = (id) => page.evaluate((id) => Object.fromEntries([...document.querySelectorAll(`[data-stage] [data-part][data-of="${id}"]`)].map((e) => [e.dataset.part, [Math.round(new DOMMatrix(getComputedStyle(e).transform).m41), Number(getComputedStyle(e).opacity)]])), id);
      check((await on()) === row[0], "it opens on the first");

      // Under the thumb.
      await f.drag([340, 320], [180, 326], { ms: 400, steps: 20, keep: true });
      await page.waitForTimeout(80);
      const [a, b] = [await stands(row[0]), await stands(row[1])];
      check(a.name[0] < -120 && a.name[0] > -165 && (!a.near || a.near[0] < a.name[0]) && (!a.far || Math.abs(a.far[0]) < 45), "the name goes with the thumb, the person ahead of it, what's behind them hardly at all", a);
      check(b.words[1] > 0.3 && a.words[1] > 0.3 && Math.abs(b.words[0] - a.words[0] - 390) < 3, "the next one's words come in beside this one's: something to read all the way", [a.words, b.words]);
      check((await on()) === row[0], "and nothing's the next one's until it has turned");
      await shot(page, "swipe-half");
      await f.up();
      await rested();
      check((await on()) === row[0], "let go short of half way, slowly: it goes back", await on());

      await f.drag([340, 320], [90, 326], { ms: 500, steps: 20, hold: 150 });
      await rested();
      check((await on()) === row[1], "past half way: on to the next", await on());
      const words = await page.locator("[data-stage] > [role=status]").innerText();
      check(words.length > 4, "and a screen reader's told which", words);
      const lit = await page.evaluate(() => {
        const t = document.querySelector("[data-tile][aria-current]");
        const r = t.getBoundingClientRect();
        return [t.dataset.tile, r.left >= 0 && r.right <= innerWidth, Number(getComputedStyle(t.querySelector("[data-part=edge]")).opacity)];
      });
      check(lit[0] === row[1] && lit[1] && lit[2] === 1, "the row's lit poster went with it, whole in sight", lit);

      await flick(100, 220);
      check((await on()) === row[0], "a short flick the other way: back to the one before", await on());
      await flick(360, 30, 70);
      check((await on()) === row[1], "the hardest flick crosses one show, never two", await on());

      // Caught on its way.
      await f.drag([300, 320], [150, 326], { ms: 90, steps: 6 });
      await page.waitForTimeout(70);
      await f.down(200, 320);
      const held = await stands(row[1]);
      await page.waitForTimeout(160);
      const later = await stands(row[1]);
      check(Math.abs(held.name[0] - later.name[0]) < 2, "a finger on it on the way: it stops there", [held.name, later.name]);
      await f.up();
      await rested();
      check([row[1], row[2]].includes(await on()), "and let go, it comes to rest on one of the two", await on());
      for (let k = 0; k < 4 && (await on()) !== row[1]; k++) await flick(100, 280);
      await f.drag([300, 320], [150, 326], { ms: 80, steps: 6 });
      await page.waitForTimeout(140);
      await flick(300, 150, 80);
      check((await on()) === row[3], "two quick flicks: two shows", [await on(), row]);

      // The ends, the phone's own edges, the page's own way.
      for (let k = 0; k < 6 && (await on()) !== row[0]; k++) await flick(80, 280);
      check((await on()) === row[0], "back along to the first", await on());
      await f.drag([60, 320], [330, 326], { ms: 300, steps: 14, keep: true });
      await page.waitForTimeout(60);
      const end = await stands(row[0]);
      check(end.name[0] > 8 && end.name[0] < 64, "before the first there's nothing: it gives a little", end.name);
      await f.up();
      await rested();
      check((await on()) === row[0] && (await stands(row[0])).name[0] === 0, "and comes back");
      await flick(386, 120, 150);
      check((await on()) === row[0], "from the screen's own edge it's the phone's Back, not a turn");
      await f.drag([200, 560], [204, 260], { ms: 250, steps: 14 });
      await page.waitForTimeout(900);
      const down = await page.evaluate(() => scrollY);
      check((await on()) === row[0] && down > 60, "up and down is the page", down);
      await page.evaluate(() => scrollTo(0, 0));
      await page.waitForTimeout(300);

      // What's under the thumb isn't tapped.
      const bar = await page.locator("[data-act]").first().boundingBox();
      await f.drag([bar.x + 260, bar.y + 30], [bar.x + 60, bar.y + 34], { ms: 120, steps: 8 });
      await rested();
      check(/\/home/.test(page.url()) && (await on()) === row[1], "a swipe that begins on the bar turns the show, and isn't a tap on it", page.url());

      // A poster further along, the keys, and a team's own channel.
      await tapTile(page, row[3]);
      await page.waitForTimeout(140);
      const mid = await stands(row[1]);
      check(mid.name[0] < -4 && mid.name[0] >= -390, "a tap on a poster further along makes the same journey", mid.name);
      await rested();
      check((await on()) === row[3], "and gets there");
      await page.keyboard.press("ArrowLeft");
      await rested();
      check((await on()) === row[2], "the arrow keys go one at a time");
      const sport = await page.evaluate((ids) => [...document.querySelectorAll("[data-tile]")].findIndex((t) => t.dataset.tile !== "finished" && !ids.includes(t.dataset.tile)), Object.values(ids));
      if (sport > 0) {
        await page.locator("[data-tile]").nth(sport - 1).evaluate((e) => e.click());
        await rested();
        await flick(320, 90, 150);
        check((await on()) === row[sport], "a team's channel is swiped to like any other", await on());
        await shot(page, "swipe-sport");
      }
      const wide = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
      check(wide[0] <= wide[1], "what waits beside the page makes it no wider", wide);
      check(await page.evaluate(() => [...document.querySelectorAll("[data-beside]")].every((e) => e.inert && e.getAttribute("aria-hidden") === "true" && Number(e.style.opacity) === 0)), "and is out of reach and out of sight");

      // Less motion: a short fade, nothing slid.
      await page.emulateMedia({ reducedMotion: "reduce" });
      const was = await on();
      await f.drag([80, 320], [280, 326], { ms: 150, steps: 8, keep: true });
      check((await stands(was)).name[0] === 0, "asked for less motion, nothing goes with the thumb");
      await f.up();
      await page.waitForTimeout(500);
      check((await on()) === row[row.indexOf(was) - 1], "and it still turns", await on());
      await page.emulateMedia({ reducedMotion: "no-preference" });

      // Once a phone, the next one leans in: for somebody new too, who's never had the tour.
      await page.context().clearCookies({ name: "gys_tour" });
      await q("UPDATE user_settings SET tour_seen_at = NULL WHERE user_id = $1", [WORLD.users.alex]);
      await page.evaluate(() => localStorage.removeItem("gys.hub-lean"));
      const leans = async () => {
        await home(page);
        let far = 0;
        for (let k = 0; k < 45; k++) {
          far = Math.min(
            far,
            await page.evaluate(() => {
              const c = document.querySelector("[data-channel]");
              return c ? new DOMMatrix(getComputedStyle(c).transform).m41 : 0;
            })
          );
          await page.waitForTimeout(80);
        }
        return Math.round(far);
      };
      const once = await leans();
      check(once < -30 && once > -60, "the first time, the next show leans in and goes back", once);
      const twice = await leans();
      await q("UPDATE user_settings SET tour_seen_at = now() WHERE user_id = $1", [WORLD.users.alex]);
      check(twice === 0, "once", twice);
    } finally {
      await close();
    }
  },

  "in front": async () => {
    const at = (k) => page.evaluate(() => {
      const on = document.querySelector('[data-picture="on"]');
      const near = on.querySelector("[data-near]");
      const name = on.querySelector("[data-fit]");
      const after = (a, b) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
      return { near: !!near, front: !!near && after(name, near), here: !near || [...near.querySelectorAll("img"), ...on.querySelectorAll("img")].every((i) => i.complete && i.naturalWidth > 0), name: name.textContent, top: Math.round(name.getBoundingClientRect().top) };
    }, k);
    const tune = async (k) => (await page.locator(`[data-tile="${ids[k]}"]`).evaluate((e) => !e.hasAttribute("aria-current") && e.click()), await page.waitForTimeout(1500));
    const { page, close } = await phone("alex");
    const show = `zt-hi-survivor`;
    const was = (await q("SELECT cut, backdrop_url FROM shows WHERE slug = $1", [show]))[0];
    if (!was.cut) return void (check(false, "the world has its cut-outs (hub-i-world.js up)"), await close());
    try {
      await home(page);
      await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
      await tune("survivor");
      const s = await at();
      check(s.near && s.front && s.here, "one person, a name on one line: they stand in front of it, and every picture is here", s);
      await shot(page, "in-front");
      await tune("the-traitors");
      const t = await at();
      check(!t.near && t.top - s.top < 40, "a crowd: the name in front, in the same place", t);
      if (ids["the-amazing-race"]) {
        await tune("the-amazing-race");
        const r = await at();
        check(r.near && !r.front, "a name on two lines: in front, whoever's there standing forward of the picture behind it", r);
      }
      const again = async (what, shape) => {
        // Not what the phone kept: what a phone is told now. (From a page with none of it open, or it's only put off.)
        await page.goto(`${BASE}/icon1.png`);
        await page.evaluate(() => (localStorage.clear(), new Promise((f) => Object.assign(indexedDB.deleteDatabase("gys-kept"), { onsuccess: f, onerror: f, onblocked: f }))));
        await home(page);
        await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
        await tune("survivor");
        const x = await at();
        check(shape(x), what, x);
      };
      await q(`UPDATE shows SET cut = cut || '{"off": true}' WHERE slug = $1`, [show]);
      await again("switched off on the desk: the name in front, whole", (x) => !x.near && x.here && x.top === s.top);
      await q("UPDATE shows SET cut = $2::jsonb WHERE slug = $1", [show, JSON.stringify({ ...was.cut, of: `${was.backdrop_url}?another` })]);
      await again("another picture since: nobody of the old one's on it", (x) => !x.near);
      await q("UPDATE shows SET cut = $2::jsonb WHERE slug = $1", [show, JSON.stringify(was.cut)]);
      await page.route(/\/cut\?side=far/, (r) => r.abort());
      await again("half of it doesn't come: no second person, the picture whole", (x) => !x.near && x.here);
    } finally {
      await q("UPDATE shows SET cut = $2::jsonb WHERE slug = $1", [show, JSON.stringify(was.cut)]);
      await close();
    }
    const got = await fetch(`${BASE}/api/shows/${(await q("SELECT id FROM shows WHERE slug = $1", [show]))[0].id}/cut?side=near&v=${was.cut.v}`);
    const old = await fetch(got.url.replace(/v=.*/, "v=another"));
    check(got.status === 200 && /immutable/.test(got.headers.get("cache-control")) && old.status === 404, "its picture is kept for good by its version; another version's is none", [got.status, old.status]);
  },
  twice: async () => {
    const { page, close } = await phone("alex");
    try {
      await home(page);
      await page.waitForTimeout(1200);
      const far = page.locator(`[data-tile="${ids["below-deck"]}"]`);
      const b = await far.boundingBox();
      await page.touchscreen.tap(b.x + 30, b.y + 40);
      await page.touchscreen.tap(b.x + 30, b.y + 40);
      await page.waitForTimeout(900);
      check(/\/home/.test(page.url()) && (await channel(page)) === ids["below-deck"], "a double tap on a poster tunes to it, and doesn't go in", page.url());
    } finally {
      await close();
    }
  },

  addresses: async () => {
    const { page, close } = await phone("alex");
    try {
      for (const [ask, says] of [["?start=1", /games/i], ["?page=break", /games/i]]) {
        await home(page, ask);
        await sheet(page).waitFor({ timeout: 20000 });
        await page.waitForURL(/\/home$/, { timeout: 8000 }).catch(() => {});
        check(says.test(await sheet(page).innerText()) && !/start=1|page=break/.test(page.url()), `${ask} opens Games, and the address is Home's again`, page.url());
      }
      await home(page, "?page=rankings");
      check(await page.locator('[data-couch-page="rankings"]').first().waitFor({ timeout: 15000 }).then(() => true, () => false), "?page=rankings opens its page");
      await home(page, "?page=guide&day=1");
      await page.waitForURL(/\/home$/, { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(500);
      const week = page.locator('[data-below="week"]');
      check(/\/home$/.test(page.url()) && Math.abs((await week.boundingBox())?.y ?? 999) < 60 && /^Tomorrow/i.test(await week.locator("h2").innerText()), "the TV guide's old address is the week on Home, at the day it asked for", [page.url(), (await week.boundingBox())?.y, await week.locator("h2").innerText()]);
      await page.evaluate(() => scrollTo(0, 0));
      for (const [what, sel] of [["the couch switcher", "[data-hub-couch]"], ["the bell", 'header button[aria-label*="otif"], header button[aria-label*="new"], [data-bell]']]) {
        await page.locator(sel).first().tap();
        check(await sheet(page).waitFor({ timeout: 10000 }).then(() => true, () => false), `${what} opens`);
        await shut(page);
      }
      // Games is a page of its own (release 5), and so is yours.
      await page.locator("[data-top-start]").first().tap();
      check(await page.waitForURL(/\/games$/, { timeout: 20000 }).then(() => true, () => false), "Games opens its page");
      await page.goBack();
      await page.locator("[data-channels]").waitFor({ timeout: 20000 });
      // Your picture is a door, not a sheet: your page, and back to the channel it was left on.
      await page.locator("[data-you-door]").tap();
      check(await page.locator("[data-me-card]").waitFor({ timeout: 30000 }).then(() => true, () => false), "your picture opens your page");
      check((await page.locator("[data-gear]").count()) === 0, "and there's no gear");
      await page.goBack();
      check(await page.locator("[data-channels]").waitFor({ timeout: 20000 }).then(() => true, () => false), "and Back is Home");
    } finally {
      await close();
    }
  },

  where: async () => {
    const { page, close } = await phone("alex");
    try {
      await home(page);
      await page.waitForTimeout(1000);
      await page.locator("[data-where]").tap();
      await sheet(page).waitFor();
      await page.waitForTimeout(500);
      await shot(page, "where");
      check((await page.locator("[data-who-row]").count()) === 3, "a tap on who's seen what: all of them");
      await page.locator("[data-who-row]").last().tap();
      await page.waitForTimeout(900);
      check((await page.locator("[role=dialog][data-open]").count()) === 1 && (await page.locator("[data-who-row]").count()) === 0, "someone opened from there, in its place");
      await shot(page, "person");
      await shut(page);
      await page.locator("[data-where]").tap();
      await page.locator("[data-who-story]").tap();
      check(await page.locator('[data-couch-page="previously"]').waitFor({ timeout: 15000 }).then(() => true, () => false) && /page=previously&show=/.test(page.url()), "the story so far, of the show it was asked on", page.url());
      await page.goBack();
      await page.waitForTimeout(500);
      check(/\/home$/.test(page.url()), "and back is Home", page.url());
    } finally {
      await close();
    }
  },

  line: async () => {
    const { page, close } = await phone("alex");
    try {
      await home(page);
      await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(900);
      const line = page.locator("[data-living]");
      const tune = async (k) => (await page.locator(`[data-tile="${ids[k]}"]`).evaluate((e) => !e.hasAttribute("aria-current") && e.click()), await page.waitForTimeout(700));
      check((await line.getAttribute("data-living")) === "news" && /Casey (just )?watched/.test(await line.innerText()) && (await line.locator("[data-ask]").count()) === 1, "it opens on what a friend just did, with Ask", await line.innerText());
      const top = await page.locator("[data-says]").evaluate((e) => e.getBoundingClientRect().top);
      await tune("the-traitors");
      check((await line.getAttribute("data-living")) === "said" && /Casey: Victor and his Fruitgate[^\n]*… Episode 8$/.test((await line.innerText()).trim()), "the bar has said riley's seen it: the line is the last word, with its episode");
      check(!/feast|said something/i.test(await page.locator("[data-stage]").innerText()), "and nothing of what riley said past me");
      const said = await line.boundingBox();
      const lines = await line.locator("[data-word]").evaluate((e) => Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)));
      check(said.height <= 61 && lines === 2 && (await line.locator("[data-word] ~ *").count()) === 0, "two lines in all, cut at a word", [said.height, lines]);
      await shot(page, "line-said");
      await line.tap();
      await page.waitForURL(/tab=chat|\/chat/, { timeout: 60000 });
      check(page.url().includes(ids["the-traitors"]), "a tap reads it in the show's chat");
      check(top > 0, "(the first view drawn throughout)");
    } finally {
      await close();
    }
    // Hidden, on a phone that hasn't been here: one that has shows what it kept for the first minute, as it does everything.
    await q("UPDATE user_settings SET share_where = false WHERE user_id = ANY($1::text[])", [[WORLD.users.riley, WORLD.users.casey]]);
    let b = await phone("alex");
    try {
      let page = b.page;
      let line = page.locator("[data-living]");
      const tune = async (k) => (await page.locator(`[data-tile="${ids[k]}"]`).evaluate((e) => !e.hasAttribute("aria-current") && e.click()), await page.waitForTimeout(700));
      await home(page);
      await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(900);
      const words = await page.locator("[data-channels]").innerText();
      check(!/just watched|watched [A-Z]| to see (it|them)|said something|sent \d/.test(words), "both hide where they are: no news of them, and nothing of theirs waits");
      await tune("the-traitors");
      check(/^Casey: /m.test(await line.innerText()) && !/Episode/.test(await line.innerText()), "casey's words, with when and no episode", await line.innerText());
      await b.close();
      b = await phone("alex");
      page = b.page;
      line = page.locator("[data-living]");
      // The couch's read with none of its talk, on its own or with the screen's others (/api/screen).
      const bare = (x) => (x && typeof x === "object" ? (x.talk ? { ...x, talk: { bits: [], waiting: [] } } : Array.isArray(x) ? x.map(bare) : x.parts ? { ...x, parts: bare(x.parts) } : x) : x);
      await page.route(/\/api\/(screen|couches)/, async (r) => {
        const res = await r.fetch();
        // (A couch's team pictures are under its address too.)
        await (/json/.test(res.headers()["content-type"] ?? "") ? r.fulfill({ response: res, json: bare(await res.json()) }) : r.fulfill({ response: res }));
      });
      await home(page);
      await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(900);
      check((await page.locator('[data-quiet="held"]').count()) === 1, "nothing to say on the channel it opens on: its room is held, for what may still come", await page.locator("[data-living]").innerText({ timeout: 500 }).catch(() => null));
      await tune("the-traitors");
      const quiet = page.locator('[data-quiet="closed"]');
      check((await quiet.count()) === 1 && (await quiet.boundingBox()).height < 10, "a channel with nothing to say closes the line's room");
    } finally {
      await q("UPDATE user_settings SET share_where = true WHERE user_id = ANY($1::text[])", [[WORLD.users.riley, WORLD.users.casey]]);
      await b.close();
    }
  },

  ask: async () => {
    const { page, close } = await phone("alex");
    const posted = () => q("SELECT id, text, season_id, author_seen FROM chat_messages WHERE couch_id = $1 AND user_id = $2 AND created_at > $3", [WORLD.couchId, WORLD.users.alex, new Date(Date.parse(clock.at) - 60_000)]);
    const had = new Set((await posted()).map((r) => r.id));
    const fresh = async () => (await posted()).filter((r) => !had.has(r.id));
    try {
      await home(page);
      await page.waitForTimeout(1500);
      await page.locator("[data-living] [data-ask]").tap();
      await sheet(page).waitFor();
      await page.waitForTimeout(500);
      check(/ask casey/i.test(await sheet(page).innerText()) && (await page.locator("[data-ask-text]").inputValue()) === "Casey, what did you think of Episode 14?", "Ask opens with the question written, saying who and which episode", await page.locator("[data-ask-text]").inputValue());
      await page.locator("[data-ask-ready]").nth(2).tap();
      check(/tell me everything about Episode 14/.test(await page.locator("[data-ask-text]").inputValue()) && (await page.locator('[data-ask-ready][aria-pressed="true"]').count()) === 1, "another one in its place");
      await shot(page, "ask");
      await page.route(/\/chat\?/, async (r) => (r.request().method() === "POST" && (await new Promise((f) => setTimeout(f, 900))), r.continue().catch(() => {})));
      const send = page.locator("[data-ask-send]");
      await send.evaluate((e) => (e.click(), e.click(), e.click()));
      await page.waitForTimeout(400);
      check((await send.getAttribute("aria-busy")) === "true", "Send says it's on its way");
      await page.locator("[data-ask-send]").waitFor({ state: "detached", timeout: 20000 });
      const rows = await fresh();
      check(rows.length === 1 && rows[0].season_id === ids["the-challenge"] && rows[0].author_seen === 14, "tapped three times, it's in The Challenge's chat once, kept from whoever's behind Episode 14", rows);
      check((await page.locator("[data-living] [data-asked]").count()) === 1, "and the way in is the chat now");
      await page.waitForTimeout(3200);
      await page.locator("[data-where]").tap();
      await sheet(page).waitFor();
      check((await page.locator("[data-who-row] [data-ask]").count()) === 2, "Who's seen what: the two who are where I am can be asked");
      await page.locator("[data-who-row] [data-ask]").first().tap();
      await page.locator("[data-ask-text]").waitFor({ timeout: 5000 });
      check(/what did you think of Episode 7\?$/.test(await page.locator("[data-ask-text]").inputValue()), "from there too, about that show");
      await page.locator("[data-ask-text]").fill("   ");
      check(await page.locator("[data-ask-send]").isDisabled(), "nothing to send, nothing sent");
      await page.locator("[data-ask-text]").fill("zqx not this one");
      await page.route(/\/chat\?/, (r) => (r.request().method() === "POST" ? r.fulfill({ status: 500, body: "{}" }) : r.continue()));
      await page.locator("[data-ask-send]").tap();
      await page.waitForTimeout(1500);
      check((await page.locator("[data-ask-text]").inputValue()) === "zqx not this one" && (await fresh()).length === 1, "one that doesn't send stays written, to try again");
      await shot(page, "ask-failed");
    } finally {
      await close();
      await q("DELETE FROM chat_messages WHERE id = ANY($1::uuid[])", [(await fresh()).map((r) => r.id)]);
    }
  },

  "on the couch": async () => {
    const { page, close } = await phone("alex");
    try {
      await home(page);
      await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
      const life = page.locator("[data-life]");
      await life.waitFor({ timeout: 15000 });
      const words = await life.innerText();
      check((await life.locator("[data-gifs] img[alt]").count()) >= 2, "two people's GIFs for one episode");
      check((await life.locator("[data-said]").count()) === 2 && (await life.locator("[data-below-person]").count()) === 2 && (await life.locator("[data-ahead]").count()) === 2, "each of us, two said something, two with something waiting", words);
      check(!/feast|Chef Moe/i.test(await page.locator("[data-channels]").innerText()), "none of it a word past me");
      check(/Watch The Traitors, Episode 9 to see it/.test(words) && /said something/.test(words) && !/sent \d+ things/.test(words), "what waits: whose and where, never how much");
      await life.scrollIntoViewIfNeeded();
      await shot(page, "couch");
      await life.locator("[data-ahead]").first().tap();
      await page.waitForURL(/\/show\//, { timeout: 60000 });
      check(page.url().includes(ids["the-traitors"]), "it opens on the way there: the next one of mine", page.url());
    } finally {
      await close();
    }
  },

  below: async () => {
    const { page, close } = await phone("alex");
    try {
      await home(page);
      await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
      const week = page.locator('[data-below="week"]');
      await week.scrollIntoViewIfNeeded();
      const title = () => week.locator("h2").innerText();
      const first = await title();
      const days = week.locator("[data-below-day]");
      await days.nth(1).tap();
      await page.waitForTimeout(900);
      check((await title()) !== first && (await days.nth(1).getAttribute("aria-pressed")) === "true", "a day tapped: its title, and its place lit", [first, await title()]);
      await shot(page, "week");
      await week.locator("[data-week-rest]").nth(1).tap();
      const list = page.locator("[data-day-list]");
      await list.waitFor({ timeout: 8000 });
      const was = await list.getAttribute("data-day-list");
      await shot(page, "day");
      check((await list.locator("[data-yours] [data-day-plan]").count()) > 0 && (await list.locator("[data-yours] [data-day-add]").count()) === 0, "the whole day: a show of mine can be planned, never added");
      await list.locator("[data-yours] [data-day-plan]").first().tap();
      await page.waitForTimeout(900);
      check((await page.locator("[role=dialog][data-open]").count()) >= 1 && /watch along|together/i.test(await page.locator("[role=dialog][data-open]").last().innerText()), "Watch together opens planning that one");
      await shot(page, "plan");
      await page.keyboard.press("Escape");
      await page.waitForTimeout(500);
      if (!(await list.count())) await week.locator("[data-week-all]").tap();
      await sheet(page).locator("[data-sheet-next]").tap();
      await page.waitForTimeout(700);
      check((await list.getAttribute("data-day-list")) !== was, "› is the next day");
      await shut(page);
      const riley = page.locator("[data-below-person]").first();
      await riley.scrollIntoViewIfNeeded();
      await riley.locator("[aria-expanded]").tap();
      check(await riley.locator("[data-below-shelf]").waitFor({ timeout: 5000 }).then(() => true, () => false), "a tap on one of us opens everything they're on, there");
      await page.waitForTimeout(400);
      await shot(page, "shelf");
      const add = riley.locator("[data-below-add]");
      if (await add.count()) {
        await add.first().tap();
        check(await page.locator("[data-where-ask]").waitFor({ timeout: 10000 }).then(() => true, () => false), "Add asks where I am in it");
        await shut(page);
      }
      check((await page.locator("[data-more-couch]").count()) === 0, "there's no More");
      await page.evaluate(() => scrollTo(0, 0));
      await page.locator("[data-hub-couch]").tap();
      const points = page.locator('[data-row="points"], [data-points]').or(sheet(page).getByText("Who joins in")).first();
      await points.waitFor({ timeout: 10000 });
      await points.tap();
      check(await page.locator('[data-couch-page="rankings"]').waitFor({ timeout: 15000 }).then(() => true, () => false), "Who joins in, from the couch's name");
    } finally {
      await close();
    }
  },

  seen: async () => {
    // On its own clock: Undo lets a tap go in its first moment (ui/toast.tsx), which on a stopped one never passes.
    const { page, close } = await phone("alex", { clock: false });
    const at = async () => (await q("SELECT seen_through FROM show_follows WHERE user_id = $1 AND season_id = $2", [WORLD.users.alex, ids["the-traitors"]]))[0].seen_through;
    const was = (await q("SELECT * FROM show_follows WHERE user_id = $1 AND season_id = $2", [WORLD.users.alex, ids["the-traitors"]]))[0];
    const saved = async (n) => {
      for (let k = 0; k < 40 && (await at()) !== n; k++) await page.waitForTimeout(250);
      return at();
    };
    try {
      await home(page);
      await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(900);
      const tune = async () => (await page.locator(`[data-tile="${ids["the-traitors"]}"]`).evaluate((e) => !e.hasAttribute("aria-current") && e.click()), await page.waitForTimeout(700));
      await tune();
      const where = () => page.locator("[data-where]").getAttribute("aria-label");
      const b = await page.locator('[data-seen="here"]').boundingBox();
      await page.touchscreen.tap(b.x + 60, b.y + 30);
      await page.touchscreen.tap(b.x + 60, b.y + 30);
      await page.waitForTimeout(250);
      check(/you on Episode 9/.test(await where()) && (await page.locator("[data-seen]").count()) === 0, "I've seen it: my face is on Episode 9 before the server has said a word", await where());
      await shot(page, "seen");
      check((await saved(9)) === 9 && /\/home/.test(page.url()), "saved, and the second tap of a double one did nothing");

      await page.waitForTimeout(700); // (Undo takes no tap in its first half second.)
      await page.getByRole("button", { name: "Undo" }).tap();
      await page.waitForTimeout(400);
      check(/you on Episode 8/.test(await where()) && (await saved(8)) === 8 && (await page.locator('[data-seen="here"]').count()) === 1, "Undo puts it back, here and there");
      await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(700);
      await page.route(/\/api\/me\/follows\//, (r) => r.fulfill({ status: 500, body: "{}" }));
      await page.locator('[data-seen="here"]').tap();
      await page.waitForTimeout(1600);
      check(/you on Episode 8/.test(await where()) && (await at()) === 8, "one that doesn't save goes back, and says so");
      await page.unroute(/\/api\/me\/follows\//);
      await page.locator("[data-where]").tap();
      await sheet(page).waitFor();
      await page.waitForTimeout(400);
      check((await page.locator("[data-who-seen]").count()) === 1 && (await page.locator("[data-who-row] [data-ask]").count()) === 0, "Who's seen what has it on my own row, and nobody to ask while the newest one out is still to see: the chat would keep their answer from me");
      await shot(page, "who-seen");
      await shut(page);
      // A show I play: one behind, it's the reveal's to move me, and it asks first.
      const s = ids.survivor;
      const [f] = await q("SELECT seen_through FROM show_follows WHERE user_id = $1 AND season_id = $2", [WORLD.users.alex, s]);
      const seats = await q("SELECT league_id, results_seen_through FROM league_memberships WHERE user_id = $1", [WORLD.users.alex]);
      await q("UPDATE show_follows SET seen_through = 6 WHERE user_id = $1 AND season_id = $2", [WORLD.users.alex, s]);
      await q("UPDATE league_memberships SET results_seen_through = 6 WHERE user_id = $1", [WORLD.users.alex]);
      try {
        await home(page);
        await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
        await page.locator(`[data-tile="${s}"]`).evaluate((e) => !e.hasAttribute("aria-current") && e.click());
        await page.waitForTimeout(700);
        await page.locator('[data-seen="reveal"]').tap({ timeout: 8000 });
        await page.waitForURL(/page=reveal&ep=7/, { timeout: 60000 });
        await page.locator('[data-watched-sheet="7"]').waitFor({ timeout: 60000 });
        await page.waitForTimeout(500);
        await shot(page, "seen-played");
        check((await q("SELECT seen_through FROM show_follows WHERE user_id = $1 AND season_id = $2", [WORLD.users.alex, s]))[0].seen_through === 6, "on a show I play it's the reveal, which asks before it moves anything");
      } finally {
        await q("UPDATE show_follows SET seen_through = $3 WHERE user_id = $1 AND season_id = $2", [WORLD.users.alex, s, f.seen_through]);
        for (const x of seats) await q("UPDATE league_memberships SET results_seen_through = $3 WHERE user_id = $1 AND league_id = $2", [WORLD.users.alex, x.league_id, x.results_seen_through]);
      }
    } finally {
      await close();
      // (Twice: a mark that moves on is timed by the database.)
      for (let k = 0; k < 2; k++) await q("UPDATE show_follows SET seen_through = $3, seen_at = $4, updated_at = $5 WHERE user_id = $1 AND season_id = $2", [WORLD.users.alex, ids["the-traitors"], was.seen_through, was.seen_at, was.updated_at]);
    }
  },

  notes: async () => {
    const t = ids["the-traitors"];
    const marks = await q("SELECT * FROM show_follows WHERE season_id = ANY($1::uuid[])", [[t, ids["below-deck"]]]);
    const all = () => q("SELECT * FROM episode_notes WHERE couch_id = $1 ORDER BY created_at", [WORLD.couchId]);
    await q("DELETE FROM episode_notes WHERE couch_id = $1", [WORLD.couchId]);
    await q("INSERT INTO episode_notes (couch_id, season_id, from_user, to_user, episode, text) VALUES ($1, $2, $3, $4, 9, 'Tell me when you get to the feast. I have thoughts.')", [WORLD.couchId, t, WORLD.users.riley, WORLD.users.alex]);
    // On its own clock: a note opens, and Undo takes a tap, by the clock.
    const { page, close } = await phone("alex", { clock: false });
    try {
      await home(page);
      await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(900);
      const tune = async (id) => (await page.locator(`[data-tile="${id}"]`).evaluate((e) => !e.hasAttribute("aria-current") && e.click()), await page.waitForTimeout(900));
      await tune(t);
      const line = () => page.locator("[data-living]").innerText();
      const until = async (f) => {
        for (let k = 0; k < 60 && !(await f()); k++) await page.waitForTimeout(200);
      };
      const mine = async () => (await all()).filter((x) => x.from_user === WORLD.users.alex);
      await page.locator("[data-where] [data-envelope]").waitFor({ timeout: 15000 }).catch(() => {});
      check((await page.locator("[data-where] [data-envelope]").count()) === 1 && /Riley left you a note\s+It opens at Episode 9/.test(await line()), "one waits: its envelope on riley's face, and where it opens", await line());
      check(!/feast/.test(await page.content()), "  and not a word of it on the page");
      await shot(page, "note-waits");
      await page.locator('[data-seen="here"]').tap();
      await page.locator('[data-living="note"]').waitFor({ timeout: 15000 });
      await page.waitForTimeout(1500);
      check(/Riley: Tell me when you get to the feast/.test(await line()) && (await page.locator("[data-where] [data-envelope]").count()) === 0, "I've seen it: it opens", await line());
      await shot(page, "note-found");
      await page.waitForTimeout(1800);
      check(!!(await all())[0].opened_at, "and it's been read");
      await page.locator('[data-living="note"]').tap();
      await sheet(page).locator("[data-note-read]").waitFor();
      await page.waitForTimeout(500);
      await shot(page, "note-read");
      await shut(page);

      // Mine, for riley, who's behind me on Below Deck.
      await tune(ids["below-deck"]);
      await page.locator("[data-where]").tap();
      await sheet(page).locator(`[data-leave="${WORLD.users.riley}"]`).tap();
      await page.locator("[data-leave-note]").waitFor();
      await page.waitForTimeout(600);
      check(JSON.stringify(await page.locator("[data-note-at]").evaluateAll((es) => es.map((e) => Number(e.dataset.noteAt)))) === "[4]", "for riley at 3, me at 4: only Episode 4 to pick");
      await page.locator("[data-note-text]").fill("The dinner. Sit down for it.");
      await shot(page, "note-leave");
      const b = await page.locator("[data-note-leave]").boundingBox();
      await page.touchscreen.tap(b.x + 60, b.y + 20);
      await page.touchscreen.tap(b.x + 60, b.y + 20);
      await until(async () => (await mine()).length);
      await page.waitForTimeout(800);
      const left = await mine();
      check(left.length === 1 && left[0].episode === 4 && left[0].text === "The dinner. Sit down for it.", "left, once for a double tap", left);
      await page.getByRole("button", { name: "Undo" }).tap();
      await until(async () => !(await mine()).length);
      check(!(await mine()).length, "Undo: it was never there");
      await page.locator("[data-where]").tap();
      await sheet(page).locator(`[data-leave="${WORLD.users.riley}"]`).tap();
      await page.locator("[data-note-text]").fill("Sit down for it.");
      await page.locator("[data-note-leave]").tap();
      await until(async () => (await mine()).length);
      await page.waitForTimeout(1500);
      await page.locator("[data-where]").tap();
      await sheet(page).locator("[data-between]").waitFor({ timeout: 15000 }).catch(() => {});
      check(/Sit down for it\.\s+For Riley, waits at Episode 4/.test(await sheet(page).innerText()), "mine's in Who's seen what, waiting");
      await page.waitForTimeout(400);
      await shot(page, "note-between");
      await sheet(page).locator("[data-note-back]").tap();
      await sheet(page).locator("[data-note-back]").waitFor({ state: "detached", timeout: 15000 }).catch(() => {});
      check((await all()).every((x) => x.from_user !== WORLD.users.alex) && (await sheet(page).locator("[data-note-back]").count()) === 0, "and taken back from there");
    } finally {
      await close();
      await q("DELETE FROM episode_notes WHERE couch_id = $1", [WORLD.couchId]);
      for (const f of [...marks, ...marks]) await q("UPDATE show_follows SET seen_through = $3, seen_at = $4, updated_at = $5, finished_at = $6 WHERE user_id = $1 AND season_id = $2", [f.user_id, f.season_id, f.seen_through, f.seen_at, f.updated_at, f.finished_at]);
    }
  },
  afresh: async () => {
    const { page, close } = await phone("alex");
    try {
      await home(page);
      await page.waitForTimeout(900);
      await tapTile(page, ids["the-traitors"]);
      await page.waitForTimeout(600);
      const put = (state, min) => page.evaluate(([s, m]) => {
        const at = Date.now() + m * 60_000;
        Date.now = () => at;
        Object.defineProperty(document, "visibilityState", { value: s, configurable: true });
        document.dispatchEvent(new Event("visibilitychange"));
      }, [state, min]);
      await put("hidden", 0);
      await put("visible", 5);
      await page.waitForTimeout(400);
      check((await channel(page)) === ids["the-traitors"], "five minutes away: the channel it was on");
      await put("hidden", 0);
      await put("visible", 30);
      await page.waitForTimeout(700);
      check((await channel(page)) === ids.survivor, "half an hour away: what can't wait");
    } finally {
      await close();
    }
  },

  tour: async () => {
    const { page, close } = await phone("alex", { tour: true });
    try {
      await home(page, "?tour=1");
      await page.locator("[data-tour-go]").waitFor({ timeout: 30000 });
      await page.locator("[data-tour-go]").click();
      const said = [];
      for (let k = 0; k < 16; k++) {
        await page.waitForTimeout(1500);
        const at = await page.locator("[role=dialog][data-tour]").first().getAttribute("data-tour").catch(() => null);
        if (!at || said.some((x) => x[0] === at)) break;
        // (The page rides to it first.)
        await page.locator('[role=dialog][data-tour-lit="on"]').waitFor({ timeout: at === "done" ? 100 : 5000 }).catch(() => {});
        const lit = await page.locator("[role=dialog][data-tour]").first().getAttribute("data-tour-lit");
        said.push([at, lit]);
        await shot(page, `tour-${k}-${at}`);
        if (at === "done") break;
        // (A step with something to tap is passed by, the practices being check-new-tour.js's.)
        await page.locator("[data-tour-skip-step], [data-tour-next]").first().click();
      }
      const steps = said.map((x) => x[0]);
      check(["home", "shows", "moves", "add", "guide", "reveal", "start", "done"].every((s) => steps.includes(s)), "the tour plays to its end", said);
      check(said.filter(([s]) => s !== "done").every(([, lit]) => lit === "on"), "each step lighting something of Channels'", said);
    } finally {
      await close();
      await q("UPDATE user_settings SET tour_seen_at = now() WHERE user_id = $1", [WORLD.users.alex]);
    }
  },

  "no couch": async () => {
    const casey = WORLD.users.casey;
    const rows = await q("DELETE FROM couch_members WHERE user_id = $1 RETURNING *", [casey]);
    try {
      const { page, close } = await phone("casey");
      // What Reddit said, as the page is told it: of the show it opens on, and of no other.
      const asks = [];
      let talked = null;
      const said = [["Everyone at that table is lying", 0], ["He folded his napkin like it owed him money", 2]].map(([body, k]) => ({ id: `zt${k}`, sub: "zt", at: Date.parse(clock.at) - 864e5 * 6 + k * 6e4, score: 40 + k, body, url: "https://www.reddit.com/r/zt" }));
      await page.route(/\/api\/reddit\/night/, (r) => {
        const u = new URL(r.request().url());
        asks.push([u.searchParams.get("season"), Number(u.searchParams.get("n")), u.searchParams.get("said")]);
        const there = (talked ??= u.searchParams.get("season")) === u.searchParams.get("season");
        return r.fulfill({ json: u.searchParams.get("said") ? { there, said, names: [] } : { there } });
      });
      try {
        await home(page);
        await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
        await page.waitForTimeout(1800);
        await shot(page, "no-couch");
        const mark = async (id) => (await q("SELECT seen_through AS n FROM show_follows WHERE user_id = $1 AND season_id = $2", [casey, id]))[0].n;
        const on = await channel(page);
        check(asks.length === 1 && asks[0][0] === on && asks[0][1] === (await mark(on)) && (await page.locator('[data-living="night"]').count()) === 1, "the night their last one aired: asked of the episode they're on, and said", asks);
        await page.locator('[data-living="night"]').tap();
        await sheet(page).locator("[data-night-said]").waitFor({ timeout: 10000 });
        check((await sheet(page).locator("[data-chat-reddit]").count()) === 2, "its sheet has what was said");
        await page.waitForTimeout(500);
        await shot(page, "night");
        await shut(page);
        const other = page.locator("[data-tile]:not([aria-current]):not([data-tile=finished])").first();
        await other.evaluate((e) => e.click());
        await page.waitForTimeout(2200);
        check((await page.locator('[data-living="night"]').count()) === 0, "another nobody talked about says nothing of it");
        const before = asks.length;
        await home(page);
        await page.waitForTimeout(600);
        check((await channel(page)) === on && (await page.locator('[data-living="night"]').count()) === 1 && asks.length === before, "opened again, it's there at once, and nothing's asked", asks);
        await page.waitForTimeout(900);
        check((await page.locator('[data-where="solo"]').count()) === 1, "on their own: the season itself, no faces");
        check((await page.locator("[data-hub-couch]").count()) === 0 && (await page.locator("[data-feed-list]").count()) === 0, "nothing of a couch's");
        check((await page.locator('[data-next-thing="people"] [data-next-go]').count()) === 1, "the one next thing, under it: who they watch with");
        if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "no-couch-whole.png"), fullPage: true });
      } finally {
        await close();
      }
    } finally {
      for (const r of rows) await q("INSERT INTO couch_members (couch_id, user_id, role, joined_at, via) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING", [r.couch_id, r.user_id, r.role, r.joined_at, r.via]);
    }
  },

  "the switch": async () => {
    const me = WORLD.users.alex;
    const kept = async () => (await q("SELECT hub FROM user_settings WHERE user_id = $1", [me]))[0]?.hub;
    const [{ was }] = await q("SELECT to_jsonb(s) AS was FROM user_settings s WHERE user_id = $1", [me]);
    /** Their settings as they were, but for this. */
    const back = async (hub) => (await q("DELETE FROM user_settings WHERE user_id = $1", [me]), await q("INSERT INTO user_settings SELECT * FROM jsonb_populate_record(NULL::user_settings, $1::jsonb)", [JSON.stringify({ ...was, hub })]));
    // On its own clock: Undo lets a tap go in its first moment (ui/toast.tsx), which on a stopped one never passes.
    const { page, close } = await phone("alex", { clock: false });
    try {
      // Which of the two was ever on the page, from its first paint.
      const seen = new Set();
      await page.exposeFunction("__saw", (x) => seen.add(x));
      // (Each has its loading look, the older one's with the next thing already under it, out of sight: the bar over it says whose it is.)
      await page.addInitScript(() => {
        const is = (s) => !!document.querySelector(s);
        const which = () => (is("[data-channels]") ? (is("[data-upnext]") ? "both" : "new") : is("[data-upnext]") ? "older" : !is("[data-home-loading]") ? "-" : is("[data-top-start]:not([data-foot-start])") ? "older" : "new");
        new MutationObserver(() => window.__saw(which())).observe(document, { childList: true, subtree: true });
      });
      // The next page opens with nothing of Home kept on the phone. (The app keeps it once more as a page goes.)
      await page.addInitScript(() => sessionStorage.getItem("zt-fresh") && (sessionStorage.removeItem("zt-fresh"), localStorage.removeItem("gys.kept-reads")));
      const forget = () => page.evaluate(() => sessionStorage.setItem("zt-fresh", "1")).catch(() => {});
      const first = async (which) => {
        seen.clear();
        await page.goto(`${BASE}/home`, { waitUntil: "load", timeout: 180000 });
        await page.locator(which === "new" ? "[data-channels]" : "[data-upnext]").waitFor({ timeout: 60000 });
        await page.waitForTimeout(1500);
        return [...seen].filter((x) => x !== "-").join() === which;
      };
      for (const [who, sql] of [["somebody who has never touched the switch", "UPDATE user_settings SET hub = NULL WHERE user_id = $1"], ["somebody with no settings at all", "DELETE FROM user_settings WHERE user_id = $1"]]) {
        await q(sql, [me]);
        await forget();
        check(await first("new"), `${who}: the new Home from the first paint, and never the older one`, [...seen]);
        check(await first("new"), "and again, from what the phone kept", [...seen]);
      }
      await back(null);

      await page.goto(`${BASE}/settings`, { waitUntil: "load", timeout: 180000 });
      const row = page.locator('[data-setting="hub"]');
      const ready = async () => (await row.waitFor({ timeout: 60000 }), await row.scrollIntoViewIfNeeded(), await page.waitForTimeout(500));
      const on = () => row.getAttribute("aria-checked");
      await ready();
      check((await on()) === "true" && /Turn it off to get the old one back/.test(await row.innerText()), "The new Home, on their page: on, and how to get the old one", await row.innerText());
      await shot(page, "settings");
      await row.tap();
      await page.waitForTimeout(900);
      check((await on()) === "false" && (await kept()) === "today" && /You have the old one/.test(await row.innerText()), "off, and kept on the account", [await kept(), await row.innerText()]);
      await shot(page, "settings-off");
      check(await first("older"), "Home is the older one, from the first paint", [...seen]);
      await q("UPDATE user_settings SET hub = NULL WHERE user_id = $1", [me]);
      check(await first("new"), "turned on from another phone: the new one here from the first paint, whatever this one kept", [...seen]);
      await q("UPDATE user_settings SET hub = 'today' WHERE user_id = $1", [me]);
      await page.goto(`${BASE}/settings`, { waitUntil: "load" });
      await ready();
      await row.tap();
      await page.waitForTimeout(900);
      check((await on()) === "true" && (await kept()) === "channels", "on again", await kept());
      check(await first("new"), "and Home is the new one from the first paint", [...seen]);
      await page.goto(`${BASE}/settings`, { waitUntil: "load" });
      await ready();
      await row.tap();
      await page.getByRole("button", { name: "Undo" }).waitFor();
      await page.waitForTimeout(500);
      await page.getByRole("button", { name: "Undo" }).tap();
      await page.waitForTimeout(1800);
      check((await on()) === "true" && (await kept()) === "channels", "off, and Undo puts it back", await kept());
      // An app that's been open since before everybody had it says off as null.
      const put = async (hub) => (await page.request.put(`${BASE}/api/me/profile`, { data: { hub }, headers: { origin: BASE } })).status();
      check((await put(null)) === 200 && (await kept()) === "today" && (await put("other")) === 400, "off from an app opened before the release is off; a word it doesn't know isn't kept", await kept());
    } finally {
      await close();
      await back("channels");
    }
  },
};

(async () => {
  await q("UPDATE user_settings SET hub = 'channels' WHERE user_id = ANY($1::text[])", [Object.values(WORLD.users)]);
  for (const [name, run] of Object.entries(PARTS)) {
    if (!name.includes(arg("only", ""))) continue;
    console.log(`-- ${name}`);
    await run().catch((e) => check(false, `${name} ran`, String(e).slice(0, 400)));
  }
  await pool.end();
  process.exit(failed ? 1 : 0);
})();
