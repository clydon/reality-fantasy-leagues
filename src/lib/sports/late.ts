// Whether an answer to a call came in time (docs/PLAN-lost-signal.md, "In time, for five minutes"; the user, 2026-12-23: "so brief disconnections
// like this don't ruin their experience"). Tapped while the call was open, it counts up to five minutes after it closed, if nothing of theirs
// was heard from as it closed. The party's rooms have the same rule, to the numbers (rooms/src/protocol.ts LATE_MS, room.ts MOST.late). Pure;
// tests/late.test.js, tests/late-answer.test.js.
//
// A football call can't be shut by the wall's clock: a play reaches a phone up to a minute after it happened (call-ask.tsx useAskMoment), so
// everyone live would be late. It's shut by when the play that closes it had reached our server. A show's is shut by its moment on their
// own clock, as the server last had it. Late is worked out here, from what the server knows, never said by the phone: all a phone says is when
// the thumb came down, by the server's own clock carried on, and that's believed for five minutes, eight times a night, from somebody
// nothing's been heard from.

/** Tapped in time with no signal counts this long after it closed. */
export const LATE_MS = 5 * 60_000;
/** The most of those a night, for one person. */
export const LATE_MOST = 8;

/** A game as it reached the server: when each read was, and how far the plays went in it. Only reads that went further are kept, each with when
 *  the last of those that found nothing new was (`looked`). `tape`: a recording's, whose plays' times aren't the wall's. */
export type Reach = { at: number; to: number; looked?: number; tape?: true }[];

const BACK_MS = 2 * 60_000;

/** One more read of a game's plays. */
export function reached(log: Reach, at: number, to: number, tape = false): Reach {
  // A recording wound back, by more than a play taken back: another showing of it.
  if (tape && to < (log[log.length - 1]?.to ?? 0) - BACK_MS) log.length = 0;
  const last = log[log.length - 1];
  if (!last || to > last.to) log.push({ at, to, ...(tape ? { tape: true as const } : {}) });
  else if (at > (last.looked ?? last.at)) last.looked = at;
  return log;
}
/** Read at least this often, a play's first read is when it came. */
const WATCHED_MS = 30_000;
/** ESPN has a play up within a minute or so of its happening. */
const COMES_MS = 60_000;
/** When the server first had the game as far as `t`; null while it hasn't. With nobody asking for a while before that (one phone in a tunnel, or a
 *  server only just started), it heard long after it could have: then it's no later than a play takes to come, so a call long shut isn't one
 *  that's only just been. */
export function hadBy(log: Reach, t: number): number | null {
  const i = log.findIndex((x) => x.to >= t);
  if (i < 0) return null;
  const [was, had] = [log[i - 1], log[i]];
  const watched = had.tape || (!!was && had.at - (was.looked ?? was.at) <= WATCHED_MS);
  return watched ? had.at : Math.min(had.at, t + COMES_MS);
}

/** A phone's own read of the plays can be this much later than ours. */
const PHONE_MS = 10_000;
/** What an answer takes to come: three seconds to change your mind, a slow send, and the plate going once the play's on the phone. */
export const SEND_MS = 30_000;

/** `had`: when the play that shuts it reached us; `told`: when a phone of theirs last had it live (0: never, that we know). */
export const toldFirst = (had: number | null, told: number, now: number): boolean => had != null && now - had > SEND_MS && told > had + PHONE_MS;

export interface Answered {
  /** When the call closed to them, by the server's clock; null: it hasn't, that it knows. */
  closed: number | null;
  /** When the thumb came down, by the server's clock carried on; null from a page that doesn't say. */
  tapped: number | null;
  /** When any phone of theirs was last heard from (0: never, that we know). */
  heard: number;
  now: number;
  /** How many of theirs have come late tonight already. */
  lates: number;
  /** By the phone's word it hadn't closed where they were, and the server couldn't have known: their clock had stopped, or been set, with no signal. */
  stopped?: boolean;
}
/** In time as ever; late, and it counts; or why it doesn't. */
export type Came = "open" | "late" | "closed" | "long" | "lots";
export function cameIn({ closed, tapped, heard, now, lates, stopped }: Answered): Came {
  if (closed == null || closed > now) return "open";
  const old = now - closed > SEND_MS;
  // Heard from since it closed: they'd been told, on this phone or another.
  if (old && heard > closed + PHONE_MS) return "closed";
  // It hadn't closed to them, and that's believed: late all the same, one of the eight, and five minutes from the tap.
  const from = stopped && tapped != null ? Math.max(closed, tapped) : closed;
  // Tapped after it closed, by the phone's own word: not in time, however soon it came.
  if (tapped != null && tapped > from + PHONE_MS) return "closed";
  if (!old) return "open";
  if (now - from > LATE_MS) return "long";
  return lates >= LATE_MOST ? "lots" : "late";
}
/** Why it doesn't count, for the one who tapped it (late-words.ts says it on the phone). */
export const lateWords = (c: Exclude<Came, "open" | "late">): string => (c === "long" ? "Too long ago to count" : c === "lots" ? "It had closed by then: that's a lot of late ones tonight" : "It had closed by then");

/** When the thumb came down, as a phone says it: never later than now, and nothing that isn't a time. */
export const tapOf = (v: unknown, now: number): number | null => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.min(v, now) : null);

/** How far somebody's clock had been, and when a phone of theirs last said it had got further. */
export type Been = { to: number; at: number };
/** When it had got to a moment, by that; null when it hadn't. */
export const beenBy = (been: readonly Been[], t: number): number | null => been.reduce<number | null>((first, b) => (b.to < t ? first : Math.min(first ?? Infinity, b.at - (b.to - t))), null);

/** When a show's call closed to somebody, as the server had it: as their clock got there, or, further on than that now, when it first did. Null while it
 *  hasn't. A clock put back before the close opens it again: they may only have been putting it right (a TV that had stopped while they were away).
 *  But for one whose outcome they'd been shown by then (`shown`: when). */
export function closedOn(clock: { at: number; since: number | null; changed: number; been?: readonly Been[] } | null, closesAt: number, shown: number | null = null): number | null {
  if (!clock) return null;
  const { at, since, changed } = clock;
  // Past it when it was last set (they'd jumped on, or paused since): closed then, or before.
  const now = at >= closesAt ? (since ?? changed) : since == null ? null : since + (closesAt - at);
  const before = at >= closesAt ? beenBy(clock.been ?? [], closesAt) : shown;
  return now == null || before == null ? (now ?? before) : Math.min(now, before);
}

/** A phone has the server's time to a second or so. */
const NEAR_MS = 2_000;
/** An answer from one phone of theirs that's come after a newer one from another (`at`: when that was tapped): the newer one stands. */
export const older = (tapped: number | null, at: number | null): boolean => tapped != null && at != null && at > tapped + NEAR_MS;
