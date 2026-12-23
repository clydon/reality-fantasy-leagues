// How a couch has done on "who wins" in one league (docs/design-round/one-matchup-spec.md; the data lover before a pick): each person's right
// and wrong, a real game counted once however many of their games asked it (a week's picks and a game's own Pick'em said twice would be one
// pick told twice; two different answers on one game count as neither). A tie counts for nobody. Pure: tests/sports-pick-record.test.js.

export interface PickRow {
  userId: string;
  name: string;
  /** The game the answer's on, its season's episode having this one game or several. */
  event: string;
  /** Who won it (a side's id), or null for a tie or none said. */
  winner: string | null;
  /** The answer as stored: a side's id, or by game ({ [event]: side or { answer } }). */
  answer: unknown;
}

export interface PickRecord {
  userId: string;
  name: string;
  right: number;
  of: number;
}

const sideOf = (v: unknown, event: string): string | null => {
  if (typeof v === "string") return v;
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const x = (v as Record<string, unknown>)[event];
  const s = x && typeof x === "object" ? (x as { answer?: unknown }).answer : x;
  return typeof s === "string" ? s : null;
};

/** Best first (the share right, then how many), whoever has picked a game that's been decided. */
export function pickRecords(rows: PickRow[]): PickRecord[] {
  const by = new Map<string, { name: string; games: Map<string, { side: string | null; winner: string }> }>();
  for (const r of rows) {
    const side = sideOf(r.answer, r.event);
    if (!side || !r.winner) continue;
    const p = by.get(r.userId) ?? { name: r.name, games: new Map() };
    const was = p.games.get(r.event);
    p.games.set(r.event, { side: was && was.side !== side ? null : side, winner: r.winner });
    by.set(r.userId, p);
  }
  return [...by]
    .map(([userId, p]) => {
      const said = [...p.games.values()].filter((g) => g.side !== null);
      return { userId, name: p.name, right: said.filter((g) => g.side === g.winner).length, of: said.length };
    })
    .filter((x) => x.of > 0)
    .sort((a, b) => b.right / b.of - a.right / a.of || b.of - a.of || a.name.localeCompare(b.name));
}
