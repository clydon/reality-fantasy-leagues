// The Episodes round's shots (episodes-lab-shots.js), second round (docs/design-round/episodes-round2.md), and every stat (`stats`, `stats-other`: every-stat.md): each an address on the show and
// the taps that lead to it. (Round 1's sets are in git: 0ada2afe.)
const lab = (q) => (show) => `${show}/episodes-lab?${q}`;
const M = (type) => `[data-moment^="8:${type}"]`;
const wait = (ms) => (p) => p.waitForTimeout(ms);
const P = (n) => `[data-person="${n}"]`;
const KRISTIN = "Kristin Flickinger";
/** Kristin's idol to her Shot in the Dark, from her face; then Cristian too; then sent. */
const fix = [P(KRISTIN), `[data-night-sheet] ${M("idolPlayed")}`, '[data-fix="moment"]', '[data-moment-to="playedShotInTheDark"]'];
/** The same from the moment itself, where which of the three is asked. */
const fixFrom = (open) => [open, '[data-fix="moment"]', `[data-unit="${KRISTIN}"]`, '[data-moment-to="playedShotInTheDark"]'];
module.exports = {
  // Today's Episodes on Ep 8, and today's Castaways: Faces, then Stats.
  before: [
    { name: "today-list", at: (s) => `${s}/episodes` },
    { name: "today-ep8", at: (s) => `${s}/episodes?page=ep8` },
    { name: "today-faces", at: (s) => `${s}/cast` },
    { name: "today-stats", at: (s) => `${s}/cast`, steps: ["[data-cast-view] button:nth-child(2)"] },
  ],
  // The three directions and the remix: first view and whole page.
  views: ["rundown", "scorecard", "reel", "remix"].flatMap((d) => [
    { name: `${d}-ep8`, at: lab(`d=${d}&ep=8`), whole: d !== "reel" },
    { name: `${d}-ep6`, at: lab(`d=${d}&ep=6`), whole: d !== "reel" },
  ]),
  finale: [
    { name: "remix-ep13", at: lab("d=remix&ep=13"), whole: true },
    { name: "remix-ep3", at: lab("d=remix&ep=3"), whole: true },
    { name: "remix-ep6-missing", at: lab("d=remix&ep=6&case=missing") },
  ],
  // The Ep 8 correction, start to finish, in the remix; then its key frames in the others.
  pair: [
    { name: "p1-find", at: lab("d=remix&ep=8"), scrollTo: P(KRISTIN) },
    { name: "p2-night", at: lab("d=remix&ep=8"), steps: fix.slice(0, 1) },
    { name: "p3-moment", at: lab("d=remix&ep=8"), steps: fix.slice(0, 2) },
    { name: "p4-what", at: lab("d=remix&ep=8"), steps: fix.slice(0, 3) },
    { name: "p5-outcome", at: lab("d=remix&ep=8"), steps: fix },
    { name: "p6-both", at: lab("d=remix&ep=8"), steps: [...fix, "[data-twins]"] },
    { name: "p7-checking", at: lab("d=remix&ep=8&hold=1"), steps: [...fix, "[data-twins]", "[data-send-fix]", wait(700)], scrollTo: P("Jelly Loblack") },
    { name: "p8-fixed", at: lab("d=remix&ep=8"), steps: [...fix, "[data-twins]", "[data-send-fix]", wait(5200)], scrollTo: P("Jelly Loblack") },
    { name: "p9-why", at: lab("d=remix&ep=8&case=fixed"), steps: [P("Jelly Loblack"), `[data-night-sheet] ${M("idolPlayed")}`] },
    { name: "r-outcome", at: lab("d=rundown&ep=8"), steps: fixFrom(M("idolPlayed")) },
    { name: "r-fixed", at: lab("d=rundown&ep=8"), steps: [...fixFrom(M("idolPlayed")), "[data-twins]", "[data-send-fix]", wait(5200)], scrollTo: '[data-part="along"]' },
    { name: "s-fixed", at: lab("d=scorecard&ep=8"), steps: [...fix, "[data-twins]", "[data-send-fix]", wait(5200)], scrollTo: P("Jelly Loblack") },
    { name: "h-card", at: lab("d=reel&ep=8"), steps: [(p) => p.locator('[data-reel-card^="8:idolPlayed"]').evaluate((el) => el.scrollIntoView({ inline: "center" })), wait(600)] },
    { name: "h-fixed", at: lab("d=reel&ep=8"), steps: [(p) => p.locator('[data-reel-card^="8:idolPlayed"]').evaluate((el) => el.scrollIntoView({ inline: "center" })), wait(600), ...fixFrom(M("idolPlayed")), "[data-twins]", "[data-send-fix]", wait(5200)] },
  ],
  // The other three fixes, a second opinion, and one kept.
  fixes: [
    { name: "f-mode", at: lab("d=remix&ep=8"), steps: ["[data-fix-something]"] },
    { name: "f-linked", at: lab("d=remix&ep=8"), steps: [...fix, "[data-twins]", "[data-linked]"] },
    { name: "f-another", at: lab("d=remix&ep=6&case=missing"), steps: ['[data-moment="6:tribeImmunity"]', '[data-fix="another"]'] },
    { name: "f-another-out", at: lab("d=remix&ep=6&case=missing"), steps: ['[data-moment="6:tribeImmunity"]', '[data-fix="another"]', '[data-who="Dina"]'] },
    { name: "f-another-fixed", at: lab("d=remix&ep=6&case=missing"), steps: ['[data-moment="6:tribeImmunity"]', '[data-fix="another"]', '[data-who="Dina"]', "[data-send-fix]", wait(5200)] },
    { name: "f-person", at: lab("d=remix&ep=12"), steps: ['[data-moment^="12:rewardWin"]', '[data-fix="person"]', '[data-who="Devin Way"]'] },
    { name: "f-remove", at: lab("d=remix&ep=8"), steps: [P("Cristian Chavez"), `[data-night-sheet] ${M("wentOnJourney")}`, '[data-fix="remove"]'] },
    { name: "f-add", at: lab("d=remix&ep=8"), steps: ["[data-add-moment]", { in: "[data-add-box]", type: "jelly idol" }] },
    { name: "f-ask", at: lab("d=remix&ep=8"), steps: [P(KRISTIN), `[data-night-sheet] ${M("idolPlayed")}`, "[data-second]"] },
    { name: "f-answer", at: lab("d=remix&ep=8&case=opinions"), steps: [P(KRISTIN), `[data-night-sheet] ${M("idolPlayed")}`] },
    { name: "f-kept", at: lab("d=remix&ep=12&case=kept") },
  ],
  // Castaways › Stats › By episode, both ways, and the doors.
  season: [
    { name: "g-points", at: lab("tab=cast&v=grid"), whole: true },
    { name: "g-immunity", at: lab("tab=cast&v=grid"), steps: ['[data-kind="immunity"]'] },
    { name: "g-reward", at: lab("tab=cast&v=grid"), steps: ['[data-kind="reward"]'] },
    { name: "g-idols", at: lab("tab=cast&v=grid"), steps: ['[data-kind="idols"]'] },
    { name: "g-last5", at: lab("tab=cast&v=grid"), steps: ['[data-calm-button="when"]', '[data-span-preset="Last 5"]', '[data-calm-button="when"]'] },
    { name: "g-sort8", at: lab("tab=cast&v=grid"), steps: ['[data-grid-ep="8"]'] },
    { name: "g-square", at: lab("tab=cast&v=grid"), steps: ['[data-cell="Danny Kilby:8"]'] },
    { name: "l-points", at: lab("tab=cast&v=lines"), whole: true },
    { name: "l-kilby", at: lab("tab=cast&v=lines&who=Danny Kilby") },
    { name: "l-immunity", at: lab("tab=cast&v=lines"), steps: ['[data-kind="immunity"]'] },
    { name: "g-totals", at: lab("tab=cast&v=grid&by=totals") },
    { name: "b-points", at: lab("tab=cast&v=both"), whole: true },
    { name: "b-kilby", at: lab("tab=cast&v=both"), steps: ['[data-season-of="Danny Kilby"]'] },
    { name: "b-kilby-immunity", at: lab("tab=cast&v=both"), steps: ['[data-kind="immunity"]', '[data-season-of="Danny Kilby"]'] },
    { name: "b-square", at: lab("tab=cast&v=both"), steps: ['[data-cell="Danny Kilby:8"]'] },
    { name: "door-kilby", at: lab("d=remix&ep=8"), steps: [P("Danny Kilby")] },
    { name: "door-kilby-season", at: lab("d=remix&ep=8"), steps: [P("Danny Kilby"), '[data-door="season"]', wait(900)] },
  ],
  // Every stat (docs/design-round/every-stat.md): the way in, a stat both ways, the votes, a person, two, the table, and the doors.
  stats: [
    { name: "s-home", at: lab("tab=cast"), whole: true },
    { name: "s-find", at: lab("tab=cast"), steps: [{ in: "[data-find-stat]", type: "votes" }] },
    { name: "s-find-journey", at: lab("tab=cast"), steps: [{ in: "[data-find-stat]", type: "journey" }] },
    { name: "s-find-name", at: lab("tab=cast"), steps: [{ in: "[data-find-stat]", type: "devin" }] },
    { name: "s-find-none", at: lab("tab=cast"), steps: [{ in: "[data-find-stat]", type: "confessionals" }] },
    { name: "s-lately", at: lab("tab=cast"), steps: ['[data-stat="wentOnJourney"]', "[data-back]", '[data-stat="lostVote"]', "[data-back]", (p) => p.evaluate(() => scrollTo(0, 0)), wait(400)] },
    { name: "v-totals", at: lab("tab=cast"), steps: ['[data-leader="votes:stayed"]'], whole: true },
    { name: "v-episode", at: lab("tab=cast"), steps: ['[data-leader="votes:stayed"]', '[data-by="episode"]'], whole: true },
    { name: "v-night", at: lab("tab=cast"), steps: ['[data-leader="votes:stayed"]', '[data-by="episode"]', '[data-cell="Devin Way:8"]'] },
    { name: "v-most", at: lab("tab=cast&page=stat&id=votes:most") },
    { name: "v-against", at: lab("tab=cast&page=stat&id=votes:against&by=episode") },
    { name: "v-right", at: lab("tab=cast&page=stat&id=votes:right"), whole: true },
    { name: "v-right-episode", at: lab("tab=cast&page=stat&id=votes:right&by=episode") },
    { name: "v-chart", at: lab("tab=cast&page=stat&id=votes:chart"), whole: true },
    { name: "v-chart-end", at: lab("tab=cast&page=stat&id=votes:chart"), steps: [(p) => p.locator("[data-vote-chart] > div").first().evaluate((el) => (el.scrollLeft = 999)), wait(300)] },
    { name: "v-chart-night", at: lab("tab=cast&page=stat&id=votes:chart"), steps: ['[data-vote="Mike Pinsky:7"]'] },
    { name: "j-totals", at: lab("tab=cast&page=stat&id=wentOnJourney") },
    { name: "j-episode", at: lab("tab=cast&page=stat&id=wentOnJourney&by=episode") },
    { name: "j-night", at: lab("tab=cast&page=stat&id=wentOnJourney&by=episode"), steps: ["[data-grid-row]"] },
    { name: "x-once", at: lab("tab=cast&page=stat&id=mutinied") },
    { name: "x-nobody", at: lab("tab=cast&page=stat&id=challengeThird") },
    { name: "x-immunity", at: lab("tab=cast&page=stat&id=individualImmunity") },
    { name: "x-tribe", at: lab("tab=cast&page=stat&id=tribeImmunity&by=episode") },
    { name: "x-points", at: lab("tab=cast"), steps: ['[data-stat^="points:"]', '[data-by="episode"]'] },
    { name: "x-picker", at: lab("tab=cast&page=stat&id=wentOnJourney"), steps: ["[data-stat-picker]"] },
    { name: "x-filter", at: lab("tab=cast&page=stat&id=votes:stayed"), steps: ["[data-filter]"] },
    { name: "x-merge", at: lab("tab=cast&page=stat&id=votes:stayed&by=episode"), steps: ["[data-filter]", '[data-span-preset="Merged"]', (p) => p.keyboard.press("Escape")] },
    { name: "p-devin", at: lab("tab=cast&page=person&who=Devin Way"), whole: true },
    { name: "p-kilby", at: lab("tab=cast&page=person&who=Danny Kilby"), whole: true },
    { name: "p-place", at: lab("tab=cast&page=person&who=Danny Kilby"), steps: ['[data-their-stat="votes:stayed"]'] },
    { name: "p-pick", at: lab("tab=cast&page=person&who=Devin Way"), steps: ["[data-compare]"] },
    { name: "p-two", at: lab("tab=cast&page=two&who=Devin Way&b=Sharonda Cox"), whole: true },
    { name: "t-table", at: lab("tab=cast"), steps: ["[data-as-table]"] },
    { name: "t-votes", at: lab("tab=cast&page=table"), steps: ['[data-sort="votes:stayed"]', (p) => p.locator("[data-table-scroll]").evaluate((el) => (el.scrollLeft = 372)), wait(300)] },
    { name: "d-moment", at: lab("d=remix&ep=8"), steps: [P("Cristian Chavez"), `[data-night-sheet] ${M("wentOnJourney")}`] },
    { name: "d-stat", at: lab("d=remix&ep=8"), steps: [P("Cristian Chavez"), `[data-night-sheet] ${M("wentOnJourney")}`, '[data-door="stat"]'] },
    { name: "d-back", at: lab("d=remix&ep=8"), steps: [P("Cristian Chavez"), `[data-night-sheet] ${M("wentOnJourney")}`, '[data-door="stat"]', "[data-back]"] },
  ],
  // Another show, or another viewer, on every stat.
  "stats-other": [
    { name: "s-home", at: lab("tab=cast"), whole: true },
    { name: "s-first", at: lab("tab=cast"), steps: ["[data-leader]"] },
    { name: "s-second", at: lab("tab=cast"), steps: ["[data-leader] >> nth=1", '[data-by="episode"]'] },
    { name: "s-third", at: lab("tab=cast"), steps: ["[data-leader] >> nth=2", '[data-by="episode"]'] },
    { name: "s-chart", at: lab("tab=cast&page=stat&id=votes:chart") },
    { name: "s-table", at: lab("tab=cast&page=table") },
    { name: "s-person", at: lab("tab=cast"), steps: ["[data-leader]", "[data-total]", '[data-door="person"]'], whole: true },
  ],
  // Another show, or another viewer.
  other: [
    { name: "remix", at: lab("d=remix"), whole: true },
    { name: "rundown", at: lab("d=rundown") },
    { name: "scorecard", at: lab("d=scorecard") },
    { name: "reel", at: lab("d=reel") },
    { name: "grid", at: lab("tab=cast&v=both") },
  ],
  // Every stat, on its real pages.
  ...require("./every-stat-sets"),
};
