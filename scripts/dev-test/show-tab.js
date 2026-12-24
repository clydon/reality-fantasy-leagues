// Dev-only: a show's Games tab as a hand uses it (league-tab.js's, for a show), for any check on a real page. While the tab is made anew
// (docs/design-round/show-games-tab-spec.md) there are two of them: today's cards, with Start a game at their foot, where two of us are in a game together; and
// where nobody is, src/new/show/us/'s, with Start a game by its heading, how long first. The marks are here, so there's one place to mend.
//
//   const Show = require("./show-tab");
//   await Show.canStart(page)             once Start a game is there to tap
//   await Show.start(page)                the app's own Start a game, up, by whichever way the tab has
//   await Show.start(page, { kind: "pool", long: "rest" })     on the new tab: by how long (next, few, rest), then a kind (start-gallery's id)
"use strict";
const START = '[data-start-row="start"], [data-start-row="pace"], [data-play-start], [data-start-a-game]';

const canStart = (page, { timeout = 60000 } = {}) => page.locator(START).first().waitFor({ timeout });
async function start(page, { kind = "every", long = null, timeout = 60000 } = {}) {
  await canStart(page, { timeout });
  const anew = (await page.locator(START).first().getAttribute("data-start-a-game")) !== null;
  await page.locator(START).first().click({ timeout });
  if (!anew) return;
  if (kind === "every") return page.locator("[data-start-every]").first().click({ timeout });
  await page.locator("[data-start-by-length]").waitFor({ timeout });
  if (long && (await page.locator(`[data-length="${long}"]`).count())) await page.locator(`[data-length="${long}"]`).click();
  await page.locator(`[data-start-kind="${kind}"]`).click({ timeout });
}

module.exports = { START, canStart, start };
