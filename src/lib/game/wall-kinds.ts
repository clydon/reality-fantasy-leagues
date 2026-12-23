// The kinds of game the wall plays back (docs/PLAN-play.md, "Kept for everyone"), in the order the front offers them (new/couch/ready/ready.ts):
// each says something the ones before it don't, and each has a picture that moves by the second episode (a guess the finale settles has
// none until then, so those are dealt by the front alone). Eleven, so a season's are made
// in a couple of minutes at the lowest priority. The admins' wall (Find › The wall) plays every kind there is.
export const WALL_KINDS = ["pool", "outlast", "guillotine", "fantasy", "coop", "hat", "market", "bank", "h2h", "picks", "majority"];

/** The wall's kinds by how one feels to play, for somebody who knows the mood and not the name: five rows, each plain without a word more. */
export const FEELS: { id: string; name: string; kinds: string[] }[] = [
  { id: "tap", name: "One tap an episode", kinds: ["pool", "picks"] },
  { id: "once", name: "Pick once, then just watch", kinds: ["outlast", "hat"] },
  { id: "together", name: "All of us against the show", kinds: ["coop"] },
  { id: "drama", name: "Somebody goes every time", kinds: ["guillotine"] },
  { id: "numbers", name: "For people who love numbers", kinds: ["fantasy", "market", "h2h", "bank"] },
];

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
