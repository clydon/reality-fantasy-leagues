// Whether an answer to a mid-game call came after its answerer had been told how it went (docs/PLAN-lost-signal.md, "In time"). Their moment is on
// their word: behind live it's their clock's, and live it's the last play's, which reached the phone a while after it happened (call-ask.tsx
// useAskMoment). So a call can't be shut by the wall's clock, or everyone live would be late. It's shut by when the play that closes it had
// reached us, and by whether their phone was still being told live after that. Pure; tests/late-answer.test.js.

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
