// A fix as the Episodes tab makes and says it (docs/PLAN-episodes-tab.md part 2; the design: docs/design-round/episodes-shape.md, "The opened
// moment" and "After the check"): each of the five things you can say about a moment as what comes out and what goes in, who else had the
// same mistake that night, and one sent as words. Pure (tests/episode-moments.test.js); the server checks it all again (result-fixes.ts).
import { placeStep } from "@/lib/game/fix-words";
import { sameChange, type FixChange, type FixVerb } from "@/lib/game/result-fix";
import type { FixView, Outcome } from "@/lib/server/result-fixes";
import { eventOf, listed, signed, unitsOf, whoOf, type Call, type Moment, type RecordFact, type Unit } from "./moments";
import type { ScoreIt } from "@/lib/server/score-it";

export interface Fix {
  verb: FixVerb;
  /** The moment it's about. */
  type: string;
  label: string;
  takes: FixChange[];
  puts: FixChange[];
  from: Unit[];
  to: Unit[];
  /** What it really was. */
  toLabel?: string;
  /** What it really was is down for them already (a Shot in the Dark also written down as an idol): only the wrong one goes. */
  stays?: boolean;
  /** Others down for the same two that night: offered once, never added by themselves. */
  twins?: { units: Unit[]; with: () => Fix };
  /** Another of theirs that can't stand once this one's off ("... that cancelled votes"): offered once, never taken by itself. */
  linked?: { names: string[]; label: string; with: () => Fix };
}

/** A type in the show's words: a moment's own, a way out's, "Joined Toka". */
export function labelOf(sc: ScoreIt, type: string): string {
  if (type.startsWith("group:")) return `Joined ${type.slice(6)}`;
  if (!type.startsWith("out:")) return eventOf(sc, type).label;
  const way = type.slice(4);
  return Object.values(sc.labels).find((l) => l.toLowerCase() === way.toLowerCase()) ?? (/^other$/i.test(way) || !way ? "Went home" : way);
}

const changes = (units: Unit[], type: string): FixChange[] => units.flatMap((u) => u.people.map((name) => ({ name, type, ...(u.group ? { as: u.name } : {}) })));
/** What's stored of a moment, for these people of it (everyone, left out). */
export function storedIn(mo: Moment, units: Unit[] = mo.units): FixChange[] {
  return units.flatMap((u) => u.people.flatMap((name) => mo.facts.filter((f) => f.name === name).map((f) => ({ id: f.id, name, type: mo.type, ...(u.group ? { as: u.name } : {}) }))));
}

/** Its name as the rulebook has it, whole: what one moment is of another is in the words a plain name may leave out. */
const wholeOf = (sc: ScoreIt, type: string) => eventOf(sc, type).full;
export const personFix = (mo: Moment, out: Unit[], to: Unit): Fix => ({ verb: "person", type: mo.type, label: mo.label, takes: storedIn(mo, out), puts: changes([to], mo.type), from: out, to: [to] });
export const anotherFix = (mo: Moment, to: Unit): Fix => ({ verb: "another", type: mo.type, label: mo.label, takes: [], puts: changes([to], mo.type), from: mo.units, to: [to] });
export const checkFix = (mo: Moment, units: Unit[] = mo.units): Fix => ({ verb: "check", type: mo.type, label: mo.label, takes: storedIn(mo, units), puts: [], from: units, to: [] });
export function removeFix(mo: Moment, units: Unit[], facts: RecordFact[], sc: ScoreIt): Fix {
  const base: Fix = { verb: "remove", type: mo.type, label: mo.label, takes: storedIn(mo, units), puts: [], from: units, to: [] };
  return { ...base, linked: linkedTo(base, mo, facts, sc) };
}
/** Someone's other results that night, by type. */
const typesOf = (facts: RecordFact[], ep: number, name: string) => new Set(facts.filter((f) => f.ep === ep && f.name === name && f.kind === "event").map((f) => f.type));
/** It was something else: that goes in, unless it's down for them already; then whoever else has the same two is offered. */
export function momentFix(mo: Moment, units: Unit[], type: string, facts: RecordFact[], sc: ScoreIt, offer = true): Fix {
  const has = (n: string) => typesOf(facts, mo.ep, n).has(type);
  const people = units.flatMap((u) => u.people);
  const twins = offer && people.some(has) ? mo.units.filter((u) => !units.includes(u) && u.people.every(has)) : [];
  const base: Fix = {
    verb: "moment",
    type: mo.type,
    label: mo.label,
    takes: storedIn(mo, units),
    puts: changes(units, type).filter((c) => !has(c.name)),
    from: units,
    to: units,
    toLabel: labelOf(sc, type),
    stays: people.every(has),
    ...(twins.length ? { twins: { units: twins, with: () => momentFix(mo, [...units, ...twins], type, facts, sc, false) } } : {}),
  };
  return { ...base, linked: linkedTo(base, mo, facts, sc) };
}
/** The moment whose words begin with the one coming off ("Played an idol or advantage" · "that cancelled votes, nobody saved", "that saved someone from going home"). */
function linkedTo(fix: Fix, mo: Moment, facts: RecordFact[], sc: ScoreIt): Fix["linked"] {
  if (mo.kind !== "event") return undefined;
  const names = new Set(fix.takes.map((t) => t.name));
  const more = facts.filter((f) => f.ep === mo.ep && f.kind === "event" && names.has(f.name) && f.type !== mo.type && wholeOf(sc, f.type).startsWith(`${wholeOf(sc, mo.type)} that `));
  if (!more.length) return undefined;
  return {
    names: [...new Set(more.map((f) => f.name))],
    label: labelOf(sc, more[0].type),
    with: () => ({ ...fix, takes: [...fix.takes, ...more.map((f) => ({ id: f.id, name: f.name, type: f.type }))], twins: undefined, linked: undefined }),
  };
}

