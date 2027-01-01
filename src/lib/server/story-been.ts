import type { Pool, PoolClient } from "pg";
import type { LeagueState } from "@/lib/game/types";
import StateLogic from "@/lib/game/state-logic.js";
import { dayOnly, seenFrom } from "@/lib/game/day-only";
import * as Air from "@/lib/game/air-schedule.js";
import * as Spec from "@/lib/game/game-spec";
import { ask } from "./ask";

// A story's episodes, as a game that asks about each has them (docs/PLAN-story-games.md): the ones that have been, and whether its last is still waiting to be settled. Stamped on every read of
// the game's state (air-times.ts beside its air times; league-states.ts for the reads that take a state as it's stored: Home, who can join, the finished games), never saved.

/** How long an episode runs, where nobody's said (schedule.ts DEFAULT_RUNTIME_MIN). */
const RUNS_MIN = 60;
/** And an award show. */
const NIGHT_MIN = 180;
const DAY_MS = 86_400_000;

/** A season's schedule as its games' air times are stamped from it. */
export const airRows = (db: Pool | PoolClient, showId: string, wikiSeason: number) =>
  ask(
    db,
    `SELECT ss.id AS season_id, to_char(ss.premiere_date, 'YYYY-MM-DD') AS premiere_date, to_char(ss.air_time, 'HH24:MI') AS air_time, ss.air_tz,
            -- (A story: its rules say it's scripted, formats/story-moments.js isStory.)
            EXISTS (SELECT 1 FROM rulebooks rb WHERE rb.owner_kind = 'season' AND rb.season_id = ss.id AND rb.status <> 'archived' AND rb.blocks->>'kind' = 'series' AND rb.blocks->>'start' = 'scripted') AS story,
            s.kind = 'awards' AS awards, sad.air_dates AS wiki_air_dates, sad.runtimes, ss.episode_minutes, ss.release, s.kind = 'sport' AS sport, ss.status = 'completed' AS over, ss.episode_count
       FROM show_seasons ss JOIN shows s ON s.id = ss.show_id
       -- The wiki's dates with research-confirmed starts over them (0067): a week off moves the locks too.
       LEFT JOIN season_air_dates sad ON sad.season_id = ss.id
      WHERE s.slug = $1 AND ss.season_number = $2`,
    [showId, wikiSeason]
  );

/** Whether anybody in the game has said it's out (said-out.ts), on the day it is, before anybody could say so: then it's been. Asked only on that day. */
async function saidOut(db: Pool | PoolClient, seasonId: string, leagueId: string | undefined, n: number, at: number): Promise<boolean> {
  if (!leagueId || seenFrom(at) === at || seenFrom(at) > Date.now()) return false;
  const { rows } = await db.query("SELECT 1 FROM season_outs o JOIN league_memberships m ON m.user_id = o.user_id AND m.league_id = $3::uuid WHERE o.season_id = $1 AND o.episode = $2 LIMIT 1", [seasonId, n, leagueId]);
  return rows.length > 0;
}

/** Whether an award of a ballot's still has no winner. (Asked for as it's wanted: award-night.ts reads games itself.) */
async function winnersOpen(db: Pool | PoolClient, seasonId: string, leagueId: string): Promise<boolean> {
  const { askableAwards, wonOf } = await import("./award-night").then(async (n) => ({ wonOf: n.wonOf, askableAwards: (await import("./awards")).askableAwards }));
  const { rows } = await db.query<{ couch_id: string | null }>("SELECT couch_id FROM leagues WHERE id = $1", [leagueId]);
  const [awards, won] = await Promise.all([askableAwards(seasonId), wonOf(seasonId, rows[0]?.couch_id ?? null)]);
  return awards.some((a) => !won.get(a.key)?.winners.length);
}

/**
 * docs/PLAN-story-games.md: each episode of a story that's aired, on a game that asks about each ("What happens next?"), as one that's been (`ep.been`): nobody goes home in a story,
 * so no results come and none are waited for (any other show's do, and are). An award show's the same: nobody goes home, and its winners are kept apart (award-night.ts). By the broadcast's clock whatever the game's pace (whoever hasn't seen it has it taken out of their copy: the spoiler view), a season
 * that's over all of them. An episode the game has no row for yet gets one, the same each time it's read.
 *
 * Its last one been, the game still isn't over while something it asked there is open (`storyWaits`): nobody's won till it's known what happened. All of them in, or two days after the first
 * was (what's open by then counts for nobody); with nobody asking at all, two weeks after they were written. To the season's end, that's its last episode once the season's over.
 */
