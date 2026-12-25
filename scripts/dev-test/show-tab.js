// Dev-only: a show's Games tab as a hand uses it (league-tab.js's, for a show), for any check on a real page (docs/design-round/show-games-tab-spec.md;
// src/new/show/us/): what's due over it, How we're doing, then What's on, with Start a game by its heading, how long first. The marks are here, so there's
// one place to mend.
//
//   const Show = require("./show-tab");
//   await Show.canStart(page)             once Start a game is there to tap
//   await Show.start(page)                the app's own Start a game, up
//   await Show.start(page, { kind: "pool", long: "rest" })     by how long (next, few, rest), then a kind (start-gallery's id)
//   await Show.extras(page)               what each episode comes with (bingo, trivia, calls, polls): its page, up
//   Show.game(page, leagueId)             a game's own line, whichever list it's on: a tap is its page
//   Show.due(page)                        the button of what's due
"use strict";
const START = '[data-start-row="start"], [data-start-row="pace"], [data-play-start], [data-start-a-game]';

const canStart = (page, { timeout = 60000 } = {}) => page.locator(START).first().waitFor({ timeout });
async function start(page, { kind = "every", long = null, timeout = 60000 } = {}) {
  await canStart(page, { timeout });
  const anew = (await page.locator(START).first().getAttribute("data-start-a-game")) !== null;
  await page.locator(START).first().click({ timeout });
  if (!anew || kind === "every") return;
  // The wall (src/new/start), or the older gallery for a check that asks for it (browser.js `front`).
  await page.locator('[data-wall], [data-gallery-menu]').first().waitFor({ timeout });
  if (!(await page.locator("[data-wall]").count())) return page.locator(`[data-gallery-base="${kind}"]`).first().click({ timeout });
  if (long && (await page.locator(`[data-length="${long}"]`).count())) await page.locator(`[data-length="${long}"]`).click();
  await page.locator(`[data-kind="${kind}"]`).first().click({ timeout });
}

/** What an episode comes with, whoever plays: a page of its own. (A read-only show's tab, and a sport's, have it in a fold.) */
async function extras(page, { timeout = 15000 } = {}) {
  const way = page.locator('[data-extras], [data-night-extras="closed"] button').first();
  if (await way.waitFor({ timeout }).then(() => true, () => false)) await way.click();
}
const game = (page, id) => page.locator(`[data-our-game="${id}"], [data-own-game="${id}"], [data-on="${id}"]`).first();
const due = (page) => page.locator('[data-strip="due"] button').first();

module.exports = { START, canStart, start, extras, game, due };
