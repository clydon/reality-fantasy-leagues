/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// The front page's parts a state at a time (src/front2/try, and any part with .y-stop places in it): a still of each, in each way it can be; and how many swipes a
// part takes, thrown at it as a thumb throws them. One browser, opened and closed here; the page built and served (scripts/front/build.js try --serve=3035).
//
//   node scripts/front/states.js stills <folder> [part+letter[:states] ...]     games0:0,0.1,0.5  gamesb  sporta  partya  pacec ... (none: all of them)
//        A part gone through a state at a time is swiped through, a still after each swipe; any other, at the shares of the way through it you give.
//   node scripts/front/states.js swipes [--a=1a,3a,4a,5a]                       how many flicks from the top of each part to the next one's
//        --bots             the party as it is till friends' rooms open
//        --plain            each way as the page would be, with no letters in the bar (?plain), for showing beside one another
//        --size=412x826 --port=3035 --page=try --reduce --settle=1900 --sheet=5 --flick=300x170    a flick: so many px of thumb in so many ms
// Writes .ui-atlas/front2/look/<folder>/<part><letter>-<n>.png, and <folder>.jpg, the lot on one sheet. Prints whatever the page complains of.
const { execFileSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { open } = require("../dev-test/browser");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const [what, ...rest] = args.filter((a) => !a.startsWith("--"));
const [width, height] = arg("size", "412x826").split("x").map(Number);
const plain = args.includes("--plain");
const url = (a) => `http://localhost:${arg("port", 3035)}/${arg("page", "try")}/${a ? `?a=${a}${plain ? "&plain" : ""}` : ""}${args.includes("--bots") ? "#see-bots" : ""}`;
const NUMBER = { games: 1, sport: 3, party: 4, pace: 5, wall: 6, made: 7, watch: 8 };
const ALL = ["games0:0,0.03,0.2,0.3,0.5,0.6,0.8,0.98", "gamesa", "gamesb", "gamesc", "sport0:0.02,0.37,0.7,1", "sporta:0.5", "party0:0.1,0.5,0.95", "partya", "partyb", "partyc", "pace0:0.02,0.32,0.53,0.75,1", "pacea", "paceb", "pacec", "paced"];
const PYTHON = path.join(os.homedir(), ".gys", "cuts-venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
const SHEET = `
import glob, sys, os
from PIL import Image
fs = sorted(glob.glob(sys.argv[1] + "/*.png"), key=os.path.getmtime)
w, per = 330, int(sys.argv[2])
ims = [Image.open(f).convert("RGB") for f in fs]
ims = [i.resize((w, round(i.height * w / i.width)), Image.LANCZOS) for i in ims]
h = ims[0].height
s = Image.new("RGB", (min(per, len(ims)) * (w + 8) - 8, -(-len(ims) // per) * (h + 8) - 8), (110, 110, 110))
for n, i in enumerate(ims): s.paste(i, (n % per * (w + 8), n // per * (h + 8)))
s.save(sys.argv[1] + ".jpg", quality=88)
`;

(async () => {
  const { page, close } = await open({ width, height, motion: args.includes("--reduce") ? "reduce" : "on" });
  page.on("pageerror", (e) => console.log(`page: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && console.log(`console: ${m.text()}`));
  try {
    const cdp = await page.context().newCDPSession(page);
    const [far, ms] = arg("flick", "300x170").split("x").map(Number);
    const flick = async () => {
      const [x, y0] = [width * 0.62, height * 0.72];
      const steps = Math.max(4, Math.round(ms / 12));
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: y0 }] });
      const t0 = Date.now();
      for (let i = 1; i <= steps; i++) {
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y0 - (far * i) / steps }] });
        const wait = (ms * i) / steps - (Date.now() - t0);
        if (wait > 1) await page.waitForTimeout(wait);
      }
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      // Till it's come to rest.
      let was = -1;
      for (let still = 0; still < 3; ) {
        await page.waitForTimeout(110);
        const y = await page.evaluate(() => scrollY);
        still = Math.abs(y - was) < 1 ? still + 1 : 0;
        was = y;
      }
      return was;
    };
    if (what === "stills") {
      const dir = path.join(__dirname, "..", "..", ".ui-atlas", "front2", "look", rest[0]);
      fs.rmSync(dir, { recursive: true, force: true });
      fs.mkdirSync(dir, { recursive: true });
      const asks = rest.length > 1 ? rest.slice(1) : ALL;
      await page.goto(url("1a,3a,4a,5a"));
      await page.waitForTimeout(2500);
      const thumb = await page.evaluate(() => matchMedia("(pointer: coarse)").matches && innerWidth < 900);
      for (const ask of asks) {
        const [, part, way, said] = /^([a-z]+)([0abcds])(?::([\d.,]+))?$/.exec(ask);
        // Its own letter, tapped as somebody would: the bar has it once the part's on the screen.
        const there = async () => page.evaluate((p) => { const e = document.querySelector(`[data-part="${p}"]:not([hidden])`); scrollTo(0, e.getBoundingClientRect().top + scrollY + 2); }, part);
        if (plain) {
          await page.goto(url(Object.entries(NUMBER).map(([p, n]) => `${n}${p === part ? way : "a"}`).join(",")));
          await page.waitForTimeout(2300);
        }
        await there();
        await page.waitForTimeout(900);
        if (!plain) await page.click(`.y-pick [data-w="${way}"]`);
        await page.waitForTimeout(300);
        const [states, spots] = await page.evaluate(([p, shares]) => {
          const e = document.querySelector(`[data-part="${p}"]:not([hidden])`);
          const top = e.getBoundingClientRect().top + scrollY;
          return [e.classList.contains("y-held") ? Number(e.style.getPropertyValue("--n")) + 1 : 0, (shares ?? [0.5]).map((q) => top + (e.offsetHeight - innerHeight) * q)];
        }, [part, said ? said.split(",").map(Number) : null]);
        for (let n = 0; n < (states || spots.length); n++) {
          // A thumb swipes from one to the next; with a wheel, they're so far apart.
          if (states && n && thumb) await flick();
          else if (states && n) await page.evaluate(([p, k]) => { const e = document.querySelector(`[data-part="${p}"]:not([hidden])`); scrollTo(0, e.getBoundingClientRect().top + scrollY + (e.offsetHeight - e.querySelector(".pin").offsetHeight) * k); }, [part, n / (states - 1)]);
          else if (states) await there();
          else
            await page.evaluate(async (to) => {
              const from = scrollY;
              for (let i = 1; i <= 12; i++) {
                scrollTo(0, from + ((to - from) * i) / 12);
                await new Promise((r) => requestAnimationFrame(r));
              }
            }, spots[n]);
          await page.waitForTimeout(Number(arg("settle", 1900)));
          await page.screenshot({ path: path.join(dir, `${part}${way}-${n}.png`) });
        }
      }
      execFileSync(PYTHON, ["-c", SHEET, dir, arg("sheet", 8)], { stdio: "inherit" });
    } else {
      for (const a of arg("a", "10,30,40,50 1b,3a,4a,5a").split(" ")) {
        await page.goto(url(a));
        await page.waitForTimeout(2500);
        const parts = await page.evaluate(() => [...document.querySelectorAll("[data-part]")].filter((e) => !e.hidden).map((e) => [e.dataset.part + (e.dataset.v ? "" : ""), e.getBoundingClientRect().top + scrollY, e.offsetHeight]));
        const end = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
        const took = {};
        const landed = [];
        let y = 0;
        for (let i = 0; i < 90 && y < end - 4; i++) {
          // Which part has the most of the screen is the one this swipe was spent on.
          const mid = y + height / 2;
          const at = [...parts].reverse().find((p) => mid >= p[1])?.[0] ?? "hero";
          took[at] = (took[at] ?? 0) + 1;
          const to = await flick();
          landed.push(Math.round(to - y));
          y = to;
        }
        console.log(`${a}: ${landed.length} swipes top to bottom, ${(end / height).toFixed(1)} screens (${far} px of thumb in ${ms} ms)`);
        console.log(`  ${parts.map(([p, , h]) => `${p} ${took[p] ?? 0} (${(h / height).toFixed(2)})`).join(", ")}`);
        console.log(`  each went: ${landed.join(" ")}`);
      }
    }
  } finally {
    await close();
  }
})();
