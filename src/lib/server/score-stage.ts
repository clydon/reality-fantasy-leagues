import { entryShapes } from "@/lib/game/formats/rulebook-entry.js";
import { outcomeOf, placesOf, reaching, researchItems, stageKnown, type Judging, type LiveResult, type ResearchFact, type StageItem } from "@/lib/game/live-results";
import { usualOf } from "@/lib/game/score-stages";
import { isUuid, type SessionUser } from "./auth-helpers";
import { HttpError, pool } from "./db";
import { answeredEvents, couchResults, judgingFor, RESEARCH_ITEM, researchFacts, researchItemId, scoreBook, waysOf } from "./live-results";
import { watchAccess } from "./watch-along";

// Score it by stage (docs/PLAN-watch-along-split.md W4; the rule is live-results.ts stageKnown): what's known of one stage's
// outcome at your moment, read when you open that stage. Never on the poll: a stage you haven't opened says nothing, and the
// covered result it shows is one result, never a count. A mark later than your moment stays hidden; research's results, known
// but untimed, are yours to time.

/** What a stage's sheet shows: the vote you're on, whether you've answered it (a one-answer stage), and the result to show. */
export interface StageRead {
  vote: number;
  done: boolean;
  next: (StageItem & { names: string[] }) | null;
}

function msParam(v: unknown): number {
  const ms = Number(v);
  if (!Number.isFinite(ms) || ms < 0 || ms > 21_600_000) throw new HttpError(400, "at must be a moment of the episode, in ms");
  return Math.floor(ms);
}

/** What one viewer can see of the couch's results on an episode: the results and who added them, research's, and their marks. */
async function viewOf(userId: string, seasonId: string, n: number, couch: string | null, exits: boolean) {
  const [{ results, names }, research, answered] = await Promise.all([couchResults(seasonId, n, couch, userId), researchFacts(seasonId, n), answeredEvents(seasonId)]);
  const [marks, rmarks, ctx] = await Promise.all([
    results.length
      ? pool.query<{ result_id: string; revealed_at: Date | null; hidden_at: Date | null }>(
          "SELECT result_id, revealed_at, hidden_at FROM live_result_marks WHERE user_id = $1 AND result_id = ANY($2::uuid[])",
          [userId, results.map((r) => r.id)]
        )
      : Promise.resolve({ rows: [] as { result_id: string; revealed_at: Date | null; hidden_at: Date | null }[] }),
    research
      ? pool.query<{ item: string; revealed_at: Date | null; hidden_at: Date | null }>(
          "SELECT item, revealed_at, hidden_at FROM live_research_marks WHERE season_id = $1 AND episode = $2 AND user_id = $3",
          [seasonId, n, userId]
        )
      : Promise.resolve({ rows: [] as { item: string; revealed_at: Date | null; hidden_at: Date | null }[] }),
    research ? judgingFor(seasonId, n, results, { exits }) : Promise.resolve({} as Judging),
  ]);
  const revealed = new Set([...marks.rows.filter((m) => m.revealed_at).map((m) => m.result_id), ...rmarks.rows.filter((m) => m.revealed_at).map((m) => m.item)]);
  const hidden = new Set([...marks.rows.filter((m) => m.hidden_at).map((m) => m.result_id), ...rmarks.rows.filter((m) => m.hidden_at).map((m) => m.item)]);
  return { results, names, research, answered, ctx: ctx as Judging, revealed, hidden };
}

export async function stageRead(user: SessionUser, seasonId: string, couchId: string | null, nIn: unknown, q: { entry?: unknown; at?: unknown }, now = new Date()): Promise<StageRead> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const { n, couch, aired } = await watchAccess(user, seasonId, couchId, nIn, now);
  const at = Math.min(msParam(q.at), aired);
  const book = await scoreBook(seasonId);
  if (!book || !book.blocks) throw new HttpError(409, "This show has no rulebook to score it by yet");
  const e = entryShapes(book.blocks as never).segments.flatMap((s) => s.entries).find((x) => x.key === q.entry);
  if (!e) throw new HttpError(404, "That isn't one of the episode's stages");
  const outcome = outcomeOf(e, book.aliases as never, waysOf(book));
  const { results, names, research, answered, ctx, revealed, hidden } = await viewOf(user.id, seasonId, n, couch, outcome.kind === "elimination");
  const got = stageKnown({
    outcome,
    results,
    viewer: { userId: user.id, at, together: null, revealed, hidden },
    research,
    answered,
    ctx,
    researchId: (key) => researchItemId(seasonId, n, key),
  });
  return { ...got, next: got.next ? { ...got.next, names: got.next.by.map((id) => names.get(id) ?? "") } : null };
}

