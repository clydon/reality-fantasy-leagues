/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: every picture of the salary cap's and Take a sip's drawings (docs/design-round/salary-cap-spec.md, take-a-sip-list-spec.md), from their still pages
// (lab-static.js: no Next server, no database, nobody signed in). Says words over words, what's cut or off the edge, small targets, pictures that didn't come
// and the page's errors. Needs the internet for the font and the athletes' pictures.
//   node scripts/dev-test/games-shots-lab.js <money-lab|sip-lab> [--only=team,buy] [--width=390] [--height=844] [--out=<folder>] [--keep]   --keep: as last bundled
const fs = require("fs");
const path = require("path");
const { open } = require("./browser");
const { overlapsIn } = require("./overlaps");
const name = process.argv[2];
const lab = require("./lab-static")(name);
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const W = Number(arg("width", "390"));
const H = Number(arg("height", W === 412 ? "760" : W === 360 ? "640" : "844"));
const OUT = path.resolve(arg("out", path.join(lab.base, `shots-${W}`)));
const only = arg("only").split(",").filter(Boolean);
/** A third of a name's own [query, width, height] where it isn't a phone stood up. */
const FRAMES = {
  "money-lab": {
    start: "at=start",
    "build-first": "at=build&seen=0&picks=Maggie,Thien An",
    "build-later": "at=build&seen=5&picks=Maggie,Mike",
    "build-full": "at=build&seen=5&picks=Maggie,Mike,Sharonda,Cristian",
    "team-first": "at=team&seen=0",
    team: "at=team&seen=6",
    gone: "at=team&seen=5&open",
    "buy-open": "at=buy&seen=5&open",
    buy: "at=buy&seen=5&open&pick=Mike",
    swap: "at=buy&seen=7&swap=Thien An&pick=Lewis",
    reveal: "at=reveal&seen=7",
    buys: "at=buys&seen=7",
    somebody: "at=somebody&seen=7&who=kim",
    castaway: "at=castaway&seen=7&pick=Mike",
    season: "at=season&seen=7",
    end: "at=season",
    "buys-late": "at=buys&seen=12",
    "swap-own": "at=buy&seen=7&swap=Kristin&pick=Mike",
    tile: "at=tile&seen=6",
    auction: "at=auction",
  },
  "sip-lab": {
    show: "at=list",
    "show-new": "at=list&seed=20&undo",
    sport: "at=list&on=sport",
    story: "at=list&on=story",
    sideways: ["at=sideways", 844, 390],
    "sideways-sport": ["at=sideways&on=sport", 844, 390],
    swap: "at=swap",
    write: "at=swap&typed=Somebody mentions fire",
    picture: ["at=picture", 390, 488],
    "picture-sport": ["at=picture&on=sport", 390, 488],
    door: "at=door",
    watch: "at=watch",
  },
}[name];
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  if (!process.argv.includes("--keep")) await lab.build();
  const s = await lab.serve();
  const b = await open({ width: W, height: H });
  const errors = [];
  b.page.on("pageerror", (e) => errors.push(e.message.slice(0, 300)));
  let found = 0;
  for (const [k, f] of Object.entries(FRAMES)) {
    if (only.length && !only.includes(k)) continue;
    const [q, w, h] = Array.isArray(f) ? f : [f, W, H];
    await b.page.setViewportSize({ width: w, height: h });
    await b.page.goto(`${s.url}?${q}`, { waitUntil: "load" });
    await b.page.locator("[data-lab]").first().waitFor({ timeout: 15000, state: "attached" }).catch(() => {});
    await b.page.evaluate(() => document.fonts.ready);
    await b.page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
    await b.page.waitForTimeout(250);
    await b.page.screenshot({ path: path.join(OUT, `${k}.png`) });
    const tall = await b.page.evaluate(() => document.scrollingElement.scrollHeight);
    fs.rmSync(path.join(OUT, `${k}-whole.png`), { force: true });
    // (As tall as the page, so what stays at the foot of the phone is at the foot of the picture.)
    if (tall > h + 8) {
      await b.page.setViewportSize({ width: w, height: tall });
      await b.page.screenshot({ path: path.join(OUT, `${k}-whole.png`) });
      await b.page.setViewportSize({ width: w, height: h });
    }
    const got = await b.page.evaluate(() => {
      const all = [...document.querySelectorAll("main *")];
      const text = (e) => (e.textContent || e.getAttribute("aria-label") || "").trim().slice(0, 40);
      const word = all.filter((e) => !e.children.length && e.textContent.trim());
      return {
        wide: document.scrollingElement.scrollWidth > innerWidth + 1,
        cut: word.filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === "hidden").map(text),
        off: word.filter((e) => ((r) => r.width && (r.right > innerWidth + 1 || r.left < -1))(e.getBoundingClientRect())).map(text),
        broken: [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src.slice(-40)),
        small: all.filter((e) => e.matches("button:not([role=tab])")).filter((e) => e.getBoundingClientRect().height < 44).map(text),
      };
    });
    const over = await overlapsIn(b.page, Math.max(h, tall));
    const say = [got.wide && "TOO WIDE", got.cut.length && `cut ${got.cut.join("|")}`, got.off.length && `OFF ${got.off.join("|")}`, got.broken.length && `BROKEN ${got.broken.join(" ")}`, got.small.length && `small ${got.small.join("|")}`, over.length && `OVER ${over.map((o) => o.join(" / ")).join("; ")}`].filter(Boolean);
    found += say.length;
    console.log(`${k}: ${tall}px ${say.join("  ")}`);
  }
  if (errors.length) console.log("ERRORS", [...new Set(errors)].join("\n"));
  await b.close();
  await s.close();
  console.log(found || errors.length ? `${found} to look at` : "clean");
  process.exit(errors.length ? 1 : 0);
})();
