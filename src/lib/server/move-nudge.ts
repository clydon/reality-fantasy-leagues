import { after } from "next/server";
import { pool, HttpError } from "./db";
import type { SessionUser } from "./auth-helpers";
import { requireCouch } from "./couches";
import { dueMoves } from "./due-moves";
import { sendPush } from "./push-core";
import { leagueSeason } from "./push-events";
import { userIdsForPlayers } from "./push-targets";
import { seasonSchedules, upNext } from "./schedule";
import { remindMessage, shortEp } from "./remind-moves";

// A friend's Nudge (BACKLOG 321; docs/design-round/game-glance.md, "A friend who keeps missing"; show games slice 3): on a game's
// Standings, a one-tap Nudge on the row of someone whose move for the next episode isn't in. It sends the app's own reminder (the
// hourly job's words, remind-moves.js, their open moves in this game) with your name: "Riley nudged you". Anyone on the game's couch
// may send it, playing or watching; only the person nudged sees it (a push and the bell, never the couch's chat). Once an episode
// from each of you: reminder_log holds it (the person, the game, kind "nudge", the episode, you), recorded before it's pushed, so two
// taps can't send twice. Nothing is written to the game.

/** reminder_log.kind for a friend's nudge (its window is the nudger's user id). */
export const NUDGE = "nudge";

const OPEN = new Set(["lineup", "pick", "prediction"]);

/** Their open moves in this game, as the app's own to-do has them (the same as their strip and the hourly reminder): someone behind
 *  on results has catching up to do first, not this move. */
async function openIn(userId: string, leagueId: string) {
  return (await dueMoves(userId, { leagueId })).items.filter((it) => it.leagueId === leagueId && it.who === "you" && OPEN.has(it.kind));
}

/** Who on this game you could nudge now (their move open), and whom you have this episode: the Standings' chips, from the same check
 *  the send makes. Empty for someone not on its couch. */
export async function nudgeable(user: SessionUser, leagueId: string): Promise<{ players: { playerId: string; episode: number; nudged: boolean }[] }> {
  const ls = await leagueSeason(leagueId);
  if (!ls.couchId || (await requireCouch(user, ls.couchId).catch(() => "viewer")) === "viewer") return { players: [] };
  const { rows: seats } = await pool.query("SELECT player_id, user_id FROM league_memberships WHERE league_id = $1 AND user_id IS NOT NULL AND player_id IS NOT NULL AND user_id <> $2", [leagueId, user.id]);
  const { rows: sent } = await pool.query("SELECT user_id, episode_number FROM reminder_log WHERE league_id = $1 AND kind = $2 AND reminder_window = $3", [leagueId, NUDGE, user.id]);
  const players: { playerId: string; episode: number; nudged: boolean }[] = [];
  for (const s of seats) {
    const open = await openIn(s.user_id as string, leagueId);
    if (!open.length) continue;
    const episode = open.find((it) => Number.isInteger(it.episode))?.episode ?? 0;
    players.push({ playerId: s.player_id as string, episode, nudged: sent.some((r) => r.user_id === s.user_id && r.episode_number === episode) });
  }
  return { players };
}

/** Nudges `playerId` in `leagueId` from `user`. Throws when it can't: not their couch, no account, nothing open, nudged already. */
export async function nudgeMove(user: SessionUser, leagueId: string, playerId: string, now = new Date()): Promise<{ episode: number; name: string }> {
  const { rows } = await pool.query(`SELECT l.state->'players' AS players, l.state->'settings'->'ownPace' AS own FROM leagues l WHERE l.id = $1`, [leagueId]);
  const ls = await leagueSeason(leagueId);
  if (!rows[0] || !ls.couchId) throw new HttpError(404, "Game not found");
  // Someone on its couch, playing or watching (an admin looking in can't nudge anyone).
  if ((await requireCouch(user, ls.couchId)) === "viewer") throw new HttpError(403, "Only someone on its couch can nudge");
  const seat = ((rows[0].players ?? []) as { id: string; name?: string; automated?: boolean }[]).find((p) => p.id === playerId);
  if (!seat || seat.automated) throw new HttpError(400, "No such player");
  const name = (seat.name ?? "").split(" ")[0] || "They";
  const [target] = await userIdsForPlayers(leagueId, [playerId]);
  if (!target) throw new HttpError(400, `${name} doesn't have an account to nudge`);
  if (target === user.id) throw new HttpError(400, "That's you");
  const open = await openIn(target, leagueId);
  if (!open.length) throw new HttpError(409, `${name}'s move is in`);
  const episode = open.find((it) => Number.isInteger(it.episode))?.episode ?? 0;
  // Record first, push only what was recorded.
  const { rowCount } = await pool.query(
    "INSERT INTO reminder_log (user_id, league_id, kind, episode_number, reminder_window, sent_at) VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING",
    [target, leagueId, NUDGE, episode, user.id, now.toISOString()]
  );
  if (!rowCount) throw new HttpError(409, `You've nudged ${name} this episode`);
  const seasonId = ls.seasonId;
  const [me, term, schedules] = await Promise.all([
    pool.query(`SELECT name, username FROM "user" WHERE id = $1`, [user.id]),
    seasonId ? pool.query("SELECT s.episode_term FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1", [seasonId]) : null,
    seasonId ? seasonSchedules([seasonId], now) : null,
  ]);
  const byName = ((me.rows[0]?.name as string | undefined) || (me.rows[0]?.username as string | undefined) || "A friend").split(" ")[0];
  const coming = seasonId ? upNext(schedules?.get(seasonId), now) : null;
  // (Played live, it closes at the lock where that isn't as it starts: schedule.ts locksAt.)
  const next = coming ? { number: coming.number, airAt: (rows[0].own ? null : coming.locksAt) ?? coming.airAt, out: coming.airAt } : episode ? { number: episode, airAt: null } : null;
  const moves = open.map((it) => ({ leagueId, leagueName: it.leagueName, text: it.text, kind: it.kind, episode: it.episode ?? undefined, ownPace: !!it.late }));
  const say = (tz: string | null) => remindMessage(moves, { id: seasonId ?? leagueId, label: ls.label, ep: shortEp(term?.rows[0]?.episode_term as string | null | undefined) }, next, byName, now, "nudged you", tz);
  const message = say(null);
  if (message) {
    // The bell's key (notify-prefs.ts readNotes): the episode it's about, so the bell drops it once that episode locks for them.
    const key = `remind:${seasonId ?? leagueId}:${episode}:before:nudge-${user.id}`;
    after(() => sendPush(pool, [target], "reminder", (reader) => ({ ...say(reader.tz ?? null)!, key }), { seasonId }));
  }
  return { episode, name };
}
