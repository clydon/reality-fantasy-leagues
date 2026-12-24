// Dev-only: Castaways' Stats on its real pages (docs/PLAN-every-stat.md), shot by shot as the design round's lab was, so a frame here sits
// beside its approved one (kept in .ui-atlas/every-stat/shots) under the same name:
//
//   BASE=http://localhost:3032 node scripts/dev-test/episodes-lab-shots.js --set=real|real-other [--only=v-totals] [--who=casey]
//        [--height=667] --out=.ui-atlas/every-stat/real        (--set=doors: the ways in from Tonight, the hub and a sheet)
//   python scripts/dev-test/every-stat-sheet.py <stage> <name> [<name>...] --out=<file>     each approved frame over its real one
//
// Required by episodes-lab-shots.js. `real`: Survivor 51 (stage complete, after). `real-other`: any show, or another viewer.

/** An address said the design round's way (`tab=cast&page=stat&id=votes:stayed&by=episode`) as the app's. */
const real = (query) => (base) => {
  const q = new URLSearchParams(query);
  const [page, id, who, b] = ["page", "id", "who", "b"].map((k) => q.get(k));
  const enc = encodeURIComponent;
  if (page === "stat") return `${base}/cast/stats/${enc(id)}?by=${q.get("by") ?? "totals"}`;
  if (page === "person") return `${base}/cast/people/${enc(who)}`;
  if (page === "two") return `${base}/cast/people/${enc(who)}/with/${enc(b)}`;
  if (page === "table") return `${base}/cast/table`;
  return `${base}/cast?view=${q.get("view") ?? "stats"}`;
};
const wait = (ms) => (p) => p.waitForTimeout(ms);
const bySteps = { Totals: '[data-by="totals"]', nights: '[data-by="episode"]' };

