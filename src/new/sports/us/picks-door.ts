"use client";

import { couches, useAfterCouch } from "../../data";
import { useNav } from "../../nav";
import { paths } from "../../routes";
import type { CouchTable } from "@/lib/sports/couch-picks";
import { toTheMove } from "../door";
import { useStartSport } from "../start";

/** The way to the week's own picks (docs/design-round/league-games-spec.md, 6: nobody has to start them): your sheet of them; one of the couch's, which you
 *  walk into; else one's started for all of you. All picked with no sheet of yours (one at a time, on Schedule), it's the week's games, where yours are.
 *  Resolves once you're on your way. */
export function usePicksDoor(league: string, couchId: string | null, due: CouchTable["due"], onWeek: (round: string) => void): () => Promise<void> {
  const nav = useNav();
  const after = useAfterCouch();
  const { start } = useStartSport();
  return async () => {
    const sheet = due?.sheet;
    if (due && !due.left && !sheet?.mine) return onWeek(due.round.key);
    if (!sheet || !couchId) return start({ league, slate: {}, game: "pickem", only: true });
    if (!sheet.mine) {
      await couches.joinGame(couchId, sheet.leagueId, {});
      void after();
    }
    const page = paths.gamePage(sheet.seasonId, sheet.leagueId);
    nav.push(due.left ? toTheMove(page, "questions") : page);
  };
}
