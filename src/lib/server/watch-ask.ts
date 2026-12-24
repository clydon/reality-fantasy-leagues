import type { SessionUser } from "./auth-helpers";
import { requireCouch } from "./couches";
import { HttpError, pool } from "./db";

// "What do you watch?", asked once (db/migrations/0502; docs/design-round/home-below.md). Somebody on a couch where nobody shares a show that's new
// to them asks; everyone else there who's never been asked is, by their own Home, one time (new/hub/watch-ask.tsx). One switch, on since 0512 and the
// desk's to turn off (app_settings 'watch_ask'): with it off nobody can ask, and nobody already asked is shown it.
//
// Nothing here tells the asker who was asked or who answered: somebody may have been before, or keep what they watch to themselves. Whoever does
// has answered already, so it isn't put to them: what they'd pick would reach nobody. Nor to somebody on no couch now.

const ON = "(SELECT value = 'true'::jsonb FROM app_settings WHERE key = 'watch_ask')";

/** For the home read's own query about me (`s`: my user_settings; $1: me): the couches I could ask, and whose question waits for me. */
export const ASK_COLUMNS = `CASE WHEN ${ON} THEN ARRAY(
     SELECT DISTINCT o.couch_id::text FROM couch_members me JOIN couch_members o ON o.couch_id = me.couch_id AND o.user_id <> me.user_id
       LEFT JOIN user_settings os ON os.user_id = o.user_id WHERE me.user_id = $1 AND os.watch_ask_at IS NULL) END AS askable,
   CASE WHEN ${ON} AND s.watch_ask_at IS NOT NULL AND s.watch_ask_done_at IS NULL AND COALESCE(s.share_where, true)
     AND EXISTS (SELECT 1 FROM couch_members cm JOIN couches c ON c.id = cm.couch_id AND c.deleted_at IS NULL WHERE cm.user_id = $1) THEN
     COALESCE((SELECT left(split_part(COALESCE(NULLIF(trim(b.name), ''), b.username), ' ', 1), 15) FROM "user" b WHERE b.id = s.watch_ask_by), '') END AS asked_by`;

export async function askSwitch(): Promise<boolean> {
  const { rows } = await pool.query(`SELECT ${ON} AS on`);
  return rows[0]?.on === true;
}

/** Ask everyone else on the couch who's never been asked. */
export async function askWhatTheyWatch(user: SessionUser, couchId: string): Promise<void> {
  if ((await requireCouch(user, couchId)) === "viewer") throw new HttpError(403, "You’re not on this couch");
  if (!(await askSwitch())) throw new HttpError(404, "That isn’t on yet");
  await pool.query(
    `INSERT INTO user_settings (user_id, watch_ask_by, watch_ask_at)
     SELECT cm.user_id, $2, now() FROM couch_members cm WHERE cm.couch_id = $1 AND cm.user_id <> $2
     ON CONFLICT (user_id) DO UPDATE SET watch_ask_by = EXCLUDED.watch_ask_by, watch_ask_at = now() WHERE user_settings.watch_ask_at IS NULL`,
    [couchId, user.id]
  );
}

/** Answered, either way, or put away unanswered: never again. */
export async function answeredWatchAsk(userId: string): Promise<void> {
  await pool.query("UPDATE user_settings SET watch_ask_done_at = now() WHERE user_id = $1 AND watch_ask_at IS NOT NULL AND watch_ask_done_at IS NULL", [userId]);
}
