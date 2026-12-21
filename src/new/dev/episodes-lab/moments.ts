// The Episodes lab's one reading of an episode (docs/design-round/episodes-intent.md, "The moment"): the results as they're stored (a
// person each) into moments as a person says them (a tribe's win once, two winners of one thing as two), under the show's own parts in
// the order its rulebook runs them. Pure. Development only.
import { stagesOf } from "@/lib/game/score-stages";
import type { Entry } from "@/lib/game/formats/rulebook-entry";
import type { ScoreIt } from "../../data";
import { entriesOf } from "../../show/live-view";
import type { Change, Fact, LabGame, SeasonRecord } from "./read";

/** Who, as one thing to tap: a person, or a whole tribe. */
export interface Unit {
  name: string;
  group: boolean;
  people: string[];
}
export interface Moment {
  key: string;
  ep: number;
  /** The event's id, "out:<method>" for a way out, "group:<name>" for a new tribe. */
  type: string;
  kind: "event" | "elimination" | "group";
  label: string;
  units: Unit[];
  part: string;
  /** Folded into its part's quiet line (PFD R1): four or more did it, or it's how the vote fell, or it's worth nothing and happens most
   *  weeks. Never the part's own result. */
  minor: boolean;
  sources: { name: string; url: string }[];
}
export interface Part {
  id: string;
  name: string;
  moments: Moment[];
  /** The part's own result has nobody in it: a gap to fill. */
  gap: { type: string; label: string } | null;
}

const SITES: Record<string, string> = {
  "ew.com": "Entertainment Weekly", "tvline.com": "TVLine", "paramountplus.com": "Paramount+", "paramountpressexpress.com": "CBS Press", "insidesurvivor.com": "Inside Survivor",
  "vulture.com": "Vulture", "tvinsider.com": "TV Insider", "parade.com": "Parade", "reddit.com": "Reddit", "truedorktimes.com": "True Dork Times", "survivortribes.com": "Survivor Tribes",
  "survivorcastaways.com": "Survivor Castaways", "survivingtribal.com": "Surviving Tribal", "dknetwork.draftkings.com": "DraftKings", "realityblurred.com": "Reality Blurred", "aol.com": "AOL",
  "northjersey.com": "NorthJersey", "soapcentral.com": "Soap Central", "survivor.fandom.com": "Survivor Wiki", "thetraitors.fandom.com": "Traitors Wiki", "en.wikipedia.org": "Wikipedia", "mortystv.com": "Morty's TV",
  "youtube.com": "YouTube", "tvmaze.com": "TVmaze", "peacocktv.com": "Peacock", "bravotv.com": "Bravo", "eonline.com": "E! News", "people.com": "People", "goldderby.com": "Gold Derby",
};
/** A page by its site's name ("TVLine"), each site once. */
export function pagesOf(urls: string[]): { name: string; url: string }[] {
  const out = new Map<string, { name: string; url: string }>();
  for (const url of urls) {
    try {
      const host = new URL(url).hostname.replace(/^www\./, "");
      const name = SITES[host] ?? host;
      if (!out.has(name)) out.set(name, { name, url });
    } catch {}
  }
  const known = Object.values(SITES);
  return [...out.values()].sort((a, b) => (known.indexOf(a.name) + 99) % 99 - ((known.indexOf(b.name) + 99) % 99));
}
/** "Jelly", "Jelly and Devin", "Abbey, Jay and Wyatt", "Devin, Jelly and 3 more" (never "and 1 more": the name fits as well). */
export const listed = (xs: string[], max = 2) => (xs.length < 2 ? xs.join("") : xs.length <= max + 1 ? `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}` : `${xs.slice(0, max).join(", ")} and ${xs.length - max} more`);
export const nth = (n: number) => `${n}${["th", "st", "nd", "rd"][(n % 100 > 10 && n % 100 < 14) || n % 10 > 3 ? 0 : n % 10]}`;
const words = (id: string) => id.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase()).replace(/ (\w)/g, (_, c: string) => ` ${c.toLowerCase()}`);

/** "Carter", "Toka and Dina", "Devin, Jelly and 3 more". */
export const whoOf = (units: Unit[], call: Call, max = 2) => listed(units.map((u) => (u.group ? u.name : call(u.name))), max);
/** What the season calls someone ("Kilby"): Tonight's own rule (tonight/data.ts calledBy), so a person has one name on every screen. */
export type Call = (name: string) => string;

/** The people of a moment as units: each tribe that has it once (three in four of its members, less whoever sat out: someone who quit or
 *  changed tribes that night isn't in its win), then everyone else by name. */
export function unitsOf(people: string[], sc: ScoreIt, satOut: Set<string>): Unit[] {
  const left = new Set(people);
  const out: Unit[] = [];
  for (const g of sc.groups) {
    const all = sc.cast.filter((c) => c.group === g.name).map((c) => c.name);
    const has = all.filter((n) => left.has(n));
    const could = all.filter((n) => left.has(n) || !satOut.has(n)).length;
    if (has.length > 1 && has.length >= could * 0.75) {
      out.push({ name: g.name, group: true, people: has });
      has.forEach((n) => left.delete(n));
    }
  }
  return [...out, ...people.filter((n) => left.has(n)).map((n) => ({ name: n, group: false, people: [n] }))];
}

