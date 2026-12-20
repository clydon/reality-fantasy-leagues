// Pure, for the tests (tests/sport-line.test.js); rule-text.tsx re-exports it.

/** A game's short line in a sport's words: its pool's position groups as people say them ("Offense, kickers and team defenses only"),
 *  and one game said as one game, never "All season". */
export function sportLine(text: string, league: string | null, oneGame: boolean): string {
  if (!league) return text;
  const t = text.replace(/\bkicking\b/g, "kickers").replace(/\bteam only\b/g, "team defenses only").replace(/, team\b/g, ", team defenses");
  // A game on one game: its span is that one game, never its number in the season ("Game 12 · Draft 3": lane 6 part 21).
  return oneGame ? t.replace(/^All season\b/, "One game").replace(/^(?:Ep|Episode|Game|Week|Wk) \d+\b/, "One game").replace(/,? all season(?=[.,])/g, "").replace(/ each game\b/g, "") : t;
}
