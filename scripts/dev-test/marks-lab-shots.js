// Dev-only: the team marks round's pictures (src/new/dev/marks-lab): the lab drawn to plain HTML by React itself and photographed at 412 wide. No server, no database, no styles to compile: about five seconds.
//
//   node scripts/dev-test/marks-lab-shots.js --out=<folder> [<name>=<query> ...]
//       with no names: letters, marks, cards and cards-2. A name and its query takes any other: all-cut="f=all&way=cut"
//
// The frames are ?f= in the lab: letters, marks, cards (&way=patch|cut|block &family=split|plate), all (every team of the four leagues, &way=). Pictures go outside the repo.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const fs = require("fs");
const path = require("path");
const { open } = require("./browser");
const root = path.join(__dirname, "..", "..");
const args = process.argv.slice(2);
const out = (args.find((a) => a.startsWith("--out=")) || "").slice(6);
const asked = args.filter((a) => !a.startsWith("--")).map((a) => [a.slice(0, a.indexOf("=")), a.slice(a.indexOf("=") + 1)]);
const FRAMES = asked.length ? asked : [["letters", "f=letters"], ["marks", "f=marks"], ["cards", "f=cards&way=patch&family=split"], ["cards-2", "f=cards&way=block&family=plate"]];

(async () => {
  if (!out) throw new Error("--out=<folder> says where the pictures go");
  fs.mkdirSync(out, { recursive: true });
  const built = await require("esbuild").build({
    stdin: { contents: `export { Lab } from "@/new/dev/marks-lab/lab"; export { renderToStaticMarkup as html } from "react-dom/server"; export { createElement as el } from "react";`, loader: "tsx", resolveDir: root },
    bundle: true, write: false, platform: "node", format: "cjs", jsx: "automatic", alias: { "@": path.join(root, "src") }, logLevel: "error",
  });
  const m = { exports: {} };
  new Function("module", "exports", "require", built.outputFiles[0].text)(m, m.exports, require);
  const face = (f, more) => `@font-face{font-family:Archivo;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(root, "src/play/fonts", f)).toString("base64")}) format("woff2");font-weight:400 900;${more}}`;
  const css = `${face("archivo.woff2", "font-stretch:62% 100%;")}${face("archivo-italic.woff2", "font-stretch:62% 125%;font-style:italic;")}*{box-sizing:border-box}body{margin:0;background:#0b0e15}`;
  const { page, errors, close } = await open({ width: 412, height: 760 });
  try {
    for (const [name, query] of FRAMES) {
      const q = Object.fromEntries(new URLSearchParams(query));
      await page.setViewportSize({ width: q.f === "all" ? 900 : 412, height: 760 });
      await page.setContent(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style>${m.exports.html(m.exports.el(m.exports.Lab, { q }))}`);
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: path.join(out, `${name}.png`), fullPage: true });
      console.log(`${name}.png`);
    }
    if (errors.length) console.log("the page's own errors:", errors);
  } finally {
    await close();
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
