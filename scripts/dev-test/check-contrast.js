// Dev-only: words too faint to read, on any page (made after the front page's headline sat dark on dark from Prime Time's release until
// 2026-12-22: a rule painted the yellow tag's ink on the plate, and the plate had turned dark). It scrolls each page at a phone's width,
// reads each piece of text's colour against the ground under it, and lists those under --min.
//
//   node scripts/dev-test/check-contrast.js [--base=http://localhost:3000] [--paths=/welcome,/sign-in] [--user=<zt user> --pass=<pass>]
//        [--min=3] [--width=390] [--shots=<dir>]
//
// Needs only a server that answers at --base (the live site too: signed out, it only looks). Text over a picture is skipped, since its ground
// can't be read from the page, and so is text that's faded on purpose while it's being said again elsewhere (aria-hidden is not skipped: the
// headline is one). Exit 1 when anything's under --min.
"use strict";
const path = require("path");
const fs = require("fs");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
process.env.BASE = arg("base", process.env.BASE || "http://localhost:3000");
const { open, BASE } = require("./browser");
const MIN = Number(arg("min", "3"));
const SHOTS = arg("shots", "");

/** In the page: every piece of text under `min`, as { ratio, text, where }. */
function faint(min) {
  const parse = (c) => {
    const m = /^(rgba?|color)\((.*)\)$/.exec(c);
    if (!m) return null;
    const n = (m[2].match(/-?[\d.]+(e-?\d+)?/g) || []).map(Number);
    if (m[1] === "color") {
      if (!/^srgb/.test(m[2])) return null;
      return { r: n[0] * 255, g: n[1] * 255, b: n[2] * 255, a: n[3] ?? 1 };
    }
    return { r: n[0], g: n[1], b: n[2], a: n[3] ?? 1 };
  };
  const over = (top, under) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 });
  const lum = (c) => {
    const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const out = new Map();
  for (const el of document.querySelectorAll("body *")) {
    const text = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).map((n) => n.textContent.trim()).join(" ");
    if (!text || !el.getClientRects().length) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || Number(cs.opacity) === 0) continue;
    const fg = parse(cs.color);
    // Letters drawn as an outline alone (the logo's) have no ink of their own to read.
    if (!fg || (fg.a === 0 && parseFloat(cs.webkitTextStrokeWidth) > 0)) continue;
    // The ground: each see-through layer over the next, down to a solid one. A picture or a gradient under it can't be read here.
    const layers = [];
    let solid = null;
    let picture = false;
    for (let e = el; e; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.backgroundImage !== "none" || [...e.children].some((k) => k !== el && !k.contains(el) && /^(IMG|VIDEO|CANVAS)$/.test(k.tagName) && getComputedStyle(k).position === "absolute")) {
        picture = true;
        break;
      }
      const bg = parse(s.backgroundColor);
      if (!bg || bg.a === 0) continue;
      if (bg.a === 1) {
        solid = bg;
        break;
      }
      layers.push(bg);
    }
    if (picture) continue;
    let ground = solid ?? parse(getComputedStyle(document.documentElement).backgroundColor) ?? { r: 255, g: 255, b: 255, a: 1 };
    if (ground.a !== 1) ground = { r: 255, g: 255, b: 255, a: 1 };
    for (const l of layers.reverse()) ground = over(l, ground);
    const ink = lum(over(fg, ground));
    const paper = lum(ground);
    const ratio = (Math.max(ink, paper) + 0.05) / (Math.min(ink, paper) + 0.05);
    if (ratio >= min) continue;
    const where = typeof el.className === "string" && el.className ? el.className.slice(0, 50) : `${el.tagName.toLowerCase()} in ${String(el.parentElement?.className ?? "").slice(0, 40)}`;
    out.set(`${text.slice(0, 60)}|${where}`, { ratio: Math.round(ratio * 100) / 100, text: text.slice(0, 60), where });
  }
  return [...out.values()].sort((a, b) => a.ratio - b.ratio);
}

(async () => {
  const user = arg("user", "");
  const { page, close } = await open({ width: Number(arg("width", "390")), height: 844, ...(user ? { user, pass: arg("pass", "zt-pass-12345") } : {}) });
  let bad = 0;
  for (const at of arg("paths", "/welcome").split(",")) {
    await page.goto(BASE + at, { waitUntil: "load", timeout: 60_000 });
    // A first visit can load once more by itself (the service worker taking over), so read it once it has settled.
    await page.waitForTimeout(2500);
    await page.waitForLoadState("load").catch(() => {});
    // Its content in: no placeholder left standing (a page still loading has no words to read, and would pass).
    const there = await page
      .waitForFunction(() => document.body.innerText.trim().length > 40 && !/This page could not be found/.test(document.body.innerText) && !document.querySelector('main .animate-pulse') && !(document.querySelector("[data-tab]") && !document.querySelector("[data-tab]").closest("[data-loaded]")), null, { timeout: 45_000 })
      .then(() => true, () => false);
    if (!there) console.log(`FAIL ${at}: never finished loading`), bad++;
    const high = await page.evaluate(() => document.documentElement.scrollHeight);
    const seen = new Map();
    for (let y = 0; y < Math.max(high, 1); y += 700) {
      await page.evaluate((v) => window.scrollTo(0, v), y);
      await page.waitForTimeout(500);
      for (const f of await page.evaluate(faint, MIN)) seen.set(`${f.text}|${f.where}`, f);
      if (SHOTS) {
        fs.mkdirSync(SHOTS, { recursive: true });
        await page.screenshot({ path: path.join(SHOTS, `${at.replace(/\W+/g, "-").replace(/^-|-$/g, "") || "home"}-${String(y / 700).padStart(2, "0")}.png`) });
      }
    }
    console.log(`${seen.size ? "FAIL" : "ok  "} ${at}: ${seen.size} under ${MIN} to 1`);
    for (const f of [...seen.values()].slice(0, 40)) console.log(`       ${f.ratio.toFixed(2)}  ${f.text}   (${f.where})`);
    bad += seen.size;
  }
  await close();
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
