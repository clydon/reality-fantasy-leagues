// Dev-only: Castaways' Stats pages by use (docs/PLAN-every-stat.md part 2), on Survivor 51's stage (episodes-lab-world.js up
// --stage=complete), as someone who plays: any stat in two taps and at once (with the server held for 3 s), Back by the name of where you
// were and to the same place down the page, the phone's own back, a sheet and what's under it, another stat in one's place, a reload and a link
// straight to each page, a link asking for someone's night, an older ?rank= link, a stat that isn't there; somebody's card (src/new/face) over a
// stat, open on the night touched, and from an older link to a person's page; a stat of theirs and two side by side over the card (since 2026-12-26),
// Back a level at a time to where it was asked for; the doors (Tonight's stat of the week, a board's name and its people, All N stats; the hub's By the
// numbers), each opening on what was tapped with Back to where it was; 320 to 430 px wide with nothing cut sideways.
//
//   BASE=http://localhost:3032 node scripts/dev-test/check-every-stat-pages.js [--world=.ui-atlas/ti/world.json]
//
// Reads only; zt people only.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const W = JSON.parse(fs.readFileSync(arg("world", path.join(".ui-atlas", "ti", "world.json")), "utf8"));
let bad = 0;
const check = (ok, words, more = "") => {
  if (!ok) bad++;
  console.log(`  ${ok ? "ok " : "NOT"} ${words}${ok || !more ? "" : `: ${more}`}`);
};

