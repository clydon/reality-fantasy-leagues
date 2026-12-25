"use client";

// Your games on now and coming up, and the rest of your leagues' (docs/PLAN-sports-couch.md A1; lib/sports/strip.ts says which, and in what order), for the
// Games sheet's On now & soon (couch/start-game.tsx).
//
// Nothing here tells a game to someone it's hidden from (Sports scores too, or watching it as if live: hide.ts's rule, the user's 2026-11-09 call): a hidden
// game that has begun is only "started", never live or final.
import { useMemo } from "react";
import { aroundGames, needsLaterWeek, stripGames } from "@/lib/sports/strip";
import type { MyGame } from "@/lib/server/sports/mine";
import { useCouchTeams, useMySportsGames, useSportsRecordings, useYourTeams, type Couch, type Home, type WeekGame } from "../data";
import type { Bug, Fan } from "./scorebug";
import { seenBefore, useGameScores, useNow } from "./scores";
import { useWeekWithScores } from "./week-scores";

const localDay = (at: string | number) => new Date(at).toLocaleDateString("en-CA");
const plusDays = (now: number, n: number) => localDay(now + n * 86_400_000);

/** Yours (your teams' and the games you play), from the couch's teams or, on no couch, your own follows; and `around`, the rest of your leagues'. */
export function useStripGames(home: Home, couch: Couch | null) {
  const now = useNow();
  const couchTeamsQ = useCouchTeams(couch?.id ?? null);
  const ownTeamsQ = useYourTeams(!couch);
  const couchTeams = couchTeamsQ.data?.teams;
  const ownTeams = ownTeamsQ.data?.teams;
  const me = { id: home.user.id, name: home.user.name };
  const teams = useMemo(
    () => (couch ? (couchTeams ?? []) : (ownTeams ?? []).map((t) => ({ ...t, followers: [me], you: true, plays: false }))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [couch, couchTeams, ownTeams, me.id]
  );
  const mineQ = useMySportsGames(true);
  const mine = mineQ.data?.games;
  const yours = useMemo(() => new Set(teams.filter((t) => t.you).map((t) => `${t.league}|${t.id}`)), [teams]);
  const leagues = [...new Set([...teams.filter((t) => t.you).map((t) => t.league), ...(mine ?? []).map((g) => g.league)])];
  // Once your teams and your games are both in: the week is asked once, for all its leagues (BACKLOG 475: asked as each landed, a
  // game in a league none of your teams is in read the week twice).
  const any = (couch ? couchTeamsQ.isFetched : ownTeamsQ.isFetched) && mineQ.isFetched && (yours.size > 0 || (mine?.length ?? 0) > 0);
  // From yesterday: a game that finished last night is still just finished. Its schedule, then (once the page is up) the results of
  // the games you may see (sports/week-scores.ts: a held score is never asked for).
  const first = useWeekWithScores(plusDays(now, -1), leagues, any);
  const firstGames = first.games;
  // A team of yours with nothing left this week (a bye): the week after, for its next game.
  const later = useWeekWithScores(plusDays(now, 6), leagues, any && first.isFetched && firstGames.length > 0 && needsLaterWeek(firstGames, yours, now));
  // Begun, yours to see, its result not in yet (or not to be had): only "started" till it is, as a held game is.
  const waiting = (id: string) => first.waiting.has(id) || later.waiting.has(id);
  const loading = first.loading || later.loading;
  const recordings = useSportsRecordings(any).data?.recordings;
  // Held as every sports screen holds it (scores.tsx useGameScores: the spoiler shield's window, your shown games, as if live, your own
  // clock), so every page of them agrees (BACKLOG 427).
  const score = useGameScores();
  const heldNow = (g: (typeof firstGames)[number]) => {
    if (waiting(g.id)) return true;
    const s = score(g);
    return s.started && !s.open;
  };
  const games = [...firstGames, ...later.games];
  const played = new Map((mine ?? []).map((m) => [m.event, m]));
  const recorded = new Set((recordings ?? []).map((r) => r.game));
  const listed = stripGames({
    games,
    yours,
    played,
    hidden: (g) => recorded.has(g.id) || heldNow(g),
    seen: seenBefore,
    now,
    dayOf: localDay,
  });
  const byKey = new Map(teams.map((t) => [`${t.league}|${t.id}`, t]));
  const fansOf = (g: WeekGame, i: number): Fan[] => {
    const f = byKey.get(`${g.league}|${g.sides[i].id}`)?.followers ?? [];
    return [...f.filter((x) => x.id === me.id), ...f.filter((x) => x.id !== me.id)];
  };
  const moveOn = (p: MyGame | null) => !!p && home.moves.some((m) => m.leagueId === p.leagueId && (m.episode == null || m.episode === p.episode));
  // A game's own dot only for a move on that game alone: a week's Pick'em is one move for all its games, never a dot on each of them (the
  // user, 2026-12-06: "it looks like each game has a call needed"). Its games show your pick.
  const bugs: Bug[] = listed.map(({ g, bucket }) => {
    const p = played.get(g.id) ?? null;
    return { g, bucket, fans: [fansOf(g, 0), fansOf(g, 1)], played: p, due: moveOn(p) && (p?.games ?? 1) <= 1, pending: loading && waiting(g.id) };
  });
  // The rest of your leagues' games, hidden the same way.
  const around: Bug[] = aroundGames({ games, skip: new Set(listed.map((x) => x.g.id)), hidden: (g) => recorded.has(g.id) || heldNow(g), now, dayOf: localDay }).map(({ g, bucket }) => ({
    g,
    bucket,
    fans: [fansOf(g, 0), fansOf(g, 1)],
    played: null,
    due: false,
    pending: loading && waiting(g.id),
  }));
  return { bugs, around, now };
}
