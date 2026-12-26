// When each person was last heard from, by any phone or tab of theirs: kept here, in memory, for a few minutes, to know whether somebody whose pick
// came late had really been without a signal (late-pick.ts). A server just started knows nothing, and believes them.

const KEEP_MS = 12 * 60_000;
/** Heard again within this is the same moment. */
const GRAIN_MS = 5_000;
const MOST = 5_000;
const times = new Map<string, number[]>();

export function heardFrom(userId: string, now = Date.now()): void {
  const list = times.get(userId) ?? [];
  if (list.some((t) => Math.abs(now - t) < GRAIN_MS)) return;
  const kept = list.filter((t) => now - t < KEEP_MS);
  kept.push(now);
  times.delete(userId);
  times.set(userId, kept);
  if (times.size > MOST) times.delete(times.keys().next().value!);
}

/** Nothing's been heard from them (a check's own: scripts/dev-test/check-late-picks.js). */
export const forgetHeard = (userId: string): void => void times.delete(userId);

/** Whether anything of theirs was heard between two times. */
export const heardBetween = (userId: string, from: number, to: number): boolean => (times.get(userId) ?? []).some((t) => t > from && t < to);
