"use client";

// The hub's next thing when it's a game (sections.tsx UpNext: a game's plate in its teams' colours): the game a sports season's next
// episode is, found in the scores strip's own week (scores-strip.tsx useStripGames: from yesterday, your leagues), so the hub reads
// the week once (BACKLOG 475: it read a second week of its own, from today, on every load, for the whole couch's leagues, whatever
// the next thing was). Nothing is read unless the next thing is a game.

import { useCouchTeams, useMySportsGames, useSportsSchedule, useYourTeams, type Couch, type Home, type HomeShow, type WeekGame } from "../data";
import { useNow } from "../sports/scores";

const localDay = (at: string | number) => new Date(at).toLocaleDateString("en-CA");
const plusDays = (now: number, n: number) => localDay(now + n * 86_400_000);

/**
 * A sports season's next game: one of its own league's starting then, its own two teams' when the season names them (a team's
 * season). Never a slate's (a week of games is no one matchup), and never by the time alone: an NBA game at the minute an NFL week
 * starts is another league's (the user, 2026-11-23: Clippers at Grizzlies on the NFL's Week 12).
 */
export function useNextGame(home: Home, couch: Couch | null, s: HomeShow): WeekGame | null {
  const at = s.upNext?.airAt ? Date.parse(s.upNext.airAt) : null;
  const on = home.sports !== false && s.show.kind === "sport" && at != null && !!s.sportsLeague && !s.sportsSlate;
  const now = useNow();
  // The strip's leagues (your teams', your games'), asked once both are known, so the week's key is the strip's.
  const couchTeams = useCouchTeams(on ? (couch?.id ?? null) : null);
  const ownTeams = useYourTeams(on && !couch);
  const mine = useMySportsGames(on);
  const yours = couch ? (couchTeams.data?.teams ?? []).filter((t) => t.you) : (ownTeams.data?.teams ?? []);
  const leagues = [...new Set([...yours.map((t) => t.league), ...(mine.data?.games ?? []).map((g) => g.league)])];
  const known = (couch ? couchTeams.isFetched : ownTeams.isFetched) && mine.isFetched;
  const any = on && known && leagues.length > 0;
  // A game past the first week's days: the week after (the strip's own later read).
  const far = at != null && localDay(at) >= plusDays(now, 6);
  // The schedule alone (who plays and when): the plate says nothing of a result.
  const first = useSportsSchedule(plusDays(now, -1), leagues, any && !far).data;
  const later = useSportsSchedule(plusDays(now, 6), leagues, any && far).data;
  if (!on || at == null) return null;
  const sides = s.gameNames?.[s.upNext!.number]?.sides;
  // BACKLOG 471, 10: a season of chosen games (a one-game draft's) names no sides: its game by its title ("Buffalo Bills at New
  // England Patriots"), never the first of its league's at that minute (Home's hero said Browns at Bears).
  const title = !sides ? (s.upNext!.title ?? "").toLowerCase() : "";
  const named = (g: WeekGame) => !title || g.sides.every((x) => title.includes(x.name.toLowerCase()));
  return (
    ((far ? later : first)?.days ?? [])
      .flatMap((d) => d.games)
      .find((g) => g.league === s.sportsLeague && g.at && Math.abs(Date.parse(g.at) - at) < 60_000 && (sides ? g.sides.every((x) => sides.includes(x.id)) : named(g))) ?? null
  );
}
