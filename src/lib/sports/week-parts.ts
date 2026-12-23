// A week of games in two parts (BACKLOG 475; the user, 2026-12-13: a held score "could just be an ad hoc request rather than
// precatching it", and with hiding off "we load everything else and scores come last"). The hub read every game's score with its
// week, for everyone, and hid on the phone what you hadn't shown. Now:
//   - the schedule: who plays and when, nothing a result could be read from (no state, score, winner, record, clock or note), so
//     it's the same for an hour and a held score never reaches the phone;
//   - the results of the games you may see (shown, or with hiding off), asked for by their ids once the page is up.
// Pure: the week's route (api/sports/week), the phone's merge (src/new/sports/week-scores.ts) and the tests share it.

export interface PartSide {
  id: string;
  score: string | null;
  winner: boolean | null;
  record: string | null;
  /** Its points by period (lane 6 part 60): its score, a quarter at a time. */
  by?: number[];
}
export interface PartClock {
  period: number | null;
  display: string | null;
  detail: string | null;
  half: boolean;
}
export interface PartGame {
  id: string;
  league: string;
  state: "pre" | "in" | "post";
  final: boolean;
  called: string | null;
  note?: unknown;
  sides: PartSide[];
  clock: PartClock | null;
}

/** A game's result alone: its state, each side's score, winner and record, its clock while it's on. */
export interface GameResult {
  id: string;
  league: string;
  state: "pre" | "in" | "post";
  final: boolean;
  called: string | null;
  sides: PartSide[];
  clock: PartClock | null;
}

/** Who a side is: all a schedule says of it. By name, so a field somebody adds stays out till it's known to say nothing of how it went (its points by
 *  period came along with the schedule, unseen, on the branch that added them: found at the join of 2026-12-23). */
const WHO = new Set(["id", "name", "short", "abbreviation", "color", "home"]);
const whoOf = <S extends PartSide>(s: S): S => ({ ...(Object.fromEntries(Object.entries(s).filter(([k]) => WHO.has(k))) as S), score: null, winner: null, record: null });

/** The week with nothing a result could be read from: every game as before it starts (a game called off still says so). */
export function scheduleOnly<G extends PartGame, W extends { days: { day: string; games: G[] }[] }>(week: W): W {
  return {
    ...week,
    days: week.days.map((d) => ({
      ...d,
      games: d.games.map((g) => ({
        ...g,
        state: "pre" as const,
        final: false,
        clock: null,
        note: null,
        // Postponed or canceled is the schedule's; suspended is a game's state (begun, then stopped).
        called: g.called === "suspended" ? null : g.called,
        sides: g.sides.map(whoOf),
      })),
    })),
  };
}

const howOf = (s: PartSide) => ({ score: s.score, winner: s.winner, record: s.record, ...(s.by ? { by: s.by } : {}) });

/** The results of the asked games (their ids), from the week as read. */
export function resultsOf<G extends PartGame>(week: { days: { games: G[] }[] }, events: Set<string>): GameResult[] {
  const out = new Map<string, GameResult>();
  for (const d of week.days)
    for (const g of d.games)
      if (events.has(g.id) && !out.has(g.id))
        out.set(g.id, { id: g.id, league: g.league, state: g.state, final: g.final, called: g.called, sides: g.sides.map((s) => ({ id: s.id, ...howOf(s) })), clock: g.clock });
  return [...out.values()];
}

/** A schedule's games with the results that have come: a game with none stays as the schedule has it (before it starts). */
export function withResults<G extends PartGame>(games: G[], results: Map<string, GameResult>): G[] {
  return games.map((g) => {
    const r = results.get(g.id);
    if (!r) return g;
    const by = new Map(r.sides.map((s) => [s.id, s]));
    return { ...g, state: r.state, final: r.final, called: r.called ?? g.called, clock: r.clock, sides: g.sides.map((s) => ({ ...s, ...(by.get(s.id) ? howOf(by.get(s.id)!) : {}) })) };
  });
}
