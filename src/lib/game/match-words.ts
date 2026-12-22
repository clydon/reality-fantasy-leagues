// Head to head in names for one seat (lane 2, docs/design-round/l2-shape.md §D): from the engine's view of it (MatchupLogic.view),
// for every view's words (modules.ts leadWords and matchLastWords, the game page's plate in glance.ts). Only playoff-runs.ts under it.
import { playoffRun, roundName, wonFinal, type PlayoffRun, type PlayoffsIn } from "./playoff-runs";

export { roundName } from "./playoff-runs";

/** Head to head as one seat stands, in names (matchOf, from MatchupLogic.view on that seat's copy). */
export interface MatchIn {
  next: string | null;
  /** The episode you sit out (a bye, or the middle of everyone's points), when that's next. */
  bye: number | null;
  /** The playoffs' round you play next ("Semifinal", "Final"), null in the regular season. */
  round: string | null;
  /** Out of the playoffs: not seeded once the seeds are known, or beaten in the bracket. */
  out: boolean;
  /** Your last game: its result, against whom (null: a bye or the middle), by how much, and its round. */
  last: { result: "win" | "loss" | "tie" | null; vs: string | null; by: number; episode: number; round: string | null; points?: number | null; theirs?: number | null } | null;
  /** Lane 6 part 52: a week's points are picks right (MatchupView.right), so its words are the count ("6 right to 4"), never a margin. */
  right?: boolean;
  /** How far your seat went, once the playoffs are seeded (playoff-runs.ts), and whether a final decided the game. */
  run?: PlayoffRun | null;
  final?: boolean;
}
export type MatchView = {
  next: { episode: number; round: number | null; opponent: string | null; stand: string | null } | null;
  last: { episode: number; round: number | null; opponent: string | null; points: number | null; against: number | null; result: "win" | "loss" | "tie" | null } | null;
  playoffs: PlayoffsIn | null;
  side?: string | null;
  right?: boolean;
};
/** A sport's playoffs end in its championship, never "the final", which reads as a game's final (lane 6 part 47): the matchup with its last
 *  round so named, for its words. */
export const sportMatch = (m: MatchIn | null | undefined): MatchIn | null => (m ? { ...m, round: m.round === "Final" ? "The championship" : m.round } : null);

/** Head to head's words for one seat from the engine's view of it (MatchupLogic.view): names by seat id through `name`. */
export function matchOf(v: MatchView | null | undefined, seat: string | null, name: (id: string) => string | null): MatchIn | null {
  if (!v) return null;
  const po = v.playoffs;
  const side = v.side ?? seat;
  const rd = (r: number | null) => (r != null && po ? roundName(r, po.rounds) : null);
  const l = v.last;
  const last = l ? { result: l.result, vs: l.opponent ? name(l.opponent) : null, by: Math.round(Math.abs((l.points ?? 0) - (l.against ?? 0)) * 10) / 10, episode: l.episode, round: rd(l.round), points: l.points, theirs: l.against } : null;
  const n = v.next;
  const out = !!po && !po.champion && !n && ((!!po.seeds && !!side && !po.seeds.includes(side)) || (l?.round != null && l.result === "loss"));
  return { next: n?.opponent ? name(n.opponent) : null, bye: n && !n.opponent && n.stand !== "median" ? n.episode : null, round: rd(n?.round ?? null), out, last, ...(v.right ? { right: true } : {}), ...(po?.seeds ? { run: playoffRun(po, side), final: wonFinal(po) } : {}) };
}

/** A week with nobody to play, as the reveal and the bell say it: a show's episode sat out, a sport's bye (its step is a week or a game,
 *  never an episode: lane 6 part 64). */
export const byeWords = (n: number, sport: boolean): string => (sport ? "You had a bye" : `You sat out Episode ${n}`);
