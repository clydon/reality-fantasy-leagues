import type { LeagueState } from "@/lib/game/types";

// A group's record on a moment (docs/PLAN-player-stats.md, a group answer: "Which tribe wins immunity?"; the mock's t-group): over
// the episodes counted, in how many someone on the group then had it, and how many episodes the group was there for. Who's on which
// group comes from each episode's moves (state.episodes[].groups: GroupLogic's changes), replayed from everyone's starting group,
// so a swap or a merge counts each episode for the group it was. Pure: the server runs it on a viewer's copy (nothing past the mark).

export interface GroupRecord {
  /** Episodes in which someone then on the group had the moment. */
  n: number;
  /** Episodes the group had anyone on it. */
  of: number;
}

/** Each group's record on the moments `keys` (the stats' event types), through episode `through`. */
export function groupRecords(state: Pick<LeagueState, "castaways" | "episodes">, keys: string[], through: number): Record<string, GroupRecord> {
  const want = new Set(keys);
  const eps = [...state.episodes].filter((e) => e.number <= through).sort((a, b) => a.number - b.number);
  // Each person's group going in: their starting one (startTribeId while they've moved, else tribeId), then each move in turn.
  const now = new Map<string, string | null>(state.castaways.map((c) => [c.id, (c as { startTribeId?: string | null }).startTribeId !== undefined ? ((c as { startTribeId?: string | null }).startTribeId ?? null) : (c.tribeId ?? null)]));
  const out: Record<string, GroupRecord> = {};
  for (const e of eps) {
    for (const g of e.groups ?? []) now.set(g.castawayId, g.tribeId ?? null);
    const there = new Set([...now.values()].filter((t): t is string => !!t));
    const hit = new Set<string>();
    for (const ev of e.scoringEvents ?? []) {
      if (!want.has(ev.type)) continue;
      const t = now.get(ev.castawayId);
      if (t) hit.add(t);
    }
    for (const t of there) {
      const r = (out[t] ??= { n: 0, of: 0 });
      r.of++;
      if (hit.has(t)) r.n++;
    }
  }
  return out;
}
