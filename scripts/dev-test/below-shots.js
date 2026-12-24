/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: Home below its first screen (docs/design-round/home-below.md), photographed at 390 on the world hub-i-world.js has up (H5, Q5, O5, S5, T5).
//   BASE=http://localhost:3042 node scripts/dev-test/below-shots.js [--who=alex] [--q=page=guide&day=4] [--name=now] [--height=844] [--width=390] [--taps=<selector>,<selector>]
//        [--views=3]    how many screens of it, one under the other
//        [--off]        the older Home instead (their switch off), from its top
//   --taps: tapped in turn once it's there (a day, a face), then the views. Written to .ui-atlas/below/<stage>-<who>-<name>-<n>.png and -whole.png
//   (real show pictures: never committed). Prints the words, and what's wrong: wider than the phone, words cut, a picture that didn't load, a
//   target under 44 px, page errors.
// Needs the world up, the app at BASE on its clock, and a local database: it turns Channels on for the world's own people (zt_hi_ only).
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const WORLD = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "hub-i", "world.json"), "utf8"));
const clock = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "hub-i", "clock.json"), "utf8"));
const OUT = path.join(".ui-atlas", "below");
const url = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(url)) throw new Error("a local database only");

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const pool = new Pool({ connectionString: url });
  await pool.query("UPDATE user_settings SET hub = $2 WHERE user_id = ANY($1::text[])", [Object.values(WORLD.users), args.includes("--off") ? "today" : "channels"]);
  await pool.end();
  const who = arg("who", Object.keys(WORLD.users)[0]);
  const H = Number(arg("height", "844"));
  const { page, close } = await open({ user: `zt_hi_${who}`, pass: "zt-pass-12345", width: Number(arg("width", "390")), height: H, motion: "on", keep: true });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 200)));
  let bad = 0;
  try {
    await page.clock.setFixedTime(Date.parse(clock.at) + (Date.now() - clock.set));
    await page.goto(`${BASE}/home?${arg("q", "")}`, { waitUntil: "load", timeout: 180000 });
    await page.locator(args.includes("--off") ? "[data-hub]" : "[data-channels]").first().waitFor({ timeout: 120000 });
    await page.waitForLoadState("networkidle", { timeout: 12000 }).catch(() => {});
    // What's under the first screen comes in at once, when its reads are in (a busy PC: some seconds later).
    const t0 = Date.now();
    await page.locator("[data-under] .animate-pulse").first().waitFor({ state: "detached", timeout: 20000 }).catch(() => console.log("  STILL LOADING after 20 s"));
    const late = Date.now() - t0;
    if (late > 1500) console.log(`  px, ${late} ms more until it was in`);
    await page.waitForTimeout(1200);
    const name = `${WORLD.stage}-${who}-${arg("name", "now")}`;
    await page.screenshot({ path: path.join(OUT, `${name}-0.png`) });
    const top = await page.evaluate(() => Math.round((document.querySelector("[data-under]")?.getBoundingClientRect().top ?? 0) + scrollY));
    for (const t of arg("taps", "").split(",").filter(Boolean)) {
      await page.locator(t).first().click();
      await page.waitForTimeout(900);
    }
    const whole = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < whole; y += 600) {
      await page.evaluate((v) => scrollTo(0, v), y);
      await page.waitForTimeout(120);
    }
    for (let k = 0; k < Number(arg("views", "3")); k++) {
      await page.evaluate((v) => scrollTo(0, v), top + k * (H - 90));
      await page.waitForTimeout(350);
      await page.screenshot({ path: path.join(OUT, `${name}-${k + 1}.png`) });
      if (top + (k + 1) * (H - 90) > whole - 100) break;
    }
    const found = await page.evaluate(() => {
      const seen = (e) => e.getBoundingClientRect().width > 0;
      const under = document.querySelector("[role=dialog][data-open]") ?? document.querySelector("[data-under]") ?? document.body;
      const size = (e) => ((r) => [Math.round(r.width), Math.round(r.height)])(e.getBoundingClientRect());
      return {
        wide: document.documentElement.scrollWidth > innerWidth + 1,
        cut: [...under.querySelectorAll("b,span,h2")].filter((e) => !e.children.length && e.textContent.trim() && !e.closest(".sr-only") && seen(e) && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 6) && getComputedStyle(e).overflow !== "visible").map((e) => e.textContent.trim().slice(0, 40)),
        small: [...under.querySelectorAll("a, button")].filter(seen).filter((e) => size(e)[0] < 44 || size(e)[1] < 44).map((e) => `${(e.getAttribute("aria-label") || e.textContent || "").trim().slice(0, 24)} ${size(e).join("x")}`),
        broken: [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src.slice(0, 90)),
        says: under.innerText.replace(/\s*\n\s*/g, " | ").slice(0, 1800),
      };
    });
    await page.evaluate(() => scrollTo(0, 0));
    await page.screenshot({ path: path.join(OUT, `${name}-whole.png`), fullPage: true });
    console.log(`${name}: ${whole}px, ${top} to its top\n${found.says}`);
    for (const w of [found.wide && "TOO WIDE", found.cut.length && `CUT: ${found.cut.join(" | ")}`, found.small.length && `SMALL: ${found.small.join(" | ")}`, found.broken.length && `BROKEN: ${found.broken.join(" ")}`, errors.length && `ERRORS: ${errors.join(" | ")}`].filter(Boolean)) {
      bad++;
      console.log(`  ${w}`);
    }
  } finally {
    await close();
  }
  process.exit(bad ? 1 : 0);
})();
