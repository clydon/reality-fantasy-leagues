import type { Move } from "../data";
import { paths } from "../routes";
import { moveCard } from "../show/moves";

/** Where a move goes in one tap (the design round's step 7): its own page (the draft room, waivers, the blind draft), else
 *  the show with that move's sheet open (show/dock.tsx reads `?moves=`), else the show (its strip). */
export function moveHref(m: Move, seasonId: string): string {
  const card = moveCard(m, seasonId, false);
  if (card.href) return card.href;
  if (card.tab) return `${paths.show(seasonId, "tonight")}?moves=${card.tab}&game=${m.leagueId}`;
  // Somebody new to pick: the faces, over the show.
  if (card.pick) return `${paths.show(seasonId, "tonight")}?moves=replace&game=${m.leagueId}`;
  // Something to answer: its sheet, over the show (the walk, 2026-12-23: it opened Tonight and left you to find it).
  if (card.sheet || card.call != null) return `${paths.show(seasonId, "tonight")}?moves=ask&game=${m.leagueId}`;
  return paths.show(seasonId, "tonight");
}
