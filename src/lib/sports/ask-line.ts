// The line of people who've asked for a question (docs/design-round/football-questions-spec.md, section 4): who's next in it. Every sport's, and pure. A room has its own copy of the line and works this
// out for itself (rooms/src/room.ts); so does every phone in it, from what the room hands round, and they have to come to the same one.
//
// Next is whoever's gone longest since one of theirs last came up, or since they came in where none has; level, whoever asked first. The same question's asked together: it goes at the earliest turn
// any of them had.

/** One of them: what's asked for, by everybody who has. */
export interface InLine {
  id: string;
  /** When each of them asked (ms), with when it was last their turn, in the order they asked. Only those that moved it up matter, so only they need be said; and what the second is measured in doesn't,
   *  so long as it's the same for all of the line (a room says how many are ahead of them and not the time itself, which would be somebody's: room.ts). */
  turns: [asked: number, since: number][];
}

/** One that's asked for this soon after the play that made a break is in for it. Questions come a second after this (call-prompt.ts SETTLE_MS), and by then every phone has heard of it. */
export const IN_TIME_MS = 7_000;

const sinceOf = (w: InLine, cut: number) => w.turns.reduce((n, [t, since]) => (t <= cut ? Math.min(n, since) : n), Infinity);
/** The line as it was at `cut`: who was in it by then, first first. */
export function inOrder<T extends InLine>(all: readonly T[], cut = Infinity): T[] {
  return all
    .filter((w) => w.turns[0]?.[0] <= cut)
    .map((w) => ({ w, since: sinceOf(w, cut) }))
    .sort((a, b) => a.since - b.since || a.w.turns[0][0] - b.w.turns[0][0])
    .map((x) => x.w);
}
/** Of everybody who asked for one, only those that moved it up. */
export function movedUp(turns: [asked: number, since: number][]): [asked: number, since: number][] {
  let least = Infinity;
  return [...turns].sort((a, b) => a[0] - b[0]).filter(([, since]) => since < least && ((least = since), true));
}
