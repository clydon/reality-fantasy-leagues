// A question game's season for one seat (lane 7, part 9; docs/design-round/l7-p9-page-shape.md): each question asked every episode
// as a row (how often you were right, what it earned you, a mark a night, what its payoff rule did to you, the couch's counts), one
// verdict line in the game's own terms, and an order question (Season predictions' boot order) as slots against who really left
// when. Read from the answers read of each episode (answers.ts QuestionView), or Weekly Calls' calls read, so its numbers are the
// game's own. Pure.
import { firstOut } from "./away";

/** One question on one episode as one seat saw it (the answers read's QuestionView or a call, made the same shape by the page). */
export interface NightAnswer {
  episode: number;
  /** The row it belongs to (a question's id; Weekly Calls: "out" or the night's moment calls together). */
  id: string;
  ask: string;
  /** You answered it. */
  mine: boolean;
  /** Yours was right; null while it's still to settle (or unanswered). */
  right: boolean | null;
  /** It didn't happen, or was called off: nobody's right or wrong. */
  off: boolean;
  /** What yours earned (a bank's: the stake won or lost). */
  earned: number;
  /** A bank's: what you bet on it. */
  staked?: number;
  /** Everyone who answered, you among them. */
  people: { id: string; name: string; you: boolean; right: boolean | null; earned: number }[];
  /** Its payoff rule (answers.ts QuestionView's share, rollover and jackpot; settled by the couch's majority). */
  share?: "split" | "only" | null;
  rollover?: boolean;
  majority?: boolean;
}

export type Mark = "right" | "wrong" | "none" | "off" | "waiting";
export interface AnswerCell {
  episode: number;
  mark: Mark;
  earned: number;
  /** Several asked that night (a trivia round): how many you got, of how many. */
  got?: { right: number; of: number };
}
export interface AnswerRow {
  id: string;
  ask: string;
  right: number;
  /** Settled nights you answered. */
  of: number;
  points: number;
  /** A bank's: what you bet on it over the season; 0 elsewhere. */
  staked: number;
  cells: AnswerCell[];
  /** What its payoff rule did to you, in one sentence; null for a question without one. */
  payoff: string | null;
  /** Everyone's count, best first. */
  couch: { id: string; name: string; you: boolean; right: number; of: number }[];
  /** The question the couch got least right (only where there are two or more). */
  hardest: boolean;
  /** It never came up for you (every night it was asked, it didn't happen): a line at the card's foot, no strip. */
  never: boolean;
}
export interface AnswerSeason {
  rows: AnswerRow[];
  right: number;
  of: number;
  points: number;
  /** The verdict line: "31 of 48 right · 36 points". */
  summary: string;
  /** The same verdict as the card's lead number and its small line ("25 of 35" / "right · 36 points"; a bank "1,952" / "bank from
   *  500 · 34 of 52 bets won"). */
  lead: string;
  sub: string;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);
const signed = (n: number) => (n > 0 ? `+${num(n)}` : n < 0 ? `−${num(-n)}` : "0");
const num = (n: number) => (Number.isInteger(n) ? n.toLocaleString("en-US") : (Math.round(n * 10) / 10).toLocaleString("en-US"));

function markOf(xs: NightAnswer[]): Mark {
  const mine = xs.filter((x) => x.mine);
  if (!mine.length) return "none";
  if (mine.some((x) => x.right === null && !x.off)) return "waiting";
  if (mine.every((x) => x.off)) return "off";
  return mine.filter((x) => !x.off).every((x) => x.right) ? "right" : "wrong";
}

