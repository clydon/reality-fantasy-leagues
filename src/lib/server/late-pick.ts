import { saidOf, tappedAt } from "../late-clock";
import { LATE_MOST, LATE_MS, lateWords, SEND_MS, tapOf } from "../sports/late";
import { heardBetween } from "./heard";
import { HttpError, pool } from "./db";
import { phoneSeen } from "./phone-clock";

// A pick tapped in time with no signal (the user, 2026-12-25: "sure"; a call's rule, src/lib/sports/late.ts, for a week's picks and a lineup): it
// counts if it reaches us within five minutes of when it closed, by when the phone says the thumb came down, eight times a night at most, from
// somebody nothing's been heard from since. A pick always goes as it comes first; only one refused because it had closed is asked about here, and
// then it's judged as of the tap, so whatever closed longer ago than five minutes stays closed.
//
// A phone's clock set back can't make a tap after the start one before it: what the phone says is held to its own clock at the tap and to how far off
// that clock was when we last heard from it (late-clock.ts), and it's refused where they part, where the clock has been moved since, or where we'd never
// seen that phone before the tap. What's left to somebody set on it: a request made up by hand, by somebody who has kept that phone silent since before
// the start. That's five minutes of the game (or the episode) seen before picking, at most, eight times a night, and marked late.

/** What a page says of a tap (src/new/outbox.ts keepPick). */
export interface Tap {
  tapped?: unknown;
  wall?: unknown;
  moved?: unknown;
  /** The phone it's come from, and its clock as it was sent: the request's own (`tapOn`), never the body's. */
  phone?: string | null;
}
/** A request's body as a tap, with the phone it came from. */
export const tapOn = <T extends object>(req: Request, body: T): T & { phone: string | null } => ({ ...body, phone: req.headers.get("x-gys-phone") });

/** The moment to judge a refused pick by, or null: it stays refused. Throws where it's their word that's run out. */
export async function lateMoment(userId: string, said: Tap, now = Date.now()): Promise<number | null> {
  // (A page that doesn't say when: it had closed.)
  if (tapOf(said.tapped, now) === null) return null;
  const phone = await phoneSeen(userId, said.phone ?? null, now);
  const tapped = tappedAt(saidOf(said), phone?.before ?? null, phone?.now ?? null, now);
  if (tapped === null) return null;
  // Heard from between the tap and just before this came: they had a signal, on this phone or another. (What came with this one doesn't count.)
  if (heardBetween(userId, tapped + SEND_MS, now - SEND_MS)) return null;
  const { rows } = await pool.query<{ n: number }>(
    `SELECT ((SELECT count(*) FROM late_moves WHERE user_id = $1 AND at > now() - interval '12 hours')
           + (SELECT count(*) FROM game_answers WHERE answered_by = $1 AND late_at > now() - interval '12 hours'))::int AS n`,
    [userId]
  );
  if (rows[0].n >= LATE_MOST) throw new HttpError(409, lateWords("lots"));
  return Math.max(tapped, now - LATE_MS);
}

/** It counted: one of the eight. */
export const cameLate = (userId: string, leagueId: string) => pool.query("INSERT INTO late_moves (user_id, league_id) VALUES ($1, $2)", [userId, leagueId]);

/** Why one that came too late doesn't count, said plainly in place of "This episode has started". */
export const tooLate = (said: unknown, now = Date.now()): string | null => {
  const tapped = tapOf(said, now);
  return tapped !== null && now - tapped > SEND_MS ? "It reached us too late to count" : null;
};
