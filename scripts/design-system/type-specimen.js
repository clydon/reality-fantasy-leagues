// The type scale's specimen (docs/PLAN-design-system.md, step 2): the same real page at phone size shot once per option of a
// decision, each option a style laid over the page (a role's class, or the hand-typed sizes it would replace), so the user sees a
// choice instead of reading it. Options change only what's shot; the code is untouched.
//
//   node scripts/design-system/type-specimen.js [--spec=<file.json>] [--only=sub,small] [--out=.ui-atlas/specimen] [--who=alex]
//        [--world=.ui-atlas/game-types/world.json] [--width=390]
//
// A spec is [{ id, title, page: "home" | "tonight" | "W1" (a game of the world) | a path, tap?: a selector to open first,
// scroll?: a selector to bring to the top, options: [{ id, label, css }] }]; without --spec the named-styles round's decisions below
// are shot. Writes <out>/<decision>-<option>.jpg and <out>/specimen.json. Needs game-types-world.js up and the app at BASE. Reads only.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");
const { open } = require("../dev-test/browser");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const OUT = arg("out", path.join(".ui-atlas", "specimen"));
const WORLD = JSON.parse(fs.readFileSync(arg("world", path.join(".ui-atlas", "game-types", "world.json")), "utf8"));
const W = Number(arg("width", "390"));

// Hand-typed sizes by value, as a selector (a class name with brackets can't be written as .text-[13px]).
const hand = (...px) => px.map((v) => `[class~="text-[${v}px]"]`).join(",");
const muted = (sel) => sel.split(",").map((s) => `${s}.text-muted-foreground`).join(",");
const SMALL = `.type-small,${muted(`${hand(12.5, 13.5)},.text-detail,.text-body-small`)}`;
const ROWNAME = `.type-row,${["font-semibold", "font-bold"].flatMap((w) => [`.text-row.${w}`, `.text-body.${w}`, `${hand(15.5)}.${w}`]).join(",")}`;
const DECISIONS = [
  { id: "sub", title: "The subtitle: the line under a title", page: "W1", options: [
    { id: "today", label: "Today: 14.5px under the game's name, 13px under a card's title", css: "" },
    { id: "13", label: "Every subtitle 13px", css: ".type-sub{font-size:13px!important}" },
    { id: "14", label: "Every subtitle 14px", css: ".type-sub{font-size:14px!important}" },
  ] },
  { id: "small", title: "The small muted line: 12.5, 13, 13.5 and 14px today", page: "tonight", scroll: "[data-game-card], [data-tonight-games]", options: [
    { id: "today", label: "Today: four sizes", css: "" },
    { id: "13", label: "One size: 13px", css: `${SMALL}{font-size:13px!important}` },
    { id: "14", label: "One size: 14px", css: `${SMALL}{font-size:14px!important}` },
  ] },
  { id: "row", title: "A row's name: 15px or 16px", page: "W1", tab: "standings", options: [
    { id: "today", label: "Today: 15 and 16px", css: "" },
    { id: "15", label: "Every row's name 15px", css: `${ROWNAME}{font-size:15px!important}` },
    { id: "16", label: "Every row's name 16px", css: `${ROWNAME}{font-size:16px!important}` },
  ] },
  { id: "sheet", title: "Caps in a sheet: upright (today) or italic like the page's", page: "W1", tap: "[data-game-menu-open]", options: [
    { id: "today", label: "Today: a sheet's title and heads upright 800", css: "" },
    { id: "italic", label: "Italic 900, as on a page", css: "[role=dialog] .type-sheet-title,[role=dialog] h2.type-section,[role=dialog] h2.type-caption{font-style:italic!important;font-weight:900!important}" },
  ] },
  { id: "bar", title: "The bar title: 20px (today) or 22px (DESIGN.md)", page: "W1", scroll: "[data-league-tab-button]", options: [
    { id: "20", label: "Today: 20px", css: "" },
    { id: "22", label: "22px", css: ".type-bar-title{font-size:22px!important}" },
  ] },
];

(async () => {
  const spec = arg("spec") ? JSON.parse(fs.readFileSync(arg("spec"), "utf8")) : DECISIONS;
  const only = arg("only", "") ? arg("only").split(",") : null;
  fs.mkdirSync(OUT, { recursive: true });
  const who = arg("who", "alex");
  const { page, close } = await open({ user: `zt_nd_${who}`, pass: WORLD.password || "zt-pass-12345", width: W, height: 844, motion: "off" });
  const shots = [];
  try {
    for (const d of spec.filter((x) => !only || only.includes(x.id))) {
      const url = WORLD.urls.game?.[d.page] || WORLD.urls[d.page] || d.page;
      for (const o of d.options) {
        await page.goto(new URL(url, process.env.BASE || "http://localhost:3000").href, { waitUntil: "networkidle" }).catch(() => {});
        await page.waitForTimeout(1200);
        if (d.tab) await page.click(`[data-league-tab-button="${d.tab}"]`).catch(() => {});
        if (d.tap) await page.click(d.tap).catch(() => {});
        if (o.css) await page.addStyleTag({ content: o.css });
        if (d.scroll) await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: "start" }), d.scroll);
        await page.waitForTimeout(900);
        const file = path.join(OUT, `${d.id}-${o.id}.jpg`);
        await sharp(await page.screenshot()).jpeg({ quality: 82 }).toFile(file);
        shots.push({ decision: d.id, title: d.title, option: o.id, label: o.label, file });
        console.log(`${d.id}-${o.id}`);
      }
    }
  } finally {
    await close();
  }
  fs.writeFileSync(path.join(OUT, "specimen.json"), JSON.stringify(shots, null, 1));
})();
