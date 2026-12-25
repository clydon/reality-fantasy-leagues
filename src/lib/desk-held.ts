// What began or changed in a season, as an admin who's still watching it reads it on the desk (src/lib/server/desk-rulebooks.ts, desk-inbox.ts): up to the
// episode they're on, as everybody does everywhere else. Past it they're told that it has and never when, until they ask to see it (Show it): the episode a
// stage began in is a result of the season like any other, and whoever mends a rulebook may be on Episode 4 of it. Pure. tests/desk-held.test.js.

/** When each stage began, of those that had by `upTo`. */
export const startsUpTo = (starts: Record<string, number> | null | undefined, upTo: number): Record<string, number> =>
  Object.fromEntries(Object.entries(starts ?? {}).filter(([, n]) => n <= upTo));

/** A line of History, with an episode past `upTo` unsaid: "The merge started in a later episode". */
export function lineUpTo(text: string, upTo: number): string {
  if (upTo === Infinity) return text;
  return text.replace(/\bEp(?:isode)?s? (\d+(?:(?:–|-|, | and | to )\d+)*)/gi, (whole, said: string, at: number) => {
    const ns = said.match(/\d+/g)!.map(Number);
    if (Math.max(...ns) <= upTo) return whole;
    const later = ns.length > 1 ? "later episodes" : "a later episode";
    return at === 0 ? later[0].toUpperCase() + later.slice(1) : later;
  });
}
