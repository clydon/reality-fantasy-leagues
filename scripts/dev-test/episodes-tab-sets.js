// A show's real Episodes tab, for episodes-lab-shots.js (docs/PLAN-episodes-tab.md): each shot an address on the show and the taps that lead
// to it, named as the design round's own frames are where there's one to hold it beside (remix-ep8 there, ep8 here).
//
//   BASE=http://localhost:3031 node scripts/dev-test/episodes-lab-shots.js --set=pages [--who=casey] [--height=667] --out=.ui-atlas/episodes-tab
const ep = (n) => (show) => `${show}/episodes?page=ep${n}`;
const M = (type, n = 8) => `[data-moment^="${n}:${type}"]`;
const P = (name) => `[data-person="${name}"]`;
const KRISTIN = "Kristin Flickinger";
/** Kristin's idol to her Shot in the Dark, from her face. */
const fix = [P(KRISTIN), `[data-record-night] ${M("idolPlayed")}`, '[data-fix="moment"]', '[data-moment-to="playedShotInTheDark"]'];
const priced = (p) => p.locator("[data-places], [data-moves] p").first().waitFor({ timeout: 20000 }).catch(() => {});
module.exports = {
  // The page, first view and whole. (complete)
  pages: [
    { name: "ep8", at: ep(8), whole: true },
    { name: "ep6", at: ep(6), whole: true },
    { name: "ep3", at: ep(3), whole: true },
    { name: "ep13", at: ep(13), whole: true },
    { name: "night", at: ep(8), steps: [P(KRISTIN)] },
    { name: "moment", at: ep(8), steps: [P(KRISTIN), `[data-record-night] ${M("idolPlayed")}`] },
    { name: "pages", at: ep(8), steps: [P(KRISTIN), `[data-record-night] ${M("idolPlayed")}`, "[data-pages]"] },
    { name: "tribe", at: ep(6), steps: [M("tribeImmunity", 6)] },
    { name: "season", at: ep(8), steps: [P(KRISTIN), '[data-door="season"]'] },
    { name: "story", at: ep(8), steps: [(p) => p.locator("[data-foot-story]").click({ timeout: 4000 }).catch(() => {})] },
    { name: "games", at: ep(8), steps: ["[data-foot-games]"] },
  ],
  // The fix, up to sending it (nothing is sent; what happens after is check-episodes-tab.js --fix, with --shots). Named as the round's frames.
  fix: [
    { name: "p2-night", at: ep(8), steps: fix.slice(0, 1) },
    { name: "p3-moment", at: ep(8), steps: [...fix.slice(0, 2), priced] },
    { name: "p4-what", at: ep(8), steps: fix.slice(0, 3) },
    { name: "p5-outcome", at: ep(8), steps: [...fix, priced] },
    { name: "p6-both", at: ep(8), steps: [...fix, "[data-twins]", priced] },
    { name: "f-linked", at: ep(8), steps: [...fix, "[data-twins]", "[data-linked]", priced] },
    { name: "f-mode", at: ep(8), steps: ["[data-fix-something]"] },
    { name: "f-another", at: ep(6), steps: [M("tribeImmunity", 6), '[data-fix="another"]'] },
    { name: "f-person", at: ep(12), steps: ['[data-moment^="12:rewardWin"]', '[data-fix="person"]', '[data-who="Devin Way"]', priced] },
    { name: "f-remove", at: ep(8), steps: [P("Cristian Chavez"), `[data-record-night] ${M("wentOnJourney")}`, '[data-fix="remove"]', priced] },
    { name: "f-ask", at: ep(8), steps: [...fix.slice(0, 2), "[data-second]"] },
    { name: "f-note", at: ep(8), steps: [...fix.slice(0, 3), "[data-none]"] },
    { name: "f-where", at: ep(8), steps: [...fix.slice(0, 2), "[data-only-here]"] },
    { name: "f-only", at: ep(8), steps: [...fix.slice(0, 2), "[data-only-here]", '[data-where-game="Lineup League"]'] },
    { name: "f-only-outcome", at: ep(8), steps: [...fix.slice(0, 2), "[data-only-here]", '[data-where-game="Lineup League"]', '[data-fix="another"]', '[data-who="Devin Way"]', priced] },
    { name: "f-add", at: (s) => `${s}/episodes?page=ep8&add=1`, steps: [{ in: "[data-add-box]", type: "jelly idol" }] },
    { name: "f-add-sure", at: (s) => `${s}/episodes?page=ep8&add=1`, steps: [{ in: "[data-add-box]", type: "devin won immunity" }, '[data-replace="true"]', priced] },
    { name: "f-add-nothing", at: (s) => `${s}/episodes?page=ep8&add=1`, steps: [{ in: "[data-add-box]", type: "jelly cried" }] },
    { name: "f-way", at: ep(8), steps: [P(KRISTIN), '[data-record-night] [data-moment*=":out:"]', '[data-fix="moment"]'] },
    { name: "f-gap", at: ep(6), steps: ["[data-gap]"] },
    { name: "f-who-link", at: (s) => `${s}/cast?flag=8&who=${encodeURIComponent("Danny Kilby")}` },
  ],
  // The fix on another show (traitors, below-deck): its own words, its ways out, no tribes, nobody leaving.
  "fix-other": [
    { name: "x-left", at: (s) => `${s}/episodes`, steps: ["[data-record] [data-moment]", priced] },
    { name: "x-what", at: (s) => `${s}/episodes`, steps: ["[data-record] [data-moment]", '[data-fix="moment"]'] },
    { name: "x-who", at: (s) => `${s}/episodes`, steps: ["[data-record] [data-moment]", '[data-fix="person"]'] },
    { name: "x-outcome", at: (s) => `${s}/episodes`, steps: ["[data-record] [data-moment]", '[data-fix="person"]', "[data-pick-who] [data-who], [data-pick-unit] [data-unit]", priced] },
    { name: "x-night", at: (s) => `${s}/episodes`, steps: ["[data-everyone] [data-person]"] },
    { name: "x-add", at: (s) => `${s}/episodes`, steps: ["[data-add-moment]", { in: "[data-add-box]", type: "shield" }] },
  ],
  // Where else a fix shows, and the rows this part reworded.
  around: [
    { name: "tonight", at: (s) => s, whole: true },
    { name: "games", at: (s) => `${s}/games`, whole: true },
    { name: "fix-667", at: (s) => `${s}/episodes`, steps: ["[data-everyone] [data-person]", "[data-record-night] [data-moment] >> nth=1", '[data-fix="another"]', "[data-pick-who] [data-who]", priced] },
  ],
  // Whatever world is up: the tab as it opens, whole.
  open: [{ name: "open", at: (s) => `${s}/episodes`, whole: true }],
  // An episode past your mark, or the next one (after, pre, premiere: the strip's box after yours).
  next: [{ name: "next", at: (s) => `${s}/episodes`, steps: ['[data-season-strip="slim"] [aria-current] + button'] }],
};
