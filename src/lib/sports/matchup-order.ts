// The order your matchups in a league stand in (src/new/sports/your-games.tsx: a card's stakes on Schedule). Pure: tests/sports-matchup-order.test.js.

/** When the one game a game of yours is on starts: its next start, or once it's begun, when it did. The read says both (server/sports/mine.ts
 *  GameTimes); asked for the next alone, every game that was over stood as if nobody knew when it was played (BACKLOG 897, 898). */
export const startOf = (t: { next: string | null; at?: string | null }): string | null => t.next ?? t.at ?? null;

type Placed = { at: string | null; title: string };
const when = (m: { at: string | null }) => (m.at ? Date.parse(m.at) : Infinity);
/** By when they start, one nobody knows the time of last; two at once by name. */
export const byStart = (a: Placed, b: Placed): number => when(a) - when(b) || a.title.localeCompare(b.title);
