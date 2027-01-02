// Who to root for on a game (docs/design-round/watch-along-one-spec.md, "Your night"): whoever helps you in the most of your games on it, by what those games hold: somebody on your team in one, one of the players
// you named in another, a side you said wins. Pure: the watch along draws it, tests/night-root.test.js reads it.

export interface Held { id: string; name: string; last?: string | null; number: string | null; photo: string | null; points: number | null }
/** What one of your games has on this one: your people in it, and the side you said. */
export interface OnThis { people: Held[]; side: string | null }
export type Root = { kind: "player"; who: Held; games: number } | { kind: "side"; id: string; games: number } | null;

/** Of two people the same, whoever's scored you the most in it already, then yours in your own order. A side said both ways is nobody to root for but by what's left over; and a side only where it's in more of your games than any one person is. */
export function rootOn(games: OnThis[]): Root {
  const people = new Map<string, { who: Held; games: number; points: number }>(), sides = new Map<string, number>();
  for (const g of games) {
    for (const who of new Map(g.people.map((p) => [p.id, p])).values()) {
      const x = people.get(who.id);
      people.set(who.id, { who: x?.who ?? who, games: (x?.games ?? 0) + 1, points: (x?.points ?? 0) + (who.points ?? 0) });
    }
    if (g.side) sides.set(g.side, (sides.get(g.side) ?? 0) + 1);
  }
  const [best] = [...people.values()].sort((a, b) => b.games - a.games || b.points - a.points);
  const [side, other] = [...sides].sort((a, b) => b[1] - a[1]), left = side ? side[1] - (other?.[1] ?? 0) : 0;
  if (left > (best?.games ?? 0)) return { kind: "side", id: side[0], games: side[1] };
  return best ? { kind: "player", who: best.who, games: best.games } : null;
}
