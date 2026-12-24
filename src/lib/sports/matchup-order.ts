// The order your matchups in a league stand in (src/new/sports/your-games.tsx: the Games tab's Your games and its Results, a card's stakes on
// Schedule). Pure: tests/sports-matchup-order.test.js.

/** When the one game a game of yours is on starts: its next start, or once it's begun, when it did. The read says both (server/sports/mine.ts
 *  GameTimes); asked for the next alone, every game that was over stood as if nobody knew when it was played (BACKLOG 897, 898). */
export const startOf = (t: { next: string | null; at?: string | null }): string | null => t.next ?? t.at ?? null;

type Placed = { at: string | null; title: string };
const when = (m: { at: string | null }) => (m.at ? Date.parse(m.at) : Infinity);
/** By when they start, one nobody knows the time of last; two at once by name. */
export const byStart = (a: Placed, b: Placed): number => when(a) - when(b) || a.title.localeCompare(b.title);

const inEast = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" });
const dayOf = (m: { at: string | null }) => (m.at ? inEast.format(new Date(m.at)) : "");
/** Of finished matchups, the newest game day's (the East's): what the Games tab's Results opens on, the days before it a tap away. */
export function newestDay<M extends { at: string | null }>(done: M[]): M[] {
  const newest = done.map(dayOf).sort().pop() ?? null;
  return done.filter((m) => dayOf(m) === newest);
}
