import { weekOf } from "@/lib/game/trivia";
import type { SessionUser } from "./auth-helpers";
import { openEpisode, SHARED } from "./calls";
import { requireCouch } from "./couches";
import { HttpError, pool } from "./db";
import { EVERYTHING, seenThroughAll } from "./guard";
import { seasonSchedules } from "./schedule";
import { heldFromSheet, TRIVIA_PULLED } from "./trivia-key";

// "If you like" (docs/design-round/games-due-spec.md; src/new/show/if-you-like.tsx): this week's trivia and the next episode's calls, for the one
// line over a show's games (its optional swaps are the waivers read's):
//   GET  /api/seasons/[id]/likes?couch=   what's there to do and not done, never put away
//   POST /api/seasons/[id]/likes          { what, on }: put away for that round or that episode, or brought back
//
// Both come with every episode of every show, so they're only offered where they mean something: you've done one on this show before, or
// somebody on your couch has done this one. Three put away since you last did one, and it stops coming up by itself. A few small reads: never
// the round itself (trivia.ts deals it from whole seasons when its sheet opens), so what's here is that there's one to play.

export interface Like {
  kind: "trivia" | "calls";
  /** What's put away: this round, or this episode's calls (0511 put_away). */
  what: string;
  /** The calls' episode; the episode a trivia batch is about; null for a week's round. */
  episode: number | null;
  until: string | null;
}

/** How many put away since the last one you did, before it stops. */
const ENOUGH = 3;

/** Whether it's put away, or has been often enough: `away`, this kind's; `used`, when you last did one. */
export function putAway(what: string, away: { what: string; at: Date }[], used: Date | null): boolean {
  return away.some((a) => a.what === what) || away.filter((a) => !used || a.at > used).length >= ENOUGH;
}

export async function seasonLikes(user: SessionUser, seasonId: string, couchId: string | null, now = new Date()): Promise<{ likes: Like[] }> {
  if (couchId) await requireCouch(user, couchId);
  const { rows: s } = await pool.query("SELECT ss.show_id, sh.kind FROM show_seasons ss JOIN shows sh ON sh.id = ss.show_id WHERE ss.id = $1", [seasonId]);
  if (!s[0] || s[0].kind === "sport") return { likes: [] };
  const showId = s[0].show_id as string;
  const [schedules, marks, { rows: away }] = await Promise.all([
    seasonSchedules([seasonId]),
    seenThroughAll(user.id, pool, showId),
    pool.query("SELECT what, at FROM put_away WHERE user_id = $1 AND season_id = $2", [user.id, seasonId]) as Promise<{ rows: { what: string; at: Date }[] }>,
  ]);
  const of = (kind: Like["kind"]) => away.filter((a) => a.what.startsWith(`${kind}:`));
  const [calls, trivia] = await Promise.all([
    callsToMake(user, seasonId, couchId, openEpisode(schedules.get(seasonId), now), marks.get(seasonId) ?? 0),
    triviaToPlay(user, showId, couchId, marks, now),
  ]);
  return { likes: [trivia, calls].flatMap((x) => (x && !putAway(x.like.what, of(x.like.kind), x.used) ? [x.like] : [])) };
}

type Found = { like: Like; used: Date | null } | null;

/** The next episode's calls: open to you (the one before seen), none of yours made, and worth a line. */
async function callsToMake(user: SessionUser, seasonId: string, couchId: string | null, open: { number: number; airAt: string } | null, mark: number): Promise<Found> {
  if (!open || (mark !== EVERYTHING && mark < open.number - 1)) return null;
  const { rows } = await pool.query(
    `SELECT max(c.updated_at) FILTER (WHERE c.user_id = $1) AS used,
            count(*) FILTER (WHERE c.user_id = $1 AND c.episode = $3)::int AS mine,
            count(*) FILTER (WHERE c.user_id <> $1 AND c.episode = $3)::int AS theirs
       FROM episode_calls c WHERE c.season_id = $2 AND ${couchId ? SHARED("$1", "$4") : "c.user_id = $1"}`,
    couchId ? [user.id, seasonId, open.number, couchId] : [user.id, seasonId, open.number]
  );
  const { used, mine, theirs } = rows[0] as { used: Date | null; mine: number; theirs: number };
  if (mine || (!used && !theirs)) return null;
  return { like: { kind: "calls", what: `calls:${open.number}`, episode: open.number, until: open.airAt }, used };
}

/** This week's trivia on the show, or the newest batch written this week about where you are (trivia.ts batchOf): not played yet, and worth a line. */
async function triviaToPlay(user: SessionUser, showId: string, couchId: string | null, marks: Map<string, number>, now: Date): Promise<Found> {
  // Somebody past their first episode has something to be asked about.
  const ids = [...marks].filter(([, n]) => n === EVERYTHING || n >= 2).map(([id]) => id);
  if (!ids.length) return null;
  const week = weekOf(now);
  const [{ rows: plays }, { rows: batches }, held] = await Promise.all([
    pool.query(
      `SELECT t.user_id = $1 AS me, t.round, to_char(t.week, 'YYYY-MM-DD') AS week, t.played_at FROM trivia_plays t
        WHERE t.show_id = $2
          AND (t.user_id = $1 OR ($3::uuid IS NOT NULL AND t.played_at > $4::timestamptz - interval '8 days' AND t.user_id IN (SELECT user_id FROM couch_members WHERE couch_id = $3::uuid)))
        ORDER BY t.played_at DESC`,
      [user.id, showId, couchId, now]
    ),
    pool.query(
      `SELECT DISTINCT q.season_id, q.made_after, x.season_number FROM trivia_questions q JOIN show_seasons x ON x.id = q.season_id
        WHERE q.season_id = ANY($1::uuid[]) AND q.status = 'live' AND q.created_at > $2::timestamptz - interval '7 days' AND NOT ${TRIVIA_PULLED}
        ORDER BY x.season_number DESC NULLS LAST, q.made_after DESC`,
      [ids, now]
    ),
    heldFromSheet(user.id, ids, now),
  ]);
  const batch = batches.find((b) => (marks.get(b.season_id) === EVERYTHING || b.made_after <= (marks.get(b.season_id) ?? 0)) && !held(b.season_id, b.made_after));
  const round = batch ? `${batch.season_id}:${batch.made_after}` : "";
  const here = plays.filter((p) => (round ? p.round === round : !p.round && p.week === week));
  const used = (plays.find((p) => p.me)?.played_at as Date | undefined) ?? null;
  if (here.some((p) => p.me) || (!used && !here.length)) return null;
  const until = round ? null : new Date(Date.parse(`${week}T00:00:00Z`) + 7 * 864e5).toISOString();
  return { like: { kind: "trivia", what: `trivia:${round || week}`, episode: batch ? (batch.made_after as number) : null, until }, used };
}

export async function putLikeAway(user: SessionUser, seasonId: string, body: { what?: unknown; on?: unknown }): Promise<void> {
  const what = body.what;
  if (typeof what !== "string" || !/^(calls:\d{1,4}|trivia:[0-9a-f:-]{10,60})$/.test(what)) throw new HttpError(400, "what: 'calls:<episode>' or 'trivia:<round>'");
  if (body.on === false) await pool.query("DELETE FROM put_away WHERE user_id = $1 AND season_id = $2 AND what = $3", [user.id, seasonId, what]);
  else await pool.query("INSERT INTO put_away (user_id, season_id, what) SELECT $1, x.id, $3 FROM show_seasons x WHERE x.id = $2 ON CONFLICT DO NOTHING", [user.id, seasonId, what]);
}
