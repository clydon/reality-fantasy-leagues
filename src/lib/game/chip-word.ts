/** A game's word for its chip: the first word of its name that says something ("Lineup" League, "Pool" Party, "Fire" Tokens Cup). */
export function chipWord(name: string): string {
  // A second of a kind keeps its number (lane 6 part 26: two drafts on one game read "DRAFT", "DRAFT 2"; start-game.ts gameName).
  const n = /\s(\d+)$/.exec(name.split(" · ")[0].trim())?.[1];
  const more = n ? ` ${n}` : "";
  // A kind whose first word alone is another kind's (lane 6 part 23: Pick a few's "PICK" beside the Pick'em's "PICK'EM"): its whole name.
  if (/^pick a few\b/i.test(name)) return `Pick a few${more}`;
  // A maker's ("Jordan's draft", "Jordan's Pick a few 2": start-game.ts gameName, lane 6 part 28): their name and the kind's word.
  const theirs = /^([^\s·]+'s)\s+(.+)$/.exec(name.split(" · ")[0].trim());
  if (theirs) return `${theirs[1]} ${chipWord(theirs[2])}`;
  // A slash stays a word's own ("Over/under": its first word, never "Overunder": the NBA live test, b170f450).
  const words = name.replace(/[^\p{L}\p{N}\s'/-]/gu, "").split(/\s+/).filter(Boolean);
  const word = words.find((w) => !/^(the|a|an|my|our|zt)$/i.test(w)) ?? words[0] ?? name;
  return word === n ? word : `${word}${more}`;
}

/** How many of a strip's chips lie mostly past its right edge (less than half in view): the count over its fade ("+2"). A chip
 *  half in view or more shows enough of its word to read as a tab, so it isn't counted. Pure. */
export function hiddenPast(right: number, chips: { left: number; right: number }[]): number {
  return chips.filter((b) => b.right > b.left && Math.min(b.right, right) - b.left < (b.right - b.left) / 2).length;
}