/** A part by the show's own name for it: "Reward", "Immunity", "Tribal Council", "Round Table". */
export const partName = (seg: string) => seg.replace(/\s+(challenge|competition|ceremony)$/i, "");

/** An event by its id: its name as the show says it, the part it belongs to, its entry. */
export function eventOf(sc: ScoreIt, type: string): { label: string; part: { id: string; name: string } | null; entry: Entry | null; outcome: boolean; full: string } {
  const stages = stagesOf(sc);
  for (const { entry, seg } of entriesOf(sc).values()) {
    const moment = entry.moments.find((m) => (sc.events[m] ?? m) === type);
    if (!moment) continue;
    const stage = seg ? stages.find((s) => s.id === seg.id) : null;
    const label = sc.labels[moment] ?? entry.label;
    const won = !!stage && /^(\w+\s+)?won\b/i.test(label);
    return { label: won ? `Won ${stage!.name}` : label, part: stage ? { id: stage.id, name: partName(stage.segName) } : null, entry, outcome: won, full: label };
  }
  const label = sc.labels[type] ?? words(type);
  return { label, part: null, entry: null, outcome: false, full: label };
}

/** An episode's record: its parts in the show's order, then whatever happened along the way. */
export function partsOf(facts: Fact[], ep: number, sc: ScoreIt, game?: LabGame, turn?: string | null): Part[] {
  const here = facts.filter((f) => f.ep === ep);
  const satOut = new Set(here.filter((f) => /satout/i.test(f.type)).map((f) => f.name));
  const stages = stagesOf(sc);
  const parts = new Map<string, Part>(stages.map((s) => [s.id, { id: s.id, name: partName(s.segName), moments: [], gap: null }]));
  // Everyone who left, however they left, in one place at the top (the check: a quit sat under the vote counts).
  const left: Part = { id: "left", name: here.some((f) => f.kind === "elimination" && WON.test(f.method ?? "")) ? "How it ended" : "Who left", moments: [], gap: null };
  const moved: Part = { id: "moved", name: turn ?? "Moved", moments: [], gap: null };
  const along: Part = { id: "along", name: stages.length ? "Along the way" : "What happened", moments: [], gap: null };
  const add = (partId: string | null, m: Omit<Moment, "part">) => {
    const p = partId === "left" ? left : partId === "moved" ? moved : (partId && parts.get(partId)) || along;
    p.moments.push({ ...m, part: p.id });
  };
  const outs = here.filter((f) => f.kind === "elimination");
  for (const f of outs) {
    const way = Object.values(sc.labels).find((l) => l.toLowerCase() === (f.method ?? "").toLowerCase());
    add("left", { key: `${ep}:out:${f.name}`, ep, type: `out:${f.method ?? ""}`, kind: "elimination", label: way ?? f.method ?? "Out", units: [{ name: f.name, group: false, people: [f.name] }], minor: false, sources: pagesOf(f.sources) });
  }
  // Whoever changed tribes: a moment a new tribe, its people in it.
  const joined = new Map<string, Fact[]>();
  for (const f of here) if (f.kind === "group" && f.method) joined.set(f.method, [...(joined.get(f.method) ?? []), f]);
  for (const [g, fs] of joined) add("moved", { key: `${ep}:group:${g}`, ep, type: `group:${g}`, kind: "group", label: `Joined ${g}`, units: fs.map((f) => ({ name: f.name, group: false, people: [f.name] })), minor: false, sources: pagesOf(fs.flatMap((f) => f.sources)) });
  // How many episodes each kind has happened in: what's worth nothing and happens most weeks isn't news (a mutiny is).
  const weeks = new Map<string, Set<number>>();
  for (const f of facts) if (f.kind === "event") weeks.set(f.type, (weeks.get(f.type) ?? new Set()).add(f.ep));
  const usual = (type: string) => (weeks.get(type)?.size ?? 0) * 3 >= new Set(facts.map((f) => f.ep)).size;
  const by = new Map<string, Fact[]>();
  for (const f of here) if (f.kind === "event" && f.type) by.set(f.type, [...(by.get(f.type) ?? []), f]);
  const outcomes = [...by.keys()].map((t) => eventOf(sc, t)).filter((e) => e.outcome).map((e) => e.part?.id);
  for (const [type, fs] of by) {
    const e = eventOf(sc, type);
    // Two kinds of winning in one part (a Mission won together, and alone): each by its whole name.
    const twoKinds = e.outcome && outcomes.filter((id) => id === e.part?.id).length > 1;
    const people = [...new Set(fs.map((f) => f.name))];
    const base = { ep, type, kind: "event" as const, label: twoKinds ? e.full : e.label };
    // Two winners of a thing one person wins (the finale's two immunities): two moments, never one overwriting the other.
    if (e.outcome && !twoKinds && !sc.groups.length && people.length > 1 && people.length < 4 && e.entry?.type !== "any" && /^individual|^won|Won$|Immunity$/.test(type) && !/^tribe|Group/i.test(type)) {
      people.forEach((n, i) => add(e.part?.id ?? null, { ...base, label: e.label.replace(/^Won /, `Won the ${nth(i + 1)} `), key: `${ep}:${type}:${n}`, units: [{ name: n, group: false, people: [n] }], minor: false, sources: pagesOf(fs.filter((f) => f.name === n).flatMap((f) => f.sources)) }));
      continue;
    }
    const zero = !!game && !(game.points[ep] ?? []).some(([, t, p]) => t === type && p);
    const units = unitsOf(people, sc, satOut);
    add(e.part?.id ?? null, { ...base, key: units.length === 1 && !units[0].group ? `${ep}:${type}:${units[0].name}` : `${ep}:${type}`, units, minor: !e.outcome && (people.length > 3 || e.entry?.type === "votes" || (zero && usual(type))), sources: pagesOf(fs.flatMap((f) => f.sources)) });
  }
  for (const s of stages) {
    const p = parts.get(s.id)!;
    // The part's own result first, then the fewest people first.
    p.moments.sort((a, b) => Number(eventOf(sc, b.type).outcome) - Number(eventOf(sc, a.type).outcome) || Number(a.minor) - Number(b.minor));
    const has = p.moments.some((m) => eventOf(sc, m.type).outcome);
    if (!has && s.outcome && !s.outcome.wayOut?.length && s.outcome.moments[0]) p.gap = { type: sc.events[s.outcome.moments[0]] ?? s.outcome.moments[0], label: s.name };
  }
  const top = (m: Moment) => Math.abs((game?.points[ep] ?? []).find(([n, t]) => t === m.type && m.units[0].people.includes(n))?.[2] ?? 0);
  along.moments.sort((a, b) => Number(a.minor) - Number(b.minor) || top(b) - top(a) || a.units.length - b.units.length);
  left.moments.sort((a, b) => Number(ended(b)) - Number(ended(a)) || Number(/final/i.test(b.label)) - Number(/final/i.test(a.label)));
  // A part with nothing in it after the ones with something (a short phone's first view shows a winner, never a gap).
  const run = [...parts.values()];
  return [left, moved, ...run.filter((p) => p.moments.length), ...run.filter((p) => !p.moments.length), along].filter((p) => p.moments.length || p.gap);
}

