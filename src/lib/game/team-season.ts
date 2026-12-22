// A lineup game's season, castaway by castaway, for one seat (lane 7, part 7 (2); docs/design-round/l7-p7-page-shape.md): who you
// held, how often you started them, what they scored for you while started and on your bench, the one reason that scored most, and
// who else held them. Read from the game's own table (TableRow.weeks: each scored episode's starters with their points and why, and
// the bench's points), so it's the game's scoring and never the castaway's raw season.
import type { LineupWeek } from "./game-view";

interface Seat {
  playerId: string;
  weeks: LineupWeek[];
}

/** What your predictions added over the season (the table's weeks count them apart from the lineup), so Your team adds up. */
export function predictionsOf(rows: Seat[], you: string): number {
  return r1((rows.find((r) => r.playerId === you)?.weeks ?? []).reduce((t, w) => t + (w.predictions || 0), 0));
}

export interface TeamSeasonRow {
  id: string;
  /** Episodes you started them. */
  starts: number;
  /** Episodes they were yours (started or on your bench). */
  held: number;
  /** What they scored for you while started. */
  points: number;
  /** What they scored on your bench (didn't count). */
  bench: number;
  /** The scoring reason that scored most for you, in the row's direction (most points for a castaway up on the season, most against
   *  for one down), and the episodes it scored in ("Immunity win", 3). Labels without points (an older read) count 1 a mention. */
  why: { label: string; times: number } | null;
  /** Everyone else who held them at some point (started or benched), by playerId, in the order given. */
  others: string[];
}

const r1 = (x: number) => Math.round(x * 10) / 10;

/** Your castaways over the season, most points for you first (then most starts, then held longest); never started, last. */
export function teamSeasonOf(rows: Seat[], you: string): TeamSeasonRow[] {
  const me = rows.find((r) => r.playerId === you);
  if (!me || !me.weeks.length) return [];
  const by = new Map<string, TeamSeasonRow & { whys: Map<string, { pts: number; times: number }> }>();
  const row = (id: string) => {
    let x = by.get(id);
    if (!x) by.set(id, (x = { id, starts: 0, held: 0, points: 0, bench: 0, why: null, others: [], whys: new Map() }));
    return x;
  };
  for (const w of me.weeks) {
    for (const s of w.started) {
      const x = row(s.id);
      x.starts++;
      x.held++;
      x.points += s.points;
      s.why.forEach((l, i) => {
        const was = x.whys.get(l) ?? { pts: 0, times: 0 };
        x.whys.set(l, { pts: was.pts + (s.whyPts?.[i] ?? 1), times: was.times + 1 });
      });
    }
    for (const b of w.bench) {
      const x = row(b.id);
      x.held++;
      x.bench += b.points;
    }
  }
  for (const other of rows) {
    if (other.playerId === you) continue;
    const had = new Set(other.weeks.flatMap((w) => [...w.started.map((s) => s.id), ...w.bench.map((b) => b.id)]));
    for (const x of by.values()) if (had.has(x.id)) x.others.push(other.playerId);
  }
  return [...by.values()]
    .map(({ whys, ...x }) => {
      // The reason that scored most in the row's direction; a tie goes to the one named first in the season.
      const dir = x.points < 0 ? -1 : 1;
      let why: TeamSeasonRow["why"] = null;
      let best = 0;
      for (const [label, w] of whys) if (w.pts * dir > best) (best = w.pts * dir), (why = { label, times: w.times });
      return { ...x, points: r1(x.points), bench: r1(x.bench), why };
    })
    .sort((a, b) => Number(!a.starts) - Number(!b.starts) || b.points - a.points || b.starts - a.starts || b.held - a.held);
}

/** Who else had them, said only when it's unusual: nobody ("only you"), or one or two of the others by name; nothing when most did. */
export function othersWords(others: string[], field: number, name: (playerId: string) => string): string | null {
  if (!others.length) return field > 1 ? "only yours" : null;
  if (others.length >= field - 1 || others.length > 2) return null;
  return `also ${others.map((id) => `${name(id)}'s`).join(" and ")}`;
}
