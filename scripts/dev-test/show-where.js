// Dev-only helper: where you are in an episode, said the way a person says it in the watch along (src/new/show/watch-along.tsx, src/new/watch/). For the checks that need it somewhere; watch-where-look.js has every
// state of the top itself, and sport-where.js is a game's.
//
//   const along = require("./show-where");
//   await along.start(p);                          // the page before you're in, and its yellow button: "Start with your TV", "Watch live"
//   await along.start(p, { copy: "stream", at: "24:10" });   // Any ads in it? (stream: none, ads: I have to watch them, rec: I can skip them, live), and part way through already
//   await along.set(p, "1:40");                    // once you're in: the clock's sheet, what the television says, Done
//   await along.pause(p); await along.go(p);       // the yellow top, and out of it
//   await along.over(p);                           // to its end: the clock put at the last of it, and run out (`[data-ended]`)
//   await along.leave(p);                          // paused, and the finish held down: out of it
//   await along.secs(p);                           // the clock, in seconds of the episode
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const seen = (p, sel) => p.locator(sel).filter({ visible: true });
const wait = (p, ms = 300) => p.waitForTimeout(ms);
/** The ways in that the one yellow button is, by what it says. */
const START = '[data-start="stream"], [data-start="join-live"], [data-start="soon"]';

/** In the clock's sheet: this, typed as digits, and Done. */
async function says(p, time) {
  await p.locator("[data-where] [data-where-at]").focus();
  await p.keyboard.type(time.replace(/\D/g, ""));
  await p.keyboard.press("Enter");
  await wait(p);
  await seen(p, "[data-sheet-done]").click();
  await seen(p, '[role="dialog"] [data-where]').waitFor({ state: "detached", timeout: 10_000 });
}
async function start(p, { copy = null, at = null, timeout = 60_000 } = {}) {
  await seen(p, START).first().waitFor({ timeout });
  if (copy) await seen(p, `[data-copy="${copy}"]`).click();
  if (at) {
    await seen(p, '[data-start="set"]').click();
    await seen(p, '[role="dialog"] [data-where]').waitFor({ timeout: 10_000 });
    await wait(p, 400);
    await says(p, at);
  } else await seen(p, START).first().click();
  await p.locator('[data-watch-start="start"]').waitFor({ state: "detached", timeout: 15_000 });
  await wait(p, 400);
}
async function open(p) {
  // (Told where to put their television, there's only going on from it.)
  if ((await seen(p, "[data-go]").count()) && !(await seen(p, "[data-clock], [data-set]").count())) await go(p);
  if (!(await seen(p, '[role="dialog"] [data-where]').count())) await seen(p, "[data-clock], [data-set]").first().click();
  await seen(p, '[role="dialog"] [data-where]').waitFor({ timeout: 10_000 });
  await wait(p, 400);
}
async function set(p, time, { copy = null } = {}) {
  await open(p);
  if (copy || (await seen(p, "[data-live-by]").count())) await seen(p, `[data-where] [data-copy="${copy ?? "ads"}"]`).click();
  await says(p, time);
  await wait(p);
}
const pause = async (p) => (await seen(p, "[data-pause]").first().click(), await seen(p, "[data-stopped]").waitFor({ timeout: 5000 }), await wait(p, 600));
const go = async (p) => (await seen(p, "[data-go]").first().click(), await seen(p, "[data-stopped]").waitFor({ state: "detached", timeout: 5000 }), await wait(p));
const secs = (p) => p.locator("[data-watch-clock]").first().getAttribute("data-watch-clock").then(Number);
/** The last of it that can be put in, and the little that's left let go by. */
async function over(p) {
  if (await seen(p, "[data-ended]").count()) return;
  await open(p);
  if (await seen(p, "[data-live-by]").count()) await seen(p, '[data-where] [data-copy="ads"]').click();
  await p.locator("[data-slider] input").fill(await p.locator("[data-slider] input").getAttribute("max"));
  await p.evaluate(() => document.activeElement?.blur());
  await wait(p);
  await seen(p, "[data-sheet-done]").click();
  await seen(p, "[data-ended]").waitFor({ timeout: 90_000 });
  await wait(p);
}
async function leave(p) {
  if (!(await seen(p, "[data-stopped]").count())) await pause(p);
  const b = await seen(p, "[data-finish]").first().boundingBox();
  await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await p.mouse.down();
  await wait(p, 1600);
  await p.mouse.up();
  await wait(p, 600);
}
module.exports = { START, start, open, set, pause, go, over, leave, secs };
