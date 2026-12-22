// The corrections on an episode's page of a show's Episodes tab (src/new/show/record/foot.tsx), for the checks that drive them
// (check-new-community.js, check-new-settling.js, check-new-ours.js): never plates on the page itself, only one row at its foot,
// "Changes to this episode", saying how many ("9 changes · 1 house ruling"); tapped, a sheet with a plate for each save (several
// results one save changed share a plate, "17 results", every one of them listed) and any house ruling on its own.
//
//   const { openCorrections, noCorrections, noCorrectionPlates } = require("./corrections");
//   const plates = await openCorrections(page, check, { count: 1, rulings: 1 });   // on an episode's page; returns the plates' texts, the sheet left open
//   await noCorrections(page, check);                                               // an episode with none: no row
//   await noCorrectionPlates(page, check);                                          // the tab as it opens: no plates on the page
//
// `check(ok, label, detail)` is the calling check's own. Needs nothing else: no fixture, no rows of its own.

/** `phrase` in `text` as whole words and numbers: "1 change" isn't in "11 changes", nor "1 house ruling" in "1 house rulings". */
const says = (text, phrase) => new RegExp(`(?:^|[^0-9])${phrase}(?:$|[^a-z])`, "i").test(text);

/** On an episode's page with corrections: where their row sits, closed with its count, then opened. Returns the plates' texts. */
async function openCorrections(page, check, { count, rulings = 0, where = "the episode page" } = {}) {
  const row = page.locator("[data-foot-changes]");
  await row.waitFor({ timeout: 20000 });
  const placed = await page.evaluate(() => {
    const row = document.querySelector("[data-foot-changes]");
    const top = document.querySelector("[data-record] [data-moment]");
    // One of the foot's rows, under everything the night had.
    return { foot: !!row.closest("[data-foot]"), under: !top || top.getBoundingClientRect().bottom <= row.getBoundingClientRect().top };
  });
  check(placed.foot && placed.under, `${where}: the corrections are a row at the foot, under the night, not at the top`, JSON.stringify(placed));
  check((await page.locator("[data-changes], [data-corrected]").count()) === 0, `${where}: the corrections are closed, no plates shown`);
  const text = await row.innerText();
  const said = `${count} ${count === 1 ? "change" : "changes"}`;
  check(/Changes to this episode/.test(text) && says(text, said) && Number(await row.getAttribute("data-foot-changes")) === count, `${where}: the row says ${said}`, text);
  check(rulings ? says(text, `${rulings} house ruling${rulings === 1 ? "" : "s"}`) : !/house ruling/i.test(text), `${where}: ${rulings ? `the row names ${rulings} house ruling${rulings === 1 ? "" : "s"}` : "no house ruling on the row"}`, text);
  await row.click();
  await page.locator("[data-changes] [data-corrected]").first().waitFor({ timeout: 10000 });
  // A long save lists its first few: the rest are a tap away.
  for (const more of await page.locator("[data-changes] [data-corrected-more]").all()) await more.click();
  const plates = await page.locator("[data-changes] [data-corrected]").allInnerTexts();
  const said1 = await page.locator("[data-changes] [data-corrected]").evaluateAll((els) => els.map((el) => ({ n: Number(el.dataset.correctedN ?? 1), listed: el.querySelectorAll("li").length })));
  check(
    said1.reduce((t, p) => t + p.n, 0) === count && said1.every((p) => p.n === 1 || p.listed === p.n) && plates.every((p) => /Corrected/i.test(p) && /changed it for everyone|\bBy /.test(p)),
    `${where}: opened, every correction on a Corrected plate that says who changed it`,
    `${JSON.stringify(said1)} ${plates.join(" | ")}`
  );
  return plates;
}

/** An episode's page with nothing corrected: no row at all, once its results have been read. */
async function noCorrections(page, check, where = "an episode with no corrections") {
  const ep = await page.locator("[data-record]").first().getAttribute("data-record", { timeout: 20000 });
  await page.waitForFunction((n) => performance.getEntriesByType("resource").some((r) => new RegExp(`/results/${n}(\\?|$)`).test(r.name) && r.responseEnd), ep, { timeout: 20000 });
  await page.waitForTimeout(400);
  check((await page.locator("[data-foot-changes], [data-corrected]").count()) === 0, `${where}: no row of changes`);
}

/** The tab as it opens: corrections live only behind the episode's own row (data-correction-row was the old list's mark). */
async function noCorrectionPlates(page, check) {
  await page.locator("[data-record] [data-foot]").first().waitFor({ timeout: 20000 });
  check((await page.locator("[data-correction-row], [data-corrected], [data-corrections]").count()) === 0, "the Episodes tab: no corrections strewn on the page");
}

module.exports = { openCorrections, noCorrections, noCorrectionPlates };
