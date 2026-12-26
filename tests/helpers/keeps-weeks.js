// The waiver week's own tests (StateLogic.WaiverLogic: a week opens, claims go in, it runs, free agents after) play on small made-up show leagues, and a show's
// game has no weeks since 2026-12-25: it replaces as you go (StateLogic.AsYouGoLogic, tests/as-you-go*.test.js). The week is a sport's now. With this, a test's
// leagues keep their weeks as a sport's do, whatever they're on.
const A = require("../../src/lib/game/state-logic.js").AsYouGoLogic;
const kind = A.kind;

/** Every league in the file, from here on. `theirs`: the engine a TypeScript module loaded through jiti has, a copy of its own
 *  (jiti("../src/lib/game/state-logic.js")). */
function keepWeeks(theirs) {
  A.kind = () => false;
  if (theirs) (theirs.default || theirs).AsYouGoLogic.kind = A.kind;
}
/** One test's, in a file that has others. */
function withWeeks(fn) {
  keepWeeks();
  try {
    return fn();
  } finally {
    A.kind = kind;
  }
}

module.exports = { keepWeeks, withWeeks };
