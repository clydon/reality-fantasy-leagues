"use client";

import { useMemo } from "react";
import { useAnswerAsk, useCurrentCouch, useGameCall, useHome, useLeaguesNow, useMatchup, useMatchupCouch, useMatchupGame, useWatching, useWeekPick, type CouchAsk, type MatchupCouchGame, type MatchupGame, type PickMatchup } from "../../data";
import { LEADER_STATS, gameAsks, type GameAsk } from "@/lib/sports/game-asks";
import { useGameScore, useNow } from "../scores";
import { useWeekPicks } from "../week-picks";
import { behindSaid } from "@/lib/sports/watch-header";
import { eastDay } from "@/lib/sports/team-season";
import { lineFromMatchup, projectionOf, type GameProjection } from "@/lib/sports/game-line";
import type { ProjectedPlayer } from "@/lib/sports/projections";

// The matchup screen's model (docs/design-round/matchup-spec.md): one game's reads gathered once, in the order the screen asks for them,
// with what the spoiler shield holds already decided (`held`: nothing that is a result may show while it's true). The screen draws;
// this decides.

export type Moment = "pre" | "live" | "final" | "off";

export interface MatchupModel {
  ready: boolean;
  /** ESPN has no such game. */
  missing: boolean;
  /** The game couldn't be read just now (ESPN not answering): it's asked again by itself, or by `again`. */
  failed: boolean;
  again: () => Promise<unknown>;
  league: string;
  event: string;
  game: MatchupGame | null;
  moment: Moment;
  /** The score held from you (scores held, a final you haven't seen, watching it as if live, behind on your own clock). */
  held: boolean;
  /** Behind on your own clock, where you are ("At Q2 4:10, 20 min behind": watch-header.ts behindSaid); null otherwise. */
  behind: string | null;
  /** Its week as its league cuts it ("Week 12"), from the game's own day: never a team's season's game count. */
  week: string | null;
  leagueName: string;
  meId: string;
  couchId: string | null;
  /** The couch's games it counts in, the read's order (a call first). */
  games: MatchupCouchGame[];
  /** Who on the couch is watching it now (the live view's presence). */
  watching: { userId: string; name: string }[];
  /** The pick-matchup read (records going in, home and away records, the last five, points a game, who's hurt, the line). */
  matchup: PickMatchup | null;
  /** More ways to play (docs/design-round/matchup-r2-spec.md): the questions on this game, each as the couch has it (its own words and
   *  line once someone's answered) or as the game offers it, with everyone's answers (public as made). */
  asks: MatchupAsk[];
  /** The game's line as plain numbers (lib/sports/game-line.ts: each team's chance, projected score, the total), the slate's one
   *  source too; null without a line. */
  projection: GameProjection | null;
  /** Each side's players' projected yards (the most questions'), where the league has projections. */
  players: ProjectedPlayer[];
}

/** A question on this game: the offer (its words, answers, how it comes out) and the couch's game on it, if anyone's answered. */
export type MatchupAsk = GameAsk & { game: CouchAsk | null };

/** The questions on a game: its offers (from its line, its parts and who each most is between: the matchup read's `most`, the server's
 *  own two), each with the couch's game on it; a question the couch has that today's offers don't (a line that moved) keeps its own
 *  words. A most the couch has keeps its own two people (as its first answer found them: asks.ts), so its plates stand whoever's
 *  projected or ruled out after, kickoff to the final. */
