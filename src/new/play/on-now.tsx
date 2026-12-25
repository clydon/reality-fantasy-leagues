"use client";

// First on Games while a football game's on and its lobby's open (sports/lobbies.tsx): what anybody can walk into now, over everything there is to play.
// For everybody, whoever they follow; one band, and a quiet line to the rest of them.
import { useEffect, useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { useCouchTeams, useYourTeams, type Couch, type CouchHub, type Home } from "../data";
import { NavLink } from "../nav";
import { paths } from "../routes";
import { OnBand, onGame, useLobbyDoor, useOnNow } from "../sports/lobbies";
import { begun, isOn, useGameScores, useNow } from "../sports/scores";
import { useWeekWithScores } from "../sports/week-scores";

const NFL = "football/nfl";
const dayAt = (t: number) => new Date(t).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
const NOBODY_IN: CouchHub["watching"] = [];

export function OnNow({ home, couch, hub }: { home: Home; couch: Couch | null; hub: CouchHub | undefined }) {
  const now = useNow();
  // From yesterday: Sunday night's is still on past midnight.
  const week = useWeekWithScores(dayAt(now - 86_400_000), [NFL], true, { live: true, to: dayAt(now) });
  const score = useGameScores();
  const key = week.games.map((g) => (!begun(g, now) ? "p" : isOn(g, !score(g).open, now) ? "o" : "x")).join("");
  const games = useMemo(() => week.games.filter((g) => g.league === NFL).map((g, i) => onGame(g, key[i] === "p" ? "pre" : key[i] === "o" ? "on" : "over")), [week.games, key]);
  const follows = home.sports !== false;
  const theirs = useCouchTeams(follows ? (couch?.id ?? null) : null).data?.teams;
  const own = useYourTeams(follows && !couch).data?.teams;
  const mine = useMemo(() => new Set([...(theirs ?? []).filter((t) => t.you), ...(own ?? [])].map((t) => `${t.league}|${t.id}`)), [theirs, own]);
  const { on, room } = useOnNow(games, now, hub?.watching ?? NOBODY_IN, mine, home.user.id);
  const { tap, sheet } = useLobbyDoor();
  // The answer landing once you've begun (a touch, a scroll) would push the page from under your thumb: it's there the next time.
  const [begunOn, setBegunOn] = useState(false);
  useEffect(() => {
    if (room) return;
    const touched = () => setBegunOn(true);
    window.addEventListener("pointerdown", touched, { once: true });
    return () => window.removeEventListener("pointerdown", touched);
  }, [room]);
  if (!room || begunOn) return null;
  const more = on.length - 1;
  return (
    <section data-games-on={on.length} className="px-4 pt-5">
      <h2 className="type-section mb-2.5">On now, with everybody</h2>
      <OnBand x={on[0] ?? null} onClick={tap} />
      {more > 0 && (
        <NavLink href={paths.league(NFL, "schedule")} data-games-on-more className="nd-press flex min-h-11 items-center justify-between text-body-small font-semibold text-muted-foreground">
          {more} more on now
          <ChevronRight className="mr-2 size-4" aria-hidden />
        </NavLink>
      )}
      {sheet}
    </section>
  );
}