/** The one who won the season. */
const WON = /sole survivor|winner|^won/i;
export const ended = (m: Moment) => m.kind === "elimination" && WON.test(m.label);
/** They reached the end without winning it: not someone sent home. */
export const finalist = (m: Moment) => m.kind === "elimination" && /final tribal|jury|runner|finalist/i.test(m.label);
/** What a person scored in a game that night: every line of theirs, and the total. */
export const linesOf = (g: LabGame | undefined, ep: number, name: string) => (g?.points[ep] ?? []).filter(([n]) => n === name);
export const nightOf = (g: LabGame | undefined, ep: number, name: string) => sum(linesOf(g, ep, name).map(([, , p]) => p));
export const sum = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) * 100) / 100;
export const startedBy = (g: LabGame | undefined, ep: number, seat = 0) => (g ? (g.lineups[ep]?.[g.seats[seat].id] ?? []) : []);

/** What a moment paid you in your game: its points for everyone in it you started that night. */
export function paidOf(m: Moment, g: LabGame | undefined, facts: Fact[]): number {
  const mine = new Set(startedBy(g, m.ep));
  return g ? sum(m.units.flatMap((u) => u.people).filter((n) => mine.has(n)).flatMap((n) => pointsFor(m, g, n, facts))) : 0;
}
/** What a moment is worth in your game, to each person it names (they all score the same for the same moment). */
export function worthOf(m: Moment, g: LabGame | undefined, facts: Fact[]): number | null {
  const name = m.units[0]?.people[0];
  return g && name ? sum(pointsFor(m, g, name, facts)) : null;
}
/** What a moment is worth for one person (a way out's points: the lines no recorded event of theirs accounts for). */
export function pointsFor(m: Moment, g: LabGame, name: string, facts: Fact[]): number[] {
  const lines = linesOf(g, m.ep, name);
  if (m.kind !== "elimination") return lines.filter(([, t]) => t === m.type).map(([, , p]) => p);
  const own = new Set(facts.filter((f) => f.ep === m.ep && f.name === name && f.kind === "event").map((f) => f.type));
  return lines.filter(([, t]) => !own.has(t)).map(([, , p]) => p);
}
export const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n)}`;

/** A moment's stored results, as the what-if takes them. */
export const changesOf = (m: Moment, units = m.units): Change[] => units.flatMap((u) => u.people.map((name) => ({ name, type: m.type })));
export type { Change, Fact, LabGame, SeasonRecord };
