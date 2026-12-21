"use client";

// A sports season's race week by week (lane 6 part 2, docs/design-round/l6-graph-shape.md): the Season league, Best Ball, categories
// by points: each seat's running total of points; head to head: running wins (a tie a half), since wins decide its standings; ranked by
// categories, running categories won; roto, roto points; won by weeks won, weeks won (race.ts raceMeasure: what decides the winner). Only the
// weeks the viewer has shown (the game view's `plays.episodes` are "as far as you've seen"); from the 2nd week on. Tapping a face at a
// line's end lights it (the season's rows live in the grid below, which opens the person).
import { useState } from "react";
import type { GameView } from "@/lib/game/game-view";
import type { ShowWords } from "@/lib/game/show-words";
import { raceStep, raceWords, seasonRaceOf } from "@/lib/sports/race";
import { RaceChart } from "./race-chart";

export function SeasonRace({ wg, words }: { wg: GameView; words?: Pick<ShowWords, "episode" | "names"> }) {
  const [lit, setLit] = useState<string | null>(null);
  // Head to head plots wins (they decide its standings); Points shows points for, its tie-break (the main session, part 3).
  const [points, setPoints] = useState(false);
  // A tour's season is tournament by tournament (lane 6 part 25), never "week by week", each step its tournament ("TOUR"); a team's
  // games keep "Wk 3" (their names, "KC @ BUF", would crowd the axis).
  const per = raceStep(words?.episode);
  const r = seasonRaceOf({ episodes: wg.plays.episodes, rows: wg.plays.rows, table: wg.table, you: wg.you?.playerId ?? null, points, names: per === "week" ? null : (words?.names ?? null), cats: wg.categories ?? null, weeks: true });
  if (!r) return null;
  // Its measure is what decides it (race.ts raceMeasure): a categories season plots categories won, roto roto points; only a season
  // ranked by its record has the Wins | Points switch (lane 6 part 46).
  const said = raceWords(r.measure, per, r.race.lines.length === 1);
  const switches = r.h2h && (r.measure === "wins" || r.measure === "points");
  return (
    <div data-season-race className="-mt-2 mb-4" style={{ ["--race-ground" as string]: "var(--card)" }}>
      <RaceChart race={r.race} caption={said.caption} unit={said.unit} top={r.top} xLabels={r.labels} lit={lit} onLit={setLit} aside={switches ? (
        <div role="group" aria-label="Plot" className="flex rounded-[3px] bg-background/60 p-0.5" data-race-by>
          {(["Wins", "Points"] as const).map((k) => {
            const on = (k === "Points") === points;
            return (
              <button key={k} type="button" aria-pressed={on} onClick={() => setPoints(k === "Points")} className={`nd-press min-h-8 rounded-[2px] px-2.5 text-[12px] font-semibold ${on ? "bg-secondary text-foreground" : "text-muted-foreground"}`}>
                {k}
              </button>
            );
          })}
        </div>
      ) : null} />
    </div>
  );
}
