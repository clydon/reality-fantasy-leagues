// Dev-only: the Games page looked at with no app server (src/new/dev/games/lab.tsx): the app's own page on answers its routes gave (.ui-atlas/games/worlds: wall-world.js's, copied there), with a made-up couch and its
// games over them, in one small browser. Says what's cut off, runs together, is small to tap or moves by itself.
//
//   node scripts/dev-test/games-shots.js [--only=a,b] [--w=412 --h=760] [--out=.ui-atlas/games/shots] [--built]      `--built`: the page as it was built last
//   node scripts/dev-test/games-shots.js --q="s=twelve" --name=x [--do="[data-on='football/nfl']|wait:800"] [--whole]      one of your own: taps, then a picture
//
// A browser goes through .session-loop/turn.sh.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
"use strict";
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..", "..");
const args = process.argv.slice(2);
const arg = (k, d = "") => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const NFL = "[data-on='football/nfl']";
/** [name, the lab's address, taps, whole] */
const SHOTS = [
  ["open", "s=all"], ["whole", "s=all", "", 1], ["down", "s=all", "scroll:900"], ["one", "s=one"], ["none", "s=none"], ["twelve", "s=twelve"], ["twelve-mid", "s=twelve", "row:1250"], ["twelve-end", "s=twelve", "row:9999"], ["crowd", "s=crowd"], ["nfl", "s=all", NFL], ["nfl-down", "s=all", `${NFL}|scroll:560`],
  ["saved", `s=saved&profile=${encodeURIComponent('{"hideSportsScores":true}')}`, "row:310"], ["behind", "s=behind"], ["watch", "s=watch"], ["alone", "s=alone"], ["noshows", "s=noshows"], ["sport", "s=sport"], ["kind", "s=all", "[data-kind=outlast]"], ["find", "s=all", "type:draft"], ["one-episode", "s=none", "[data-length=next]"],
  ...["a", "b"].flatMap((t) => [[`top-${t}`, `s=all&top=${t}`], [`top-${t}-off`, `s=off&top=${t}`], [`top-${t}-on`, `s=all&on=3&top=${t}`], [`top-${t}-closed`, `s=saved&closed=1&top=${t}&profile=${encodeURIComponent('{"hideSportsScores":true}')}`]]), ["top-b-ask", "s=all&on=1&top=b", "[data-play-tile]"],
];

