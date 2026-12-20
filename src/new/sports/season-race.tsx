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
  const r = seasonRaceOf({ episodes: wg.plays.episodes, rows: wg.plays.rows, table: wg.table, you: wg.you?.playerId ?? null });
  if (!r) return null;
  return (
    <div data-season-race className="-mt-2 mb-4" style={{ ["--race-ground" as string]: "var(--card)" }}>
      <RaceChart race={r.race} caption={r.h2h ? "Wins, week by week" : r.race.lines.length === 1 ? "Your points, week by week" : "Points, week by week"} unit={r.h2h ? "Wins" : "Points"} top={r.top} xLabels={r.labels} lit={lit} onLit={setLit} />
    </div>
  );
}
