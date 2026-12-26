// The kinds of game a season's played back as, for everybody (docs/PLAN-play.md, "Kept for everyone"): the Games page says how each would be going (what-if-words.ts has its
// sentence), and Start a game's page of it can play it (new/play/replay.tsx). Each has something to say by the second episode (a guess the finale settles has none until then). In the order
// they're made; eleven, so a season's are in within a couple of minutes at the lowest priority. The admins' wall (Find › The wall) plays every kind there is.
export const WALL_KINDS = ["pool", "outlast", "guillotine", "fantasy", "coop", "hat", "market", "bank", "h2h", "picks", "majority"];

type Week = { table?: { playerId: string; total?: number; outAt?: number | null }[]; coop?: { lives: number; of: number } | null };
/** The first episode by which something has happened: a cut has sent somebody out, the couch has lost a life, or anybody's score has moved from
 *  where it started; null while the game's standing still (an Outlast on a show nobody has left). */
export function happensAt(run: { from: number; weeks: unknown[] }, picture: string | null): number | null {
  const weeks = run.weeks as Week[];
  const start = new Map((weeks[0]?.table ?? []).map((r) => [r.playerId, r.total ?? 0]));
  const k = weeks.findIndex((w, i) => {
    if (!i) return false;
    const table = w.table ?? [];
    if (picture === "cut") return table.some((r) => r.outAt != null);
    return (!!w.coop && w.coop.lives < w.coop.of) || table.some((r) => (r.total ?? 0) !== (start.get(r.playerId) ?? 0));
  });
  return k < 1 ? null : run.from + k - 1;
}
