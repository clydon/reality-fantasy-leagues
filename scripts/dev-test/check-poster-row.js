/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: the row of posters on Channels, the hub, under a real thumb (src/new/hub/channels/row.tsx; docs/PLAN-hub.md, "The row under a thumb").
// The user, 2026-12-24: "the swiping here should just navigate the shows in the bar". Slide it to look, tap one to go.
//   BASE=http://127.0.0.1:3147 node scripts/dev-test/check-poster-row.js [--widths=390,360,412,430] [--only=<words of a part>] [--cpu=4] [--shots=<dir>]
//     [--finished=0|1|3] [--keep]
//
//   rest       as Home opens, the screen's edge cuts a poster well inside it, so there's plainly more; at the row's end the last is whole beside Add
//   add        the row's last card: only its edge while there's more to slide to (28 px, the plus in it, no word), 44 to a thumb, over the poster beside it and no
//              further; a card at the end, a poster's own size, its plus in the middle and its word under it; a tap opens Add a show from either; the plus is 4.5 to 1
//              on the palest poster going by behind it
//   few        (last: it leaves the couch with two shows) a row with nowhere to slide: Add is a card from the first paint, right after the last poster
//   slide      five quick flicks and a long one move the row, further than the thumb went, and nothing else: the show, its words, its light, the lit poster
//              and the address are as they were, nothing on the page was written and nothing was asked of the server; a trackpad the same; up and down is the page
//   tap        after a slide, a tap goes to the poster under it; one the edge cuts comes whole; tapped twice, no further; one that stops the row only stops it;
//              the lit one opens
//   follow     a swipe of the picture and the arrow keys bring their show's poster whole into the row, from either end, calmly and no further than they must;
//              one that's whole already moves nothing; never under a thumb, nor back once the row's been slid away and let go; a tap as it goes stops it
//   back       to Games and to the show and back again: the show it was on, its poster whole
//   keys       come to with Tab, every poster, the finished ones and Add are whole in the row, and the show stays; a screen reader hears which is on
//   less       asked for less motion, the row is simply there
//
// Needs the app at BASE and its local database (AUTH_DATABASE_URL in .env.local); a production build shows more (scripts/server/try-release.sh). Brings
// up streaming-fixture.js's couch (zt_nd_alex: four shows, then three that only the others watch, set apart, and one finished) with Channels on, and
// takes it down again (--keep: leaves it). --finished: how many it has finished, none or a pile of three. It touches zt_nd_ people and zt- shows only. --cpu: the processor that many times slower. Exit 1 on a failure.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { finger, onScreen, open, BASE } = require("./browser");
const couch = require("./new-fixture");
const streaming = require("./streaming-fixture");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const url = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(url)) throw new Error("a local database only");
const [WIDTHS, ONLY, CPU, SHOTS] = [arg("widths", "390").split(",").map(Number), arg("only", ""), Number(arg("cpu", 1)), arg("shots", "")];

