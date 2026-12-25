// Dev-only: Home (Channels) as a hand uses it (show-tab.js's and league-tab.js's, for Home), for any check on a real page (docs/PLAN-hub.md;
// src/new/hub/channels/): one thing fills the page, a row of posters changes it, the button under its name goes in, each of my leagues is a line
// under the row, and the week is below. The marks are here, so there's one place to mend. (Somebody with nothing on it yet: check-first-page.js.)
//
//   const Home = require("./home-ways");
//   await Home.open(page)                    Home, up
//   await Home.on(page)                      what fills it: a season's id, "team:<league>:<id>", "league:<league>"; null on a first page
//   await Home.tune(page, which)             that one: its id, or words of its poster's label (/Survivor/)
//   await Home.enter(page, which)            and into it, by the button under its name: a show's own page, a team's, a league's
//   await Home.bar(page)                     { kind, says } of its bar: "move", "watch", "join", "reveal"...; null with none
//   await Home.league(page, "football/nfl")  a league's page, by its line (or its channel, where no team of mine is in it)
//   await Home.add(page)                     Add a show, from the poster that ends the row
//   await Home.couch(page)                   the couch's own sheet, from its name
//   await Home.day(page, offset)             all of a day of the week (0 today), by the hour
"use strict";
const { BASE } = require("./browser");
const said = (t) => (t ?? "").replace(/\s+/g, " ").trim();

async function open(page, { timeout = 60000, q = "" } = {}) {
  await page.goto(`${BASE}/home${q}`, { waitUntil: "load", timeout });
  await page.locator("[data-channels] [data-says], [data-first-page]").first().waitFor({ timeout });
  await page.waitForTimeout(700);
}
const on = async (page) => ((await page.locator("[data-channel]").count()) ? page.locator("[data-channel]").getAttribute("data-channel") : null);

/** Its poster in the row. */
const poster = (page, which) => (which instanceof RegExp ? page.locator("[data-your-shows] [data-tile]:not([data-tile=finished])").and(page.getByLabel(which)) : page.locator(`[data-your-shows] [data-tile="${which}"]`)).first();
async function tune(page, which, { timeout = 30000 } = {}) {
  const tile = poster(page, which);
  await tile.waitFor({ timeout });
  const id = await tile.getAttribute("data-tile");
  // (A second tap on the one it's on would go in.)
  if ((await on(page)) !== id) await tile.evaluate((e) => e.click());
  await page.waitForFunction((x) => document.querySelector("[data-channel]")?.getAttribute("data-channel") === x, id, { timeout: 10000 });
  await page.waitForTimeout(700);
  return id;
}
async function enter(page, which) {
  if (which) await tune(page, which);
  await page.locator("[data-door] [data-go]").first().click();
  await page.waitForURL((u) => u.pathname !== "/home", { timeout: 60000 });
}
async function bar(page) {
  // (Of the one on screen: the show either side of it is drawn as well.)
  const b = page.locator("[data-channel] [data-act]").first();
  return (await b.count()) ? { kind: await b.getAttribute("data-act"), says: said(await b.innerText()) } : null;
}
async function league(page, key) {
  const line = page.locator(`[data-league="${key}"] a`).first();
  if (await line.count()) await line.click();
  else return enter(page, `league:${key}`);
  await page.waitForURL(/\/league\//, { timeout: 60000 });
}
async function add(page) {
  const last = page.locator("[data-add-show-poster]").first();
  await last.waitFor({ timeout: 30000 });
  await last.evaluate((e) => e.click());
  await page.locator("[data-add-show]").waitFor({ timeout: 15000 });
}
async function couch(page) {
  await page.locator("[data-hub-couch]").first().click();
  // (Somebody on several gets the switcher first: the one they're on is at its top.)
  await page.locator("[data-couch-settings], [data-couch-details]").first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(500);
  if (await page.locator("[data-couch-details]").count()) return;
  await page.locator("[data-couch-settings]").click();
  await page.locator("[data-couch-details]").waitFor({ timeout: 15000 });
  await page.waitForTimeout(500);
}
async function day(page, offset) {
  await page.locator(`[data-below-day="${offset}"]`).waitFor({ timeout: 30000 });
  await page.locator(`[data-week-rest="${offset}"]`).evaluate((e) => e.click());
  await page.locator(`[data-day-list="${offset}"]`).waitFor({ timeout: 15000 });
  await page.waitForTimeout(500);
}

module.exports = { open, on, poster, tune, enter, bar, league, add, couch, day };