function payoffOf(xs: NightAnswer[], ep: (n: number) => string, unit: "points" | "bets" | "calls"): string | null {
  const first = xs[0];
  const mine = xs.filter((x) => x.mine && x.right === true && !x.off);
  // Nothing settled that you answered (it never happened, or you never answered): no season to say of its rule.
  if (!xs.some((x) => x.mine && !x.off && x.right !== null)) return null;
  const settled = xs.filter((x) => x.right !== null || x.off || x.people.some((p) => p.right !== null));
  const nights = [...new Set(settled.map((x) => x.episode))];
  const rolled = first?.rollover ? nights.filter((n) => !xs.some((x) => x.episode === n && x.people.some((p) => p.earned > 0))).length : 0;
  const roll = first?.rollover ? (rolled ? ` · rolled over ${times(rolled)}` : " · never rolled over") : "";
  if (first?.share === "only") {
    const alone = mine.filter((x) => x.people.filter((p) => p.right === true).length === 1);
    const shared = mine.length - alone.length;
    if (!mine.length) return "Only the only one right scores · you never were";
    const paid = alone.reduce((s, x) => s + x.earned, 0);
    const a = alone.length ? `You were the only one right ${times(alone.length)} (${signed(paid)})` : "You were never the only one right";
    return shared ? `${a} · right with others ${times(shared)}, which paid nothing` : a;
  }
  if (first?.share === "split") {
    const got = mine.reduce((s, x) => s + x.earned, 0);
    // A bank's share is the bank's own number, never "points" (the check).
    return `Split between everyone right${roll} · ${mine.length ? `your shares came to ${unit === "bets" ? signed(Math.round(got)) : plural(Math.round(got * 10) / 10, "point")}` : "you had no share"}`;
  }
  if (first?.rollover) {
    const took = mine.filter((x) => x.earned > 0);
    const a = rolled ? `Rolled over ${times(rolled)}` : "Never rolled over";
    return took.length ? `${a} · you took it in ${took.map((x) => `${ep(x.episode)} (${signed(x.earned)})`).join(" and ")}` : `${a} · you never took it`;
  }
  // What it did to you, never the rule restated (the check): how often you matched the couch, and the nights it had no clear pick.
  if (first?.majority) {
    const counted = xs.filter((x) => x.mine && !x.off && x.right !== null);
    const ties = xs.filter((x) => x.mine && x.off).length;
    return `You named what most of the couch said ${counted.filter((x) => x.right).length} of ${counted.length} times${ties ? ` · no clear pick ${times(ties)}` : ""}`;
  }
  return null;
}

/** The rows, from every night's answers; `unit` says the verdict in the game's terms ("points", a bank's "bets", Weekly Calls'
 *  "calls"); `start` a bank's start and `now` its balance. */
