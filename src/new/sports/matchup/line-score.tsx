"use client";

import type { MatchupTeam } from "../../data";
import { TeamMark } from "../parts";

// The line score (the user's reference, 2026-12-18; theScore and ESPN put it right under the score): each team's points by quarter,
// a quarter still to play as a dash, overtime as OT, the total last in full ink for the winner. A result: never drawn while held.
// Quiet beside the stats panel's bars (PFD R2: the bars are the mass the eye lands on): played figures at 70% ink, the total the one
// full-ink pair. `total` false: no total, where the score stands right over it (the watch along's end strip: lane 6 part 64).

export function LineScore({ league, sides, periods = 4, final, total = true }: { league: string; sides: [MatchupTeam, MatchupTeam]; periods?: number; final: boolean; total?: boolean }) {
  const played = Math.max(...sides.map((s) => s.lines.length));
  const cols = Math.max(periods, played);
  const head = Array.from({ length: cols }, (_, i) => (i < periods ? String(i + 1) : cols - periods > 1 ? `OT${i - periods + 1}` : "OT"));
  const lead = final ? sides.find((s) => s.winner)?.id ?? null : null;
  return (
    <table data-line-score className="w-full table-fixed border-collapse text-center">
      <caption className="sr-only">Points by period</caption>
      <thead>
        <tr className="text-detail text-muted-foreground">
          <th scope="col" className="w-[52px] pb-1 text-left font-normal">
            <span className="sr-only">Team</span>
          </th>
          {head.map((h) => (
            <th key={h} scope="col" className="pb-1 font-normal">
              {h}
            </th>
          ))}
          {total && (
            <th scope="col" className="w-[44px] pb-1 font-normal">
              T
            </th>
          )}
        </tr>
      </thead>
      <tbody>
        {sides.map((s) => (
          <tr key={s.id} className="h-[34px] border-t border-border">
            <th scope="row" className="py-0 text-left">
              <span className="inline-flex items-center gap-1.5">
                <TeamMark abbr={s.abbreviation} color={s.color} alt={s.alt} size="xs" team={`team:${league}:${s.id}`} />
                <span className="sr-only">{s.name}</span>
              </span>
            </th>
            {head.map((h, i) => (
              <td key={h} className={`type-num py-0 text-num-row tabular-nums ${i < s.lines.length ? "text-foreground/70" : "text-muted-foreground/60"}`}>
                {i < s.lines.length ? s.lines[i] : "–"}
              </td>
            ))}
            {total && <td className={`type-num py-0 text-num tabular-nums ${lead && lead !== s.id ? "text-muted-foreground" : "text-foreground"}`}>{s.score ?? 0}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
