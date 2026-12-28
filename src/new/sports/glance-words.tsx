"use client";

import type { ReactNode } from "react";
import { PlaceChip } from "../ui/place-chip";
import { ShowButton, useNow } from "./scores";
import { useGlances, useResults } from "./results";
import { matchupWords, type SportGlance } from "@/lib/sports/game-glance";
import { teamKeyOf } from "@/lib/sports/team-badge";
import { TeamMark } from "./parts";
import { useLeaguesNow } from "../data";
import { leagueName } from "@/lib/sports/matchup";

// A sports game's glance on a row outside its league (Home's Games sheet: lane 6, docs/design-round/l6-glance-spec.md): its line in
// lib/sports/game-glance.ts's words ("Your pick: Eagles · game score hidden", "Tied 2nd · 1 point behind Jordan") and its chip once it
// says a place or a result ("2nd", "Right", "Won"), the way a show's row carries its fact and PlaceChip. Each asks its league's results
// (one read a league, shared by every row on it); until that's in, the row's own words stand.

/** `quiet`: under a head that says the scores are hidden, a row doesn't say it again (the check: "game score hidden" each). */
const hush = (line: string, quiet: boolean) => (quiet ? line.replace(/ · game score hidden$/, "") : line);

const sayChip = (chip: string) => /^(\d+(st|nd|rd|th)$|Tied|Won|Right|Wrong|Winning|Losing)/.test(chip);

export function SportGlanceLine({ league, leagueId, fallback, quiet = false }: { league: string; leagueId: string; fallback: ReactNode; quiet?: boolean }) {
  const now = useNow();
  const g = useGlances(league, useResults(league, null), now).get(leagueId);
  if (!g) return <>{fallback}</>;
  return <span className={`line-clamp-2 ${g.outcome === "right" || g.chip === "Won" ? "font-semibold text-foreground" : ""}`}>{hush(g.chip && sayChip(g.chip) ? g.fact : g.line, quiet)}</span>;
}

/** Several of your picks on one matchup, as one line ("5 picks · game score hidden", "3 of 5 right"). */
export function SportMatchupLine({ league, leagueIds, fallback, quiet = false }: { league: string; leagueIds: string[]; fallback: ReactNode; quiet?: boolean }) {
  const now = useNow();
  const res = useResults(league, null);
  const all = useGlances(league, res, now);
  const words = leagueIds.map((id) => all.get(id)).filter((g): g is SportGlance => !!g);
  // The matchup's one game final: a pick still to settle is "settling", never "to go" (lane 6 part 41).
  const events = res.seen.filter((s) => leagueIds.includes(s.r.leagueId)).flatMap((s) => s.r.events);
  const final = events.length > 0 && events.every((e) => !!res.byId.get(e)?.final);
  return words.length ? <span className="line-clamp-2">{hush(matchupWords(words, { final }), quiet)}</span> : <>{fallback}</>;
}

/**
 * A sports row's picture as its teams' logos (the couch's team pictures where it has them), never a stadium photo: one game's two
 * sides, away over home. A game over several (a week, a season) keeps its art until there's a league mark (BACKLOG 590).
 */
export function SportRowMarks({ league, leagueIds, fallback }: { league: string; leagueIds: string[]; fallback: ReactNode }) {
  const res = useResults(league, null);
  const seen = res.seen.filter((s) => leagueIds.includes(s.r.leagueId));
  const events = [...new Set(seen.flatMap((s) => s.r.events))];
  const one = events.length === 1 ? res.byId.get(events[0]) : null;
  // One game only: a week's two picked teams read as one game between them (the cold read), so a week keeps its art.
  const sides = one ? one.sides : [];
  if (!sides.length) return <>{fallback}</>;
  return (
    <span aria-hidden className="relative size-11 flex-none">
      {sides.slice(0, 2).map((s, i) => (
        <TeamMark key={s.id} abbr={s.abbreviation ?? s.short.slice(0, 3)} color={s.color} alt={s.alt} size="xs" team={teamKeyOf(league, s.id)} className={`!absolute ${sides.length === 1 ? "left-[9px] top-[9px]" : i === 0 ? "left-0 top-0" : "bottom-0 right-0"}`} />
      ))}
    </span>
  );
}