export function answerSeasonOf(nights: NightAnswer[], { from, through, unit = "points", start = null, now = null, ep = (n: number) => `Ep ${n}`, so = false }: { from: number; through: number; unit?: "points" | "bets" | "calls"; start?: number | null; now?: number | null; ep?: (n: number) => string; so?: boolean }): AnswerSeason {
  const eps = Array.from({ length: Math.max(0, through - from + 1) }, (_, i) => from + i);
  const ids = [...new Set(nights.map((x) => x.id))];
  const rows: AnswerRow[] = ids.map((id) => {
    const xs = nights.filter((x) => x.id === id);
    const counted = xs.filter((x) => x.mine && !x.off && x.right !== null);
    const right = counted.filter((x) => x.right).length;
    const points = xs.reduce((s, x) => s + (x.mine ? x.earned : 0), 0);
    const cells = eps.map((n) => {
      const on = xs.filter((x) => x.episode === n);
      const said = on.filter((x) => x.mine && !x.off && x.right !== null);
      return { episode: n, mark: markOf(on), ...(said.length > 1 ? { got: { right: said.filter((x) => x.right).length, of: said.length } } : {}), earned: on.reduce((s, x) => s + (x.mine ? x.earned : 0), 0) };
    });
    const by = new Map<string, { id: string; name: string; you: boolean; right: number; of: number }>();
    for (const x of xs)
      for (const p of x.people) {
        if (x.off || p.right === null) continue;
        const r = by.get(p.id) ?? { id: p.id, name: p.name, you: p.you, right: 0, of: 0 };
        r.of += 1;
        if (p.right) r.right += 1;
        by.set(p.id, r);
      }
    const couch = [...by.values()].sort((a, b) => b.right - a.right || Number(b.you) - Number(a.you) || a.name.localeCompare(b.name));
    const never = !counted.length && xs.some((x) => x.mine) && xs.filter((x) => x.mine).every((x) => x.off);
    return { id, ask: xs[0].ask, right, of: counted.length, points: Math.round(points * 10) / 10, staked: Math.round(counted.reduce((s, x) => s + (x.staked ?? 0), 0)), cells, payoff: payoffOf(xs, ep, unit), couch, hardest: false, never };
  });
  // The couch's hardest: the lowest share right across everyone, where there's more than one row to compare.
  const share = (r: AnswerRow) => {
    const of = r.couch.reduce((s, c) => s + c.of, 0);
    return of ? r.couch.reduce((s, c) => s + c.right, 0) / of : 1;
  };
  if (rows.length > 1) {
    const low = [...rows].sort((a, b) => share(a) - share(b))[0];
    if (rows.some((r) => share(r) > share(low))) low.hardest = true;
  }
  // Two questions asked in the same words (a bet on who goes home and the pot on it): each says its rule.
  const RULE = (id: string) => {
    const x = nights.find((n) => n.id === id);
    return x?.share === "split" || x?.rollover ? "the pot" : x?.share === "only" ? "only one right" : x?.majority ? "the majority" : null;
  };
  for (const r of rows) if (rows.some((o) => o !== r && o.ask === r.ask) && RULE(r.id)) r.ask = `${r.ask} · ${RULE(r.id)}`;
  rows.sort((a, b) => Number(a.never) - Number(b.never) || b.points - a.points || b.right - a.right || a.ask.localeCompare(b.ask));
  const right = rows.reduce((s, r) => s + r.right, 0);
  const of = rows.reduce((s, r) => s + r.of, 0);
  const points = Math.round(rows.reduce((s, r) => s + r.points, 0) * 10) / 10;
  const later = so ? " so far" : "";
  // A bank rounds as the grid above it does (the check: "1,951.7" under a grid's "1,952").
  const bankNow = now != null ? Math.round(now) : null;
  const summary = !of
    ? "You didn't answer any"
    : unit === "bets"
      ? `${right} of ${plural(of, "bet")} won${later}${start != null && bankNow != null ? ` · bank ${num(bankNow)} from ${num(start)}` : ""}`
      : unit === "calls"
        ? `${right} of ${of} right${later}`
        : `${right} of ${of} right · ${plural(points, "point")}${later}`;
  const lead = unit === "bets" && bankNow != null ? num(bankNow) : `${right} of ${of}`;
  const sub = unit === "bets" && bankNow != null ? `bank${start != null ? ` from ${num(start)}` : ""} · ${right} of ${plural(of, "bet")} won${later}` : unit === "calls" ? `right${later}` : `right · ${plural(points, "point")}${later}`;
  return { rows, right, of, points, summary, lead, sub };
}

export interface OrderSlot {
  /** The place in the order (1: the first out). */
  place: number;
  /** Who really left there; null while it's still to come. */
  truth: string | null;
  /** Your call for it. */
  call: string | null;
  /** Right (they left that episode), wrong, or null while it's to come. */
  ok: boolean | null;
}

/** An order question (the boot order) against who's left so far: the truth in exit order (a night with two exits takes the later
 *  place first: the higher finish left first), each slot right where your call left in that same episode (two out on one night
 *  are interchangeable). `cast`: each person's exit episode (null: still in) and finishing place. */
export function orderSlotsOf(calls: string[], cast: { id: string; out: number | null; away?: { out: number; back: number }[]; place?: number | null }[]): { slots: OrderSlot[]; right: number; of: number } {
  // Somebody who came back has the place they went in first (docs/PLAN-returns.md).
  const outOf = new Map(cast.map((c) => [c.id, firstOut(c)]));
  const truth = cast.filter((c) => firstOut(c) != null).sort((a, b) => (firstOut(a) ?? 0) - (firstOut(b) ?? 0) || (b.place ?? 0) - (a.place ?? 0) || a.id.localeCompare(b.id));
  // As many slots as you were asked to order (Long Game asks 18 of a cast of 21: the three after them aren't yours to miss).
  const n = calls.length || truth.length;
  const slots: OrderSlot[] = Array.from({ length: n }, (_, i) => {
    const t = truth[i] ?? null;
    const call = calls[i] ?? null;
    return { place: i + 1, truth: t?.id ?? null, call, ok: t ? call != null && outOf.get(call) === firstOut(t) : null };
  });
  return { slots, right: slots.filter((s) => s.ok).length, of: Math.min(n, truth.length) };
}
