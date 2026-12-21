"use client";

import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { useGameQuestions } from "../data";
import { slateQuestion } from "./slate";
import { useListedGames } from "./week-picks";
import { useGameScores } from "./scores";
import { TeamMark } from "./parts";

// The week's Pick'em in the watch along's door (lane 6 part 29; the slate module's expander, "the week's slate, results as they land"):
// opened from the Pick'em row on any of the week's games, it says the week as you've seen it, a game a line, never the standings
// table (with results hidden its four people at 0 read "1st of 4", "T1"). Each line: the two teams, your pick marked yours, and where
// it stands as far as you've seen: right (a tick) or not (faded), "hidden" while the shield holds its final, live, or when it starts.
// Over the lines, how the week stands ("2 of 3 right · 1 hidden"). A game that isn't a week's Pick'em draws `otherwise` (its table).

const sideOf = (v: unknown): string | null => (v && typeof v === "object" ? (((v as { answer?: unknown }).answer as string | undefined) ?? null) : ((v as string | undefined) ?? null));

/** `watching`: the game this watch along is on (lane 6 part 44): its final held for you is the game on your screen, so its line says
 *  "Watching" and it isn't counted hidden (the row over it counts the week's other finals the same way: watch-yours.tsx useHeldInWeek). */
export function WeekHere({ seasonId, leagueId, otherwise, watching = null }: { seasonId: string | null; leagueId: string; otherwise: ReactNode; watching?: string | null }) {
  const q = slateQuestion(useGameQuestions(seasonId, leagueId, null, !!seasonId).data?.questions);
  const games = q?.games ?? null;
  const listed = useListedGames(games);
  const scoreOf = useGameScores();
  if (!q || !games?.length) return <>{otherwise}</>;
  const mine = q.mine && typeof q.mine === "object" && !Array.isArray(q.mine) ? (q.mine as Record<string, unknown>) : {};
  const rows = games.map((g) => {
    const w = listed.get(g.id) ?? null;
    const pick = sideOf(mine[g.id]);
    const final = !!w && (w.state === "post" || w.final);
    const s = w ? scoreOf(w) : null;
    const held = final && !!s && !s.open;
    const won = final && !held ? (w!.sides.find((x) => x.winner)?.id ?? null) : null;
    const state: "right" | "wrong" | "hidden" | "watching" | "void" | "live" | "later" = g.called ? "void" : held ? (g.id === watching ? "watching" : "hidden") : final ? (pick && won === pick ? "right" : "wrong") : w?.state === "in" ? "live" : "later";
    return { g, w, pick, state, when: s?.when ?? "" };
  });
  const shown = rows.filter((r) => r.state === "right" || r.state === "wrong");
  const right = shown.filter((r) => r.state === "right").length;
  const hidden = rows.filter((r) => r.state === "hidden").length;
  const head = [shown.length ? `${right} of ${shown.length} right` : null, hidden ? `${hidden} hidden` : null, !shown.length && !hidden ? `${rows.filter((r) => r.pick).length} of ${rows.length} picked` : null].filter(Boolean).join(" · ");
  return (
    <div data-week-here className="pointer-events-none relative">
      <p className="mt-1 text-detail text-muted-foreground">{head}</p>
      <ul className="mt-1.5">
        {rows.map(({ g, w, pick, state, when }) => {
          const [a, h] = g.sides;
          const wa = w?.sides.find((x) => x.id === a?.id) ?? null;
          const wh = w?.sides.find((x) => x.id === h?.id) ?? null;
          const mark = (id: string | undefined, ws: typeof wa, name: string | undefined) => (
            <span className={`relative flex-none ${pick && pick !== id ? "opacity-40" : ""}`}>
              <TeamMark abbr={ws?.abbreviation ?? name ?? ""} color={ws?.color ?? null} size="xs" team={`team:${g.league ?? w?.league ?? ""}:${id ?? ""}`} className="!size-7" />
              {pick === id && <i aria-hidden className={`absolute inset-x-0 -bottom-1 h-[2px] rounded-full ${state === "right" ? "bg-good" : "bg-foreground"}`} />}
            </span>
          );
          const says = state === "right" ? "Right" : state === "wrong" ? (pick ? "Wrong" : "No pick") : state === "hidden" ? "Hidden" : state === "watching" ? "Watching" : state === "void" ? "Called off" : state === "live" ? "Live" : when;
          const yours = pick ? (w?.sides.find((x) => x.id === pick)?.abbreviation ?? g.sides.find((x) => x.id === pick)?.name ?? null) : null;
          return (
            <li key={g.id} data-week-here-game={g.id} data-week-here-state={state} className={`flex items-center gap-2 py-1.5 ${state === "wrong" ? "opacity-55" : ""}`}>
              {mark(a?.id, wa, a?.name)}
              {mark(h?.id, wh, h?.name)}
              <span className="min-w-0 flex-1 truncate text-row">
                {wa?.short ?? a?.name} at {wh?.short ?? h?.name}
              </span>
              <span className="flex flex-none items-center gap-1 text-detail tabular-nums text-muted-foreground">
                {state === "right" && <Check className="size-3.5 text-good" strokeWidth={3} aria-hidden />}
                {state === "live" && <i aria-hidden className="size-1.5 rounded-full bg-live" />}
                <span className={state === "right" ? "font-semibold text-foreground" : ""}>{says}</span>
              </span>
              <span className="sr-only">{yours ? `Your pick: ${yours}` : "No pick"}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
