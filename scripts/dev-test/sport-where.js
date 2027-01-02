// Dev-only helper: where you are on a game, said the way a person says it in the watch along (src/new/sports/live-view.tsx, watch-from.tsx, src/new/watch/sheets.tsx GameTv): the scoreboard your television shows,
// put in with taps and the keyboard. For the checks that need a clock of somebody's own, or live; couch-score.js has every state of the top itself.
//
//   const tv = require("./sport-where");
//   await tv.start(p, { part: "Q2", clock: "1:30" });   // the page before you're in: that board, and Watch from there. "live": Watch live. "end": Skip to the result. copy: "rec" too, where it's said
//   await tv.set(p, { part: "3rd", half: "bottom", outs: 1, copy: "rec" });   // once you're in: the clock's sheet, that board, Done. "live": I'm watching live. part: 2 is the second there is, whatever it's called
//   await tv.corner(p)        // what the top says now: "Q2 1:30", "Bottom 3rd", "Halftime"
//   await tv.mode(p)          // "live", "synced", "none" (the clock), and how it stands: "on", "paused", "put", "gone", "away"
//   await tv.games(p)         // Your night tapped: your games, a line each, and what else there is. tv.games(p, "calls" | "plays" | "stats" | a game's id): that one, open in the sheet
//   await tv.shut(p)          // that sheet, closed
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const wait = (p, ms = 250) => p.waitForTimeout(ms);
const seen = (p, sel) => p.locator(sel).filter({ visible: true });

/** The board that's up, with what's given put in it. A game that's on opens on "I'm watching live", which has none: an answer about the ads brings it. */
async function put(p, { part, clock, half, outs, copy }) {
  const ways = seen(p, `[data-copy="${copy ?? "ads"}"]`);
  if (copy || !(await seen(p, "[data-board]").count())) await ways.first().click();
  await seen(p, "[data-board]").first().waitFor({ timeout: 5000 });
  if (typeof part === "number") await seen(p, "[data-board] [data-part]").nth(part - 1).click();
  else if (part) {
    // "Q2", "2nd" or 2 is one quarter to whoever's asking: a board calls it what its own sport does.
    const there = await seen(p, "[data-board] [data-part]").evaluateAll((all) => all.map((e) => e.dataset.part)), no = (x) => x.replace(/\D/g, "");
    const i = there.includes(part) ? there.indexOf(part) : there.findIndex((x) => no(x) && no(x) === no(part));
    if (i < 0) throw new Error(`no ${part} on the board: ${there.join(", ")}`);
    await seen(p, "[data-board] [data-part]").nth(i).click();
  }
  if (clock) {
    await p.locator("[data-board] [data-where-at]").focus();
    await p.keyboard.type(clock.replace(/\D/g, ""));
    await p.keyboard.press("Enter");
  }
  if (half) await seen(p, "[data-board]").getByRole("radio", { name: half === "top" ? "Top" : "Bottom", exact: true }).click();
  if (outs != null) await seen(p, "[data-board]").getByRole("radio", { name: outs === 1 ? "1 out" : outs ? "2 outs" : "No outs", exact: true }).click();
  await wait(p);
}

async function start(p, at) {
  await seen(p, '[data-play="watch-from"]').waitFor({ timeout: 60_000 });
  if (at === "end") {
    await seen(p, '[data-watch-other="end"]').click();
    await wait(p, 400);
    const ask = seen(p, "[data-watch-show]");
    if (await ask.count()) await ask.click();
  } else {
    if (at === "live") await seen(p, '[data-copy="live"]').click();
    else await put(p, at);
    await seen(p, '[data-play="watch-from"]').click();
  }
  await seen(p, '[data-play="watch-from"]').waitFor({ state: "detached", timeout: 15_000 });
  await wait(p, 500);
}

// (Home, kept under the page, has a [data-where] of its own: where everyone is.)
async function open(p) {
  if (!(await seen(p, '[role="dialog"] [data-where]').count())) await seen(p, "[data-sport-sync], [data-set]").first().click();
  await seen(p, '[role="dialog"] [data-where]').waitFor({ timeout: 10_000 });
  await wait(p, 400);
}
async function set(p, at) {
  await open(p);
  if (at === "live") await seen(p, '[data-copy="live"]').click();
  else await put(p, at);
  await seen(p, "[data-sheet-done]").click();
  await seen(p, '[role="dialog"] [data-where]').waitFor({ state: "detached", timeout: 10_000 });
  await wait(p, 500);
}
const corner = async (p) => (await p.locator("[data-sport-sync]").first().getAttribute("data-sport-where", { timeout: 3000 }).catch(() => null)) ?? "";
const mode = (p) => p.locator("[data-sport-live-top]").first().evaluate((e) => ({ clock: e.dataset.sportClock, stand: e.dataset.stand ?? "on" }));

async function shut(p) {
  for (let i = 0; i < 3 && (await seen(p, "[role=dialog]").count()); i++) {
    await p.keyboard.press("Escape");
    await wait(p, 450);
  }
}
async function games(p, id = null) {
  await shut(p);
  await seen(p, "[data-night]").click({ timeout: 10_000 });
  await seen(p, "[data-games]").waitFor({ timeout: 10_000 });
  if (id) await seen(p, `[data-games] [data-more="${id}"], [data-games] [data-game="${id}"]`).first().click({ timeout: 10_000 });
  await wait(p, 500);
}

module.exports = { start, open, put, set, corner, mode, games, shut };
