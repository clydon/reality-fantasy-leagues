import { cleanNote, mayLeave, notesFor, type HubNotes, type NoteRow } from "@/lib/game/episode-notes";
import { isUuid, type SessionUser } from "./auth-helpers";
import { requireCouch } from "./couches";
import { HttpError, pool } from "./db";
import { seenThrough, sharesSql } from "./guard";
import { latestAired, seasonSchedules } from "./schedule";

// Notes left for a friend at an episode (docs/PLAN-hub.md, slice 5; db/migrations/0501, which says why they have a table of their own; who may
// know what: lib/game/episode-notes.ts). The only reader and writer of episode_notes. They come with the couch's own read, to the two people a
// note is between and nobody else: never in the chat, the feed, a push, the bell, a digest, a count of anything, or an admin's look as someone.

/** This many from one person to another may wait at once. */
const WAITING_MOST = 20;
/** The newest of mine, both ways. */
const READ_MOST = 80;

/** My notes on this couch, while we're both on it. One query, and my mark on each season one was left for me on. */
export async function hubNotes(user: SessionUser, couchId: string): Promise<HubNotes | null> {
  const { rows } = await pool.query<NoteRow>(
    `SELECT n.id, n.season_id, n.from_user, n.to_user, n.episode, n.text, n.created_at, n.opened_at,
            ${sharesSql("where", "n.from_user", "n.season_id")} AS from_open, ${sharesSql("where", "n.to_user", "n.season_id")} AS to_open
       FROM episode_notes n
       JOIN couch_members a ON a.couch_id = n.couch_id AND a.user_id = n.from_user
       JOIN couch_members b ON b.couch_id = n.couch_id AND b.user_id = n.to_user
      WHERE n.couch_id = $1 AND (n.to_user = $2 OR n.from_user = $2)
      ORDER BY n.created_at DESC LIMIT ${READ_MOST}`,
    [couchId, user.id]
  );
  if (!rows.length) return null;
  const ids = [...new Set(rows.filter((r) => r.to_user === user.id).map((r) => r.season_id))];
  const marks = new Map(await Promise.all(ids.map(async (id) => [id, await seenThrough(user.id, id)] as const)));
  return notesFor(rows, user.id, (id) => marks.get(id) ?? 0);
}

/** Leave one. Another waiting from me at that episode, it takes its place. */
export async function leaveNote(user: SessionUser, couchId: string, body: { to?: unknown; seasonId?: unknown; episode?: unknown; text?: unknown }): Promise<{ id: string }> {
  if ((await requireCouch(user, couchId)) === "viewer") throw new HttpError(403, "You’re not on this couch");
  const text = cleanNote(body.text);
  if (!text) throw new HttpError(400, "Say something, in 500 letters or fewer");
  const to = typeof body.to === "string" ? body.to : "";
  const seasonId = typeof body.seasonId === "string" && isUuid(body.seasonId) ? body.seasonId : "";
  if (!seasonId || !to || to === user.id) throw new HttpError(400, "Say who it’s for, and on which show");
  const { rows } = await pool.query(
    `SELECT EXISTS (SELECT 1 FROM couch_members WHERE couch_id = $1 AND user_id = $3) AS on_couch, s.kind <> 'sport' AS show,
            ${sharesSql("where", "$2", "$4::uuid")} AS i_share, ${sharesSql("where", "$3", "$4::uuid")} AS they_share,
            (SELECT count(*)::int FROM episode_notes WHERE couch_id = $1 AND from_user = $2 AND to_user = $3 AND opened_at IS NULL) AS waiting
       FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $4::uuid`,
    [couchId, user.id, to, seasonId]
  );
  const r = rows[0];
  if (!r?.on_couch || !r.show) throw new HttpError(404, "They aren’t on this show with you");
  const episode = Number(body.episode);
  const [mine, theirs, schedules] = await Promise.all([seenThrough(user.id, seasonId), seenThrough(to, seasonId), seasonSchedules([seasonId])]);
  const why = mayLeave({ episode, mine, theirs, iShare: r.i_share, theyShare: r.they_share, out: latestAired(schedules.get(seasonId)) });
  if (why) throw new HttpError(409, why);
  if (r.waiting >= WAITING_MOST) throw new HttpError(409, "They have plenty of yours to find already");
  const { rows: made } = await pool.query(
    `INSERT INTO episode_notes (couch_id, season_id, from_user, to_user, episode, text) VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (couch_id, season_id, from_user, to_user, episode) WHERE opened_at IS NULL DO UPDATE SET text = EXCLUDED.text, created_at = now()
     RETURNING id`,
    [couchId, seasonId, user.id, to, episode, text]
  );
  return { id: made[0].id };
}

/** Take back one of mine nobody's read. */
export async function takeNoteBack(user: SessionUser, couchId: string, id: string): Promise<void> {
  const { rows } = isUuid(id) && isUuid(couchId) ? await pool.query("DELETE FROM episode_notes WHERE id = $1 AND couch_id = $2 AND from_user = $3 AND opened_at IS NULL RETURNING id", [id, couchId, user.id]) : { rows: [] };
  if (!rows.length) throw new HttpError(404, "It’s been read, or it’s gone");
}

/** One left for me has been shown to me. Refused short of its episode, as if there were none. */
export async function openNote(user: SessionUser, couchId: string, id: string): Promise<void> {
  await requireCouch(user, couchId);
  const { rows } = isUuid(id) ? await pool.query("SELECT season_id, episode FROM episode_notes WHERE id = $1 AND couch_id = $2 AND to_user = $3", [id, couchId, user.id]) : { rows: [] };
  if (!rows.length || (await seenThrough(user.id, rows[0].season_id)) < rows[0].episode) throw new HttpError(404, "Note not found");
  await pool.query("UPDATE episode_notes SET opened_at = now() WHERE id = $1 AND opened_at IS NULL", [id]);
}
