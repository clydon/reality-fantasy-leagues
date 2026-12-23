// A game's words on a card in Games' row (new/play/your-row.tsx).

/** A game's line under its name, whole in the room it has, never cut: beside where you are in it, the fact that says why you're there
 *  ("669 ahead of Rex", without who past 20 letters); alone, both while they fit. */
export const shortFact = (fact: string, chip: boolean) => {
  const all = fact.split(" · ");
  let f = fact;
  if (chip && f.length > 20) f = all.at(-1)!;
  if (chip && f.length > 20) f = f.replace(/( ahead) of \S.*$|( behind) \S.*$/, "$1$2");
  if (!chip && f.length > 30) f = all[0];
  return f.charAt(0).toUpperCase() + f.slice(1);
};

/** What a game needs, short: "Set your episode 8 lineup (1 empty slot)" is "Set your lineup" here. */
export const dueWords = (text: string) => text.replace(/\s*\(.*\)$/, "").replace(/ your episode \d+ /, " your ");
