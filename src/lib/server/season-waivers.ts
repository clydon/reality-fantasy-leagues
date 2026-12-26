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

// Who's yours to change on a season (GET /api/seasons/[id]/waivers?couch=), in each of your games: on a show, whoever's yours to pick for somebody who's out
// (pick-view.ts pickTurn); in a sport, the waiver week running, as waiver-view.ts words it, from your copy at your mark. Your own claim comes from
// waiver_claims for you alone (src/lib/server/waivers.js readOwnClaim), and only once you've revealed the week's
// episode. The writes go through the league routes (/replace; /waivers/claims, /waivers/free-agency). Not polled: read on opening the page and after a save.
//
// `seen`: the runs you've watched (step 15 part 2: per account, so Tonight's "Waivers ran" plate goes on every phone once you've
// watched it on one; waiver_runs_seen), as "<leagueId>:<periodId>".

// "If you like" (docs/design-round/games-due-spec.md): a swap you put away is kept in the same table, its period as "away:swap:<the episode it's after>":
// per account, so it's gone from every phone, and gone for that turn alone. Three put away with no swap of yours since, and the ones after stay away by
// themselves till you use one: no setting.
const AWAY = "away:";
/** How many in a row, put away and none used, before it stops coming up by itself. */
const ENOUGH = 3;

/** Whether a swap a game still has for you (pick-view.ts `swaps`) is put away: that one, by the episode it's after, or three in a row with none used since. */
const swapKey = (after: number) => `swap:${after}`;
export function swapAway(after: number, used: number, away: Set<string>): boolean {
  if (away.has(swapKey(after))) return true;
  return [...away].filter((id) => id.startsWith("swap:") && Number(id.slice(5)) > used).length >= ENOUGH;
}

// An app left open since before a show's weeks went (2026-12-26) still reads their half of every week, and stops on a page where it isn't there: nobody to replace, in any of them.
// (Out a release later.)
const LEFT_OPEN = { replace: [], outIds: [], soFar: 0, spotsRule: false, missed: null, nobodyFree: false, needs: null, fallback: true };
const leftOpen = (w: WaiverWeek): WaiverWeek => ({ ...LEFT_OPEN, ...w, how: { ...{ out: "", starts: null }, ...w.how, lanes: { ...{ replace: [] }, ...w.how.lanes } } });

export async function seasonWaivers(user: SessionUser, seasonId: string, couchId: string | null): Promise<{ games: WaiverWeek[]; seen: string[] }> {
  const { here } = await gamesHere(user, seasonId, couchId);
  const out: WaiverWeek[] = [];
  // Points and tags as the Cast tab counts them (the season's facts, through your mark), once for every game here.
  let scored: FactsOf | null = null;
  if (here.some((h) => StateLogic.WaiverLogic.supported(h.state) && !StateLogic.AsYouGoLogic.kind(h.state))) {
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
  const runs = out.filter((w) => w.run || w.turn?.swaps?.left).map((w) => w.leagueId);
  const { rows } = runs.length
    ? await pool.query("SELECT league_id, period_id FROM waiver_runs_seen WHERE user_id = $1 AND league_id = ANY($2::uuid[])", [user.id, runs])
    : { rows: [] as { league_id: string; period_id: string }[] };
  for (const w of out) {
    if (w.turn?.swaps?.left) {
      const log = here.find((h) => h.game.leagueId === w.leagueId)?.state.midSeason?.log ?? [];
      const used = Math.max(-1, ...log.filter((tx) => tx.playerId === w.playerId && tx.type === "trade" && Number.isInteger(tx.episode)).map((tx) => tx.episode as number));
      w.turn.swaps.uses = used >= 0;
      w.turn.swaps.away = swapAway(w.turn.after, used, new Set(rows.filter((r) => r.league_id === w.leagueId && r.period_id.startsWith(AWAY)).map((r) => r.period_id.slice(AWAY.length))));
    }
  }
  return { games: out.map(leftOpen), seen: rows.filter((r) => !r.period_id.startsWith(AWAY)).map((r) => `${r.league_id}:${r.period_id}`) };
}

/** Puts a game's swap away, or brings it back (POST /api/seasons/[id]/waivers { away: { games, on } }). */
export async function putSwapsAway(user: SessionUser, away: unknown): Promise<void> {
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
