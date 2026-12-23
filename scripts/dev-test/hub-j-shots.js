/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: stills and films of the hub stage (Channels: docs/design-round/hub-channels.md; the lab: /home/hub-stage),
// on the world hub-i-world.js has up (its round 3 stages: A3, B3, C3, D3, E3, F3, G3, T3).
//   BASE=http://localhost:3035 node scripts/dev-test/hub-j-shots.js stills [--who=alex] [--views=open,traitors,race] [--height=844] [--q=held=1] [--tag=held] [--whole=0] [--light]
//       a view is a channel by part of its name, or open: the one the page opens on; each one's first phone view (<stage>-<who>-<view>.png) and its whole page (-whole.png), settled; says what's too wide or cut off
//   BASE=... node scripts/dev-test/hub-j-shots.js film [--who=alex] [--views=...] [--take=open|dial|into|move|seen|note|ask|live|tour] [--reduce]
//       open   the page opening with something changed (?since=replay)
//       into   a show opened from the page and Back again (its picture carries both ways: the app's tune in)
//       move   the due move done on the show's own screens, and Home after it (it writes to the zt world: put it up again after)
//       live   your team's next score, as it happens
//       tour   the page read to its end; on Channels, three posters tapped on the way
//       dial   a thumb slid along the row and back, then a tap
//       seen   an episode said seen from the hub, and the note that waited there
//       note   a note left for someone at an episode they haven't reached
//       ask    someone asked about what they just watched
//       written as <out>/<stage>-<who>-<view>-<take>.mp4 (hub-j-film.py: OpenCV) with frames beside it, and a line saying what animated (transform and opacity only)
//       --real   the page itself, Channels on /home (its takes: open, dial, into, seen, swipe), not the lab's
//       swipe  (--real) a thumb across the page: on to the next show and the one after, a start let go of, one caught on its way, and back; then a poster tapped
//   [--out=.ui-atlas/hub-j/shots]
// Needs the world up and the app at BASE with its clock (hub-i-world.js's header). The frames and films carry real show pictures and team
// marks, so they stay in .ui-atlas and are never committed. zt people only.
require("dotenv").config({ path: ".env.local", quiet: true });
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const WORLD = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "hub-i", "world.json"), "utf8"));
const clock = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "hub-i", "clock.json"), "utf8"));
const WHO = arg("who", Object.keys(WORLD.users)[0]);
const H = Number(arg("height", "844"));
const OUT = arg("out", path.join(".ui-atlas", "hub-j", "shots"));
const VIEWS = arg("views", "open").split(",");
const TAG = arg("tag", "") ? `-${arg("tag", "")}` : "";
const REAL = args.includes("--real");
const READY = REAL ? "[data-channels]" : "[data-direction]";
const url = (v, q) => (v === "today" || REAL ? "/home" : `/home/hub-stage?${[v === "open" ? "" : `ch=${encodeURIComponent(v)}`, q, arg("q", "")].filter(Boolean).join("&")}`);
const ready = (v) => (v === "today" ? "[data-your-shows]" : "[data-direction]");

async function phone(o) {
  const b = await open({ user: `zt_hi_${WHO}`, pass: "zt-pass-12345", width: 390, height: H, keep: true, ...o });
  await b.page.clock.setFixedTime(Date.parse(clock.at) + (Date.now() - clock.set));
  b.page.on("pageerror", (e) => console.log("  page error:", String(e).slice(0, 300)));
  return b;
}

