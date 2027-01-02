import { HttpError, pool } from "./db";
import type { SessionUser } from "./auth-helpers";
import { followsOpenly } from "./guard";
import { PERSON_NAME_SQL } from "./person-name";
import { showNight, sportNight, type SipNight } from "./sip";

// Whose face is on which line from outside in a watch along's talk (docs/design-round/watch-along-one-spec.md, "Reddit"): a tap on a comment puts yours on it, and the couch you're
// watching with sees it there. Which comment, and nothing else: the line's only ever drawn where it has already come on a person's own clock, so a face on one tells nobody anything early.
// Somebody watching privately, or with the couch off for this one, puts none and is on none (sip.ts says whose night it is for both, and this goes by it).

/** As many as anybody puts on in a night, and then some. */
const MOST = 400;
const LINE = /^[a-z]{2,12}:[A-Za-z0-9_-]{1,40}$/;

export type FacesOn = Record<string, { id: string; name: string }[]>;

/** Which talk: an episode's (`season`, `n`) or a game's (`league`, `event`), on this couch. */
export async function talkOf(user: SessionUser, couchId: string, q: { season: string | null; n: string | null; league: string | null; event: string | null }): Promise<SipNight> {
  return q.season ? showNight(user, q.season, couchId, q.n) : sportNight(user, q.league, q.event, couchId);
}

const where = (t: SipNight): [string, unknown[]] =>
  t.season ? ["f.couch_id = $1 AND f.season_id = $2 AND f.episode = $3", [t.couch, t.season.id, t.season.n]] : ["f.couch_id = $1 AND f.league = $2 AND f.event = $3", [t.couch, t.sport!.league, t.sport!.event]];

export async function readFaces(t: SipNight): Promise<{ faces: FacesOn }> {
  if (!t.couch) return { faces: {} };
  const [night, p] = where(t);
  const { rows } = await pool.query<{ what: string; id: string; name: string }>(
    `SELECT f.what, f.user_id AS id, ${PERSON_NAME_SQL("u")} AS name FROM talk_faces f JOIN "user" u ON u.id = f.user_id JOIN couch_members m ON m.couch_id = f.couch_id AND m.user_id = f.user_id
      WHERE ${night}${t.season ? ` AND ${followsOpenly("f.user_id", "$2::uuid")}` : ""} ORDER BY f.put_at, f.user_id`,
    p
  );
  const faces: FacesOn = {};
  for (const { what, id, name } of rows) (faces[what] ??= []).push({ id, name });
  return { faces };
}

/** Yours on a line, or off it. Said twice it's as it was after the first. */
export async function putFace(user: SessionUser, t: SipNight, body: Record<string, unknown>): Promise<{ faces: FacesOn }> {
  const { what, on } = body;
  if (typeof what !== "string" || !LINE.test(what) || typeof on !== "boolean") throw new HttpError(400, "what: the line, and on: whether your face is on it");
  // (Nobody on the couch is told of somebody who's watching by themselves, so there's nothing to put it on.)
  if (!t.couch) throw new HttpError(409, "You’re watching this one by yourself");
  if (!on) await pool.query("DELETE FROM talk_faces WHERE user_id = $1 AND couch_id = $2 AND what = $3", [user.id, t.couch, what]);
  else
    await pool.query(
      `INSERT INTO talk_faces (user_id, couch_id, what, season_id, episode, league, event)
       SELECT $1, $2, $3, $4, $5, $6, $7 WHERE (SELECT count(*) FROM talk_faces f WHERE f.user_id = $1 AND f.couch_id = $2 AND f.put_at > now() - interval '12 hours') < ${MOST}
       ON CONFLICT (user_id, couch_id, what) DO NOTHING`,
      [user.id, t.couch, what, t.season?.id ?? null, t.season?.n ?? null, t.sport?.league ?? null, t.sport?.event ?? null]
    );
  return readFaces(t);
}
