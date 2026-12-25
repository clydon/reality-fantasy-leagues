import { canBid } from "@/lib/sports/game-ways";
import { lineOf, type BoardSeason, type Spec } from "./game-board";
import type * as Catalogue from "./start-gallery/index.js";

// What the block and its sheets ask the catalogue with (docs/design-round/game-board-shape.md): the season's page, where it is, and what a sport has no screen for yet, so it's never offered. The same
// for a game nobody's made and one that's there, on the phone and on the server.

/** Bid for where nobody can bid (soccer, a team with no lineup): one made so already goes on as it is. */
export const bidsAnyway = (s: Spec, sport: string | null): boolean => !!sport && s.get?.order === "auction" && !canBid(s as Catalogue.Spec, sport);

/** `anyway`: the game as it is was made so (bidsAnyway), and nothing about it is held to this. */
export const factsFor = (C: typeof Catalogue, page: Parameters<typeof Catalogue.pageFacts>[0], se: BoardSeason, sport: string | null, anyway = false): Catalogue.PageFacts =>
  C.pageFacts(page, { line: lineOf(se), ...(sport && !anyway ? { holds: (s: Catalogue.Spec) => (bidsAnyway(s as Spec, sport) ? "There’s nowhere to bid in this one yet" : null) } : {}) });
