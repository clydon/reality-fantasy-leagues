import type { Move } from "../data";
import { paths } from "../routes";
import { moveCard } from "../show/moves";

/** Where a move goes in one tap (the design round's step 7): its own page (the draft room, waivers, the blind draft), else
 *  the show with that move's sheet open (show/dock.tsx reads `?moves=`), else the show (its strip). */
export function moveHref(m: Move, seasonId: string): string {
  const card = moveCard(m, seasonId, false);
  if (card.href) return card.href;
  if (card.tab) return `${paths.show(seasonId, "tonight")}?moves=${card.tab}&game=${m.leagueId}`;
  return paths.show(seasonId, "tonight");
}
