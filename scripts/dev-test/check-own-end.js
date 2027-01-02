// Dev-only check of a reveal's end in games at your own pace (src/new/show/reveal-end.tsx): one yellow (your move for the next episode, with Back to the show in plain words; with none, Back is the yellow), Back from that episode's page is the
// card you left, the page loaded again opens on the card it was on, Back on the first card is the page under it, and one that's been closed stays closed. On pace-night-fixture.js's casey.
//
//   BASE=http://localhost:3042 node scripts/dev-test/check-own-end.js [--width=412 --height=760] [--shots=<dir>] [--games=3] [--leave=back: out by Back, a card at a time] [--keep]
//
// Brings pace-night-fixture.js up and takes it down (--keep leaves it). It IS new-fixture's zt_nd couch: never beside another check on it. A local database only. Prints PASS/FAIL, exits 1 on a FAIL.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const fixture = require("./pace-night-fixture");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-own-end runs against a local database only");
const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const width = Number(opt("width", 412)), height = Number(opt("height", 760)), SHOTS = opt("shots", null);
let bad = 0;
const check = (ok, what, saw) => {
  if (!ok) bad++;
  console.log(`${ok ? "PASS" : "FAIL"} ${what}${ok || saw === undefined ? "" : `: ${JSON.stringify(saw)}`}`);
};

