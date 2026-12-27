// Dev-only: two phones (or three) side by side in one room, for real: the built page (scripts/play/build.js --rooms=http://localhost:8787), this PC's own rooms
// (room-stage.js) and the game that comes with the page, on the real clock. ESPN's scores are turned away (its pictures aren't), so nothing of it changes from one run to the next.
//
//   node scripts/dev-test/two-phones.js [--out=.ui-atlas/stories/rooms] [--only=drive] [--width=390] [--height=844] [--port=8787]
//
// The films (<name>.webm, and its first frame): drive: Sam starts a room, Mo types the letters, they talk, Sam starts it, and they play till the
// second question's settled. Stills of both on the way (<name>-<step>.png). Also required by other scripts:
// trivia: Sam's lobby with Mo and Bea on phones and Dee off the screen; three questions, Mo slow every time; then it starts, somebody in a crown.
// Its numbers are ESPN's own, today's.
//   const { twoPhones } = require("./two-phones");  const t = await twoPhones({ names: ["Sam", "Mo"] });  t.a, t.b (Playwright frames), t.page, t.close()
// Prints console errors. Reads and writes nothing of the app's.
const fs = require("fs");
const path = require("path");
const { open } = require("./browser");
const { film } = require("./film");
const { rooms } = require("./room-stage");
const { serve } = require("../play/serve");

const ROOT = path.join(__dirname, "..", "..");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;

/** Two phones in one window: the same page at two addresses, so each has its own storage. */
async function twoPhones({ width = 390, height = 844, port = 8787, dir = path.join(ROOT, ".play"), espn = null, names = ["a", "b"] } = {}) {
  const site = await serve({ port: 0, dir, rooms: true });
  const base = new URL(site.url).port;
  const at = [`http://localhost:${base}`, `http://127.0.0.1:${base}`, `http://three.localhost:${base}`].slice(0, names.length);
  const r = await rooms({ port, sites: at });
  const gap = 24;
  const o = await open({ width: (width + gap) * names.length + gap, height: height + gap * 2 });
  const { page, errors } = o;
  await page.context().route(/site(\.web)?\.api\.espn\.com|a\.espncdn\.com/, async (route) => {
    const url = route.request().url();
    if (/a\.espncdn\.com/.test(url)) return route.continue();
    // Asked from here: ESPN turns away a browser that says it's automatic.
    if (/athletes\/statistics/.test(url)) return fetch(url).then(async (r) => route.fulfill({ status: r.status, headers: { "access-control-allow-origin": "*", "content-type": "application/json" }, body: await r.text() }));
    return espn ? espn(route) : route.abort();
  });
  const phone = (n, i) => `<iframe name="${n}" src="${at[i]}/play" style="width:${width}px;height:${height}px;border:0;border-radius:18px;background:#06080c;box-shadow:0 0 0 1.5px #39435a"></iframe>`;
  await page.setContent(`<body style="margin:0;background:#151a24;display:flex;gap:${gap}px;padding:${gap}px">${names.map(phone).join("")}</body>`);
  const frames = names.map((n) => page.frame({ name: n }));
  const [a, b, c] = frames;
  for (const f of frames) {
    await f.waitForSelector("[data-door]");
    await dress(f);
  }
  function dress(f) {
    return f.evaluate(() => {
      const t = document.createElement("i");
      t.style.cssText = "position:fixed;left:-26px;top:-26px;width:52px;height:52px;border-radius:50%;background:rgba(255,255,255,.26);box-shadow:0 0 0 1.5px rgba(255,255,255,.6),0 2px 10px rgba(0,0,0,.4);z-index:99999;pointer-events:none;opacity:0;transition:opacity .16s,transform .3s cubic-bezier(.3,0,.2,1)";
      document.body.appendChild(t);
      window.__thumb = (x, y, down) => ((t.style.transform = `translate(${x}px,${y}px) scale(${down ? 0.82 : 1})`), (t.style.opacity = x < 0 ? 0 : 1));
    });
  }
  const wait = (ms) => page.waitForTimeout(ms);
  return {
    dress,
    page,
    a,
    b,
    c,
    r,
    errors,
    wait,
    at,
    /** A thumb to it, a beat, the tap, and away. */
    tap: async (f, sel, { beat = 330 } = {}) => {
      const e = f.locator(sel).first();
      await e.waitFor({ state: "visible", timeout: 20_000 });
      const [x, y] = await e.evaluate((el) => ((q) => [q.x + q.width / 2 + 5, q.y + q.height / 2 + 6])(el.getBoundingClientRect()));
      await f.evaluate(([x, y]) => window.__thumb(x, y, false), [x, y]);
      await wait(beat);
      await f.evaluate(([x, y]) => window.__thumb(x, y, true), [x, y]);
      await e.evaluate((el) => (el.matches("input") ? el.focus() : el.click()));
      await wait(110);
      await f.evaluate(([x, y]) => (window.__thumb(x, y, false), setTimeout(() => window.__thumb(-60, -60), 260)), [x, y]);
    },
    /** Typed as a thumb types it. */
    type: async (f, sel, text, each = 95) => {
      const e = f.locator(sel).first();
      for (let i = 1; i <= text.length; i++) {
        await e.fill(text.slice(0, i));
        await wait(each);
      }
    },
    shot: (f, file) => page.locator(`iframe[name="${f.name()}"]`).screenshot({ path: file }),
    close: async () => {
      await o.close();
      await site.close();
      await r.close();
    },
  };
}

