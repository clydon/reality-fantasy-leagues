"use client";

// Games, for somebody who's here for a sport and watches no show (sent the link to a week's picks, most often): the page is about the sport they came for.
// What's on next, to pick right there, the same rows as on its league's own Games tab (sports/us/big-day.tsx); then that league's Start a game, how long
// first (sports/us/start-here.tsx). What a show has for them comes after, in a line. Anybody with a show on their list has the page as it always was
// (games-page.tsx), and none of this is fetched for them.

import { useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { useCouchPicks, useLeaguesNow, useYourTeams, type Couch, type Home } from "../data";
import { NavLink, useNav } from "../nav";
import { paths } from "../routes";
import { useUpcomingGames } from "../screens/league-page";
import { useLeagueWeek } from "../sports/sheets";
import { isOn, useGameScores, useNow } from "../sports/scores";
import { BigDaySection } from "../sports/us/big-day";
import { usePicksDoor } from "../sports/us/picks-door";
import { StartHere, type StartAt } from "../sports/us/start-here";
import { Btn } from "../ui/parts";
import { openWatching } from "../watching/sheets";
import { eastDay } from "@/lib/sports/hold";
import { weekAt, type LeagueNow } from "@/lib/sports/league-now";
import { leagueName } from "@/lib/sports/matchup";
import { dayWords } from "@/lib/sports/us";
import { nextUp } from "@/lib/sports/us-start";

/** `rest`: the page as it is for everybody else, where none of their leagues has a season on. */
export function SportFirst({ home, couch, rest }: { home: Home; couch: Couch | null; rest: ReactNode }) {
  const follows = useYourTeams();
  const leagues = [...new Set([...home.shows.flatMap((s) => (s.sportsLeague ? [s.sportsLeague] : [])), ...(follows.data?.leagues ?? []), ...(follows.data?.teams ?? []).map((t) => t.league)])];
  const nows = useLeaguesNow(leagues);
  if (follows.isLoading || nows.some((q) => q.isLoading)) return <div aria-busy className="mx-4 mt-6 h-[420px] animate-pulse rounded-[4px] bg-card motion-reduce:animate-none" />;
  const on = leagues.flatMap((league, i) => ((n) => (n?.on ? [{ league, lnow: n }] : []))(nows[i].data));
  if (!on.length) return rest;
  return (
    <div data-games-sport={on.length} className="px-4">
      {on.map(({ league, lnow }, i) => (
        <OneLeague key={league} league={league} lnow={lnow} couch={couch} alone={on.length === 1} lead={i === 0} />
      ))}
      <button type="button" data-games-show onClick={() => openWatching({ kind: "add" })} className="nd-press mt-10 flex min-h-14 w-full items-center gap-3 rounded-[4px] bg-card px-3.5 py-2 text-left">
        <span className="min-w-0 flex-1">
          <b className="block text-row font-bold">Something to play on a show</b>
          <span className="block text-pretty text-detail text-muted-foreground">Add one you watch, and play along with it</span>
        </span>
        <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
      </button>
    </div>
  );
}

/** One league of theirs. `alone`: the only one, so nothing says which; `lead`: the first, whose button is the page's yellow. */
function OneLeague({ league, lnow, couch, alone, lead }: { league: string; lnow: LeagueNow; couch: Couch | null; alone: boolean; lead: boolean }) {
  const now = useNow();
  const nav = useNav();
  const name = lnow.leagueName ?? leagueName(league);
  const up = useUpcomingGames(league, lnow).filter((g) => g.sides.length === 2);
  const week = useLeagueWeek(league, lnow.from, lnow.to);
  const scores = useGameScores();
  const mine = new Set((useYourTeams().data?.teams ?? []).filter((t) => t.league === league).map((t) => t.id));
  // On now goes by the clock where its score is held: one leaving as it ended said it had.
  const live = week.games.filter((g) => g.sides.length === 2 && isOn(g, ((s) => s.started && !s.open)(scores(g)), now));
  const next = nextUp(up, live, { day: (at) => eastDay(Date.parse(at)), today: eastDay(now), yours: (g) => g.sides.some((s) => mine.has(s.id)), most: alone ? 4 : 2 });
  const t = useCouchPicks(couch?.id ?? null, league).data;
  const toPicks = usePicksDoor(league, couch?.id ?? null, t?.due ?? null, up[0]?.id ?? null, () => nav.push(paths.league(league, "games")));
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState<StartAt>({ long: "night", game: null });
  const day = next.first?.at ? eastDay(Date.parse(next.first.at)) : null;
  const when = next.live ? "On now" : next.first?.at ? dayWords(next.first.at, now) : null;
  const said = when && (alone ? when : `${name} ${/^(On now|Tonight|Today|Tomorrow)$/.test(when) ? when.toLowerCase() : when}`);
  return (
    <section data-games-league={league}>
      {week.loading ? (
        <div aria-busy className="mt-8 h-[180px] animate-pulse rounded-[4px] bg-card motion-reduce:animate-none" />
      ) : (
        said &&
        day && (
          <>
            <BigDaySection league={league} big={{ name: said, day, games: next.games }} couchId={couch?.id ?? null} round={!t ? undefined : !t.cols.length ? null : t.unit === "week" ? (weekAt(lnow.weeks, day)?.from ?? lnow.from ?? undefined) : day} />
            {next.all > next.games.length && (
              <NavLink href={paths.league(league)} data-games-every className="nd-press flex min-h-11 items-center gap-1 text-body-small font-semibold">
                All {next.all} games
                <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
              </NavLink>
            )}
          </>
        )
      )}
      {/* On the game that's over the button, whoever's it is: said to be tonight, it opened on two friends' teams on Sunday. */}
      <Btn tone={lead ? "must" : "optional"} wide data-games-start={league} className="mt-5" onClick={() => (setAt({ long: "night", game: next.games[0]?.id ?? null }), setOpen(true))}>
        {alone ? "Start a game" : `Start a game on the ${name}`}
      </Btn>
      <StartHere league={league} name={name} lnow={lnow} at={at} onAt={setAt} open={open} onOpenChange={setOpen} onPicks={couch && t?.unit === "week" ? () => void toPicks() : null} />
    </section>
  );
}
