// A game's own results, as its Commissioner once entered them there (the older design's screens, gone since December 2026): games from then
// still hold some, and matching a season (season-decisions.ts) reads round them. Into one episode of `state`, by its own engine.
const S = require("../../src/lib/game/state-logic.js");

function ownResultsIn(state, number, items) {
  const of = (kind) => items.filter((i) => i.kind === kind);
  if (of("elimination").length) S.applyEliminationsImport(state, { episodes: [{ number, postMerge: false, eliminations: of("elimination").map((i) => ({ name: i.castawayName, method: i.method })) }] });
  if (of("event").length) S.applyScoringEventsImport(state, { episodes: [{ number, postMerge: false, events: of("event").map((i) => ({ name: i.castawayName, type: i.eventType, confidence: "high", units: null })) }] });
}

module.exports = { ownResultsIn };
