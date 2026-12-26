"use client";

import { useMemo } from "react";
import { factsFor, turnsOn } from "@/lib/game/block-facts";
import type { BoardSeason } from "@/lib/game/game-board";
import type { BoardState } from "@/lib/game/game-taps";
import * as C from "@/lib/game/start-gallery/index.js";
import type { PageFacts } from "@/lib/game/start-gallery/index.js";

/** What the block and its sheets ask the catalogue with (block-facts.ts): the same one till something it goes by is different, since how far everything goes is worked out from it. `teams`: a sport's
 *  two, by id, where it's between the same two. */
export function useFacts(page: Parameters<typeof C.pageFacts>[0], se: BoardSeason, b: BoardState, sport: string | null | undefined, teams: readonly string[] | null = null): PageFacts {
  const league = sport ?? null;
  const on = turnsOn(b.spec, league);
  const pace = b.run.pace;
  const between = teams?.join() ?? "";
  return useMemo(() => factsFor(C, page, se, { sport: league, on, pace, teams: between ? between.split(",") : null }), [page, se, league, on, pace, between]);
}
