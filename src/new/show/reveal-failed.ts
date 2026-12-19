// What the own-pace Reveal says about the games it didn't move (pace-plate.tsx usePaceReveal), the pure half: each game named with its
// reason, games that share a reason together, at most three names a reason ("and 2 more"); the ones asking again can fix last, beside
// Try again, which says which it retries when it isn't all of them (the branch review, 2026-12-18: "didn't reveal in 2 games" gave the
// first game's reason alone, and Try again retried only some of them without saying so).

export interface FailedGame {
  name: string;
  error: string;
  /** Asking again may work (a write that broke); otherwise its reason says what to do first. */
  retry: boolean;
}

const andList = (xs: string[]) => (xs.length < 3 ? xs.join(" and ") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
const named = (xs: string[]) => (xs.length > 3 ? `${xs.slice(0, 2).join(", ")} and ${xs.length - 2} more` : andList(xs));

/** "Ep 4 didn't reveal in Pool 6 and Pool 7 · Couldn't reveal it", or with reasons that differ, "Ep 4 didn't reveal in 3 games · Pool 8:
 *  Pick your team first · Pool 6 and Pool 7: Couldn't reveal it". `again`: Try again's words, null when asking again can't help. */
export function failedWords(ep: string, games: FailedGame[]): { text: string; again: string | null } {
  // By reason, in the order they came; the ones a retry can fix after the rest, so Try again sits beside them.
  const groups: { error: string; retry: boolean; names: string[] }[] = [];
  for (const g of games) {
    const at = groups.find((x) => x.error === g.error && x.retry === g.retry);
    if (at) at.names.push(g.name);
    else groups.push({ error: g.error, retry: g.retry, names: [g.name] });
  }
  groups.sort((a, b) => Number(a.retry) - Number(b.retry));
  const text =
    groups.length === 1
      ? `${ep} didn't reveal in ${named(groups[0].names)} · ${groups[0].error}`
      : `${ep} didn't reveal in ${games.length} games · ${groups.map((x) => `${named(x.names)}: ${x.error}`).join(" · ")}`;
  const retried = games.filter((g) => g.retry).length;
  const again = !retried ? null : retried === games.length ? "Try again" : retried === 1 ? "Try that one again" : `Try those ${retried} again`;
  return { text, again };
}
