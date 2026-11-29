// Dev-only check: Tonight's motion as marked chapters (docs/PLAN-tonight-e.md slice 4, docs/design-round/tonight-e-motion-pfd.md).
// On new-fixture.js's ZT Survivor 51 with Episode --ep on air (--ago minutes in), signed in as alex at --width:
//   arrive   the timeline arrives once (data-arrive) and the card's words rise in beside its mark (.nd-ep-arriving); nothing
//            flies from the timeline into the card (taken out 2026-11-29: no .nd-ep-ghost); every animation touches only
//            transform and opacity (the house rule, motion.js offProps).
//   pin      scrolled into You last watched, its heading pins (data-pinned) and the chapter's rows below the first view rise in.
//   tap      the timeline's filled chip goes to You last watched and rings its mark once; the outlined one to the card; the rest of
//            the timeline still opens where everyone is.
//   again    Episodes and back to Tonight: no second arrival (once a visit).
//   reduce   with reduced motion: nothing moving but opacity, no row left hidden.
// Puts back the season's air time after. Local database only; touches only zt rows; nothing real.
//
//   node scripts/dev-test/check-tonight-motion.js [--ep=6] [--ago=30] [--width=390] [--film=<dir> [--who=alex] [--name=tonight-on]]
//
// --film: instead of the checks, films --who's arrival on Tonight and a slow scroll down through You last watched to Stats and
// back, with motion on, as <dir>/<name>.webm (a screenshot story's motion frame).
//
// Needs the dev server (BASE, http://localhost:3000 by default) running this checkout.
require("dotenv").config({ path: ".env.local", quiet: true });
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const fixture = require("./new-fixture");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const EP = Number(arg("ep", "6")), AGO = Number(arg("ago", "30")), W = Number(arg("width", "390"));
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-tonight-motion runs against a local database only");

