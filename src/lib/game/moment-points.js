// A moment's points as people set them: the maker's Scoring page (src/new/show/scoring.tsx) and Start a game's "What's worth
// points" (start-gallery's show's-points control, docs/PLAN-create-a-game.md B0) step them the same way, from one place.
// CommonJS, like the catalog that requires it.

/** Halves, from −20 to +20. */
const MOMENT_POINTS = { step: 0.5, limit: 20 };

module.exports = { MOMENT_POINTS };
