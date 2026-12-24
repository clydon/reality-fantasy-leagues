// The looks pass's show screens (docs/design-round/looks-show.md), for episodes-lab-shots.js: each before and after is the same address and the same
// taps on the same world, drawn by two packages. A set is one person on one world:
//
//   node scripts/dev-test/episodes-lab-world.js up --stage=after --source=restore_<a copy with the season>
//   BASE=http://localhost:3151 node scripts/dev-test/episodes-lab-shots.js --set=looks-partway --who=sam --out=.ui-atlas/looks/before
//
//   looks-partway   somebody a few games deep and behind (sam on `after`, `catch-up`)
//   looks-seen      somebody up to date who plays (alex)
//   looks-watch     somebody who only watches (casey)
//   looks-ready     a show being got ready (alex on world-ready.json), an episode whose results aren't in (alex on world-house.json)
//   looks-draft     a draft in turns: draft-fixture.js up --live=6 (yours) or --live=8 (riley's, then yours) --world=.ui-atlas/looks/world-draft.json,
//                   then --as=zt_dr_ --world=.ui-atlas/looks/world-draft.json
//   looks-finished  a season's finished games (tonight-lab-world.js up --stage=complete)
const tab = (t, q = "") => (show) => `${show}/${t}${q}`;
module.exports = {
  "looks-partway": [
    { name: "tonight", at: tab("tonight"), whole: true },
    { name: "where-you-are", at: tab("tonight"), steps: ["[data-mark-door]"] },
    { name: "where-everyone", at: tab("tonight"), steps: ["button[data-a2-couch]"] },
    { name: "episodes", at: tab("episodes"), whole: true },
    { name: "cast", at: tab("cast", "?view=faces"), whole: true },
    { name: "stats", at: tab("cast", "?view=stats"), whole: true },
    { name: "games", at: tab("games"), whole: true },
  ],
  "looks-seen": [
    { name: "tonight", at: tab("tonight"), whole: true },
    { name: "where-you-are", at: tab("tonight"), steps: ["[data-mark-door]"] },
    { name: "where-everyone", at: tab("tonight"), steps: ["button[data-a2-couch]"] },
    { name: "episodes", at: tab("episodes"), whole: true },
    { name: "cast", at: tab("cast", "?view=faces"), whole: true },
    { name: "stats", at: tab("cast", "?view=stats"), whole: true },
  ],
  "looks-ready": [
    { name: "tonight", at: tab("tonight"), whole: true },
    { name: "episodes", at: tab("episodes"), whole: true },
    { name: "cast", at: tab("cast"), whole: true },
  ],
  "looks-draft": [
    { name: "draft", at: tab("draft"), whole: true },
    { name: "draft-starred", at: tab("draft"), steps: ['[data-seg="queue"]'] },
  ],
  "looks-finished": [
    { name: "finished", at: tab("games"), steps: ['[data-row="won-here"]'], whole: "[role=dialog]:has([data-season-page])" },
    { name: "games", at: tab("games"), whole: true },
  ],
  "looks-watch": [
    { name: "tonight", at: tab("tonight"), whole: true },
    { name: "where-you-are", at: tab("tonight"), steps: ["[data-mark-door]"] },
    { name: "where-everyone", at: tab("tonight"), steps: ["button[data-a2-couch]"] },
    { name: "episodes", at: tab("episodes"), whole: true },
    { name: "cast", at: tab("cast", "?view=faces"), whole: true },
  ],
};
