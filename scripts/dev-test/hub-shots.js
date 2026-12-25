// Dev-only: Home (Channels: docs/PLAN-hub.md), photographed at 390 on the world hub-i-world.js has up.
//   BASE=http://localhost:3035 node scripts/dev-test/hub-shots.js [--who=alex] [--views=open,traitors] [--height=844] [--whole] [--reduce]
//        [--slow=<ms>]     the couch's read held back so long: the page as it stands before it, and how far anything moved when it landed
//        [--cold]          every read held back: the loading look
//   a view is a channel by part of its show's name, or open: the one the page opens on.
//   Written to .ui-atlas/hub/ (real show pictures: ignored, never committed): <stage>-<who>-<view>.png.
// Prints each frame's words for a reading, and what's wrong with it: wider than the phone, words cut short, a picture that didn't load, a
// target under 44 px, page errors. Needs the world up, and the app at BASE on its clock (hub-i-world.js's header). Its films: hub-films.js.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { onScreen, open, BASE } = require("./browser");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const has = (k) => args.includes(`--${k}`);
const WORLD = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "hub-i", "world.json"), "utf8"));
const clock = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "hub-i", "clock.json"), "utf8"));
const WHO = arg("who", Object.keys(WORLD.users)[0]);
const H = Number(arg("height", "844"));
const SLOW = Number(arg("slow", "0"));
const OUT = path.join(".ui-atlas", "hub");

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const { page, close } = await open({ user: `zt_hi_${WHO}`, pass: "zt-pass-12345", width: 390, height: H, motion: has("reduce") ? "reduce" : "on", keep: true });
  onScreen(page);
  let bad = 0;
  try {
    await page.clock.setFixedTime(Date.parse(clock.at) + (Date.now() - clock.set));
    page.on("pageerror", (e) => (bad++, console.log("  PAGE ERROR:", String(e).slice(0, 300))));
    if (SLOW || has("cold"))
      await page.route(/\/api\/(screen|couches|me\/home)/, async (r) => {
        const u = decodeURIComponent(r.request().url());
        if (has("cold") || (/couches\/[^/]+\/hub/.test(u) && !/me\/home/.test(u))) await new Promise((f) => setTimeout(f, has("cold") ? 60_000 : SLOW));
        await r.continue().catch(() => {});
      });
    for (const v of arg("views", "open").split(",")) {
      const name = `${WORLD.stage}-${WHO}-${v}${H === 844 ? "" : `-${H}`}${has("cold") ? "-cold" : ""}`;
      const file = path.join(OUT, `${name}.png`);
      await page.goto(`${BASE}/home`, { waitUntil: "load", timeout: 180000 });
      await page.locator(has("cold") ? "[data-home-loading]" : "[data-channels]").first().waitFor({ timeout: 120000 });
      const places = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll("[data-says], [data-where], [data-act], [data-standing], [data-row]")].filter((e) => !e.closest("[data-beside]")).map((e) => [Object.keys(e.dataset)[0], Math.round(e.getBoundingClientRect().top)])));
      if (SLOW) {
        await page.waitForTimeout(700);
        const before = await places();
        await page.screenshot({ path: path.join(OUT, `${name}-before.png`) });
        await page.waitForTimeout(SLOW + 1500);
        const after = await places();
        const moved = Object.keys(before).filter((k) => after[k] != null && Math.abs(after[k] - before[k]) > 0).map((k) => `${k} ${before[k]} to ${after[k]}`);
        console.log(moved.length ? (bad++, `  MOVED when the couch's read landed: ${moved.join(", ")}`) : "  nothing moved when the couch's read landed");
      }
      if (v !== "open") {
        await page.locator(`[data-tile][aria-label*="${v}" i]`).first().evaluate((e) => !e.hasAttribute("aria-current") && e.click()); // (lit already, a tap would go in)
        await page.waitForTimeout(700);
      }
      if (!has("cold")) await page.waitForLoadState("networkidle", { timeout: 9000 }).catch(() => {});
      await page.waitForTimeout(1500);
      await page.screenshot({ path: file });
      const found = await page.evaluate(() => {
        const box = (e) => e.getBoundingClientRect();
        const seen = (e) => box(e).width > 0 && getComputedStyle(e).visibility !== "hidden";
        const view = document.querySelector("[data-channels] > section, [data-hub]");
        const cut = [...document.querySelectorAll("b,span,small,p,h1,h2")].filter((e) => !e.children.length && e.textContent.trim() && !e.closest(".sr-only") && seen(e) && e.scrollWidth > e.clientWidth + 1 && !["visible", "clip"].includes(getComputedStyle(e).overflowX)).map((e) => e.textContent.trim().slice(0, 40));
        const target = (e) => {
          const r = box(e);
          const b = getComputedStyle(e, "::before");
          return b.content !== "none" && b.position === "absolute" ? [r.width, r.height + Math.abs(parseFloat(b.top)) * 2] : [r.width, r.height];
        };
        const small = view ? [...view.querySelectorAll("a, button")].filter(seen).map((e) => [e, target(e)]).filter(([, [w, h]]) => h < 43.5 || w < 43.5).map(([e, [w, h]]) => `${(e.textContent || e.getAttribute("aria-label") || "").trim().slice(0, 24)} ${Math.round(w)}x${Math.round(h)}`) : [];
        return {
          wide: document.documentElement.scrollWidth > innerWidth + 1,
          cut,
          small,
          broken: [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src.slice(0, 80)),
          says: view ? view.innerText.replace(/\s*\n\s*/g, " | ").slice(0, 500) : "",
          h: document.documentElement.scrollHeight,
        };
      });
      const wrong = [found.wide && "TOO WIDE", found.cut.length && `CUT: ${found.cut.join(" | ")}`, found.broken.length && `BROKEN: ${found.broken.join(" ")}`, found.small.length && `SMALL: ${found.small.join(" | ")}`].filter(Boolean);
      bad += wrong.length;
      console.log(`${name}  ${found.h}px  ${found.says}`);
      for (const w of wrong) console.log(`  ${w}`);
      if (has("whole")) {
        for (let y = 0; y < found.h; y += 700) {
          await page.evaluate((t) => scrollTo(0, t), y);
          await page.waitForTimeout(150);
        }
        await page.evaluate(() => scrollTo(0, 0));
        await page.waitForTimeout(200);
        await page.screenshot({ path: path.join(OUT, `${name}-whole.png`), fullPage: true });
      }
    }
  } finally {
    await close();
  }
  process.exit(bad ? 1 : 0);
})();
