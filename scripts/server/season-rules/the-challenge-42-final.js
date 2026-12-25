// The Challenge 42: its Final is a stage of its own, and the parts a week has before it are over by it (docs/design-round/every-show.md; the user, December 24,
// 2026: yes, once its Final's on). The night the Final starts says so, How it works has it, and an answer about the votes or The Gulag from there on doesn't
// count. Nothing on record is read again or taken out: a part with something on record since isn't ended (job.js), and season-rules.sh proves the game that
// plays by these rules reads the same before it keeps anything.
//
// When the Final starts isn't written here: whoever reads this may be part-way through the season. The job finds it in the season's own results and never
// prints it.
module.exports = {
  show: "the-challenge",
  season: 42,
  /** Its rules as they have to be before this goes on them (job.js print). On any others it does nothing and says so. */
  was: "e87a9f261cf9b515",
  /** The stage, in the rulebook's own words, and the parts that are over by it. */
  stage: {
    id: "theFinal",
    name: "The Final",
    starts: { type: "announced" },
    changes: ["segmentsChange"],
    summary: "The daily challenges, the votes and The Gulag are over. Whoever is left runs the Final Challenge with their team.",
  },
  parts: ["dailyChallenge", "secretVote", "gulag"],
  /** It starts with the first episode after the last of these, and that episode is called something like this. */
  after: "gulag",
  called: /\bfinal\b/i,
};
