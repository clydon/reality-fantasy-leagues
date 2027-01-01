import { called } from "./cast-name.js";
import type { ModuleId } from "./modules";

// What makes you win on a game's last night (lane 8 part 3; docs/design-round/l8-p3-wa-shape.md A10): one line, true as the points stand at
// your moment, and what each other seat has to make up. Nothing where it can't be sure (someone else's sealed pick, a night whose swing
// has no bound, nobody level or near). Ahead on points it names the seat right behind you: whoever's further back needs more. Pure, for
// tests/finale-need.test.js; the watch along's door says it.

export interface NeedSeat {
  id: string;
  name: string;
  you: boolean;
  /** In the game's own measure: points, dollars, episodes won, a best run. */
  value: number;
  out?: boolean;
  lives?: number | null;
  /** A run still going (it equals the best): one more pick makes it longer. */
  running?: boolean;
  /** A pool's pick tonight, where you may see it (null: none made, or still sealed); left out where it isn't known. */
  pick?: string | null;
  /** What that pick goes by where it isn't their first name (cast-name.js). */
  pickCalled?: string;
  /** Nobody of theirs is left to score. */
  stuck?: boolean;
  /** The most they can still add, where the game bounds it (an Outlast: how far theirs can still last, and an open call). */
  most?: number;
  /** Couch teams: the seat's team, with its points. */
  side?: { id: string; points: number } | null;
}
export type Saves = "one" | "third" | "most" | "all";
const COUNT = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
/** How many of you have to be right for a night to cost the couch nothing, said of the `n` of you playing: "Two of you" of six where it's a third. */
export function savers(saves: Saves, n: number): string {
  if (saves === "all") return "Everyone";
  if (saves === "most") return "Most of you";
  const k = saves === "third" ? Math.max(1, Math.ceil(n / 3)) : 1;
  return `${COUNT[k] ?? k} of you`;
}
export interface NeedIn {
  lead: ModuleId;
  seats: NeedSeat[];
  unit?: "points" | "worth" | "bank";
  raceTo?: number | null;
  coop?: { lives: number; saves: Saves } | null;
  /** Head to head's final, with you in it: whom you play, and both sides' points so far. */
  final?: { vs: string; you: number; them: number } | null;
  /** The most anyone can close on you tonight, where the night is bounded (a sheet's open answers, the bets placed); null where it isn't. */
  swing?: number | null;
  /** What a seat with nobody left can still earn (a season call). */
  calls?: number;
  /** How many a pool's night picks: one or two. */
  picks?: number;
  /** Said before the night starts (the game's page), not from the couch: "in the finale", never "from here" or "tonight". */
  ahead?: boolean;
}

