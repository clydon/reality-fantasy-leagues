/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: a phone somebody who has never seen the app can be handed (a cold walk, docs/HUMAN-WALKTHROUGH-DESIGN.md): it takes a tap at a
// point, a swipe, typing and the phone's Back, and gives a picture back after each, nothing else. No selectors, no words of the page, so
// whoever walks it (a person at a terminal, or an agent told only what they want) finds things as a person would: by looking.
//
//   node scripts/dev-test/cold-walk.js serve --port=4801 --user=zt_hi_casey --out=<dir> [--width=390 --height=844] [--clock=<clock.json>]
//        [--path=/home]     opens the app signed in and waits (leave it running); every picture lands in <dir> as 001.png, 002.png, ...
//   node scripts/dev-test/cold-walk.js tap <x> <y> --port=4801          points are the phone's own (0 to 390 across, 0 to 844 down)
//   node scripts/dev-test/cold-walk.js swipe up|down|left|right [y] --port=4801     up: further down the page (y: where, for a row slid sideways)
//   node scripts/dev-test/cold-walk.js type "<words>" | back | look | home | mark "<what I'm after>" | stop
//
// Each answer is the picture's path and the count so far; `mark` starts a new task's count, and <dir>/log.json keeps every move, its task
// and its picture (what a story or a tally reads). Needs the app at BASE and a zt_ account (it refuses any other); local only.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const http = require("http");

const words = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const PORT = Number(arg("port", "4801"));

async function serve() {
  const { open, BASE } = require("./browser");
  if (!/localhost|127\.0\.0\.1/.test(BASE)) throw new Error("cold-walk runs against a local app only");
  const user = arg("user", "");
  if (!/^zt_/.test(user)) throw new Error("--user=zt_<someone>");
  const out = path.resolve(arg("out", ".ui-atlas/cold-walk"));
  fs.mkdirSync(out, { recursive: true });
  const width = Number(arg("width", "390")), height = Number(arg("height", "844"));
  const { page, quiet, close } = await open({ user, pass: arg("pass", "zt-pass-12345"), width, height, keep: true });
  const file = arg("clock", "");
  if (file) {
    const { at, set } = JSON.parse(fs.readFileSync(file, "utf8"));
    if (at) await page.clock.setFixedTime(Date.parse(at) + (Date.now() - set));
  }
  const log = [];
  let n = 0, task = "start", moves = 0;
  const settle = async () => {
    await page.waitForTimeout(500);
    await quiet(300, 9000);
    await page.waitForTimeout(500);
  };
  const shot = async (did) => {
    const pic = path.join(out, `${String(++n).padStart(3, "0")}.png`);
    await page.screenshot({ path: pic, scale: "css" });
    log.push({ task, did, moves, pic: path.basename(pic), url: page.url().replace(BASE, "") });
    fs.writeFileSync(path.join(out, "log.json"), JSON.stringify(log, null, 1));
    return `${pic}   (${moves} ${moves === 1 ? "move" : "moves"} into: ${task})`;
  };
  const home = async () => {
    await page.goto(`${BASE}${arg("path", "/home")}`, { waitUntil: "load", timeout: 240000 });
    await quiet(700, 25000);
    await page.waitForTimeout(900);
  };
  await home();
  console.log(await shot("opened"));
  const cdp = await page.context().newCDPSession(page);
  const does = {
    tap: async (x, y) => {
      moves++;
      await page.touchscreen.tap(Number(x), Number(y));
      await settle();
      return shot(`tap ${x},${y}`);
    },
    swipe: async (dir, at) => {
      moves++;
      const y = Number(at ?? height / 2), far = 0.62;
      const to = { up: [width / 2, height * 0.8, 0, -height * far], down: [width / 2, height * 0.25, 0, height * far], left: [width * 0.85, y, -width * far, 0], right: [width * 0.15, y, width * far, 0] }[dir];
      if (!to) return "swipe up|down|left|right";
// A finger, move by move (Input.synthesizeScrollGesture moved nothing on a page whose clock is held).
      const [x0, y0, dx, dy] = to, steps = 14;
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x0, y: y0 }] });
      for (let i = 1; i <= steps; i++) {
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x0 + (dx * i) / steps, y: y0 + (dy * i) / steps }] });
        await page.waitForTimeout(16);
      }
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await settle();
      return shot(`swipe ${dir}`);
    },
    type: async (...t) => {
      moves++;
      await page.keyboard.type(t.join(" "));
      await settle();
      return shot(`type ${t.join(" ")}`);
    },
    back: async () => {
      moves++;
      await page.goBack().catch(() => {});
      await settle();
      return shot("back");
    },
    look: () => shot("look"),
    home: async () => (await home(), shot("opened the app again")),
    mark: async (...t) => ((task = t.join(" ")), (moves = 0), await home(), shot("start")),
    stop: async () => {
      setTimeout(async () => (await close(), process.exit(0)), 200);
      return `${n} pictures, ${path.join(out, "log.json")}`;
    },
  };
  let turn = Promise.resolve();
  http
    .createServer((req, res) => {
      let body = "";
      req.on("data", (d) => (body += d));
      req.on("end", () => {
        turn = turn.then(async () => {
          const [k, ...rest] = JSON.parse(body);
          try {
            res.end(String(does[k] ? await does[k](...rest) : `no such move: ${k}`));
          } catch (e) {
            res.end(`that didn't work: ${String(e).split("\n")[0]}`);
          }
        });
      });
    })
    .listen(PORT, "127.0.0.1");
}

if (words[0] === "serve") serve().catch((e) => (console.error(e), process.exit(1)));
else {
  const req = http.request({ host: "127.0.0.1", port: PORT, method: "POST" }, (res) => {
    let s = "";
    res.on("data", (d) => (s += d));
    res.on("end", () => console.log(s));
  });
  req.on("error", () => (console.log(`nobody's serving on ${PORT}`), process.exit(1)));
  req.end(JSON.stringify(words));
}
