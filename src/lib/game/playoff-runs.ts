// How far each seat went in a head to head's playoffs (lane 7 part 11, docs/design-round/l7-p11-end-shape.md A3): what orders the ladder
// once they're seeded (the engine's recordKey: the champion, then a round further first, then the record), said in words on every view,
// so a 2-4-3 above a 4-2-3 explains itself. Read off the engine's own view of the bracket (MatchupLogic.view's `playoffs`), at the
// reader's mark. Pure, no imports: match-words.ts, the page's ladder, the watch along's door and the reveal all use it.

export interface PlayoffsIn {
  rounds: number;
  seeds: string[] | null;
  champion: string | null;
  bracket?: { episode?: number; played: boolean; games: { a: string | null; b: string | null; aPoints: number | null; bPoints: number | null; winner: string | null }[] }[];
}

/** "Final", "Semifinal", "Quarterfinal", "Round 1": a playoff round by how far it is from the final. */
export const roundName = (round: number, rounds: number) => (round >= rounds ? "Final" : round === rounds - 1 ? "Semifinal" : round === rounds - 2 ? "Quarterfinal" : `Round ${round}`);

export interface PlayoffRun {
  /** won: the champion; lost: beaten in the final; out: beaten before it; in: still playing; missed: never seeded. */
  how: "won" | "lost" | "out" | "in" | "missed";
  /** The round it ended in, or the one it plays next; null where no round says it (missed; a season that ended before its final). */
  round: string | null;
  /** Its last playoff game's two scores (null: none played), and whether they were level (the better seed went through). */
  score: { mine: number; theirs: number } | null;
  level: boolean;
  /** Whom its last playoff game was against (their seat, or team). */
  vs?: string | null;
}

/** One seat's playoffs (`side`: its team, between teams of players), or null before anyone's seeded. */
export function playoffRun(po: PlayoffsIn | null | undefined, side: string | null | undefined): PlayoffRun | null {
  if (!po?.seeds?.length || !side) return null;
  if (!po.seeds.includes(side)) return { how: "missed", round: null, score: null, level: false };
  let last: { round: number; score: PlayoffRun["score"]; won: boolean; vs: string | null } | null = null;
  let next: number | null = null;
  for (const [i, r] of (po.bracket ?? []).entries()) {
    const g = r.games.find((x) => x.a === side || x.b === side);
    if (!g) continue;
    if (!r.played) {
      next ??= i + 1;
      continue;
    }
    // A bye has no score; whoever had it went through.
    const [mine, theirs] = g.a === side ? [g.aPoints, g.bPoints] : [g.bPoints, g.aPoints];
    last = { round: i + 1, score: mine != null && theirs != null && g.a && g.b ? { mine, theirs } : null, won: g.winner === side, vs: g.a === side ? g.b : g.a };
  }
  const score = last?.score ?? null;
  const vs = last?.vs ?? null;
  const level = !!score && score.mine === score.theirs;
  const name = (r: number) => roundName(r, po.rounds);
  // The season over before its final: the best seed still in is the champion, no final to name.
  if (po.champion === side) return { how: "won", round: last?.won && last.round === po.rounds ? name(last.round) : null, score, level, vs };
  if (last && !last.won) return { how: last.round === po.rounds ? "lost" : "out", round: name(last.round), score, level, vs };
  if (po.champion) return { how: "out", round: null, score, level };
  return { how: "in", round: name(next ?? (last ? last.round + 1 : 1)), score, level };
}

const the = (round: string) => (/^Round/.test(round) ? round.toLowerCase() : `the ${round.toLowerCase()}`);

/** What splits a playoff game level on points, in plain words (the cold read: "seed" explained nothing): the seeds are the regular
 *  season's order, its wins and then its points, so whoever had the better season goes through. */
export const LEVEL_WORDS = "better season";

/** On a row, after a name: "Won the final", "Won the final · better season", "Lost the final", "Out in the semifinal", "In the final",
 *  "Missed the playoffs". */
export function runWords(r: PlayoffRun): string {
  if (r.how === "missed") return "Missed the playoffs";
  if (r.how === "in") return `In ${the(r.round ?? "Final")}`;
  if (r.how === "won") return r.round ? `Won the final${r.level ? ` · ${LEVEL_WORDS}` : ""}` : `Won on the ${LEVEL_WORDS}`;
  if (r.how === "lost") return "Lost the final";
  return r.round ? `Out in ${the(r.round)}` : "Out when the season ended";
}

/** The same after "You were 2nd · ": "lost the final". */
export const runTail = (r: PlayoffRun): string => runWords({ ...r, level: false }).replace(/^./, (c) => c.toLowerCase());

/** Whether a final decided it: played, with a winner (the end line's "won the final"). */
export const wonFinal = (po: PlayoffsIn | null | undefined): boolean => !!po?.champion && playoffRun(po, po.champion)?.round === "Final";