/** The begun games of these games held from you (a held row's, a block's), for Show. */
export function useHeldIds(league: string, leagueIds: string[]): { ids: string[]; ready: boolean; name: string | null } {
  const res = useResults(league, null);
  if (!res.ready) return { ids: [], ready: false, name: null };
  const ids = [...new Set(res.seen.filter((s) => leagueIds.includes(s.r.leagueId)).flatMap((s) => s.r.events))].filter((e) => res.heldOf(e));
  const g = ids.length === 1 ? res.byId.get(ids[0]) : null;
  const name = g && g.sides.length === 2 ? `${g.sides.find((s) => !s.home)?.short ?? g.sides[0].short} at ${g.sides.find((s) => s.home)?.short ?? g.sides[1].short}` : null;
  return { ids, ready: true, name };
}

/**
 * A held row's Show (lane 6, BACKLOG 590 (b); one form since part 5: scores.tsx ShowButton): every begun game of these games you're
 * holding, shown at once, asked first, Hide again after. `fallback`: the row's chevron, as its own way in, after the button or alone
 * when nothing is held. A button of its own, beside the row's link, never inside it. Until the results are in, the button's width is
 * kept (part 4's check: the chevron swapped for Show reflowed the row).
 */
export function HeldShow({ league, leagueIds, fallback = null }: { league: string; leagueIds: string[]; fallback?: ReactNode }) {
  const held = useHeldIds(league, leagueIds);
  if (!held.ids.length) return <>{fallback}</>;
  return (
    <>
      <ShowButton ids={held.ids} league={league} name={held.name} data={{ "data-held-show": leagueIds.join(",") }} />
      {fallback}
    </>
  );
}

/** Which of these rows (each a list of games) hold a begun game from you: a block with several shows them all from its head. */
export function useHeldRows(league: string | null, rows: string[][]): boolean[] {
  const res = useResults(league ?? "", null);
  if (!league || !res.ready) return rows.map(() => false);
  return rows.map((ids) => res.seen.some((s) => ids.includes(s.r.leagueId) && s.r.events.some((e) => res.heldOf(e))));
}

/**
 * A block's one Show when it holds several rows (part 4's check: Home's card was three Show buttons stacked, the loudest thing on
 * it): its league and "scores hidden", then Show all N (asked once, Hide again after). Its rows keep their chevrons.
 */
export function HeldHead({ league, leagueIds, className = "" }: { league: string; leagueIds: string[]; className?: string }) {
  const held = useHeldIds(league, leagueIds);
  // The league as its show is named ("NFL"), never the first show on it (a team's season).
  const label = useLeaguesNow([league])[0]?.data?.leagueName ?? leagueName(league);
  if (!held.ids.length) return null;
  return (
    <div data-held-head={league} className={`flex min-h-12 items-center gap-2 ${className}`}>
      <small className="min-w-0 flex-1 truncate text-detail text-muted-foreground">
        <b className="font-semibold text-foreground">{label}</b> · {held.ids.length === 1 ? "1 result hidden" : `${held.ids.length} results hidden`}
      </small>
      <ShowButton ids={held.ids} league={league} name={held.name} />
    </div>
  );
}

export function SportGlanceChip({ league, leagueId }: { league: string; leagueId: string }) {
  const now = useNow();
  const g = useGlances(league, useResults(league, null), now).get(leagueId);
  if (!g?.chip || !sayChip(g.chip)) return null;
  return <PlaceChip form={g.chip} tone={g.outcome === "right" || g.chip === "Won" ? "good" : "ink"} />;
}
