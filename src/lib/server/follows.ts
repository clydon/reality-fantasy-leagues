import { pool, HttpError } from "./db";
import { LEAGUE_SEASON_JOIN } from "./league-season";
import { KEEP_UPS, type KeepUp } from "./keep-up";
import { latestBegun, seasonSchedules } from "./schedule";

// Per-person progress and following (db/migrations/0102 show_follows): where someone is in a season, and
// whether they follow it, watching privately or not.
//
// For a season someone plays, progress follows their leagues. league_memberships.results_seen_through stays
// the classic app's mark, and every classic write of it (results-seen.ts, the late-join route) calls
// followLeagueProgress, which moves the follow forward to match: the two designs never disagree. Moving it
// back isn't possible, as in classic (once seen, seen); the new design's own reveal comes in step 2.
//
// Every write of seen_through is here (this and setFollow: the new design's reveal, a watch along's End and rating an
// episode come through one or the other), so this is also where finished_at is kept (migration 0134, step 14 part 2):
// when the mark first reaches the season's last episode (show_seasons.episode_count), cleared if it moves back from it.
// By the numbers' First to finish reads it (couch-hub.ts).

/** The league's mark for this member, carried onto their follow of its season (forward only). Best effort. */
export async function followLeagueProgress(userId: string, leagueId: string): Promise<void> {
  try {
    await pool.query(
      `INSERT INTO show_follows (user_id, season_id, seen_through, finished_at)
       SELECT m.user_id, ss.id, COALESCE(m.results_seen_through, 0),
              CASE WHEN ss.episode_count > 0 AND COALESCE(m.results_seen_through, 0) >= ss.episode_count THEN now() END
         FROM league_memberships m JOIN leagues l ON l.id = m.league_id
         ${LEAGUE_SEASON_JOIN}
        WHERE m.league_id = $1 AND m.user_id = $2
       ON CONFLICT (user_id, season_id) DO UPDATE
          SET seen_through = EXCLUDED.seen_through, updated_at = now(), finished_at = COALESCE(show_follows.finished_at, EXCLUDED.finished_at)
        WHERE EXCLUDED.seen_through > show_follows.seen_through`,
      [leagueId, userId]
    );
  } catch (e) {
    console.error(`[follows] league ${leagueId}:`, e);
  }
}

/**
 * A finished season you've seen to the end (step 15 part 3, from Noticed: trivia asks about a past season only when it's marked):
 * your mark at its last episode, without following it (it doesn't join your shows; a follow you have keeps whether it's followed).
 * Refused on a season that isn't over or has no episode count, and on one you play (your games' reveals move that one).
 */
export async function markSeenToEnd(userId: string, seasonId: string): Promise<void> {
  const { rows } = await pool.query(
    `SELECT x.episode_count, x.status,
            EXISTS (SELECT 1 FROM league_memberships m JOIN leagues l ON l.id = m.league_id ${LEAGUE_SEASON_JOIN} WHERE m.user_id = $1 AND ss.id = x.id) AS plays
       FROM show_seasons x WHERE x.id = $2`,
    [userId, seasonId]
  );
  const s = rows[0];
  if (!s) throw new HttpError(404, "Season not found");
  if (s.status !== "completed" || !(s.episode_count > 0)) throw new HttpError(409, "That season isn't over yet");
  if (s.plays) throw new HttpError(409, "You play this season: where you are moves with your games' reveals.");
  await pool.query(
    `INSERT INTO show_follows (user_id, season_id, following, seen_through, finished_at) VALUES ($1, $2, false, $3, now())
     ON CONFLICT (user_id, season_id) DO UPDATE
        SET seen_through = EXCLUDED.seen_through, finished_at = COALESCE(show_follows.finished_at, now()), updated_at = now()`,
    [userId, seasonId, s.episode_count]
  );
}

export interface FollowChange {
  seenThrough?: unknown;
  following?: unknown;
  private?: unknown;
  /** The hub's "you both watch" nudge for this show: true once it's been answered (Not now), so it's never asked again. */
  nudgeOff?: unknown;
  /** How where you are moves as episodes air (keep-up.ts): "off", "ask" (Live) or "auto". */
  keepUp?: unknown;
  /** Live's "Not yet": the episode you haven't seen, so it isn't asked about again until a newer one ends. */
  notYet?: unknown;
  /** When results show on this season (settings Round 2, A7): "wait", "now", or null for your account's choice (guard.ts). */
  results?: unknown;
  /** "Just watching": you don't mean to play this season, so its page stops asking (0503; the page of a season that hasn't started). */
  watchOnly?: unknown;
}

