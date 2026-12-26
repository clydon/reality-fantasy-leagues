"use client";

// On Games, for somebody who's here for a sport and watches no show (sent the link to a week's picks, most often): what's on next in their league, to pick right there, the same rows as on its
// league's own Games tab (sports/us/big-day.tsx). The one thing the page's own two parts don't do. For anybody with a show on their list it isn't fetched.

import { ChevronRight } from "lucide-react";
import { useCouchPicks, useLeaguesNow, useYourTeams, type Couch } from "../data";
import { NavLink } from "../nav";
import { paths } from "../routes";
import { useUpcomingGames } from "../screens/league-page";
import { useLeagueWeek } from "../sports/sheets";
import { isOn, useGameScores, useNow } from "../sports/scores";
import { BigDaySection } from "../sports/us/big-day";
import { eastDay } from "@/lib/sports/hold";
import { weekAt, type LeagueNow } from "@/lib/sports/league-now";
import { leagueName } from "@/lib/sports/matchup";
import { dayWords } from "@/lib/sports/us";
import { nextUp } from "@/lib/sports/us-start";

/** `leagues`: theirs, whether or not they've a season on. */
export function SportFirst({ leagues, couch }: { leagues: string[]; couch: Couch | null }) {
  const nows = useLeaguesNow(leagues);
  const on = leagues.flatMap((league, i) => ((n) => (n?.on ? [{ league, lnow: n }] : []))(nows[i].data));
  if (nows.some((q) => q.isLoading)) return <div aria-busy className="mx-4 mb-7 h-[180px] animate-pulse rounded-[4px] bg-card motion-reduce:animate-none" />;
  if (!on.length) return null;
  return (
    <div data-games-sport={on.length}>
      {on.map(({ league, lnow }) => (
        <OneLeague key={league} league={league} lnow={lnow} couch={couch} alone={on.length === 1} />
      ))}
    </div>
  );
}

/** One league of theirs. `alone`: the only one, so nothing says which. */
function OneLeague({ league, lnow, couch, alone }: { league: string; lnow: LeagueNow; couch: Couch | null; alone: boolean }) {
  const now = useNow();
  const name = lnow.leagueName ?? leagueName(league);
  const up = useUpcomingGames(league, lnow).filter((g) => g.sides.length === 2);
  const week = useLeagueWeek(league, lnow.from, lnow.to);
  const scores = useGameScores();
  const mine = new Set((useYourTeams().data?.teams ?? []).filter((t) => t.league === league).map((t) => t.id));
  // On now goes by the clock where its score is held: one leaving as it ended said it had.
  const live = week.games.filter((g) => g.sides.length === 2 && isOn(g, ((s) => s.started && !s.open)(scores(g)), now));
  const next = nextUp(up, live, { day: (at) => eastDay(Date.parse(at)), today: eastDay(now), yours: (g) => g.sides.some((s) => mine.has(s.id)), most: alone ? 4 : 2 });
  const t = useCouchPicks(couch?.id ?? null, league).data;
  const day = next.first?.at ? eastDay(Date.parse(next.first.at)) : null;
  const when = next.live ? "On now" : next.first?.at ? dayWords(next.first.at, now) : null;
  const said = when && (alone ? when : `${name} ${/^(On now|Tonight|Today|Tomorrow)$/.test(when) ? when.toLowerCase() : when}`);
  if (week.loading) return <div aria-busy className="mx-4 mb-7 h-[180px] animate-pulse rounded-[4px] bg-card motion-reduce:animate-none" />;
  if (!said || !day) return null;
  return (
    <section data-games-league={league} className="px-4 pb-7">
      <BigDaySection league={league} big={{ name: said, day, games: next.games }} couchId={couch?.id ?? null} round={!t ? undefined : !t.cols.length ? null : t.unit === "week" ? (weekAt(lnow.weeks, day)?.from ?? lnow.from ?? undefined) : day} />
      {next.all > next.games.length && (
        <NavLink href={paths.league(league)} data-games-every className="nd-press flex min-h-11 items-center gap-1 text-body-small font-semibold">
          All {next.all} games
          <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
        </NavLink>
      )}
    </section>
  );
}
