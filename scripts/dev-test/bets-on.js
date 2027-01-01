// Dev-only helper: chips put down in a betting pool's sheet (src/new/show/bets.tsx), the way a person does it: an answer tapped (10), then chips from the tray. For a check that needs a bet made on a real
// page; the sheet itself is checked by check-bets.js. Nothing of its own in the database.
//
//   const { openBets, putOn, onSheet, closeBets } = require("./bets-on");
//   await openBets(page, `${BASE}/show/<season>/game/<league>`);     // the game's page, then its button
//   await putOn(page, "boot", "<castaway id>", 50);                  // that question's tab, 50 on that answer: what it came to
//   await closeBets(page);                                            // what's down is sent, and it's shut

const pause = (p, ms) => p.waitForTimeout(ms);
/** (A tap within 120 ms of the last is taken for a slip: bets-on goes at a person's speed.) */
const BEAT = 180;

async function openBets(p, url) {
  if (url) await p.goto(url, { waitUntil: "load" });
  const open = p.locator("[data-bets-open]:visible").first();
  await open.waitFor({ timeout: 30000 });
  await open.click();
  await p.locator("[role=dialog] [data-bet-ask]").waitFor({ timeout: 15000 });
  await pause(p, 450);
}

const num = async (l, a) => Number(await l.first().getAttribute(a).catch(() => NaN));
/** What the sheet says: what's left, what of it is free, and what each tab has on it. */
async function onSheet(p) {
  const d = p.locator("[role=dialog]:visible").last();
  const tabs = await d.locator("[data-bet-tab]").evaluateAll((els) => els.map((e) => [e.getAttribute("data-bet-tab"), Number((e.querySelector("b")?.textContent || "").replace(/\D/g, "")) || 0]));
  return { ask: await d.locator("[data-bet-ask]").first().getAttribute("data-bet-ask"), left: await num(d.locator("[data-left]"), "data-left"), free: await num(d.locator("[data-free]"), "data-free"), on: Object.fromEntries(tabs), says: (await d.locator("[data-tray-says]").first().textContent().catch(() => "")) || "" };
}
const pileOn = (p, a) => p.locator(`[role=dialog]:visible [data-answer="${a}"] [data-pile]`);

/** `n` on `answer` of `question`: its tab, the answer, then chips till it's that much (tens, so 20 is the first chip taken back and a 20 in its place). Resolves with what's on it. */
async function putOn(p, question, answer, n) {
  const d = p.locator("[role=dialog]:visible").last();
  await d.locator(`[data-bet-tab="${question}"]`).click();
  await pause(p, BEAT);
  const pile = pileOn(p, answer);
  while (await pile.count()) {
    await pile.click();
    await pause(p, BEAT);
  }
  await d.locator(`[data-answer-option="${answer}"]`).click();
  await pause(p, BEAT);
  const down = (k) => k === 0 || (k >= 20 && [100, 50, 20].some((c) => c <= k && down(k - c)));
  let more = n - 10;
  if (!down(more)) {
    await pause(p, 400); // (a pile that's only just landed isn't taken back by the tap after it)
    await pile.click();
    await pause(p, BEAT);
    more = n;
  }
  while (more > 0) {
    const c = [100, 50, 20].find((x) => x <= more && down(more - x));
    if (!c || (await d.locator(`[data-chip-home="${c}"]`).isDisabled())) break;
    await d.locator(`[data-chip-home="${c}"]`).click();
    await pause(p, BEAT);
    more -= c;
  }
  return num(pile, "data-pile");
}

async function closeBets(p) {
  await p.locator("[role=dialog]:visible [data-sheet-done], [role=dialog]:visible button", { hasText: /^Close$/ }).first().click();
  await p.locator("[role=dialog]:visible [data-bet-ask]").waitFor({ state: "detached", timeout: 8000 });
  await pause(p, 400);
}

module.exports = { openBets, onSheet, pileOn, putOn, closeBets };
