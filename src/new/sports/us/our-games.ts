"use client";

// Our games in a league as What's on lists them (docs/design-round/league-games-spec.md, 6): each of yours, and each of the couch's you could join, with
// how long it lasts, whether it's on, and how it stands in words. The order and the words are lib/sports/us.ts's; this only reads.

import { useMySportsGames, type JoinGame } from "../../data";
import { paths } from "../../routes";
import { sportsGameName } from "@/lib/sports/play-name";
import { ON_FOR } from "@/lib/game/your-row";
import { eastDay } from "@/lib/sports/hold";
import { weekAt, type LeagueNow } from "@/lib/sports/league-now";
import { iconOf, leftList, lengthOf, lineName, moveLine, whosIn, type OurGame } from "@/lib/sports/us";
import { useGlances, useResults } from "../results";
import { isOver, useGameScores, useNow } from "../scores";
import { useLeagueWeek } from "../sheets";
import { useCouchToJoin, useYourRows } from "../your-games";

export interface OurLine extends OurGame {
  icon: string;
  href: string;
  /** How it stands, or who's in it; null while that's being read. */
  says: string | null;
  /** Something of yours to do in it. */
  due: boolean;
  join: JoinGame | null;
}

/** `picks`: games that are the week's picks and nothing more (the read's `justPicks`): not here, since they're on the week's sheet, and never one to join.
 *  `past`: the round (couch-picks.ts Round.key) the latest of the rest of yours ended in, once it's off this list. */
export function useOurGames(league: string, lnow: LeagueNow | null, picks: ReadonlySet<string>): { games: OurLine[]; past: string | null; ready: boolean } {
  const now = useNow();
  const { rows, ready } = useYourRows(league);
  const { shared, alone } = useCouchToJoin(league);
  const mine = useMySportsGames(true).data;
  const listed = new Map(useLeagueWeek(league, lnow?.from ?? null, lnow?.to ?? null).games.map((g) => [g.id, g]));
  const scores = useGameScores();
  const res = useResults(league, lnow);
  const glance = useGlances(league, res, now);
  const weeks = (lnow?.weeks ?? []).map((w) => w.label);
  const seen = new Map(res.seen.map((s) => [s.r.leagueId, s]));

  const yours = rows.filter((r) => !picks.has(r.leagueId)).map((r): OurLine => {
    const t = r.t;
    const long = lengthOf({ event: t?.event ?? null, what: r.on, weeks });
    // The real game it's on, as the week's list has it, else the results read's, else by when it starts; held, by the clock alone.
    const g = t?.event ? (listed.get(t.event) ?? null) : null;
    const fin = t?.event ? (res.byId.get(t.event) ?? null) : null;
    const at = g?.at ?? fin?.at ?? t?.at ?? null;
    const [begun, final] = [!!at && Date.parse(at) <= now, g?.final ?? fin?.final ?? !!t?.ended];
    const state = g?.state ?? (final ? "post" : begun ? "in" : "pre");
    const held = (id: string) => ((s) => s.started && !s.open)(scores({ id, league, at, state, final }));
    const some = !res.ready || !!seen.get(r.leagueId)?.r.events.some((e) => res.heldOf(e));
    const done = !t ? false : t.event ? (state !== "pre" || begun) && isOver({ at, state, final }, held(t.event), now) : some ? !t.next && !!t.last && now >= Date.parse(t.last) + ON_FOR : t.ended;
    const said = glance.get(r.leagueId)?.line ?? null;
    return {
      ...long,
      id: r.leagueId,
      name: lineName(r.name, long.long),
      mine: true,
      at: t?.event ? at : (t?.next ?? t?.last ?? null),
      live: !!t?.event && begun && !done,
      over: done && leftList({ ...long, last: t?.event ? at : (t?.last ?? null) }, { week: lnow?.week ?? null, now }),
      icon: iconOf(r.kind),
      href: r.href,
      says: r.move ? moveLine(r.move, now) : (said ?? (res.ready || res.error ? "You’re in" : null)),
      due: !!r.move,
      join: null,
    };
  });
  const theirs = [...shared, ...alone]
    .filter((g) => !picks.has(g.leagueId))
    .map((g): OurLine => {
      const name = sportsGameName({ name: g.name, on: g.on, event: g.event ?? null });
      const long = lengthOf({ event: g.event ?? null, what: g.on?.what ?? null, weeks });
      return { ...long, id: g.leagueId, name: lineName(name, long.long), mine: false, at: g.kickoff ?? null, live: false, over: false, icon: iconOf(name.split(" · ")[0]), href: paths.gamePage(g.seasonId!, g.leagueId), says: `${whosIn(g.faces.map((f) => f.name))}${g.underway && long.long !== "day" ? ". It’s under way" : ""}`, due: false, join: g };
    });
  const last = yours.filter((g) => g.over && g.at).map((g) => g.at!).sort().pop();
  const day = last ? eastDay(Date.parse(last)) : null;
  return { games: [...yours, ...theirs], past: day && (lnow?.weeks.length ? (weekAt(lnow.weeks, day)?.from ?? null) : day), ready: ready && !!mine };
}
