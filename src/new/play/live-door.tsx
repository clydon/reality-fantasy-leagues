"use client";

// Play live, from Games (ui/play-live.tsx draws it): which football game it's in the colours of, and what's true of it now. The one that's on, your couch's or your team's first; else the next to
// kick off this week; and with none this week, that one can be played back, which is so all year. Never a score: "On now" is by the clock where a score's being saved (sports/scores.tsx).
// For everybody, whoever they follow. Where a tap goes: PlaySplit is two pages side by side, so it's always /play itself, where every game that's on is; the wide tile stands for one game, so it
// asks who with (sports/lobbies.tsx) when that's the only one on, or your couch is in it already, and else it's /play too.
import { useMemo, useSyncExternalStore } from "react";
import { onNow, type OnNow } from "@/lib/sports/lobbies";
import { dayDiff, hourOf } from "../clock";
import { useCouchTeams, useLeaguesNow, useSportsSchedule, useYourTeams, type Couch, type CouchHub, type Home, type WeekGame } from "../data";
import { onGame, useLobbies, useLobbyDoor, type OnGame } from "../sports/lobbies";
import { begun, isOn, useGameScores, useNow } from "../sports/scores";
import { useWeekWithScores } from "../sports/week-scores";
import { PlaySplit, PlayTile, type LiveSaid, type LiveTeam } from "../ui/play-live";

const NFL = "football/nfl";
const PLAY = "/play";
const DAY = 86_400_000;
const LEAGUES = [NFL];
const NONE: string[] = [];
const NOBODY_IN: CouchHub["watching"] = [];
const eastOf = (t: number) => new Date(t).toLocaleDateString("en-CA", { timeZone: "America/New_York" });

/** "Today, 1 PM", "Tonight, 8:15 PM", "Tomorrow, 8:15 PM", "Thursday". */
function whenOf(g: WeekGame, now: number): string {
  const t = Date.parse(g.at!);
  const d = dayDiff(t, now);
  const day = d <= 0 ? (new Date(t).getHours() >= 17 ? "Tonight" : "Today") : d === 1 ? "Tomorrow" : new Date(t).toLocaleDateString("en-US", { weekday: "long" });
  return g.tbd || d > 1 ? day : `${day}, ${hourOf(t)}`;
}
const teamsOf = (g: OnGame): [LiveTeam, LiveTeam] => [g.away, g.home];

function useLive(way: "a" | "b", home: Home, couch: Couch | null, hub: CouchHub | undefined): { said: LiveSaid; about: string | null; ask: OnNow<OnGame, { userId: string; name: string }> | null } {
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
  const { now: lobbies } = useLobbies(games, now);
  const watching = hub?.watching ?? NOBODY_IN;
  // (In the lobbies' own order, whether or not there are any: with them closed, a game that's on is still on, and there to play with your friends.)
  const on = onNow<OnGame, { userId: string; name: string }>(games, { lobbies: { open: true, games: lobbies?.games ?? [] }, mine, couchIn: (_, event) => watching.filter((w) => w.game === event && w.userId !== home.user.id).map((w) => ({ userId: w.userId, name: w.name })) });
  const yours = (g: WeekGame) => g.sides.some((s) => mine.has(`${NFL}|${s.id}`));
  const next = (week.data?.days ?? [])
    .flatMap((d) => d.games)
    .filter((g) => g.league === NFL && !g.called && !g.final && g.sides.length === 2 && !!g.at && Date.parse(g.at) > now)
    .sort((a, b) => Date.parse(a.at!) - Date.parse(b.at!) || Number(yours(b)) - Number(yours(a)))[0];
  const none = !on.length && !next && week.isFetched && !week.isError && near.isFetched;
  const back = useLeaguesNow(none ? LEAGUES : NONE)[0]?.data?.back;
  if (on.length) {
    const x = on[0];
    const more = on.length - 1;
    return { said: { teams: teamsOf(x.game), line: "On now", live: true }, about: `${x.game.away.name} at ${x.game.home.name}${more ? `, and ${more} more` : ""}`, ask: lobbies && (!more || x.couch.length) ? x : null };
  }
  if (next) {
    const g = onGame(next, "pre");
    return { said: { teams: teamsOf(g), line: whenOf(next, now), live: false }, about: `${g.away.name} at ${g.home.name}`, ask: null };
  }
  // None this week: what there is instead. (Not answered yet: its place alone. Couldn't be read: only what's always so.)
  if (none) {
    const day = back && new Date(`${back}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });
    return { said: { teams: null, line: way === "b" ? (day ? `Live again ${day}` : "No game this week") : day ? `Replays till ${day}` : "Replays this week", live: false }, about: "Play a finished game back", ask: null };
  }
  return { said: { teams: null, line: week.isError ? "Football" : null, live: false }, about: week.isError ? "Call what happens next" : null, ask: null };
}

// ---- drawn two ways, till one's picked: a switch only a PC of ours turns (?top=a, ?top=b); anywhere else it's the page as it was ----
export type Top = "a" | "b" | null;
const never = () => () => {};
const HERE = /^(localhost|127\.0\.0\.1)$/;
export const useTop = (): Top => useSyncExternalStore(never, () => ((x) => (HERE.test(window.location.hostname) && (x === "a" || x === "b") ? x : null))(new URLSearchParams(window.location.search).get("top")), () => null);

export function LiveDoor({ way, home, couch, hub }: { way: "a" | "b"; home: Home; couch: Couch | null; hub: CouchHub | undefined }) {
  const { said, about, ask } = useLive(way, home, couch, hub);
  const { tap, sheet } = useLobbyDoor();
  if (way === "a") return <PlaySplit at="games" games={{ href: "/games" }} live={{ ...said, href: PLAY }} className="mx-4 mb-4 mt-1" />;
  return (
    <div className="px-4 pb-5 pt-1">
      <PlayTile live={said} about={about} href={PLAY} onClick={ask ? () => tap(ask) : undefined} />
      {sheet}
    </div>
  );
}
