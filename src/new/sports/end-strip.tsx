"use client";

import { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { lineScoreOf } from "@/lib/sports/moment-stats";
import { endedSaid } from "@/lib/sports/watch-header";
import type { Play } from "@/lib/sports/sport";
import type { Side } from "./live-strip";
import { LineScore } from "./matchup/line-score";

// The watch along's field once the game's over at your moment (lane 6 part 61: it kept the last down, its arrow and "END OF GAME" twice
// under a Final): who won and by how much, the points by period (the score itself is in the header right over it), and the way into the recap. In the field's own place, so the row above
// and the chat below stay put.

/** How long the last play keeps the field when you watched it happen (a field goal as time runs out). */
const LAST_PLAY_MS = 9_000;

/** The field while the game goes on; its end once it's over at your moment, at once if it already was when you opened it. */
export function Stage({ over, field, end }: { over: boolean; field: React.ReactNode; end: React.ReactNode }) {
  const [ended, setEnded] = useState(over);
  // Your clock set back into the game: the field again.
  if (ended && !over) setEnded(false);
  useEffect(() => {
    if (!over || ended) return;
    const t = window.setTimeout(() => setEnded(true), LAST_PLAY_MS);
    return () => window.clearTimeout(t);
  }, [over, ended]);
  return ended ? end : field;
}

export function EndStrip({ league, sides, plays, score, regulation, periodWord, onRecap }: { league: string; sides: [Side, Side]; plays: Play[]; score: Record<string, number>; regulation: number; periodWord: string; onRecap: () => void }) {
  const lines = lineScoreOf(plays, [sides[0].id, sides[1].id]);
  const periods = Math.max(...lines.map((l) => l.length));
  const top = Math.max(...sides.map((s) => score[s.id] ?? 0));
  const level = sides.every((s) => (score[s.id] ?? 0) === top);
  return (
    <section data-sport-strip="end" className="mx-4 rounded-[4px] bg-card px-3 pb-1.5 pt-1">
      <div className="flex min-h-11 items-center justify-between gap-2">
        <b data-end-said className="type-caption min-w-0 text-balance py-1.5 text-num leading-none">
          {endedSaid(sides.map((s) => ({ short: s.short, score: score[s.id] ?? 0 })), { periods, regulation, word: periodWord })}
        </b>
        <button type="button" data-end-recap onClick={onRecap} className="nd-press -mr-1 inline-flex h-11 flex-none items-center gap-1 px-1 text-body-small font-semibold">
          The recap
          <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
        </button>
      </div>
      {periods > 0 && (
        <LineScore
          league={league}
          periods={regulation}
          final
          total={false}
          sides={[0, 1].map((i) => ({ id: sides[i].id, name: sides[i].short, full: sides[i].name, abbreviation: sides[i].abbr ?? null, color: sides[i].color ?? null, home: !!sides[i].home, record: null, score: score[sides[i].id] ?? 0, winner: !level && (score[sides[i].id] ?? 0) === top, lines: lines[i] })) as Parameters<typeof LineScore>[0]["sides"]}
        />
      )}
    </section>
  );
}
