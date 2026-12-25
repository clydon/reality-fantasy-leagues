import type { GameView } from "../../data";
import type { ShowData } from "../../screens/show-space";
import { gameLine } from "../board";
import { movesOf } from "../night";

/** How you stand in a game as a row on Tonight says it: the Games tab's own line (board.tsx gameLine), so a number here is the number there. */
export interface Standing {
  /** Your place ("3rd", "Tied 1st"), or what leads instead of one ("Out"); null before anything's counted. */
  chip: string | null;
  won: boolean;
  /** "16.5 points · 3 behind Jordan"; before it starts, when it does. */
  fact: string;
  /** How many are playing. */
  of: number;
  /** Places moved over the last episode you've seen, up positive; 0 for none, or before a second. */
  moved: number;
}

export function standingOf(show: ShowData, g: GameView): Standing | null {
  if (!g.you) return null;
  const l = gameLine(show, g, !!g.draftSoon);
  const me = g.table.find((r) => r.you)?.playerId;
  // (A game over a cut or by its records has no last place to have moved from: movesOf says so with nothing.)
  return { chip: l.chip, won: l.won, fact: l.fact, of: g.table.length, moved: (me && movesOf(g, g.through)?.get(me)) || 0 };
}