const faults = () => {
  const out = [];
  if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`sideways ${document.documentElement.scrollWidth}`);
  const top = [...document.querySelectorAll('[role="dialog"]')].at(-1) ?? document.body;
  for (const el of top.querySelectorAll("*")) {
    if ([...el.childNodes].every((n) => n.nodeType !== 3 || !n.textContent.trim()) || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const r = document.createRange();
    r.selectNodeContents(el);
    const b = r.getBoundingClientRect();
    if (b.width < 2 || el.closest(".sr-only")) continue;
    const box = el.closest("[data-kind], [data-cover], [data-game], [data-on]");
    if (box && (b.right > box.getBoundingClientRect().right + 1 || b.left < box.getBoundingClientRect().left - 1)) out.push(`over its box "${el.textContent.trim().slice(0, 40)}"`);
    else if (!el.closest(".overflow-x-auto") && (b.right > innerWidth + 1 || b.left < -1)) out.push(`off the side "${el.textContent.trim().slice(0, 40)}"`);
    if (el.clientWidth && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).textOverflow === "ellipsis") out.push(`cut short "${el.textContent.trim().slice(0, 50)}"`);
  }
  // Nobody on a game's line on top of anybody else.
  for (const line of document.querySelectorAll("[data-race]")) {
    const at = [...line.querySelectorAll("[data-at]")].map((x) => x.getBoundingClientRect()).sort((a, b) => a.left - b.left);
    at.forEach((r, i) => i && r.left < at[i - 1].right - 0.5 && out.push(`one on another in ${line.closest("[data-game]").dataset.game}`));
  }
  for (const i of document.images) if (i.complete && !i.naturalWidth && i.getAttribute("src")) out.push(`no picture ${i.getAttribute("src").slice(0, 80)}`);
  for (const b of top.querySelectorAll("button, a")) {
    const r = b.getBoundingClientRect();
    if (r.width && (r.height < 40 || r.width < 40)) out.push(`small to tap "${(b.innerText || b.ariaLabel || "").slice(0, 24)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  return [...new Set(out)];
};

(async () => {
  const lab = require("./lab-static")("games");
  if (!args.includes("--built")) await lab.build();
  if (args.includes("--build")) return;
  fs.cpSync(path.join(lab.base, "worlds"), path.join(lab.out, "worlds"), { recursive: true });
  const s = await lab.serve();
  process.env.BASE = s.url.replace(/\/$/, "");
  const { open } = require("./browser");
  const [w, h] = [Number(arg("w", "412")), Number(arg("h", "760"))];
  const { page, close } = await open({ width: w, height: h, motion: "reduce" });
  page.on("pageerror", (e) => console.log("  page:", String(e.stack ?? e).slice(0, 500)));
  await page.addInitScript(() => {
    window.__moved = [];
    new PerformanceObserver((l) => l.getEntries().forEach((e) => e.hadRecentInput || window.__moved.push([Math.round(e.startTime), Math.round(e.value * 1000) / 1000, e.sources?.map((x) => x.node?.nodeName + "." + String(x.node?.className ?? "").slice(0, 30)).slice(0, 2).join()]))).observe({ type: "layout-shift", buffered: true });
  });
  const out = path.resolve(arg("out", path.join(root, ".ui-atlas", "games", "shots")));
  fs.mkdirSync(out, { recursive: true });
  const only = arg("only").split(",").filter(Boolean);
  const list = arg("q") ? [[arg("name", "x"), arg("q"), arg("do"), args.includes("--whole")]] : SHOTS.filter(([n]) => !only.length || only.includes(n));
  let bad = 0;
  try {
    for (const [name, q, taps = "", whole] of list) {
      await page.setViewportSize({ width: w, height: h });
      await page.goto(`${s.url}?${q}`, { waitUntil: "load" });
      await page.waitForSelector("[data-kind]", { timeout: 20000 }).catch(() => console.log(`${name}: no wall came up`));
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(900);
      for (const t of taps.split("|").filter(Boolean)) {
        if (t.startsWith("type:")) await page.locator("[data-find]").fill(t.slice(5));
        else if (t.startsWith("wait:")) await page.waitForTimeout(Number(t.slice(5)));
        else if (t.startsWith("scroll:")) await page.evaluate((y) => scrollTo(0, y), Number(t.slice(7)));
        else if (t.startsWith("row:")) await page.evaluate((x) => document.querySelector("[data-your-games] .overflow-x-auto")?.scrollTo(x, 0), Number(t.slice(4)));
        else await page.locator(t).first().click();
        await page.waitForTimeout(700);
      }
      if (whole) await page.setViewportSize({ width: w, height: Math.min(await page.evaluate(() => document.documentElement.scrollHeight), 9000) });
      await page.waitForTimeout(900);
      await page.waitForFunction(() => [...document.images].every((i) => i.complete || i.getBoundingClientRect().top > innerHeight), null, { timeout: 15000 }).catch(() => {});
      const found = await page.evaluate(faults);
      const moved = taps || whole ? [] : await page.evaluate(() => window.__moved);
      bad += found.length;
      await page.screenshot({ path: path.join(out, `${name}.png`) });
      console.log(`${name}${found.length ? `: ${found.slice(0, 9).join(" | ")}` : ""}${moved.length ? `  moved: ${JSON.stringify(moved.slice(0, 4))}` : ""}`);
    }
  } finally {
    await close();
    await s.close();
  }
  console.log(bad ? `${bad} found` : "nothing found");
})().catch((e) => (console.error(e), process.exit(1)));
