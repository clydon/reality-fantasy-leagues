// When a call on one game is settled (lane 6 part 40): the total against its line and a part's winner, read at a moment of the game
// (yours on the watch along, live on the server). The watch along's chips (src/new/sports/watch-yours.tsx totalAnswer, partAnswer) and
// the early-settle push (src/lib/server/sports/game-pushes.ts pushCallsSettled) both read it, so the tick and the push never disagree.
// An Over comes true the moment the total passes its line; an Under only at the end. A part is settled once its last period has ended
// (a part that runs to the end, the 2nd half, only at the final). The rest of a call (who wins, the most of a stat) is settled at the
// final, by the engine. Pure: tests/sports-call-settle.test.js.

/** Each side's score by its id. */
export type Score = Record<string, number>;

export type CallState = "right" | "wrong" | null;

/** A game at a moment as a call reads it: the score, each period's end passed (its score then, in order), and whether it's over. */
export interface CallMoment {
  sides: string[];
  score: Score;
  ends: Score[];
  over: boolean;
}

/** A part as its question holds it: the periods it covers, first to last, and whether it runs to the game's end (overtime in it). */
export interface CallPart {
  periods: [number, number];
  toEnd: boolean;
}

const zeros = (sides: string[]): Score => Object.fromEntries(sides.map((s) => [s, 0]));

/** The game's total at a moment. */
export const totalOf = (at: Pick<CallMoment, "sides" | "score">) => at.sides.reduce((n, s) => n + (at.score[s] ?? 0), 0);

/** An over/under on the total: right or wrong once settled, else null. Over is settled the moment the total passes the line. */
export function totalState(answer: string, line: number, at: Pick<CallMoment, "sides" | "score" | "over">): CallState {
  const over = answer === "over";
  if (totalOf(at) > line) return over ? "right" : "wrong";
  return at.over ? (over ? "wrong" : "right") : null;
}

/** A part at a moment: whether it has ended, and each side's score in it so far (its whole once ended). */
export function partAt(part: CallPart, at: CallMoment): { ended: boolean; score: Score } {
  const [from, to] = part.periods;
  const ended = part.toEnd ? at.over : at.over || at.ends.length >= to;
  const base = from > 1 ? (at.ends[from - 2] ?? zeros(at.sides)) : zeros(at.sides);
  const now = ended && !part.toEnd ? (at.ends[to - 1] ?? at.score) : at.score;
  return { ended, score: Object.fromEntries(at.sides.map((s) => [s, (now[s] ?? 0) - (base[s] ?? 0)])) };
}

/** A side's margin in a part so far ("Up 4": 4), and right or wrong once the part's ended (tied: wrong, as nobody's right). */
export function partState(part: CallPart, side: string, at: CallMoment): { margin: number; state: CallState } {
  const p = partAt(part, at);
  const other = at.sides.find((s) => s !== side);
  const margin = (p.score[side] ?? 0) - (other ? (p.score[other] ?? 0) : 0);
  return { margin, state: p.ended ? (margin > 0 ? "right" : "wrong") : null };
}

/** A call settled before the game's final: the answer that came true (came-true only: one that failed comes with the final's
 *  line), with the score it came true on; null while nothing is, at the final (the final's own line tells it), or on a tie. */
export function settledEarly(call: { line: number } | { part: CallPart }, at: CallMoment): { answer: string; score: Score } | null {
  if (at.over) return null;
  if ("line" in call) return totalOf(at) > call.line ? { answer: "over", score: at.score } : null;
  if (call.part.toEnd) return null;
  const p = partAt(call.part, at);
  if (!p.ended) return null;
  const [a, b] = at.sides;
  const d = (p.score[a] ?? 0) - (p.score[b] ?? 0);
  return d === 0 ? null : { answer: d > 0 ? a : b, score: p.score };
}

/** When a total passed its line on the game's clock (ms): the first play whose score is over it; null before it has. */
export function passedAt(plays: { at?: string | number | null; score?: Score }[], line: number): number | null {
  for (const p of plays) {
    if (!p.score || Object.values(p.score).reduce((n, v) => n + v, 0) <= line || p.at == null) continue;
    const ms = typeof p.at === "number" ? p.at : Date.parse(p.at);
    if (Number.isFinite(ms)) return ms;
  }
  return null;
}
