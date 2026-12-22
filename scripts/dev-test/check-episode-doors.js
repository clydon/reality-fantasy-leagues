// Dev-only: the doors between a show's Castaways (docs/PLAN-every-stat.md) and its Episodes (docs/PLAN-episodes-tab.md), walked both ways at 390
// as someone who plays, each time with Back after:
//
//   in      a stat's night ("All of Episode 8"), its Add, someone's story ("Something wrong"), an older ?flag= link (a runner's job:
//           check-never-left.js)
//   out     someone's season from their night and from the one still to air, a moment's "Everyone, all season" from a card and off the page
//   back    named for where you were and there, from a sheet opened on the way; Home with nothing behind; the phone's own back
//   again   Back finds the page as it was left (the episode turned to, no sheet opened again); the same door once more is that episode
//
//   node scripts/dev-test/episodes-lab-world.js up --stage=complete      (--stage=after for the one still to air too)
//   BASE=http://localhost:3032 node scripts/dev-test/check-episode-doors.js [--only=in,out] [--shots=<dir>] [--width=390]
//
// The server on the world's clock (tonight-lab-world.js's header). Reads only; zt people only. The frames show real show pictures: keep them
// under .ui-atlas. Exits 1 on a failure.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");

const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const W = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "world.json"), "utf8"));
const C = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "clock.json"), "utf8"));
const only = arg("only").split(",").filter(Boolean);
const SHOTS = arg("shots");
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const complete = W.stage === "complete";
let bad = 0;
const check = (ok, what, more = "") => {
  if (!ok) bad++;
  console.log(`  ${ok ? "ok " : "NOT"} ${what}${ok || more === "" ? "" : `: ${more}`}`);
};
const [DEVIN, KRISTIN] = ["Devin Way", "Kristin Flickinger"];

