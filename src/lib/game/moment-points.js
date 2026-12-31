// A moment's points as people set them: the maker's Scoring page (src/new/show/scoring.tsx) and Start a game's "What's worth
// points" (start-gallery's show's-points control, docs/PLAN-create-a-game.md B0) step them the same way, from one place.
// CommonJS, like the catalog that requires it.

/* eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, like the rest here */
const { SCALE } = require('./formats/scale.js');

/** A point at a time, from −40 to +40, a new one a small thing's; somebody's own number is kept to the half. */
const MOMENT_POINTS = { step: 1, start: SCALE, grain: 0.5, limit: 20 * SCALE };

module.exports = { MOMENT_POINTS };