// ---------- one that was sent, as words ----------

export interface Says {
  /** "Kristin and Cristian", "It was Devin", "Dina too". */
  who: string;
  /** The moment. */
  what: string;
  /** It only comes off: said struck through, so nobody reads it as what happened. */
  struck: boolean;
}
const named = (list: FixChange[], sc: ScoreIt) => {
  const by = new Map<string, string[]>();
  for (const c of list) by.set(c.type, [...(by.get(c.type) ?? []), c.name]);
  return [...by].map(([type, names]) => ({ type, units: unitsOf([...new Set(names)], sc) }));
};
export function saysOf(f: Pick<FixView, "verb" | "about" | "takes" | "puts" | "done" | "state">, sc: ScoreIt, call: Call): Says {
  // Fixed in part, it says what was.
  const { takes, puts } = f.state === "fixed" && f.done ? f.done : f;
  const what = labelOf(sc, f.about.type);
  const people = (list: FixChange[], type?: string) => whoOf(named(type ? list.filter((c) => c.type === type) : list, sc)[0]?.units ?? [], call, 3);
  if (f.verb === "check" && !puts.length && f.state !== "fixed") return { who: people(takes), what, struck: false };
  if (!puts.length) return { who: people(takes, f.about.type) || people(takes), what, struck: true };
  if (f.verb === "person") return { who: `It was ${people(puts)}`, what, struck: false };
  if (f.verb === "another") return { who: `${people(puts)} too`, what, struck: false };
  if (f.verb === "moment") return { who: people(puts), what: labelOf(sc, puts[0].type), struck: false };
  return { who: people(puts), what: labelOf(sc, puts[0].type), struck: false };
}
/** One the check didn't agree with, in a few words. */
export function keptOf(f: Pick<FixView, "verb" | "about" | "takes" | "puts" | "done" | "state" | "sure">, sc: ScoreIt, call: Call): string {
  if (!f.sure) return "Couldn’t tell";
  if (f.verb === "check") return "It checks out";
  const who = (list: FixChange[]) => whoOf(named(list, sc)[0]?.units ?? [], call, 3);
  if (f.verb === "person") return `It was ${who(f.takes)}`;
  if (f.takes.length) return "It happened";
  return `Not ${who(f.puts)}`;
}

const peopleOf = (f: FixView) => new Set([...f.about.names, ...f.takes.map((c) => c.name), ...f.puts.map((c) => c.name)]);
/** Worth saying on the page: being checked, or settled in the last days. */
export const isNews = (f: FixView) => f.state === "checking" || (f.fresh && (f.state === "fixed" || f.state === "kept"));
/** The newest fix about a moment. */
export const newsOf = (fixes: FixView[], mo: Moment) =>
  fixes.filter((f) => f.ep === mo.ep && isNews(f) && ((f.about.type === mo.type && mo.units.some((u) => u.people.some((n) => peopleOf(f).has(n)))) || f.puts.some((p) => p.type === mo.type && mo.units.some((u) => u.people.includes(p.name))))).at(-1);
