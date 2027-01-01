import { countOf, type NightCall } from "./call-view";

// Points on the mid-game calls (docs/design-round/calls-points.md; the user, 2026-12-21: "everyone given 200 points to bet ... You can
// always make a call even when you're out of points"): 200 each for one game, a tap is a bet of 20, and a win is by the odds shown when
// the call was asked, a coin flip as much again, a 1-in-3 answer twice it. Points, never money.
//
// Nobody's bank is kept anywhere: it's 200 and every settled bet since, worked out from the answers each time (`ledgerOf`), by the server
// (what's left to bet) and each phone (the night's table, at its own moment). So a result put right later puts every bank right with it.
// A bet on a call still open is held: yours still, not to be bet twice. Called off, it comes back. Pure; tests/call-points.test.js.

/** What everyone starts a game with, and what one tap bets. */
export const START = 200;
export const TAP = 20;
/** How sure you are: half of it, a tap's, or double. The same three all night, and no more than that ever (the user, 2026-12-22: "being
 *  restrictive ... is okay because someone can't yolo"), so nobody has the night, or is out of it, by one call. */
export const SIZES = [TAP / 2, TAP, TAP * 2];
/** What there is to put on a question that carries its own (make-game.ts MakeAsk `chips`): three of them, that add up, and double in the last part of the game (the user, 2026-12-31: "no way to put
 *  down two 20 chips to make 40"). The most on one is two of the biggest, 40 and then 80: played out over 2025's games with sixty people, as many have nothing left by the end as before, and
 *  72 nights in 100 are won in the 4th quarter (scripts/dev-test/night-numbers.js --most). One without is from before them, and is the three above and 40 for ever: nobody keeps a table,
 *  so nobody's points move on a night that's been. */
export const CHIPS = [5, 10, 20];
export const DOUBLE = CHIPS.map((n) => n * 2);
type Chipped = { chips?: number[] } | null | undefined;
const same = (a: number[], b: number[]) => a.length === b.length && a.every((n, i) => n === b[i]);
/** Whether what it says its chips are is one of the two there are: nobody's own go over the wire. */
export const chipsFine = (make: Chipped): boolean => make?.chips === undefined || (Array.isArray(make.chips) && [CHIPS, DOUBLE].some((c) => same(c, make.chips!)));
export const chipsOf = (make: Chipped): number[] => (make?.chips && chipsFine(make) ? make.chips : SIZES);
export const mostOf = (make: Chipped): number => (make?.chips && chipsFine(make) ? 2 * make.chips[2] : SIZES[2]);
/** What one tap on an answer puts down: the middle one. */
export const usualOf = (make: Chipped): number => chipsOf(make)[1];
/** Whether they're worth twice what they were. */
export const isDouble = (make: Chipped): boolean => !!make?.chips && same(make.chips, DOUBLE);

export const sumOf = (pile: number[]): number => pile.reduce((n, x) => n + x, 0);
/** A chip onto a pile, or as much of it as there's room for: up to the most there is on one, and to what's left. The same pile where there's none. */
export function addChip(pile: number[], chip: number, left: number, most: number): number[] {
  const n = Math.min(chip, Math.min(left, most) - sumOf(pile));
  return n > 0 ? [...pile, n] : pile;
}
/** What's in hand for one question, or down on your answer to it, in the order it went: each place a question's asked keeps one (play/alone.ts, new/sports/midgame/use-midgame.ts), and every one of them
 *  reads it by the two below. */
export interface Hand {
  key: string;
  pile: number[];
}
/** The chips on one: as they went down, where this phone put them there, else as they'd be. `bet`: what's on your answer, null while there's none. */
export const handOf = (h: Hand | null, key: string, bet: number | null, make: Chipped): number[] => ((pile) => (bet == null || (pile && sumOf(pile) === bet) ? (pile ?? []) : pileOf(bet, chipsOf(make))))(h?.key === key ? h.pile : null);
/** What a tap on an answer puts on it: all that's in hand or down already, and the middle chip where nothing's been touched: one tap's a bet, as it's always been. */
export const stakeIn = (pile: number[], down: boolean, left: number, make: Chipped): number => Math.max(0, Math.min(down || pile.length ? sumOf(pile) : usualOf(make), left, mostOf(make)));
/** So many points as the chips they'd be: a page opened again knows what was put on one and not how. */
export function pileOf(n: number, chips: number[]): number[] {
  const out: number[] = [];
  for (const c of [...chips].reverse()) while (n >= c) out.push(c), (n -= c);
  return n > 0 ? [...out, n] : out;
}

/** A play's own time can move a little once it's looked at again (a flag, a review): a result this near after a bet was known as it was made. */
const KNOWN_MS = 60_000;

/** What a bet wins on an answer this likely (whole percent), beside the bet itself: whole, never nothing. */
export const winOf = (bet: number, pc: number) => (bet > 0 ? Math.max(1, Math.round((bet * (100 - pc)) / pc)) : 0);

/** The sizes there are with this much left; under the least, what's left. */
export const sizesOf = (left: number): number[] => sizesFrom(left, SIZES);
/** The same, of another three. */
export const sizesFrom = (left: number, sizes: readonly number[]): number[] => (left <= 0 ? [] : left < sizes[0] ? [left] : sizes.filter((n) => n <= left));
/** What goes on it when this was meant and there's this much left: the biggest there is up to that. */
export const fits = (bet: number, left: number, sizes: readonly number[] = SIZES): number => ((s) => s.filter((n) => n <= bet).at(-1) ?? s[0] ?? 0)(sizesFrom(left, sizes));

