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

/** A game as it reached the server: when each read was, and how far the plays went in it. Only reads that went further are kept. */
export type Reach = { at: number; to: number }[];

/** One more read of a game's plays. */
export function reached(log: Reach, at: number, to: number): Reach {
  if (to > (log[log.length - 1]?.to ?? -Infinity)) log.push({ at, to });
  return log;
}
/** When the server first had the game as far as `t`; null while it hasn't. */
export const hadBy = (log: Reach, t: number): number | null => log.find((x) => x.to >= t)?.at ?? null;

/** A phone's own read of the plays can be this much later than ours. */
const PHONE_MS = 10_000;
/** What an answer takes to come: three seconds to change your mind, a slow send, and the plate going once the play's on the phone. */
const SEND_MS = 30_000;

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
}
/** In time as ever; late, and it counts; or why it doesn't. */
export type Came = "open" | "late" | "closed" | "long" | "lots";
export function cameIn({ closed, tapped, heard, now, lates }: Answered): Came {
  if (closed == null || now - closed <= SEND_MS) return "open";
  // Heard from since it closed: they'd been told, on this phone or another.
  if (heard > closed + PHONE_MS) return "closed";
  if (tapped != null && tapped > closed + PHONE_MS) return "closed";
  if (now - closed > LATE_MS) return "long";
  return lates >= LATE_MOST ? "lots" : "late";
}
/** Why it doesn't count, for the one who tapped it (late-words.ts says it on the phone). */
export const lateWords = (c: Exclude<Came, "open" | "late">): string => (c === "long" ? "Too long ago to count" : c === "lots" ? "It had closed by then: that's a lot of late ones tonight" : "It had closed by then");

/** When the thumb came down, as a phone says it: never later than now, and nothing that isn't a time. */
export const tapOf = (v: unknown, now: number): number | null => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.min(v, now) : null);

/** When a show's call closed on somebody's own clock, as the server last had it: null while it hasn't got there. */
export function closedOn(clock: { at: number; since: number | null; changed: number } | null, closesAt: number): number | null {
  if (!clock) return null;
  // Past it when it was last set (they'd jumped on): closed then.
  if (clock.at >= closesAt) return clock.since ?? clock.changed;
  return clock.since == null ? null : clock.since + (closesAt - clock.at);
}
