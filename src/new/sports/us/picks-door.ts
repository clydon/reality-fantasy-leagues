"use client";

import { useWeekPick } from "../../data";
import { useNav } from "../../nav";
import { paths } from "../../routes";
import type { CouchTable } from "@/lib/sports/couch-picks";
import { toTheMove } from "../door";

/** The way to the week's own picks (docs/design-round/league-games-spec.md, 6): the couch's one sheet for it, with a seat of yours in it from your first
 *  tap; nobody has to have started it. All picked with no sheet of yours (one at a time, before there was one for everybody), it's the week's games,
 *  where yours are. `next`: a game of that week still to start. Resolves once you're on your way. */
export function usePicksDoor(league: string, couchId: string | null, due: CouchTable["due"], next: string | null, onWeek: (round: string) => void): () => Promise<void> {
  const nav = useNav();
  const { open } = useWeekPick(couchId, league);
  return async () => {
    const mine = due?.sheet?.mine ? due.sheet : null;
    if (due && !due.left && !mine) return onWeek(due.round.key);
    const sheet = mine ?? (next ? (await open(next)).sheet : null);
    if (!sheet) throw new Error("There’s nothing to pick just now");
    const page = paths.gamePage(sheet.seasonId, sheet.leagueId);
    nav.push(due?.left ? toTheMove(page, "questions") : page);
  };
}
