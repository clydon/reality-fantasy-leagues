// A Reddit comment's id, as the kept copy reads a thread by it (src/lib/server/reddit.ts readFor).
//
// An id is its comment's moment: base 36, the milliseconds above 21 bits of its own. Measured 2026-12-22 on nine threads of eight
// subreddits: every one to the millisecond, from this start (reddit's created_utc says whole seconds). Until this autumn an id was a
// plain counter. Either way ids sort by when they were posted (byId), which Reddit's own lists of them don't (its "more" lists are a
// heap's: each after its parent, a tenth of one spanning an hour). If the form changes again, idTime says null and a thread is read
// from its start.

const ID_START = 1_079_538_455_554;
const [B36, OWN_BITS] = [BigInt(36), BigInt(21)];

/** When a comment was posted (ms), by its id; null when the id isn't of this form. */
export function idTime(id: string): number | null {
  if (!/^[0-9a-z]{13}$/.test(id)) return null;
  const at = Number([...id].reduce((n, c) => n * B36 + BigInt(parseInt(c, 36)), BigInt(0)) >> OWN_BITS) - ID_START;
  return Math.abs(at - Date.now()) < 3650 * 86_400_000 ? at : null;
}

/** The first id a comment posted at `ms` could have. */
export const idAt = (ms: number) => (BigInt(Math.max(0, Math.round(ms)) + ID_START) << OWN_BITS).toString(36);

export const byId = (a: string, b: string) => a.length - b.length || (a < b ? -1 : a > b ? 1 : 0);

/** The comments Reddit answers with in one ask by id. */
export const PIECE = 100;

/**
 * The unread ids (sorted) to read for someone from `lo` to `now`, and on to `hi` a few minutes past them: `most` at most, a run of them.
 * When there are more, the ones up to `now` come first, so a chat fills from their moment back. The last piece is filled with what
 * comes next, so a quiet thread isn't asked one comment at a time.
 */
export function runOf(ids: string[], lo: string, now: string, hi: string, most: number): string[] {
  const at = (x: string) => ((i) => (i < 0 ? ids.length : i))(ids.findIndex((id) => byId(id, x) >= 0));
  const [a, b, c] = [at(lo), at(now), at(hi)];
  if (c <= a) return [];
  const from = b - a > most ? b - most : a;
  return ids.slice(from, from + Math.min(most, Math.ceil((c - from) / PIECE) * PIECE));
}
