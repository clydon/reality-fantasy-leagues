"use client";

// A sport's own two controls at the foot of a part, on a game nobody has moved in: whose players it picks from (Your team, Your pick), and what counts (Points). They're Start a game's
// (start/pick-from.tsx, what-counts.tsx), and each hands back the game as it would be; what's sent is only what was tapped (game-taps.ts).
import type { CellId, Spec } from "@/lib/game/game-board";
import { countsNow, fantasyOf } from "@/lib/game/block-facts";
import { isOpen, type Tap } from "@/lib/game/game-taps";
import type { Spec as Game } from "@/lib/game/start-gallery/index.js";
import type { GameBoard } from "../data";
import { PickFrom } from "../start/pick-from";
import { WhatCounts } from "../start/what-counts";

/** Whether this part has one of them on this game. */
export const sportWaysIn = (part: CellId | "people", g: GameBoard): boolean => (part === "points" ? !!g.facts.sport && isOpen(g.open, "counts") : (part === "team" || part === "pick") && !!g.whose && isOpen(g.open, "pick.from"));

export function SportWays({ part, g, onTap }: { part: CellId | "people"; g: GameBoard; onTap: (t: Tap) => void }) {
  const league = g.facts.sport;
  const spec = g.spec as Game;
  if (!league || !sportWaysIn(part, g)) return null;
  if (part === "points") return <WhatCounts spec={spec} league={league} points={fantasyOf(league)} onSpec={(s) => onTap({ counts: countsNow(s as Spec, league) })} />;
  return <PickFrom spec={spec} teams={g.whose!.teams} held={g.whose!.held} onSpec={(s) => onTap({ from: ((s as Spec).pool?.where?.teams as string[] | undefined) ?? null })} />;
}
