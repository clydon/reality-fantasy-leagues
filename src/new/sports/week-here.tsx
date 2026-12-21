"use client";

import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { useGameQuestions } from "../data";
import { slateQuestion } from "./slate";
import { useListedGames } from "./week-picks";
import { useGameScores } from "./scores";
import { TeamMark } from "./parts";
import { Avatar } from "../ui/bars";
import { raceWords } from "@/lib/sports/game-glance";

// The week's Pick'em in the watch along's door (lane 6 part 29; the slate module's expander, "the week's slate, results as they land"):
// opened from the Pick'em row on any of the week's games, it says the week as you've seen it, a game a line, never the standings
// table (with results hidden its four people at 0 read "1st of 4", "T1"). Each line: the two teams, your pick marked yours, and where
// it stands as far as you've seen: right (a tick) or not (faded), "hidden" while the shield holds its final, live, or when it starts.
// Over the lines, how the week stands ("2 of 3 right · 1 hidden"). A game that isn't a week's Pick'em draws `otherwise` (its table).

const sideOf = (v: unknown): string | null => (v && typeof v === "object" ? (((v as { answer?: unknown }).answer as string | undefined) ?? null) : ((v as string | undefined) ?? null));

/** `watching`: the game this watch along is on (lane 6 part 44): its final held for you is the game on your screen, so its line says
 *  "Watching" and it isn't counted hidden (the row over it counts the week's other finals the same way: watch-yours.tsx useHeldInWeek).
 *  `against` (lane 6 part 51, a head-to-head pick'em): this week's opponent. The head is the race, your right picks against theirs
 *  over the finals you've seen ("Up 1 on Sam · 2 right to 1"), a held final in neither; their pick on each game is their face on the
 *  corner of the team they picked (faded once it's wrong), so the list keeps its height. Their picks show from each game's start. */
export function WeekHere({ seasonId, leagueId, otherwise, watching = null, against = null }: { seasonId: string | null; leagueId: string; otherwise: ReactNode; watching?: string | null; against?: { id: string; name: string; userId: string | null } | null }) {
  const q = slateQuestion(useGameQuestions(seasonId, leagueId, null, !!seasonId).data?.questions);
  const theirs = against ? ((q as { people?: { playerId: string; answer?: unknown }[] } | null)?.people?.find((p) => p.playerId === against.id)?.answer ?? null) : null;
  const theirsOf = (id: string) => (theirs && typeof theirs === "object" && !Array.isArray(theirs) ? sideOf((theirs as Record<string, unknown>)[id]) : null);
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
    return { g, w, pick, state, when: s?.when ?? "", them: theirsOf(g.id), won };
  });
  const shown = rows.filter((r) => r.state === "right" || r.state === "wrong");
  const right = shown.filter((r) => r.state === "right").length;
  const hidden = rows.filter((r) => r.state === "hidden").length;
  const head = [shown.length ? `${right} of ${shown.length} right` : null, hidden ? `${hidden} hidden` : null, !shown.length && !hidden ? `${rows.filter((r) => r.pick).length} of ${rows.length} picked` : null].filter(Boolean).join(" · ");
  // Head to head: the race over what you've seen, then the count it's read from ("2 right to 1"), and what's held.
  const theirRight = shown.filter((r) => r.them && r.them === r.won).length;
  const race = against && shown.length ? raceWords(right, theirRight, against.name.split(" ")[0]) : null;
  const raceTail = [race ? `${right} right to ${theirRight}` : null, hidden ? `${hidden} hidden` : null].filter(Boolean).join(" · ");
  return (
    <div data-week-here className="pointer-events-none relative">
      {race ? (
        <p data-week-here-race className="mt-1 text-detail text-muted-foreground">
          <b className="font-semibold text-foreground">{race}</b>
          {raceTail ? ` · ${raceTail}` : ""}
        </p>
      ) : (
        <p className="mt-1 text-detail text-muted-foreground">{against && !shown.length ? `Against ${against.name.split(" ")[0]} · ${head}` : head}</p>
      )}
      <ul className="mt-1.5">
        {rows.map(({ g, w, pick, state, when, them, won }) => {
          const [a, h] = g.sides;
          const wa = w?.sides.find((x) => x.id === a?.id) ?? null;
          const wh = w?.sides.find((x) => x.id === h?.id) ?? null;
          const mark = (id: string | undefined, ws: typeof wa, name: string | undefined) => (
            <span className="relative flex-none">
              <span className={`block ${pick && pick !== id ? "opacity-40" : ""} ${against && state === "wrong" ? "opacity-55" : ""}`}>
                <TeamMark abbr={ws?.abbreviation ?? name ?? ""} color={ws?.color ?? null} size="xs" team={`team:${g.league ?? w?.league ?? ""}:${id ?? ""}`} className="!size-7" />
              </span>
              {pick === id && <i aria-hidden className={`absolute inset-x-0 -bottom-1 h-[2px] rounded-full ${state === "right" ? "bg-good" : "bg-foreground"}`} />}
              {against && them === id && (
                <span data-week-here-theirs className={`absolute -right-1.5 -top-1.5 rounded-full ring-2 ring-card ${(state === "right" || state === "wrong") && them !== won ? "opacity-45" : ""}`}>
                  <Avatar id={against.userId ?? against.id} name={against.name} size={16} />
                </span>
              )}
            </span>
          );
          const says = state === "right" ? "Right" : state === "wrong" ? (pick ? "Wrong" : "No pick") : state === "hidden" ? "Hidden" : state === "watching" ? "Watching" : state === "void" ? "Called off" : state === "live" ? "Live" : when;
          const yours = pick ? (w?.sides.find((x) => x.id === pick)?.abbreviation ?? g.sides.find((x) => x.id === pick)?.name ?? null) : null;
          return (
            <li key={g.id} data-week-here-game={g.id} data-week-here-state={state} className={`flex items-center gap-2 py-1.5 ${state === "wrong" && !against ? "opacity-55" : ""}`}>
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
              <span className="sr-only">{yours ? `Your pick: ${yours}` : "No pick"}{against && them ? `; ${against.name.split(" ")[0]}'s: ${w?.sides.find((x) => x.id === them)?.abbreviation ?? g.sides.find((x) => x.id === them)?.name ?? ""}` : ""}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
