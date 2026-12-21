import type { LeagueState } from "@/lib/game/types";
import { pool } from "../db";
import { LEAGUE_SEASON_JOIN } from "../league-season";
import { sendPush, type PushMessage } from "../push-core";
import { leftOutOfBroadcasts } from "../push-targets";
import { stampAirTimes } from "../air-times";
import { stampCastProps } from "../cast-props";
import { lineupPush } from "@/lib/sports/game-push";
import { dueNeeds, lineupNeeds, needKey, needName, toldIn, type LineupNeed } from "@/lib/sports/lineup-due";
import { weekName } from "./game-pushes";

// A sports lineup's reminder (lane 6 part 56; the main session, 2026-12-21): only when it needs you (an empty starter's slot, a starter
// on a bye, with no game or ruled out, no lineup at all: src/lib/sports/lineup-due.ts), never a weekly buzz for a lineup that's fine.
// From the hourly sports job (matchup.ts refreshSportsEvents, after the picks' pushes), in the LEAD_MS before the first affected lock:
// once a problem (the key names the problems told, `slineup:<league>:w<week>-<ids>:<lock ms>`, and a problem already in a key of the
// seat's for that week isn't told again), never after its lock (the bell drops it then: notify-prefs.ts reminderHolds). db/reminders.js
// keeps reminding a show's lineups by an episode's air time; a sport's never went through it (it reads airing show seasons only).
// A reminder (the person's Reminders switch, push-core.js). It names no score or result, so a holder on a delay gets it all the same.

const MINUTE = 60_000;
/** About an hour before the lock: the job runs hourly, so a window a little wider than an hour catches every lock once. */
export const LEAD_MS = 90 * MINUTE;

type Queryable = { query: typeof pool.query };

/** Tell each seat what its lineup needs before its next lock (`only`: these leagues, a check's; `now`: a check's clock). */
export async function pushSportsLineups(opts: { now?: Date; only?: string[]; db?: Queryable; send?: typeof sendPush } = {}): Promise<{ games: number; told: number }> {
  const db = opts.db ?? pool;
  const now = opts.now ?? new Date();
  const at = now.getTime();
  const send = opts.send ?? sendPush;
  // Sports games with a game starting within LEAD_MS (every lock is a game's start); which of them are season lineups is the state's to say.
  const { rows } = await db.query(
    `SELECT l.id AS league_id, l.name, l.state, ss.id AS season_id, s.episode_term
       FROM leagues l ${LEAGUE_SEASON_JOIN}
      WHERE s.kind = 'sport' AND l.deleted_at IS NULL AND l.settings->>'archivedAt' IS NULL
        AND ($2::uuid[] IS NULL OR l.id = ANY($2::uuid[]))
        AND EXISTS (SELECT 1 FROM season_events e WHERE e.season_id = ss.id AND e.starts_at > to_timestamp($1 / 1000.0)
                     AND e.starts_at <= to_timestamp($1 / 1000.0) + make_interval(secs => $3))`,
    [at, opts.only ?? null, LEAD_MS / 1000]
  );
  let games = 0;
  let told = 0;
  for (const r of rows) {
    try {
      const state = r.state as LeagueState;
      // The week's games, each holding's and the byes (air-times.ts), each player's injury and last name (cast-props.ts), as a read has them.
      await stampAirTimes(db as typeof pool, state, r.league_id);
      await stampCastProps(state);
      const { rows: members } = await db.query(
        `SELECT m.user_id, m.player_id FROM league_memberships m WHERE m.league_id = $1 AND m.player_id IS NOT NULL`,
        [r.league_id]
      );
      const { rows: keys } = await db.query(`SELECT user_id, key FROM notifications WHERE key LIKE $1`, [`slineup:${r.league_id}:%`]);
      const due = new Map<string, { key: string; needs: LineupNeed[]; week: number }>();
      for (const m of members) {
        if (leftOutOfBroadcasts(state, m.player_id)) continue;
        const read = lineupNeeds(state, m.player_id, at);
        if (!read?.needs.length) continue;
        const told = new Set(keys.filter((k) => k.user_id === m.user_id).flatMap((k) => toldIn(String(k.key), read.episode)));
        const now = dueNeeds(read.needs, at, LEAD_MS, told);
        if (!now.length) continue;
        due.set(m.user_id, { key: needKey(r.league_id, read.episode, now), needs: now, week: read.episode });
      }
      if (!due.size) continue;
      games++;
      const message = (reader: { userId: string; tz?: string | null }): PushMessage | null => {
        const d = due.get(reader.userId);
        if (!d) return null;
        const problems = d.needs.map((n) => ({ kind: n.kind, slot: n.slot, code: n.code, name: n.castawayId ? needName(state, n.castawayId) : undefined }));
        const words = lineupPush({ game: String(r.name ?? "Your game"), week: weekName(r.episode_term, d.week), problems, lock: new Date(d.needs[0].lock), lastLock: new Date(d.needs[d.needs.length - 1].lock), now, tz: reader.tz || "America/New_York" });
        return { ...words, next: `/show/${r.season_id}/game/${r.league_id}`, tag: `slineup-${r.league_id}`, key: d.key, seasonId: r.season_id };
      };
      const out = await send(pool, [...due.keys()], "reminder", message, { seasonId: r.season_id });
      told += out.kept;
    } catch (e) {
      console.error(`[sports-lineups] league ${r.league_id}:`, (e as Error).message);
    }
  }
  return { games, told };
}
