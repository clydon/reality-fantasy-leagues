import { calledOf } from "@/lib/game/cast-name.js";
import { momentsFor } from "@/lib/game/formats/rulebook-moments.js";
import { packed, rightOf, type Asked, type Night } from "@/lib/game/story-shapes";
import { seasonBook } from "./calls";
import { pool } from "./db";
import { eventOf, insOf } from "./story-past";

// An episode's questions settled by what we already have on it (docs/PLAN-story-games.md, "Settled by what we already know"): our results, by code alone, where a question's about something they record,
// which on any show but a story is nearly every one. What they don't say is still open, for ChatGPT or the couch as ever. Nobody else's episode can come into it, and nothing here is ever read by what
// picks the next ones (story-past.ts).

export interface RecordNight extends Night {
  /** What each of its people is called. */
  called: Map<string, string>;
}

/** The moments our results may be missing with nobody the wiser, by the show's rules: a recap often leaves them out, or only a couch can say. */
export function patchyIn(book: Awaited<ReturnType<typeof seasonBook>>): Set<string> {
  try {
    return new Set(momentsFor(book.blocks).filter((m) => m.reliability === "patchy" || m.answeredBy === "league").map((m) => eventOf(book, m)));
  } catch {
    // Rules nothing can be read from.
    return new Set();
  }
}

/** What we have on one episode. */
export async function recordNight(seasonId: string, n: number): Promise<RecordNight> {
  const [book, { rows }, { rows: own }, { rows: cast }] = await Promise.all([
    seasonBook(seasonId, n),
    pool.query<{ kind: string; name: string; method: string; event: string; units: string | null }>(
      `SELECT kind, COALESCE(applied->>'castawayName', castaway_name) AS name, COALESCE(applied->>'method', method, '') AS method, COALESCE(applied->>'eventType', event_type, '') AS event, units
         FROM season_decisions WHERE season_id = $1 AND episode_number = $2 AND status = 'accepted' AND kind IN ('elimination', 'noexit', 'event') ORDER BY castaway_name, id`,
      [seasonId, n]
    ),
    // (Every result's in once somebody's whole answer is, or a moment's been taken: calls.ts episodeFacts's rule.)
    pool.query<{ whole: boolean }>(
      `SELECT EXISTS (SELECT 1 FROM episode_research r JOIN show_seasons ss ON ss.show_id = r.show_id AND ss.season_number = r.season_number
                WHERE ss.id = $1 AND r.episode_number = $2 AND r.source <> 'combined' AND r.withdrawn_at IS NULL AND r.covers IS NOT NULL AND NOT (r.covers ? 'only') AND jsonb_typeof(r.covers->'kinds') = 'null') AS whole`,
      [seasonId, n]
    ),
    // (And the team each was on that night: where they were last moved by then, else where they began.)
    pool.query<{ id: string; name: string; goesBy: string | null; team: string | null }>(
      `SELECT c.id, c.name, c.goes_by AS "goesBy", COALESCE((SELECT COALESCE(d.applied->>'method', d.method) FROM season_decisions d WHERE d.season_id = c.season_id AND d.kind = 'group' AND d.status = 'accepted'
                AND COALESCE(d.applied->>'castawayName', d.castaway_name) = c.name AND d.episode_number <= $2 ORDER BY d.episode_number DESC LIMIT 1), c.tribe_name) AS team
         FROM season_cast c WHERE c.season_id = $1 AND NOT EXISTS (SELECT 1 FROM season_decisions o WHERE o.season_id = c.season_id AND o.kind = 'elimination' AND o.status = 'accepted' AND o.castaway_name = c.name AND o.episode_number < $2)`,
      [seasonId, n]
    ),
  ]);
  const wins = new Set((book.blocks.waysOut ?? []).filter((w) => w.means === "winner").map((w) => book.aliases?.exits?.[w.id] ?? w.name));
  const called = new Map(cast.map((c) => [c.name, calledOf({ name: c.name, goesBy: c.goesBy })]));
  const out = rows.filter((r) => r.kind === "elimination" && !wins.has(r.method)).map((r) => r.name);
  const did = new Map<string, string[]>();
  for (const r of rows) if (r.kind === "event" && r.event && (r.units === null || Number(r.units) > 0)) did.set(r.event, [...new Set([...(did.get(r.event) ?? []), r.name])]);
  const whole = !!own[0]?.whole || did.size > 0;
  // (Whoever was in something, by how they came out of it: story-past.ts insOf.)
  for (const x of insOf(book)) {
    const who = [...new Set([...[...x.events].flatMap((e) => did.get(e) ?? []), ...rows.filter((r) => r.kind === "elimination" && x.exits.has(r.method)).map((r) => r.name)])];
    if (who.length) did.set(x.id, who);
  }
  const nobody = rows.some((r) => r.kind === "noexit");
  return {
    out: out.length ? out : nobody || whole ? [] : null,
    did: whole ? did : null,
    patchy: patchyIn(book),
    called,
    teams: new Map(cast.flatMap((c) => (c.team ? [[c.name, c.team]] : []))),
    names: new Map(cast.map((c) => [c.id, c.name])),
  };
}