(async () => {
  const pool = new Pool({ connectionString: DB });
  const w = await fixture.up(pool, { games: Number(opt("games", 3)), seen: 3, through: 9, moves: "in" });
  const next = w.episode + 1;
  const s = await open({ user: "zt_nd_casey", pass: "zt-pass-12345", width, height });
  const p = s.page;
  const sheet = '[aria-label="The reveal"]:not([aria-hidden="true"])';
  const shot = async (name) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, `${name}.png`) }); } };
  const head = () => p.evaluate((q) => { const d = document.querySelector(q); return d ? { beat: d.querySelector("[data-beat]")?.dataset.beat ?? null, text: (d.querySelector("[data-stage]") ?? d).innerText.replace(/\s+/g, " ").trim().slice(0, 200) ?? "", back: !!d.querySelector("[data-reveal-back]") } : null; }, sheet);
  const tap = async () => {
    // (A game's own page, and the list of them, go on by their button; every other card by a tap on it.)
    const on = p.locator(`${sheet} [data-next]:visible`).first();
    if (await on.count()) return void (await on.click(), await p.waitForTimeout(600));
    const b = await p.locator(`${sheet} [data-stage]`).first().boundingBox();
    await p.mouse.click(b.x + b.width * 0.7, b.y + 8);
    await p.waitForTimeout(600);
  };
  try {
    await p.goto(`${BASE}/show/${w.seasonId}/tonight`, { waitUntil: "load" });
    const seen = p.locator("[data-progress-pace]:visible, [data-start-seen]:visible, [data-seen-it-yes]:visible").first();
    await seen.waitFor({ timeout: 30000 });
    await p.waitForTimeout(1000);
    await seen.click();
    const yes = p.locator("[role=dialog] [data-step-guard-yes]:visible, [data-reveal-yes]:visible, [data-pace-reveal-anyway]:visible, [role=dialog] [data-seen-it-yes]:visible").first();
    if (await yes.waitFor({ timeout: 4000 }).then(() => true, () => false)) await yes.click();
    await p.locator(`${sheet} [data-beat]`).waitFor({ timeout: 30000 });
    await p.waitForTimeout(1200);
    await tap();
    const was = await head();
    await p.reload({ waitUntil: "load" });
    await p.locator(`${sheet} [data-beat]`).waitFor({ timeout: 30000 }).catch(() => {});
    await p.waitForTimeout(1200);
    const now = await head();
    check(now?.beat === was.beat, "the page loaded again opens on the card it was on", [was, now]);
    const marked = async () => (await pool.query(`select max(results_seen_through) at from league_memberships where user_id = (select id from "user" where username = 'zt_nd_casey')`)).rows[0].at;
    const markWas = await marked();
    await p.goBack();
    await p.waitForTimeout(1000);
    const first = await head();
    check(first?.beat && first.beat !== was.beat, "Back is the card before it", first);
    await p.reload({ waitUntil: "load" });
    await p.locator(`${sheet} [data-beat]`).waitFor({ timeout: 30000 }).catch(() => {});
    await p.waitForTimeout(1200);
    check((await head())?.beat === first?.beat, "loaded again on the first card, it's the first card", await head());
    check((await marked()) === markWas, "and nothing more was marked as seen", [markWas, await marked()]);
    for (let i = 0; i < 40 && !(await head())?.back; i++) await tap();
    await p.waitForTimeout(1200);
    await shot(`own-end-${width}`);
    const look = await p.evaluate((q) => {
      const d = document.querySelector(q);
      const at = (e) => e && { words: e.innerText.replace(/\s+/g, " ").trim(), y: Math.round(e.getBoundingClientRect().y), bottom: Math.round(e.getBoundingClientRect().bottom), paint: getComputedStyle(e).backgroundColor };
      return { watch: at(d.querySelector("[data-watch-next]")), back: at(d.querySelector("[data-reveal-back]")), yellow: [...d.querySelectorAll("button")].filter((b) => { const [r, g, c] = getComputedStyle(b).backgroundColor.match(/[\d.]+/g).map(Number); return r > 230 && g > 170 && c < 90; }).map((b) => b.innerText.trim()), high: innerHeight };
    }, sheet);
    check(look.watch && look.watch.words.includes(`Episode ${next}`), `Watch Episode ${next} is there`, look);
    // (What's yours to do for the next one comes first, where there's something; Watch never is the yellow.)
    const isBack = /^Back to /.test(look.yellow[0] ?? "");
    check(look.yellow.length === 1 && (isBack || new RegExp(`^(?!Watch).*Episode ${next}$`).test(look.yellow[0])) && look.back && /^Back to /.test(look.back.words) && /, 0\)$/.test(look.back.paint) === !isBack, "one yellow: what's yours to do, with Back in plain words, or Back itself", look);
    check(look.back && look.back.bottom <= look.high, "all of them on the screen", look);
    const end = await head();
    if (look.watch) {
      await p.locator(`${sheet} [data-watch-next]`).click();
      await p.waitForTimeout(2500);
      check(new RegExp(`page=watch&ep=${next}`).test(p.url()), "Watch opens that episode's page", p.url());
      await p.goBack();
      await p.waitForTimeout(2000);
      check((await head())?.beat === end.beat, "and Back from it is the card you left", [end, await head()]);
      if (args.includes("--leave=back")) {
        let steps = 0;
        for (; steps < 40 && (await head()); steps++) {
          await p.goBack();
          await p.waitForTimeout(500);
        }
        check(steps > 1 && steps < 40 && /\/tonight$/.test(new URL(p.url()).pathname), "Back goes a card at a time, and on the first one it's the page under it", [steps, p.url()]);
      } else {
        await p.locator(`${sheet} [data-reveal-back]`).click();
        await p.waitForTimeout(1200);
        check(!(await head()), "Back to the show leaves the reveal", await head());
      }
      await p.reload({ waitUntil: "load" });
      await p.waitForTimeout(4000);
      check(!(await head()) && /\/tonight$/.test(new URL(p.url()).pathname), "and the page loaded again is just the page", [p.url(), await head()]);
    }
    check(!s.errors.length, "no page errors", s.errors);
  } catch (e) {
    check(false, e.message.split("\n")[0]);
    await shot(`own-end-${width}-failed`);
  } finally {
    await s.close();
    if (!args.includes("--keep")) await fixture.down(pool);
    await pool.end();
  }
  console.log(bad ? `${bad} FAILED` : "all good");
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
