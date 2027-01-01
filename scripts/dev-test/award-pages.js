// Dev-only: an award show's pages, looked at as somebody adding one sees them (docs/PLAN-award-shows.md, pieces A and B), on a copy of the site with a dev server on it. Pictures, no verdicts.
//
//   node scripts/dev-test/award-pages.js add --q="Lantern Awards" [--bot=<a saved answer>|none] [--paste=<a saved answer>] [--secs=40]
//        Home's Add a show, searched, added, and its call sheet while it's looked up. --bot: what a stand-in for our bot says to who's nominated; none: it's away. --paste: pasted by hand after that.
//   node scripts/dev-test/award-pages.js look --season=<id> [--pages=,episodes,games] [--desk] [--tap="<a selector>"]
//        a season's own pages, whole; --desk: its page on the desk
//   both: --out=<folder> --port=3078 --who=<a user id> [--width=412] [--height=760]
//
// Needs AUTH_DATABASE_URL (the copy's, on this machine: a restore_ database) and BETTER_AUTH_SECRET, for a session that's taken away after. Pictures of a copy never go in the repo.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const has = (k) => process.argv.includes(`--${k}`);
const mode = process.argv[2];
const url = new URL(process.env.AUTH_DATABASE_URL || "postgres://none");
if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname) || !/^\/restore_/.test(url.pathname)) throw new Error("award-pages runs on a copy on this machine only");
const BASE = (process.env.BASE = `http://localhost:${arg("port", "3078")}`);
const out = arg("out", "");
if (!out || !["add", "look"].includes(mode)) throw new Error("usage: award-pages.js add|look --out=<folder> --who=<a user id> ...");
fs.mkdirSync(out, { recursive: true });
const [width, height] = [Number(arg("width", "412")), Number(arg("height", "760"))];
const { open } = require("./browser");

(async () => {
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const token = crypto.randomBytes(24).toString("base64url");
  await c.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '2 hours', now(), now())`, [crypto.randomUUID(), token, arg("who", "")]);
  const value = encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`);
  let bot = null, b = null;
  try {
    const say = arg("bot", "");
    if (say) {
      bot = await require("./fake-bot").start({ delayMs: 6000, answer: (p) => (/nominated for each/.test(p) ? fs.readFileSync(say, "utf8") : "{}") });
      bot.down = say === "none";
    }
    b = await open({ width, height, ...(bot ? { headers: { "x-gys-bot": bot.url } } : {}) });
    const { page } = b;
    await page.context().addCookies([{ name: "better-auth.session_token", value, url: BASE }]);
    page.on("pageerror", (e) => console.log("PAGE ERROR", e.message.slice(0, 300)));
    page.on("response", (r) => r.status() >= 400 && console.log(r.status(), r.url().replace(BASE, "")));
    let n = 0;
    const shot = async (name, whole = false) => (await page.screenshot({ path: path.join(out, `${arg("name", mode)}-${width}-${String(++n).padStart(2, "0")}-${name}.png`), fullPage: whole }), console.log("shot", name));
    if (mode === "add") {
      await page.goto(`${BASE}/home`, { timeout: 180_000 });
      const poster = page.locator("[data-add-show-poster]").first();
      await poster.waitFor({ timeout: 120_000 });
      await page.waitForTimeout(2500);
      await poster.evaluate((e) => e.click());
      await page.locator("[data-add-input]").fill(arg("q", ""));
      await page.locator("[data-hit]").first().waitFor({ timeout: 60_000 });
      await page.waitForTimeout(2500);
      await shot("found");
      console.log("found:", (await page.locator("[data-hit]").evaluateAll((x) => x.map((e) => e.getAttribute("data-hit")))).join(" | "));
      await page.locator("[data-hit]").nth(Number(arg("hit", "0"))).click();
      await page.waitForTimeout(6000);
      await shot("picked");
      const save = page.locator("[data-where-save]");
      if (await save.count()) await save.click();
      const t0 = Date.now();
      let was = "";
      while (Date.now() - t0 < Number(arg("secs", "40")) * 1000) {
        const now = (await page.locator("[data-call-line]").first().textContent({ timeout: 500 }).catch(() => "")) ?? "";
        const key = now.replace(/ · .*/, "") + (await page.locator("[data-slate]").evaluateAll((x) => x.map((e) => e.getAttribute("data-slate") + e.getAttribute("data-state")).join()));
        if (key !== was && now) (was = key), await page.waitForTimeout(900), console.log(Math.round((Date.now() - t0) / 1000) + "s", now), await shot("call-sheet");
        await page.waitForTimeout(400);
      }
      const paste = arg("paste", "");
      if (paste) {
        await page.locator("[data-fill-paste]").first().click();
        await page.waitForTimeout(3000);
        await shot("paste-sheet");
        await page.locator("[role=dialog] button").filter({ hasText: /Paste it back/ }).last().click();
        await page.waitForTimeout(800);
        await page.locator("[role=dialog] textarea").last().fill(fs.readFileSync(paste, "utf8"));
        await page.waitForTimeout(800);
        await shot("pasted");
        await page.locator("[role=dialog]").last().locator("button").filter({ hasText: /use|done|save/i }).last().click();
        await page.waitForTimeout(5000);
        await shot("after-paste");
      }
      await page.waitForTimeout(1000);
      await shot("end");
    } else {
      const id = arg("season", "");
      for (const p of has("desk") ? ["desk"] : arg("pages", ",episodes,games").split(",")) {
        await page.goto(p === "desk" ? `${BASE}${arg("desk-path", `/desk/shows/${id}`)}` : `${BASE}/show/${id}${p ? `/${p}` : ""}`, { timeout: 180_000 });
        await page.waitForTimeout(5000);
        const tap = arg("tap", "");
        for (const t of tap.split(";;").filter(Boolean)) await page.locator(t).first().click(), await page.waitForTimeout(2500);
        await shot(p || "show");
        console.log("  at", page.url().replace(BASE, ""), "tabs:", (await page.locator("[role=tab], nav a").allInnerTexts()).map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean).join(" | "));
        if (!tap) await shot(`${p || "show"}-whole`, true);
      }
    }
  } finally {
    await b?.close();
    await bot?.close();
    await c.query("DELETE FROM session WHERE token = $1", [token]);
    await c.end();
  }
})().catch((e) => (console.error(e), process.exit(1)));