let failed = 0;
const check = (ok, what) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}`);
  if (!ok) failed++;
};
// Counts the flight's copies as they're added (the Web Animations API flight isn't a CSS animation the recorder sees).
const countGhosts = () => {
  window.__ghosts = 0;
  // The dev overlay's portal sits over the page and takes taps.
  document.addEventListener("DOMContentLoaded", () => {
    const st = document.createElement("style");
    st.textContent = "nextjs-portal{display:none!important}";
    document.head.appendChild(st);
  });
  new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => n.classList?.contains("nd-ep-ghost") && window.__ghosts++))).observe(document, { childList: true, subtree: true });
};

(async () => {
  const pool = new Pool({ connectionString: DB });
  const fx = await fixture.up(pool);
  const sid = fx.seasonId;
  const { rows: was } = await pool.query("SELECT premiere_date, air_time FROM show_seasons WHERE id = $1", [sid]);
  const closers = [];
  try {
    await pool.query(
      `UPDATE show_seasons SET premiere_date = ((now() AT TIME ZONE air_tz) - make_interval(mins => $2))::date - 7 * ($3 - 1),
         air_time = ((now() AT TIME ZONE air_tz) - make_interval(mins => $2))::time WHERE id = $1`,
      [sid, AGO, EP]
    );
    const url = `${BASE}/show/${sid}/tonight`;

    const FILM = arg("film", null);
    if (FILM) {
      const fs = require("fs");
      const path = require("path");
      fs.mkdirSync(FILM, { recursive: true });
      const tmp = path.join(FILM, `.rec-${Date.now()}`);
      const v = await open({ user: fixture.username(arg("who", "alex")), pass: fixture.PASSWORD, width: W, height: 844, motion: "on", video: tmp });
      await v.page.context().addInitScript(countGhosts);
      await v.page.goto(url, { waitUntil: "load" });
      await v.page.locator("[data-start-card], [data-up-next-card]").first().waitFor({ timeout: 30000 });
      await v.page.waitForTimeout(3200);
      // Down slowly: the chapter's heading pins, its rows rise in, then Stats' run fills; then back to the top.
      const top = await v.page.locator("[data-chapter='past']").evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
      const steps = async (to, ms) => {
        const from = await v.page.evaluate(() => window.scrollY);
        for (let i = 1; i <= 24; i++) {
          await v.page.evaluate((y) => window.scrollTo(0, y), from + ((to - from) * i) / 24);
          await v.page.waitForTimeout(ms / 24);
        }
      };
      await steps(top - 300, 1400);
      await steps(top + 2, 900);
      await v.page.waitForTimeout(1400);
      await steps(top + 650, 1400);
      await v.page.waitForTimeout(1000);
      await steps(await v.page.evaluate(() => document.body.scrollHeight - innerHeight), 1400);
      await v.page.waitForTimeout(1600);
      await steps(0, 1400);
      await v.page.waitForTimeout(2200);
      const video = v.page.video();
      const saving = video ? video.saveAs(path.join(FILM, `${arg("name", "tonight-on")}.webm`)) : null;
      await v.page.close();
      await saving;
      await v.close();
      fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
      console.log(`FILMED ${path.join(FILM, `${arg("name", "tonight-on")}.webm`)}`);
      return;
    }

    // arrive, pin, again: motion on, every animation recorded.
    const b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: W, height: 844, motion: "on", watch: true });
    closers.push(b.close);
    await b.page.context().addInitScript(countGhosts);
    await b.page.goto(url, { waitUntil: "load" });
    await b.page.locator("[data-start-card], [data-up-next-card]").first().waitFor({ timeout: 30000 });
    await b.page.waitForTimeout(2000);
    check((await b.page.evaluate(() => window.__ghosts)) === 0, "arrive: nothing flies from the timeline into the card");
    check((await b.page.locator("[data-ruler][data-arrive]").count()) === 1, "arrive: the timeline arrives");
    check((await b.page.locator(".nd-ep-arriving").count()) === 1, "arrive: the card's words rise in beside its mark");
    await b.page.locator("[data-chapter-head]").evaluate((el) => window.scrollTo(0, el.closest("section").getBoundingClientRect().top + window.scrollY + 2));
    await b.page.waitForTimeout(600);
    check((await b.page.locator("[data-chapter-head][data-pinned]").count()) === 1, "pin: You last watched's heading pins");
    await b.page.evaluate(() => window.scrollBy(0, 700));
    await b.page.waitForTimeout(900);
    check((await b.page.locator("[data-chapter='past'] .nd-ep-in").count()) > 0, "pin: the chapter's rows below the first view rise in");
    check((await b.page.locator("[data-chapter='past'] .nd-ep-pre").evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().bottom < innerHeight).length)) === 0, "pin: no row in view is left hidden");
    // The timeline's faces sliding into place by `left` (progress.tsx data-ruler-mark) predate this plan: its "Noticed, not fixed".
    const off = b.motion.offProps(await b.motion.seen()).filter((x) => !(x.props.length === 1 && x.props[0] === "left"));
    check(off.length === 0, `every animation is transform or opacity${off.length ? `: ${off.map((x) => `${x.name} ${x.props.join("/")} on ${x.target}`).join("; ")}` : ""}`);
    // tap: the timeline's filled chip goes to You last watched and rings its mark; its outlined one back to the card; elsewhere on
    // the timeline is still where everyone is.
    await b.page.evaluate(() => window.scrollTo(0, 0));
    await b.page.waitForTimeout(400);
    await b.page.locator('[data-ruler-door="you"]').click();
    const rang = await b.page.waitForSelector('#tonight-past [data-mark="you"].nd-ep-ping', { timeout: 2000 }).then(() => true, () => false);
    const at = await b.page.evaluate(() => document.getElementById("tonight-past").getBoundingClientRect().top - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nd-top")) || 0));
    check(rang && Math.abs(at) < 8, `tap: the filled chip goes to You last watched and rings its mark (${rang ? "rang" : "no ring"}, ${Math.round(at)} px off)`);
    await b.page.evaluate(() => window.scrollTo(0, 0));
    await b.page.waitForTimeout(400);
    await b.page.locator('[data-ruler-door="next"]').click();
    const rangNext = await b.page.waitForSelector('[data-start-card] [data-mark="next"].nd-ep-ping, [data-up-next-card] [data-mark="next"].nd-ep-ping', { timeout: 2000 }).then(() => true, () => false);
    check(rangNext, "tap: the outlined chip goes to the card and rings its mark");
    await b.page.evaluate(() => window.scrollTo(0, 0));
    await b.page.waitForTimeout(400);
    // (The page keeps closed sheets as hidden dialogs: count the visible ones.)
    const shown = () => b.page.locator('[role="dialog"]').evaluateAll((els) => els.filter((e) => e.checkVisibility()).length);
    const before = await shown();
    await b.page.locator("[data-ruler-open]").click({ position: { x: 30, y: 12 } });
    await b.page.waitForTimeout(1200);
    check((await shown()) > before, "tap: the rest of the timeline still opens where everyone is");
    await b.page.keyboard.press("Escape");
    await b.page.waitForTimeout(500);
    await b.page.evaluate(() => window.scrollTo(0, 0));
    await b.page.locator('a[href$="/episodes"]').first().click();
    await b.page.waitForTimeout(1500);
    await b.page.locator('a[href$="/tonight"]').first().click();
    await b.page.locator("[data-start-card], [data-up-next-card]").first().waitFor({ timeout: 30000 });
    await b.page.waitForTimeout(1500);
    check((await b.page.locator("[data-ruler][data-arrive]").count()) === 0, "again: back on Tonight, no second arrival");
    check(b.errors.length === 0, `no page errors${b.errors.length ? `: ${b.errors.slice(0, 3).join(" | ")}` : ""}`);

    // reduce: the still design.
    const r = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: W, height: 844, motion: "reduce", watch: true });
    closers.push(r.close);
    await r.page.context().addInitScript(countGhosts);
    await r.page.goto(url, { waitUntil: "load" });
    await r.page.locator("[data-start-card], [data-up-next-card]").first().waitFor({ timeout: 30000 });
    await r.page.waitForTimeout(1500);
    await r.page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await r.page.waitForTimeout(800);
    check((await r.page.locator(".nd-ep-pre").count()) === 0, "reduce: no row hidden for a rise");
    const moved = (await r.motion.seen()).filter((x) => x.props.some((p) => p !== "opacity"));
    check(moved.length === 0, `reduce: nothing moves${moved.length ? `: ${moved.map((x) => `${x.name} on ${x.target}`).join("; ")}` : ""}`);
  } finally {
    for (const c of closers) await c().catch(() => undefined);
    await pool.query("UPDATE show_seasons SET premiere_date = $2, air_time = $3 WHERE id = $1", [sid, was[0].premiere_date, was[0].air_time]);
    await pool.end();
  }
  console.log(failed ? `${failed} failed` : "all passed");
  process.exitCode = failed ? 1 : 0;
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
