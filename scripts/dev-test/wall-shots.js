// Dev-only: Start a game's wall looked at with no app server: the app's own components on answers its routes gave (wall-world.js), in one small browser. Says what's cut off or runs together.
//
//   node scripts/dev-test/wall-shots.js [--only=a,b] [--w=412 --h=844] [--out=.ui-atlas/wall/shots] [--built]     `--built`: the page as it was built last
//   node scripts/dev-test/wall-shots.js --q="w=survivor&length=next" --name=x [--do="text or selector|..."] [--whole]      one of your own: taps, then a picture
//
// Needs .ui-atlas/wall/worlds/. A browser goes through .session-loop/turn.sh.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
"use strict";
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..", "..");
const args = process.argv.slice(2);
const arg = (k, d = "") => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
/** [name, the lab's address, taps, whole] */
const SHOTS = [
  ["wall", "w=survivor", "", 1], ["wall-top", "w=survivor"], ["night", "w=survivor&length=next", "", 1], ["bets", "w=survivor", "[data-group=bets]"], ["find", "w=survivor", "type:draft"], ["find-own", "w=survivor", "type:pick two people, lose one a week"], ["find-none", "w=crew", "type:final vote"],
  ["kind", "w=survivor", "[data-kind=outlast]"], ["traitors", "w=traitors", "", 1], ["crew", "w=crew", "", 1], ["challenge", "w=challenge"], ["race", "w=race"], ["bake", "w=bake"], ["ahead", "w=ahead", "", 1], ["alone", "w=survivor&couch=1", "", 1], ["twelve", "w=survivor&couch=12"],
  ["nfl", "w=nfl2", "", 1], ["nfl-week", "w=nfl2", "[data-length=week]"], ["nfl-game", "w=nfl2", "[data-length=game]", 1], ["team", "w=nfl", "", 1], ["covers-show", "w=survivor&view=covers", "", 1], ["covers-crew", "w=crew&view=covers", "", 1], ["covers-ahead", "w=ahead&view=covers", "", 1], ["covers-sport", "w=survivor&view=covers&sport=1", "", 1], ["covers-sport-wide", "w=survivor&view=covers&sport=1&size=wide", "", 1],
  ...[0, 24, 48].flatMap((from) => ["wide", "head"].map((size) => [`covers-${size}-${from}`, `w=survivor&view=covers&size=${size}&from=${from}`, "", 1])),
  ...[0, 24].map((from) => [`covers-sport-head-${from}`, `w=survivor&view=covers&sport=1&size=head&from=${from}`, "", 1]),
  // Its covers alone, on somebody else's page.
  ["picker", "w=survivor&view=night", "[data-kind=out]", 1], ["picker-traitors", "w=traitors&view=night", "[data-group=bets]", 1],
  // The page of the one you tap.
  ["one-out", "w=survivor&length=next", "[data-kind=out]"], ["one-out-all", "w=survivor&length=next", "[data-kind=out]", 1], ["one-pool", "w=survivor", "[data-kind=pool]"], ["one-ou", "w=survivor&length=next", "[data-kind=overunder]"],
  ["one-fantasy", "w=survivor", "[data-kind=fantasy]"], ["one-fantasy-all", "w=survivor", "[data-kind=fantasy]", 1], ["one-h2h", "w=survivor", "[data-kind=h2h]", 1], ["one-bank", "w=survivor", "[data-kind=bank]", 1], ["one-moment", "w=survivor&length=next", "[data-kind=onemoment]", 1],
  ["one-own", "w=survivor", "[data-kind=own]"], ["one-own-all", "w=survivor", "[data-kind=own]|type:[data-own-words]=Does somebody win a reward", 1], ["one-solo", "w=survivor&couch=1&length=next", "[data-kind=draft]", 1], ["one-many", "w=survivor&couch=12", "[data-kind=fantasy]", 1],
  ["one-crew", "w=crew", "[data-kind=outlast]", 1], ["one-ahead", "w=ahead", "[data-kind=outlast]", 1], ["one-whole", "w=whole", "[data-kind=pool]"],
  ["words-wait", "w=survivor&words=wait"], ["words-choice", "w=survivor&words=choice"], ["words-sure", "w=survivor&words=sure"], ["words-none", "w=survivor&words=none"], ["words-away", "w=survivor&words=away"], ["words-used", "w=survivor&words=used"],
  ["one-preview", "w=survivor&previews=1", "[data-kind=outlast]"], ["one-team", "w=nfl2", "[data-kind=sp-points]|[data-cell=team]"], ["one-points", "w=nfl2", "[data-kind=sp-points]|[data-cell=points]"], ["one-asks", "w=survivor", "[data-kind=sheet]|[data-cell=asks]"], ["one-points-own", "w=survivor", "[data-kind=fantasy]|[data-cell=points]"],
  ["one-nfl", "w=nfl2", "[data-kind=sp-league]", 1], ["one-win", "w=nfl2", "[data-length=game]|[data-kind=mk-winner]", 1], ["one-total", "w=nfl2", "[data-length=game]|[data-kind=mk-total]", 1], ["one-td", "w=nfl2", "[data-length=game]|[data-kind=mk-pool]", 1],
  ["one-player", "w=nfl2", "[data-length=game]|[data-kind=mk-player]", 1], ["one-most", "w=nfl2", "[data-length=game]|[data-kind=mk-most]", 1], ["one-gamedraft", "w=nfl2", "[data-length=game]|[data-kind=sp-game-draft]|wait:1500", 1], ["one-gamedraft-team", "w=nfl2", "[data-length=game]|[data-kind=sp-game-draft]|wait:1500|[data-cell=team]"],
];

