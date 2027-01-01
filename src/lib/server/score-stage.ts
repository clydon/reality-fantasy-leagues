import { entryShapes } from "@/lib/game/formats/rulebook-entry.js";
import { markedAt, markTimes, outcomeOf, placesOf, reaching, researchItems, stageKnown, type Judging, type LiveResult, type ResearchFact, type StageItem } from "@/lib/game/live-results";
import { usualOf } from "@/lib/game/score-stages";
import type { Where } from "@/lib/game/two-copies";
import { isUuid, type SessionUser } from "./auth-helpers";
import { HttpError, pool } from "./db";
import { sharesSql } from "./guard";
import { answeredEvents, couchResults, judgingFor, markResults, RESEARCH_ITEM, researchFacts, researchItemId, scoreBook, waysOf } from "./live-results";
import { watchAccess } from "./watch-along";
import { whereOf, type SaysCopy } from "./whose-copy";

// Score it by stage (docs/PLAN-watch-along-split.md W4; the rule is live-results.ts stageKnown): what's known of one stage's
// outcome at your moment, read when you open that stage. Never on the poll: a stage you haven't opened says nothing, and the
// covered result it shows is one result, never a count. A mark later than your moment stays hidden, your couch's or anyone's
// outside it (W6: theirs time research's results, and only the time crosses); research's results nobody timed are yours to time.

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

/**
 * What one viewer can see of the couch's results on an episode: the results and who added them, research's, their marks, and
 * when research's happened by marks from outside the couch (W6; once research's are in).
 */
async function viewOf(userId: string, seasonId: string, n: number, couch: string | null, exits: boolean, where: Where) {
  const [{ results, names }, research, answered] = await Promise.all([couchResults(seasonId, n, couch, userId, { where }), researchFacts(seasonId, n), answeredEvents(seasonId)]);
  const others = research?.length ? await markResults(seasonId, n, couch, userId, where) : [];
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
    research ? judgingFor(seasonId, n, [...results, ...others], { exits }) : Promise.resolve({} as Judging),
  ]);
  const revealed = new Set([...marks.rows.filter((m) => m.revealed_at).map((m) => m.result_id), ...rmarks.rows.filter((m) => m.revealed_at).map((m) => m.item)]);
  const hidden = new Set([...marks.rows.filter((m) => m.hidden_at).map((m) => m.result_id), ...rmarks.rows.filter((m) => m.hidden_at).map((m) => m.item)]);
  const timeOf = research?.length ? markTimes(others, research, answered, ctx as Judging) : undefined;
  return { results, names, research, answered, ctx: ctx as Judging, revealed, hidden, timeOf };
}

export async function stageRead(user: SessionUser, seasonId: string, couchId: string | null, nIn: unknown, q: { entry?: unknown; at?: unknown } & SaysCopy, now = new Date()): Promise<StageRead> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const { n, couch, aired, airing } = await watchAccess(user, seasonId, couchId, nIn, now);
  const at = Math.min(msParam(q.at), aired);
  const book = await scoreBook(seasonId, n);
  if (!book || !book.blocks) throw new HttpError(409, "This show has no rulebook to score it by yet");
  const e = entryShapes(book.blocks as never).segments.flatMap((s) => s.entries).find((x) => x.key === q.entry);
  if (!e) throw new HttpError(404, "That isn't one of the episode's stages");
  const outcome = outcomeOf(e, book.aliases as never, waysOf(book));
  const { results, names, research, answered, ctx, revealed, hidden, timeOf } = await viewOf(user.id, seasonId, n, couch, outcome.kind === "elimination", whereOf(q, at, airing));
  const got = stageKnown({
    outcome,
    results,
    viewer: { userId: user.id, at, together: null, revealed, hidden },
    research,
    answered,
    ctx,
    researchId: (key) => researchItemId(seasonId, n, key),
    timeOf,
  });
  return { ...got, next: got.next ? { ...got.next, names: got.next.by.map((id) => names.get(id) ?? "") } : null };
}

// ---- a covered result's second level (W5: covered until you say) ----