(async () => {
  const { page: p, close } = await open({ user: "zt_nd_alex", pass: "zt-pass-12345", width: 390, height: 844, motion: "reduce", keep: true, patient: true });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const clock = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "clock.json"), "utf8"));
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
  }, Date.parse(clock.at) - clock.set);
  const base = `${BASE}/show/${W.seasonId}/cast`;
  const at = () => decodeURIComponent(p.url().replace(base, "")) || "/";
  const page = (k) => p.locator(`[data-every-stat="${k}"]`).first().waitFor({ timeout: 15000 });
  const back = async () => (await p.locator("[data-back]").innerText()).trim();
  const y = () => p.evaluate(() => Math.round(scrollY));
  const settle = (ms = 500) => p.waitForTimeout(ms);
  try {
    await p.goto(`${base}?view=stats`, { waitUntil: "load" });
    await page("home");
    await settle(1500);

    console.log("a stat, and Back");
    // The server held: a page inside the tab waits for nothing.
    await p.route(/\/show\/.*_rsc=|\/show\/[^?]*$/, async (r) => {
      await new Promise((ok) => setTimeout(ok, 3000));
      await r.continue().catch(() => {});
    });
    await p.locator('[data-stat="lostVote"]').scrollIntoViewIfNeeded();
    const was = await y();
    const t0 = Date.now();
    await p.locator('[data-stat="lostVote"]').click();
    await page("stat");
    check(Date.now() - t0 < 1200, "a stat opens on the tap with the server slow", `${Date.now() - t0} ms`);
    check((await y()) === 0, "at its top", String(await y()));
    check((await back()) === "Stats", "Back says Stats", await back());
    await p.locator("[data-back]").click();
    await page("home");
    await settle();
    check(Math.abs((await y()) - was) < 12, "Back is where you were down the list", `${await y()}, was ${was}`);
    await p.unroute(/\/show\/.*_rsc=|\/show\/[^?]*$/);

    console.log("a person from a night, and all the way back");
    await p.evaluate(() => scrollTo(0, 0));
    await p.locator('[data-leader="votes:stayed"]').click();
    await page("stat");
    await p.locator('[data-by="episode"]').click();
    await p.locator('[data-cell="Devin Way:8"]').click();
    const card = p.locator('[data-face-card="Devin Way"]');
    await card.locator('[data-receipt="8"]').waitFor();
    await settle();
    const night = card.locator('[data-receipt] button[aria-label="The next one"]');
    await night.click();
    check((await card.locator("[data-receipt]").getAttribute("data-receipt")) === "9", "the next night");
    await p.goBack();
    await settle(700);
    check((await p.locator("[data-face-card]").count()) === 0 && /votes:stayed/.test(at()), "the phone's back closes the card and stays on the stat", at());
    await p.locator('[data-grid-row="Devin Way"]').click({ position: { x: 40, y: 20 } });
    await card.waitFor();
    await settle();
    await p.locator('[role="dialog"] [data-jump="stats"]').click();
    await settle(700);
    await card.locator('[data-stat="wentOnJourney"] button').first().click();
    await card.locator('[data-everybody="wentOnJourney"]').click();
    await p.locator('[role="dialog"] [data-stat-page="wentOnJourney"]').waitFor({ timeout: 15000 });
    await settle(700);
    check(/votes:stayed/.test(at()), "a stat of theirs, everybody's, stands over the card: the page under it hasn't moved", at());
    await p.goBack();
    await settle(900);
    check((await p.locator('[role="dialog"] [data-stat-page]').count()) === 0 && (await card.isVisible()), "Back is their card");
    await p.goBack();
    await p.locator('[data-stat-page="votes:stayed"]').waitFor({ timeout: 15000 });
    await settle(900);
    check((await p.locator('[data-by="episode"]').getAttribute("aria-selected")) === "true" && (await p.locator('[role="dialog"][data-state="open"]').count()) === 0, "Back on the stat, by episode still, nothing over it");
    await p.locator("[data-back]").click();
    await page("home");
    check(true, "and on Stats again");

    console.log("another stat in one's place");
    await p.locator('[data-leader="rewardWin"]').click();
    await page("stat");
    await p.locator("[data-stat-picker]").click();
    await p.locator('[role="dialog"] [data-stat="individualImmunity"]').click();
    await p.locator('[data-stat-page="individualImmunity"]').waitFor();
    await settle(700);
    check((await p.locator('[role="dialog"][data-state="open"], [data-stat-list]').count()) === 0, "the list is gone");
    await p.locator("[data-back]").click();
    await page("home");
    await settle();
    check(!/stats\//.test(at()), "Back from it is Stats, never the one it replaced", at());

    console.log("side by side");
    await p.goto(`${base}/people/${encodeURIComponent("Devin Way")}`, { waitUntil: "load" });
    await p.locator('[data-face-card="Devin Way"]').waitFor({ timeout: 30000 });
    check(/\/cast$/.test(new URL(p.url()).pathname) && !new URL(p.url()).searchParams.get("who"), "an older link to somebody's page is Castaways with their card over it", p.url());
    await settle(700);
    // Over the card, a level at a time: the faces, then the two of them. Whoever has more is lit on every row, whatever the row counts.
    const two = p.locator('[role="dialog"] [data-every-stat="two"]');
    const wall = p.locator("[data-compare-pick]");
    const asked = async (bar) => {
      if (bar) await p.locator("[data-sheet-crumb] [data-crumb]:visible").last().click();
      else await p.goBack();
      await settle(900);
    };
    for (const bar of [true, false]) {
      const by = bar ? "the bar" : "the phone";
      await p.locator('[data-face-card="Devin Way"] [data-compare]').click();
      await wall.locator("button").filter({ hasText: /Sharonda/ }).first().click();
      await two.waitFor({ timeout: 15000 });
      await settle(700);
      await two.locator('[data-swap="b"]').click();
      await p.locator('[data-pick="Mike Pinsky"]').click();
      await settle(900);
      check(/^mike/i.test((await two.locator('[data-swap="b"]').innerText()).trim()) && /\/cast$/.test(new URL(p.url()).pathname), `${by}: one swapped for another, and the page under it hasn't moved`, p.url());
      await asked(bar);
      check((await two.count()) === 0 && (await wall.isVisible()), `${by}: Back is the faces they were picked from`);
      await asked(false);
      check((await wall.count()) === 0 && (await p.locator('[data-face-card="Devin Way"]').isVisible()), `${by}: the next Back is the card`);
    }
    await asked(false);
    check((await p.locator("[data-face-card]").count()) === 0 && /\/cast$/.test(new URL(p.url()).pathname), "and the last one Castaways", p.url());

    console.log("links");
    for (const [to, k, sees] of [
      ["/stats/votes%3Achart", "stat", "Who voted for whom"],
      ["/stats/survivedVotes?by=totals", "stat", "Votes survived"],
      ["/table", "table", "Sorted by"],
      ["/stats/nothingLikeIt", "none", "Not here yet"],
    ]) {
      await p.goto(base + to, { waitUntil: "load" });
      await page(k);
      const words = await p.locator(`[data-every-stat="${k}"]`).innerText();
      check(words.toLowerCase().includes(sees.toLowerCase()), `${to} is "${sees}"`, words.slice(0, 80));
    }
    await p.goto(`${base}?rank=idolFound`, { waitUntil: "load" });
    await p.locator('[data-stat-page="idolFound"]').waitFor({ timeout: 15000 });
    check(true, "an older ?rank= link opens the stat");
    await p.goto(`${base}/stats/wentOnJourney?who=${encodeURIComponent("Cristian Chavez")}&ep=8&by=episode`, { waitUntil: "load" });
    await page("stat");
    await settle(900);
    check((await p.locator('[data-cell="Cristian Chavez:8"] [data-asked]').count()) === 1, "a card's door marks his night");
    await p.goto(`${base}/no/such/page`, { waitUntil: "load" });
    check((await p.locator("[data-every-stat]").count()) === 0 || /not here|not found|404/i.test(await p.locator("body").innerText()), "an address that's no page says so");

    console.log("doors");
    const show = `${BASE}/show/${W.seasonId}`;
    const settled = async () => (await page("stat"), await settle(700));
    const tonight = async () => {
      await p.goto(`${show}/tonight`, { waitUntil: "load" });
      await p.locator("[data-a2-stats]").waitFor({ timeout: 30000 });
      await p.locator("[data-a2-stats]").scrollIntoViewIfNeeded();
      await p.locator("[data-stat-week]").waitFor({ timeout: 15000 });
      await p.locator("[data-all-stats]").scrollIntoViewIfNeeded();
      await settle();
    };
    await tonight();
    const key = await p.locator("[data-stat-week]").getAttribute("data-stat-week");
    const said = /· ([\d,.]+) /.exec(await p.locator("[data-stat-week]").innerText())?.[1];
    const down = await y();
    const tapped = Date.now();
    await p.locator("[data-stat-week]").click();
    await page("stat");
    check(Date.now() - tapped < 1200, "Tonight's stat of the week opens on the tap", `${Date.now() - tapped} ms`);
    await settle(700);
    await p.locator('[data-by="totals"]').click();
    check((await p.locator("[data-stat-page]").getAttribute("data-stat-page")) === key && (await p.locator("[data-total] b.type-num").first().innerText()).trim() === said, "on that stat, with the plate's number", said);
    check((await back()) === "Tonight", "Back says Tonight", await back());
    await p.locator("[data-back]").click();
    await p.locator("[data-stat-week]").waitFor({ timeout: 15000 });
    await settle(700);
    check(Math.abs((await y()) - down) < 12, "and finds it as you left it", `${await y()}, was ${down}`);
    const board = p.locator("[data-board]").nth(1);
    const boardKey = await board.getAttribute("data-board");
    const who = await board.locator("[data-board-person]").nth(1).getAttribute("data-board-person");
    await board.locator("[data-board-person]").nth(1).click();
    await settled();
    check(at() === `/stats/${boardKey}?who=${who.replace(/ /g, "+")}` || new URL(p.url()).searchParams.get("who") === who, "someone on a board opens that stat on them", at());
    await p.goBack();
    await p.locator("[data-stat-week]").waitFor({ timeout: 15000 });
    await settle();
    await p.locator("[data-all-stats]").click();
    await page("home");
    await settle();
    check(at() === "/" && (await p.locator('[data-two-way="stats"]').getAttribute("aria-checked")) === "true", "All stats is Castaways, on Stats", at());
    // The sheet every other screen opens a castaway in.
    await tonight();
    await p.locator("[data-a2-best] button").first().click();
    await p.locator("[data-face-card]").waitFor();
    await settle();
    await p.goBack();
    await settle(700);
    check((await p.locator("[data-face-card]").count()) === 0 && /\/tonight$/.test(new URL(p.url()).pathname), "a castaway's card on Tonight, and the phone's back is Tonight", p.url());
    await p.locator("[data-a2-best] button").first().click();
    await p.locator('[role="dialog"] [data-jump="stats"]').click();
    await settle(700);
    await p.locator("[data-face-card] [data-stat] button").first().click();
    await p.locator("[data-face-card] [data-everybody]").first().click();
    await settled();
    check((await p.locator('[role="dialog"] [data-stat-page]').count()) === 1 && /\/tonight$/.test(new URL(p.url()).pathname), "a stat on it opens everybody's over the card, and Tonight hasn't moved", p.url());
    await asked(false);
    check(await p.locator("[data-face-card]").isVisible(), "and Back is the card");
    await p.goto(`${BASE}/home?page=numbers`, { waitUntil: "load" });
    const row = p.locator(`[data-numbers-show="${W.seasonId}"] [data-numbers-tile]`).first();
    await row.waitFor({ timeout: 20000 });
    const rowKey = await row.getAttribute("data-numbers-tile");
    await row.click();
    await settled();
    check((await p.locator("[data-stat-page]").getAttribute("data-stat-page")) === rowKey && (await back()) === "By the numbers", "By the numbers opens the stat, and Back says so", await back());
    await p.locator("[data-back]").click();
    await row.waitFor({ timeout: 15000 });
    check(/page=numbers/.test(p.url()), "and goes there", p.url());

    console.log("widths");
    for (const w of [320, 360, 430]) {
      await p.setViewportSize({ width: w, height: 780 });
      const wide = [];
      for (const to of ["?view=stats", "?view=faces", "/stats/votes%3Astayed?by=episode", "/stats/votes%3Astayed?by=totals", "/stats/votes%3Achart", "/people/Sharonda%20Cox/with/Cristian%20Chavez", "/table"]) {
        await p.goto(base + to, { waitUntil: "load" });
        await p.locator("[data-every-stat], [data-face-wall]").first().waitFor({ timeout: 15000 });
        await settle(500);
        const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        if (over > 0) wide.push(`${to} by ${over}`);
      }
      check(!wide.length, `${w} px: no page wider than the phone`, wide.join("; "));
    }
  } catch (e) {
    bad++;
    console.log(`  NOT ${e.message.split("\n")[0]} (at ${p.url()})`);
    await p.screenshot({ path: path.join(".ui-atlas", "es", "pages-failed.png") }).catch(() => {});
  } finally {
    await close();
  }
  if (errors.length) bad++, console.log(`  NOT page errors: ${[...new Set(errors)].join(" | ")}`);
  console.log(bad ? `${bad} wrong` : "all right");
  process.exitCode = bad ? 1 : 0;
})();
