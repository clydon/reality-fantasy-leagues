"use client";

// What Channels has of my sport (docs/PLAN-hub.md slice 4): today's strip's reads and the league cards' (../scores-strip.tsx,
// ../league-cards.tsx: the same reads, so none is asked twice), handed to the model (lib/hub/sports.ts). Someone with nothing of theirs a
// sport (the home read's `sports`) asks none of them. Whether a score may be said is scores.tsx's, as on every sports screen; one that's
// held is never asked for, so it isn't on this phone at all.
//
// On a phone that's never been here the first of them come with the home read itself (data.ts readHome), so the page goes up on that one, and
// what it couldn't say yet (whether a score's held, days nobody had asked for) lands in room held for it.
import { useMemo, useState } from "react";
import type { Person } from "@/lib/hub/channels";
import { matchOf, type League, type Match, type Sports, type Team } from "@/lib/hub/sports";
import { scoreWaits } from "@/lib/sports/hide";
import { artInUse } from "@/lib/sports/league-art";
import { leagueName } from "@/lib/sports/matchup";
import { needsLaterWeek } from "@/lib/sports/strip";
import { teamKeyOf } from "@/lib/sports/team-badge";
import { useCouchTeams, useFirstSport, useLeagueArt, useLeaguesNow, useMySportsGames, useProfile, useSportsHeld, useYourTeams, type Couch, type Home } from "../../data";
import { paths } from "../../routes";
import { seenBefore, useGameScores } from "../../sports/scores";
import { useWeekWithScores } from "../../sports/week-scores";

const DAY = 86_400_000;
const dayAt = (t: number) => new Date(t).toLocaleDateString("en-CA");
const NONE: never[] = [];
/** A read that failed with nothing to show for it: one that only couldn't be made again still says what it did. */
const lost = (q: { isError: boolean; data: unknown }) => q.isError && q.data === undefined;

/** `sports`: null for someone with none, or while it's on its way (`ready`: it's all here, or it isn't coming; `sure`: and nothing's still to
 *  come that could move a channel). */
export function useSports(home: Home, couch: Couch | null, now: number): { sports: Sports | null; ready: boolean; sure: boolean } {
  const on = home.sports !== false;
  const [early] = useState(useFirstSport());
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
    const one = new Map<string, string | null>(mineQ.data ? mineQ.data.times.map((t) => [t.leagueId, t.event]) : Object.entries(early?.on ?? {}));
    return new Map(home.shows.flatMap((s) => (s.show.kind === "sport" && s.sportsLeague ? s.games.filter((g) => !g.archived).map((g) => [g.leagueId, { league: s.sportsLeague!, events: ((e) => (e ? [e] : []))(one.get(g.leagueId)) }] as const) : [])));
  }, [mineQ.data, early, home.shows]);
  // (This couch's, and any you're a guest in, which say no couch.)
  const picks = useMemo<Sports["picks"]>(() => (home.picks ?? []).filter((p) => !couch || !p.couchId || p.couchId === couch.id).map((p) => ({ ...p, href: paths.gamePage(p.seasonId, p.leagueId) })), [home.picks, couch]);
  const followed = couch ? (couchQ.data?.leagues ?? NONE).filter((l) => l.you).map((l) => l.league) : (ownQ.data?.leagues ?? NONE);
  const leagues = [...new Set([...followed, ...teams.map((t) => t.league), ...[...plays.values()].map((p) => p.league)])].sort();
  const known = (couch ? couchQ : ownQ).data !== undefined && (mineQ.data !== undefined || !!early);

  // The week from yesterday (a game that finished last night), to its end wherever today is in it (on a Tuesday, football's is eight days on), then the one after where a team of mine has none left in it.
  const first = useWeekWithScores(dayAt(now - DAY), leagues, on && known && leagues.length > 0, { kept: true, live: true, to: dayAt(now + 7 * DAY) });
  // (A league with days missing (`down`) is asked for again as it is.)
  const gaps = first.data?.down ?? NONE;
  const byes = on && known && first.isFetched && first.games.length > 0 ? teams.filter((t) => !gaps.includes(t.league)).map((t) => `${t.league}|${t.id}`).filter((k) => needsLaterWeek(first.games, new Set([k]), now)) : NONE;
  const later = useWeekWithScores(dayAt(now + 6 * DAY), leagues, byes.length > 0);
  const nows = useLeaguesNow(on && known ? leagues : NONE);
  const coming = [...gaps, ...(later.isFetched ? NONE : byes)].sort().join();

  // How each may be told: its words change what's drawn, so they're what the list is kept by.
  const score = useGameScores(on);
  const settings = useProfile(on).isFetched;
  const heldQ = useSportsHeld(on);
  // One that doesn't wait for me isn't offered to show while the phone still has to hear that it doesn't: it's on its way.
  const arriving = (g: (typeof first.games)[number]) => !settings && !!early?.scores && !scoreWaits(early.scores, g);
  const raw = [...first.games, ...later.games];
  const said = raw.map((g) => {
    const s = score(g);
    return { open: (s.open || arriving(g)) && !s.recording, waiting: first.waiting.has(g.id) || later.waiting.has(g.id), place: s.place?.words ?? null };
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
        // (Its photo, once it's known which: never one in another's place.)
        const art = artQ.data || artQ.isError ? artInUse(league, artQ.data, { id: meId, name: home.user.name }).art : null;
        return { league, name: n?.leagueName ?? leagueName(league), follows: followed.includes(league), fans: fan(l?.followers ?? NONE), art: art && { src: art.src, position: art.position }, week: n?.week ?? null, weeks: n?.weeks ?? NONE, on: n?.on ?? true, post: n && n.stage === "post", back: n?.back ?? null };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `nows` by when each was read, the rest by what they're made of
    [lineKey, followKey, nowKey, couchQ.data, artQ.data, artQ.isError, meId]
  );
  const failed = lost(couch ? couchQ : ownQ) || (lost(mineQ) && !early) || (first.isError && !first.data);
  // (With the home read's, a league whose calendar nobody had asked for is said as in season till it's here.)
  const ready = !on || failed || (known && (!leagues.length || (!!first.data && (!!early || nows.every((q) => q.data !== undefined || q.isError)))));
  const sports = useMemo<Sports | null>(() => (on && ready && !failed ? { teams, leagues: lines, matches, plays, picks, coming: new Set(coming ? coming.split(",") : []), seen: seenBefore } : null), [on, ready, failed, teams, lines, matches, plays, picks, coming]);
  return { sports, ready, sure: !on || (ready && settings && heldQ.data !== undefined && mineQ.data !== undefined && !coming) };
}