export function asksOf(league: string, game: MatchupGame | null, matchup: PickMatchup | null | undefined, couch: CouchAsk[]): MatchupAsk[] {
  if (!game) return [];
  // The line's read still coming (`matchup` undefined): the total waits for it (game-asks.ts lineComing), unless the couch asked it.
  const lineComing = matchup === undefined && !couch.some((c) => c.id === "total");
  const [a, h] = game.sides;
  const going = game.state === "pre" ? (matchup?.most ?? []) : [];
  const most = LEADER_STATS.flatMap((c) => {
    const asked = couch.find((x) => x.id === `most.${c.stat}`);
    const kept = asked?.people;
    const one = couch.find((x) => x.id === `line.${c.stat}` && x.line !== null && x.people?.length);
    // Both, where the couch has both (a projection moved between two answers); one question a stat otherwise.
    const mine = [
      ...(kept && kept.length >= 2 ? [{ stat: c.stat, words: c.words, people: kept, ...(asked.between ? { between: true as const } : {}) }] : []),
      ...(one ? [{ stat: c.stat, words: c.words, people: one.people!.slice(0, 1), line: one.line! }] : []),
    ];
    return mine.length ? mine : going.filter((m) => m.stat === c.stat);
  });
  const offers = gameAsks(league, { sides: [{ id: a.id, name: a.name }, { id: h.id, name: h.name }], total: matchup?.line?.total ?? null, lineComing, most });
  return offers.map((o) => {
    const g = couch.find((c) => c.id === o.id) ?? null;
    // A most's words are its game's own too, as it asked them.
    if (g && (o.shape === "person" || o.player)) return { ...o, ask: g.ask, game: g };
    if (!g || o.id !== "total" || g.line === null || g.line === o.line) return { ...o, game: g };
    // The couch's game asked its own line: its words and its line stand.
    return { ...o, ask: g.ask, line: g.line, make: { ...o.make, line: g.line }, game: g };
  });
}

export function useMatchupModel(league: string, event: string): MatchupModel {
  const home = useHome().data;
  const couch = useCurrentCouch(home);
  const couchId = couch?.id ?? null;
  const gq = useMatchupGame(league, event);
  const game = gq.data?.game ?? null;
  const cq = useMatchupCouch(couchId, league, event);
  const sc = useGameScore(game ? { id: event, league, at: game.at, state: game.state, final: game.state === "post" } : null);
  const mq = useMatchup(league, event, game?.sides[0].id ?? "", game?.sides[1].id ?? "", !!game);
  const wq = useWatching(couchId, league);
  const now = useLeaguesNow([league])[0]?.data ?? null;
  const day = game?.at ? eastDay(game.at) : null;
  const week = useMemo(() => (day && now ? (now.weeks.find((w) => day >= w.from && day <= w.to)?.label ?? null) : null), [day, now]);
  const moment: Moment = !game ? "pre" : game.state === "in" ? "live" : game.state === "post" ? "final" : "pre";
  return {
    ready: !!game && !!home && (!couchId || cq.isFetched),
    missing: gq.isError && (gq.error as { status?: number }).status === 404,
    failed: gq.isError && (gq.error as { status?: number }).status !== 404,
    again: () => gq.refetch(),
    league,
    event,
    game,
    moment,
    held: !!game && game.state !== "pre" && !sc.open,
    behind: behindSaid(sc.place),
    week,
    leagueName: now?.leagueName ?? league.split("/").pop()!.toUpperCase(),
    meId: home?.user.id ?? "",
    couchId,
    games: cq.data?.games ?? [],
    watching: (wq.data?.watching ?? []).filter((w) => w.game === event).map((w) => ({ userId: w.userId, name: w.name })),
    matchup: mq.data ?? null,
    asks: asksOf(league, game, mq.isFetched || !game ? (mq.data ?? null) : undefined, cq.data?.asks ?? []),
    projection: game ? projectionOf(league, lineFromMatchup(mq.data?.line, game.sides[0].id, game.sides[1].id)) : null,
    players: mq.data?.players ?? [],
  };
}

/**
 * A side picked in a couch game on this matchup. In a league by the week, on the couch's one sheet for that week and in every game of yours that asks the
 * same, in one go (`all`: sports/week-picks.ts on the server). Else the couch's Call it (its first tap starts it, a later one joins), or your week's
 * Pick'em (one sheet for the week: this game's pick in it).
 */
export function usePickWriters(league: string, couchId: string | null) {
  const call = useGameCall(couchId, league);
  const week = useWeekPicks(league);
  const { pick } = useWeekPick(couchId, league);
  const weekly = !!useLeaguesNow([league])[0]?.data?.weeks.length;
  return {
    all: weekly && couchId ? (event: string, side: string | null) => pick({ [event]: side }) : null,
    call: (event: string, home: string, side: string | null) => call({ event, team: home, side }),
    week: (event: string, side: string | null) => week.pick(event, side),
    weekSheet: (event: string) => week.sheetOf(event),
  };
}

export { useAnswerAsk };

export { useNow };
