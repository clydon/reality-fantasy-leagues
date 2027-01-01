import type { GameTwists } from "./game-twists";

// A team's captain as a screen works it out while you're changing your lineup or your team, before anything's saved: the server's own rule (ActiveRosterLogic.captainFor, BACKLOG 1186) on
// what the phone has. There's always one: whoever you named, while they're playing; else your first pick who is. Pure: tests/captain.test.js holds the two to the same answer.

export type CaptainRule = NonNullable<GameTwists["captain"]>;

/** Who can't be captain this time: last time's, in a game where nobody is twice in a row, while there's anybody else of `ids`. */
export const restingOf = (ids: readonly string[], cap: Pick<CaptainRule, "rests">): string | null => (cap.rests && ids.length > 1 && ids.includes(cap.rests) ? cap.rests : null);

/** The captain of these (the ones playing, or starting), `named` being whoever was tapped last (null: nobody). */
export function captainAmong(ids: readonly string[], cap: Pick<CaptainRule, "order" | "rests">, named: string | null | undefined): string | null {
  const rests = restingOf(ids, cap);
  const can = ids.filter((id) => id !== rests);
  return named && can.includes(named) ? named : (cap.order.find((id) => can.includes(id)) ?? can[0] ?? null);
}
