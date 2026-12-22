// A show's real Episodes tab, for episodes-lab-shots.js (`--sets=tab`; docs/PLAN-episodes-tab.md): each shot an address on the show and the
// taps that lead to it, named as the lab's own frames are where there's one to hold it beside (remix-ep8 there, ep8 here).
//
//   BASE=http://localhost:3031 node scripts/dev-test/episodes-lab-shots.js --sets=tab --set=pages [--who=casey] [--height=667] --out=.ui-atlas/episodes-tab
const ep = (n) => (show) => `${show}/episodes?page=ep${n}`;
const M = (type, n = 8) => `[data-moment^="${n}:${type}"]`;
const P = (name) => `[data-person="${name}"]`;
const KRISTIN = "Kristin Flickinger";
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
    { name: "story", at: ep(8), steps: ["[data-foot-story]"] },
    { name: "games", at: ep(8), steps: ["[data-foot-games]"] },
  ],
  // Whatever world is up: the tab as it opens, whole.
  open: [{ name: "open", at: (s) => `${s}/episodes`, whole: true }],
  // An episode past your mark, or the next one (after, pre, premiere: the strip's box after yours).
  next: [{ name: "next", at: (s) => `${s}/episodes`, steps: ['[data-season-strip="slim"] [aria-current] + button'] }],
};
