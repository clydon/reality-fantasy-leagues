// The arithmetic of a table of chips (docs/design-round/reveal-and-bets-spec.md, "Betting"): nothing of React's in it, so tests/reveal-lab.test.js reads it.

export type Answer = { id: string; name: string; photo?: string | null; pays?: number; /** A ticket: everybody on it, and what each has to do. */ legs?: { name: string; photo?: string | null; says: string }[] };
export type Question = { id: string; short: string; ask: string; pays: number; answers: Answer[]; cap?: number };
/** What's down: for each question, for each answer, the chips in the order they went on. */
export type Bets = Record<string, Record<string, number[]>>;

export const addedUp = (chips: number[]) => chips.reduce((t, n) => t + n, 0);
export const staked = (bets: Bets) => Object.values(bets).reduce((t, q) => t + Object.values(q).reduce((s, c) => s + addedUp(c), 0), 0);
/** What a right one adds: its odds are what comes back, the stake in it. */
export const profit = (stake: number, pays: number) => Math.round(stake * (pays - 1));
const on = (bets: Bets, q: string) => Object.values(bets[q] ?? {}).reduce((s, c) => s + addedUp(c), 0);
/** The most one more chip on this question can be: what you've left, and what the question takes. */
export const most = (bets: Bets, q: Question, bank: number) => Math.max(0, Math.min(bank - staked(bets), (q.cap ?? Infinity) - on(bets, q.id)));

const set = (bets: Bets, q: string, a: string, chips: number[]): Bets => {
  const mine = { ...bets[q], [a]: chips };
  if (!chips.length) delete mine[a];
  return { ...bets, [q]: mine };
};
/** A chip onto an answer, on top of what's there; one there isn't enough for stays in the tray. */
export const put = (bets: Bets, q: Question, a: string, n: number, bank: number): Bets => (n > 0 && n <= most(bets, q, bank) ? set(bets, q.id, a, [...(bets[q.id]?.[a] ?? []), n]) : bets);
/** Everything you've left, onto one answer, as one chip: a tap on it takes all of that back at once. */
export const all = (bets: Bets, q: Question, a: string, bank: number): Bets => put(bets, q, a, most(bets, q, bank), bank);
/** The last chip back off an answer. */
export const back = (bets: Bets, q: Question, a: string): Bets => set(bets, q.id, a, (bets[q.id]?.[a] ?? []).slice(0, -1));