const FILMS = {
  trivia: async (t, still) => {
    const { a, b, c, tap, wait } = t;
    const who = new Map([[a, [3, "Sam"]], [b, [8, "Mo"]], [c, [12, "Bea"]]]);
    // Side by side the pages have no storage of their own: they're dressed as a person would do it, where the page asks who they are.
    const dress = async (f) => {
      const [colour, name] = who.get(f);
      await f.locator("[data-name]").fill(name);
      await f.locator("[data-me]").evaluate((e) => e.click());
      await f.locator('[data-turn="base1"]').evaluate((e) => e.click());
      await f.locator("[data-colour]").nth(colour).evaluate((e) => e.click());
      await f.locator("[data-face-done]").evaluate((e) => e.click());
    };
    const into = async (f, code) => {
      await f.locator("[data-code-box]").fill(code);
      await f.waitForSelector('[data-door="found"]');
      await dress(f);
      await f.locator('[data-bar="join"]').evaluate((e) => e.click());
      await f.waitForSelector("[data-lobby]");
    };
    await a.locator('[data-bar="start-one"]').evaluate((e) => e.click());
    await a.waitForSelector('[data-page="who"]');
    await dress(a);
    await a.locator('[data-bar="who-go"]').evaluate((e) => e.click());
    await a.waitForSelector("[data-watching]");
    await tap(a, "[data-watching]");
    await a.waitForSelector("[data-lobby]");
    const code = await a.locator("[data-letters]").getAttribute("data-letters");
    await into(b, code);
    await into(c, code);
    const { Phone } = require("./room-stage");
    const dee = await new Phone(t.r, { ip: "10.9.0.4", name: "Dee", animal: "cat", colour: "#f2804b" }).join(code);
    for (let k = 0; k < 4; k++) {
      await a.waitForSelector('[data-trivia="ask"]', { timeout: 30_000 });
      await wait(900);
      const n = dee.s.quiz.k;
      if (!k) await still("ask", a);
      await tap(c, `[data-answer="${k % 2}"]`, { beat: 200 });
      dee.send({ k: "t", n, a: k === 1 ? 0 : 1 });
      await wait(700);
      await tap(a, `[data-answer="${k % 2}"]`, { beat: 200 });
      await wait(2600);
      if (!k) await still("waiting", a);
      if (k === 1) dee.send({ k: "say", x: "Every single time, Mo" });
      await wait(k ? 2200 : 2900);
      await tap(b, `[data-answer="${(k + 1) % 2}"]`, { beat: 200 });
      await a.waitForSelector('[data-trivia="run"]', { timeout: 15_000 });
      await wait(1500);
      if (!k) await still("run", c);
      await a.waitForSelector('[data-trivia="over"]', { timeout: 15_000 });
      await wait(700);
      await still(`over-${k}`, k % 2 ? b : a);
      await wait(1500);
    }
    await a.waitForSelector('[data-trivia="ask"]', { timeout: 30_000 });
    await wait(1200);
    await still("crown", a);
    await tap(a, '[data-bar="start"]');
    await a.waitForSelector('[data-play="ask"]', { timeout: 30_000 });
    await wait(1600);
    await tap(c, "[data-you-bar]");
    await wait(1800);
    await still("table", c);
  },
  drive: async (t, still) => {
    const { a, b, tap, type, wait } = t;
    await wait(700);
    await still("door", b);
    await tap(a, '[data-bar="start-one"]');
    await a.waitForSelector('[data-page="who"]');
    await a.locator("[data-name]").fill("Sam");
    await tap(a, '[data-bar="who-go"]');
    await a.waitForSelector("[data-watching]");
    await wait(900);
    await still("start", a);
    await tap(a, "[data-watching]");
    await a.waitForSelector("[data-lobby]");
    await wait(900);
    const code = await a.locator("[data-letters]").getAttribute("data-letters");
    await tap(b, "[data-code-box]");
    await type(b, "[data-code-box]", code.toLowerCase(), 260);
    await b.waitForSelector('[data-door="found"]');
    await b.locator("[data-name]").fill("Mo");
    await wait(900);
    await still("found", b);
    await tap(b, '[data-bar="join"]');
    await b.waitForSelector("[data-lobby]");
    await wait(1200);
    await tap(b, '[data-tap="Sam"]');
    await wait(900);
    await tap(b, "[data-say]");
    await type(b, "[data-say]", "Got pizza. Start it", 45);
    await tap(b, "[data-send]");
    await wait(1100);
    await still("lobby", a);
    await still("lobby-guest", b);
    await wait(800);
    await tap(a, '[data-bar="start"]');
    await a.waitForSelector('[data-play="ask"]', { timeout: 30_000 });
    await wait(1500);
    await still("ask", a);
    await tap(a, "[data-mid-answer]");
    await wait(1200);
    await still("waiting", a);
    await tap(b, "[data-mid-answer] >> nth=1");
    await a.waitForSelector('[data-phase="closed"]', { timeout: 10_000 });
    await wait(900);
    await still("closed", b);
    await wait(3600);
    await tap(b, "[data-say]");
    await type(b, "[data-say]", "They never run it here", 45);
    await tap(b, "[data-send]");
    await wait(1500);
    await tap(a, "[data-hurry]");
    await a.waitForSelector('[data-play="ask"], [data-play="result"]', { timeout: 30_000 });
    for (let i = 0; i < 3; i++) {
      const s = await a.waitForSelector('[data-play="ask"], [data-play="result"]', { timeout: 60_000 }).then((e) => e.getAttribute("data-play"));
      if (s === "result") {
        await wait(1200);
        await still("result", a);
        await wait(3600);
        break;
      }
      await wait(1300);
      await tap(b, "[data-mid-answer]");
      await wait(500);
      await tap(a, "[data-mid-answer] >> nth=1");
      await a.waitForSelector('[data-phase="closed"]', { timeout: 10_000 });
      await wait(4200);
      if (await a.locator("[data-hurry]:not([disabled])").count()) await tap(a, "[data-hurry]");
    }
    await tap(b, "[data-you-bar]");
    await wait(1500);
    await still("table", b);
    await wait(900);
  },
};

