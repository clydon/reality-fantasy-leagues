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
/** ESPN has a play up within a minute or so of its happening; never this long after. */
const MOST_BEHIND_MS = 3 * 60_000;
/** Its newest play's this fresh: the game's going on, and its plays' own times are the wall's (a recording's replayed aren't). */
const GOING_MS = 10 * 60_000;

/** When this server first had the game as far as `t`; null when it doesn't know. Just started, or with nobody asking for a while, it may only
 *  have heard long after the phones did: then it's no later than a play can take to come, so a call long shut isn't one that's only just been. */
export function hadAt(event: string, t: number, now = Date.now()): number | null {
  const log = reaches.get(event) ?? [];
  const had = hadBy(log, t);
  return had != null && now - log[log.length - 1].to < GOING_MS ? Math.min(had, t + MOST_BEHIND_MS) : had;
}
