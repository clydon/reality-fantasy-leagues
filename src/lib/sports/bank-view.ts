// A Betting pool on one game, at your moment (lane 6 part 49, the bank module's sports views): each bet as it stands where you are
// on the game's clock, each seat's bank from the bets settled there, and the words the watch along's chip, row and door say.
//
//   betAt(q, bet, at)        a bet's state at your moment: an Over comes true the moment the total passes its line (call-settle.ts
//                            totalState); everything else waits for your clock's final, then takes the engine's verdict (the
//                            server's, as far as the seat has seen), else reads the final as it stands
//   banksAt(bank, at)        each seat's bank at your moment (its start plus what its settled bets won or lost)
//   bankWords(mine, start)   the chip and the row's fact: "250 riding" over "250 riding on 3 bets"; once one settles "Bank 600 ·
//                            2 bets open"; all settled "Bank 560 · up 60"
// Pure: the matchup read (matchup-couch.ts `bank`) and the moment (watch-yours.tsx AtMoment) in, numbers and words out.
import { totalState, type CallState } from "./call-settle";

export type BetKind = "total" | "margin" | "top" | "ticket" | "other";

export interface BankQuestion {
  id: string;
  kind: BetKind;
  ask: string;
  /** An over/under's line. */
  line: number | null;
  /** A choice's options (the margin's "1-6", "7-13", "14+"). */
  options: string[] | null;
  /** The stat a top player's bet is settled by ("PYDS"). */
  stat: string | null;
  /** What a right stake returns, times (a number), else even money. */
  odds: number | null;
  /** Called off (a void game): every stake on it comes back. */
  off: boolean;
}

export interface BankBet {
  question: string;
  /** Its answer ("over", "1-6", a face's id; a ticket's legs' question ids). */
  answer: string | string[] | null;
  stake: number;
  /** The engine's verdict as far as the seat has seen (null: not settled), and what it put in the bank then. */
  right: boolean | null;
  earned: number;
}

export interface MatchupBank {
  start: number;
  questions: BankQuestion[];
  /** Everyone's bets you may see (theirs show at the lock), you among them. */
  seats: { playerId: string; you: boolean; bets: BankBet[] }[];
  /** Each picked face's provider id (`espn:4241478`) by its id, so a top player's line at your moment is read by it. */
  lines: Record<string, string>;
}

export interface BankMoment {
  sides: string[];
  score: Record<string, number>;
  over: boolean;
  /** Each provider person's stat line at your moment, by their bare id. */
  lines: Record<string, Record<string, number>>;
}

/** A margin option holds a margin ("1-6", "14+", "3"). */
export function marginIn(option: string, margin: number): boolean {
  const range = /^(\d+)\s*[-–]\s*(\d+)$/.exec(option.trim());
  if (range) return margin >= Number(range[1]) && margin <= Number(range[2]);
  const plus = /^(\d+)\+$/.exec(option.trim());
  if (plus) return margin >= Number(plus[1]);
  return /^\d+$/.test(option.trim()) && margin === Number(option.trim());
}

/** The margin at your moment (the sides' difference, whoever's ahead). */
export const marginOf = (at: Pick<BankMoment, "sides" | "score">) => {
  const [a, b] = at.sides.map((s) => at.score[s] ?? 0);
  return Math.abs((a ?? 0) - (b ?? 0));
};

/** Who leads a stat at your moment: the best value and each face's own. */
function statOf(q: BankQuestion, id: string, bank: Pick<MatchupBank, "lines">, at: Pick<BankMoment, "lines">): { mine: number; best: number } {
  const stat = q.stat ?? "";
  const own = at.lines[(bank.lines[id] ?? id).replace(/^[a-z]+:/, "")]?.[stat] ?? 0;
  const best = Math.max(0, ...Object.values(at.lines).map((l) => l[stat] ?? 0));
  return { mine: own, best };
}

/** A bet's state at your moment (see the header): right, wrong, or open (null). A stake of 0 or a question called off: open, never
 *  counted either way. */
export function betAt(q: BankQuestion, bet: BankBet, at: BankMoment, bank: Pick<MatchupBank, "lines"> = { lines: {} }): CallState {
  if (q.off || !(bet.stake > 0) || bet.answer == null) return null;
  if (q.kind === "total" && q.line != null && typeof bet.answer === "string") {
    const state = totalState(bet.answer, q.line, { sides: at.sides, score: at.score, over: at.over });
    if (state || !at.over) return state;
  }
  if (!at.over) return null;
  if (bet.right != null) return bet.right ? "right" : "wrong";
  // Final at your moment, the engine's verdict not in yet: the final as it stands.
  if (q.kind === "margin" && typeof bet.answer === "string") return marginIn(bet.answer, marginOf(at)) ? "right" : "wrong";
  if (q.kind === "top" && typeof bet.answer === "string") {
    const { mine, best } = statOf(q, bet.answer, bank, at);
    return best > 0 ? (mine === best ? "right" : "wrong") : null;
  }
  return null;
}

/** What a settled bet did to the bank: the engine's where it has settled it, else even money (or its odds) on the stake. */
export function betNet(q: BankQuestion, bet: BankBet, state: CallState): number {
  if (!state) return 0;
  if (bet.right != null && (bet.right ? "right" : "wrong") === state) return bet.earned;
  return state === "right" ? (q.odds != null ? Math.round(bet.stake * (q.odds - 1)) : bet.stake) : -bet.stake;
}

/** Each of a seat's bets at your moment, with its question, state and what it did. */
export function seatBetsAt(bank: MatchupBank, bets: BankBet[], at: BankMoment) {
  return bets.flatMap((bet) => {
    const q = bank.questions.find((x) => x.id === bet.question);
    if (!q || !(bet.stake > 0)) return [];
    const state = betAt(q, bet, at, bank);
    return [{ q, bet, state, net: betNet(q, bet, state) }];
  });
}

/** Each seat's bank at your moment, by player id. */
export function banksAt(bank: MatchupBank, at: BankMoment): Record<string, number> {
  return Object.fromEntries(bank.seats.map((s) => [s.playerId, bank.start + seatBetsAt(bank, s.bets, at).reduce((n, b) => n + b.net, 0)]));
}

const num = (n: number) => Math.round(n).toLocaleString("en-US");
const bets = (n: number) => `${n} ${n === 1 ? "bet" : "bets"}`;

/** The chip's one number and the row's fact for your bets at your moment (see the header). No bets: "No bets on it". */
export function bankWords(mine: { stake: number; state: CallState; net: number }[], start: number): { chip: string; fact: string; balance: number; settled: number } {
  const placed = mine.filter((b) => b.stake > 0);
  const settled = placed.filter((b) => b.state);
  const balance = start + settled.reduce((n, b) => n + b.net, 0);
  if (!placed.length) return { chip: "–", fact: "No bets on it", balance, settled: 0 };
  const riding = placed.filter((b) => !b.state).reduce((n, b) => n + b.stake, 0);
  if (!settled.length) return { chip: `${num(riding)} riding`, fact: `${num(riding)} riding on ${bets(placed.length)}`, balance, settled: 0 };
  const open = placed.length - settled.length;
  if (open) return { chip: `Bank ${num(balance)}`, fact: `Bank ${num(balance)} · ${bets(open)} open`, balance, settled: settled.length };
  const d = balance - start;
  return { chip: `Bank ${num(balance)}`, fact: `Bank ${num(balance)} · ${d > 0 ? `up ${num(d)}` : d < 0 ? `down ${num(-d)}` : "even"}`, balance, settled: settled.length };
}
