import { MAX_RUNTIME_MS, type AdsBy } from "@/lib/game/watch-along";
import { copyOf, lateAt, placeFor, type Stamp, type Where } from "@/lib/game/two-copies";
import { isUuid } from "./auth-helpers";
import { pool } from "./db";

// What a phone says of its copy of an episode, with everything it reads and writes on it (note 1208; the rule is lib/game/two-copies.ts; kept by
// migration 0562): `copy`, how long theirs is (ms), where they've said; on the airing itself `lag`, how far behind it they are (ms), or `live` alone,
// watching it together, where nobody's said how far. With none of it, nothing's known, and everything goes by its minute. And what's unsure of their clock (tv-clock.ts):
// `hold`, how much later than it says everybody else's things should come, and `late`, how much further on than it says they could be; with `show`, the most of the show itself somebody who skips the
// ads can have seen.

export interface SaysCopy {
  copy?: unknown;
  lag?: unknown;
  live?: unknown;
  hold?: unknown;
  late?: unknown;
  show?: unknown;
  /** "<minute>-<ads>" (ms): how many of the airing's ads are behind them by then, as they've told us of a copy with none (tv-clock.ts tooLate). */
  by?: unknown;
  /** The night's session they're in: one clock for everybody in it, whatever each has said of a copy. */
  mate?: unknown;
}
/** The airing: how long ago it began (ms; null: it hasn't), how long it is, and whether only its day is known, so that `aired` is a most. */
export interface Airing {
  aired: number | null;
  slot: number;
  dayOnly: boolean;
}
/** A moment's copy, as the tables have it: copy_ms, aired_ms, late_ms and show_ms. */
export type Kept = Required<Pick<Stamp, "copy" | "aired" | "late" | "show">>;
export const NOT_KNOWN: Kept = { copy: null, aired: null, late: null, show: null };

const num = (v: unknown): number | null => (v === undefined || v === null || v === "" || !Number.isFinite(Number(v)) || Number(v) < 0 ? null : Number(v));
/** As a page's address has it. */
export const saysIn = (q: URLSearchParams): SaysCopy => ({ copy: q.get("copy") ?? undefined, lag: q.get("lag") ?? undefined, live: q.get("live") ?? undefined, hold: q.get("hold") ?? undefined, late: q.get("late") ?? undefined, by: q.get("by") ?? undefined, mate: q.get("mate") ?? undefined });

/** A few minutes of a break nobody's told us of, or the whole of an evening's. */
const sureOf = (v: unknown, most: number) => Math.min(most, Math.floor(num(v) ?? 0));
const airedAt = (lag: number, a: Airing, ago: number) => (a.aired === null || a.dayOnly ? null : Math.max(0, Math.floor(a.aired - ago - lag)));

const adsBy = (v: unknown, slot: number): AdsBy | null => {
  const [, at, ads] = /^(\d{1,9})-(\d{1,9})$/.exec(typeof v === "string" ? v : "") ?? [];
  return at ? { at: Math.min(Number(at), slot), ads: Math.min(Number(ads), slot) } : null;
};

/** What to keep with something said at `at`; `ago`: how long since the thumb came down (ms). */
export function keptOf(q: SaysCopy, at: number, a: Airing, ago = 0): Kept {
  const lag = num(q.lag) ?? (q.live ? 0 : null);
  const aired = lag === null ? null : airedAt(lag, a, ago);
  const show = lag === null && at < a.slot ? num(q.show) : null;
  const late = Math.floor(lateAt(sureOf(q.late, a.slot), at, show === null ? null : airedAt(0, a, ago))) || null;
  return aired === null ? { copy: copyOf(q.copy, a.slot), aired: null, late, show: show === null ? null : Math.min(Math.floor(show), a.slot) } : { copy: null, aired: Math.min(aired, Math.max(at, a.slot), MAX_RUNTIME_MS), late, show: null };
}
/** Who's reading, and from where. */
export function whereOf(q: SaysCopy, at: number, a: Airing, ago = 0): Where {
  const lag = num(q.lag);
  const hold = sureOf(q.hold, a.slot), by = lag === null ? adsBy(q.by, a.slot) : null;
  return { at, slot: a.slot, copy: lag === null ? copyOf(q.copy, a.slot) : null, aired: lag === null ? null : airedAt(lag, a, ago), ...(hold && { hold }), ...(by && { by }) };
}
/** The same, with whoever they're watching it with: what those say in it is at its own minute, as theirs is. */
export interface Reader extends Where {
  me: string;
  beside: { people: ReadonlySet<string>; since: number } | null;
  /** How much further on than their own clock they could be. */
  late: number;
}
export async function readerOf(me: string, q: SaysCopy, at: number, a: Airing, ago = 0): Promise<Reader> {
  const where = whereOf(q, at, a, ago), late = sureOf(q.late, a.slot);
  if (typeof q.mate !== "string" || !isUuid(q.mate)) return { ...where, me, late, beside: null };
  const { rows } = await pool.query<{ since: Date; people: string[] }>(
    "SELECT s.created_at AS since, array_agg(p.user_id) AS people FROM watch_sessions s JOIN watch_session_people p ON p.session_id = s.id AND p.left_at IS NULL WHERE s.id = $1 AND s.together GROUP BY s.created_at",
    [q.mate]
  );
  const people = new Set(rows[0]?.people ?? []);
  return { ...where, me, late, beside: people.has(me) ? { people, since: new Date(rows[0].since).getTime() } : null };
}
/** Where on a reader's clock somebody's moment is: their own, and that of anybody on the one clock with them, at its minute. */
export const placeOn = (r: Reader, t: Stamp, by: string | null, when: string | Date | number): number =>
  by === r.me || (by && r.beside?.people.has(by) && new Date(when).getTime() >= r.beside.since) ? t.at : placeFor(t, r);

/** A row's own columns, as a moment. */
export const stampOf = (at: number, r: { copy_ms: number | null; aired_ms: number | null; late_ms: number | null; show_ms: number | null }): Stamp => ({ at, copy: r.copy_ms, aired: r.aired_ms, late: r.late_ms, show: r.show_ms });
