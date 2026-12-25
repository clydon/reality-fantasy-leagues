// Dev-only check of Tonight A 2.0's motion on the real route (src/new/show/tonight/motion.tsx LookProvider, look.ts), in a real browser
// at 390: news since your last look on this phone and nothing else, never where nobody can see it.
//   - a first look plays the package (the answer rises), the same look again is settled, and Games and back never plays it twice;
//   - from Home the Tune in bumper folds into Tonight's header (Back runs its reverse), and the news waits until the bumper has gone;
//   - only the couch moved: their faces ride, the answer is settled;
//   - reduced motion: a fade; storage blocked or a broken kept look: the page reads whole;
//   - sam, behind: the reveal closed back onto Tonight plays the episode it told, the strip and the recap on it (this one WRITES sam's
//     mark: --reveal, last, then put the world up again).
// Needs: tonight-lab-world.js up --stage=after, and the dev server at BASE on its fake clock. zt people only.
//
//   BASE=http://localhost:3031 node scripts/dev-test/check-tonight-look.js [--reveal]
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");

const WORLD = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "world.json"), "utf8"));
const CLOCK = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "clock.json"), "utf8"));
const TONIGHT = `${BASE}/show/${WORLD.seasonId}/tonight`;
let failures = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail !== "" ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail)})` : ""}`);
  if (!ok) failures++;
};

