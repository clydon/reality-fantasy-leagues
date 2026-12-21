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
    { name: "6-ask", at: lab("d=B&ep=8"), steps: [M("8:idolPlayed:Kristin Flickinger"), "[data-second]"] },
    { name: "6-row", at: lab("d=B&ep=8&case=opinions"), scrollTo: '[data-part="along"]' },
    { name: "6-answers", at: lab("d=B&ep=8&case=opinions"), steps: [M("8:idolPlayed:Kristin Flickinger")] },
    { name: "6-take-out", at: lab("d=B&ep=8&case=opinions"), steps: [M("8:idolPlayed:Kristin Flickinger"), "[data-opinion-fix]"] },
    { name: "6-looked", at: lab("d=B&ep=8&case=looked"), scrollTo: '[data-part="along"]' },
    { name: "6-looked-open", at: lab("d=B&ep=8&case=looked"), steps: [M("8:idolPlayed:Kristin Flickinger")] },
    { name: "remove-one", at: lab("d=B&ep=6"), steps: [M("6:tribeImmunity"), '[data-fix="remove"]'] },
    { name: "moment", at: lab("d=B&ep=8"), steps: [M("8:idolPlayed:Kristin Flickinger"), '[data-fix="moment"]'] },
  ],
  // Another show, or another viewer: the first view and the page.
  other: [
    { name: "b", at: lab("d=B"), whole: true },
    { name: "a", at: lab("d=A"), whole: true },
    { name: "c", at: lab("d=C"), whole: true },
  ],
};
