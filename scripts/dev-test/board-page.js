// Dev-only: a game's settings as somebody taps through them, for any browser check (src/new/manage/settings-page.tsx; docs/design-round/game-board-shape.md). Required by checks; runs
// nothing by itself. Over HTTP with no browser: board-api.js.
//
//   const S = require("./board-page");
//   await S.open(page, { BASE, seasonId, leagueId });     the page, up and still (`line`: one of a link's: pace, lineup, joining, length, waivers, questions ...)
//   await S.part(page, "due");                            a part of the block, opened ("people": who's in)
//   await S.pick(page, "pace", "strict");                 a way tapped; S.step(page, "size.n", -1); S.flip(page, "hidden")
//   await S.row(page, "span.from");                       a row of Advanced, opened where it stands; what's tapped in it saves by itself: S.saved(page)
//   await S.done(page);                                   shut, and saved: what "Saved" said (null: nothing was changed)
//   await S.undo(page);                                   its Undo
//   await S.person(page, "Sam");                          somebody's face in Who's in, and their sheet
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */

/** The settings of one game, as its ⋯ opens them. */
const settingsUrl = (g, line) => `/show/${g.seasonId}/game/${g.leagueId}?page=game-settings&game=${g.leagueId}&from=game${line ? `&line=${line}` : ""}`;
/** Up and still: the block drawn, its pictures in, nothing sliding. */
async function settled(page, still = 650) {
  await page.waitForSelector("[data-game-settings] [data-board]", { timeout: 60000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(still);
}
async function open(page, { BASE, seasonId, leagueId, line }) {
  await page.goto(BASE + settingsUrl({ seasonId, leagueId }, line), { waitUntil: "load", timeout: 90000 });
  await settled(page);
  return page.locator(`[data-game-settings="${leagueId}"]`);
}

const sheet = (page) => page.locator("[data-board-sheet]").last();
/** A part's own button on the block, or who's in's. */
const cell = (page, id) => page.locator(`[data-game-settings] [data-cell="${id}"]`).first();
async function part(page, id) {
  await cell(page, id).click();
  await page.locator(`[data-board-sheet="${id}"]`).waitFor({ timeout: 45000 });
  await page.waitForTimeout(350);
  return sheet(page);
}
/** A row of Advanced, at the foot of the page: `open: false` only to read it. */
async function row(page, key, { open = true } = {}) {
  const line = page.locator("[data-game-settings] [data-advanced-line]");
  if ((await line.getAttribute("aria-expanded")) !== "true") await line.click();
  const it = page.locator(`[data-advanced-row="${key}"]`);
  await it.waitFor({ timeout: 20000 });
  await it.scrollIntoViewIfNeeded();
  if (open) {
    await it.locator("button[aria-expanded]").first().click();
    await it.locator("[data-advanced-control]").waitFor({ timeout: 10000 });
  }
  await page.waitForTimeout(300);
  return it;
}
const lever = (page, key) => sheet(page).locator(`[data-lever="${key}"]`).first();
const pick = (page, key, to) => lever(page, key).locator(`[data-pick="${to}"]`).click();
/** Minus or plus, once: -1 or 1. */
const step = (page, key, by) => lever(page, key).locator(`[data-step="${by}"]`).click();
const flip = (page, key) => lever(page, key).click();

/** "Saved", said: with a named scoring there's more of it ("Saved. Everybody's told in a moment"). Its Undo is in the same words, so it's never looked for by the word alone. */
const saysSaved = (page) => page.locator("[data-toast]").filter({ hasText: /^Saved/ });
/** What's been tapped is in. */
const saved = (page) => saysSaved(page).waitFor({ timeout: 20000 });
const toast = (page) => page.locator("[role=status]").last();
/** The sheet shut, and what was tapped on it in: the toast's words, or null where nothing was changed. */
async function done(page, { saves = true } = {}) {
  await page.locator("[data-sheet-done]").last().click();
  await page.locator("[data-board-sheet]").waitFor({ state: "detached", timeout: 10000 });
  if (!saves) return null;
  await saved(page);
  return "Saved";
}
/** The toast's Undo: it takes no tap in its first half second (it can rise where the finger already is: ui/toast.tsx). */
async function undo(page, said = "Undone") {
  const button = page.locator("[role=status]").getByRole("button", { name: "Undo" }).last();
  await button.waitFor({ timeout: 10000 });
  await page.waitForTimeout(800);
  await button.click();
  await page.getByText(said).last().waitFor({ timeout: 20000 });
}

const face = (page, name) => page.locator(`[data-game-settings] [data-who-plays] [data-person="${name}"]`).first();
async function person(page, name) {
  await face(page, name).click();
  const own = page.locator("[data-person-sheet], [data-bot-sheet]").last();
  await own.waitFor({ timeout: 20000 });
  return own;
}

module.exports = { settingsUrl, settled, open, sheet, cell, part, row, saved, saysSaved, lever, pick, step, flip, done, undo, toast, face, person };
