"use client";

// A sports season's race week by week (lane 6 part 2, docs/design-round/l6-graph-shape.md): the Season league, Best Ball, categories
// by points: each seat's running total of points; head to head: running wins (a tie a half), since wins decide its standings. Only the
// weeks the viewer has shown (the game view's `plays.episodes` are "as far as you've seen"); from the 2nd week on. Tapping a face at a
// line's end lights it (the season's rows live in the grid below, which opens the person).
import { useState } from "react";
import type { GameView } from "@/lib/game/game-view";
import { seasonRaceOf } from "@/lib/sports/race";
import { RaceChart } from "./race-chart";

export function SeasonRace({ wg }: { wg: GameView }) {
  const [lit, setLit] = useState<string | null>(null);
  // Head to head plots wins (they decide its standings); Points shows points for, its tie-break (the main session, part 3).
  const [points, setPoints] = useState(false);
  const r = seasonRaceOf({ episodes: wg.plays.episodes, rows: wg.plays.rows, table: wg.table, you: wg.you?.playerId ?? null, points });
  if (!r) return null;
  const byWins = r.h2h && !points;
  return (
    <div data-season-race className="relative -mt-2 mb-4" style={{ ["--race-ground" as string]: "var(--card)" }}>
      {r.h2h && (
        <div role="group" aria-label="Plot" className="absolute -top-1 right-0 z-10 flex rounded-[3px] bg-background/60 p-0.5" data-race-by>
          {(["Wins", "Points"] as const).map((k) => {
            const on = (k === "Points") === points;
            return (
              <button key={k} type="button" aria-pressed={on} onClick={() => setPoints(k === "Points")} className={`nd-press min-h-8 rounded-[2px] px-2.5 text-[12px] font-semibold ${on ? "bg-secondary text-foreground" : "text-muted-foreground"}`}>
                {k}
              </button>
            );
          })}
        </div>
      )}
      <RaceChart race={r.race} caption={byWins ? "Wins, week by week" : r.race.lines.length === 1 ? "Your points, week by week" : "Points, week by week"} unit={byWins ? "Wins" : "Points"} top={r.top} xLabels={r.labels} lit={lit} onLit={setLit} />
    </div>
  );
}
