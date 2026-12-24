import { hadBy, reached, type Reach } from "@/lib/sports/late";

// When each game's plays reached this server, as this process has read them (live-proxy.ts notes each new answer of ESPN's, a phone's read or
// the server's own): what shuts a call for people watching live (lib/sports/late.ts). In memory only; a restart knows from its first read
// on. On globalThis, since two routes may each have a copy of this module.

const store = globalThis as unknown as { gysReaches?: Map<string, Reach> };
const reaches = (store.gysReaches ??= new Map());
const MOST = 50;

/** A game as it's just been read, as far as `to` (its last play's time). `tape`: a recording's, whose plays' times aren't the wall's. */
export function noteReach(event: string, at: number, to: number, tape = false): void {
  const log = reached(reaches.get(event) ?? [], at, to, tape);
  reaches.delete(event);
  reaches.set(event, log);
  if (reaches.size > MOST) reaches.delete(reaches.keys().next().value!);
}

/** When this server first had the game as far as `t`; null when it doesn't know. */
export const hadAt = (event: string, t: number): number | null => hadBy(reaches.get(event) ?? [], t);

type Stamped = { wallclock?: unknown }[];
/** How far a game's plays go in ESPN's own answer: its last play's time, or null with none. Read off the answer as it comes, so nothing's parsed
 *  again for it (a game's is about 150 ms of the live server's time). */
export function reachOf(answer: Record<string, unknown>): number | null {
  const { plays, drives } = answer as { plays?: Stamped; drives?: { previous?: { plays?: Stamped }[]; current?: { plays?: Stamped } } };
  let to = 0;
  const look = (all: unknown) => {
    if (Array.isArray(all)) for (const p of all as Stamped) if (typeof p?.wallclock === "string") to = Math.max(to, Date.parse(p.wallclock) || 0);
  };
  look(plays);
  if (Array.isArray(drives?.previous)) for (const d of drives.previous) look(d?.plays);
  look(drives?.current?.plays);
  return to || null;
}
