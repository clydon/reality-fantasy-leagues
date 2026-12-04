import { entryShapes } from "@/lib/game/formats/rulebook-entry.js";
import { outcomeOf, stageKnown, type StageItem } from "@/lib/game/live-results";
import { isUuid, type SessionUser } from "./auth-helpers";
import { HttpError, pool } from "./db";
import { answeredEvents, couchResults, judgingFor, researchFacts, researchItemId, scoreBook, waysOf } from "./live-results";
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

export async function stageRead(user: SessionUser, seasonId: string, couchId: string | null, nIn: unknown, q: { entry?: unknown; at?: unknown }, now = new Date()): Promise<StageRead> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const { n, couch, aired } = await watchAccess(user, seasonId, couchId, nIn, now);
  const at = Math.min(msParam(q.at), aired);
  const book = await scoreBook(seasonId);
  if (!book || !book.blocks) throw new HttpError(409, "This show has no rulebook to score it by yet");
  const e = entryShapes(book.blocks as never).segments.flatMap((s) => s.entries).find((x) => x.key === q.entry);
  if (!e) throw new HttpError(404, "That isn't one of the episode's stages");
  const outcome = outcomeOf(e, book.aliases as never, waysOf(book));
  const [{ results, names }, research, answered] = await Promise.all([couchResults(seasonId, n, couch, user.id), researchFacts(seasonId, n), answeredEvents(seasonId)]);
  const [marks, rmarks, ctx] = await Promise.all([
    results.length
      ? pool.query<{ result_id: string; revealed_at: Date | null; hidden_at: Date | null }>(
          "SELECT result_id, revealed_at, hidden_at FROM live_result_marks WHERE user_id = $1 AND result_id = ANY($2::uuid[])",
          [user.id, results.map((r) => r.id)]
        )
      : Promise.resolve({ rows: [] as { result_id: string; revealed_at: Date | null; hidden_at: Date | null }[] }),
    research
      ? pool.query<{ item: string; revealed_at: Date | null; hidden_at: Date | null }>(
          "SELECT item, revealed_at, hidden_at FROM live_research_marks WHERE season_id = $1 AND episode = $2 AND user_id = $3",
          [seasonId, n, user.id]
        )
      : Promise.resolve({ rows: [] as { item: string; revealed_at: Date | null; hidden_at: Date | null }[] }),
    research ? judgingFor(seasonId, n, results, { exits: outcome.kind === "elimination" }) : Promise.resolve({}),
  ]);
  const revealed = new Set([...marks.rows.filter((m) => m.revealed_at).map((m) => m.result_id), ...rmarks.rows.filter((m) => m.revealed_at).map((m) => m.item)]);
  const hidden = new Set([...marks.rows.filter((m) => m.hidden_at).map((m) => m.result_id), ...rmarks.rows.filter((m) => m.hidden_at).map((m) => m.item)]);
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
