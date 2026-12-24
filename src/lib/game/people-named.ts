// The people of a game, said and drawn at any size (lane 7 part 18; docs/design-round/l7-p18-twelve-shape.md). The app was designed on four at a
// table; a game holds twelve, and a sentence of twelve names, or six rows that leave you out, is no reading. One rule, for every view:
// up to three are named; from four, the first two and how many more, and everyone is "everyone". A glance's list has six rows and you're
// always on it. Pure; tests/people-named.test.js.

/** "Sam", "Sam and Jo", "You, Sam and Jo"; from four "You, Sam and 7 more". `of`: how many there are to name, so all of them (from four)
 *  are "everyone" (`all`: the word for it, where the sentence needs another). Whoever is first in the list is said first: put you there. */
export function someNamed(xs: string[], of?: number, all = "everyone"): string {
  if (xs.length > 3 && of !== undefined && xs.length >= of) return all;
  if (xs.length > 3) return `${xs[0]}, ${xs[1]} and ${xs.length - 2} more`;
  return xs.length < 3 ? xs.join(" and ") : `${xs[0]}, ${xs[1]} and ${xs[2]}`;
}

/** What's said of somebody who's just joined a couch, under their name: what they're in already, else what to ask them; somebody who's here for a sport and
 *  watches no show isn't asked what they're watching. */
export const arrivedWords = (who: string, games: string[], sport: boolean): string => (games.length ? `${who}’s in ${someNamed(games)}.` : sport ? "Say hi." : "Say hi, and ask them what they’re watching.");

/** Faces standing together: up to `few` of them, past it three and how many more (lane 7 part 20, T10). Past four a stack is a texture. */
export function facesShown<T>(xs: T[], few = 4): { faces: T[]; more: number } {
  return xs.length <= few ? { faces: xs, more: 0 } : { faces: xs.slice(0, 3), more: xs.length - 3 };
}

/** A couch team by its people (your own name "You", first): "You and Riley" while there are three or fewer, then "Your team", "Jordan's team". */
export function teamNamed(xs: string[]): string {
  if (xs.length <= 3) return someNamed(xs);
  return xs.some((x) => /^you$/i.test(x)) ? "Your team" : `${xs[0]}'s team`;
}

/** The rows of a list in its order that a glance shows: everyone up to `most`; past it, the first ones, then whoever is just above you, you,
 *  and whoever is just below, so the list always says who leads and where you are. With room for three or fewer: who leads, then whoever is just
 *  above you, and you; for one, you. */
export function rowsShown<T>(rows: T[], isYou: (x: T) => boolean, most = 6): T[] {
  if (rows.length <= most) return rows;
  const at = rows.findIndex(isYou);
  if (at < most - 1) return rows.slice(0, most);
  if (most < 4) return most < 1 ? [] : most === 1 ? [rows[at]] : [rows[0], ...rows.slice(at - most + 2, at + 1)];
  const from = Math.min(at - 1, rows.length - 3);
  return [...rows.slice(0, most - 3), ...rows.slice(from, from + 3)];
}
