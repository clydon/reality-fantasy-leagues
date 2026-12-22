"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import type { MatchupGame, PickMatchup } from "../../data";
import { StatsPanel, type PanelTeam } from "../stats-panel";
import { Leaders } from "./leaders";
import type { Moment } from "./model";
import { onPace, playedFromDetail, type GameProjection } from "@/lib/sports/game-line";
import { seasonRows } from "@/lib/sports/season-averages";
import { scoreWord } from "@/lib/sports/make-game";

// The matchup screen's numbers (docs/design-round/stats-panel-intent.md): the shared stats panel (../stats-panel.tsx) fed from the game's
// read (its box, line score, the predictor) and the matchup read (each side's season a game and roster), with the line's projection;
// then the game's leaders as their own section once it's begun. Before kickoff the season stands in the game's place; held, the panel
// draws only the forecast and the hold. The matchup never runs your own clock: behind on it, it's held and Watch along has your moment's.

/** A section's More: its rows open in place, under it, the same page (no sheet over a page). */
function More({ label, children }: { label: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      {open && <div className="motion-safe:animate-[nd-fade-in_200ms_cubic-bezier(.16,1,.3,1)_both]">{children}</div>}
      <button type="button" data-matchup-more={label} aria-expanded={open} onClick={() => setOpen((x) => !x)} className="nd-press flex h-11 w-full items-center justify-center gap-1 text-body-small font-semibold">
        {open ? "Fewer" : label}
        <ChevronDown className={`size-4 transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
    </div>
  );
}

/** The game's teams as the panel draws them. */
export const panelTeams = (g: MatchupGame): [PanelTeam, PanelTeam] =>
  g.sides.map((s) => ({ id: s.id, name: s.full || s.name, short: s.name, abbreviation: s.abbreviation, color: s.color, score: s.score, lines: s.lines, winner: s.winner })) as [PanelTeam, PanelTeam];

export function MatchupStats({ g, m, p, league, moment, held, recordsHeld, onShowRecords, showing, yours }: { g: MatchupGame; m: PickMatchup | null; p: GameProjection | null; league: string; moment: Moment; held: boolean; recordsHeld: boolean; onShowRecords: () => void; showing: boolean; yours: string | null }) {
  const when = moment === "live" ? "live" : moment === "final" ? "final" : "pre";
  const season = m ? seasonRows(league, m.sides[0].season, m.sides[1].season) : [];
  // A sport whose season the provider doesn't keep: points scored and allowed a game from the schedules (every sport has them), in
  // the sport's own word (hockey's "Goals a game": the NHL live test).
  const fallback =
    when === "pre" && !season.length && m?.sides[0].points && m.sides[1].points
      ? [{ key: "points", label: `${scoreWord(league).replace(/^./, (c) => c.toUpperCase())} a game`, group: "lead" as const, shown: [m.sides[0].points.scored.toFixed(1), m.sides[1].points.scored.toFixed(1)] as [string, string], value: [m.sides[0].points.scored, m.sides[1].points.scored] as [number, number], lower: false }]
      : [];
  const played = when === "live" ? playedFromDetail(league, g.detail) : null;
  const pace: [number, number] | null = p?.score && played !== null && g.sides.every((s) => s.score != null) ? [onPace(p.score[0], g.sides[0].score ?? 0, played), onPace(p.score[1], g.sides[1].score ?? 0, played)] : null;
  const begun = when !== "pre";
  const leaders =
    begun && !held && g.leaders.length > 0 ? (
      when === "final" ? (
        <div className="mt-6 px-4">
          <More label="Game leaders">
            <Leaders rows={g.leaders} />
          </More>
        </div>
      ) : (
        <div className="mt-8 px-4">
          <h2 className="type-caption text-[19px]">Leaders so far</h2>
          <Leaders rows={g.leaders} />
        </div>
      )
    ) : null;
  // Before kickoff the chance, the projection and the season all come with the matchup read: until it's in, a wordless place the panel's
  // size (the slow filmstrip's rule: ESPN's predictor shown first would change to the line's chance when it lands).
  if (!begun && !m && !recordsHeld) return <div aria-busy data-stats-wait className="mx-4 mt-5 h-[300px] animate-pulse rounded-[4px] bg-secondary motion-reduce:animate-none" />;
  return (
    <>
      <div className={begun ? "mt-8" : "mt-5"}>
        <StatsPanel
          league={league}
          moment={when}
          held={held ? "after" : recordsHeld ? "records" : null}
          sides={panelTeams(g)}
          chance={p?.chance ?? g.predictor}
          projected={p?.score ?? null}
          pace={pace}
          rows={begun ? g.stats : season.length ? season : fallback}
          season={season}
          rosters={m ? [m.sides[0], m.sides[1]] : null}
          yours={yours}
          onShow={onShowRecords}
          showing={showing}
          title={begun ? "Team stats" : undefined}
        />
      </div>
      {leaders}
    </>
  );
}

/** The last play while it's on (the screen puts it straight under Watch along, before the panel: Intent's order). */
export function LastPlay({ g }: { g: MatchupGame }) {
  if (!g.live?.play) return null;
  return (
    <p data-matchup-last-play className="mx-4 mt-6 rounded-[4px] bg-secondary px-3 py-2.5 text-body-small">
      <span className="text-muted-foreground">{g.live.down ? `${g.live.down} · ` : ""}Last play </span>
      <b className="font-semibold">{g.live.play}</b>
    </p>
  );
}
