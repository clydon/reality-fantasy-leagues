"use client";

// Games' own half of the bar at its top (ui/play-live.tsx draws it, and /play has the same one): how many of yours are going, and which football game Play live is in the colours of. That's the one
// on now, your couch's or your team's first; else the next to kick off this week; and with none this week, one that's over can be played back, which is so all year. Never a score: "On now" is by
// the clock where a score's being saved (sports/scores.tsx). For everybody, whoever they follow. A tap is always /play itself, where every game that's on is; who with is asked by the band on Home
// and by the league's page (sports/lobbies.tsx), which stand for one game. Nothing here says there's anybody there: with the public rooms shut it's your friends, and it reads the same.
import { useMemo } from "react";
import { onNow } from "@/lib/sports/lobbies";
import { replaysLine, soonLine } from "@/lib/sports/play-live";
import { useCouchTeams, useLeaguesNow, useSportsSchedule, useYourTeams, type Couch, type CouchHub, type Home, type WeekGame } from "../data";
import { onGame, type OnGame } from "../sports/lobbies";
import { begun, isOn, useGameScores, useNow } from "../sports/scores";
import { useWeekWithScores } from "../sports/week-scores";
import { PlaySplit, type LiveSaid } from "../ui/play-live";
import { RejoinGame, useBacks } from "../ui/rejoin";
import { useRejoin } from "../sports/rejoin";

const NFL = "football/nfl";
const DAY = 86_400_000;
const LEAGUES = [NFL];
const NONE: string[] = [];
const NOBODY_IN: CouchHub["watching"] = [];
const eastOf = (t: number) => new Date(t).toLocaleDateString("en-CA", { timeZone: "America/New_York" });

function useLive(home: Home, couch: Couch | null, hub: CouchHub | undefined): LiveSaid {
  const now = useNow();
  // From yesterday: Sunday night's is still on past midnight.
  const near = useWeekWithScores(eastOf(now - DAY), LEAGUES, true, { live: true, to: eastOf(now) });
  const week = useSportsSchedule(eastOf(now), LEAGUES, true, { to: eastOf(now + 7 * DAY) });
  const score = useGameScores();
  const key = near.games.map((g) => (!begun(g, now) ? "p" : isOn(g, !score(g).open, now) ? "o" : "x")).join("");
  const games = useMemo(() => near.games.filter((g) => g.league === NFL && g.sides.length === 2).map((g) => onGame(g, ({ p: "pre", o: "on", x: "over" } as const)[key[near.games.indexOf(g)] as "p" | "o" | "x"])), [near.games, key]);
  const follows = home.sports !== false;
  const theirs = useCouchTeams(follows ? (couch?.id ?? null) : null).data?.teams;
  const own = useYourTeams(follows && !couch).data?.teams;
  const mine = useMemo(() => new Set([...(theirs ?? []).filter((t) => t.you), ...(own ?? [])].map((t) => `${t.league}|${t.id}`)), [theirs, own]);
  const watching = hub?.watching ?? NOBODY_IN;
  // (In the order the lobbies' own ways in have them, but for how many are in each: colours that changed as a number did would be one more thing moving.)
  const on = onNow<OnGame, string>(games, { lobbies: { open: true, games: [] }, mine, couchIn: (_, event) => watching.filter((w) => w.game === event && w.userId !== home.user.id).map((w) => w.userId) })[0];
  const yours = (g: WeekGame) => g.sides.some((s) => mine.has(`${NFL}|${s.id}`));
  const next = (week.data?.days ?? [])
    .flatMap((d) => d.games)
    .filter((g) => g.league === NFL && !g.called && !g.final && g.sides.length === 2 && !!g.at && Date.parse(g.at) > now)
    .sort((a, b) => Date.parse(a.at!) - Date.parse(b.at!) || Number(yours(b)) - Number(yours(a)))[0];
  const soon = next ? soonLine(Date.parse(next.at!), now, next.tbd) : null;
  const none = !on && !soon && week.isFetched && !week.isError && near.isFetched;
  const back = useLeaguesNow(none ? LEAGUES : NONE)[0];
  if (on) return { teams: [on.game.away, on.game.home], line: "On now", live: true };
  // (Not before it's known there's none on: it would be one game's colours and then another's.)
  if (next && soon && (near.isFetched || near.isError)) return ((g) => ({ teams: [g.away, g.home] as LiveSaid["teams"], line: soon, live: false }))(onGame(next, "pre"));
  // None this week: what there is instead. (Not answered yet: its place alone. Couldn't be read: only what's always so.)
  if (none && !back?.isLoading) return { teams: null, line: replaysLine(back?.data?.back ? Date.parse(`${back.data.back}T12:00:00`) : null), live: false };
  return { teams: null, line: week.isError ? "Football" : null, live: false };
}

/** The one you were just in, before anything else on the page. */
export function RejoinHere() {
  const all = useBacks();
  const rejoin = useRejoin();
  return all.length ? (
    <div className="mx-4 mb-2 mt-1 grid gap-1.5">
      {all.map((b, i) => (
        <RejoinGame key={b.id} b={b} quiet={i > 0} onClick={() => rejoin(b)} />
      ))}
    </div>
  ) : null;
}

/** `mine`: how many of yours are going, in words; null till it's known. */
export const LiveDoor = ({ mine, home, couch, hub }: { mine: string | null; home: Home; couch: Couch | null; hub: CouchHub | undefined }) => (
  <PlaySplit at="games" games={{ href: "/games", line: mine ?? "\u00a0" }} live={{ ...useLive(home, couch, hub), href: "/play" }} className="mx-4 mb-4 mt-1" />
);
