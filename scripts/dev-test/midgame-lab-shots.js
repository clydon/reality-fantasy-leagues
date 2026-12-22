// Dev-only: the mid-game calls' lab (src/new/dev/midgame-lab) shot at phone size, and the live view as it is at the same moments
// (docs/design-round/midgame-calls.md). On real-game-world.js's couch with Cowboys at Rams (401873136): sign in as a zt person, the
// watch along held at a moment of the game on their own clock (this phone's own key, nothing written), one frame a state.
//
//   node scripts/dev-test/midgame-lab-shots.js --frames=<json file or inline json> --out=<dir> [--who=alex] [--height=844] [--reduced]
//     frames: [{ "name": "a-arrives", "at": "2026-12-21T00:52:00Z", "q": "look=third&state=ask", "wait": 1200, "tap": "[sel]" }]
//     "who" on a frame: shot only in that person's run (--who=sam). no "q": the live view itself. "film": ms marks after the last tap, a frame at each (<name>-<ms>.png).
/* eslint-disable @typescript-eslint/no-require-imports */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;
const has = (k) => process.argv.includes(`--${k}`);
const W = JSON.parse(fs.readFileSync(arg("world", ".ui-atlas/midgame/world.json"), "utf8"));
const OUT = path.resolve(arg("out", ".ui-atlas/midgame/frames"));
const raw = arg("frames", "[]");
const FRAMES = JSON.parse(raw.trim().startsWith("[") ? raw : fs.readFileSync(raw, "utf8"));
const only = arg("only", "").split(",").filter(Boolean);
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const height = Number(arg("height", "844"));
  const b = await open({ width: Number(arg("width", "390")), height, user: W.people[arg("who", "alex")], pass: W.password, ...(has("reduced") ? { motion: "reduce" } : {}) });
  const page = b.page;
  const errors = [];
  await page.goto(`${BASE}/robots.txt`);
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
  const who = arg("who", "alex");
  for (const f of FRAMES) {
    if ((f.who ?? "alex") !== who) continue;
    if (only.length && !only.some((o) => f.name.startsWith(o))) continue;
    const key = `gys-sport-clock:${W.league}:${W.event}`;
    await page.evaluate(([k, at]) => {
      localStorage.setItem(k, JSON.stringify({ mode: "synced", at, wall: Date.now(), running: false }));
      // Which of your games' chips is chosen is kept on the phone: each frame starts from the first.
      for (const x of Object.keys(localStorage)) if (x.startsWith("gys-wa-lens")) localStorage.removeItem(x);
    }, [key, Date.parse(f.at)]);
    await page.goto(`${BASE}/${f.q !== undefined ? "midgame-lab" : "home"}?page=live&league=${encodeURIComponent(W.league)}&event=${W.event}${f.q ? `&${f.q}` : ""}`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-sport-moment]", { timeout: 90000, state: "attached" });
    await page.waitForSelector("[data-wa-overview]", { timeout: 60000 }).catch(() => {});
    if (f.ready) await page.waitForSelector(f.ready, { timeout: 30000 }).catch(() => console.log(f.name, "never showed", f.ready));
    // A person's first look at a game of theirs opens on its rules: past it, once.
    const skip = page.getByText("Skip", { exact: true });
    if (await skip.isVisible().catch(() => false)) await skip.click().catch(() => {});
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await page.waitForTimeout(f.wait ?? 1500);
    for (const t of [].concat(f.tap ?? [])) {
      if (typeof t === "number") await page.waitForTimeout(t);
      else await page.locator(t).first().click({ timeout: 8000 }).catch((e) => console.log(f.name, "couldn't tap", t, String(e).slice(0, 120)));
    }
    if (f.film) {
      const t0 = Date.now();
      for (const m of f.film) {
        const w = m - (Date.now() - t0);
        if (w > 0) await page.waitForTimeout(w);
        await page.screenshot({ path: path.join(OUT, `${f.name}-${m}.png`) });
      }
    } else {
      if (f.after) await page.waitForTimeout(f.after);
      await page.screenshot({ path: path.join(OUT, `${f.name}.png`) });
    }
    console.log(f.name);
  }
  if (errors.length) console.log("page errors", [...new Set(errors)]);
  await (b.close ? b.close() : b.browser.close());
})();
