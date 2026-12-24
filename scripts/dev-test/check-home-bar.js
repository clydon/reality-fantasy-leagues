/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// Dev-only: Home's top bar on narrow phones. The wordmark (none on the narrowest, for a couch), the couch's name, Games, Chat, the bell and your picture (the one door to your settings) each
// whole on the screen and none over another, on the new Home and the older one, for somebody on a couch and somebody on none.
//
//   node --env-file=.env.local scripts/dev-test/check-home-bar.js [--who=zt_nd_alex] [--alone=zt_nd_casey] [--widths=320,360,375,390] [--out=<dir>]
//
// Needs the app at BASE on a local database with those people in it (password zt-pass-12345; `--alone=` left empty skips it). Which Home each has is
// put back after. GYS_CLOCK_FILE: the file the server's clock reads, for a world kept at its own moment. Exits 1 on a failure.
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(process.env.AUTH_DATABASE_URL || "")) throw new Error("a local database only");
const OUT = arg("out", ".ui-atlas/home-bar");
let off = 0;
try {
  const c = JSON.parse(fs.readFileSync(process.env.GYS_CLOCK_FILE, "utf8"));
  off = Date.parse(c.at) - c.set;
} catch {
  // The real time.
}
let bad = 0;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const hubOf = async (id) => (await pool.query("SELECT hub FROM user_settings WHERE user_id = $1", [id])).rows[0]?.hub ?? null;
  const setHub = (id, hub) => pool.query("INSERT INTO user_settings (user_id, hub) VALUES ($1, $2) ON CONFLICT (user_id) DO UPDATE SET hub = $2", [id, hub]);
  for (const who of [arg("who", "zt_nd_alex"), arg("alone", "zt_nd_casey")].filter(Boolean)) {
    const id = (await pool.query('SELECT id FROM "user" WHERE username = $1', [who])).rows[0]?.id;
    if (!id) throw new Error(`nobody called ${who} here`);
    const was = await hubOf(id);
    try {
      for (const hub of [null, "today"]) {
        await setHub(id, hub);
        for (const w of arg("widths", "320,360,375,390").split(",").map(Number)) {
          const { page, close } = await open({ user: who, pass: "zt-pass-12345", width: w, height: 700, motion: "off", keep: true });
          if (off) await page.clock.setFixedTime(Date.now() + off);
          await page.goto(`${BASE}/home`, { waitUntil: "load", timeout: 180_000 });
          await page.locator("[data-top-start]").first().waitFor({ timeout: 60_000 });
          await page.waitForTimeout(700);
          const got = await page.evaluate(() => {
            const bar = document.querySelector("[data-top-start]").closest("header");
            const parts = {
              wordmark: bar.querySelector('[aria-label="Game Your Show"]'),
              couch: bar.querySelector("[data-hub-couch]"),
              games: bar.querySelector("[data-top-start] > span"),
              chat: bar.querySelector("[data-door-chat]"),
              you: bar.querySelector("[data-you-door] [data-me-face]"),
            };
            return Object.fromEntries(
              Object.entries(parts)
                .filter(([, e]) => e)
                // The wordmark by its letters: its box can be narrower than what's drawn.
                .map(([k, e]) => [k, (k === "wordmark" ? [...e.children] : [e]).map((x) => x.getBoundingClientRect())])
                .map(([k, rs]) => [k, [Math.round(Math.min(...rs.map((r) => r.left))), Math.round(Math.max(...rs.map((r) => r.right)))]])
            );
          });
          const wrong = [
            !got.you && "no door",
            got.you?.[1] > w - 8 && "your picture is off the edge",
            got.wordmark[1] > got.games[0] - 6 && "Games is on the wordmark",
            got.couch?.[1] > got.games[0] && "Games is on the couch's name",
            got.chat && (got.chat[0] < got.games[1] || got.chat[1] > got.you[0]) && "Chat is on Games or on you",
          ].filter(Boolean);
          if (wrong.length) bad++;
          console.log(`${wrong.length ? "FAIL" : "PASS"}  ${who}, ${hub ? "the older Home" : "the new Home"}, ${w}${wrong.length ? `: ${wrong.join(", ")} ${JSON.stringify(got)}` : ""}`);
          await page.screenshot({ path: path.join(OUT, `${who}-${hub ? "older" : "home"}-${w}.png`), clip: { x: 0, y: 0, width: w, height: 90 } });
          await close();
        }
      }
    } finally {
      await setHub(id, was);
    }
  }
  await pool.end();
  console.log(bad ? `${bad} FAILED` : "all passed");
  process.exitCode = bad ? 1 : 0;
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
