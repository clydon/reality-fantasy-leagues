"use client";

import { useSearchParams } from "next/navigation";
import type { GameView } from "@/lib/game/game-view";
import { epName, type ShowWords } from "@/lib/game/show-words";
import { weekOpponent } from "@/lib/sports/game-glance";
import { useGameSeasons } from "../data";
import { useNav } from "../nav";
import { paths } from "../routes";
import { GameCardOf } from "./sport-game-page";
import { useGameScore } from "./scores";
import { TeamHere, useLiveGame, useSides } from "./live-view";
import { WeekHere } from "./week-here";

// A season-long game's page, opened from one of its games (`?on=<event>`: the watch along's card, the matchup's On this game): that game
// first, the rest open (the user, 2026-12-21: "the tap in should be contextual"; slate.tsx has a week's own page). Lane 6 part 63.

/** The game a page was opened from, or null. */
export const useOnGame = () => useSearchParams().get("on");

/** The week an event is in on this season; null until it's read, or when the season hasn't got it. */
function useEpisodeOf(seasonId: string, league: string, event: string | null): number | null {
  return useGameSeasons(league, event).data?.seasons.find((s) => s.seasonId === seasonId)?.episode ?? null;
}

/** A team game's (a lineup, best ball, a whole team, categories): the game's score, held as everywhere, and yours who played in it. */
export function OnThisGame({ seasonId, league, g, event }: { seasonId: string; league: string; g: GameView; event: string }) {
  const episode = useEpisodeOf(seasonId, league, event);
  const game = useLiveGame(league, event);
  const sides = useSides(league, game);
  const at = game?.startsAt != null ? new Date(game.startsAt).toISOString() : null;
  const sc = useGameScore(game ? { id: event, at, state: game.status, final: game.status === "post" } : null);
  if (episode === null) return null;
  return (
    <section data-on-game={event} aria-label="The game you came from">
      <GameCardOf league={league} event={event} startsAt={at} quiet>
        <div className="border-t border-border px-3.5 pb-2">
          <TeamHere g={g} episode={episode} sides={sides} league={league} held={sc.started && !sc.open} lines={{}} bare none="None of yours is in this one" />
        </div>
      </GameCardOf>
    </section>
  );
}

/** A head-to-head pick'em's week on its own page: the race against this week's opponent, as the watch along's chip has it, and the
 *  week's games with both your picks, the one you came from first. The page said only "Under way" while the chip said "Down 2 to Sam"
 *  (lane 6 part 62's list). */
export function PickemWeek({ seasonId, league, g, words, on }: { seasonId: string; league: string; g: GameView; words: ShowWords; on: string | null }) {
  const nav = useNav();
  const from = useEpisodeOf(seasonId, league, on);
  const mv = g.matchups;
  const episode = from ?? mv?.next?.episode ?? null;
  const me = g.table.find((r) => r.you);
  if (!mv || !me || episode === null) return null;
  const themId = weekOpponent(mv, episode);
  const them = themId ? (g.table.find((r) => r.playerId === themId) ?? null) : null;
  return (
    <section data-pickem-week={episode} className="mx-2 mt-6 rounded-[14px] bg-card px-4 pb-2 pt-4">
      <h2 className="type-head">{epName(words, episode, "long")}{them ? ` against ${them.name.split(" ")[0]}` : ""}</h2>
      <WeekHere
        seasonId={seasonId}
        leagueId={g.leagueId}
        episode={episode}
        against={them ? { id: them.playerId, name: them.name, userId: them.userId ?? null } : null}
        you={{ id: me.playerId, name: me.name, userId: me.userId ?? null }}
        first={on}
        onOpen={(event) => nav.push(paths.matchup(league, event))}
        otherwise={null}
      />
    </section>
  );
}
