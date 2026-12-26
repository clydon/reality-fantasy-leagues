
// What the dial says when something isn't there (docs/design-round/coming-season.md): a season with nobody announced, where a team is drafted later;
// and the kinds this show can't have, with why, in a person's words. Pure. tests/start-range-fits.test.js.

/** The engine's reason a kind isn't on this show (start-gallery's `why`), as a person would say it. */
const WHY: [RegExp, string][] = [
  [/who goes home|goes home in a story/i, "Nobody goes home or wins"],
  [/in a story is scored/i, "The characters don’t score points"],
  [/in a group|spread across/i, "They aren’t in teams"],
  [/jury/i, "No jury decides the winner"],
  [/voted out by the others/i, "They don’t vote each other out"],
];
/** Null: it isn't the show's doing (a kind that's still being built, one that needs its own setup), so nothing's said of it. */
export const whyNot = (why: string | null | undefined): string | null => (why ? (WHY.find(([re]) => re.test(why))?.[1] ?? null) : null);

/** The kinds this show can't have, together where the reason's the same, the longest list last. */
export function notHere(kinds: { name: string; why: string | null | undefined }[]): { why: string; names: string[] }[] {
  const by = new Map<string, string[]>();
  for (const k of kinds) {
    const why = whyNot(k.why);
    if (why) by.set(why, [...(by.get(why) ?? []), k.name]);
  }
  return [...by].map(([why, names]) => ({ why, names })).sort((a, b) => a.names.length - b.names.length);
}
