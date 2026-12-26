"use client";

// The games of today's we're watching together (docs/design-round/league-games-spec.md, 8): one that's on now leads the tab, under what's due; one to come,
// that somebody's in for or my own team's to start with, stands over What's on. Who's in is only what they said themselves (sports/watching.ts); who's
// watching is only told of a game whose score may be, since they go as it ends.

import { useState, type ReactNode } from "react";
import { useSetWatching, useWatching, useYourTeams, type Couch, type WeekGame } from "../../data";
import { setJustMe } from "../../just-me";
import { sayPlace } from "../place";
import { paths } from "../../routes";
import { NightCard, type NightPerson } from "../../couch/us/night-card";
import { secondTap } from "../../ui/busy";
import { toast } from "../../ui/toast";
import { eastDay } from "@/lib/sports/hold";
import { nightSays, nightsOf } from "@/lib/sports/us";
import { useOpenSportLive } from "../live-open";
import { begun, clockOf, isOver, useGameScores, useNow } from "../scores";
import { Fields } from "./fields";

/** `waiting`: not known yet, so nothing's said of there being none. */
type Nights = { on: ReactNode | null; next: ReactNode | null; waiting?: boolean };
const NONE: Nights = { on: null, next: null };
/** `free`: nothing's due on the page, so the way to what's on is its yellow. */
export function useNights(league: string, couch: Couch | null, meId: string, games: WeekGame[], free: boolean): Nights {
  const now = useNow();
  const scores = useGameScores();
  const over = (g: WeekGame) => isOver(g, ((x) => x.started && !x.open)(scores(g)), now);
  const today = games.some((g) => g.at && !over(g) && (begun(g, now) || eastDay(Date.parse(g.at)) === eastDay(now)));
  // (On a couch of one there's nobody to ask.)
  const couchId = couch && couch.members.length > 1 && today ? couch.id : null;
  const q = useWatching(couchId, league);
  const teams = useYourTeams().data?.teams;
  const setWatching = useSetWatching(couchId, league);
  const openLive = useOpenSportLive();
  // As tapped, at once, till the read says the same; a refusal puts it back.
  const [tapped, setTapped] = useState<Record<string, boolean>>({});
  if (!couchId || !q.data || !teams) return { ...NONE, waiting: !!couchId && !q.isError };
  const was = (id: string) => !!q.data.in?.some((x) => x.game === id && x.userId === meId);
  const mine = (id: string) => tapped[id] ?? was(id);
  const others = (q.data.in ?? []).filter((x) => x.userId !== meId);
  const said = [...games.filter((g) => mine(g.id)).map((g) => ({ game: g.id, userId: meId })), ...others];
  const nights = nightsOf(games, { now, begun: (g) => begun(g, now), over, open: (g) => scores(g).open, here: q.data.watching, said, mine: (g) => g.sides.some((s) => teams.some((t) => t.league === league && t.id === s.id)) });
  if (!nights.length) return NONE;
  const names = new Map([...couch!.members.map((m) => [m.userId, m.name] as const), ...[...q.data.watching, ...others].map((x) => [x.userId, x.name] as const)]);
  const people = (ids: string[]): NightPerson[] => ids.map((id) => ({ id, name: id === meId ? "You" : (names.get(id) ?? "Someone"), you: id === meId })).sort((a, b) => Number(!!b.you) - Number(!!a.you));
  const tap = async (g: WeekGame) => {
    if (secondTap()) return;
    const next = !mine(g.id);
    // Saying so is telling the couch, whatever this game was before.
    if (next) {
      setJustMe(g.id, false);
      sayPlace(g.id, league);
    }
    setTapped((x) => ({ ...x, [g.id]: next }));
    try {
      await setWatching(g.id, next, g.at);
    } catch {
      toast.quiet(next ? "That didn’t go through. Try again." : "Still in: that didn’t go through.");
    }
    setTapped((x) => Object.fromEntries(Object.entries(x).filter(([id]) => id !== g.id)));
  };
  const card = (n: (typeof nights)[number]) => {
    const [here, in_] = [people(n.here), people(n.said)];
    const g = n.game;
    return (
      <NightCard
        key={g.id}
        id={g.id}
        art={<Fields g={g} size="card" />}
        label={`${g.sides[0].short} at ${g.sides[1].short}, ${n.on ? "on now" : clockOf(g.at!)}`}
        href={paths.matchup(league, g.id)}
        people={here.length ? here : in_}
        says={nightSays({ on: n.on, open: n.open, here: here.map((p) => p.name), said: in_.map((p) => p.name) })}
        must={free}
        mine={mine(g.id)}
        onIn={() => void tap(g)}
        watch={
          n.on
            ? () => {
                void setWatching(g.id, true).catch(() => {});
                openLive(league, g.id);
              }
            : undefined
        }
      />
    );
  };
  const some = (xs: typeof nights) => (xs.length ? xs.map(card) : null);
  return { on: some(nights.filter((n) => n.on)), next: some(nights.filter((n) => !n.on)) };
}
