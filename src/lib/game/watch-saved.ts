// What a phone keeps of a watch along between one look at it and the next (watch-along.tsx, watch-return.tsx, and a game's: sports/place.ts): what they've said of their copy of a show, where they'd got to, and what's asked as they come back to it. One kept from before
// January 2027 ("Streaming or Live TV", "Watching a live recording with ads?") is read once as the answer it was: nobody's asked again, and somebody in the middle of an episode stays where they were. Pure (tests/watch-saved.test.js).

import { clockAt, MAX_RUNTIME_MS, type Clock } from "./watch-along";
import { spotAt, type Copy, type Spot } from "./tv-clock";

/** "Any ads in it?", for a show, and how long each episode of it says it is where they've typed it. `counts`: theirs plays every ad and has them in its time (tv-clock.ts). */
export interface Answer {
  copy: Exclude<Copy, "live"> | null;
  lengths: Record<number, number>;
  counts: boolean;
}
const COPIES = ["stream", "ads", "rec"] as const;
export function answerIn(v: unknown): Answer {
  const x = (v ?? {}) as { copy?: unknown; none?: unknown; counts?: unknown; lengths?: unknown };
  const copy = COPIES.find((c) => c === x.copy) ?? (x.none === true ? "stream" : x.none === false ? "ads" : null);
  const lengths = Object.fromEntries(Object.entries((x.lengths ?? {}) as Record<string, unknown>).filter((e): e is [string, number] => typeof e[1] === "number" && Number.isFinite(e[1])));
  return { copy, lengths, counts: x.counts === true && copy === "ads" };
}
/** Before they've said: some they have to sit through, since being wrong that way is only ever late. None on a channel that has none. */
export const unsaid = (withAds: boolean | null): Exclude<Copy, "live"> => (withAds === false ? "stream" : "ads");

/** Where they'd got to. `at`: the number on their television when they were last here, and `savedAt` when that was; the clock itself may have run on since. */
export interface Saved {
  at: number;
  savedAt: number;
  mode: "stream" | "live";
  clock: Clock;
  spot: Spot;
  /** The number on it when it's over; and how long it was on for. */
  runtimeMs: number;
  slot?: number;
  /** Something about it has been shown here: starting it can't be taken back any more. */
  told: boolean;
  /** They'd seen it already as it was put on. */
  again?: boolean;
  /** Live, from before the clock was the airing's own: how far behind it they were (ms). Put right once it's known when it went on the air (`liveSince`). */
  behind?: number;
}
export function savedIn(v: unknown): Saved | null {
  const x = v as (Partial<Saved> & { ad?: boolean; lagMs?: number }) | null;
  if (!x || !Number.isFinite(x.at) || (x.mode !== "stream" && x.mode !== "live")) return null;
  const at = x.at!, old = !x.spot, clock = x.clock && Number.isFinite(x.clock.at) ? x.clock : { at, since: null };
  return {
    at,
    savedAt: x.savedAt ?? 0,
    mode: x.mode,
    // (An ad break stood their clock still and not the airing.)
    clock: old && x.mode === "live" && x.ad ? { at, since: x.savedAt ?? null } : clock,
    spot: x.spot ?? spotAt(at),
    runtimeMs: x.runtimeMs ?? 60 * 60_000,
    ...(x.slot && { slot: x.slot }),
    told: x.told !== false,
    ...(x.again && { again: true }),
    ...(old && x.mode === "live" && { behind: Math.max(0, x.lagMs ?? 0) }),
  };
}
/** What's put on the phone with them, for the release before this one, should the site go back to it: whether theirs has no ads, which is all it asks; and live, how far behind the airing they are. Without that it would take
 *  somebody who'd stopped it for ten minutes to be seeing it as it happens, and show them what people were saying ten minutes on. */
export const answerKept = (a: Answer) => ({ ...a, ...(a.copy && { none: a.copy === "stream" }) });
export const savedKept = (s: Saved, airAt: number | null) => ({ ...s, ...(s.mode === "live" && airAt !== null && { lagMs: Math.max(0, s.savedAt - airAt - s.at) }) });
/** An old live one, on the airing's own time now that it's known when that began. */
export function liveSince(s: Saved, airAt: number): Saved {
  if (s.behind === undefined) return s;
  const { behind, ...rest } = s;
  const at = Math.max(0, Math.min(MAX_RUNTIME_MS, s.savedAt - airAt - behind));
  return { ...rest, at, clock: { at, since: s.clock.since === null ? null : s.savedAt }, spot: spotAt(at) };
}

/** Gone this long, and the talk waits where they left it; this long with nobody touching it, and all of it's covered. */
export const [GONE_MS, AWAY_MS] = [2 * 60_000, 20 * 60_000];
/** Back after `ms`: on with it, asked where they are where the talk would go on, or asked before anything's shown. A stopped clock is where they stopped, however long ago. */
export const backAfter = (ms: number, running: boolean): "on" | "gone" | "away" => (!running || ms < GONE_MS ? "on" : ms < AWAY_MS ? "gone" : "away");

/** One that's going, from outside it (watch-return.tsx: its bar, and Watch Episode 9's own number): the clock, running or stopped; or, left a while, where they were last here, since nobody knows
 *  where their television is by now. Run out doesn't make it over: they may have slept through the end of it. `over`: nobody's been back to it for a day and a half. */
export function leftAt(v: { clock: Clock; at?: number; savedAt: number }, now: number): { at: number; state: "running" | "paused" | "left"; over: boolean } {
  const gone = now - v.savedAt, over = gone > KEPT_MS;
  if (v.clock.since === null) return { at: v.clock.at, state: "paused", over };
  return gone < GONE_MS ? { at: clockAt(v.clock, now), state: "running", over } : { at: v.at ?? clockAt(v.clock, v.savedAt), state: "left", over };
}
const KEPT_MS = 36 * 3_600_000;