// Every frame: where the answer's line is in its rise, and whether the bumper or the reveal is over the page.
const WATCH = () => {
  window.__rise = [];
  const tick = () => {
    const line = document.querySelector("[data-a2-answer] h1 span span");
    const t = line ? new DOMMatrix(getComputedStyle(line).transform).m42 : null;
    const tune = document.querySelector("[data-tune-in]");
    const reveal = [...document.querySelectorAll("[role=dialog][aria-label='The reveal']")].some((d) => d.getAttribute("aria-hidden") !== "true");
    window.__rise.push({ at: performance.now(), y: t, over: !!tune || reveal });
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};
const rise = (page) => page.evaluate(() => window.__rise);
const forget = (page) => page.evaluate(() => (window.__rise = []));
const played = (r) => r.some((x) => x.y != null && x.y > 4) && r.at(-1).y === 0;
const movingUnder = (r) => r.some((x, i) => i && x.over && r[i - 1].y != null && x.y != null && Math.abs(x.y - r[i - 1].y) > 0.5);

(async () => {
  const phone = async (who, o = {}) => {
    const b = await open({ user: `zt_nd_${who}`, pass: "zt-pass-12345", keep: true, ...o });
    await b.page.clock.setSystemTime(Date.parse(CLOCK.at) + (Date.now() - CLOCK.set));
    await b.page.context().addInitScript(WATCH);
    return b;
  };
  const ready = async (page) => {
    await page.locator("[data-a2-answer] h1").waitFor({ timeout: 60000 });
    await page.waitForTimeout(2200);
  };

  if (process.argv.includes("--reveal")) {
    const s = await phone("sam");
    await s.page.goto(TONIGHT, { waitUntil: "domcontentloaded" });
    await ready(s.page);
    await forget(s.page);
    await s.page.locator("[data-start-seen], [data-seen-it-yes]").first().click();
    // Behind by two: the guard asks which (Yes, Ep 7).
    const yes = s.page.locator("[data-reveal-yes], [data-step-guard-yes]").filter({ visible: true });
    await s.page.waitForTimeout(900);
    if (!(await s.page.locator("[role=dialog][aria-label='The reveal'][aria-hidden=false]").count())) await yes.last().click();
    await s.page.locator("[role=dialog][aria-label='The reveal'][aria-hidden=false]").waitFor({ timeout: 30000 });
    await s.page.waitForTimeout(3500);
    await s.page.goBack();
    await s.page.waitForTimeout(3500);
    const r = await rise(s.page);
    const at = await s.page.evaluate(() => ({ answer: document.querySelector("[data-a2-answer]").textContent, ring: document.querySelector("[data-season-strip] [aria-current=true]")?.getAttribute("aria-label") ?? null, last: document.querySelector("[data-a2-last-time]")?.getAttribute("data-a2-last-time") }));
    check(played(r), "the reveal closed onto Tonight: its news plays");
    check(!movingUnder(r), "and never under the reveal");
    check(/Watched Ep 7/.test(at.answer) && /^Episode 7/.test(at.ring ?? "") && at.last === "7", "the answer, the strip and the recap are on Ep 7", at);
    check((await s.page.locator("[data-left-reveal]").count()) === 1, "a reveal left early is offered again");
    check(!s.errors.length, "no page errors", s.errors);
    await s.close();
    process.exit(failures ? 1 : 0);
  }

  const a = await phone("alex");
  await a.page.goto(TONIGHT, { waitUntil: "domcontentloaded" });
  await ready(a.page);
  check(played(await rise(a.page)), "a first look plays the news");
  await a.page.reload({ waitUntil: "domcontentloaded" });
  await ready(a.page);
  check(!played(await rise(a.page)), "the same look again is settled");
  // Your mark was a week back, then Games and back.
  const back = (f) => a.page.evaluate(f, `gys-tonight-look:`);
  await back((k) => {
    const key = Object.keys(localStorage).find((x) => x.startsWith(k));
    const v = JSON.parse(localStorage.getItem(key));
    localStorage.setItem(key, JSON.stringify({ ...v, mark: v.mark - 1 }));
  });
  await a.page.reload({ waitUntil: "domcontentloaded" });
  await ready(a.page);
  check(played(await rise(a.page)), "your mark moved since: the news plays");
  await a.page.locator(".nd-tabbar a, .nd-tabbar button").filter({ hasText: "Games" }).click();
  await a.page.waitForTimeout(1500);
  await forget(a.page);
  await a.page.locator(".nd-tabbar a, .nd-tabbar button").filter({ hasText: "Tonight" }).click();
  await ready(a.page);
  check(!played(await rise(a.page)), "Games and back: settled");

  // Only the couch moved.
  await back((k) => {
    const key = Object.keys(localStorage).find((x) => x.startsWith(k));
    const v = JSON.parse(localStorage.getItem(key));
    const other = Object.keys(v.people).find((p) => v.people[p] === v.mark && p !== key.split(":")[1]);
    localStorage.setItem(key, JSON.stringify({ ...v, people: { ...v.people, [other]: v.mark - 1 } }));
  });
  await a.page.addInitScript(() => {
    window.__ride = 0;
    const look = () => {
      for (const s of document.querySelectorAll("[data-season-strip] [data-ep='8'] > div:first-child > span")) window.__ride = Math.max(window.__ride, Math.abs(new DOMMatrix(getComputedStyle(s).transform).m41));
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await a.page.reload({ waitUntil: "domcontentloaded" });
  await ready(a.page);
  const ride = await a.page.evaluate(() => window.__ride);
  check(!played(await rise(a.page)) && ride > 40, "only the couch moved: their face rides, the answer is settled", { ride });

  // From Home, under the bumper.
  await a.page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("gys-tonight-look:")).forEach((k) => localStorage.removeItem(k)));
  await a.page.goto(`${BASE}/home`, { waitUntil: "domcontentloaded" });
  // By Go to show, under its name, once Home is on it.
  const tile = a.page.locator(`[data-tile="${WORLD.seasonId}"]`);
  await tile.waitFor({ timeout: 60000 });
  if (!(await a.page.locator(`[data-tile="${WORLD.seasonId}"][aria-current]`).count())) await tile.click();
  const card = a.page.locator(`[data-door="${WORLD.seasonId}"] a`).first();
  await card.waitFor({ timeout: 60000 });
  await a.page.waitForTimeout(1500);
  await card.click();
  await a.page.locator("[data-tune-in=go]").waitFor({ timeout: 10000 });
  await a.page.locator("[data-tune-in]").waitFor({ state: "detached", timeout: 30000 });
  await a.page.waitForTimeout(2200);
  const r = await rise(a.page);
  check(played(r), "from Home: the news plays");
  check(!movingUnder(r), "and only once the bumper has gone");
  await a.page.getByRole("button", { name: "Home" }).click();
  check(await a.page.locator("[data-tune-in=back]").waitFor({ state: "attached", timeout: 3000 }).then(() => true, () => false), "Back: the header drops into the show's card");
  await a.page.waitForTimeout(1200);
  check(!a.errors.length, "no page errors", a.errors);
  await a.close();

  // Reduced motion: nothing rises.
  const q = await phone("alex", { motion: "reduce" });
  await q.page.goto(TONIGHT, { waitUntil: "domcontentloaded" });
  await ready(q.page);
  const whole = (page) => page.waitForFunction(() => [...document.querySelectorAll("[data-a2-answer], [data-season-strip], [data-a2-couch]")].every((e) => e.checkVisibility({ opacityProperty: true })) && [...document.querySelectorAll("[data-a2-answer] *, [data-season-strip] *")].every((e) => e.tagName === "IMG" || e.closest("[aria-hidden]") || +getComputedStyle(e).opacity > 0), null, { timeout: 15000 }).then(() => true, () => false);
  check(!(await rise(q.page)).some((x) => x.y > 1) && (await whole(q.page)), "reduced motion: a fade, everything shown");
  await q.close();

  // A phone that keeps nothing, and one that kept something broken.
  const n = await phone("alex");
  await n.page.addInitScript(() => {
    const deny = () => {
      throw new DOMException("blocked", "SecurityError");
    };
    Storage.prototype.getItem = deny;
    Storage.prototype.setItem = deny;
  });
  await n.page.goto(TONIGHT, { waitUntil: "domcontentloaded" });
  await ready(n.page);
  check(await whole(n.page), "storage blocked: Tonight reads whole");
  await n.close();
  const k = await phone("alex");
  await k.page.goto(TONIGHT, { waitUntil: "domcontentloaded" });
  await ready(k.page);
  await k.page.evaluate(() => Object.keys(localStorage).filter((x) => x.startsWith("gys-tonight-look:")).forEach((x) => localStorage.setItem(x, "{oops")));
  await k.page.reload({ waitUntil: "domcontentloaded" });
  await ready(k.page);
  const kr = await rise(k.page);
  const kw = await whole(k.page);
  check(played(kr) && kw, "a broken kept look: a first look again", { played: played(kr), whole: kw });
  await k.close();
  process.exit(failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
