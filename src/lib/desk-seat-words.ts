// Words a game's seats share between the desk's server and its screens (docs/PLAN-desk-parity.md part 6b).

/** Why no account can be linked to a seat in a game on no couch, else null: a practice game, a public pool. */
export const noLinkFor = (solo: string | null | undefined): string | null =>
  solo === "practice" ? "A practice game is its maker's alone" : solo === "public" ? "A public pool is joined from its show's Games tab" : null;

/** What putting somebody back costs, said before it's done: the episodes played while they were out (their names), in a game with a pick each. */
export const missedLine = (episodes: string[]): string =>
  episodes.length === 1
    ? `${episodes[0]} was played while they were out, so it counts as missed.`
    : episodes.length <= 3
      ? `${episodes.slice(0, -1).join(", ")} and ${episodes[episodes.length - 1]} were played while they were out, so they count as missed.`
      : `${episodes.length} episodes were played while they were out, ${episodes[0]} to ${episodes[episodes.length - 1]}, so they count as missed.`;