export interface Follow {
  seenThrough: number;
  following: boolean;
  private: boolean;
  keepUp: KeepUp;
  notYet: number | null;
  results: "wait" | "now" | null;
}

const RETURNING = `RETURNING seen_through AS "seenThrough", following, private, keep_up AS "keepUp", not_yet AS "notYet", results`;

/** Does this person play a game on this season? (Then where they are moves with their games' reveals.) */
async function playsSeason(userId: string, seasonId: string): Promise<boolean> {
  const { rows } = await pool.query(
    `SELECT 1 FROM league_memberships m JOIN leagues l ON l.id = m.league_id ${LEAGUE_SEASON_JOIN}
      WHERE m.user_id = $1 AND ss.id = $2 LIMIT 1`,
    [userId, seasonId]
  );
  return rows.length > 0;
}

/** How far anybody can have seen a season: what's been on, by its schedule (schedule.ts latestBegun: an episode nobody has said the hour of, from as its day begins). Nothing holds a finished one, nor one whose
 *  days nobody knows. Without it somebody could say they'd seen one that hasn't aired, and be told what waits for whoever has. */
async function begun(seasonId: string, status: string): Promise<number> {
  if (status === "completed") return Infinity;
  const schedule = (await seasonSchedules([seasonId])).get(seasonId);
  return schedule?.episodes.some((e) => e.airAt) ? latestBegun(schedule) : Infinity;
}

/**
 * An episode watched in a public lobby (show-lobbies.ts): where they are goes on from `from` to `to`, only if that's where they were, and never on a season they play a game on (its games' reveals move that
 * one). Nothing else about how they follow it changes.
 */
export async function seenHere(userId: string, seasonId: string, from: number, to: number): Promise<void> {
  if (to <= from || (await playsSeason(userId, seasonId))) return;
  await pool.query(
    `UPDATE show_follows f SET seen_through = $4, updated_at = now(), finished_at = COALESCE(f.finished_at, CASE WHEN ss.episode_count > 0 AND $4 >= ss.episode_count THEN now() END)
       FROM show_seasons ss WHERE ss.id = f.season_id AND f.user_id = $1 AND f.season_id = $2 AND f.seen_through = $3`,
    [userId, seasonId, from, to]
  );
}

/**
 * The new design's PUT /api/me/follows/[seasonId]: follow or unfollow a season, watch it privately, and say
 * where you are in it. Where you are can go either way (it's yours to correct), except on a season you play,
 * where it comes from your games' reveals.
 */
