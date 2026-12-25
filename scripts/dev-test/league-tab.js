// Dev-only: a league's Games tab as a hand uses it (src/new/screens/league-games.tsx; docs/design-round/league-games-spec.md), for any check on a real
// page: open it, what's due, how each of us is doing, what's on, and Start a game by how long, on which real game, what. The marks it goes by are the
// tab's own, so a check that goes through here has one place to mend when the tab changes.
//
//   const Tab = require("./league-tab");
//   await Tab.open(page, BASE, "football/nfl");
//   await Tab.start(page, { kind: "sp-game-draft", event: "401873140" })   one real game: that one chosen, then the kind (start-gallery/sports.json's id)
//   await Tab.start(page, { kind: "sp-confidence", long: "week" })         the league's week; long: "season" for all of it
//   await Tab.start(page, { kind: "on-now", event })                       what's left of one that's on
//   await Tab.start(page, { kind: "every", event? })                       the wall, and no kind tapped
//   await Tab.kinds(page)      { night: [...], week: [...], season: [...] }  what Start a game offers, by the kinds' ids; the wall closed after
//   await Tab.on(page)         [{ group, id, name, says, due, join }]      What's on, as it's drawn
//   await Tab.due(page)        what the plate says, or what's said with nothing due ("" for neither)
//   await Tab.myPicks(page)    Your picks, by kind and by team
"use strict";
const said = (t) => (t ?? "").replace(/\s+/g, " ").trim();

async function open(page, base, league, o = {}) {
  await page.goto(`${base}/league/${league}/games`, { waitUntil: "domcontentloaded", timeout: 90000 });
  await ready(page, o);
}
/** The tab with everything on it read. */
async function ready(page, { timeout = 90000 } = {}) {
  await page.locator("[data-league-games-tab]:not([data-loading])").waitFor({ timeout });
  await page.waitForFunction(() => !document.querySelector("[data-league-games-tab] .animate-pulse"), null, { timeout }).catch(() => {});
}

/** Its three lengths, as the wall has them. */
const LONG = { night: "game", game: "game", week: "week", season: "season" };
/** Start a game, up: the wall, at that length where one's named. */
async function sheet(page, long) {
  if (!(await page.locator("[data-wall]").count())) await page.locator("[data-start-a-game]").first().click();
  await require("./start-page").up(page);
  const at = long && page.locator(`[data-length="${LONG[long]}"]`);
  if (at && (await at.count())) await at.click();
  await page.waitForTimeout(400);
}
async function start(page, { kind, long = "night", event = null }) {
  await sheet(page, long);
  if (kind === "on-now") return page.locator(event ? `[data-also="on-now-${event}"]` : '[data-also^="on-now"]').first().click();
  const now = await page.locator("[data-which-game]").getAttribute("data-which-game", { timeout: 1000 }).catch(() => null);
  if (event && now && now !== event) {
    await page.locator("[data-which-game] > button").click();
    await page.locator(`[data-game-option="${event}"]`).click({ timeout: 15000 });
    await page.waitForTimeout(600);
  }
  if (kind !== "every") await require("./start-page").pick(page, kind, { timeout: 60000 });
}
async function kinds(page) {
  await sheet(page);
  const out = {};
  for (const long of await page.locator("[data-length]").evaluateAll((xs) => xs.map((x) => x.dataset.length))) {
    await sheet(page, long);
    out[long === "game" ? "night" : long] = await page.locator("[data-kinds] [data-kind]").evaluateAll((xs) => xs.map((x) => x.dataset.kind));
  }
  await page.keyboard.press("Escape");
  await page.waitForTimeout(600);
  return out;
}

const on = (page) =>
  page.evaluate(() => {
    const words = (x) => (x?.textContent ?? "").replace(/\s+/g, " ").trim();
    return [...document.querySelectorAll("[data-on-group]")].flatMap((g) => [...g.querySelectorAll("[data-on]")].map((x) => ({ group: words(g.querySelector("h3")), id: x.dataset.on, name: words(x.querySelector("[data-on-name]")), says: words(x.querySelector("[data-on-says]")), due: !!x.dataset.due, join: !!x.querySelector("[data-join-button], [data-ask-button], [data-asked]") })));
  });
const due = async (page) => {
  for (const sel of ["[data-due-plate]", "[data-nothing-due]"]) if (await page.locator(sel).count()) return said(await page.locator(sel).first().innerText());
  return "";
};
async function myPicks(page) {
  await page.locator('[data-doing-door="season"]').click({ timeout: 15000 });
  await page.locator('[data-season-door="mine"]').click({ timeout: 30000 });
  await page.locator("[data-your-picks]").waitFor({ timeout: 30000 });
}

module.exports = { open, ready, sheet, start, kinds, on, due, myPicks };
