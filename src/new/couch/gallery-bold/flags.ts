// What Start a game holds back until it plays (docs/PLAN-start-a-game-redo.md B1; the plan's rule: "Whatever a piece lacks to be
// played is built before that piece reaches people"). Each was drawn in the bold pass and approved as design; each is off until the
// step named beside it makes it real, and that step turns it on here.

/** Try it: the game on the real screens before it's made (docs/PLAN-preview-release.md, step 15: on when the desk opens previews). */
export const TRY_IT = true;

/** Ask the couch first: the game posted to the couch's chat with I'm in and Not for me (no such post exists yet; a later step). */
export const ASK_FIRST = false;

/** Your own moments: a moment in a few words and its points, in Scoring, settled by the couch's word (the plan's E8; on with B2). */
export const OWN_MOMENTS = true;

/** A season's suggested moments (crying, a blindside) one tap from a moment game (the plan's E5: rated at the season's setup). */
export const SUGGESTED_MOMENTS = false;

/** A check that walks the gallery and Start it asks for them as they were, from the next to air (scripts/dev-test/browser.js leaves this note on
 *  its own phone; nobody else has it). */
export function plainStart(): boolean {
  try {
    return window.localStorage.getItem("gys_start") === "gallery";
  } catch {
    return false;
  }
}