export interface PointAnswer {
  who: string;
  name: string;
  you: boolean;
  answer: string;
  /** What was put on it: 0 for the count alone, null where there were no points (turned off, or before there were any). */
  bet?: number | null;
  /** Where in the game they were as they answered (ms on its timeline). */
  t?: number | null;
  late?: true;
}
/** A call as the points have it: the night's count's (call-view.ts), its break, how likely each answer was, when it was settled. */
export interface PointCall extends NightCall {
  at: number;
  odds: Record<string, number> | null;
  settled: number | null;
  answers: PointAnswer[];
}

/** A bet as it counts: never more than they had (a result put right later can leave less than it was made with). */
export interface Bet {
  bet: number;
  win: number;
  came: "won" | "lost" | "back" | null;
}

export interface Ledger {
  /** 200 and every settled bet since; what's on calls still open is in it. */
  bank: number;
  /** On calls still open. */
  held: number;
  /** What's left to bet. */
  left: number;
  /** Each bet, by its call's place in the list. */
  bets: Map<number, Bet>;
}

/** One person's points after these calls. */
export function ledgerOf(calls: PointCall[], who: string): Ledger {
  const steps: { time: number; settles: boolean; i: number; answer: string; bet: number }[] = [];
  calls.forEach((c, i) => {
    const a = c.answers.find((x) => x.who === who);
    if (!a?.bet) return;
    const made = Math.max(a.t ?? c.at, c.at) + KNOWN_MS;
    steps.push({ time: made, settles: false, i, answer: a.answer, bet: a.bet });
    if (c.off || c.right) steps.push({ time: Math.max(c.settled ?? Number.MAX_SAFE_INTEGER, made + 1), settles: true, i, answer: a.answer, bet: a.bet });
  });
  steps.sort((x, y) => x.time - y.time || Number(y.settles) - Number(x.settles) || x.i - y.i);
  const bets: Ledger["bets"] = new Map();
  let [bank, held] = [START, 0];
  for (const s of steps) {
    const c = calls[s.i];
    const b = bets.get(s.i);
    if (!b) {
      const bet = Math.max(0, Math.min(s.bet, bank - held));
      held += bet;
      bets.set(s.i, { bet, win: winOf(bet, c.odds?.[s.answer] ?? 50), came: null });
      continue;
    }
    held -= b.bet;
    b.came = c.off ? "back" : c.right!.includes(s.answer) ? "won" : "lost";
    bank += b.came === "won" ? b.win : b.came === "lost" ? -b.bet : 0;
  }
  return { bank, held, left: bank - held, bets };
}

export interface NightRow {
  who: string;
  name: string;
  you: boolean;
  /** Their points; null for someone answering without them. */
  bank: number | null;
  /** Right calls, of how many settled. */
  right: number;
  of: number;
  /** How many of theirs came late, tapped in time with no signal: why their points moved by themselves. */
  late?: number;
  /** 1 for the most, the same for two who are level on both; null without points, or while nobody has more than anyone. */
  place: number | null;
}

/** The night's table: the most points first, level by right calls, then level; whoever plays without points after them, by right calls.
 *  `others`: calls that carry no points (one a person made, a pick from before the game) and count for right calls. */
export function tableOf(calls: PointCall[], others: NightCall[] = []): NightRow[] {
  const people = new Map<string, { name: string; you: boolean; bets: boolean }>();
  for (const c of [...calls, ...others]) for (const a of c.answers as PointAnswer[]) people.set(a.who, { name: a.name, you: a.you, bets: !!people.get(a.who)?.bets || a.bet != null });
  const lateOf = (who: string) => [...calls, ...others].filter((c) => (c.answers as PointAnswer[]).some((a) => a.who === who && a.late)).length;
  const counted = new Map(countOf([...calls, ...others]).rows.map((r) => [r.who, r]));
  const rows = [...people].map(([who, p]): NightRow => ({ who, name: p.name, you: p.you, bank: p.bets ? ledgerOf(calls, who).bank : null, right: counted.get(who)?.points ?? 0, of: counted.get(who)?.of ?? 0, late: lateOf(who), place: null }));
  // Computer players who sat in for a few before anyone came aren't in it once someone has: those who've answered half of them are.
  const few = calls.filter((c) => c.answers.length).length / 2;
  const met = rows.some((r) => !r.you && r.bank != null && !r.who.startsWith("bot:"));
  if (met) rows.splice(0, rows.length, ...rows.filter((r) => !r.who.startsWith("bot:") || calls.filter((c) => c.answers.some((a) => a.who === r.who)).length >= few));
  const least = (r: NightRow) => r.bank ?? -1;
  rows.sort((a, b) => least(b) - least(a) || b.right - a.right || Number(b.you) - Number(a.you) || a.name.localeCompare(b.name));
  rows.forEach((r, i) => {
    const over = rows[i - 1];
    // No place while everyone's level: it would say someone leads.
    r.place = r.bank == null || (rows.length > 1 && rows.every((x) => x.bank == null || x.bank === rows[0].bank)) ? null : over && over.bank === r.bank && over.right === r.right ? over.place : i + 1;
  });
  return rows;
}

/** The first few of the table, you always among them. */
export function topOf(rows: NightRow[], n = 3): NightRow[] {
  const you = rows.findIndex((r) => r.you);
  return you >= n ? [...rows.slice(0, n - 1), rows[you]] : rows.slice(0, n);
}
