// A slate's games still to start, counted whole (release 1.1, the NBA live test: the start pack lists only the next 16 games, so a
// week's Pick'em setup said "all 15" of the NBA's 53). game-words.ts packs each episode's count; Start a game's setup and its
// sentence count a span's from it.

/** Each episode's games still to start, by episode. */
export function toStartBy(all: { episode: number; started: boolean }[]): Record<number, number> {
  const out: Record<number, number> = {};
  for (const g of all) if (!g.started) out[g.episode] = (out[g.episode] ?? 0) + 1;
  return out;
}

/** A span's games still to start, from each episode's count (`to` null: to the end). */
export function weekCount(toStart: Record<number, number>, span: { from?: number; to?: number | null }): number {
  return Object.entries(toStart).reduce((t, [e, k]) => ((span.from != null && Number(e) < span.from) || (span.to != null && Number(e) > span.to) ? t : t + k), 0);
}
