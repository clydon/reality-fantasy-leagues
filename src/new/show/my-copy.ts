// What this phone says of its copy of an episode, with everything it reads and writes there (lib/server/whose-copy.ts says what each is): how long it is,
// where they've said; on the airing itself, how far behind it they are; and what's unsure of their clock (lib/game/tv-clock.ts). The open watch along knows (watch-along.tsx), and the calls that go by its
// clock (data.ts) ask here, so no one of them can be sent without it.

export type MyCopy = { copy?: number; lag?: number; live?: 1; hold?: number; late?: number; show?: number; by?: string; mate?: string };

const says = new Map<string, () => MyCopy>();
const keyOf = (seasonId: string, n: number) => `${seasonId}:${n}`;

/** The open watch along says so, till it's closed. */
export function sayCopy(seasonId: string, n: number, of: () => MyCopy): () => void {
  const key = keyOf(seasonId, n);
  says.set(key, of);
  return () => void (says.get(key) === of && says.delete(key));
}
export const myCopy = (seasonId: string, n: number): MyCopy => says.get(keyOf(seasonId, n))?.() ?? {};
/** The same, for an address. */
export const copyQuery = (seasonId: string, n: number): Record<string, string> => Object.fromEntries(Object.entries(myCopy(seasonId, n)).map(([k, v]) => [k, String(v)]));