const faults = () => {
  const out = [];
  if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`sideways ${document.documentElement.scrollWidth}`);
  const top = [...document.querySelectorAll('[role="dialog"]')].at(-1) ?? document.body;
  for (const el of top.querySelectorAll("*")) {
    if ([...el.childNodes].every((n) => n.nodeType !== 3 || !n.textContent.trim()) || !el.checkVisibility({ opacityProperty: true })) continue;
    const r = document.createRange();
    r.selectNodeContents(el);
    const b = r.getBoundingClientRect();
    if (b.width < 2 || el.closest(".sr-only")) continue;
    const strip = el.closest(".overflow-x-auto");
    if (!strip && (b.right > innerWidth + 1 || b.left < -1)) out.push(`off the side "${el.textContent.trim().slice(0, 40)}"`);
    const tile = el.closest("[data-kind], [data-cover]");
    if (tile && (b.right > tile.getBoundingClientRect().right + 1 || b.left < tile.getBoundingClientRect().left - 1)) out.push(`over its tile "${el.textContent.trim().slice(0, 40)}"`);
  }
  for (const i of document.images) if (i.complete && !i.naturalWidth) out.push(`no picture ${i.getAttribute("src").slice(0, 80)}`);
  for (const b of top.querySelectorAll("button")) {
    const r = b.getBoundingClientRect();
    if (r.width && (r.height < 44 || r.width < 40)) out.push(`small to tap "${(b.innerText || b.ariaLabel || "").slice(0, 24)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  return [...new Set(out)];
};

(async () => {
  const lab = require("./lab-static")("wall");
  if (!args.includes("--built")) await lab.build();
  fs.cpSync(path.join(lab.base, "worlds"), path.join(lab.out, "worlds"), { recursive: true });
  const s = await lab.serve();
  process.env.BASE = s.url.replace(/\/$/, "");
  const { open } = require("./browser");
  const { page, close } = await open({ width: Number(arg("w", "412")), height: Number(arg("h", "844")), motion: "reduce" });
  page.on("pageerror", (e) => console.log("  page:", String(e.stack ?? e).slice(0, 400)));
  const out = path.resolve(arg("out", path.join(root, ".ui-atlas", "wall", "shots")));
  fs.mkdirSync(out, { recursive: true });
  const only = arg("only").split(",").filter(Boolean);
  const list = arg("q") ? [[arg("name", "x"), arg("q"), arg("do"), args.includes("--whole")]] : SHOTS.filter(([n]) => !only.length || only.includes(n));
  try {
    for (const [name, q, taps = "", whole] of list) {
      await page.setViewportSize({ width: Number(arg("w", "412")), height: Number(arg("h", "844")) });
      await page.goto(`${s.url}?${q}`, { waitUntil: "load" });
      await page.waitForSelector("[data-cover]", { timeout: 15000 }).catch(() => console.log(`${name}: no cover came up`));
      await page.evaluate(() => document.fonts.ready);
      for (const t of taps.split("|").filter(Boolean)) {
        const typed = /^type:(\[[^\]]+\])=(.*)$/.exec(t);
        if (typed) await page.locator(typed[1]).fill(typed[2]);
        else if (t.startsWith("type:")) await page.locator("[data-find]").fill(t.slice(5));
        else if (t.startsWith("wait:")) await page.waitForTimeout(Number(t.slice(5)));
        else await page.locator(/^[[.#]/.test(t) ? t : `text=${t}`).first().click();
        await page.waitForTimeout(500);
      }
      if (whole) {
        // (What's under the first view comes a moment after it.)
        await page.waitForTimeout(700);
        // As tall as what scrolls in it, so all of it's in one picture.
        const h = await page.evaluate(() => {
          const x = [...document.querySelectorAll("[data-start-scroll]")].at(-1);
          return x ? x.scrollHeight + (innerHeight - x.clientHeight) : document.documentElement.scrollHeight;
        });
        await page.setViewportSize({ width: Number(arg("w", "412")), height: Math.min(h, 12000) });
      }
      await page.waitForTimeout(1200);
      await page.waitForFunction(() => [...document.images].every((i) => i.complete || i.getBoundingClientRect().top > innerHeight), null, { timeout: 15000 }).catch(() => {});
      const bad = await page.evaluate(faults);
      await page.screenshot({ path: path.join(out, `${name}.png`) });
      console.log(`${name}${bad.length ? `: ${bad.slice(0, 8).join(" | ")}` : ""}`);
    }
  } finally {
    await close();
    await s.close();
  }
})().catch((e) => (console.error(e), process.exit(1)));
