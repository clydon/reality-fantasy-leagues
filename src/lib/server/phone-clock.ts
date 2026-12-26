import type { Sight } from "../late-clock";
import { AGREE_MS } from "../late-clock";
import { pool } from "./db";

// How far each phone's own clock is from ours, as this server first saw it and has seen it since (late-clock.ts): said by every request the app makes
// ("x-gys-phone": the phone's own id and its clock as it's sent), kept a row a phone, written when it changes and now and then. A pick that comes late is held
// to what it was before the tap. Nothing here is anybody's pick, nor where they are.

const WRITE_MS = 10 * 60_000;
const MOST = 5_000;
const known = new Map<string, Promise<{ sight: Sight | null; wrote: number }>>();

/** `<phone>.<its clock>` */
const HEADER = /^([\w-]{8,40})\.(\d{12,14})$/;
const read = async (userId: string, phone: string): Promise<{ sight: Sight | null; wrote: number }> => {
  const { rows } = await pool.query<{ off_ms: string; since: Date; seen_at: Date }>("SELECT off_ms, since, seen_at FROM phone_clocks WHERE user_id = $1 AND phone = $2", [userId, phone]);
  const r = rows[0];
  return { sight: r ? { off: Number(r.off_ms), since: r.since.getTime(), seen: r.seen_at.getTime() } : null, wrote: r ? r.seen_at.getTime() : 0 };
};

/** This request's phone: its clock as the server had it before, and as it is now. */
export interface Seen {
  before: Sight | null;
  now: Sight;
}
export function phoneSeen(userId: string, header: string | null, now = Date.now()): Promise<Seen | null> {
  const m = HEADER.exec(header ?? "");
  if (!m) return Promise.resolve(null);
  const [, phone] = m;
  const off = now - Number(m[2]);
  const key = `${userId}|${phone}`;
  let before: Sight | null = null;
  const next = (known.get(key) ?? read(userId, phone)).then(async ({ sight, wrote }) => {
    before = sight;
    const same = !!sight && Math.abs(sight.off - off) <= AGREE_MS;
    const mine: Sight = same ? { off: sight.off, since: sight.since, seen: now } : { off, since: now, seen: now };
    if (same && now - wrote < WRITE_MS) return { sight: mine, wrote };
    await pool.query(
      `INSERT INTO phone_clocks (user_id, phone, off_ms, since, seen_at) VALUES ($1, $2, $3, to_timestamp($4::float8 / 1000), to_timestamp($5::float8 / 1000))
       ON CONFLICT (user_id, phone) DO UPDATE SET off_ms = EXCLUDED.off_ms, since = EXCLUDED.since, seen_at = EXCLUDED.seen_at`,
      [userId, phone, Math.round(mine.off), mine.since, now]
    );
    return { sight: mine, wrote: now };
  });
  known.delete(key);
  known.set(key, next);
  next.catch(() => known.get(key) === next && known.delete(key));
  if (known.size > MOST) known.delete(known.keys().next().value!);
  return next.then(() => ({ before, now: { off, since: now, seen: now } }), () => null);
}

/** With every request, as who's asking is known (auth-helpers.ts). A late pick asks again (phoneSeen): what its own request noted a moment before changes
 *  nothing, since a clock that's moved, or never seen, is only known from then. */
export const notePhone = (userId: string, header: string | null): void => void phoneSeen(userId, header);
