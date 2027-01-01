import { breakAsks, breakFirsts, breakQuestions, GAP_MS, OPENS_MS, stopsOf, timeOf, type AskGame, type BreakAsk, type BreakSport, type Made, type Stop, type Wish } from "./ask-breaks";
import { BASKETBALL } from "./ask-basketball";
import { HOCKEY } from "./ask-hockey";
import { chipped, EVEN, type AskItem, type PaceAsks, type PaceSport } from "./ask-pace";
import { FAIR, SETTLE_MS, type CallPrompt, type NextCall, type PromptIn } from "./call-prompt";
import { ruledOut } from "./live-status";
import { surname } from "./matchup-game";
import { namesOf, quickSport, type BreakKind } from "./quick-breaks";
import { standingOf } from "./call-view";
import { QUICK_WORDS, type QuickAsk } from "./quick";
import type { MakeAsk } from "./make-game";
import type { Stats } from "./sport";

// When the sports whose questions are all their own ask one (ask-breaks.ts), as every screen and a room asks: each is a line of ask-pace.ts's `paces`. Nothing of any one sport is here. What a question's kept
// as, and how it reads: quick-breaks.ts. Pure: the same plays give the same questions on every phone; tests/quick-breaks.test.js.

/** What a play takes to get here, at the least (call-prompt.ts nextCall). */
const FEED_MS = 15_000;

/** Somebody as a question says them: a surname, without a "Jr.". */
const said = (name: string) => surname(name).replace(/\s+(jr\.?|sr\.?|ii|iii|iv|v)$/i, "");
/** Whether a league's one a sport asks in: its own, or a check's stand-in for it. */
const asksAt = (sport: BreakSport, league: string) => league === sport.league || league.startsWith(`${sport.league.split("/")[0]}/zt-`);
/** A game as these sports ask about it. */
function gameOf(o: PromptIn): AskGame {
  const people = o.people.filter((p) => p.team);
  return {
    sides: [o.sides[0], o.sides[1]].map((s) => ({ id: s.id, short: s.short })) as AskGame["sides"],
    plays: o.plays.filter((p) => !p.final),
    people: Object.fromEntries(people.map((p) => [p.id, { id: p.id, name: p.name, team: p.team!, called: people.some((x) => x.id !== p.id && said(x.name) === said(p.name)) ? `${p.name[0]}. ${said(p.name)}` : said(p.name) }])),
    total: o.total,
    homeBy: o.homeBy ?? null,
    edge: o.edge ?? null,
    avg: o.averages ?? {},
    out: new Set(o.injuries.flatMap((x) => (ruledOut(x.status) ? [x.id] : []))),
    starts: o.starts ?? null,
    calls: o.calls,
  };
}