export async function stampBeen(db: Pool | PoolClient, state: LeagueState, leagueId?: string): Promise<void> {
  state.episodes.forEach((ep) => delete ep.been);
  delete state.storyWaits;
  if (!StateLogic.AnswerLogic.questions(state).some(Spec.isSee)) return;
  const { showId, wikiSeason } = state.settings ?? {};
  if (!showId || wikiSeason == null) return;
  const r = (await airRows(db, showId, wikiSeason)).rows[0];
  if (!r) return;
  const season = { premiereDate: r.premiere_date, airTime: r.air_time, airTz: r.air_tz, sport: false };
  const dates = r.wiki_air_dates || {};
  const runtimes = (r.runtimes || {}) as Record<string, number>;
  // (Every one of the season's, whatever the game's own span, as results are on any other show: whoever's in a game of Episode 1 goes on to 2.)
  // (A show with results waits for them, as every other game on it does: nothing's stamped. Its questions about an episode may be answered sooner; the next one's grow out of what those results say.)
  const to = !r.story && !r.awards ? 0 : Math.max((r.episode_count as number | null) ?? 0, ...Object.keys(dates).map(Number).filter(Number.isInteger), ...state.episodes.map((e) => e.number));
  for (let n = 1; n <= to; n++) {
    const at = Air.episodeAirTime(season, n, dates);
    const long = r.release === "binge" ? 0 : Number.isInteger(runtimes[n]) ? runtimes[n] : ((r.episode_minutes as number | null) ?? (r.awards ? NIGHT_MIN : RUNS_MIN));
    if (!(at ? at.getTime() + (dayOnly(at.getTime()) ? 0 : long * 60_000) <= Date.now() || (await saidOut(db, r.season_id, leagueId, n, at.getTime())) : r.over)) continue;
    let ep = state.episodes.find((e) => e.number === n);
    if (!ep) (ep = StateLogic.ensureEpisodeNumber(state, n, false)).id = `been-${n}`;
    ep.been = true;
  }
  if (StateLogic.endEpisode(state) === null && r.over && Number.isInteger(r.episode_count) && r.episode_count >= (StateLogic.startEpisode(state) ?? 1)) state.seasonLast = r.episode_count as number;
  const last = StateLogic.lastEpisode(state);
  if (last === null || !state.episodes.some((e) => e.number === last && StateLogic.episodeHasResults(e))) return;
  // (A ballot's awards aren't story questions: it waits for a winner in each, by what its couch has, for two days.)
  if (StateLogic.AnswerLogic.questions(state).some((q) => q.awards === true)) {
    const at = Air.episodeAirTime(season, last, dates);
    const until = at ? at.getTime() + 2 * DAY_MS : 0;
    if (leagueId && until > Date.now() && (await winnersOpen(db, r.season_id, leagueId))) state.storyWaits = { until };
    return;
  }
  const { rows } = await db.query<{ open: number; first: Date | null; made: Date | null }>(
    `WITH q AS (
       SELECT q.league_id IS NOT NULL AS own, q.created_at, COALESCE(a.answer, q.answer) AS answer, COALESCE(a.settled_at, q.settled_at) AS at
         FROM story_questions q LEFT JOIN story_asks a ON a.question_id = q.id AND a.league_id = $2::uuid AND a.answer IS NOT NULL
        WHERE q.season_id = $1 AND q.episode_number = $3 AND q.dropped_at IS NULL AND (q.league_id IS NULL OR q.league_id = $2::uuid) AND q.book = $4)
     SELECT count(*) FILTER (WHERE answer IS NULL)::int AS open, min(at) AS first, min(created_at) AS made FROM q WHERE own = (SELECT bool_or(own) FROM q)`,
    [r.season_id, leagueId ?? null, last, StateLogic.AnswerLogic.questions(state).some((q) => Spec.isSee(q) && q.book === true)]
  );
  const { open, first, made } = rows[0] ?? {};
  if (open && made) state.storyWaits = { until: first ? first.getTime() + 2 * DAY_MS : made.getTime() + 14 * DAY_MS };
}
