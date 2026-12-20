"use client";

import { useState, type ReactNode } from "react";
import { PlaceChip } from "../ui/place-chip";
import { showScores, useNow } from "./scores";
import { glancesOf, useResults } from "./results";
import { matchupWords, type SportGlance } from "@/lib/sports/game-glance";
import { teamKeyOf } from "@/lib/sports/team-badge";
import { TeamMark } from "./parts";

// A sports game's glance on a row outside its league (Home's Games sheet: lane 6, docs/design-round/l6-glance-spec.md): its line in
// lib/sports/game-glance.ts's words ("Your pick: Eagles · game score hidden", "Tied 2nd · 1 point behind Jordan") and its chip once it
// says a place or a result ("2nd", "Right", "Won"), the way a show's row carries its fact and PlaceChip. Each asks its league's results
// (one read a league, shared by every row on it); until that's in, the row's own words stand.

const sayChip = (chip: string) => /^(\d+(st|nd|rd|th)$|Tied|Won|Right|Wrong|Winning|Losing)/.test(chip);

export function SportGlanceLine({ league, leagueId, fallback }: { league: string; leagueId: string; fallback: ReactNode }) {
  const now = useNow();
  const g = glancesOf(useResults(league, null), now).get(leagueId);
  if (!g) return <>{fallback}</>;
  return <span className={`truncate ${g.outcome === "right" || g.chip === "Won" ? "font-semibold text-foreground" : ""}`}>{g.chip && sayChip(g.chip) ? g.fact : g.line}</span>;
}

/** Several of your picks on one matchup, as one line ("5 picks · game score hidden", "3 of 5 right"). */
export function SportMatchupLine({ league, leagueIds, fallback }: { league: string; leagueIds: string[]; fallback: ReactNode }) {
  const now = useNow();
  const all = glancesOf(useResults(league, null), now);
  const words = leagueIds.map((id) => all.get(id)).filter((g): g is SportGlance => !!g);
  return words.length ? <span className="truncate">{matchupWords(words)}</span> : <>{fallback}</>;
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
        <TeamMark key={s.id} abbr={s.abbreviation ?? s.short.slice(0, 3)} color={s.color} size="xs" team={teamKeyOf(league, s.id)} className={`!absolute ${sides.length === 1 ? "left-[9px] top-[9px]" : i === 0 ? "left-0 top-0" : "bottom-0 right-0"}`} />
      ))}
    </span>
  );
}

/**
 * A held row's Show (lane 6, BACKLOG 590 (b); the spec's "3 results hidden · Show"): every begun game of these games you're holding,
 * shown at once, asked first as the matchup's Show the score asks (scores.tsx showScores: a game at your own pace it would lock in).
 * `fallback`: the row's chevron, as its own way in, after the button or alone when nothing is held. A button of its own, beside the
 * row's link, never inside it.
 */
export function HeldShow({ league, leagueIds, fallback = null }: { league: string; leagueIds: string[]; fallback?: ReactNode }) {
  const res = useResults(league, null);
  const [busy, setBusy] = useState(false);
  if (!res.ready) return <>{fallback}</>;
  const ids = [...new Set(res.seen.filter((s) => leagueIds.includes(s.r.leagueId)).flatMap((s) => s.r.events))].filter((e) => res.heldOf(e));
  if (!ids.length) return <>{fallback}</>;
  // Says its outcome (part 4's check: a bare "Show" where the chevron was read as "open it"); the row's chevron stays after it.
  return (
    <>
    <button
      type="button"
      data-held-show={leagueIds.join(",")}
      disabled={busy}
      onClick={() => {
        setBusy(true);
        void showScores(ids, league).finally(() => setBusy(false));
      }}
      className="nd-press group inline-flex h-11 flex-none items-center disabled:opacity-60"
    >
      {/* A 44 px target, its outline 36 px: a row's small control, so the row's own line keeps its room. */}
      <span className="inline-flex h-9 items-center whitespace-nowrap rounded-[3px] px-2.5 text-[13.5px] font-bold outline-1 -outline-offset-1 outline-edge">{ids.length === 1 ? "Show score" : "Show results"}</span>
    </button>
    {fallback}
    </>
  );
}

export function SportGlanceChip({ league, leagueId }: { league: string; leagueId: string }) {
  const now = useNow();
  const g = glancesOf(useResults(league, null), now).get(leagueId);
  if (!g?.chip || !sayChip(g.chip)) return null;
  return <PlaceChip form={g.chip} tone={g.outcome === "right" || g.chip === "Won" ? "good" : "ink"} />;
}