async function stills() {
  // Motion on: switched off, a picture tied to the scroll sits at its journey's end.
  const { page, close } = await phone({ motion: "on" });
  try {
    for (const v of VIEWS) {
      await page.goto(BASE + url(v, "since=settled"), { waitUntil: "load", timeout: 180000 });
      await page.locator(ready(v)).first().waitFor({ timeout: 120000 });
      await page.waitForLoadState("networkidle", { timeout: 9000 }).catch(() => {});
      await page.waitForTimeout(1500);
      if (args.includes("--light")) {
        await page.evaluate(() => document.documentElement.classList.remove("dark"));
        await page.waitForTimeout(300);
      }
      const name = `${WORLD.stage}-${WHO}-${v}${H === 844 ? "" : `-${H}`}${TAG}`;
      await page.screenshot({ path: path.join(OUT, `${name}.png`) });
      const found = await page.evaluate(() => {
        const wide = document.documentElement.scrollWidth > innerWidth + 1;
        const cut = [...document.querySelectorAll("b,span,small,p,h1,h2")].filter((e) => e.children.length === 0 && e.textContent.trim() && e.scrollWidth > e.clientWidth + 1 && !["visible", "clip"].includes(getComputedStyle(e).overflowX)).map((e) => e.textContent.trim().slice(0, 40));
        const broken = [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src.slice(0, 80));
        const small = [...document.querySelectorAll("[data-direction] a, [data-direction] button")].map((e) => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width && (r.height < 44 || r.width < 44)).map(([e, r]) => `${(e.textContent || e.getAttribute("aria-label") || "").trim().slice(0, 24)} ${Math.round(r.width)}x${Math.round(r.height)}`);
        return { wide, cut, broken, small, h: document.documentElement.scrollHeight };
      });
      if (arg("whole", "1") !== "0") {
        // Read down first, so what loads as it comes into view has, then the page in one picture (its view stays a phone's: 100svh).
        for (let y = 0; y < found.h; y += 700) {
          await page.evaluate((t) => scrollTo(0, t), y);
          await page.waitForTimeout(120);
        }
        await page.evaluate(() => scrollTo(0, 0));
        await page.screenshot({ path: path.join(OUT, `${name}-whole.png`), fullPage: true });
      }
      console.log(`${name}: ${found.h}px${found.wide ? " TOO WIDE" : ""}${found.cut.length ? ` cut: ${found.cut.join(" | ")}` : ""}${found.broken.length ? ` BROKEN: ${found.broken.join(" ")}` : ""}${found.small.length ? ` small: ${found.small.join(" | ")}` : ""}`);
    }
  } finally {
    await close();
  }
}

/** Read down (or up) to a place, as a finger would, over so long. */
const down = async (page, to, ms) => {
  const at = await page.evaluate(() => ({ from: scrollY, max: document.documentElement.scrollHeight - innerHeight }));
  page.reading = { from: at.from, to: Math.min(to, at.max), at: Date.now(), ms };
  await page.waitForTimeout(ms * K);
  page.reading = null;
};

const K = Number(arg("slow", "4"));
/** So long on the page's own clock. */
const wait = (page, ms) => page.waitForTimeout(ms * K);
/** Wait for the server with the film stopped. */
const off = async (page, f) => {
  page.holding = true;
  try {
    await f();
  } finally {
    page.holding = false;
  }
};

