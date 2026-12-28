"use client";

import { useState } from "react";
import type { GameState, Play } from "@/lib/sports/sport";
import type { LiveGame } from "@/lib/sports/live";
import { lineFromMatchup, onPace, playedAt, playedFromDetail, projectionOf } from "@/lib/sports/game-line";
import { lineScoreOf, momentRows } from "@/lib/sports/moment-stats";
import { seasonRows } from "@/lib/sports/season-averages";
import { useMatchup, useMatchupGame } from "../data";
import { Leaders } from "./matchup/leaders";
import { panelTeams } from "./matchup/insight";
import { useHideSports } from "./scores";
import { StatsPanel, type PanelTeam } from "./stats-panel";
import type { Side } from "./live-strip";

// The watch along's Stats tab (docs/design-round/stats-panel-intent.md, section 6): the shared stats panel at your own moment. Live, or
// once your clock has reached the end, the game's own read (its box, as the matchup screen draws it). Behind live, only what the plays
// you've reached count (moment-stats.ts: the players' lines summed by team, the line score from the plays' running score), the box-only
// rows left for the end, and the projected final from where you are. Before kickoff, the game's numbers going in. Nothing past your moment.

export function WatchStats({ league, event, sides, game, st, seen, live, atEnd, fold, yours = null }: { league: string; event: string; sides: Side[]; game: LiveGame; st: GameState; seen: Play[]; live: boolean; atEnd: boolean; fold: [boolean, (open: boolean) => void]; yours?: string | null }) {
  const [a, h] = sides;
  const box = useMatchupGame(league, event).data?.game ?? null;
  const mq = useMatchup(league, event, a?.id ?? "", h?.id ?? "", !!a && !!h).data ?? null;
  // Going in, all it has is each team's season, which is made of results: held where the league's are, with the one Show, as on the matchup's own page
  // (matchup/screen.tsx recordsHeld).
  const hides = useHideSports(league);
  const [shown, setShown] = useState(false);
  if (!a || !h) return null;
  const projection = projectionOf(league, lineFromMatchup(mq?.line, a.id, h.id));
  const season = mq ? seasonRows(league, mq.sides[0].season, mq.sides[1].season) : [];
  const rosters: [NonNullable<typeof mq>["sides"][number], NonNullable<typeof mq>["sides"][number]] | null = mq ? [mq.sides[0], mq.sides[1]] : null;
  const started = game.status !== "pre";
  // The box is yours live and at the end; behind live, the plays you've reached.
  const useBox = !!box && (atEnd || (live && started));
  // Before your first play (not begun, or behind at its start) the game going in: the chance, the projection, the season (the check:
  // two 0-0 rows said nothing).
  const going = !started || (!useBox && !(live || atEnd) && !st.last);
  // Until its source is in, a wordless place the panel's size (the slow filmstrip's rule: nothing may change meaning as reads land).
  const wait = <div aria-busy data-stats-wait className="mx-4 mt-3 h-[300px] animate-pulse rounded-[4px] bg-secondary motion-reduce:animate-none" />;
  if (going ? !mq : !box && (atEnd || live)) return wait;
  if (going)
    return (
      <div data-watch-stats="pre" className="pt-3">
        <StatsPanel league={league} moment="pre" held={hides && !shown ? "records" : null} onShow={() => setShown(true)} sides={box ? panelTeams(box) : teamsOf(sides, [[], []], {})} chance={projection?.chance ?? box?.predictor ?? null} projected={projection?.score ?? null} pace={null} rows={season} rosters={rosters} yours={yours} behind={started} fold={fold} />
      </div>
    );
  if (useBox) {
    const moment = atEnd || box.state === "post" ? "final" : "live";
    const played = moment === "live" ? playedFromDetail(league, box.detail) : null;
    const pace: [number, number] | null = projection?.score && played !== null ? [onPace(projection.score[0], box.sides[0].score ?? 0, played), onPace(projection.score[1], box.sides[1].score ?? 0, played)] : null;
    return (
      <div data-watch-stats={moment} className="pt-3">
        <StatsPanel league={league} moment={moment} held={null} sides={panelTeams(box)} chance={null} projected={projection?.score ?? null} pace={pace} rows={box.stats} season={season} rosters={rosters} yours={yours} fold={fold} />
        {box.leaders.length > 0 && (
          <div className="mt-6 px-4">
            <h2 className="type-caption text-[19px]">{moment === "final" ? "Game leaders" : "Leaders so far"}</h2>
            <Leaders league={league} rows={box.leaders} />
          </div>
        )}
      </div>
    );
  }
  // Behind live: your moment's.
  const ids: [string, string] = [a.id, h.id];
  const rows = momentRows(league, ids, st.lines, (id) => game.people[id]?.team ?? null);
  const lines = lineScoreOf(seen, ids);
  const last = st.last;
  const played = last ? playedAt(league, last.period, last.clock) : null;
  const pace: [number, number] | null = projection?.score && played !== null ? [onPace(projection.score[0], st.score[a.id] ?? 0, played), onPace(projection.score[1], st.score[h.id] ?? 0, played)] : null;
  return (
    <div data-watch-stats="behind" className="pt-3">
      <StatsPanel league={league} moment="live" held={null} sides={teamsOf(sides, lines, st.score)} chance={null} projected={projection?.score ?? null} pace={pace} rows={rows} season={season} rosters={rosters} yours={yours} partial behind fold={fold} />
    </div>
  );
}

/** The live view's sides as the panel draws them, with your moment's score and line score. */
function teamsOf(sides: Side[], lines: [number[], number[]], score: Record<string, number>): [PanelTeam, PanelTeam] {
  return [0, 1].map((i) => {
    const s = sides[i];
    return { id: s.id, name: s.name, short: s.short, abbreviation: s.abbr ?? null, color: s.color, alt: s.alt, score: score[s.id] ?? null, lines: lines[i], winner: null };
  }) as [PanelTeam, PanelTeam];
}

/** Plays · Stats, under the watch along's overview in its top pane (the game page's connected strip): Plays opens first, every time. */
export function LiveTabs({ on, onTab }: { on: "plays" | "stats"; onTab: (t: "plays" | "stats") => void }) {
  // Under the watch along's pinned overview (wa-overview-shape.md), so it scrolls with the game: the bar's Plays and Stats doors are
  // always in view, and a call waiting on you is the overview's Calls chip's dot.
  return (
    <div className="bg-background px-4 pb-2 pt-1">
      <div role="tablist" aria-label="The game" className="flex gap-1 rounded-[3px] bg-card p-[3px]">
        {(["plays", "stats"] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={t === on}
            data-live-tab={t}
            onClick={() => onTab(t)}
            className={`nd-press type-caption h-11 flex-1 rounded-[2px] px-2.5 text-body font-black italic ${t === on ? "chosen" : "text-muted-foreground"}`}
          >
            {t === "plays" ? "Plays" : "Stats"}
          </button>
        ))}
      </div>
    </div>
  );
}
