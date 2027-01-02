import { markOn, type SaidIn } from "@/lib/game/said";
import type { Gif } from "@/lib/game/watch-along";
import { pool } from "./db";
import { personName } from "./person-name";
import type { Kept } from "./whose-copy";

// The one way in for anything anybody typed (docs/PLAN-talk.md slice 2; tests/said-one-reader.test.js says so), as said.ts is the one way
// out: a line says where it was typed, the episode it's on, and the minute when there was a clock (migration 0510).
//
// It only inserts (and, for a line's own writer, lets go of who one to the couch waits for; and for somebody's lines taken out with them, and put back), on the Pool or on a transaction somebody else holds (a line sent again after the signal dropped is written once: docs/
// PLAN-lost-signal.md). The push, and anything read after, are its caller's, once that's committed.

type Queryable = { query: typeof pool.query };

/** A real game's thread in a league's Chat (or its room, with no `event`). */
export interface SportPlace {
  league: string;
  event: string | null;
  /** The game's start, and its words ("Eagles at Jets"). */
  eventAt: string | null;
  eventName: string | null;
  /** The moment of the game it was said at, by somebody behind live (ms). */
  moment: number | null;
  /** The call it's drawn as (its league id). */
  call?: string | null;
}

export interface NewLine {
  user: { id: string; name?: string | null; username?: string | null };
  /** Null: watching alone, and only theirs. */
  couchId: string | null;
  seasonId?: string | null;
  /** Where it was typed. */
  saidIn: SaidIn;
  /** The episode it's on; in a show's Chat, the one it's held to (couch-chat.ts placeOf). Null only on a sport, which goes by its game. */
  episode: number | null;
  /** The minute of it, on its writer's own clock. */
  atMs?: number | null;
  /** What's known of their copy of it (whose-copy.ts). */
  kept?: Kept;
  text: string;
  gif?: Gif | null;
  /** How far its writer had seen, where Chat goes by that (chat.ts authorMark). */
  authorSeen?: number | null;
  sport?: SportPlace;
}

/** A line just written, whole: only ever for its own writer. */
export interface WrittenLine {
  id: string;
  user_id: string;
  author_name: string;
  type: "message";
  text: string;
  gif: Gif | null;
  created_at: Date;
  edited_at: null;
  at_ms: number | null;
  sports_event: string | null;
  sports_event_at: Date | null;
  sports_event_name: string | null;
  sports_moment: string | null;
  sports_call: string | null;
}

export async function writeLine(db: Queryable, l: NewLine): Promise<WrittenLine> {
  // On an episode, the mark is at least that episode: code from before 0510, put back, folds a line by its mark alone. A line in a show's Chat is
  // on the episode we reckon; its mark stays empty where Chat goes by airtime, as ever, and that code's airtime holds it just the same.
  const known = l.saidIn === "watch" || l.saidIn === "note" || l.saidIn === "episode";
  const mark = known ? markOn(l.episode, l.authorSeen ?? null) : (l.authorSeen ?? null);
  const s = l.sport;
  const { rows } = await db.query(
    `INSERT INTO chat_messages (couch_id, season_id, user_id, author_name, type, text, gif, author_seen, episode, at_ms, said_in,
                                sports_league, sports_event, sports_event_at, sports_event_name, sports_moment, sports_call, copy_ms, aired_ms, late_ms, show_ms)
     VALUES ($1, $2, $3, $4, 'message', $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)
     RETURNING id, user_id, author_name, type, text, gif, created_at, edited_at, at_ms, sports_event, sports_event_at, sports_event_name, sports_moment, sports_call`,
    [
      l.couchId, l.seasonId ?? null, l.user.id, personName(l.user), l.text, l.gif ? JSON.stringify(l.gif) : null, mark, l.episode, l.atMs ?? null, l.saidIn,
      s?.league ?? null, s?.event ?? null, s?.eventAt ?? null, s?.eventName ?? null, s?.moment ?? null, s?.call ?? null, l.kept?.copy ?? null, l.kept?.aired ?? null, l.kept?.late ?? null, l.kept?.show ?? null,
    ]
  );
  return rows[0] as WrittenLine;
}

/** A line to the couch that waited for a show waits for nobody now: as if it had been said so. */
export async function openLine(id: string): Promise<void> {
  await pool.query("UPDATE chat_messages SET episode = 0, season_id = NULL WHERE id = $1 AND said_in = 'couch'", [id]);
}

/** What somebody said on one game of a couch's, taken out with them (letters.ts takeOut), whole, for `putLines` if it was a mistake. */
export async function liftLines(db: Queryable, l: { couchId: string; league: string; event: string; userId: string }): Promise<unknown[]> {
  return (await db.query("DELETE FROM chat_messages WHERE couch_id = $1 AND sports_league = $2 AND sports_event = $3 AND user_id = $4 RETURNING *", [l.couchId, l.league, l.event, l.userId])).rows;
}
export async function putLines(db: Queryable, lines: unknown[]): Promise<void> {
  if (lines.length) await db.query("INSERT INTO chat_messages SELECT * FROM jsonb_populate_recordset(NULL::chat_messages, $1::jsonb) ON CONFLICT DO NOTHING", [JSON.stringify(lines)]);
}
