// Who's just above you, one rule for every line that says a gap ("3 behind Riley"; the main session, 2026-12-22): a name alone is whoever
// leads, so from further down the place goes with it ("3 behind Riley in 2nd"), and two or more level there are the place alone ("3 behind
// 2nd"). A bare name read as the leader from 3rd down, on every view. Pure, no imports: tests/next-up.test.js.

const ordinal = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? "th"}`;

/** "Riley" of the leader, "Riley in 2nd" of anyone else, "2nd" of a place two or more share. `names`: everyone there, as the line calls them. */
export const whoAt = (names: string[], place: number): string => (names.length > 1 ? ordinal(place) : place <= 1 ? (names[0] ?? "1st") : `${names[0] ?? "whoever's"} in ${ordinal(place)}`);

/** The nearest seat above `value`, how far, and what to call it; null at the top. Level seats split on something else (3rd and 4th on the same
 *  points) are the lower place's: that's who is next. */
export function nextUp<T extends { place: number }>(seats: T[], value: number, valueOf: (s: T) => number, nameOf: (s: T) => string): { by: number; who: string; seat: T } | null {
  const above = seats.filter((s) => valueOf(s) > value);
  if (!above.length) return null;
  const least = Math.min(...above.map(valueOf));
  const near = above.filter((s) => valueOf(s) === least).sort((a, b) => b.place - a.place);
  const there = near.filter((s) => s.place === near[0].place);
  return { by: least - value, who: whoAt(there.map(nameOf), near[0].place), seat: near[0] };
}