const TAKES = {
  open: async (page) => wait(page, 3200),
  live: async (page) => wait(page, 6200),
  into: async (page) => {
    if (REAL) {
      // The lit poster's second tap goes in; back lands on the channel it was left by.
      await wait(page, 900);
      await page.locator("[data-tile][aria-current]").tap();
      await wait(page, 1700);
      await off(page, () => page.waitForFunction(() => /\/show\//.test(location.pathname) && document.querySelector(".nd-showbar"), null, { timeout: 90000 }));
      await wait(page, 2400);
      await page.locator(".nd-showbar a, .nd-showbar button").first().tap();
      await off(page, () => page.locator(READY).waitFor({ timeout: 90000 }));
      return wait(page, 1800);
    }
    await wait(page, 700);
    await page.locator("[data-tile]").nth(1).tap();
    await wait(page, 1100);
    await page.locator("a[aria-label^=Open]").first().click({ position: { x: 60, y: 160 }, force: true });
    await wait(page, 1500);
    await off(page, () => page.waitForFunction(() => /\/show\//.test(location.pathname) && document.querySelector(".nd-showbar"), null, { timeout: 90000 }));
    await wait(page, 2600);
    await page.evaluate(() => {
      window.__hubBack(location.pathname.split("/")[2]);
      history.back();
    });
    await off(page, () => page.locator(READY).waitFor({ timeout: 90000 }));
    await wait(page, 1800);
  },
  ask: async (page) => {
    await wait(page, 2000);
    await page.locator("[data-ask]").first().click();
    await wait(page, 1500);
    await page.locator("[data-ask-send]").click();
    await wait(page, 1800);
  },
  // A thumb along the row, there and part of the way back, then a tap.
  dial: async (page) => {
    await wait(page, 700);
    await off(page, () => page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {}));
    // The thumb, drawn where it would be: the row goes with it as it does under a real one (a touch, then its scroll), each picture taken
    // where it would have it by then (a real touch is lost when the browser's asked for a picture mid-drag).
    const max = await page.evaluate(() => {
      const row = document.querySelector("[data-row]");
      const dot = Object.assign(document.createElement("i"), { id: "thumb" });
      dot.style.cssText = "position:fixed;z-index:9999;width:46px;height:46px;margin:-23px;border-radius:50%;background:rgba(255,255,255,.38);box-shadow:0 0 0 2px rgba(255,255,255,.75),0 6px 18px rgba(0,0,0,.5);opacity:0;transition:opacity .16s;pointer-events:none";
      dot.style.top = `${row.getBoundingClientRect().top + 74}px`;
      document.body.append(dot);
      return row.scrollWidth - row.clientWidth;
    });
    const slide = async (from, to, x, ms) => {
      await page.evaluate(() => document.querySelector("[data-row]").dispatchEvent(new TouchEvent("touchstart", { bubbles: true })));
      page.sliding = { from: from * max, to: to * max, x, at: Date.now(), ms };
      await page.waitForTimeout(ms * K);
      page.sliding = null;
      await page.evaluate(() => (document.querySelector("#thumb").style.opacity = 0));
    };
    await slide(0, 1, 318, 3400);
    await wait(page, 900);
    await slide(1, 0.36, 150, 1500);
    await wait(page, 1000);
    await page.evaluate(() => document.querySelector('[data-tile="Below Deck 13"], [data-tile][aria-label^="Below Deck"]').click());
    await wait(page, 1300);
  },
  // A thumb across the page above the row, drawn where it is (pointer events on the page's own clock: a real touch is lost when the browser's asked
  // for a picture mid-drag).
  swipe: async (page) => {
    await off(page, () => page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {}));
    await page.evaluate(() => {
      const dot = Object.assign(document.createElement("i"), { id: "thumb" });
      dot.style.cssText = "position:fixed;z-index:9999;width:46px;height:46px;margin:-23px;border-radius:50%;pointer-events:none;background:rgba(255,255,255,.34);box-shadow:0 0 0 2px rgba(255,255,255,.7),0 6px 18px rgba(0,0,0,.5);opacity:0;transition:opacity .15s";
      document.body.append(dot);
      const stage = document.querySelector("[data-stage]");
      window.__drag = (from, to, ms, y = 330, hold = false) =>
        new Promise((done) => {
          const send = (type, x) => (window.__at ?? stage).dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, isPrimary: true, pointerType: "touch", clientX: x, clientY: y }));
          window.__at = null;
          const t0 = performance.now();
          dot.style.opacity = 1;
          send("pointerdown", from);
          const step = () => {
            const k = Math.min(1, (performance.now() - t0) / ms);
            const x = from + (to - from) * (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
            dot.style.left = `${x}px`;
            dot.style.top = `${y + (x - from) * 0.05}px`;
            send("pointermove", x);
            if (k < 1) return void requestAnimationFrame(step);
            if (!hold) send("pointerup", x);
            dot.style.opacity = 0;
            done();
          };
          step();
        });
    });
    const drag = (...a) => page.evaluate((v) => window.__drag(...v), a);
    await wait(page, 700);
    await drag(330, 74, 900);
    await wait(page, 900);
    await drag(322, 70, 620);
    await wait(page, 900);
    await drag(320, 220, 520);
    await wait(page, 800);
    await drag(300, 78, 420);
    await wait(page, 110);
    await drag(120, 330, 700);
    await wait(page, 900);
    await drag(70, 326, 560);
    await wait(page, 1000);
    await page.evaluate(() => document.querySelectorAll("[data-tile]")[3].click());
    await wait(page, 1500);
  },
  // An episode seen, said from the hub: my face steps along, and the note that waited there opens.
  seen: async (page) => {
    await wait(page, 1100);
    await page.locator("[data-seen]").click();
    await wait(page, 1300);
    if (!REAL) await off(page, () => page.locator("[data-living=found][data-open]").waitFor({ timeout: 90000 }));
    await wait(page, 2600);
  },
  // Someone's note: left at an episode they haven't reached.
  note: async (page) => {
    await wait(page, 900);
    await page.locator("[data-act=note]").click();
    await wait(page, 1300);
    await page.locator("[data-note-leave]").click();
    await wait(page, 1900);
  },
  // The move that's due, made on the show's own screens, and Home after it.
  move: async (page) => {
    await wait(page, 900);
    await page.locator("[data-move]").first().click();
    await wait(page, 250);
    await off(page, () => page.locator("[data-moves-save-go]").waitFor({ timeout: 90000 }));
    await wait(page, 1300);
    await page.getByRole("button", { name: /^Same as/ }).click();
    await wait(page, 900);
    await page.locator("[data-moves-save-go]").click();
    await off(page, () => page.waitForResponse((x) => x.request().method() !== "GET" && x.ok(), { timeout: 60000 }).catch(() => {}));
    await wait(page, 1100);
    await off(page, async () => {
      for (let i = 0; i < 4 && !/hub-stage/.test(page.url()); i++) {
        await page.goBack();
        await page.waitForTimeout(900);
      }
      await page.locator(READY).waitFor({ timeout: 90000 });
    });
    await wait(page, 4200);
  },
  tour: async (page) => {
    await wait(page, 900);
    const h = await page.evaluate(() => document.documentElement.scrollHeight);
    await down(page, h, Math.min(11000, h * 2.4));
    await wait(page, 700);
  },
};

