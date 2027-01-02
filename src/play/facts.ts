// One game as the page has it (docs/PLAN-guests.md, slice 1): its plays, its two sides, who's who and the book's line, read by the app's own
// reader for its sport (sports.ts) from ESPN's summary, and what the picker is given from them (call-prompt.ts PromptIn). Pure.
import { facing } from "../lib/team-look/colours";
import type { PromptIn } from "../lib/sports/call-prompt";
import type { LiveGame } from "../lib/sports/live";
import { edgeOf, readOdds, type EspnOdds } from "../lib/sports/matchup";
import { readsSeasons } from "../lib/sports/pace-breaks";
import type { GameInjury } from "../lib/sports/live-status";
import type { ProjectedPlayer } from "../lib/sports/projections";
import type { EspnSummary, Play } from "../lib/sports/sport";
import type { Side } from "../new/sports/live-strip";
import { NFL, sportOf } from "./sports";

export type Person = { id: string; name: string; team: string; position: string | null };

export interface Facts {
  event: string;
  /** Whose game it is: "football/nfl". */
  league: string;
  /** Kickoff (ms). */
  starts: number | null;
  /** Away first. */
  sides: Side[];
  /** The plays there are, in order, without the final's correction. */
  plays: Play[];
  people: Record<string, Person>;
  injuries: GameInjury[];
  /** The book's total before it began, and the home side's margin (3.5: favoured by it). */
  total: number | null;
  homeBy: number | null;
  /** How much likelier the home side was to win, by the book's money (matchup.ts edgeOf), where it says. */
  edge?: number | null;
  /** On now: when the answer it's from was asked for (live.ts Poller.freshAt). */
  freshAt?: number | null;
}

type Header = { header?: { competitions?: { date?: string; competitors?: { homeAway?: string; team?: { id?: string | number; displayName?: string; name?: string; shortDisplayName?: string; abbreviation?: string; color?: string; alternateColor?: string } }[] }[] } };

/** The two sides as the field and the marks draw them, in the colours they face each other in. */
export function sidesOf(summary: unknown): Side[] {
  const two = (summary as Header)?.header?.competitions?.[0]?.competitors ?? [];
  const sides = ["away", "home"].flatMap((k): Side[] => {
    const t = two.find((c) => c.homeAway === k)?.team;
    if (!t?.id) return [];
    const name = t.displayName ?? "";
    return [{ id: String(t.id), name, short: t.name ?? t.shortDisplayName ?? name.split(" ").at(-1) ?? "", abbr: t.abbreviation ?? null, color: t.color ?? null, alt: t.alternateColor ?? null, home: k === "home" }];
  });
  return sides.length === 2 ? facing(sides[0], sides[1]) : sides;
}

/** A game that's over, whole. Its injury report is left out: it's as of today, and would keep someone hurt since from being asked about. */
export function factsOf(event: string, summary: unknown, league = NFL): Facts | null {
  const s = summary as EspnSummary & Header & { pickcenter?: (EspnOdds & { overUnder?: number; spread?: number })[] };
  const sport = sportOf(league);
  const sides = sidesOf(s);
  const box = sport?.readBox(s);
  const plays = sport?.timeline(s).filter((p) => !p.final) ?? [];
  if (sides.length !== 2 || !box || !plays.length) return null;
  const book = s.pickcenter?.[0];
  const people = Object.fromEntries(Object.values(box.people).map((p) => [p.id, { id: p.id, name: p.name, team: p.team, position: p.position, ...(p.number && { number: p.number }) }]));
  return { event, league, starts: Date.parse(s.header?.competitions?.[0]?.date ?? "") || null, sides, plays, people, injuries: [], total: book?.overUnder ?? null, homeBy: book?.spread != null ? -book.spread : null, edge: edgeOf(readOdds(book)?.money ?? null) };
}

/** A game that's on, as its poller has it (live.ts). */
export function factsNow(g: LiveGame, sides: Side[], league = NFL): Facts {
  const book = g.lineAtStart ?? g.line;
  return { event: g.event, league, starts: typeof g.startsAt === "number" ? g.startsAt : null, sides, plays: g.plays.filter((p) => !p.final), people: g.people as Record<string, Person>, injuries: g.injuries, total: book?.overUnder ?? null, homeBy: book?.spread != null ? -book.spread : null, edge: edgeOf(book?.money ?? null), freshAt: g.freshAt };
}

/** What the picker reads, up to some of the plays. `calls`: the question you walked in on, which quiets the next ones as a person's does. */
export const inputOf = (f: Facts, plays: Play[], averages: ProjectedPlayer[], calls: PromptIn["calls"]): PromptIn => ({
  league: f.league,
  plays,
  starts: f.starts,
  sides: f.sides.map((s) => ({ id: s.id, short: s.short, abbr: s.abbr })),
  total: f.total,
  homeBy: f.homeBy,
  edge: f.edge ?? null,
  projections: averages,
  ...(readsSeasons(f.league) && { averages: Object.fromEntries(averages.flatMap((p) => (p.id && p.makes ? [[p.id, p.makes]] : []))) }),
  people: Object.values(f.people),
  injuries: f.injuries,
  calls,
});
