/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Any page scrolled as a thumb would, its frames laid side by side on one sheet: to study somebody's page, or to look at one of ours whole.
// Needs no server of its own; one browser, opened and closed here. Signed out, nothing pressed.
//
//   node scripts/dev-test/scroll-sheet.js --out=<folder> <name>=<url> [<name>=<url> ...]
//        --width=390 --height=844   the screen
//        --frames=12                how many, evenly down the page (--step=600 for one every 600 px instead)
//        --wait=1200                how long the first screen has, in ms; --settle=700 each one after
//        --reduce                   as somebody who asks for less motion sees it
//        --pages=<selector>         the page scrolls inside this element, not the window
// Writes <out>/<name>-<width>.jpg, and <name>-<width>/NN.png beside it. PYTHON as show-cuts.js has it (pillow puts the sheet together).
const { execFileSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { open } = require("./browser");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const VENV = path.join(os.homedir(), ".gys", "cuts-venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
const PYTHON = process.env.PYTHON || (fs.existsSync(VENV) ? VENV : "python");
const [width, height, frames, step] = ["width", "height", "frames", "step"].map((k) => Number(arg(k, { width: 390, height: 844, frames: 12, step: 0 }[k])));
const out = arg("out", ".ui-atlas/sheets");
const SHEET = `
import glob, sys
from PIL import Image
fs = sorted(glob.glob(sys.argv[1] + "/*.png")); per = int(sys.argv[3]); w = int(sys.argv[4])
ims = [Image.open(f).convert("RGB") for f in fs]
ims = [i.resize((w, round(i.height * w / i.width)), Image.LANCZOS) for i in ims]
h = max(i.height for i in ims); rows = -(-len(ims) // per)
s = Image.new("RGB", (per * (w + 10) - 10, rows * (h + 10) - 10), (90, 90, 90))
for n, i in enumerate(ims): s.paste(i, ((n % per) * (w + 10), (n // per) * (h + 10)))
s.save(sys.argv[2], quality=86)
`;

(async () => {
  for (const one of args.filter((a) => !a.startsWith("--"))) {
    const at = one.indexOf("=");
    const [name, url] = [one.slice(0, at), one.slice(at + 1)];
    const dir = path.join(out, `${name}-${width}`);
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    const { page, close } = await open({ width, height, motion: args.includes("--reduce") ? "reduce" : "on" });
    try {
      page.on("pageerror", (e) => url.includes("localhost") && console.log(`${name}: ${e.message}`));
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
      await page.waitForTimeout(Number(arg("wait", 1200)));
      const box = arg("pages", "");
      const tall = await page.evaluate((b) => (b ? document.querySelector(b).scrollHeight : document.documentElement.scrollHeight), box);
      const n = step ? Math.min(60, Math.ceil((tall - height) / step) + 1) : frames;
      for (let i = 0; i < n; i++) {
        const to = n < 2 ? 0 : Math.round(((tall - height) * i) / (n - 1));
        // By steps, as a thumb goes, so whatever follows the scroll has it.
        await page.evaluate(
          async ([y, b]) => {
            const el = b ? document.querySelector(b) : document.scrollingElement;
            const from = el.scrollTop;
            for (let k = 1; k <= 12; k++) (el.scrollTo({ top: from + ((y - from) * k) / 12, behavior: "instant" }), await new Promise((r) => requestAnimationFrame(r)));
          },
          [to, box]
        );
        await page.waitForTimeout(Number(arg("settle", 700)));
        await page.screenshot({ path: path.join(dir, `${String(i).padStart(2, "0")}.png`) });
      }
      const wide = width > 700;
      execFileSync(PYTHON, ["-c", SHEET, dir, path.join(out, `${name}-${width}.jpg`), wide ? "3" : "6", wide ? "640" : "320"], { stdio: "inherit" });
      console.log(`${name}: ${tall} px tall, ${n} frames`);
    } catch (e) {
      console.log(`${name}: ${e.message.split("\n")[0]}`);
    } finally {
      await close();
    }
  }
})();
