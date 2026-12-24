/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// A page's parts, each at the share of the way through it you ask for, on one sheet (scripts/front/build.js --serve=3033 running). One browser, opened and
// closed here.
//
//   node scripts/front/look.js <sheet's name> <page, with its #> <selector>@<share>[,<share>][@<what to tap once there>] ...
//        --size=390x844     the screen
//        --each=330 --per=6 how wide each frame is on the sheet, and how many across
//        --reduce           as somebody who asks for less motion sees it
//        --settle=700 --tapped=900   how long it has there, and after the tap
//        --port=3033        where it's served
// Writes .ui-atlas/front2/look/<name>.jpg, and the frames in a folder beside it. Prints whatever the page complains of.
const { execFileSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { open } = require("../dev-test/browser");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const [name, url, ...asks] = args.filter((a) => !a.startsWith("--"));
const [width, height] = arg("size", "390x844").split("x").map(Number);
const dir = path.join(__dirname, "..", "..", ".ui-atlas", "front2", "look", name);
const PYTHON = path.join(os.homedir(), ".gys", "cuts-venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
const SHEET = `
import glob, sys
from PIL import Image
ims = [Image.open(f).convert("RGB") for f in sorted(glob.glob(sys.argv[1] + "/*.png"))]
w, per = int(sys.argv[2]), int(sys.argv[3])
ims = [i.resize((w, round(i.height * w / i.width)), Image.LANCZOS) for i in ims]
h = ims[0].height
s = Image.new("RGB", (min(per, len(ims)) * (w + 8) - 8, -(-len(ims) // per) * (h + 8) - 8), (110, 110, 110))
for n, i in enumerate(ims): s.paste(i, (n % per * (w + 8), n // per * (h + 8)))
s.save(sys.argv[1] + ".jpg", quality=88)
`;

(async () => {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const { page, close } = await open({ width, height, motion: args.includes("--reduce") ? "reduce" : "on" });
  try {
    page.on("pageerror", (e) => console.log(`page: ${e.message}`));
    page.on("console", (m) => m.type() === "error" && console.log(`console: ${m.text()}`));
    await page.goto(`http://localhost:${arg("port", 3033)}/${url}`);
    await page.waitForTimeout(1500);
    let n = 10;
    for (const ask of asks) {
      const [sel, shares, tap] = ask.split("@");
      for (const share of shares.split(",")) {
        await page.evaluate(
          async ([s, p]) => {
            const b = document.querySelector(s).getBoundingClientRect();
            const [from, to] = [scrollY, b.top + scrollY + (b.height - innerHeight) * p];
            for (let i = 1; i <= 10; i++) {
              scrollTo(0, from + ((to - from) * i) / 10);
              await new Promise((r) => requestAnimationFrame(r));
            }
          },
          [sel, Number(share)]
        );
        await page.waitForTimeout(Number(arg("settle", 700)));
        if (tap) {
          await page.click(tap);
          await page.waitForTimeout(Number(arg("tapped", 900)));
        }
        await page.screenshot({ path: path.join(dir, `${n++}.png`) });
      }
    }
    execFileSync(PYTHON, ["-c", SHEET, dir, arg("each", 330), arg("per", 6)], { stdio: "inherit" });
  } finally {
    await close();
  }
})();
