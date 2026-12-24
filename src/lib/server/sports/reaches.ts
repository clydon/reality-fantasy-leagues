import { hadBy, reached, type Reach } from "@/lib/sports/late";

// When each game's plays reached this server, as this process has read them (live-lines.ts notes each new answer of ESPN's): what shuts a call for
// people watching live (lib/sports/late.ts). In memory only; a restart knows from its first read on. On globalThis, since two routes may
// each have a copy of this module.

const store = globalThis as unknown as { gysReaches?: Map<string, Reach> };
const reaches = (store.gysReaches ??= new Map());
const MOST = 50;

export function noteReach(event: string, at: number, plays: { at?: string | null }[] | undefined): void {
  if (!plays?.length) return;
  const log = reached(reaches.get(event) ?? [], at, Math.max(...plays.map((p) => (p.at ? Date.parse(p.at) : 0))));
  reaches.delete(event);
  reaches.set(event, log);
  if (reaches.size > MOST) reaches.delete(reaches.keys().next().value!);
}
/** When this server first had the game as far as `t`; null when it doesn't know. */
export const hadAt = (event: string, t: number): number | null => hadBy(reaches.get(event) ?? [], t);
