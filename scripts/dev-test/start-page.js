// Dev-only: Start a game as a hand uses it (src/new/start/), for any check on a real page: the wall, the page of the one that's tapped, Start it. The marks are here, so there's one place to
// mend.
//
//   const Start = require("./start-page");
//   await Start.open(page, seasonId, { base })      a show's Games tab, then its Start a game: the wall
//   await Start.pick(page, "pool", { long: "next" })   how long (rest, few, next; a sport's season, week, game), then a kind (start-gallery's id): its page, up
//   await Start.game(page)                          the game as the page holds it: { base, spec, span, pace, bots, page }, or null on the wall
//   await Start.put(page, spec)                     it with another spec, as a tap on the block leaves it (what each tap does is the block's own checks')
//   await Start.pace(page, "own" | "live" | "strict"); await Start.bots(page, 2)
//   await Start.begin(page)                         Start it; the first tap (a face) is Start.tap(page, name)
//   await Start.undo(page)                          taken back
//
// `game`, `put`, `pace` and `bots` go by the page's own development readout (window.__START_GAME__, start.tsx), so they need a development server; the rest is taps.
"use strict";
const wait = (page, ms) => page.waitForTimeout(ms);
const KIND = (id) => `[data-kinds] [data-kind="${id}"], [data-found] [data-kind="${id}"], [data-shelf] [data-kind="${id}"]`;
const ONE = "[data-one-page]";

async function open(page, seasonId, { base = process.env.BASE || "http://localhost:3000", timeout = 90000 } = {}) {
  await page.goto(`${base}/show/${seasonId}/games`, { waitUntil: "domcontentloaded" });
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
  await require("./show-tab").start(page, { timeout });
  await up(page, { timeout });
}
/** The wall's there, with every kind on it. */
async function up(page, { timeout = 60000 } = {}) {
  await page.locator("[data-wall]").first().waitFor({ timeout });
  await wait(page, 700);
}
async function pick(page, id, { long = null, timeout = 30000 } = {}) {
  if (long && (await page.locator(`[data-length="${long}"]`).count())) await page.locator(`[data-length="${long}"]`).click();
  const kind = page.locator(KIND(id)).first();
  if (!(await kind.count())) throw new Error(`no kind ${id} on the wall`);
  await kind.evaluate((e) => e.scrollIntoView({ block: "center" }));
  await kind.click();
  await page.locator(ONE).last().waitFor({ timeout });
  await wait(page, 500);
}
const game = (page) => page.evaluate(() => ((g) => (g && g.spec ? JSON.parse(JSON.stringify({ base: g.base, spec: g.spec, span: g.spec.span ?? null, pace: g.run.pace, bots: g.bots, page: g.page })) : null))(window.__START_GAME__));
const say = async (page, what, v) => (await page.evaluate(([w, x]) => window.__START_GAME__[w](x), [what, v]), await wait(page, 200));
const put = (page, spec) => say(page, "put", spec);
const pace = (page, v) => say(page, "pace", v);
const bots = (page, n) => say(page, "beside", n);
/** Why Start it can't be tapped, or null. */
const off = async (page) => ((b) => b.isDisabled().then((no) => (no ? b.innerText() : null)))(page.locator("[data-start-it]").last());
async function begin(page) {
  const why = await off(page);
  if (why) throw new Error(`Start it is off: ${why.replace(/\s+/g, " ")}`);
  await page.locator("[data-start-it]").last().click();
}
const tap = (page, id) => (id ? page.locator(`[data-tap="${id}"]`) : page.locator("[data-tap]").first()).click();
const back = (page) => page.locator("[data-start-back]").last().click();
const undo = (page) => page.locator("[data-toast]").getByRole("button", { name: /^undo$/i }).click();

module.exports = { ONE, KIND, open, up, pick, game, put, pace, bots, off, begin, tap, back, undo };
