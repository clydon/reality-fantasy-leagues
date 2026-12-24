// An episode's vote as it was cast (docs/design-round/looks-show.md, 2): everybody somebody voted for, with who did. Pure: tests/episode-votes.test.js.
import type { RecordVotes } from "@/lib/server/episode-record";

export interface VotedFor {
  name: string;
  /** Voted for together with them (a pair up for it as one). */
  mate?: string;
  /** How many voted for them: what the pages count, or the names they give where there are more of those. 0: some, how many isn't known. */
  votes: number;
  /** Who did, as far as the pages say. */
  by: string[];
  /** Votes nobody's name is given for. */
  unnamed: number;
  /** It sent them home. */
  out: boolean;
  /** More votes than whoever it did send home, and still there: they didn't count (an idol), which is the night's news. */
  stayed: boolean;
}

/** Whoever got votes that night: who it sent home first, then the most. Null where the pages don't say who anybody voted for. */
export function votedFor(v: RecordVotes | undefined): VotedFor[] | null {
  if (!v?.wrote.length) return null;
  const by = new Map<string, string[]>();
  for (const [who, to] of v.wrote) if (!by.get(to)?.includes(who)) by.set(to, [...(by.get(to) ?? []), who]);
  const counted = new Map(v.against);
  const rows = [...new Set([...by.keys(), ...v.against.filter(([, n]) => n > 0).map(([name]) => name)])]
    .map((name) => {
      const names = by.get(name) ?? [];
      // (Two votes on one night: somebody's name is there once, and their count twice.)
      const votes = Math.max(counted.get(name) ?? 0, names.length);
      return { name, votes, by: names, unnamed: votes - names.length, out: v.out.includes(name) };
    });
  const sent = rows.filter((r) => r.out);
  const most = Math.max(0, ...sent.map((r) => r.votes));
  const some = (v.got ?? []).filter((name) => !rows.some((r) => r.name === name)).map((name) => ({ name, votes: 0, by: [] as string[], unnamed: 0, out: v.out.includes(name) }));
  const mates = new Map(v.pairs ?? []);
  return [...rows.map((r) => (mates.has(r.name) ? { ...r, mate: mates.get(r.name) } : r)), ...some]
    .map((r) => ({ ...r, stayed: !r.out && sent.length > 0 && (r.votes > most || !r.votes) }))
    .sort((a, b) => Number(b.out) - Number(a.out) || b.votes - a.votes || a.name.localeCompare(b.name));
}
