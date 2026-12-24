"use client";

import { Check } from "lucide-react";
import type { Stats } from "@/lib/sports/sport";
import { leadLine } from "@/lib/sports/box-words";
import type { useSeasonsGames } from "../data";
import { castName } from "../show/moves";
import { Face } from "../show/parts";
import type { Side } from "./live-strip";
import { fmt } from "./play-words";
import { holdingsOf, lineAt } from "./watch-yours";
/** Yours on this game in a team game (a game-night draft, best ball: lane 6 part 21): each of your players on either side, their face,
 *  surname and number, the stats that scored most so far and their points; best ball's that count ticked. Behind live on your own
 *  clock, who they are alone (their points are the live game's). `bare`: inside a card that draws its own edge (on-this-game.tsx), where
 *  `none` says there's nobody. */
export function TeamHere({ bare = false, none = null, g, episode, sides, league, held, lines }: { bare?: boolean; none?: string | null; g: NonNullable<ReturnType<typeof useSeasonsGames>[number]["data"]>["games"][number]; episode: number | null; sides: Side[]; league: string; held: boolean; lines: Record<string, Stats> }) {
  const names = new Set(sides.map((s) => s.name));
  const team = episode == null ? [] : holdingsOf(g, episode).filter((h) => h.team && names.has(h.team)).sort((a, b) => Number(!!a.bench) - Number(!!b.bench));
  if (!team.length) return none && sides.length ? <p className="pt-3 text-detail text-muted-foreground">{none}</p> : null;
  return (
    <div data-sport-card-team className={`pointer-events-none relative pt-2.5 ${bare ? "" : "mt-3 border-t border-border"}`}>
      <p className="type-label text-muted-foreground">Yours on this game</p>
      <ul className="mt-1">
        {team.map((h) => (
          <li key={h.id} data-team-here={h.id} className="flex items-center gap-2.5 py-1.5">
            <Face src={h.photo} name={h.name} aria-hidden alt="" className="size-8 flex-none rounded-full bg-secondary text-detail" />
            <span className="flex min-w-0 flex-1 flex-col leading-tight">
              <span className="flex min-w-0 items-center gap-1 text-row font-semibold">
                <span className="truncate">{castName({ name: h.name, role: h.role ?? "P", last: h.last }, { cast: team })}</span>
                {h.number && <span className="type-num text-detail font-normal text-muted-foreground">#{h.number}</span>}
              </span>
              {(() => {
                // Played so far: whether they count (best ball) and the stats that scored; behind live, their stat line at your moment
                // (lane 6 part 33: never live's); no line yet, who they are ("RB · NYJ").
                const side = sides.find((x) => x.name === h.team);
                const who = [h.role, side?.abbr ?? side?.short].filter(Boolean).join(" · ");
                // Live or behind, yards and touchdowns lead (box-words.ts leadLine, lane 6 part 47), so the two read alike.
                const line = held ? (lineAt(h.id, lines, league) ?? who) : [h.bench ? "Bench" : h.counts ? "Counts" : h.counts === false ? "Just missed" : null, h.stats?.length ? leadLine(h.stats, league) : null].filter(Boolean).join(" · ") || who;
                return line ? (
                  <span className="flex min-w-0 items-center gap-1 text-detail text-muted-foreground">
                    {!held && h.counts && <Check className="size-3 flex-none text-good" strokeWidth={3} aria-label="Counts" />}
                    <span className="truncate">{line}</span>
                  </span>
                ) : null;
              })()}
            </span>
            {!held && <b className={`type-num flex-none tabular-nums ${h.bench ? "text-muted-foreground" : ""}`}>{h.points == null ? "–" : fmt(h.points)}</b>}
          </li>
        ))}
      </ul>
    </div>
  );
}