(async () => {
  const { page: p, close } = await open({ user: "zt_nd_alex", pass: "zt-pass-12345", width: Number(arg("width", "390")), height: 844, motion: "reduce", keep: true });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript((by) => {
    const D = Date;
    window.Date = class extends D {
      constructor(...a) {
        if (a.length) super(...a);
        else super(D.now() + by);
      }
      static now() {
        return D.now() + by;
      }
    };
  }, Date.parse(C.at) - C.set);
  const show = `${BASE}/show/${W.seasonId}`;
  const settle = (ms = 700) => p.waitForTimeout(ms);
  // Opened and settled: a tap in the third of a second after a kept page's answers land does nothing, by design (kept-reads.tsx onTap), and a
  // check taps faster than a person.
  const go = async (to) => {
    await p.goto(`${show}${to}`, { waitUntil: "load" });
    await settle(2000);
  };
  const back = async () => (await p.locator("[data-back]").first().innerText()).trim();
  const goBack = () => p.locator("[data-back]").first().click();
  const at = () => decodeURIComponent(p.url().replace(show, ""));
  const stat = (key) => p.locator(key ? `[data-stat-page="${key}"]` : "[data-stat-page]").first().waitFor({ timeout: 30000 });
  const person = (name) => p.locator(`[data-person-page="${name}"]`).waitFor({ timeout: 30000 });
  const episode = (n) => p.locator(`[data-record="${n}"]`).waitFor({ timeout: 30000 });
  const sheets = () => p.locator('[role="dialog"][aria-hidden="false"], [role="dialog"][data-open], [role="dialog"][data-state="open"]').count();
  let shots = 0;
  const shot = async (name) => {
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `${String(++shots).padStart(2, "0")}-${name}.png`) });
  };
  const part = async (name, fn) => {
    if (only.length && !only.includes(name)) return;
    console.log(name);
    try {
      await fn();
    } catch (e) {
      bad++;
      console.log(`  NOT ${name} stopped: ${e.message.split("\n")[0]} (at ${p.url()})`);
      await shot(`${name}-stopped`);
    }
  };
  const card = (name) => p.locator(`[data-everyone] [data-person="${name}"]`);

  try {
    await part("in", async () => {
      // A stat's night.
      await go("/cast?view=stats");
      await p.locator('[data-leader="votes:stayed"]').click();
      await stat("votes:stayed");
      await p.locator('[data-by="episode"]').click();
      await p.locator(`[data-cell="${DEVIN}:8"]`).click();
      await p.locator('[data-readout="8"]').waitFor();
      await shot("a-stats-night");
      const from = p.url();
      await p.locator('[data-door="episode"]').click();
      await episode(8);
      await settle();
      check(/page=ep8/.test(at()) && !(await sheets()), "All of Episode 8 opens Episode 8, the sheet gone", at());
      check((await back()) === "Votes survived", "Back says the stat", await back());
      await shot("episode-8-from-a-stat");
      // Turned to another, then Back; then the same door again is Episode 8, not the one turned to.
      await p.locator('[data-strip-ep="6"]').click();
      await episode(6);
      await goBack();
      await stat("votes:stayed");
      await settle();
      check(p.url() === from && !(await sheets()), "and goes to it, the sheet closed", p.url());
      check((await p.locator('[data-by="episode"]').getAttribute("aria-selected")) === "true", "by episode still");
      await p.locator(`[data-cell="${DEVIN}:8"]`).click();
      await p.locator('[data-door="episode"]').click();
      await episode(8);
      check(true, "the same door again is Episode 8, not the one turned to before");
      await settle();
      await p.goBack();
      await stat("votes:stayed");
      check(true, "the phone's back goes to the stat too");

      // Its Add: a stat nobody has.
      await go("/cast?view=stats");
      await p.locator("[data-none-yet]").first().click();
      const none = p.locator("[data-stat]", { hasText: "None recorded" }).first();
      const key = await none.getAttribute("data-stat");
      const said = (await none.locator(".type-row").first().innerText()).trim();
      await none.click();
      await stat(key);
      await shot("nobody-has-it");
      await p.locator("[data-add-missing]").click();
      await p.locator("[data-add-box]").waitFor({ timeout: 30000 });
      await settle();
      await shot("add-from-a-stat");
      check(/add=1/.test(at()), `Did somebody? Add it opens Add (${said})`, at());
      await p.keyboard.press("Escape");
      await settle(900);
      check(!(await p.locator("[data-add-box]").count()) && (await back()) === said, "closed, Back says the stat", await back());
      const n = Number(await p.locator("[data-record]").getAttribute("data-record"));
      await p.locator('[data-strip-ep="6"]').click();
      await episode(6);
      await p.locator(`[data-strip-ep="${n}"]`).click();
      await episode(n);
      await settle();
      check(!(await p.locator("[data-add-box]").count()), "turning away and back, Add stays closed");
      await goBack();
      await stat(key);
      check(true, "Back is the stat");

      // Someone's story: Something wrong in Episode 8.
      await go(`/cast/people/${encodeURIComponent(DEVIN)}`);
      await person(DEVIN);
      await p.locator('[data-door="story"]').click();
      const flag = p.locator('[data-story-flag="8"]').first();
      await flag.waitFor({ timeout: 30000 });
      await settle();
      await flag.scrollIntoViewIfNeeded();
      await shot("a-story");
      await flag.click();
      await p.locator(`[data-record-night="${DEVIN}"]`).waitFor({ timeout: 30000 });
      await settle();
      await shot("their-night-from-their-story");
      check(/page=ep8/.test(at()) && new URL(p.url()).searchParams.get("who") === DEVIN, "Something wrong in their story opens that episode on them", at());
      await p.keyboard.press("Escape");
      await settle(900);
      check((await back()) === "Devin", "closed, Back says their name", await back());
      await goBack();
      await person(DEVIN);
      await settle();
      check(!(await sheets()), "and is their page");

      // An older link (a push from before the tab was new): never a page Back can't get out of.
      await go("/tonight");
      await p.goto(`${show}/cast?flag=8&who=${encodeURIComponent(KRISTIN)}`, { waitUntil: "load" });
      await p.locator(`[data-record-night="${KRISTIN}"]`).waitFor({ timeout: 30000 });
      check(/^\/episodes\?page=ep8/.test(at()), "an older ?flag= link opens the episode on them, in the link's place", at());
      await settle();
      await p.keyboard.press("Escape");
      await settle(900);
      await p.goBack();
      await settle(2000);
      check(/^\/tonight/.test(at()), "and Back goes past it", at());
    });

    await part("out", async () => {
      await go("/episodes?page=ep8");
      await episode(8);
      await settle();
      // Turned to Episode 6 first: Back has to find that one.
      await p.locator('[data-strip-ep="6"]').click();
      await episode(6);
      await settle();
      const who = await p.locator("[data-everyone] [data-person]").first().getAttribute("data-person");
      const first = (await card(who).locator("b").first().innerText()).trim();
      await card(who).click();
      await p.locator('[data-door="season"]').waitFor();
      await shot("a-night");
      const words = (await p.locator('[data-door="season"]').innerText()).trim();
      await p.locator('[data-door="season"]').click();
      await person(who);
      await settle();
      await shot("their-season");
      check((await p.evaluate(() => scrollY)) === 0 && !(await sheets()), `"${words}" is their own page, at its top (${first})`);
      check((await back()) === "Episodes", "Back says Episodes", await back());
      await goBack();
      await episode(6);
      await settle();
      check(!(await sheets()), "and finds Episode 6, the one turned to, with no sheet up", at());

      // A moment, from a card: everyone's of it, on them, that night marked.
      await p.locator('[data-strip-ep="8"]').click();
      await episode(8);
      await settle();
      await card(DEVIN).click();
      await p.locator('[data-record-night] [data-moment^="8:"]').first().waitFor();
      const mo = p.locator('[data-record-night] [data-moment^="8:"]:not([data-moment*=":out:"])').first();
      const label = (await mo.locator(".type-row").first().innerText()).trim();
      await mo.click();
      await p.locator('[data-door="stat"]').waitFor({ timeout: 30000 });
      await settle(1200);
      await shot("a-moment-from-a-card");
      await p.locator('[data-door="stat"]').click();
      await stat();
      await settle(900);
      await shot("everyone-all-season");
      const asked = new URL(p.url()).searchParams;
      check(asked.get("who") === DEVIN && asked.get("ep") === "8" && asked.get("by") === "episode", `Everyone, all season of "${label}" is its stat, on them, that night`, at());
      check((await p.locator("[data-season-grid] [data-asked], [data-once], [data-vote-chart]").count()) > 0, "marked on their row");
      check((await back()) === "Episodes", "Back says Episodes", await back());
      await goBack();
      await episode(8);
      await settle();
      check(!(await sheets()), "and is Episode 8, no sheet up");

      // Off the page: a lower third, with the winner's whole night beside it.
      const third = p.locator('[data-record] > div [data-moment]:not([data-moment*=":out:"])').first();
      await third.click();
      await p.locator('[data-door="stat"]').waitFor({ timeout: 30000 });
      await settle(1200);
      await shot("a-moment-off-the-page");
      await p.locator('[data-door="stat"]').click();
      await stat();
      await settle();
      check((await p.evaluate(() => scrollY)) < 2 || !!new URL(p.url()).searchParams.get("who"), "a moment opened off the page leads to its stat too", at());
      await p.goBack();
      await episode(8);
      check(true, "and the phone's back is the episode");

      // One still to air: its faces.
      const next = p.locator("[data-strip-ep]").nth(Number(await p.locator("[data-strip-ep]:has(img)").count()));
      if (complete || !(await next.count())) console.log("      (every episode seen here: the one still to air is --stage=after's)");
      else {
        await next.click();
        await p.locator("[data-still-in]").waitFor({ timeout: 30000 });
        const face = p.locator("[data-still]").first();
        const name = await face.getAttribute("data-still");
        await shot("still-in");
        await face.click();
        await person(name);
        await settle();
        check((await back()) === "Episodes", "a face still in is their season too, and Back says Episodes", await back());
        await goBack();
        await p.locator("[data-still-in]").waitFor({ timeout: 30000 });
        check(true, "and goes there");
      }
    });

    await part("back", async () => {
      const alone = await p.context().newPage();
      await alone.goto(`${show}/episodes?page=ep8`, { waitUntil: "load" });
      await alone.locator('[data-record="8"]').waitFor({ timeout: 60000 });
      await settle(1200);
      check((await alone.locator("[data-back]").first().innerText()).trim() === "Home", "an episode with nothing behind it: Back says Home");
      if (SHOTS) await alone.screenshot({ path: path.join(SHOTS, `${String(++shots).padStart(2, "0")}-nothing-behind.png`) });
      await alone.locator("[data-back]").first().click();
      await alone.waitForURL(/\/home/, { timeout: 30000 });
      check(true, "and goes there");
      await alone.close();
      const linked = await p.context().newPage();
      await linked.goto(`${show}/cast/people/${encodeURIComponent(KRISTIN)}`, { waitUntil: "load" });
      await linked.locator("[data-person-page]").waitFor({ timeout: 60000 });
      check((await linked.locator("[data-back]").first().innerText()).trim() === "Stats", "someone's page from a link: Back says Stats, a level up");
      await linked.close();
      // A chain: stat, episode, person, and all the way home again.
      await go("/cast/stats/wentOnJourney?by=episode");
      await stat("wentOnJourney");
      const label = (await p.locator("[data-stat-page] h1").innerText()).trim();
      const same = (a, b) => a.toLowerCase() === b.toLowerCase();
      await p.locator("[data-grid-row]").first().click();
      await p.locator('[data-door="episode"]').click();
      await p.locator("[data-record]").waitFor({ timeout: 30000 });
      await settle();
      const n = await p.locator("[data-record]").getAttribute("data-record");
      const who = await p.locator("[data-everyone] [data-person]").nth(2).getAttribute("data-person");
      await card(who).click();
      await p.locator('[data-door="season"]').click();
      await person(who);
      await settle();
      const names = [await back()];
      await goBack();
      await episode(n);
      await settle();
      names.push(await back());
      await goBack();
      await stat("wentOnJourney");
      await settle();
      check(names[0] === "Episodes" && same(names[1], label), "a stat, its episode, someone in it: each Back says the one before", names.join(", "));
    });

    check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "nothing wider than the screen");
  } finally {
    await close();
  }
  check(!errors.length, "no page errors", [...new Set(errors)].join(" | "));
  console.log(bad ? `${bad} wrong` : "all right");
  process.exitCode = bad ? 1 : 0;
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
