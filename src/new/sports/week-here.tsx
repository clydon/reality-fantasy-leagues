"use client";

import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { useGameQuestions } from "../data";
import { slateQuestion } from "./slate";
import { useListedGames } from "./week-picks";
import { useGameScores } from "./scores";
import { TeamMark } from "./parts";
import { Avatar } from "../ui/bars";
import { raceWords, swingWords } from "@/lib/sports/game-glance";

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
 *  corner of the team they picked (faded once it's wrong), so the list keeps its height. Their picks show from each game's start.
 *  `you` (lane 6 part 54, the main session: an underline read as decoration): your pick is your face the same way, on the same corner
 *  (a face on the home side's left corner met theirs on the away side's right); a team you both picked carries both, yours just left
 *  of theirs. A settled game says what it did to the race ("Sam +1"). `episode`: the week the matchup is on at your mark (part 54: held
 *  at Week 11 after Week 12's finals, the door said "Week 12" over Week 13's games), else this week's.
 *  `first`, `onOpen` (lane 6 part 63, a head-to-head pick'em's own page: on-this-game.tsx): the game the page was opened from leads, lifted;
 *  a row opens its matchup. */
export function WeekHere({ seasonId, leagueId, otherwise, watching = null, ahead = null, against = null, you = null, episode = null, first = null, title = null, onOpen }: { seasonId: string | null; leagueId: string; otherwise: ReactNode; watching?: string | null; ahead?: string | null; against?: { id: string; name: string; userId: string | null } | null; you?: { id: string; name: string; userId: string | null } | null; episode?: number | null; first?: string | null; title?: string | null; onOpen?: (event: string) => void }) {
  const q = slateQuestion(useGameQuestions(seasonId, leagueId, episode, !!seasonId).data?.questions);
  const theirs = against ? ((q as { people?: { playerId: string; answer?: unknown }[] } | null)?.people?.find((p) => p.playerId === against.id)?.answer ?? null) : null;
  const theirsOf = (id: string) => (theirs && typeof theirs === "object" && !Array.isArray(theirs) ? sideOf((theirs as Record<string, unknown>)[id]) : null);
  const games = q?.games ?? null;
  const listed = useListedGames(games);
  const scoreOf = useGameScores();
  if (!q || !games?.length) return <>{otherwise}</>;
  // Opened from one of them (`first`): that game first, lifted, the rest in their order.
  const ordered = first && games.some((g) => g.id === first) ? [...games.filter((g) => g.id === first), ...games.filter((g) => g.id !== first)] : games;
  const mine = q.mine && typeof q.mine === "object" && !Array.isArray(q.mine) ? (q.mine as Record<string, unknown>) : {};
  const rows = ordered.map((g) => {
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
  // The game on your screen as it stands (`ahead`: the side ahead at your moment; lane 6 part 57), as the chip over the door counts it
  // ("Down 2" over a door saying "Down 1" was one race told twice). Not while another final is hidden: the chip says no race then.
  const on = against && ahead && !hidden ? rows.find((r) => r.g.id === watching && (r.state === "live" || r.state === "watching" || r.state === "later")) : undefined;
  const yoursNow = right + (on?.pick === ahead && on ? 1 : 0);
  const theirsNow = shown.filter((r) => r.them && r.them === r.won).length + (on?.them === ahead && on ? 1 : 0);
  const race = against && (shown.length || on) ? raceWords(yoursNow, theirsNow, against.name.split(" ")[0]) : null;
  const raceTail = [race ? `${yoursNow} right to ${theirsNow}${on ? " as it stands" : ""}` : null, hidden ? `${hidden} hidden` : null].filter(Boolean).join(" · ");
  return (
    <div data-week-here className={`relative ${onOpen ? "" : "pointer-events-none"}`}>
      {race && onOpen ? (
        // On its own page the race is the card's headline, the count under it.
        <>
          <h2 data-week-here-race className="type-head">{race}</h2>
          <p className="mt-0.5 text-detail text-muted-foreground">{[title, raceTail].filter(Boolean).join(" · ")}</p>
        </>
      ) : onOpen ? (
        <>
          <h2 className="type-head">{against ? `Against ${against.name.split(" ")[0]}` : (title ?? "This week")}</h2>
          <p className="mt-0.5 text-detail text-muted-foreground">{[against ? title : null, head].filter(Boolean).join(" · ")}</p>
        </>
      ) : race ? (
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
          const settled = state === "right" || state === "wrong";
          // Head to head with your face (part 54): both picks are faces, the logos full; a face fades once its pick has lost.
          const faces = !!against && !!you;
          const mark = (id: string | undefined, ws: typeof wa, name: string | undefined) => (
            <span className="relative flex-none">
              <span className={`block ${!faces && pick && pick !== id ? "opacity-40" : ""} ${against && !faces && state === "wrong" ? "opacity-55" : ""}`}>
                <TeamMark abbr={ws?.abbreviation ?? name ?? ""} color={ws?.color ?? null} alt={ws?.alt} size="xs" team={`team:${g.league ?? w?.league ?? ""}:${id ?? ""}`} className="!size-7" />
              </span>
              {!faces && pick === id && <i aria-hidden className={`absolute inset-x-0 -bottom-1 h-[2px] rounded-full ${state === "right" ? "bg-good" : "bg-foreground"}`} />}
              {faces && pick === id && (
                <span data-week-here-yours className={`absolute -top-1.5 ${against && them === id ? "right-2" : "-right-1.5"} rounded-full ring-2 ring-card ${settled && pick !== won ? "opacity-45" : ""}`}>
                  <Avatar id={you!.userId ?? you!.id} name={you!.name} size={16} />
                </span>
              )}
              {against && them === id && (
                <span data-week-here-theirs className={`absolute -right-1.5 -top-1.5 rounded-full ring-2 ring-card ${settled && them !== won ? "opacity-45" : ""}`}>
                  <Avatar id={against.userId ?? against.id} name={against.name} size={16} />
                </span>
              )}
            </span>
          );
          // Head to head, a settled game's word is its swing in the race ("Sam +1"), never "Wrong", which didn't say who it cost.
          const swing = against && settled ? swingWords(!!pick && pick === won, !!them && them === won, against.name.split(" ")[0]) : null;
          const says = swing ?? (state === "right" ? "Right" : state === "wrong" ? (pick ? "Wrong" : "No pick") : state === "hidden" ? "Hidden" : state === "watching" ? "Watching" : state === "void" ? "Called off" : state === "live" ? "Live" : when);
          const yours = pick ? (w?.sides.find((x) => x.id === pick)?.abbreviation ?? g.sides.find((x) => x.id === pick)?.name ?? null) : null;
          return (
            <li key={g.id} data-week-here-game={g.id} data-week-here-state={state} className={`relative flex items-center gap-2 ${onOpen ? "min-h-12 py-2" : "py-1.5"} ${g.id === first ? "-mx-2 rounded-[4px] bg-secondary px-2" : ""} ${state === "wrong" && !against ? "opacity-55" : ""}`}>
              {onOpen && <button type="button" data-week-here-open={g.id} aria-label={`Open ${wa?.short ?? a?.name} at ${wh?.short ?? h?.name}`} onClick={() => onOpen(g.id)} className="nd-press absolute inset-0 z-[1] rounded-[4px]" />}
              {mark(a?.id, wa, a?.name)}
              {mark(h?.id, wh, h?.name)}
              <span className="min-w-0 flex-1 truncate text-row">
                {wa?.short ?? a?.name} at {wh?.short ?? h?.name}
              </span>
              <span className="flex flex-none items-center gap-1 text-detail tabular-nums text-muted-foreground">
                {/* The final on its own page's rows, for whoever wants the number, beside what it did to the race. */}
                {onOpen && settled && wa?.score != null && wh?.score != null && <span className="mr-1.5">{`${wa.score}–${wh.score}`}</span>}
                {state === "right" && !swing && <Check className="size-3.5 text-good" strokeWidth={3} aria-hidden />}
                {state === "live" && <i aria-hidden className="size-1.5 rounded-full bg-live" />}
                <span data-week-here-says className={swing ? (swing === "You +1" ? "font-semibold text-foreground" : swing === "Both +1" ? "text-foreground" : "") : state === "right" ? "font-semibold text-foreground" : ""}>{says}</span>
              </span>
              <span className="sr-only">{yours ? `Your pick: ${yours}` : "No pick"}{against && them ? `; ${against.name.split(" ")[0]}'s: ${w?.sides.find((x) => x.id === them)?.abbreviation ?? g.sides.find((x) => x.id === them)?.name ?? ""}` : ""}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