/**
 * What a covered result's tap says before the hold (docs/PLAN-watch-along-split.md W5; the mock's Covered until you say): the part
 * of the episode it's from (its segment; null for a moment of any time, which names nothing), who marked it (`marked`: research's
 * result timed by someone outside your couch, said as "someone", W6), and when that part usually comes on this show by every
 * couch's marks on earlier episodes (the Heads up's, null with fewer than two). Only a result that has reached you by your
 * moment: the poll's covered result names nothing, and this says no more until you tap.
 */
export interface CoveredRead {
  segment: string | null;
  names: string[];
  research: boolean;
  marked: boolean;
  at: number;
  usual: number | null;
}

export async function coveredRead(user: SessionUser, seasonId: string, couchId: string | null, nIn: unknown, resultId: string, q: { at?: unknown } & SaysCopy, now = new Date()): Promise<CoveredRead> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const { n, couch, aired, airing } = await watchAccess(user, seasonId, couchId, nIn, now);
  const at = Math.min(msParam(q.at), aired);
  const v = await viewOf(user.id, seasonId, n, couch, true, whereOf(q, at, airing));
  let found: Omit<CoveredRead, "usual"> | null = null;
  if (RESEARCH_ITEM.test(resultId)) {
    const book = await scoreBook(seasonId, n);
    if (v.research?.length && book?.blocks) {
      const placeOf = placesOf(entryShapes(book.blocks as never), book.aliases as never, waysOf(book));
      // Where an untimed one sits is the poll's to say (the segment's end; here the episode's end is taken as your moment, so it
      // is found); one a mark timed has reached you only 30 s past that mark.
      const it = researchItems(v.research as ResearchFact[], v.results, placeOf, at, v.answered, v.ctx, v.timeOf).find((x) => researchItemId(seasonId, n, x.key) === resultId);
      if (it && it.reaches <= at) found = { segment: it.segment, names: [], research: true, marked: !!it.marked, at: it.at };
    }
  } else if (isUuid(resultId)) {
    const seen = reaching(v.results, { userId: user.id, at, together: null, revealed: v.revealed, hidden: v.hidden }, v.research, v.answered, new Set([...v.revealed]), v.ctx).find((x) => x.id === resultId);
    const r = seen ? (v.results.find((x) => x.id === resultId) as LiveResult) : null;
    if (seen && r) found = { segment: r.segment, names: seen.by.map((id) => v.names.get(id) ?? ""), research: false, marked: false, at: seen.at };
  }
  if (!found) throw new HttpError(404, "Result not found");
  return { ...found, usual: found.segment ? await usualFor(seasonId, n, user.id, found.segment) : null };
}

/**
 * When a part usually comes on this show, by every couch's marks (W6), and everyone's on their own: on each earlier episode, each
 * couch's first result in that part (a result's moment is its latest tap; someone on their own is a couch of one), the middle of
 * them (markedAt); then the middle across the episodes (usualOf: at least two). Only marks people share, as theirs reach anyone
 * (never a show watched privately), and your own.
 */
async function usualFor(seasonId: string, n: number, userId: string, segment: string): Promise<number | null> {
  const { rows } = await pool.query<{ ep: string; at: number }>(
    `SELECT x.season_id || ':' || x.episode AS ep, min(x.at)::int AS at FROM (
       SELECT r.season_id, r.episode, COALESCE(r.couch_id::text, min(t.user_id)) AS who, max(t.runtime_ms) AS at
         FROM live_results r JOIN live_result_taps t ON t.result_id = r.id AND t.taken_back_at IS NULL
        WHERE r.segment = $3
          AND r.season_id IN (SELECT id FROM show_seasons WHERE show_id = (SELECT show_id FROM show_seasons WHERE id = $1))
          AND NOT (r.season_id = $1 AND r.episode >= $2)
          AND (t.user_id = $4 OR ${sharesSql("reactions", "t.user_id", "r.season_id")})
        GROUP BY r.id, r.season_id, r.episode, r.couch_id
     ) x GROUP BY x.season_id, x.episode, x.who`,
    [seasonId, n, segment, userId]
  );
  const byEp = new Map<string, number[]>();
  for (const r of rows) byEp.set(r.ep, [...(byEp.get(r.ep) ?? []), r.at]);
  return usualOf([...byEp.values()].map((ts) => markedAt(ts)!));
}