if (require.main === module)
  (async () => {
    const OUT = path.resolve(arg("out", path.join(ROOT, ".ui-atlas/stories/rooms")));
    fs.mkdirSync(OUT, { recursive: true });
    for (const name of arg("only", Object.keys(FILMS).join()).split(",")) {
      const t = await twoPhones({ names: name === "trivia" ? ["a", "b", "c"] : ["a", "b"], width: Number(arg("width", "390")), height: Number(arg("height", "844")), port: Number(arg("port", "8787")) });
      try {
        const f = process.argv.includes("--stills") ? null : await film(t.page);
        await FILMS[name](t, (step, phone) => t.shot(phone, path.join(OUT, `${name}-${step}.png`)));
        if (f) await f.cut(path.join(OUT, `${name}.webm`), { from: 260, ...(name === "trivia" && { fps: 30, crf: 35 }) });
        console.log(name, f ? `${f.frames.length} frames` : "stills");
      } catch (e) {
        await t.shot(t.a, path.join(OUT, `${name}-failed-a.png`));
        await t.shot(t.b, path.join(OUT, `${name}-failed-b.png`));
        throw e;
      } finally {
        if (t.errors.length) console.log("errors:", [...new Set(t.errors)].filter((e) => !/ERR_FAILED|autofocusing/.test(e)).join("\n   "));
        await t.close();
      }
    }
  })().catch((e) => {
    console.error(e);
    process.exit(1);
  });
module.exports = { twoPhones };
