// Home's sports card folded (release 1.2; the user, 2026-12-21: "an expander collapsed by default because it takes up too much
// vertical real estate"): one line for a league's games of yours, its words here. The league and how many games, then what you've seen
// of them: "4 right · 1 wrong · 3 hidden", "3 results hidden", "2 on now", "Nothing settled yet". Never a result you hold: a held
// game is only ever counted as hidden, and whether it's on is never said (its state at your moment is the shield's).

export interface FoldCounts {
  /** Your games in the league as the opened card lists them: a matchup's picks are one (its game on TV), a week's Pick'em one. */
  games: number;
  /** Picks settled right and wrong (a matchup's each, as its row counts them: "2 of 8 right"), of games whose results you've seen. */
  right: number;
  wrong: number;
  /** Results held from you (the begun games, as Show all counts them). */
  hidden: number;
  /** Games of yours on now, among those you show. */
  live: number;
}

/** "NFL · 9 games". */
export function foldTitle(league: string, games: number): string {
  return `${league} · ${games} ${games === 1 ? "game" : "games"}`;
}

/** At most three parts, no zeros, yours first: right, wrong, hidden, then on now (dropped when there are already three). */
export function foldTally(c: FoldCounts): string {
  const parts: string[] = [];
  if (c.right) parts.push(`${c.right} right`);
  if (c.wrong) parts.push(`${c.wrong} wrong`);
  if (c.hidden) parts.push(parts.length ? `${c.hidden} hidden` : `${c.hidden} ${c.hidden === 1 ? "result" : "results"} hidden`);
  if (c.live && parts.length < 3) parts.push(`${c.live} on now`);
  return parts.length ? parts.join(" · ") : "Nothing settled yet";
}

/** Folds only where it saves room: three rows or more (one or two read as they are). */
export const FOLD_FROM = 3;