// The films are taken in slow time: the page's clock runs K times slower (its timers, its animations, its frames' stamps) while whole
// phone pictures are taken one after another, two pixels a point (the browser's own screencast gives one); hub-j-film.py puts them back
// on their own time. What's filmed is the page's real motion, at up to sixty pictures a second.
const SLOW = (K) => {
  if (window.top !== window) return;
  const [st, si, raf, pn] = [window.setTimeout, window.setInterval, window.requestAnimationFrame, performance.now.bind(performance)];
  window.setTimeout = (f, d, ...a) => st(f, (d || 0) * K, ...a);
  window.setInterval = (f, d, ...a) => si(f, (d || 0) * K, ...a);
  window.requestAnimationFrame = (f) => raf((t) => f(t / K));
  performance.now = () => pn() / K;
};
async function roll(page, dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Animation.enable");
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 / K });
  const list = [];
  const t0 = Date.now();
  let on = true;
  let held = 0;
  const going = (async () => {
    while (on) {
      // The dev server's own loading is no part of the page: while a take waits for it, the film's clock stands still.
      if (page.holding) {
        const h = Date.now();
        while (page.holding && on) await page.waitForTimeout(20);
        held += Date.now() - h;
        if (page.reading) page.reading.at += Date.now() - h;
        if (page.sliding) page.sliding.at += Date.now() - h;
        continue;
      }
      const t = (Date.now() - t0 - held) / 1000 / K;
      // While the page is being read down, each picture is taken where the finger would have it by then; else where it stands.
      const d = page.reading;
      const k = d ? Math.min(1, (Date.now() - d.at) / (d.ms * K)) : 0;
      const g = page.sliding;
      if (g) {
        const k = Math.min(1, (Date.now() - g.at) / (g.ms * K));
        const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
        await page.evaluate(([l, x]) => {
          document.querySelector("[data-row]").scrollLeft = l;
          Object.assign(document.querySelector("#thumb").style, { left: `${x}px`, opacity: 1 });
        }, [g.from + (g.to - g.from) * e, g.x - (g.to - g.from) * e]).catch(() => {});
      }
      const y = await page.evaluate((to) => { if (to != null) scrollTo(0, to); return scrollY; }, d ? d.from + (d.to - d.from) * (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2) : null).catch(() => null);
      if (y == null) continue;
      const shot = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 90, optimizeForSpeed: true, clip: { x: 0, y, width: 390, height: H, scale: 2 } }).catch(() => null);
      if (!shot) continue;
      const name = `${String(list.length).padStart(5, "0")}.jpg`;
      fs.writeFileSync(path.join(dir, name), Buffer.from(shot.data, "base64"));
      list.push(`${t.toFixed(4)} ${name}`);
    }
  })();
  return async () => {
    on = false;
    await going;
    fs.writeFileSync(path.join(dir, "frames.txt"), `${list.join("\n")}\n${((Date.now() - t0 - held) / 1000 / K).toFixed(4)} end`);
    return list.length;
  };
}

