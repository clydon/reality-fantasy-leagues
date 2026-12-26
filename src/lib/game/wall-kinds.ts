// The kinds of game a season's played back as, for everybody (docs/PLAN-play.md, "Kept for everyone"): the Games page says how each would be going (what-if-words.ts has its
// sentence), Start a game's page of it can play it (new/play/replay.tsx), and Surprise me deals them (new/play/surprise.tsx). Each has something to say by the second episode or so (a guess the
// finale settles has none until then). In the order they're made, the ones most people would play first: a season's are in within some minutes at the lowest priority, the first eleven in a
// couple. There were only the eleven till 2026-12-26 (the user: "I feel like I've seen repeats": nine of them on Below Deck, where nobody's voted out). Not here: bingo, which isn't promoted,
// and what's for one person alone. The admins' wall (Find › The wall) plays every kind there is.
export const WALL_KINDS = [
  ...["pool", "outlast", "guillotine", "fantasy", "coop", "hat", "market", "bank", "h2h", "picks", "majority"],
  ...["draft", "teams", "race", "lives", "double", "props", "sheet", "h2hpicks", "cap", "twist", "jackpot", "traitors", "bounty", "objectives", "auction", "norepeat", "pot", "parlay", "onemoment", "bestball", "reverse", "trivia"],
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