/** Who it was, where the answer itself doesn't say: what stands under "Yes" or "A woman". */
function whyOf(q: Pick<Asked, "shape">, who: string[], called: Map<string, string>): string | null {
  const names = who.map((x) => called.get(x) ?? x);
  if (!names.length || names.length > 3 || q.shape === "team" || q.shape === "who" || q.shape === "few") return null;
  return names.length < 2 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/** When a season's episode was last looked at with nothing to say yet: not again for a moment, however many games ask. */
const quiet = new Map<string, number>();
const QUIET_MS = process.env.NODE_ENV === "production" ? 20_000 : 0;

/**
 * Every question of an episode's our results answer by themselves, answered. The same as often as it's asked, and one they've changed their mind about changes with them; one a person or ChatGPT
 * settled is left as it is. True where anything was written.
 */
export async function settleByResults(seasonId: string, n: number): Promise<boolean> {
  const key = `${seasonId}|${n}`;
  if ((quiet.get(key) ?? 0) > Date.now()) return false;
  const { rows } = await pool.query<Pick<Asked, "shape" | "options" | "about"> & { id: string; answer: string | null; why: string | null }>(
    "SELECT id, shape, options, about, answer, why FROM story_questions WHERE season_id = $1 AND episode_number = $2 AND dropped_at IS NULL AND about IS NOT NULL AND (answer IS NULL OR settled_by = 'results')",
    [seasonId, n]
  );
  let wrote = false;
  if (rows.length) {
    const night = await recordNight(seasonId, n);
    for (const r of rows) {
      const says = rightOf(r, night);
      const answer = says && packed(says.right);
      const why = says ? whyOf(r, says.who, night.called) : null;
      if (answer === r.answer && why === r.why) continue;
      await pool.query("UPDATE story_questions SET answer = $2, why = $3, settled_by = CASE WHEN $2::text IS NULL THEN NULL ELSE 'results' END, settled_at = CASE WHEN $2::text IS NULL THEN NULL ELSE now() END WHERE id = $1 AND (answer IS NULL OR settled_by = 'results')", [r.id, answer, why]);
      wrote = true;
    }
  }
  if (!wrote) {
    if (quiet.size > 500) quiet.clear();
    quiet.set(key, Date.now() + QUIET_MS);
  }
  return wrote;
}

/** The same for every episode of a season with one its results could answer: once results have come in or changed (season-decisions.ts syncSeasonLeagues). */
export async function settleSeason(seasonId: string): Promise<void> {
  const { rows } = await pool.query<{ n: number }>("SELECT DISTINCT episode_number AS n FROM story_questions WHERE season_id = $1 AND dropped_at IS NULL AND about IS NOT NULL AND (answer IS NULL OR settled_by = 'results')", [seasonId]);
  for (const { n } of rows) {
    quiet.delete(`${seasonId}|${n}`);
    await settleByResults(seasonId, n);
  }
}
