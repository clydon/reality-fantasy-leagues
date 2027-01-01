/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: head to head's drawing (docs/design-round/h2h-spec.md; src/new/dev/h2h-lab/), every picture of it, from the still page (lab-static.js: no Next
// server, no database, nobody signed in). Says words over words, what's cut or off the edge, small targets, pictures that didn't come and the page's errors.
//   node scripts/dev-test/h2h-shots.js [--only=before,tie] [--width=390] [--height=844] [--out=<folder>] [--keep]     --keep: the lab as last bundled
const fs = require("fs");
const path = require("path");
const { open } = require("./browser");
const { overlapsIn } = require("./overlaps");
const lab = require("./lab-static")("h2h-lab");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const W = Number(arg("width", "390"));
const H = Number(arg("height", W === 412 ? "760" : "844"));
const OUT = path.resolve(arg("out", path.join(lab.base, `shots-${W}`)));
const only = arg("only").split(",").filter(Boolean);
const FRAMES = {
  tile: "at=tile&ep=6",
  tonight: "at=tonight&ep=6",
  before: "ep=6",
  "before-open": "ep=6&open",
  "before-other": "ep=6&pair=mo:kim",
  "during-row": "at=during&ep=6&phase=during",
  during: "ep=6&phase=during",
  reveal: "at=reveal&ep=6",
  "reveal-lost": "at=reveal&ep=8",
  after: "ep=6&phase=after",
  lost: "ep=8&phase=after",
  tie: "ep=9&phase=after",
  "tie-settled": "ep=9&phase=after&settle",
  "before-tie": "ep=9&settle",
  "tile-after": "at=tile&ep=6&phase=after",
  other: "ep=6&phase=after&pair=mo:kim",
  season: "at=season&ep=6",
  somebody: "at=somebody&ep=10&who=kim",
  middle: "w=five&ep=6",
  "middle-after": "w=five&ep=6&phase=after",
  bye: "w=bye&ep=6",
  "bye-after": "w=bye&ep=6&phase=after",
  playoffs: "at=season&ep=11",
  semifinal: "ep=12&pair=kim:rose",
  "final-after": "ep=13&phase=after&pair=max:kim",
  "not-set": "ep=9&live&notset=max",
  "one-left": "w=short&ep=7",
  "one-left-after": "w=short&ep=7&phase=after",
  waiting: "ep=6&phase=after&waiting=rose",
  two: "w=two&ep=6",
  "two-season": "w=two&at=season&ep=6",
  long: "ep=6&long",
  "long-after": "ep=8&phase=after&long&x=10",
  "long-season": "at=season&ep=10&long&x=10",
};
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  if (!process.argv.includes("--keep")) await lab.build();
  const s = await lab.serve();
  const b = await open({ width: W, height: H });
  const errors = [];
  b.page.on("pageerror", (e) => errors.push(e.message.slice(0, 300)));
  let found = 0;
  for (const [name, q] of Object.entries(FRAMES)) {
    if (only.length && !only.includes(name)) continue;
    await b.page.setViewportSize({ width: W, height: H });
    await b.page.goto(`${s.url}?${q}`, { waitUntil: "load" });
    await b.page.locator("[data-lab]").first().waitFor({ timeout: 15000, state: "attached" }).catch(() => {});
    await b.page.evaluate(() => document.fonts.ready);
    await b.page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
    await b.page.waitForTimeout(250);
    await b.page.screenshot({ path: path.join(OUT, `${name}.png`) });
    const h = await b.page.evaluate(() => document.scrollingElement.scrollHeight);
    fs.rmSync(path.join(OUT, `${name}-whole.png`), { force: true });
    if (h > H + 8) await b.page.screenshot({ path: path.join(OUT, `${name}-whole.png`), fullPage: true });
    const got = await b.page.evaluate(() => {
      const all = [...document.querySelectorAll("main *")];
      const text = (e) => (e.textContent || e.getAttribute("aria-label") || "").trim().slice(0, 40);
      return {
        wide: document.scrollingElement.scrollWidth > innerWidth + 1,
        cut: all.filter((e) => !e.children.length && e.textContent.trim() && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === "hidden").map(text),
        off: all.filter((e) => !e.children.length && e.textContent.trim()).filter((e) => ((r) => r.width && (r.right > innerWidth + 1 || r.left < -1))(e.getBoundingClientRect())).map(text),
        broken: [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src.slice(-40)),
        small: all.filter((e) => e.matches("button:not([role=tab])")).filter((e) => e.getBoundingClientRect().height < 44).map(text),
      };
    });
    const over = await overlapsIn(b.page, Math.max(H, h));
    const say = [got.wide && "TOO WIDE", got.cut.length && `cut ${got.cut.join("|")}`, got.off.length && `OFF ${got.off.join("|")}`, got.broken.length && `BROKEN ${got.broken.join(" ")}`, got.small.length && `small ${got.small.join("|")}`, over.length && `OVER ${over.map((o) => o.join(" / ")).join("; ")}`].filter(Boolean);
    found += say.length;
    console.log(`${name}: ${h}px ${say.join("  ")}`);
  }
  if (errors.length) console.log("ERRORS", [...new Set(errors)].join("\n"));
  await b.close();
  await s.close();
  console.log(found || errors.length ? `${found} to look at` : "clean");
  process.exit(errors.length ? 1 : 0);
})();
