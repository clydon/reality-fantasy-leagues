// Pure, for the tests (tests/sport-line.test.js); rule-text.tsx re-exports it.

/** A game's short line in a sport's words: its pool's position groups as people say them ("Offense, kickers and team defenses only"),
 *  and one game said as one game, never "All season". */
export function sportLine(text: string, league: string | null, oneGame: boolean): string {
  if (!league) return text;
  const t = text.replace(/\bkicking\b/g, "kickers").replace(/\bteam only\b/g, "team defenses only").replace(/, team\b/g, ", team defenses");
  // A game on one game: its span is that one game, never its number in the season ("Game 12 · Draft 3": lane 6 part 21).
  return oneGame ? t.replace(/^All season\b/, "One game").replace(/^(?:Ep|Episode|Game|Week|Wk) \d+\b/, "One game").replace(/,? all season(?=[.,])/g, "").replace(/ each game\b/g, "") : t;
}

/** That line as a game's first words to someone new (lane 6 part 64's critique: "(1 PG, 1 SG, 1 G, 1 SF ...)" and never how you win): its
 *  places by position are the rules' to say, and a categories game says what wins it. */
export function sportIntro(text: string, cats: { by: string; stats: string[] } | null, step: string): string {
  const said = text.replace(/ \(\d+ [A-Z][^)]*\)/g, "");
  if (!cats) return said;
  const win = cats.by === "roto" ? `The best season totals in ${cats.stats.length} categories win.` : `Each ${step.toLowerCase()}, take more of the ${cats.stats.length} categories than your opponent.`;
  return `${said.replace(/\.?$/, ".")} ${win}`;
}
