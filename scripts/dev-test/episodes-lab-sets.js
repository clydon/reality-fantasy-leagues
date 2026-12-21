// The Episodes round's shots (episodes-lab-shots.js): each an address on the show and the taps that lead to it. `stage` limits one to
// the worlds it's true in (episodes-lab-world.js).
const lab = (q) => (show) => `${show}/episodes-lab?${q}`;
const M = (key) => `[data-moment="${key}"]`;
module.exports = {
  // Today's Episodes tab.
  before: [
    { name: "today-list", at: (s) => `${s}/episodes`, whole: true },
    { name: "today-ep6", at: (s) => `${s}/episodes?page=ep6`, whole: "[data-episode-page]" },
    { name: "today-wrong", at: (s) => `${s}/episodes?page=ep6`, steps: ["[data-something-wrong]"] },
    { name: "today-wrong-what", at: (s) => `${s}/episodes?page=ep6`, steps: ["[data-something-wrong]", "[data-dispute-who]"] },
    { name: "today-wrong-why", at: (s) => `${s}/episodes?page=ep6`, steps: ["[data-something-wrong]", "[data-dispute-who]", "[data-dispute-what]"] },
  ],
  // The tab bar alone, for the reader asked where they'd go (cropped after).
  bar: [{ name: "tonight-bar", at: (s) => s }],
  // The three directions' first views and whole pages.
  views: [
    { name: "a-ep6", at: lab("d=A&ep=6"), whole: true },
    { name: "a-ep6-open", at: lab("d=A&ep=6"), steps: ['[data-person="Kristin Flickinger"]'], scrollTo: '[data-person="Kristin Flickinger"]' },
    { name: "a-ep13", at: lab("d=A&ep=13"), whole: true },
    { name: "b-ep6", at: lab("d=B&ep=6"), whole: true },
    { name: "b-ep3", at: lab("d=B&ep=3"), whole: true },
    { name: "b-ep8", at: lab("d=B&ep=8"), whole: true },
    { name: "b-ep13", at: lab("d=B&ep=13"), whole: true },
    { name: "c-season", at: lab("d=C"), whole: true },
    { name: "c-immunity", at: lab("d=C"), steps: ['[data-kind="Immunity"]'] },
    { name: "c-cell", at: lab("d=C"), steps: ['[data-cell="Carter Krull:3"]'] },
  ],
  // The lead case, start to finish: Ep 8's idol that two people never played (the user, 2026-12-21), in B, and its key frame in A and C.
  pair: [
    { name: "p1-find", at: lab("d=B&ep=8"), scrollTo: '[data-part="along"]' },
    { name: "p2-open", at: lab("d=B&ep=8"), steps: [M("8:idolPlayed")] },
    { name: "p3-which", at: lab("d=B&ep=8"), steps: [M("8:idolPlayed"), '[data-fix="moment"]'] },
    { name: "p4-what", at: lab("d=B&ep=8"), steps: [M("8:idolPlayed"), '[data-fix="moment"]', '[data-unit="Kristin Flickinger"]'] },
    { name: "p5-outcome", at: lab("d=B&ep=8"), steps: [M("8:idolPlayed"), '[data-fix="moment"]', '[data-unit="Kristin Flickinger"]', '[data-moment-to="playedShotInTheDark"]'] },
    { name: "p6-both", at: lab("d=B&ep=8"), steps: [M("8:idolPlayed"), '[data-fix="moment"]', '[data-unit="Kristin Flickinger"]', '[data-moment-to="playedShotInTheDark"]', "[data-twins]"] },
    { name: "p7-checking", at: lab("d=B&ep=8"), steps: [M("8:idolPlayed"), '[data-fix="moment"]', '[data-unit="Kristin Flickinger"]', '[data-moment-to="playedShotInTheDark"]', "[data-twins]", "[data-send-fix]", (p) => p.waitForTimeout(3500)], scrollTo: '[data-part="along"]' },
    { name: "p8-fixed", at: lab("d=B&ep=8&case=pair"), scrollTo: '[data-part="along"]' },
    { name: "p9-fixed-open", at: lab("d=B&ep=8&case=pair"), steps: [M("8:idolPlayed:Jelly Loblack")] },
    { name: "pa-person", at: lab("d=A&ep=8"), steps: ['[data-person="Kristin Flickinger"]'], scrollTo: '[data-person="Kristin Flickinger"]' },
    { name: "pc-cell", at: lab("d=C"), steps: ['[data-cell="Kristin Flickinger:8"]'] },
    { name: "pc-idols", at: lab("d=C"), steps: ['[data-kind="Played an idol or advantage"]'] },
  ],
  // The six cases.
  cases: [
    { name: "1-missing", at: lab("d=B&ep=6&case=missing") },
    { name: "1-open", at: lab("d=B&ep=6&case=missing"), steps: [M("6:tribeImmunity")] },
    { name: "1-who", at: lab("d=B&ep=6&case=missing"), steps: [M("6:tribeImmunity"), '[data-fix="another"]'] },
    { name: "1-outcome", at: lab("d=B&ep=6&case=missing"), steps: [M("6:tribeImmunity"), '[data-fix="another"]', '[data-who="Dina"]'] },
    { name: "1-checking", at: lab("d=B&ep=6&case=checking") },
    { name: "1-checking-open", at: lab("d=B&ep=6&case=checking"), steps: [M("6:tribeImmunity")] },
    { name: "1-fixed", at: lab("d=B&ep=6&case=fixed") },
    { name: "1-fixed-open", at: lab("d=B&ep=6&case=fixed"), steps: [M("6:tribeImmunity")] },
    { name: "2-add-second", at: lab("d=B&ep=12"), steps: ["[data-add-moment]", { in: "[data-add-box]", type: "eric immunity" }] },
    { name: "2-add-second-chosen", at: lab("d=B&ep=12"), steps: ["[data-add-moment]", { in: "[data-add-box]", type: "eric immunity" }, '[data-replace="false"]'] },
    { name: "3-mutiny-open", at: lab("d=B&ep=3"), steps: [M("3:mutinied:Carter Krull")] },
    { name: "4-idol", at: lab("d=B&ep=6"), steps: ["[data-add-moment]", { in: "[data-add-box]", type: "idol" }] },
    { name: "4-idol-who", at: lab("d=B&ep=6"), steps: ["[data-add-moment]", { in: "[data-add-box]", type: "idol" }, "[data-choice]"] },
    { name: "4-idol-ready", at: lab("d=B&ep=6"), steps: ["[data-add-moment]", { in: "[data-add-box]", type: "idol" }, "[data-choice]", '[data-who="Jelly Loblack"]'] },
    { name: "5-kept", at: lab("d=B&ep=12&case=kept"), whole: true },
    { name: "5-kept-open", at: lab("d=B&ep=12&case=kept"), steps: [M("12:rewardWin:Jelly Loblack")] },
    { name: "5-person", at: lab("d=B&ep=12"), steps: [M("12:rewardWin:Jelly Loblack"), '[data-fix="person"]'] },
    { name: "5-person-outcome", at: lab("d=B&ep=12"), steps: [M("12:rewardWin:Jelly Loblack"), '[data-fix="person"]', '[data-who="Devin Way"]'] },
    { name: "6-ask", at: lab("d=B&ep=8"), steps: [M("8:idolPlayed"), "[data-second]"] },
    { name: "6-row", at: lab("d=B&ep=8&case=opinions"), scrollTo: '[data-part="along"]' },
    { name: "6-answers", at: lab("d=B&ep=8&case=opinions"), steps: [M("8:idolPlayed")] },
    { name: "remove-one", at: lab("d=B&ep=6"), steps: [M("6:tribeImmunity"), '[data-fix="remove"]'] },
    { name: "moment", at: lab("d=B&ep=8"), steps: [M("8:idolPlayed"), '[data-fix="moment"]', '[data-unit="Kristin Flickinger"]'] },
  ],
  // A and C on the six cases (B's are above): the same thing found in each.
  across: [
    { name: "a1-missing", at: lab("d=A&ep=6&case=missing"), scrollTo: '[data-person="Sharonda Cox"]' },
    { name: "a2-finale", at: lab("d=A&ep=13") },
    { name: "a3-mutiny", at: lab("d=A&ep=3"), steps: ['[data-person="Carter Krull"]'], scrollTo: '[data-person="Carter Krull"]' },
    { name: "a5-kept", at: lab("d=A&ep=12&case=kept"), scrollTo: '[data-person="Jelly Loblack"]' },
    { name: "a6-opinion", at: lab("d=A&ep=8&case=opinions"), scrollTo: '[data-person="Kristin Flickinger"]' },
    { name: "c1-missing", at: lab("d=C&case=missing"), steps: ['[data-kind="Immunity"]', "[data-earlier]", (p) => p.waitForTimeout(900)] },
    { name: "c2-finale", at: lab("d=C"), steps: ['[data-cell="Eric Macksoud:13"]'] },
    { name: "c5-kept", at: lab("d=C&case=kept"), steps: ['[data-cell="Jelly Loblack:12"]'] },
    { name: "b3-mutiny", at: lab("d=B&ep=3"), scrollTo: '[data-moment="3:mutinied:Carter Krull"]' },
    { name: "b13", at: lab("d=B&ep=13") },
  ],
  // Another show, or another viewer: the first view and the page.
  other: [
    { name: "b", at: lab("d=B"), whole: true },
    { name: "a", at: lab("d=A"), whole: true },
    { name: "c", at: lab("d=C"), whole: true },
  ],
};
