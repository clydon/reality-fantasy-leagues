"use client";

// How we're doing on a show: a line a person, and their place in each of our games, a column a game (docs/design-round/show-games-tab-spec.md, 2, 3 and 6).
// "Riley's second in Lineup League and first in the pool." The table is the league's own (couch/us/how-were-doing.tsx); what it's told is the server's, at
// your own mark. With one game in common there's room beside the place for what the last episode gave each of us.

import type { ReactNode } from "react";
import { epName, epTitle } from "@/lib/game/show-words";
import { glanceOf } from "@/lib/game/glance";
import { asSeat, botsSay, columns, inOrder, nightAt, ours, usIn, type Night } from "@/lib/game/show-us";
import { HowWereDoing, type DoingCell, type DoingColumn, type DoingDoor } from "../../couch/us/how-were-doing";
import type { GameView } from "../../data";
import { ordinal } from "../../games";
import type { ShowData } from "../use-show";
import { ownLine, type OwnLine } from "./solo";

export interface Player {
  id: string;
  name: string;
  you: boolean;
}
/** Everybody who's in one of our games, by the names they go by here. */
export const playersIn = (all: GameView[], me: string, nameFor: (id: string, was: string) => string): Player[] => [
  ...new Map(all.flatMap((g) => usIn(g).map((r) => [r.userId!, { id: r.userId!, name: r.userId === me ? "You" : nameFor(r.userId!, r.name), you: r.userId === me }] as const))).values(),
];
/** Somebody's line in a game, as their own phone would have it; null where they aren't in it. */
export function lineOfSeat(show: ShowData, g: GameView, who: string): OwnLine | null {
  const r = g.table.find((x) => x.userId === who && !x.bot);
  return r ? ownLine(show, asSeat(g, r.playerId)) : null;
}
/** What an episode gave somebody in a game; null where they aren't in it, or it isn't theirs yet. */
export function nightOf(g: GameView, who: string, n: number): Night | null {
  const r = g.table.find((x) => x.userId === who && !x.bot);
  return r ? nightAt(g, glanceOf(g, { watcher: true }).design, r.playerId, n) : null;
}
/** A night as a number, to set beside a friend's; null for one that isn't one (a tick, a win). */
export const nightNum = (x: Night | null): number | null => {
  const n = x && !x.mark ? Number(x.text.replace("−", "-").replace(/[+$,]/g, "")) : NaN;
  return Number.isFinite(n) ? n : null;
};
/** The best of a night, to stay bright: null where nobody's stands out (a tick, or everybody the same). */
export const bestNight = (xs: (Night | null)[]): number | null => ((ns) => (new Set(ns).size > 1 ? Math.max(...ns) : null))(xs.map(nightNum).filter((n): n is number => n !== null));

/** `games`: every one of the couch's here, yours and the ones you aren't in. `seenOf`: how far a friend who's behind you has got. */
export function OurTable({ show, games, me, nameOf, nameFor, seenOf, ep, over, aside, under, doors, onMe, onPerson, onGame }: {
  show: ShowData;
  games: GameView[];
  me: string;
  nameOf: (g: GameView) => string;
  nameFor: (id: string, was: string) => string;
  seenOf: (id: string) => string | null;
  ep: number | null;
  over: boolean;
  aside: ReactNode;
  /** Said under the heading (why no move's asked for yet). */
  under?: ReactNode;
  doors: DoingDoor[];
  /** Your own line: how your season's gone. */
  onMe: () => void;
  onPerson: (id: string) => void;
  onGame: (g: GameView) => void;
}) {
  const all = ours(games);
  if (!all.length) return null;
  const cols = columns(all);
  const one = all.length === 1 && ep !== null && all[0].through === ep ? all[0] : null;
  const people = inOrder(playersIn(all, me, nameFor), all);
  const line = new Map(people.flatMap((p) => cols.map((g) => [`${p.id}|${g.leagueId}`, lineOfSeat(show, g, p.id)] as const)));
  const lineOf = (p: Player, g: GameView) => line.get(`${p.id}|${g.leagueId}`) ?? null;

  const placeCell = (p: Player, g: GameView): DoingCell => {
    const x = lineOf(p, g);
    if (!x?.place) return { n: null };
    const outAt = x.place.word === "Out" ? g.table.find((r) => r.userId === p.id)?.outAt : null;
    return { n: x.place.word, note: (outAt != null ? epName(show.words, outAt, "short") : x.cell) ?? undefined, lit: x.place.first, won: x.place.word === "Won", onOpen: () => onGame(g) };
  };
  const nights = new Map(one ? people.map((p) => [p.id, nightOf(one, p.id, ep!)] as const) : []);
  const best = bestNight([...nights.values()]);
  const nightCell = (p: Player, g: GameView): DoingCell => {
    const x = nights.get(p.id);
    if (!x) return { n: null };
    return x.mark ? { n: x.say, mark: x.mark, onOpen: () => onGame(g) } : { n: x.text, lit: best === null || nightNum(x) === best, onOpen: () => onGame(g) };
  };
  const columns_: DoingColumn[] = [...(one ? [{ key: "night", label: epTitle(show.words, ep!, "short"), night: true }] : []), ...cols.map((g) => ({ key: g.leagueId, label: nameOf(g), named: true }))];
  const bots = cols.flatMap((g) => botsSay(g, nameOf(g), ordinal, (r) => (r.userId ? nameFor(r.userId, r.name) : r.name)) ?? []);
  return (
    <HowWereDoing
      title={over ? "How we did" : "How we’re doing"}
      aside={aside}
      under={under}
      what="Place"
      order={all.length > 1 ? `Most 1sts first${all.length > cols.length ? `, all ${all.length} games` : ""}` : null}
      cols={columns_}
      people={people.map((p) => ({
        id: p.id,
        name: p.name,
        you: p.you,
        line: p.you ? null : seenOf(p.id),
        cells: [...(one ? [nightCell(p, one)] : []), ...cols.map((g) => placeCell(p, g))],
        onOpen: p.you ? onMe : () => onPerson(p.id),
      }))}
      foot={bots.length ? bots.join(" ") : undefined}
      doors={doors}
    />
  );
}
