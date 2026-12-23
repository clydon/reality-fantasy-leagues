"use client";

// What Channels has of my sport (docs/PLAN-hub.md slice 4): today's strip's reads and the league cards' (../scores-strip.tsx,
// ../league-cards.tsx: the same reads, so none is asked twice), handed to the model (lib/hub/sports.ts). Someone with nothing of theirs a
// sport (the home read's `sports`) asks none of them. Whether a score may be said is scores.tsx's, as on every sports screen; one that's
// held is never asked for, so it isn't on this phone at all.
import { useMemo } from "react";
import type { Person } from "@/lib/hub/channels";
import { matchOf, type League, type Match, type Sports, type Team } from "@/lib/hub/sports";
import { artInUse } from "@/lib/sports/league-art";
import { leagueName } from "@/lib/sports/matchup";
import { needsLaterWeek } from "@/lib/sports/strip";
import { teamKeyOf } from "@/lib/sports/team-badge";
import { useCouchTeams, useLeagueArt, useLeaguesNow, useMySportsGames, useYourTeams, type Couch, type Home } from "../../data";
import { seenBefore, useGameScores } from "../../sports/scores";
import { useWeekWithScores } from "../../sports/week-scores";

const DAY = 86_400_000;
const dayAt = (t: number) => new Date(t).toLocaleDateString("en-CA");
const NONE: never[] = [];

/** `sports`: null for someone with none, or while it's on its way (`ready`: it's all here, or it isn't coming). */
export function useSports(home: Home, couch: Couch | null, now: number): { sports: Sports | null; ready: boolean } {
  const on = home.sports !== false;
  const couchQ = useCouchTeams(on ? (couch?.id ?? null) : null);
  const ownQ = useYourTeams(on && !couch);
  const mineQ = useMySportsGames(on);
  const artQ = useLeagueArt(couch?.id ?? null, on);
  const meId = home.user.id;
  const fan = (xs: { id: string; name: string }[]): Person[] => xs.filter((f) => f.id !== meId).map((f) => ({ id: f.id, name: f.name, you: false }));

  const teams = useMemo<Team[]>(
    () =>
      (couch ? (couchQ.data?.teams ?? NONE).filter((t) => t.you) : (ownQ.data?.teams ?? NONE).map((t) => ({ ...t, followers: NONE }))).map((t) => {
        const me = (t.followers as { id: string; name: string; since?: string }[]).find((f) => f.id === meId);
        return { league: t.league, id: t.id, name: t.short, abbr: (t.abbreviation ?? t.short).slice(0, 4), color: t.color, key: teamKeyOf(t.league, t.id), first: t.myTeam, since: me?.since ? Date.parse(me.since) : null, fans: fan(t.followers) };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `fan` is made anew each time, by meId
    [couch, couchQ.data, ownQ.data, meId]
  );
  // Each game of mine's league, by its season's (the home read's own word, so a game just started is on its channel with its move); the one
  // game it's on, where it's on one.
  const plays = useMemo<Sports["plays"]>(() => {
    const one = new Map((mineQ.data?.times ?? []).map((t) => [t.leagueId, t.event]));
    return new Map(home.shows.flatMap((s) => (s.show.kind === "sport" && s.sportsLeague ? s.games.filter((g) => !g.archived).map((g) => [g.leagueId, { league: s.sportsLeague!, events: ((e) => (e ? [e] : []))(one.get(g.leagueId)) }] as const) : [])));
  }, [mineQ.data, home.shows]);
  const followed = couch ? (couchQ.data?.leagues ?? NONE).filter((l) => l.you).map((l) => l.league) : (ownQ.data?.leagues ?? NONE);
  const leagues = [...new Set([...followed, ...teams.map((t) => t.league), ...[...plays.values()].map((p) => p.league)])].sort();
  const known = (couch ? couchQ : ownQ).data !== undefined && mineQ.data !== undefined;

  // The week from yesterday (a game that finished last night), to its end wherever today is in it (on a Tuesday, football's is eight days on), then the one after where a team of mine has none left in it.
  const first = useWeekWithScores(dayAt(now - DAY), leagues, on && known && leagues.length > 0, { kept: true, live: true, to: dayAt(now + 7 * DAY) });
  const yours = new Set(teams.map((t) => `${t.league}|${t.id}`));
  const later = useWeekWithScores(dayAt(now + 6 * DAY), leagues, on && known && first.isFetched && first.games.length > 0 && needsLaterWeek(first.games, yours, now));
  const nows = useLeaguesNow(on && known ? leagues : NONE);

  // How each may be told: its words change what's drawn, so they're what the list is kept by.
  const score = useGameScores(on);
  const raw = [...first.games, ...later.games];
  const said = raw.map((g) => {
    const s = score(g);
    return { open: s.open && !s.recording, waiting: first.waiting.has(g.id) || later.waiting.has(g.id), place: s.place?.words ?? null };
  });
  const key = said.map((s) => `${Number(s.open)}${Number(s.waiting)}${s.place ?? ""}`).join();
  const matches = useMemo<Match[]>(
    () => {
      const seen = new Set<string>();
      return raw.flatMap((g, i) => (seen.has(g.id) ? [] : (seen.add(g.id), matchOf(g, { ...said[i], now, key: teamKeyOf }) ?? [])));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `raw` and `said` are these
    [first.games, later.games, key, now]
  );
  const [lineKey, followKey, nowKey] = [leagues.join(), followed.join(), nows.map((q) => q.dataUpdatedAt).join()];
  const lines = useMemo<League[]>(
    () =>
      leagues.map((league, i) => {
        const n = nows[i]?.data ?? null;
        const l = couchQ.data?.leagues.find((x) => x.league === league);
        const art = artInUse(league, artQ.data, { id: meId, name: home.user.name }).art;
        return { league, name: n?.leagueName ?? leagueName(league), follows: followed.includes(league), fans: fan(l?.followers ?? NONE), art: { src: art.src, position: art.position }, week: n?.week ?? null, weeks: n?.weeks ?? NONE, on: n?.on ?? true, post: n?.stage === "post", back: n?.back ?? null };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `nows` by when each was read, the rest by what they're made of
    [lineKey, followKey, nowKey, couchQ.data, artQ.data, meId]
  );
  const failed = (couch ? couchQ : ownQ).isError || mineQ.isError || first.isError;
  const ready = !on || failed || (known && (!leagues.length || (!!first.data && nows.every((q) => q.data !== undefined || q.isError))));
  const sports = useMemo<Sports | null>(() => (on && ready && !failed ? { teams, leagues: lines, matches, plays, seen: seenBefore } : null), [on, ready, failed, teams, lines, matches, plays]);
  return { sports, ready };
}
