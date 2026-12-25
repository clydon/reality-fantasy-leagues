// The few words and sums a stat and an episode's page both use, in the engine's own folder: what plays a game out by itself (the Games page's walls, a
// preview) loads the engine from disk, and a release ships it nothing of the screens' (next.config.ts PREVIEW_FILES; tests/engine-files.test.js).

/** "Jelly", "Jelly and Devin", "Abbey, Jay and Wyatt", "Devin, Jelly and 3 more" (never "and 1 more": the name fits as well). */
export const listed = (xs: string[], max = 2) => (xs.length < 2 ? xs.join("") : xs.length <= max + 1 ? `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}` : `${xs.slice(0, max).join(", ")} and ${xs.length - max} more`);
export const sum = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) * 100) / 100;
/** The rulebook's long line for a vote count, short enough to scan; anything else as the rulebook says it. `up`: a vote that only puts people up,
 *  so nobody "stayed" at it. */
export const voteWords = (mo: { label: string }, up = false) => (/^received votes/i.test(mo.label) ? (up ? "Got votes" : "Got votes and stayed") : /^zero votes/i.test(mo.label) ? "Got no votes" : mo.label);