async function film() {
  const take = arg("take", "open");
  const reduce = args.includes("--reduce");
  for (const v of VIEWS) {
    const b = await phone({ motion: reduce ? "reduce" : "on", watch: true });
    const { page } = b;
    await page.addInitScript(SLOW, K);
    // Through once, so its pictures are the phone's already (a second visit, as nearly every one is).
    await page.goto(BASE + url(v, "since=settled"), { waitUntil: "load", timeout: 180000 });
    await page.locator(READY).waitFor({ timeout: 120000 });
    await page.waitForLoadState("networkidle", { timeout: 9000 }).catch(() => {});
    await page.goto(BASE + url(v, take === "live" ? "since=settled&play=1800&scores=1" : take === "move" || take === "seen" ? "" : "since=replay"), { waitUntil: "commit" });
    // Rolling from the moment there's a page: its first paint is the film's first frame.
    await page.waitForFunction(() => !!document.querySelector("[data-direction], [data-channels]"), null, { timeout: 60000, polling: 10 });
    const name = `${WORLD.stage}-${WHO}-${v}-${take}${TAG}${reduce ? "-reduced" : ""}`;
    const dir = path.resolve(OUT, `.raw-${name}`);
    const cut = await roll(page, dir);
    await TAKES[take](page, v);
    const n = await cut();
    const seen = await b.motion.seen();
    const off = b.motion.offProps(seen).filter((a) => !/nextjs/.test(a.target));
    await b.close();
    execFileSync("python", ["scripts/dev-test/hub-j-film.py", dir, path.join(OUT, `${name}.mp4`), arg("at", "0.1,0.5,0.8,1.2,2.4")], { stdio: "inherit" });
    if (!args.includes("--raw")) fs.rmSync(dir, { recursive: true, force: true });
    console.log(`${name}: ${n} frames, ${seen.length} animations${off.length ? `, OFF THE RULE: ${[...new Set(off.map((a) => `${a.target} ${a.props.join("+")}`))].slice(0, 6).join(" | ")}` : ""}${b.errors.length ? `, errors: ${b.errors.slice(0, 2).join(" | ").slice(0, 300)}` : ""}`);
  }
}

fs.mkdirSync(OUT, { recursive: true });
(args[0] === "film" ? film() : stills()).catch((e) => {
  console.error(e);
  process.exit(1);
});
