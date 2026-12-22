import StateLogic from "@/lib/game/state-logic.js";
import { openSeats, type StillToWatch } from "@/lib/game/still-to-watch";
import type { LeagueState } from "@/lib/game/types";
import { pool } from "./db";
import { seenThrough } from "./guard";

// The seats a game waits on (lib/game/still-to-watch.ts openSeats) with what each has watched, for the reads that hold the game's state: a
// bingo game's own (bingo.ts leagueBingo), the reveal's end words (season-episodes.ts) and the bell (push-events.ts). The hub asks from its
// standings (couch-hub.ts stillWatching), and a game at its own pace from its seats' marks (game-view.ts).

/** Each seat's accounts, from the game's memberships. */
export async function accountsOn(leagueId: string): Promise<Map<string, string[]>> {
  const { rows } = await pool.query<{ user_id: string; player_id: string }>("SELECT user_id, player_id FROM league_memberships WHERE league_id = $1 AND user_id IS NOT NULL AND player_id IS NOT NULL", [leagueId]);
  const out = new Map<string, string[]>();
  for (const r of rows) out.set(r.player_id, [...(out.get(r.player_id) ?? []), r.user_id]);
  return out;
}

/** Who still has to watch, of a game over as `view` has it (through its last episode), with their episodes; [] when it's decided. A seat two
 *  share waits on the one further behind. Someone who doesn't share where they are has no name (What your couch sees: guard.ts switchOn). */
export async function stillToWatch(o: { full: LeagueState; view: LeagueState; through: number; seasonId: string | null; accounts: () => Promise<Map<string, string[]>> }): Promise<(StillToWatch & { playerId: string })[]> {
  const open = openSeats(o.full, o.view, o.through);
  if (!open.size || !o.seasonId) return [];
  const season = o.seasonId;
  const on = await o.accounts();
  const seats = await Promise.all(
    [...open].map(async ([playerId, s]) => {
      const users = on.get(playerId) ?? [];
      const at = s.at ?? (users.length ? Math.min(...(await Promise.all(users.map((u) => seenThrough(u, season))))) : null);
      const left = at === null ? [] : s.episodes.filter((e) => e > at);
      return left.length ? { playerId, users, from: left[0], to: left[left.length - 1] } : null;
    })
  );
  const behind = seats.filter((s) => !!s);
  if (!behind.length) return [];
  const { rows } = await pool.query<{ user_id: string }>("SELECT user_id FROM user_settings WHERE user_id = ANY($1::text[]) AND share_where IS FALSE", [behind.flatMap((s) => s.users)]);
  const hides = new Set(rows.map((r) => r.user_id));
  // A game at its own pace says where each seat is on its page (GameView.pace), so it names them; elsewhere the person's own switch does.
  const named = StateLogic.GhostLogic.ownPace(o.full);
  return behind.map((s) => ({ playerId: s.playerId, name: !named && s.users.some((u) => hides.has(u)) ? "" : (o.view.players.find((p) => p.id === s.playerId)?.name ?? ""), from: s.from, to: s.to }));
}