// ---- a covered result's second level (W5: covered until you say) ----

/**
 * What a covered result's tap says before the hold (docs/PLAN-watch-along-split.md W5; the mock's Covered until you say): the part
 * of the episode it's from (its segment; null for a moment of any time, which names nothing), who marked it, and when that part
 * usually comes on this show by this couch's marks on earlier episodes (the Heads up's, null with fewer than two). Only a result
 * that has reached you by your moment: the poll's covered result names nothing, and this says no more until you tap.
 */
export interface CoveredRead {
  segment: string | null;
  names: string[];
  research: boolean;
  at: number;
  usual: number | null;
}

export async function coveredRead(user: SessionUser, seasonId: string, couchId: string | null, nIn: unknown, resultId: string, q: { at?: unknown }, now = new Date()): Promise<CoveredRead> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const { n, couch, aired } = await watchAccess(user, seasonId, couchId, nIn, now);
  const at = Math.min(msParam(q.at), aired);
  const v = await viewOf(user.id, seasonId, n, couch, true);
  let found: { segment: string | null; names: string[]; research: boolean; at: number } | null = null;
  if (RESEARCH_ITEM.test(resultId)) {
    const book = await scoreBook(seasonId);
    if (v.research?.length && book?.blocks) {
      const placeOf = placesOf(entryShapes(book.blocks as never), book.aliases as never, waysOf(book));
      // Where it sits in time is the poll's to say (the segment's end); here only which part it's from.
      const it = researchItems(v.research as ResearchFact[], v.results, placeOf, at, v.answered, v.ctx).find((x) => researchItemId(seasonId, n, x.key) === resultId);
      if (it && it.at <= at) found = { segment: it.segment, names: [], research: true, at: it.at };
    }
  } else if (isUuid(resultId)) {
    const seen = reaching(v.results, { userId: user.id, at, together: null, revealed: v.revealed, hidden: v.hidden }, v.research, v.answered, new Set([...v.revealed]), v.ctx).find((x) => x.id === resultId);
    const r = seen ? (v.results.find((x) => x.id === resultId) as LiveResult) : null;
    if (seen && r) found = { segment: r.segment, names: seen.by.map((id) => v.names.get(id) ?? ""), research: false, at: seen.at };
  }
  if (!found) throw new HttpError(404, "Result not found");
  return { ...found, usual: found.segment ? await usualFor(seasonId, n, couch, user.id, found.segment) : null };
}

/**
 * When a part usually comes on this show, by this couch's marks (yours alone, watching on your own): each earlier episode's
 * first result in that part (a result's moment is its latest tap), the middle of them. W6 widens it to every couch's marks.
 */
async function usualFor(seasonId: string, n: number, couch: string | null, userId: string, segment: string): Promise<number | null> {
  const { rows } = await pool.query<{ at: number }>(
    `SELECT min(x.at)::int AS at FROM (
       SELECT r.season_id, r.episode, max(t.runtime_ms) AS at
         FROM live_results r JOIN live_result_taps t ON t.result_id = r.id AND t.taken_back_at IS NULL
        WHERE r.segment = $4 AND r.couch_id IS NOT DISTINCT FROM $3::uuid
          AND ($3::uuid IS NOT NULL OR t.user_id = $5)
          AND r.season_id IN (SELECT id FROM show_seasons WHERE show_id = (SELECT show_id FROM show_seasons WHERE id = $1))
          AND NOT (r.season_id = $1 AND r.episode >= $2)
        GROUP BY r.id, r.season_id, r.episode
     ) x GROUP BY x.season_id, x.episode`,
    [seasonId, n, couch, segment, userId]
  );
  return usualOf(rows.map((r) => r.at));
}
