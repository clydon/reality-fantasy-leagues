import type { LobbyTile } from "@/lib/lobbies";

// How many of a lobby's are real people, for whoever knows to look (the owner, 2026-12-28: "Maybe something you only know.. if you know"): a faint dot each along the foot of its Join, all the same, and nothing anywhere that
// says what they are, to a screen reader either. No React in it, so the front page's file can draw the same. tests/lobby-tiles.test.js.

/** Four at the most: with four real people every bot has gone, so it says everybody in it's real, and from five the number says how many. */
const MOST = 4;
/** Past these the number's of everybody playing it, in every lobby of its kind (lib/server/show-lobbies.ts): real, all of them. */
const LOBBY = 10;
/** How many dots, from a lobby's answer: who's in the one you'd walk into. (A watch along says how many are in it in words.) */
export function dotsOf(t: Pick<LobbyTile, "open" | "seats"> & Partial<Pick<LobbyTile, "playing" | "watch">>): number {
  const real = t.open !== true || t.watch ? 0 : (t.playing ?? 0) > LOBBY ? t.playing! : (t.seats?.people ?? 0);
  return Math.min(MOST, real);
}
/** Those with somebody real in them first, and otherwise as they came. */
export const peopleFirst = <T,>(xs: readonly T[], tileOf: (x: T) => LobbyTile): T[] => {
  const real = (x: T) => Math.max(tileOf(x).seats?.people ?? 0, tileOf(x).playing) > 0;
  return [...xs.filter(real), ...xs.filter((x) => !real(x))];
};
