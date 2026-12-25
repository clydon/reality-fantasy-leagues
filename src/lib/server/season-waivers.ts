import StateLogic from "@/lib/game/state-logic.js";
import { copyState } from "@/lib/game/copy-state.js";
import { pickTurn } from "@/lib/game/pick-view";
import { factsOf, waiverWeek, type FactsOf, type WaiverWeek } from "@/lib/game/waiver-view";
import { isUuid, type SessionUser } from "./auth-helpers";
import { HttpError, pool } from "./db";
import { gamesHere } from "./season-games";
import { seasonFactsFor } from "./season-stats";
import { waitingPicks } from "./replace";
import { readOwnClaim } from "./waivers";
import { stampAirTimes } from "./air-times";

// Your waivers on a season (docs/PLAN-new-design.md step 6a; GET /api/seasons/[id]/waivers?couch=): the week running in
// each of your games that has waivers, as waiver-view.ts words it, from your copy at your mark. Your own claim comes from
// waiver_claims for you alone (src/lib/server/waivers.js readOwnClaim), and only once you've revealed the week's
// episode: a claim made for you would say one of yours left. The writes go through the league routes the classic app
// uses (/waivers/claims, /waivers/free-agency). Not polled: read on opening the page and after a save.
//
// `seen`: the runs you've watched (step 15 part 2: per account, so Tonight's "Waivers ran" plate goes on every phone once you've
// watched it on one; waiver_runs_seen), as "<leagueId>:<periodId>".

// "If you like" (docs/design-round/games-due-spec.md): an optional swap window you put away is kept in the same table, its period as
// "away:<periodId>": per account, so it's gone from every phone, and gone for that window alone. Three put away with no swap of yours since,
// and the ones after stay away by themselves till you use one: no setting.
const AWAY = "away:";
/** How many in a row, put away and none used, before it stops coming up by itself. */
const ENOUGH = 3;

/** Whether this week's window is put away, or has been often enough: `away`, the periods you put away in this game. */
export function putAwayNow(week: Pick<WaiverWeek, "period" | "runs">, away: Set<string>): boolean {
  if (!week.period || !away.size) return false;
  if (away.has(week.period.id)) return true;
  // Since the last one you used.
  const used = [...week.runs].reverse().find((r) => r.moves.some((m) => m.you && m.kind === "swap" && m.outcome === "got"))?.episode ?? -1;
  const before = new Map(week.runs.map((r) => [r.periodId, r.episode]));
  return [...away].filter((id) => (before.get(id) ?? Infinity) > used).length >= ENOUGH;
}

/** A swap a game that replaces as you go still has for you (pick-view.ts `swaps`), as something to put away: a turn's, by the episode it's after. The same rule:
 *  that one, or three in a row with none used since. */
const swapKey = (after: number) => `swap:${after}`;
export function swapAway(after: number, used: number, away: Set<string>): boolean {
  if (away.has(swapKey(after))) return true;
  return [...away].filter((id) => id.startsWith("swap:") && Number(id.slice(5)) > used).length >= ENOUGH;
}