let failed = 0;
const check = (ok, what, got) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || got === undefined ? "" : `  (${JSON.stringify(got)})`}`);
  if (!ok) failed++;
};

/** A phone on Home, and a thumb for its row. */
async function phone(width, motion = "on") {
  const b = await open({ user: couch.username("alex"), pass: couch.PASSWORD, width, height: width < 360 ? 700 : 844, motion, keep: true });
  const { page } = b;
  onScreen(page);
  page.on("pageerror", (e) => check(false, "no page error", String(e).slice(0, 200)));
  const asked = [];
  page.on("request", (r) => asked.push(`${r.method()} ${r.url().replace(BASE, "")}`));
  const home = async () => {
    await page.locator("[data-channels]").waitFor({ timeout: 60000 });
    await b.quiet();
    await page.waitForTimeout(900);
  };
  await page.goto(`${BASE}/home`, { waitUntil: "load", timeout: 180000 });
  await home();
  if (CPU > 1) await (await page.context().newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: CPU });
  const f = await finger(page);
  const box = await page.locator("[data-row]").boundingBox();
  const y = Math.round(box.y + 62);
  const [left, right] = [box.x + 40, box.x + box.width - 45];
  /** The show it's on (the poster that's lit, and the page), how far along the row is, and where each poster stands in it: [left, right]. */
  const now = () =>
    page.evaluate(() => {
      const row = document.querySelector("[data-row]");
      const r = row.getBoundingClientRect();
      const tiles = [...row.querySelectorAll('[data-tile]:not([data-tile="finished"])')];
      const at = (e) => [e.getBoundingClientRect().left - r.left, e.getBoundingClientRect().right - r.left].map(Math.round);
      const lit = tiles.flatMap((t, k) => (t.hasAttribute("aria-current") ? [k] : []));
      return { on: lit.length === 1 ? lit[0] : lit, page: tiles.findIndex((t) => t.dataset.tile === document.querySelector("[data-channel]").dataset.channel), x: Math.round(row.scrollLeft), max: row.scrollWidth - row.clientWidth, w: at(row.lastElementChild)[0], wide: row.clientWidth, card: row.lastElementChild.hasAttribute("data-card"), n: tiles.length, at: tiles.map(at), all: [...row.children].map(at) };
    });
  /** Still for half a second: the row, and the picture. */
  const rested = async () => {
    await page.evaluate(async () => {
      const row = document.querySelector("[data-row]");
      let [x, since] = [row.scrollLeft, performance.now()];
      while (performance.now() - since < 500) {
        await new Promise((ok) => setTimeout(ok, 40));
        if (row.scrollLeft !== x || "turning" in document.querySelector("[data-stage]").dataset) [x, since] = [row.scrollLeft, performance.now()];
      }
    });
    return now();
  };
  /** On that show, at rest, before a part begins. */
  const from = async (k) => {
    for (let i = 0; i < 4 && (await now()).on !== k; i++) {
      await page.evaluate((k) => [...document.querySelectorAll('[data-tile]:not([data-tile="finished"])')][k].click(), k);
      await page.waitForTimeout(600);
    }
    const at = await rested();
    if (at.on !== k) throw new Error(`couldn't begin on show ${k + 1}`);
    return at;
  };
  /** `d` px of thumb along the row (under 0: on along it), at a steady `speed`. */
  const thumb = (d, speed) => f.swipe([d < 0 ? right : left, y], [(d < 0 ? right : left) + d, y + 2], speed);
  /** The row, slid to one of its ends as a thumb does it. */
  const end = async (way) => {
    for (let i = 0; i < 5; i++) {
      const s = await rested();
      if (s.x === (way < 0 ? 0 : s.max)) return s;
      await thumb(-way * Math.round(box.width * 0.7), 4);
    }
    throw new Error("couldn't slide the row to its end");
  };
  const press = async (x, ms = 40) => (await f.down(x, y), await page.waitForTimeout(ms), await f.up());
  /** On that show's poster, in the middle of as much of it as is in sight and its own (Add's edge has 16 px of the one beside it). */
  const tap = async (k) => {
    const s = await now();
    await press(box.x + (Math.max(0, s.at[k][0]) + Math.min(s.w - (s.card ? 0 : 16), s.at[k][1])) / 2);
  };
  /** The picture swiped to the show after (1) or before (-1). */
  const picture = (way) => {
    const [a, b] = way > 0 ? [box.x + box.width - 55, box.x + 55] : [box.x + 55, box.x + box.width - 55];
    return f.swipe([a, box.y - 330], [b, box.y - 326], 1.2);
  };
  /** What a thumb on the row may not touch: the show, its words, its light and each part's place, the lit poster, the address. */
  const stage = () =>
    page.evaluate(() => {
      const s = document.querySelector("[data-stage]");
      return { show: document.querySelector("[data-channel]").dataset.channel, lit: [...document.querySelectorAll("[data-tile][aria-current]")].map((t) => t.dataset.tile).join(), words: s.innerText, light: [...s.querySelectorAll("[data-part]")].map((e) => `${e.dataset.part} ${e.dataset.of} ${e.getAttribute("style")}`).join("\n"), address: location.href, down: scrollY };
    });
  /** All that's written to the page, and asked of the server, while `fn` runs. */
  const meanwhile = async (fn) => {
    asked.length = 0;
    await page.evaluate(() => {
      window.__wrote = [];
      window.__writes = new MutationObserver((l) => l.forEach((m) => window.__wrote.push(`${m.type} ${m.attributeName ?? ""} on ${m.target.nodeName} ${m.target.dataset?.part ?? m.target.dataset?.tile ?? ""}`)));
      window.__writes.observe(document.querySelector("[data-channels]"), { subtree: true, attributes: true, childList: true, characterData: true });
    });
    await fn();
    return { wrote: await page.evaluate(() => (window.__writes.disconnect(), window.__wrote)), asked: [...asked] };
  };
  /** The row's own way there, frame by frame, while `fn` runs: when it began and ended (ms), and each move it made. */
  const filmed = async (fn) => {
    await page.evaluate(() => {
      const row = document.querySelector("[data-row]");
      window.__film = [];
      const tick = (t) => window.__film && (window.__film.push([t, row.scrollLeft]), requestAnimationFrame(tick));
      requestAnimationFrame(tick);
    });
    await fn();
    const s = await rested();
    const film = await page.evaluate(() => [window.__film, (window.__film = null)][0]);
    const moves = film.flatMap(([t, x], k) => (k && Math.abs(x - film[k - 1][1]) > 0.05 ? [{ t, by: x - film[k - 1][1] }] : []));
    return { ...s, ms: moves.length ? Math.round(moves.at(-1).t - moves[0].t) : 0, steps: moves.length, oneWay: moves.every((m) => m.by > 0 === moves[0].by > 0) };
  };
  const shot = async (name) => SHOTS && (fs.mkdirSync(SHOTS, { recursive: true }), await page.screenshot({ path: path.join(SHOTS, `${name}-${width}.png`) }));
  return { ...b, page, f, box, y, home, now, rested, from, thumb, end, press, tap, picture, stage, meanwhile, filmed, shot };
}
const whole = (s, k) => s.at[k][0] >= 0 && s.at[k][1] <= s.w;
/** On that show, the page with it, and its poster whole in the row. */
const there = (s, k) => s.on === k && s.page === k && whole(s, k);
/** How much a failed one says. */
const say = ({ on, page, x, max, w, at, ms, steps, oneWay }) => ({ on, page, x, max, w, at: at.map((a) => a[0]).join(" "), ...(steps === undefined ? {} : { ms, steps, oneWay }) });

