// Why somebody free is worth having, in words (docs/design-round/place-a-bet-spec.md), from what they've done as this game counts it: the most
// points of anyone free, else the best last time out of anyone free, else the one thing the show says of them (the rulebook's: "Won
// immunity ×2"). Nothing to say is null, never a made-up reason. Any show or sport. Pure: tests/waiver-worth.test.js.

export interface Free {
  id: string;
  total: number;
  /** Their points the last time they played (null: they haven't, or it isn't known). */
  last: number | null;
  tag: string | null;
}

export function whyWorth(id: string, free: Free[], episode: string): string | null {
  const me = free.find((x) => x.id === id);
  if (!me) return null;
  const top = Math.max(...free.map((x) => x.total));
  if (me.total > 0 && me.total === top) return free.filter((x) => x.total === top).length > 1 ? "Level for the most points of anyone free" : "Most points of anyone free";
  if ((me.last ?? 0) > 0 && me.last === Math.max(...free.map((x) => x.last ?? 0))) return `Best last ${episode} of anyone free: ${Math.round(me.last! * 10) / 10}`;
  return me.tag;
}