export function breakPace(sport: BreakSport): PaceSport {
  const family = sport.league.split("/")[0];
  const quick = quickSport(sport);
  const bareOf = (kind: string) => kind.slice(sport.name.length + 1);
  /** One that's been given its break, as it's kept and sent. `id`: its break's play, or what it's called where it isn't one's. */
  const made = (g: AskGame, q: Made, b: { id: string; i: number; at: number; until: number; late: boolean }): CallPrompt => {
    const ofName = q.people.length ? namesOf(q.people.map((id) => g.people[id]?.called ?? "")) : (g.sides.find((s) => s.id === q.team)?.short ?? null);
    const asks = { kind: "quick" as const, ...q.ask } as QuickAsk;
    const from = b.i < 0 ? { kind: "start" as const } : { kind: "moment" as const, at: b.at + 1, after: g.plays[b.i].id };
    // (Where it ends is in what's asked, and read from there.)
    const make: MakeAsk = { kind: "call", stat: "", call: "quick", part: { from, to: { kind: "end" }, asks }, words: QUICK_WORDS, ...(ofName && { ofName }), odds: q.odds };
    return chipped({ id: b.id, kind: `${sport.name}-${q.kind}` as BreakKind, at: b.at, until: b.until, text: quick.text({ ...asks, of: q.kind }, ofName) ?? "", odds: q.odds, make, team: q.team, people: q.people }, b.late);
  };
  const questions = (o: PromptIn): CallPrompt[] => {
    // (Till everybody's seasons are here it'd ask other things than the next phone does. Where there are none to be had, they're empty.)
    if (!o.averages) return [];
    const g = gameOf(o);
    const theirs = (o.theirs ?? []).map(({ id, kind, make, odds, team, people }) => ({ id, kind: bareOf(kind), ask: (({ kind: _, ...ask }) => ask)(make.part!.asks as QuickAsk) as BreakAsk, odds: odds ?? {}, team, people, fit: { key: "", x: [] } }));
    return breakQuestions(sport, g, theirs).map((q) => made(g, q, q));
  };
  // (It's after a play like any other: called by it alone.)
  const firsts = (o: PromptIn, moment: number, even: number): CallPrompt[] => ((g) => breakFirsts(sport, g, moment, even).map((q) => made(g, q, { ...q, id: g.plays[q.i].id })))(gameOf(o));
  return {
    family,
    only: (league) => asksAt(sport, league),
    questions,
    // (Another phone's numbers are a few either side of this one's: a little further than ours go.)
    quick(o, i, even = EVEN + 0.06) {
      const g = gameOf(o);
      return stopsOf(sport, g.plays, g.starts ?? timeOf(g.plays[0])).filter((s) => s.i === i).flatMap((s: Stop) => breakAsks(sport, g, s, even).map((q) => made(g, q, { id: i < 0 ? "opens" : g.plays[i].id, i, at: s.at, until: s.at, late: sport.late(g.plays, i) })));
    },
    first: (o, moment) => firsts(o, moment, FAIR)[0] ?? null,
    firsts: (o, moment) => firsts(o, moment, FAIR + 0.06),
    next(o): NextCall | null {
      const plays = o.plays.filter((p) => !p.final);
      const last = plays.length - 1;
      const newest = Math.max(-Infinity, ...o.asked.flatMap((a) => (a.off ? [] : [a.at])));
      if (last < 0) return o.starts == null ? null : o.asked.length ? { k: "break" } : { k: "break", at: o.starts + (sport.begins ?? 0) - OPENS_MS + SETTLE_MS };
      const ahead = o.over ? "none" : (sport.ahead?.(plays, newest >= timeOf(plays[last]) - 1_000) ?? "break");
      if (ahead === "none") return { k: "none" };
      const least = Math.max(newest, o.quiet ?? -Infinity) + GAP_MS;
      // The second of a long rest comes by the clock, so when is known.
      const rest = stopsOf(sport, plays, o.starts).findLast((s) => s.i === last && s.at > timeOf(plays[last]));
      if (rest && newest < rest.at) return newest < timeOf(plays[last]) - 1_000 ? { k: "break" } : { k: "break", at: Math.max(rest.at, least) + SETTLE_MS };
      const at = least + SETTLE_MS + FEED_MS;
      return { k: ahead, ...(sport.part && ahead !== "break" && { part: sport.part(plays[last]) }), ...(Number.isFinite(at) && { at }) };
    },
    soon: (kind) => kind.startsWith(`${sport.name}-`) && sport.soon.has(kind.slice(sport.name.length + 1)),
    words: sport.words,
    ...(sport.wishes && { asks: asksFor(sport, sport.wishes, bareOf, questions) }),
  };
}
/** What people can ask, as every sport's is asked for (ask-pace.ts PaceAsks). */
function asksFor(sport: BreakSport, w: NonNullable<BreakSport["wishes"]>, bareOf: (kind: string) => string, questions: PaceSport["questions"]): PaceAsks {
  const item = ({ kind, ...x }: Wish): AskItem => ({ kind: `${sport.name}-${kind}` as BreakKind, ...x });
  const played = (o: PromptIn) => o.plays.filter((p) => !p.final);
  return {
    menu: (o) => w.menu(gameOf(o)).map(item),
    say: (o, kind, man) => ((x) => (x?.kind === bareOf(kind) ? item(x) : null))(man ? w.him(gameOf(o), man) : w.menu(gameOf(o)).find((x) => x.kind === bareOf(kind) && !x.man)),
    // One of ours that's about the next few minutes; or a big one at a timeout, where there's another of those on already, so there's always something on the game. Never the one before it begins, nor a long rest's two.
    turn(o, i, q) {
      const plays = played(o);
      const s = stopsOf(sport, plays, o.starts ?? timeOf(plays[0])).find((x) => x.i === i);
      if (i < 0 || !s || s.brk === "half" || q.id !== plays[i].id) return false;
      if (sport.soon.has(bareOf(q.kind))) return true;
      const before = { ...o, plays: plays.slice(0, i + 1) };
      return s.brk !== "quarter" && questions(before).some((x) => x.at < q.at && !sport.soon.has(bareOf(x.kind)) && standingOf(x.make, before.plays, false).answer == null);
    },
    // (He can be asked about whoever has it.)
    waits: () => false,
    near: Object.fromEntries(Object.entries(w.near).map(([k, xs]) => [`${sport.name}-${k}`, xs.map((x) => `${sport.name}-${x}`)])) as PaceAsks["near"],
    over: (plays) => ((ps) => ps.length > 0 && sport.ahead?.(ps, false) === "none")(plays.filter((p) => !p.final)),
    at: "breaks",
    // (The couch's Ask reads it: ask-pace.ts `men`.)
    ...{ men: [`${sport.name}-man` as BreakKind] },
  };
}

export const BASKETBALL_PACE = breakPace(BASKETBALL);
export const HOCKEY_PACE = breakPace(HOCKEY);

/** The sports that ask by what somebody makes a game, by their league. */
const READS: BreakSport[] = [BASKETBALL, HOCKEY];
/** Whether a league's questions need that, and so a game's own read has it (server/sports/pick-matchup.ts). */
export const readsSeasons = (league: string): boolean => READS.some((s) => asksAt(s, league));
/** What each of these makes a game this season, from the league's own list: only what its questions read, and in how many games. */
export function averagesOf(league: string, season: { id: string; games: number; stats: Stats }[] | null, ids: ReadonlySet<string>): Record<string, Stats> {
  const keys = READS.find((s) => asksAt(s, league))?.reads ?? [];
  const two = (n: number) => Math.round(n * 100) / 100;
  return Object.fromEntries((season ?? []).filter((p) => ids.has(p.id) && p.games > 0).map((p) => [p.id, { GP: p.games, ...Object.fromEntries(keys.flatMap((k) => (p.stats[k] ? [[k, two(p.stats[k] / p.games)]] : []))) }]));
}