/** The newest fix about someone's night. */
export const newsFor = (fixes: FixView[], ep: number, name: string) => fixes.filter((f) => f.ep === ep && isNews(f) && [...f.takes, ...f.puts].some((c) => c.name === name)).at(-1);

/** Whose place it changes: yours in words, the rest as how many. */
export function placeWords(w: Outcome): string {
  if (!w.places.length) return "No places change";
  const you = w.places.filter((p) => p.you);
  const rest = w.places.length - you.length;
  const by = new Map<string, string[]>();
  for (const p of you) by.set(placeStep([p.from, p.to]), [...(by.get(placeStep([p.from, p.to])) ?? []), p.game]);
  const change = `${rest} ${you.length ? "more " : ""}${rest === 1 ? "place changes" : "places change"}`;
  return [...[...by].map(([k, games]) => `You ${k} in ${listed(games)}`), ...(rest ? [you.length ? change : `${change}, not yours`] : [])].join(". ");
}
/** What a settled fix moved, in a line: "You −1 in Best Ball Bash, and 2 others change · no places change". `first`: a person's own name for them. */
export function movedWords(w: Outcome | null, first: (name: string) => string): string {
  if (!w) return "";
  const lines = w.games.flatMap((g) => g.players.map((p) => ({ who: p.you ? "You" : first(p.name), d: p.delta, game: g.name })));
  const lead = lines.find((l) => l.who === "You") ?? lines[0];
  if (!lead) return w.places.length ? placeWords(w) : "No game changes";
  const others = new Set(lines.filter((l) => l.who !== lead.who).map((l) => l.who)).size;
  return `${lead.who} ${signed(lead.d)} in ${lead.game}${others ? `, and ${others} ${others === 1 ? "other changes" : "others change"}` : ""} · ${w.places.length ? (w.places.length === 1 ? "a place changes" : `${w.places.length} places change`) : "no places change"}`;
}

/** Whether a correction in a game's changes is one of these fixes' own (each is said once). */
export const fixedBy = (fixes: FixView[], c: { decisionId: string; name: string; label: string }, sc: ScoreIt) =>
  fixes.some((f) => f.state === "fixed" && !!f.done && (f.done.takes.some((t) => t.id === c.decisionId) || f.done.puts.some((p) => sameChange(p, { name: c.name, type: p.type }) && labelOf(sc, p.type) === c.label)));

// ---------- landing (landing.ts) ----------

export interface Known {
  /** Fixed, and said so. */
  said: string[];
  /** Seen being checked: until its word turns, it still says that. One that lands with no check (by hand) says nothing till then. */
  checked: string[];
}
/** The fixes as the page says them: one just fixed still reads as it did until its numbers have moved. Pure (tests/episode-moments.test.js). */
export function saidOf(fixes: FixView[], known: Known): FixView[] {
  return fixes.flatMap((f) => (f.state !== "fixed" || known.said.includes(f.id) ? [f] : known.checked.includes(f.id) ? [{ ...f, state: "checking" as const, asking: true, moved: null }] : []));
}
/** What's known once these fixes are in. The first read is all old news. Pure. */
export function knownOf(fixes: FixView[], known: Known | null): Known {
  const ids = (state: FixView["state"]) => fixes.filter((f) => f.state === state).map((f) => f.id);
  const fixed = ids("fixed");
  if (!known) return { said: fixed, checked: ids("checking") };
  const said = known.said.filter((id) => fixed.includes(id));
  const checked = [...new Set([...known.checked, ...ids("checking")])];
  return said.length === known.said.length && checked.length === known.checked.length ? known : { said, checked };
}

/** The faces in the order they were in, while a night changes under a fix: the card you're watching never jumps as its number rolls. A night
 *  that's mostly new (the final results came in) is ordered afresh. Pure (tests/episode-moments.test.js). */
export function heldOrder(was: string[], now: string[]): string[] {
  const kept = was.filter((n) => now.includes(n));
  const more = now.filter((n) => !was.includes(n));
  return was.length - kept.length + more.length > 2 ? now : [...kept, ...more];
}
