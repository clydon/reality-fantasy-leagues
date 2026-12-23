// Dev-only check: light mode is retired (the user, 2026-12-23), so somebody whose account, phone and browser all say light opens dark, from the
// first frame. As a zt person with user_settings.theme 'studio', a phone on light, 4.1's `gys_theme=studio` cookie and the older design's own
// `rfl.theme` "light" in the browser: signed out and in, each page's server HTML is dark, every frame drawn while it loads is (the ground at the page's
// two top corners and its foot is never light), it still is once it has settled, and Settings has no Appearance and no gap where it stood.
//
//   BASE=http://localhost:3042 node scripts/dev-test/check-dark-only.js [--user=zt_nd_alex] [--shots=<dir>] [--height=844]
//
// Any build, on a local database with that person in it (tonight-lab-world.js, new-fixture.js); their theme is put back as it was. Exit 1 on a failure.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const user = arg("user", "zt_nd_alex");
const shots = arg("shots", "");
const height = Number(arg("height", "844"));
if (!/^zt/.test(user)) throw new Error("a zt person only");
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.AUTH_DATABASE_URL ?? "")) throw new Error("a local database only");
let bad = 0;
const say = (ok, what) => { if (!ok) bad++; console.log(`${ok ? "PASS" : "FAIL"}  ${what}`); };

(async () => {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const me = (await pool.query(`SELECT u.id, s.theme FROM "user" u LEFT JOIN user_settings s ON s.user_id = u.id WHERE u.username = $1`, [user])).rows[0];
  if (!me) throw new Error(`no ${user} here`);
  await pool.query("INSERT INTO user_settings (user_id, theme) VALUES ($1, 'studio') ON CONFLICT (user_id) DO UPDATE SET theme = 'studio'", [me.id]);
  const show = (await pool.query("SELECT season_id AS id FROM show_follows WHERE user_id = $1 LIMIT 1", [me.id])).rows[0]?.id;
  if (shots) fs.mkdirSync(shots, { recursive: true });
  try {
    for (const inside of [false, true]) {
      const b = await open({ height, ...(inside ? { user, pass: "zt-pass-12345", keep: true } : {}) });
      const { page } = b;
      await page.emulateMedia({ colorScheme: "light" });
      await page.context().addCookies([{ name: "gys_theme", value: "studio", url: BASE }]);
      // Every frame from the document's own start: what's behind the page, and whether <html> says dark.
      await page.addInitScript(() => {
        try { localStorage.setItem("rfl.theme", "light"); } catch { /* no storage here */ }
        const seen = (window.__grounds = []);
        const look = () => {
          const root = document.documentElement;
          if (document.body) {
            const c = [getComputedStyle(root).backgroundColor, getComputedStyle(document.body).backgroundColor].join(" ") + (root.classList.contains("dark") ? "" : " LIGHT");
            if (seen.at(-1) !== c) seen.push(c);
          }
          requestAnimationFrame(look);
        };
        look();
      });
      const cdp = await page.context().newCDPSession(page);
      const film = [];
      cdp.on("Page.screencastFrame", (f) => { film.push(f.data); void cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {}); });
      const pages = inside ? ["/home", "/settings", ...(show ? ["tonight", "episodes", "games", "cast", "chat"].map((t) => `/show/${show}/${t}`) : []), "/account", "/no-such-page"] : ["/", "/welcome", "/signin", "/account", "/no-such-page"];
      for (const at of pages) {
        const name = `${inside ? "in" : "out"} ${at.replace(/[0-9a-f-]{36}/, "#")}`;
        const html = await (await page.context().request.get(BASE + at)).text();
        const tag = (html.match(/<html[^>]*>/) ?? [""])[0];
        film.length = 0;
        await page.goto("about:blank");
        await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
        await page.goto(BASE + at, { waitUntil: "load" });
        await b.quiet(700, 20000);
        await page.waitForTimeout(500);
        await cdp.send("Page.stopScreencast");
        const grounds = await page.evaluate(() => window.__grounds);
        // How light the frames are, a corner either side and the foot; the browser's own blank one before the page has painted isn't the page's.
        const lights = [];
        for (const png of film) lights.push(await page.evaluate(async (s) => {
          const i = new Image();
          await new Promise((ok) => { i.onload = ok; i.src = `data:image/png;base64,${s}`; });
          const c = document.createElement("canvas"); c.width = i.width; c.height = i.height;
          const g = c.getContext("2d"); g.drawImage(i, 0, 0);
          const all = g.getImageData(0, 0, i.width, i.height).data;
          let light = 0;
          for (let k = 0; k < all.length; k += 4) if (all[k] + all[k + 1] + all[k + 2] > 600) light++;
          return light / (all.length / 4);
        }, png));
        while (lights.length && lights[0] > 0.999) lights.shift();
        const dark = grounds.every((g) => !/LIGHT/.test(g) && (g.match(/rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)/g) ?? []).every((x) => { const [r, gg, bb, a = 1] = x.match(/[\d.]+/g).map(Number); return a === 0 || r + gg + bb < 200; }));
        say(/class="[^"]*\bdark\b/.test(tag), `${name}: the server's own HTML is dark`);
        say(dark && grounds.length > 0, `${name}: dark at every step (${grounds.length} ground${grounds.length === 1 ? "" : "s"}${dark ? "" : `: ${grounds.join(" | ")}`})`);
        say(lights.every((l) => l < 0.6), `${name}: no light frame (${lights.length} drawn, the lightest ${Math.round(Math.max(0, ...lights) * 100)}% light)`);
        const bars = await page.evaluate(() => [...document.querySelectorAll('meta[name="theme-color"]')].map((m) => `${m.content}${m.media ? ` ${m.media}` : ""}`).join());
        say(bars === "#0b0e15", `${name}: the phone's bars dark (${bars})`);
        if (at === "/settings" || at === "/account") {
          const words = await page.evaluate(() => document.body.innerText);
          say(!/Appearance|Same as phone|Match device|\bLight\b/.test(words), `${name}: nothing about light or dark to choose`);
        }
        if (at === "/settings") say((await page.locator('[data-setting="hub"]').count()) === 1, `${name}: the new Home's switch is there`);
        if (shots) await page.screenshot({ path: path.join(shots, `${name.replace(/\W+/g, "-")}.png`), fullPage: true });
      }
      await b.close();
    }
  } finally {
    await pool.query("UPDATE user_settings SET theme = $2 WHERE user_id = $1", [me.id, me.theme ?? "night"]);
    await pool.end();
  }
  console.log(bad ? `${bad} FAILED` : "all pass");
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
