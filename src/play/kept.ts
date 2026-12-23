// The game that comes with the page (docs/PLAN-guests.md, "When something's away"): what there is to play with ESPN away, or with nothing on and
// nothing finished to read. Read already (facts.ts), so it needs nobody. Written by scripts/play/keep-game.js, which picks nothing: --event says.
import type { ProjectedPlayer } from "../lib/sports/projections";
import type { Card } from "./board";
import type { Facts } from "./facts";
import WHICH from "./kept-card.json";

export const KEPT = WHICH.event;
export const keptCard = (when: (starts: number) => string): Card => ({ event: WHICH.event, mode: "back", teams: WHICH.teams, starts: WHICH.starts, when: when(WHICH.starts) });

let asked: Promise<{ facts: Facts; averages: ProjectedPlayer[] }> | null = null;
/** The whole of it, asked for once: ahead of time, while the door's being read. */
export function kept() {
  asked ??= import("./kept-game.json").then((m) => m.default as unknown as { facts: Facts; averages: ProjectedPlayer[] });
  asked.catch(() => (asked = null));
  return asked;
}
