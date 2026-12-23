/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// What a link to the front page shows in a text: its headline beside its own posters and two sides' letters, 1200 by 630. Nothing in it goes out of date (no
// season, no "on now"). Drawn from the page's own parts, so it changes when they do.
//
//   node scripts/front/link.js        (after scripts/front/build.js yours) writes .ui-atlas/front2/link.jpg; then scripts/front/live.js pack
const esbuild = require("esbuild");
const fs = require("fs");
const http = require("http");
const path = require("path");
const { open } = require("../dev-test/browser");
const ROOT = path.join(__dirname, "..", "..");
const MADE = path.join(ROOT, ".ui-atlas", "front2");
const read = (...p) => fs.readFileSync(path.join(ROOT, "src", "front2", ...p), "utf8");
const module_ = (f) => {
  const m = { exports: {} };
  new Function("module", "exports", esbuild.buildSync({ entryPoints: [path.join(ROOT, "src", "front2", f)], bundle: true, write: false, format: "cjs", platform: "node" }).outputFiles[0].text)(m, m.exports);
  return m.exports;
};
const SHOWS = ["survivor", "pitt", "loveisland", "dragrace", "severance", "challenge", "bakeoff", "bigbrother", "whitelotus", "hellskitchen", "amazingrace", "taskmaster", "belowdeck", "voice"];

(async () => {
  const { side, lightOf } = module_("kit/marks.js");
  const tile = (l, k) => `<div class="y-tile" style="--b:${lightOf(l, k)}">${side(l, k)}</div>`;
  const cells = SHOWS.map((s) => `<img src="a/${s}.small.webp">`);
  cells.splice(4, 0, tile("nfl", "BUF"));
  cells.splice(10, 0, tile("nba", "BOS"));
  const html = `<!doctype html><style>${read("kit", "kit.css")}${read("kit", "pieces.css")}
    body{width:1200px;height:630px;overflow:hidden;background:#07080d;position:relative}
    main{position:absolute;right:-60px;top:-70px;width:700px;display:grid;grid-template-columns:repeat(4,1fr);gap:14px;transform:rotate(-7deg)}
    main>*{width:100%;aspect-ratio:2/3;object-fit:cover;border-radius:6px}
    main>:nth-child(4n+2){transform:translateY(-46px)}main>:nth-child(4n+4){transform:translateY(-46px)}
    .y-tile{display:grid;place-items:center;background:linear-gradient(158deg,color-mix(in oklab,var(--b) 84%,#fff),color-mix(in oklab,var(--b) 46%,#04060c) 72%)}.y-tile .mark{width:92%}
    i{position:absolute;inset:0;background:linear-gradient(90deg,#07080d 43%,rgba(7,8,13,.72) 54%,transparent 72%)}
    h1{position:absolute;left:52px;top:150px;font-size:128px}.k-mark{position:absolute;left:54px;top:56px;height:46px!important}
    p{position:absolute;left:54px;top:492px;font-size:33px;font-weight:600;color:#e3e8f2}</style>
    <main>${cells.join("")}</main><i></i>${read("kit", "wordmark.html")}<h1 class="cap">Turn<br>any show<br>into a game</h1><p>With friends, whenever you watch. Free.</p>`;
  const site = path.join(MADE, "site", "yours");
  const server = http.createServer((q, r) => (q.url === "/" ? r.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(html) : fs.createReadStream(path.join(site, path.normalize(q.url))).on("error", () => r.writeHead(404).end()).pipe(r)));
  await new Promise((ok) => server.listen(3033, ok));
  const { page, close } = await open({ width: 1200, height: 630, motion: "reduce" });
  try {
    await page.goto("http://localhost:3033/");
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(500);
    await require("sharp")(await page.screenshot()).resize(1200, 630).jpeg({ quality: 82, mozjpeg: true }).toFile(path.join(MADE, "link.jpg"));
    console.log(`link.jpg, ${(fs.statSync(path.join(MADE, "link.jpg")).size / 1024).toFixed(0)} KB`);
  } finally {
    await close();
    server.close();
  }
})();