export async function setFollow(userId: string, seasonId: string, change: FollowChange) {
  const { rows: season } = await pool.query("SELECT id, episode_count, status FROM show_seasons WHERE id = $1", [seasonId]);
  if (!season.length) throw new HttpError(404, "Season not found");
  const fields: Record<string, boolean | number> = {};
  for (const [key, col] of [["following", "following"], ["private", "private"], ["watchOnly", "watch_only"]] as const) {
    if (change[key] === undefined) continue;
    if (typeof change[key] !== "boolean") throw new HttpError(400, `${key} must be true or false`);
    fields[col] = change[key] as boolean;
  }
  const set: Record<string, string> = {};
  // What an existing follow's row takes instead, where that differs from a new one's.
  const onUpdate: Record<string, string> = {};
  if (change.nudgeOff !== undefined) {
    if (typeof change.nudgeOff !== "boolean") throw new HttpError(400, "nudgeOff must be true or false");
    set.nudge_off_at = change.nudgeOff ? "now()" : "NULL";
  }
  const values: Record<string, string | number | null> = {};
  if (change.results !== undefined) {
    if (change.results !== null && change.results !== "wait" && change.results !== "now") throw new HttpError(400, "results must be wait, now or null");
    values.results = change.results as "wait" | "now" | null;
  }
  // A new follow of a season still airing starts at Ask (settings Round 2: the Recommended "When a new episode airs", so most people
  // never set it): Tonight asks "Seen it?" as each one ends. An existing follow keeps its choice; a season you play ignores it.
  if (change.following === true && change.keepUp === undefined && season[0].status !== "completed") {
    set.keep_up = "'ask'";
    onUpdate.keep_up = "show_follows.keep_up";
  }
  if (change.keepUp !== undefined) {
    if (!KEEP_UPS.includes(change.keepUp as KeepUp)) throw new HttpError(400, `keepUp must be one of ${KEEP_UPS.join(", ")}`);
    if (change.keepUp !== "off" && (await playsSeason(userId, seasonId))) throw new HttpError(409, "You play this season: where you are moves with your games' reveals.");
    values.keep_up = change.keepUp as KeepUp;
  }
  if (change.notYet !== undefined) {
    if (!Number.isInteger(change.notYet) || (change.notYet as number) < 1) throw new HttpError(400, "notYet must be an episode");
    values.not_yet = change.notYet as number;
    // "Not yet" alone (the behind question, on a show you play) answers a question; it never starts following a show you had no
    // row for. An existing row keeps whether it follows.
    if (change.following === undefined && change.seenThrough === undefined && change.keepUp === undefined) {
      set.following = "false";
      onUpdate.following = "show_follows.following";
    }
  }
  if (change.seenThrough !== undefined) {
    const n = change.seenThrough;
    const max = Math.min((season[0].episode_count as number | null) ?? 200, await begun(seasonId, season[0].status));
    if (!Number.isInteger(n) || (n as number) < 0 || (n as number) > max) throw new HttpError(400, `seenThrough must be an episode from 0 to ${max}`);
    if (await playsSeason(userId, seasonId)) throw new HttpError(409, "You play this season: where you are moves with your games' reveals.");
    fields.seen_through = n as number;
    // Moving where you are answers Live's question, whichever way.
    if (change.notYet === undefined) set.not_yet = "NULL";
    // Finished: when the mark first reached the last episode; moving back from it takes that away.
    const done = !!season[0].episode_count && (n as number) >= (season[0].episode_count as number);
    set.finished_at = done ? "now()" : "NULL";
    onUpdate.finished_at = done ? "COALESCE(show_follows.finished_at, now())" : "NULL";
  }
  if (!Object.keys(fields).length && !Object.keys(set).length && !Object.keys(values).length) throw new HttpError(400, "Nothing to change");
  const cols = [...Object.keys(fields), ...Object.keys(values)];
  const valueOf = (c: string) => (c in fields ? fields[c] : values[c]);
  const fixed = Object.keys(set);
  if (!cols.length) {
    // Only the nudge: on a follow that's there (answering it never follows a show).
    const { rows } = await pool.query(
      `UPDATE show_follows SET ${fixed.map((c) => `${c} = ${set[c]}`).join(", ")}, updated_at = now() WHERE user_id = $1 AND season_id = $2
       ${RETURNING}`,
      [userId, seasonId]
    );
    if (!rows.length) throw new HttpError(404, "You don't follow that show");
    return rows[0] as Follow;
  }
  const { rows } = await pool.query(
    `INSERT INTO show_follows (user_id, season_id${[...cols, ...fixed].map((c) => `, ${c}`).join("")})
     VALUES ($1, $2${cols.map((_, i) => `, $${i + 3}`).join("")}${fixed.map((c) => `, ${set[c]}`).join("")})
     ON CONFLICT (user_id, season_id) DO UPDATE SET ${[...cols.map((c) => `${c} = EXCLUDED.${c}`), ...fixed.map((c) => `${c} = ${onUpdate[c] ?? set[c]}`)].join(", ")}, updated_at = now()
     ${RETURNING}, xmax = 0 AS made`,
    [userId, seasonId, ...cols.map(valueOf)]
  );
  const { made, ...follow } = rows[0] as Follow & { made: boolean };
  // Its scores set to wait, on a season they'd no row for: hidden from them again, as a row that's changed says by itself (0493), so what their phones
  // kept from before goes.
  if (made && follow.results === "wait") await pool.query("INSERT INTO user_hidden_again (user_id) VALUES ($1)", [userId]);
  return follow;
}

/**
 * Watch these seasons privately, or openly, in one go: a league's switch (settings/you-sees.tsx) covers every season of it you're on, and a few
 * weeks of football is a dozen. Only what's already on your list: it starts and stops following nothing. Answers how many it changed.
 */
export async function setPrivate(userId: string, seasonIds: string[], priv: boolean): Promise<{ changed: number }> {
  const { rowCount } = await pool.query("UPDATE show_follows SET private = $3, updated_at = now() WHERE user_id = $1 AND season_id = ANY($2::uuid[]) AND private <> $3", [userId, seasonIds, priv]);
  return { changed: rowCount ?? 0 };
}