const PARTS = {
  rest: async (p) => {
    const s = await p.now();
    const cut = s.all.slice(0, -1).find(([l, r]) => l < s.wide && r > s.wide);
    check(s.x === 0 && cut && s.wide - cut[0] >= 18 && cut[0] < s.w, `as it opens the edge cuts a poster well inside it${cut ? ` (${s.wide - cut[0]} of ${cut[1] - cut[0]} px of it in sight, ${s.w - cut[0]} of those clear of Add)` : ""}`, say(s));
    await p.shot("rest");
    await p.end(1);
    await p.shot("end");
    const e = await p.now();
    const last = e.all.at(-2)[1];
    check(last <= e.w && e.w - last <= 24 && e.wide - e.all.at(-1)[1] === 16, `at the row's end the last is whole beside Add, the page's margin after it, no empty room (${e.w - last} px between)`, [e.w, last, e.all.at(-1), e.wide]);
  },

  add: async (p) => {
    /** Add as it stands: its card, its plus and its word, across the row. */
    const add = () =>
      p.page.evaluate(() => {
        const [row, b] = [document.querySelector("[data-row]"), document.querySelector("[data-row] [data-add]")];
        const [r, face] = [row.getBoundingClientRect(), b.firstElementChild.getBoundingClientRect()];
        const [plus, word] = [b.querySelector("svg").getBoundingClientRect(), b.lastElementChild];
        // (One that isn't lit: the lit one stands a little higher.)
        const poster = row.querySelector("[data-tile]:not([aria-current]) > [data-part=body]").getBoundingClientRect();
        const says = row.querySelector("[data-tile]:not([aria-current]) > .ch-tag").getBoundingClientRect();
        const line = word.getBoundingClientRect();
        // How far left of its edge a thumb still has it.
        const y = face.top + 40;
        const edge = Math.max(face.left, r.left);
        const reach = Array.from({ length: 40 }, (_, k) => k).filter((k) => document.elementFromPoint(edge - 0.5 - k, y)?.closest("[data-add]")).length;
        return { left: Math.round(face.left - r.left), seen: Math.round(Math.min(r.right, face.right) - face.left), size: [face.width, face.height].map(Math.round).join(" by "), off: Math.round((face.top - poster.top) * 10) / 10, plus: Math.round(((plus.left + plus.right) / 2 - face.left) * 10) / 10, word: Number(getComputedStyle(word).opacity), under: Math.round(line.top - face.bottom), line: Math.round((line.top + line.bottom - says.top - says.bottom) * 5) / 10, reach, card: b.hasAttribute("data-card"), wide: row.clientWidth };
      });
    const opens = async (x) => {
      await p.press(x);
      const sheet = p.page.locator("[role=dialog][data-open]").first();
      const is = await sheet.waitFor({ timeout: 8000 }).then(() => true, () => false);
      const says = is ? (await sheet.innerText()).slice(0, 40) : "";
      await p.page.keyboard.press("Escape");
      await p.page.waitForTimeout(700);
      return is && /add/i.test(says);
    };
    await p.end(-1);
    let a = await add();
    check(a.seen === 28 && !a.card && a.plus > 10 && a.plus < 18 && a.word === 0 && Math.abs(a.off) < 0.6, "while there's more to slide to, its edge alone: 28 px, the plus in it, no word, on the posters' own top", a);
    check(a.seen + a.reach >= 44 && a.reach <= 17, `${a.seen + a.reach} px to a thumb, ${a.reach} of them over the poster beside it`, a);
    check(await opens(p.box.x + a.left - 12), "a tap that lands beside its edge opens Add a show");
    check(await opens(p.box.x + a.left + 14), "and one on it");
    // Its ground, with every poster going by behind it: white on that, the plus's own colour.
    const { max } = await p.now();
    let least = 99;
    for (let x = 0; x < max - 60; x += 35) {
      await p.page.evaluate((x) => document.querySelector("[data-row]").scrollTo({ left: x, behavior: "instant" }), x);
      await p.page.waitForTimeout(90);
      const at = await p.page.evaluate(() => ((b) => ((b.querySelector("svg").style.opacity = 0), ((r) => ({ x: r.left + 3, y: r.top + 34, width: 22, height: 30 }))(b.firstElementChild.getBoundingClientRect())))(document.querySelector("[data-row] [data-add]")));
      const shot = (await p.page.screenshot({ clip: at })).toString("base64");
      const pale = await p.page.evaluate(async (b64) => {
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const c = Object.assign(document.createElement("canvas"), { width: img.width, height: img.height }).getContext("2d");
        c.drawImage(img, 0, 0);
        const d = c.getImageData(0, 0, img.width, img.height).data;
        const f = (v) => ((v /= 255), v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
        let most = 0;
        for (let k = 0; k < d.length; k += 16) most = Math.max(most, 0.2126 * f(d[k]) + 0.7152 * f(d[k + 1]) + 0.0722 * f(d[k + 2]));
        document.querySelector("[data-row] [data-add] svg").style.opacity = "";
        return 1.05 / (most + 0.05);
      }, shot);
      least = Math.min(least, pale);
    }
    check(least >= 4.5, `the plus on it, whatever goes by behind: ${least.toFixed(1)} to 1 at the least`, least);
    await p.end(1);
    await p.page.waitForTimeout(400);
    a = await add();
    check(a.card && a.seen === 70 && a.size === "70 by 98" && Math.abs(a.off) < 0.6 && Math.abs(a.plus - 35) <= 1 && a.word === 1 && a.under >= 4 && Math.abs(a.line) < 0.6 && a.wide - a.left - 70 === 16, "at the end, a card a poster's own size: the plus in its middle, its word under it on the line of theirs", a);
    check(a.reach <= 1, "and no wider to a thumb than it is", a);
    check(await opens(p.box.x + a.left + 50), "a tap on it opens Add a show");
    const film = await p.page.evaluate(async () => {
      const [row, b] = [document.querySelector("[data-row]"), document.querySelector("[data-row] [data-add]")];
      const seen = [];
      row.scrollTo({ left: 0, behavior: "instant" });
      const t0 = performance.now();
      while (performance.now() - t0 < 500) {
        seen.push(Math.round(new DOMMatrix(getComputedStyle(b.querySelector("svg")).transform).m41));
        await new Promise(requestAnimationFrame);
      }
      return [...new Set(seen)];
    });
    check(film.length > 3 && film.at(-1) === -21, "slid back, the plus goes over to the edge by itself", film);
    await p.shot("add");
  },

  slide: async (p) => {
    const before = await p.stage();
    let s = await p.now();
    const went = [];
    const { wrote, asked } = await p.meanwhile(async () => {
      for (const [d, speed] of [[-60, 0.8], [-90, 1.2], [130, 2.5], [-130, 3], [110, 1.5], [-Math.round(s.w * 0.75), 5]]) {
        await p.thumb(d, speed);
        const t = await p.rested();
        went.push({ thumb: -d, row: t.x - s.x, end: t.x === 0 || t.x >= t.max - 1 });
        s = t;
        if (went.length === 1) await p.shot("slid");
      }
    });
    check(went.every((g) => g.row * g.thumb > 0 && (g.end || Math.abs(g.row) > Math.abs(g.thumb))), `five quick flicks and a long one: the row runs on by itself each time (${went.map((g) => `${g.thumb} px of thumb, ${g.row}`).join("; ")})`, went);
    const after = await p.stage();
    const changed = Object.keys(before).filter((k) => before[k] !== after[k]);
    check(!changed.length, "the show, its words, its light, the lit poster and the address are as they were", changed.map((k) => [k, String(before[k]).slice(0, 80), String(after[k]).slice(0, 80)]));
    // (But for Add's own mark, as it comes to be a card at the row's end, or stops being one.)
    const other = wrote.filter((w) => !/^attributes data-card on BUTTON/.test(w));
    check(!other.length, "nothing on the page was written as it went", [other.length, ...new Set(other)].slice(0, 8));
    check(!asked.length, "and nothing was asked of the server", asked.slice(0, 5));
    check(!whole(s, s.on), "the lit poster is out of sight with the rest", say(s));
    await p.end(-1);
    await p.page.mouse.move(p.box.x + 200, p.y);
    for (let k = 0; k < 24; k++) {
      await p.page.mouse.wheel(8, 0);
      await p.page.waitForTimeout(12);
    }
    s = await p.rested();
    check(s.x > 100 && s.on === 0 && s.page === 0, "two fingers across on a trackpad: the row alone", say(s));
    await p.f.swipe([p.box.x + 200, p.y], [p.box.x + 212, p.y - 230], 1.4);
    await p.page.waitForTimeout(700);
    const [down, t] = [await p.page.evaluate(() => scrollY), await p.now()];
    check(down > 60 && t.x === s.x && t.on === 0, "up and down from the row is the page, and the row stays", [down, say(t)]);
    await p.page.evaluate(() => scrollTo(0, 0));
    await p.page.waitForTimeout(200);
  },

  tap: async (p) => {
    await p.from(0);
    await p.thumb(-110, 1.2);
    let s = await p.rested();
    const k = s.at.findIndex(([l, r], k) => k && l >= 8 && r <= s.w - 8);
    await p.tap(k);
    let t = await p.rested();
    check(there(t, k) && t.x === s.x, `after a slide, a tap goes to the poster under it (${k + 1} of ${s.n}), and the row stays as it was slid`, [say(s), say(t)]);
    await p.from(0);
    await p.end(-1);
    // (Slid along till there's enough of it clear of Add's own reach.)
    for (let i = 0; i < 6 && ((s = await p.rested()), !s.at.some(([l, r]) => l < s.w - 28 && r > s.w)); i++) await p.thumb(-34, 0.12);
    const cut = s.at.findIndex(([l, r]) => l < s.w - 28 && r > s.w);
    t = await p.filmed(() => p.tap(cut));
    check(there(t, cut) && t.steps > 3 && t.oneWay, `one the edge cuts: there, and it comes whole into the row (${t.x - s.x} px in ${t.ms} ms)`, say(t));
    await p.from(0);
    s = await p.end(-1);
    const third = p.box.x + s.at[2][0] + 35;
    for (let i = 0; i < 2; i++) {
      await p.press(third, 30);
      await p.page.waitForTimeout(110);
    }
    t = await p.rested();
    check(there(t, 2) && /\/home$/.test(p.page.url()), "a double tap on the third: there, no further, and not in", [p.page.url(), say(t)]);
    await p.from(0);
    for (const wait of [60, 140]) {
      await p.end(-1);
      await p.page.waitForTimeout(600);
      await p.thumb(-90, 1);
      await p.page.waitForTimeout(wait);
      const was = (await p.now()).x;
      await p.f.down(p.box.x + 200, p.y);
      await p.page.waitForTimeout(50);
      const held = (await p.now()).x;
      await p.f.up();
      t = await p.rested();
      check(was < t.max - 10 && Math.abs(t.x - held) <= 2 && t.on === 0 && t.page === 0 && /\/home$/.test(p.page.url()), `a tap ${wait} ms after a flick stops the row, and only that`, { was, held, ...say(t) });
    }
    const next = t.at.findIndex(([l, r], k) => k && l >= 8 && r <= t.w - 8);
    await p.page.waitForTimeout(500);
    await p.tap(next);
    t = await p.rested();
    check(there(t, next), "and the next one goes to the poster it's on", say(t));
    await p.page.waitForTimeout(500);
    await p.tap(next);
    check(await p.page.waitForURL(/\/show\//, { timeout: 60000 }).then(() => true, () => false), "a tap on the lit one goes in", p.page.url());
  },

  follow: async (p) => {
    const { n } = await p.now();
    await p.from(0);
    let s = await p.end(1);
    let t = await p.filmed(() => p.picture(1));
    check(there(t, 1) && (t.x === 0 || Math.abs(t.at[1][0] - 44) <= 1), "the row at its far end, the picture swiped on: that show's poster comes whole into the row, and no further", say(t));
    check(t.steps > 5 && t.oneWay && t.ms > 150 && t.ms < 1000, `calmly: ${s.x - t.x} px back in ${t.ms} ms, one way`, say(t));
    await p.from(n - 1);
    s = await p.end(-1);
    t = await p.filmed(() => p.picture(-1));
    check(there(t, n - 2) && Math.abs(t.w - t.at[n - 2][1] - 44) <= 1 && t.oneWay, `the row at its start, swiped back from the last: whole again, a piece of the next beside it (${t.x} px in ${t.ms} ms)`, say(t));
    s = t;
    const still = [];
    for (const way of [-1, 1]) still.push(await p.filmed(() => p.picture(way)));
    check(still[0].on === n - 3 && still[1].on === n - 2 && still.every((x) => !x.steps && x.x === s.x), "to one that's whole already and back: the row doesn't move", still.map(say));
    // Slid away again.
    s = await p.end(-1);
    await p.page.waitForTimeout(1500);
    t = await p.now();
    check(t.x === s.x && t.on === n - 2 && !whole(t, n - 2), "slid away and let go, it's left where it was put", say(t));
    await p.page.keyboard.press("ArrowRight");
    check(there(await p.rested(), n - 1), "the arrow keys: the next change brings its poster in", say(await p.now()));
    // Slid away as the picture is still turning: it's not fetched back when that lands.
    await p.from(0);
    await p.end(1);
    await p.picture(1);
    await p.page.waitForTimeout(130);
    await p.thumb(-Math.round(p.box.width * 0.6), 4);
    t = await p.rested();
    check(t.on === 1 && t.page === 1 && t.at[1][1] < 0, "slid away while the picture turns: it isn't fetched back as that lands", say(t));
    // Still running from a flick as the picture's swiped.
    await p.from(0);
    await p.end(-1);
    await p.thumb(-60, 0.8);
    await p.page.waitForTimeout(60);
    t = await p.filmed(() => p.picture(1));
    check(there(t, 1), "swiped while the row still runs from a flick: it comes to rest, then its poster comes in", say(t));
    // Stopped as it goes along by itself.
    await p.from(0);
    const far = await p.end(1);
    await p.picture(1);
    await p.page.waitForFunction((x) => document.querySelector("[data-row]").scrollLeft < x - 20, far.x, { polling: "raf", timeout: 5000 });
    await p.f.down(p.box.x + 200, p.y);
    await p.page.waitForTimeout(40);
    const stopped = (await p.now()).x;
    await p.f.up();
    t = await p.rested();
    check(stopped < far.x - 20 && !whole(t, 1) && Math.abs(t.x - stopped) <= 2 && t.on === 1 && t.page === 1 && /\/home$/.test(p.page.url()), "a tap as it goes along by itself stops it there, and only that", { from: far.x, stopped, ...say(t) });
    // A thumb resting on it, the show changed from elsewhere.
    await p.end(1);
    await p.f.down(p.box.x + 200, p.y);
    for (let k = 1; k <= 6; k++) await p.f.move(p.box.x + 200 + k * 6, p.y);
    await p.page.waitForTimeout(120);
    const was = (await p.now()).x;
    await p.page.keyboard.press("ArrowLeft");
    await p.page.waitForTimeout(800);
    const held = await p.now();
    await p.f.up();
    t = await p.rested();
    check(held.x === was && held.on === 0 && Math.abs(t.x - was) <= 2, "changed with a thumb on the row: it doesn't move under the thumb, nor once it's off", { was, held: held.x, ...say(t) });
    await p.page.keyboard.press("ArrowRight");
    check(there(await p.rested(), 1), "and it follows the next change", say(await p.now()));
  },

  back: async (p) => {
    for (const [what, k, way, out, away] of [
      ["to Games", 4, -1, () => p.page.locator("[data-top-start]").first().tap(), /\/games/],
      ["into the show by its picture", 1, 1, () => p.page.locator("[data-enter]").first().click({ position: { x: 190, y: 150 } }), /\/show\//],
    ]) {
      await p.from(k);
      const s = await p.end(way);
      if (whole(s, k)) check(false, `${what}: its poster was slid out of sight first`, say(s));
      await out();
      await p.page.waitForURL(away, { timeout: 60000 });
      await p.page.waitForTimeout(1500);
      await p.page.goBack();
      await p.home();
      check(there(await p.rested(), k), `${what} and back: on the show it was on, its poster whole`, say(await p.now()));
    }
  },

  keys: async (p) => {
    await p.from(0);
    await p.end(-1);
    await p.page.locator("[data-tile]").first().focus();
    const [seen, cut] = [[], []];
    for (let k = 0; k < 14; k++) {
      await p.page.keyboard.press("Tab");
      await p.page.waitForTimeout(400);
      const at = await p.page.evaluate(() => {
        const [e, row] = [document.activeElement, document.querySelector("[data-row]")];
        if (!row.contains(e)) return null;
        const [a, b] = [e, row].map((x) => x.getBoundingClientRect());
        return { what: e.innerText.replace(/\s+/g, " ").trim(), whole: a.left >= b.left && a.right <= (e === row.lastElementChild ? b.right - 15 : row.lastElementChild.getBoundingClientRect().left) };
      });
      if (!at) break;
      seen.push(at.what);
      if (!at.whole) cut.push(at.what);
    }
    const s = await p.now();
    check(seen.length === s.all.length - 1 && !cut.length, `come to with Tab, each of the ${seen.length} after the first is whole in the row, Finished and Add among them`, { seen, cut });
    check(s.on === 0 && s.page === 0, "and the show stays", say(s));
    const said = await p.page.locator("[data-row] [aria-current]").evaluateAll((es) => es.map((e) => [e.getAttribute("aria-current"), e.getAttribute("aria-label")]));
    check(said.length === 1 && said[0][0] === "true" && /, open it$/.test(said[0][1]), `a screen reader hears which is on ("${said[0]?.[1]}")`, said);
  },

  less: async (p) => {
    await p.from(0);
    await p.end(1);
    const t = await p.filmed(() => p.picture(1));
    check(there(t, 1) && t.steps === 1, "asked for less motion, the picture swiped on: the row is simply there", say(t));
    const s = await p.end(1);
    check(s.on === 1 && s.page === 1, "and a thumb slides it as ever", say(s));
  },
};

/** A couch with two shows, or three: a row that has nowhere to slide. */
async function few(width) {
  const p = await phone(width);
  try {
    await p.page.addInitScript(() => {
      window.__add = [];
      const look = () => {
        const b = document.querySelector("[data-row] [data-add]");
        const at = b && [b.hasAttribute("data-card"), Math.round(new DOMMatrix(getComputedStyle(b.querySelector("svg")).transform).m41), getComputedStyle(b.lastElementChild).opacity, Math.round(b.getBoundingClientRect().left)].join();
        if (at && window.__add.at(-1) !== at) window.__add.push(at);
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    await p.page.goto(`${BASE}/home`, { waitUntil: "load" });
    await p.home();
    const s = await p.now();
    const [last, add] = s.all.slice(-2);
    check(s.max === 0 && s.card && add[0] - last[1] <= 24 && add[1] - add[0] === 70, `${s.n} shows: nowhere to slide, and Add is a card right after the last (${add[0] - last[1]} px)`, say(s));
    const was = await p.page.evaluate(() => window.__add);
    check(was.length === 1 && was[0].startsWith("true,0,1,"), "from the first paint, and nothing of it moves after", was);
    await p.shot("few");
  } catch (e) {
    check(false, "few ran to its end", String(e).slice(0, 300));
  } finally {
    await p.close();
  }
}

(async () => {
  const pool = new Pool({ connectionString: url });
  await streaming.up(pool, await couch.up(pool));
  await pool.query(`INSERT INTO user_settings (user_id, hub) SELECT id, 'channels' FROM "user" WHERE username = $1 ON CONFLICT (user_id) DO UPDATE SET hub = 'channels'`, [couch.username("alex")]);
  const done = arg("finished", "1");
  if (done === "0") await pool.query(`DELETE FROM show_follows WHERE user_id = (SELECT id FROM "user" WHERE username = $1) AND season_id IN (SELECT s.id FROM show_seasons s JOIN shows h ON h.id = s.show_id WHERE h.name = 'ZT Alone Binge')`, [couch.username("alex")]);
  if (done === "3")
    for (const [name, eps] of [["ZT Old Wire", 13], ["ZT Secret Stream", 6]])
      await pool.query(
        `INSERT INTO show_follows (user_id, season_id, seen_through, following, created_at, finished_at)
         SELECT u.id, s.id, $3, true, NOW() - INTERVAL '200 days', NOW() - INTERVAL '100 days' FROM "user" u, show_seasons s JOIN shows h ON h.id = s.show_id WHERE u.username = $1 AND h.name = $2
         ON CONFLICT (user_id, season_id) DO UPDATE SET seen_through = $3, following = true, finished_at = EXCLUDED.finished_at`,
        [couch.username("alex"), name, eps],
      );
  try {
    for (const width of WIDTHS)
      for (const [name, run] of Object.entries(PARTS)) {
        if (ONLY && !name.includes(ONLY)) continue;
        console.log(`\n${name}, ${width} px${CPU > 1 ? `, ${CPU} times slower` : ""}`);
        const p = await phone(width, name === "less" ? "reduce" : "on");
        try {
          await run(p);
          const errors = p.errors.filter((e) => !/401|404|ERR_|tmdb|CORS/i.test(e));
          check(!errors.length, "no errors", errors.slice(0, 2));
        } catch (e) {
          check(false, `${name} ran to its end`, String(e).slice(0, 300));
        } finally {
          await p.close();
        }
      }
    if (!ONLY || "few".includes(ONLY)) {
      const people = `(SELECT id FROM "user" WHERE username LIKE 'zt\\_nd\\_%')`;
      await pool.query(`DELETE FROM show_follows WHERE user_id IN ${people} AND season_id NOT IN (SELECT s.id FROM show_seasons s JOIN shows h ON h.id = s.show_id WHERE h.name IN ('ZT Survivor', 'ZT Severed'))`);
      for (const width of WIDTHS.filter((w) => w >= 360)) {
        console.log(`\nfew, ${width} px`);
        await few(width);
      }
    }
  } finally {
    if (!args.includes("--keep")) await couch.down(pool);
    await pool.end();
  }
  console.log(failed ? `\n${failed} FAILED` : "\nall passed");
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
