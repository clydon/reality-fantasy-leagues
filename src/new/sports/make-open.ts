// Opening Make a game (src/new/sports/make-game.tsx) from any of its doors: a game's sheet, the live view's game button, the Games
// tab's On now. Its own module so a door imports no more than this.

export interface MakeTarget {
  league: string;
  event: string;
  /** Take a sip on it, where it's opened from its watch along (src/new/sip). */
  sip?: () => void;
}

let current: { t: MakeTarget | null; n: number } = { t: null, n: 0 };
const listeners = new Set<() => void>();

/** Open Make a game on a game (null closes it). */
export function openMakeGame(t: MakeTarget | null) {
  current = { t, n: current.n + (t ? 1 : 0) };
  listeners.forEach((l) => l());
}
export const subscribeMake = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));
export const makeOpen = () => current;
