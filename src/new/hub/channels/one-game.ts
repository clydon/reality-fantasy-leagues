"use client";

// Here for one game of somebody else's, on a sport whose league has nothing on (docs/PLAN-hub.md, "The first page"). In season the league's week has the game,
// and Home is that; out of it the game's own result says who plays, what I said and how it went, and Home is the same page (lib/hub/sports.ts oneGameChannel).
// Whether its score may be said is scores.tsx's, as on every sports screen.
import { useMemo } from "react";
import { oneGame, type Act, type Hub } from "@/lib/hub/channels";
import { matchOf, oneGameChannel, type LeagueChannel, type RawGame } from "@/lib/hub/sports";
import { HOUR } from "@/lib/hub/words";
import { leagueName } from "@/lib/sports/matchup";
import { sportsGameName } from "@/lib/sports/play-name";
import { teamKeyOf } from "@/lib/sports/team-badge";
import { useSportsResults, type Home } from "../../data";
import { paths } from "../../routes";
import { useGlances, useResults } from "../../sports/results";
import { useGameScores } from "../../sports/scores";

export interface One {
  leagueId: string;
  league: string;
  /** What kind it is ("Call it"), for a game that isn't about a side. */
  kind: string;
  href: string;
}

/** The one game somebody's here for, where it's on a sport; null for anybody with more to their name, or a game on a show (which has a page of its own). */
export function oneSportGame(home: Home): One | null {
  if (!oneGame(home)) return null;
  const mine = home.shows.flatMap((s) => s.games.filter((g) => !!g.yourRole && !g.archived).map((g) => ({ g, s })));
  const [{ g, s }] = mine;
  if (mine.length > 1 || s.show.kind !== "sport" || !s.sportsLeague) return null;
  return { leagueId: g.leagueId, league: s.sportsLeague, kind: sportsGameName({ name: g.name, gameName: g.gameName, on: g.on ?? null }).split(" · ")[0], href: paths.gamePage(s.seasonId, g.leagueId) };
}

/** Its page. `c` null: on its way, or (`none`) there isn't one to make: it couldn't be read, or it isn't one real game. */
export function useOneGame(one: One, home: Home, h: Hub): { c: LeagueChannel | null; none: boolean } {
  const q = useSportsResults(one.league);
  const scoreOf = useGameScores();
  const r = q.data?.results.find((x) => x.leagueId === one.leagueId);
  const g = r?.events.length === 1 ? q.data!.games.find((x) => x.id === r.events[0]) : undefined;
  const state: RawGame["state"] = !g ? "pre" : g.final ? "post" : g.at && Date.parse(g.at) <= h.now ? "in" : "pre";
  const s = g ? scoreOf({ id: g.id, league: one.league, at: g.at, state, final: g.final }) : null;
  const [open, place] = [!!s?.open && !s.recording, s?.place?.words ?? null];
  // (What was said that isn't a side, as the league's own page has it: "Over 8.5", "6 squares".)
  const glance = useGlances(one.league, useResults(one.league, null), h.now).get(one.leagueId);
  const line = glance?.line.replace(/ · game score hidden$/, "") ?? null;
  const c = useMemo(() => {
    if (!r || !g) return null;
    const raw: RawGame = { id: g.id, league: one.league, at: g.at, state, final: g.final, sides: g.sides.map((x) => ({ id: x.id, short: x.short, abbreviation: x.abbreviation, color: x.color, alt: x.alt, home: x.home, score: x.score == null ? null : String(x.score), record: null })), network: null, line: null, place: null, called: null, clock: null };
    const match = matchOf(raw, { open, waiting: false, place, now: h.now, key: teamKeyOf });
    if (!match) return null;
    const mine = r.picks.find((p) => p.mine && [match.away.id, match.home.id].includes(p.mine))?.mine ?? null;
    const due = h.sportDue;
    const move: Act | null = due && due.move.leagueId === one.leagueId ? { kind: "move", due: true, at: due.at, soon: due.at != null && due.at > h.now && due.at - h.now < HOUR, title: due.title, line: due.by.charAt(0).toUpperCase() + due.by.slice(1), href: due.href } : null;
    const who = (home.mates ?? []).map((m) => ({ id: m.userId, name: m.name, you: false }));
    return oneGameChannel({ league: one.league, name: leagueName(one.league), match, mine, said: mine ? null : line, move, game: one.kind, href: one.href, who, now: h.now });
  }, [r, g, state, open, place, line, one, home.mates, h.now, h.sportDue]);
  return { c, none: !c && (q.isError || q.data !== undefined) };
}
