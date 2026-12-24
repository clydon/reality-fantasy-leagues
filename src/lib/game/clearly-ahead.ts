// How often each of us is right, side by side (src/new/couch/us/season.tsx HowOften): which of us stands out, if anybody does. Pure: tests/league-us.test.js.

/** Which of these is clearly ahead: five of them each at least, and five in a hundred between the first two, so it isn't one game's luck. Null: nobody. */
export function aheadOf(xs: ({ right: number; of: number } | null)[]): number | null {
  if (xs.length < 2 || xs.some((x) => !x || x.of < 5)) return null;
  const by = xs.map((x, i) => ({ i, share: x!.right / x!.of })).sort((a, b) => b.share - a.share);
  return by[0].share - by[1].share >= 0.05 ? by[0].i : null;
}
