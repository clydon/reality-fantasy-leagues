// Dev-only: taking back something you said in a show's watch along, by its X, at 390 (check-new-watch-along.js's part of it, alone): sam on Episode 4 says a line,
// takes it back, puts it back by Undo and takes it back again; then the same with a GIF sent after it (`gifs`), as the long check does. Says what was sent, what
// the server answered, what the page said, and what's on the screen.
//
//   BASE=http://localhost:3048 node scripts/dev-test/check-take-back.js [--out=<dir>] [--only=line,gifs]
//
// Needs the app at BASE and its local database; new-fixture.js's zt rows only, taken down after.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const path = require("path");
const fs = require("fs");
const { open, BASE } = require("./browser");
const F = require("./new-fixture");
const fakeGifs = require("./fake-gifs");
const opt = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const only = opt("only", "line,gifs").split(",");
const out = opt("out", "");
if (out) fs.mkdirSync(out, { recursive: true });
let failed = 0;
const check = (ok, what, more = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || !more ? "" : `: ${more}`}`);
};

(async () => {
  const pool = new (require("pg").Pool)({ connectionString: process.env.AUTH_DATABASE_URL });
  const gifs = await fakeGifs.start();
  let b = null;
  try {
    const fx = await F.up(pool);
    await pool.query("UPDATE show_seasons SET premiere_date = current_date + 3 - 35, air_time = '20:00' WHERE id = $1", [fx.seasonId]);
    b = await open({ user: F.username("sam"), pass: F.PASSWORD, width: 390, height: 844, motion: "off", headers: { "x-gys-gifs": gifs.url } });
    const p = b.page;
    const shot = (name) => (out ? p.screenshot({ path: path.join(out, `${name}.png`) }) : null);
    const wrote = [];
    p.on("response", async (r) => /\/watch\/4(\/[0-9a-f-]{36})?(\?|$)/.test(r.url()) && r.request().method() !== "GET" && wrote.push(`${r.request().method()} ${r.status()}`));
    p.on("requestfailed", (r) => r.method() !== "GET" && wrote.push(`${r.method()} failed: ${r.failure()?.errorText}`));
    await p.goto(`${BASE}/show/${fx.seasonId}/tonight?page=watch&ep=4`, { waitUntil: "load" });
    await p.locator("[data-watch-start]").waitFor({ timeout: 30_000 });
    await p.waitForTimeout(1500);
    await p.locator('[data-start="stream"]').click();
    await p.locator("[data-watch-start]").waitFor({ state: "detached", timeout: 10_000 });
    await p.waitForTimeout(2500);
    // The bar's box, the line and its X; what's topmost at the X's middle, so a cover over it is named.
    const line = (t) => p.locator("[data-watch-chat] [data-chat-mine]", { hasText: t });
    const kept = async (t) => Number((await pool.query("SELECT count(*) FROM chat_messages WHERE user_id = $1 AND season_id = $2 AND text = $3", [fx.users.sam, fx.seasonId, t])).rows[0].count);
    const back = async (t, what) => {
      wrote.length = 0;
      const x = line(t).locator("[data-take-back]");
      const over = await x.evaluate((el) => { const r = el.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return el === top || el.contains(top) ? null : top?.outerHTML.slice(0, 160); });
      await x.click();
      const gone = await line(t).waitFor({ state: "detached", timeout: 6000 }).then(() => true, () => false);
      const said = (await p.locator("[data-toast]").allInnerTexts().catch(() => [])).join(" / ").replace(/\n/g, " ");
      check(gone, `${what}: gone from the page`, `sent ${wrote.join(", ") || "nothing"}; says "${said}"; ${over ? `covered by ${over}` : "nothing over the X"}`);
      check((await kept(t)) === 0, `${what}: gone from the server`);
      await shot(what.replace(/\W+/g, "-"));
    };
    const say = async (t) => {
      await p.locator("[data-watch-say]").fill(t);
      await p.locator("[data-watch-say]").press("Enter");
      await line(t).waitFor({ timeout: 10_000 });
    };
    if (only.includes("line")) {
      await say("zt: the wrong thing");
      await p.waitForTimeout(700);
      await back("zt: the wrong thing", "taken back");
      await p.waitForTimeout(700);
      await p.getByRole("button", { name: "Undo" }).first().click();
      check(await line("zt: the wrong thing").waitFor({ timeout: 6000 }).then(() => true, () => false), "Undo: it's back");
      await p.waitForTimeout(700);
      await back("zt: the wrong thing", "taken back again");
    }
    if (only.includes("gifs")) {
      await say("zt: with a picture after");
      await p.locator("[data-emoji-open]").click();
      await p.locator("[data-gif-button]").click();
      const sheet = p.locator("[role=dialog][data-open]");
      await sheet.locator("[data-gif]").first().click();
      await p.locator("[data-watch-chat] [data-chat-mine] img").first().waitFor({ timeout: 10_000 });
      await p.waitForTimeout(600);
      await back("zt: with a picture after", "taken back with a GIF under it");
    }
    if (b.errors.length) console.log(`note  the page's errors: ${b.errors.slice(0, 4).join(" | ").slice(0, 500)}`);
  } catch (e) {
    failed++;
    console.log(`FAIL  stopped: ${String(e.message).slice(0, 600)}`);
  } finally {
    await b?.close().catch(() => {});
    await gifs.close();
    await F.down(pool).catch((e) => console.log("fixture down:", e.message));
    await pool.end();
  }
  console.log(failed ? `${failed} FAILED` : "all as it should be");
  process.exit(failed ? 1 : 0);
})();