const first = called;
/** Quarters exact, anything finer to one place, as every number on the page (glance.ts num): "2.75 points", never "2.8" beside it. */
const n1 = (n: number) => (Number.isInteger(n * 4) ? n : Math.round(n * 10) / 10).toLocaleString("en-US", { maximumFractionDigits: 2 });
const and = (xs: string[]) => (xs.length < 3 ? xs.join(" and ") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
const r1 = (n: number) => Math.round(n * 100) / 100;

export function finaleNeed(x: NeedIn): { line: string | null; rows: Record<string, string> } {
  const need = needOf(x);
  if (!x.ahead || !need.line) return need;
  return { ...need, line: need.line.replace(/ from here$/, " in the finale").replace(/\b(win|wins) tonight\b/i, "$1 the finale").replace(/ tonight$/, " in the finale") };
}

function needOf(x: NeedIn): { line: string | null; rows: Record<string, string> } {
  const none = { line: null, rows: {} };
  if (x.coop) {
    if (x.coop.lives <= 0) return none;
    if (x.coop.lives > 1) return { line: `The couch can't lose: one night left, ${x.coop.lives} lives`, rows: {} };
    return { line: `The couch wins if ${((w) => `${w.charAt(0).toLowerCase()}${w.slice(1)} ${/^(one of|every)/i.test(w) ? "is" : "are"}`)(savers(x.coop.saves, x.seats.length))} right`, rows: {} };
  }
  if (x.lead === "head-to-head") {
    const f = x.final;
    if (!f) return none;
    const d = r1(f.you - f.them);
    const vs = first(f.vs);
    return { line: d > 0 ? `You win unless ${vs} outscores you by more than ${n1(d)} from here` : d < 0 ? `You win if you outscore ${vs} by more than ${n1(-d)} from here` : `You win if you outscore ${vs} from here`, rows: {} };
  }
  const me = x.seats.find((s) => s.you) ?? null;
  const live = x.seats.filter((s) => !s.out);
  const mine = !!me && !me.out;
  const others = live.filter((s) => !s.you);
  // Level, and on the same person: tonight can't part you.
  if (me?.pick === null && (x.lead === "streak" || live.some((s) => s.lives != null))) return none;
  const WON = "You've won it: nobody can catch you";
  const both = (s: NeedSeat) => (me?.pick && s.pick === me.pick && (x.picks ?? 1) === 1 ? `You and ${first(s.name)} both have ${me.pickCalled || first(me.pick)} tonight` : null);
  const stays = (x.picks ?? 1) > 1 ? "both your picks stay" : "your pick stays";
  if (live.some((s) => s.lives != null)) {
    if (!mine || !others.length) return none;
    const most = Math.max(...others.map((s) => s.lives ?? 0));
    const have = me!.lives ?? 0;
    // Two picks a night can cost two lives, so only one pick's night is bounded.
    if (have > most) return { line: `You win if ${stays}`, rows: {} };
    const level = others.filter((s) => (s.lives ?? 0) === most);
    return have === most && level.length === 1 ? { line: both(level[0]) ?? `You win if ${stays} and ${first(level[0].name)}'s ${(x.picks ?? 1) > 1 ? "don't" : "doesn't"}`, rows: {} } : none;
  }
  if (x.lead === "streak") {
    if (!mine || !others.length) return none;
    const best = Math.max(...others.map((s) => s.value));
    if (me!.value > best + 1) return { line: WON, rows: {} };
    if (me!.value === best + 1) return { line: me!.running ? `You win if ${stays}` : null, rows: {} };
    const level = others.filter((s) => s.value === best && s.running);
    if (me!.value !== best || !me!.running) return none;
    return level.length > 2 ? none : { line: (level.length === 1 ? both(level[0]) : null) ?? `You win if ${stays}${level.length ? ` and ${and(level.map((s) => `${first(s.name)}'s`))} ${level.length > 1 ? "don't" : "doesn't"}` : ""}`, rows: {} };
  }
  if (x.lead === "weeks-won") {
    if (!mine || !others.length) return none;
    const best = Math.max(...others.map((s) => s.value));
    const near = others.filter((s) => s.value === best);
    const names = and(near.map((s) => first(s.name)));
    const d = r1(me!.value - best);
    if (d > 1) return { line: WON, rows: {} };
    if (d === 1) return { line: near.length > 2 ? null : `You win unless ${near.map((s) => first(s.name)).join(" or ")} wins tonight`, rows: {} };
    if (d === 0) return { line: "Win tonight and you win it all", rows: {} };
    return { line: d === -1 ? `Win tonight and you're level with ${names}` : null, rows: {} };
  }
  if (x.lead === "race" && x.raceTo) {
    const to = x.raceTo;
    if (live.some((s) => s.value >= to)) return none;
    const left = (s: NeedSeat) => r1(to - s.value);
    const rows = Object.fromEntries(live.map((s) => [s.id, `${n1(left(s))} to go`]));
    const near = [...others].sort((a, b) => left(a) - left(b))[0];
    return { line: mine && near ? `First to ${n1(to)}: you need ${n1(left(me!))}, ${first(near.name)} needs ${n1(left(near))}` : null, rows };
  }
  // Points, a bank, a team's worth, couch teams by the team.
  const teams = x.lead === "teams" && live.some((s) => s.side);
  const unit = x.unit ?? "points";
  const said = (n: number) => (unit === "worth" ? `$${n1(n)}` : unit === "bank" ? Math.round(n).toLocaleString("en-US") : n1(n));
  const at = (s: NeedSeat) => (teams ? (s.side?.points ?? 0) : s.value);
  const same = (a: NeedSeat, b: NeedSeat) => (teams ? a.side?.id === b.side?.id : a.id === b.id);
  const top = Math.max(...live.map(at));
  // Nobody apart yet (season calls, before the last night settles them).
  if (!live.length || live.every((s) => at(s) === at(live[0]))) return none;
  // Someone with nobody left, or further back than the night can bring, has nothing to make up.
  const reach = (s: NeedSeat) => (s.most != null ? s.most : s.stuck ? (x.calls ?? 0) : x.swing != null ? x.swing : Infinity);
  const rows = Object.fromEntries(live.filter((s) => at(s) < top).map((s) => [s.id, s.stuck && !teams ? "Nobody left" : top - at(s) > reach(s) ? "Can't win it now" : `${said(r1(top - at(s)))} to make up`]));
  if (!mine) return { line: null, rows };
  const rivals = live.filter((s) => !same(s, me!));
  if (!rivals.length) return { line: null, rows };
  const whom = (s: NeedSeat) => and(rivals.filter((r) => same(r, s)).map((r) => first(r.name)));
  const many = (s: NeedSeat) => rivals.filter((r) => same(r, s)).length > 1;
  const we = teams ? "Your team wins" : "You win";
  const us = teams ? "it" : "you";
  // Ahead, the one to watch is whoever's nearest of those who can still come.
  const coming = rivals.filter((s) => at(me!) - at(s) <= reach(s));
  const best = [...(coming.length && rivals.every((s) => at(s) < at(me!)) ? coming : rivals)].sort((a, b) => at(b) - at(a))[0];
  const d = r1(at(me!) - at(best));
  if (d > 0 && !teams && rivals.every((s) => at(me!) - at(s) > reach(s))) return { line: WON, rows };
  if (d < 0 && !teams && -d > reach(me!)) return { line: null, rows };
  const gain = (who: string, plural: boolean, over: string, n: number | null) =>
    unit === "worth"
      ? `${who} ${plural ? "gain" : "gains"} ${n ? `more than ${said(n)}` : "more"} on ${over} from here`
      : unit === "bank"
        ? `${who} ${plural ? "win" : "wins"} ${n ? `over ${said(n)} more` : "more"} than ${over} from here`
        : `${who} ${plural ? "outscore" : "outscores"} ${over}${n ? ` by more than ${said(n)}` : ""} from here`;
  // More than one can still come (lane 7 part 16's check: "You win if you gain more than $45 on Jordan" was done, and Riley won): the line is
  // about all of them, never the nearest alone.
  const more = rivals.some((s) => !same(s, best) && at(me!) - at(s) <= reach(s));
  if (d > 0) return { line: more ? `${we} if ${gain("nobody", false, us, d)}` : `${we} unless ${gain(whom(best), many(best), us, d)}`, rows };
  // Two or more level above you: outscoring one of them isn't enough.
  const above = rivals.filter((r) => at(r) === at(best) && !same(r, best));
  if (above.length) return { line: null, rows };
  const by = d < 0 ? -d : null;
  if (more) return { line: `${teams ? "Your team needs" : "You need"} to ${gain("you", true, whom(best), by).slice(4)}`, rows };
  return { line: `${we} if ${gain(us, us === "you", whom(best), by)}`, rows };
}
