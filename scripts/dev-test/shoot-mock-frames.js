// Dev-only: renders a framed static mock (one shot per frame; shoot-mock.js shoots a single-view mock) for a screenshot story. A mock is one HTML file whose frames are `<section class="screen
// ... data-frame=id>` shown one at a time by `?f=<id>`, with their ids in `window.FRAMES` (.impeccable/mocks/spoiler-shield/index.html
// is one). Each frame is shot at the width (390 by default, 844 tall, 2x) and checked for words lying on other words (OVERLAP lines,
// as story-situations.js reports them for real renders). No server or database.
//
//   node scripts/dev-test/shoot-mock-frames.js <mock.html> <out dir> [--width=390] [--only=id,id]
const path = require("path");
const fs = require("fs");
const { pathToFileURL } = require("url");
const { launch } = require("./browser");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const [file, out] = args.filter((a) => !a.startsWith("--"));
if (!file || !out) throw new Error("usage: shoot-mock-frames.js <mock.html> <out dir>");
const W = Number(arg("width", "390"));
const ONLY = arg("only", "") ? arg("only", "").split(",") : null;

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await launch();
  const p = await b.newPage({ viewport: { width: W, height: 844 }, deviceScaleFactor: 2 });
  const url = pathToFileURL(path.resolve(file)).href;
  await p.goto(url, { waitUntil: "load" });
  const ids = (await p.evaluate(() => window.FRAMES)) || [];
  for (const id of ids) {
    if (ONLY && !ONLY.includes(id)) continue;
    await p.goto(`${url}?f=${id}`, { waitUntil: "load" });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(250);
    const overlaps = await p.evaluate(() => {
      const leaves = [...document.querySelectorAll(".screen.on *")].filter((e) => e.children.length === 0 && e.textContent.trim() && e.getBoundingClientRect().width);
      const hits = [];
      for (let i = 0; i < leaves.length; i++)
        for (let j = i + 1; j < leaves.length; j++) {
          const a = leaves[i].getBoundingClientRect();
          const c = leaves[j].getBoundingClientRect();
          if (a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1) hits.push(`${leaves[i].textContent.trim().slice(0, 24)} / ${leaves[j].textContent.trim().slice(0, 24)}`);
        }
      return hits;
    });
    await p.screenshot({ path: path.join(out, `${id}.png`) });
    console.log(`${id}${overlaps.length ? `  OVERLAP ${overlaps.slice(0, 4).join(" | ")}` : ""}`);
  }
  await b.close();
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