export async function seasonWaivers(user: SessionUser, seasonId: string, couchId: string | null): Promise<{ games: WaiverWeek[]; seen: string[] }> {
  const { here } = await gamesHere(user, seasonId, couchId);
  const out: WaiverWeek[] = [];
  // Points and tags as the Cast tab counts them (the season's facts, through your mark), once for every game here.
  let scored: FactsOf | null = null;
  if (here.some((h) => StateLogic.WaiverLogic.supported(h.state) && !StateLogic.AsYouGoLogic.on(h.state))) {
    try {
      scored = factsOf((await seasonFactsFor(user, seasonId, couchId)).facts);
    } catch (e) {
      console.error(`[season-waivers] season ${seasonId} facts:`, e);
    }
  }
  for (const read of here) {
    try {
      const W = StateLogic.WaiverLogic;
      // The week's clock by the next episode's air time, as Tonight, the strip and the Games sheet read it (lane 2 part 3's cold read:
      // this page said "Open until Mon 6:46 AM", its opening plus a day, where every other view said "Tue 8:00 PM").
      // (On a copy: the state is the request's, everyone's who reads the game in it.)
      const untimed = W.supported(read.state) && !read.state.episodes.some((e) => e.airsAt);
      const h = untimed ? { ...read, state: copyState(read.state) } : read;
      if (untimed) {
        await stampAirTimes(pool, h.state, h.game.leagueId);
        W.refresh(h.state);
      }
      const current = W.supported(h.state) ? W.current(h.state) : null;
      const seen = h.mark === null || (current && h.mark >= current.episode);
      const claim = current && current.phase === "open" && seen ? await readOwnClaim(pool, h.game.leagueId, current.id, h.playerId, h.state) : null;
      const week = waiverWeek(h.ref, h.state, h.playerId, h.mark, h.userOf, claim?.pairs ?? null, scored);
      // As you go: what's yours to choose now, or who's just come in (pick-view.ts).
      if (week?.asYouGo) week.turn = pickTurn(h.state, h.playerId, h.mark, { userOf: h.userOf, asks: await waitingPicks(h.game.leagueId, h.state, h.playerId) });
      if (week) out.push(week);
    } catch (e) {
      console.error(`[season-waivers] league ${read.game.leagueId}:`, e);
    }
  }
  const runs = out.filter((w) => w.run || w.window || w.turn?.swaps?.left).map((w) => w.leagueId);
  const { rows } = runs.length
    ? await pool.query("SELECT league_id, period_id FROM waiver_runs_seen WHERE user_id = $1 AND league_id = ANY($2::uuid[])", [user.id, runs])
    : { rows: [] as { league_id: string; period_id: string }[] };
  for (const w of out) {
    if (w.turn?.swaps?.left) {
      const log = here.find((h) => h.game.leagueId === w.leagueId)?.state.midSeason?.log ?? [];
      const used = Math.max(-1, ...log.filter((tx) => tx.playerId === w.playerId && tx.type === "trade" && Number.isInteger(tx.episode)).map((tx) => tx.episode as number));
      w.turn.swaps.away = swapAway(w.turn.after, used, new Set(rows.filter((r) => r.league_id === w.leagueId && r.period_id.startsWith(AWAY)).map((r) => r.period_id.slice(AWAY.length))));
    }
    if (!w.window) continue;
    w.window.away = putAwayNow(w, new Set(rows.filter((r) => r.league_id === w.leagueId && r.period_id.startsWith(AWAY)).map((r) => r.period_id.slice(AWAY.length))));
    w.window.uses = w.runs.some((r) => r.moves.some((m) => m.you && m.kind === "swap" && m.outcome === "got")) || w.season.some((m) => m.you && m.kind === "swap");
  }
  return { games: out, seen: rows.filter((r) => !r.period_id.startsWith(AWAY)).map((r) => `${r.league_id}:${r.period_id}`) };
}

/** Puts this window's optional swaps away in games of yours, or brings them back (POST /api/seasons/[id]/waivers { away: { games, on } }). */
export async function putWindowsAway(user: SessionUser, away: unknown): Promise<void> {
  const a = (away ?? {}) as { games?: unknown; on?: unknown };
  const games = (Array.isArray(a.games) ? a.games : []) as { leagueId?: unknown; periodId?: unknown }[];
  const ok = (g: { leagueId?: unknown; periodId?: unknown }) => typeof g?.leagueId === "string" && isUuid(g.leagueId) && typeof g.periodId === "string" && !!g.periodId && g.periodId.length <= 90;
  if (!games.length || games.length > 60 || !games.every(ok)) throw new HttpError(400, "away: { games: [{ leagueId, periodId }], on }");
  const [ids, periods] = [games.map((g) => g.leagueId as string), games.map((g) => AWAY + (g.periodId as string))];
  if (a.on === false) {
    await pool.query("DELETE FROM waiver_runs_seen s USING unnest($2::uuid[], $3::text[]) AS x(l, p) WHERE s.user_id = $1 AND s.league_id = x.l AND s.period_id = x.p", [user.id, ids, periods]);
    return;
  }
  await pool.query(
    `INSERT INTO waiver_runs_seen (user_id, league_id, period_id)
     SELECT $1, x.l, x.p FROM unnest($2::uuid[], $3::text[]) AS x(l, p) WHERE EXISTS (SELECT 1 FROM league_memberships m WHERE m.league_id = x.l AND m.user_id = $1)
     ON CONFLICT DO NOTHING`,
    [user.id, ids, periods]
  );
}

/** You've watched a game's waiver run (POST /api/seasons/[id]/waivers { seen: { leagueId, periodId } }): a game of yours. */
export async function markRunSeen(user: SessionUser, seen: unknown): Promise<void> {
  const s = (seen ?? {}) as { leagueId?: unknown; periodId?: unknown };
  if (typeof s.leagueId !== "string" || !isUuid(s.leagueId) || typeof s.periodId !== "string" || !s.periodId || s.periodId.length > 100) {
    throw new HttpError(400, "seen: { leagueId, periodId }");
  }
  const { rowCount } = await pool.query(
    `INSERT INTO waiver_runs_seen (user_id, league_id, period_id)
     SELECT $1, $2, $3 WHERE EXISTS (SELECT 1 FROM league_memberships WHERE league_id = $2 AND user_id = $1)
     ON CONFLICT DO NOTHING`,
    [user.id, s.leagueId, s.periodId]
  );
  if (!rowCount) {
    const { rows } = await pool.query("SELECT 1 FROM league_memberships WHERE league_id = $1 AND user_id = $2", [s.leagueId, user.id]);
    if (!rows.length) throw new HttpError(404, "Not a game of yours");
  }
}