const REAL = [
  { name: "s-home", at: real("tab=cast"), whole: true },
  { name: "s-faces", at: real("tab=cast&view=faces"), whole: true },
  { name: "s-find", at: real("tab=cast"), steps: [{ in: "[data-find-stat]", type: "votes" }] },
  { name: "s-find-journey", at: real("tab=cast"), steps: [{ in: "[data-find-stat]", type: "journey" }] },
  { name: "s-find-name", at: real("tab=cast"), steps: [{ in: "[data-find-stat]", type: "devin" }] },
  { name: "s-find-none", at: real("tab=cast"), steps: [{ in: "[data-find-stat]", type: "confessionals" }] },
  { name: "s-lately", at: real("tab=cast"), steps: ['[data-stat="wentOnJourney"]', "[data-back]", '[data-stat="lostVote"]', "[data-back]", (p) => p.evaluate(() => scrollTo(0, 0)), wait(400)] },
  { name: "v-totals", at: real("tab=cast"), steps: ['[data-leader="votes:stayed"]', bySteps.Totals], whole: true },
  { name: "v-episode", at: real("tab=cast"), steps: ['[data-leader="votes:stayed"]', bySteps.nights], whole: true },
  { name: "v-night", at: real("tab=cast"), steps: ['[data-leader="votes:stayed"]', bySteps.nights, '[data-cell="Devin Way:8"]'] },
  { name: "v-most", at: real("page=stat&id=votes:most") },
  { name: "v-against", at: real("page=stat&id=votes:against&by=episode") },
  { name: "v-right", at: real("page=stat&id=votes:right"), whole: true },
  { name: "v-right-episode", at: real("page=stat&id=votes:right&by=episode") },
  { name: "v-chart", at: real("page=stat&id=votes:chart"), whole: true },
  { name: "v-chart-end", at: real("page=stat&id=votes:chart"), steps: [(p) => p.locator("[data-vote-chart] > div").first().evaluate((el) => (el.scrollLeft = 999)), wait(300)] },
  { name: "v-chart-night", at: real("page=stat&id=votes:chart"), steps: ['[data-vote="Mike Pinsky:7"]'] },
  { name: "j-totals", at: real("page=stat&id=wentOnJourney") },
  { name: "j-episode", at: real("page=stat&id=wentOnJourney&by=episode") },
  { name: "j-night", at: real("page=stat&id=wentOnJourney&by=episode"), steps: ["[data-grid-row]"] },
  { name: "x-once", at: real("page=stat&id=mutinied") },
  { name: "x-nobody", at: real("page=stat&id=challengeThird") },
  { name: "x-immunity", at: real("page=stat&id=individualImmunity") },
  { name: "x-tribe", at: real("page=stat&id=tribeImmunity&by=episode") },
  { name: "x-points", at: real("tab=cast"), steps: ['[data-stat^="points:"]', bySteps.nights] },
  { name: "x-picker", at: real("page=stat&id=wentOnJourney"), steps: ["[data-stat-picker]"] },
  { name: "x-filter", at: real("page=stat&id=votes:stayed"), steps: ["[data-filter]"] },
  { name: "x-merge", at: real("page=stat&id=votes:stayed&by=episode"), steps: ["[data-filter]", '[data-span-preset="Merged"]', (p) => p.keyboard.press("Escape")] },
  { name: "p-devin", at: real("page=person&who=Devin Way"), whole: true },
  { name: "p-kilby", at: real("page=person&who=Danny Kilby"), whole: true },
  { name: "p-place", at: real("page=person&who=Danny Kilby"), steps: ['[data-their-stat="votes:stayed"]', bySteps.Totals] },
  { name: "p-pick", at: real("page=person&who=Devin Way"), steps: ['[data-door="compare"]'] },
  { name: "p-story", at: real("page=person&who=Devin Way"), steps: ['[data-door="story"]'] },
  { name: "p-two", at: real("page=two&who=Devin Way&b=Sharonda Cox"), whole: true },
  { name: "t-table", at: real("tab=cast"), steps: ["[data-as-table]"] },
  { name: "t-votes", at: real("page=table"), steps: ['[data-sort="votes:stayed"]', (p) => p.locator("[data-table-scroll]").evaluate((el) => (el.scrollLeft = 372)), wait(300)] },
  // A card on Episodes ("Went on a journey"): that stat, on him, that night.
  { name: "d-stat", at: (base) => `${base}/cast/stats/wentOnJourney?who=Cristian%20Chavez&ep=8&by=episode` },
];
// The doors (part 3): Tonight's stats, the hub's By the numbers, a castaway's sheet from any other screen, and what each opens. Any stage.
const near = (sel) => async (p) => {
  await p.locator(sel).first().waitFor({ timeout: 30000 });
  await p.locator(sel).first().scrollIntoViewIfNeeded();
  await p.waitForTimeout(900);
};
const foot = (p) => p.locator("[data-a2-stats] [data-all-stats]").evaluate((el) => scrollBy(0, el.getBoundingClientRect().bottom - innerHeight + 96));
const board = [near("[data-a2-stats]"), near("[data-stat-week]"), foot, wait(500)];
const DOORS = [
  { name: "o-tonight", at: (base) => `${base}/tonight`, steps: board },
  { name: "o-week", at: (base) => `${base}/tonight`, steps: [...board, "[data-stat-week]"] },
  { name: "o-board", at: (base) => `${base}/tonight`, steps: [...board, "[data-board] >> nth=1 >> [data-board-person] >> nth=1"] },
  { name: "o-all", at: (base) => `${base}/tonight`, steps: [...board, "[data-all-stats]"] },
  { name: "o-numbers", at: () => "/home?page=numbers", steps: [near("[data-numbers-row]")] },
  { name: "o-number", at: () => "/home?page=numbers", steps: [near("[data-numbers-row]"), '[data-numbers-row="votes:stayed"]', wait(1500)] },
  { name: "o-sheet", at: (base) => `${base}/tonight`, steps: [near("[data-a2-stats]"), "[data-roster-face], [data-a2-best] button"] },
  { name: "o-person", at: (base) => `${base}/tonight`, steps: [near("[data-a2-stats]"), "[data-roster-face], [data-a2-best] button", "[data-whole-person]", wait(1200)] },
];
const OTHER = [
  { name: "s-home", at: real("tab=cast"), whole: true },
  { name: "s-faces", at: real("tab=cast&view=faces") },
  { name: "s-first", at: real("tab=cast"), steps: ["[data-leader]"] },
  { name: "s-second", at: real("tab=cast"), steps: ["[data-leader] >> nth=1", bySteps.nights] },
  { name: "s-third", at: real("tab=cast"), steps: ["[data-leader] >> nth=2", bySteps.nights] },
  { name: "s-chart", at: real("page=stat&id=votes:chart") },
  { name: "s-table", at: real("page=table") },
  { name: "s-person", at: real("tab=cast"), steps: ["[data-leader]", bySteps.Totals, "[data-total]", '[data-door="person"]'], whole: true },
];

module.exports = { real: REAL, "real-other": OTHER, doors: DOORS };
