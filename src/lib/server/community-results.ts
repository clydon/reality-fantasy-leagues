import { momentName } from "@/lib/game/moment-names";
import crypto from "crypto";
import { holdingLabel, propLabel } from "@/lib/game/dated-fact-words";
import type { PoolClient } from "pg";
import StateLogic from "@/lib/game/state-logic.js";
import { researchItems, researchSilence } from "@db/episode-research.js";
import { canonicalName, OF_A_FIX, seasonCastState } from "@db/season-decisions.js";
import { goneResults, seasonRulebook, stillCounted } from "@db/rulebooks.js";
import { seasonFormat } from "@db/season-rule-changes.js";
import { firstDecided, hadResultsBy, isExitKind, settleEpisode, sourcesLine, type Covers, type Decided, type DecisionChange, type FactInput, type FactOutcome, type FactStatus, type Flag, type Submission } from "@/lib/game/fact-status";
import type { LeagueState } from "@/lib/game/types";
import { questionsGame } from "@/lib/game/game-spec/schema.js";
import { saysNobodyLeft } from "@/lib/game/formats/answer-says.js";
import { toHold } from "@/lib/game/results-sanity.js";
import { sanityRules } from "@/lib/game/results-sanity-rules.js";
import { isReturn, outOfTurn } from "@/lib/game/stints.js";
import { isUuid, type SessionUser } from "./auth-helpers";
import { logChange } from "./change-log";
import { requireCouch } from "./couches";
import { pool, HttpError } from "./db";
import { seenThrough } from "./guard";
import { finalAtOf, seasonSchedules } from "./schedule";
import { syncSeasonLeagues, type SyncOptions } from "./season-decisions";
import { refuseTestPlayer } from "./test-players";
import { sharedIsnt } from "./newcomers";

// Results from everyone (docs/PLAN-new-design.md step 6b; db/migrations/0112). Facts are shared per season, one
// answer per fact whichever couch asks; points stay each game's own. Every answer anyone sends (a couch's paste, who
// went home, entered by hand, a ticked result) is a submission of its own in episode_research, and a source for each
// fact it reports (fact_sources). After each one, the episode's facts are settled again from all their sources and
// flags (fact-status.ts) and every league on the season is brought in line (the season sync, season-decisions.ts): what's
// trusted reaches every couch on its own, a correction comes out everywhere with a line, and a house ruling keeps the old
// result in one couch's games. Taking your answer back (Undo) withdraws the submission and settles everything again.

// catchup: the catch-up's answers for a season played before cast properties (catch-up.ts, docs/PLAN-cast-properties.md 6c).
// library-a, -b, -c: an imported season's readers, a voice each (library/import.ts, docs/PLAN-show-library.md).
export type SubmissionSource = "paste" | "quick" | "hand" | "bot" | "autopilot" | "tiebreak" | "catchup" | "library-a" | "library-b" | "library-c";

/** One result a submission reports. `noexit`: nobody went home in the episode (no castaway: castawayName ''). */
export interface SubmittedFact {
  kind: "elimination" | "event" | "exiled" | "role" | "group" | "noexit" | "prop" | "holding";
  castawayName: string;
  method?: string | null;
  eventType?: string | null;
  confidence?: "high" | "medium" | "low";
  sources?: string[];
  units?: number | null;
  juryVotes?: number | null;
  postMerge?: boolean;
}

export interface SubmitInput {
  seasonId: string;
  episode: number;
  source: SubmissionSource;
  userId: string | null;
  couchId: string | null;
  covers: Covers;
  facts: SubmittedFact[];
  payload?: unknown;
  provenance?: Record<string, unknown>;
  /** It carries everything the sender said about the episode before (the bot's answer asked again, merged into its earlier
   *  ones: db/bot-research.js runJob): those stop counting (withdrawn) as it's filed. An earlier answer that was never asked
   *  a question added since would otherwise count against every result of it (fact-status.ts: any answer not reporting a
   *  fact holds it back). */
  replaces?: boolean;
  /** A fix's own answer (fix-write.ts), which decides its results itself: filed, and nothing on the episode is settled by it. */
  fix?: boolean;
}

/** What settling an episode moved: facts that now reach every league, ones that came out, ones whose content changed. */
export interface Settled {
  live: string[];
  out: string[];
  changed: string[];
}

/** What a full answer speaks for: everyone it was asked about and every kind of result, with the moments it couldn't tell kept (fact-status.ts), so it says
 *  nothing of those. `payload`: what the answer says, as it's filed. */
export const fullCovers = (run: { castNames: string[]; episodeNumber: number; format: unknown; called?: Record<string, string> }, payload: unknown): Covers => ({
  people: run.castNames,
  kinds: null,
  moments: researchSilence(run, payload),
});

const lockKey = (seasonId: string, episode: number) => `facts:${seasonId}:${episode}`;
/** One writer at a time on an episode's results, in the caller's transaction. */
export const lockEpisode = (client: PoolClient, seasonId: string, episode: number) => client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [lockKey(seasonId, episode)]);

/** A result that says whether somebody's in the game: they left, or came back into it (docs/PLAN-returns.md). */
const isPlace = (kind: string, eventType: string | null | undefined) => kind === "elimination" || (kind === "event" && isReturn(eventType));
/** One writer at a time on who's left a season: an exit in one episode can move one in another. Taken after the episode's own lock, and before
 *  anything's written to either. */
const lockExits = (client: PoolClient, seasonId: string) => client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`exits:${seasonId}`]);

/**
 * A full answer's facts, with "nobody went home" when it says so (step 6c): it's what lets an episode with no elimination settle.
 * Only for a show people leave (its format has ways out). `saysSo`: a full answer's own word (formats/answer-says.js saysNobodyLeft), never
 * its naming nobody: one that couldn't tell said nothing of the kind (until 2026-12-22 that was filed as nobody going home). A
 * link from ChatGPT carries it as a code of its own.
 */
export function withNobodyOut(facts: SubmittedFact[], format: { exitMethods?: string[] } | null | undefined, saysSo: boolean): SubmittedFact[] {
  if (!saysSo || !format?.exitMethods?.length || facts.some((f) => f.kind === "elimination")) return facts;
  return [...facts, { kind: "noexit", castawayName: "", confidence: "high" }];
}

/** How many sources confirm a fact (the desk's Settings, app_settings 'confirm_at'; 2 by default). */
export async function confirmAt(db: { query: PoolClient["query"] } = pool): Promise<number> {
  const { rows } = await db.query("SELECT value FROM app_settings WHERE key = 'confirm_at'");
  const n = Number(rows[0]?.value);
  return Number.isInteger(n) && n >= 2 ? n : 2;
}

async function seasonKey(client: PoolClient | typeof pool, seasonId: string): Promise<{ showId: string; season: number }> {
  const { rows } = await client.query("SELECT show_id, season_number FROM show_seasons WHERE id = $1", [seasonId]);
  if (!rows.length) throw new HttpError(404, "Season not found");
  return { showId: rows[0].show_id, season: rows[0].season_number };
}

/** Files one submission and its facts, then settles the episode again. In its own transaction. */
export async function submit(input: SubmitInput): Promise<{ researchId: string; settled: Settled; facts: string[] }> {
  await refuseTestPlayer(input.userId, "fill in results");
  // (What our own bot found is its word, whoever tapped for it.)
  if (input.source === "paste" || input.source === "quick" || input.source === "hand") await sharedIsnt(input.userId, input.seasonId);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const out = await submitIn(client, input);
    await client.query("COMMIT");
    return out;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

/** submit's work inside the caller's transaction (under the episode's lock, taken here): the catch-up's try runs it and rolls back, and a
 *  correction files what it puts in with it (fix-write.ts, which settles nothing: `fix`). */
export async function submitIn(client: PoolClient, input: SubmitInput): Promise<{ researchId: string; settled: Settled; facts: string[] }> {
  {
    await lockEpisode(client, input.seasonId, input.episode);
    const key = await seasonKey(client, input.seasonId);
    let covers = input.covers;
    if (input.replaces) {
      const { rows: gone } = await client.query<{ covers: Covers | null }>(
        `UPDATE episode_research SET withdrawn_at = now()
          WHERE show_id = $1 AND season_number = $2 AND episode_number = $3 AND source = $4 AND source <> 'combined' AND withdrawn_at IS NULL
            AND submitted_by IS NOT DISTINCT FROM $5 AND couch_id IS NOT DISTINCT FROM $6 RETURNING covers`,
        [key.showId, key.season, input.episode, input.source, input.userId, input.couchId]
      );
      // In the place of an answer from before what one couldn't tell was kept, it counts as that one did, or a result settled by it could move.
      if (gone.some((g) => g.covers && !("only" in g.covers) && g.covers.kinds === null && !g.covers.moments) && !("only" in covers)) covers = { people: covers.people, kinds: covers.kinds };
    }
    const { rows } = await client.query(
      `INSERT INTO episode_research (show_id, season_number, episode_number, payload, provenance, source, submitted_by, couch_id, covers)
       VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6, $7, $8, $9::jsonb) RETURNING id`,
      [
        key.showId,
        key.season,
        input.episode,
        JSON.stringify(input.payload ?? { facts: input.facts }),
        JSON.stringify({ provider: input.source, researchedAt: new Date().toISOString(), ...(input.provenance ?? {}) }),
        input.source,
        input.userId,
        input.couchId,
        JSON.stringify(covers),
      ]
    );
    const researchId: string = rows[0].id;
    const facts = await fileFacts(client, input.seasonId, input.episode, researchId, input.facts);
    const settled = input.fix ? { live: [], out: [], changed: [] } : await settle(client, input.seasonId, key, input.episode);
    return { researchId, settled, facts };
  }
}

/** What a tried answer changes: the results it puts in, takes out or changes, and the games whose totals move. */
export interface Tried {
  changes: { name: string; label: string; how: "in" | "out" | "changed" }[];
  games: TriedGame[];
}

/** One game's totals before and after a tried answer, each player's that differ (the catch-up's scoring guard). */
export interface TriedGame {
  leagueId: string;
  name: string;
  /** Scored outside its state (Weekly Calls, bingo, a game of questions): the try can't price it, only say its results changed. */
  outside: boolean;
  players: { playerId: string; name: string; before: number; after: number }[];
  /** Episodes whose results the try changed in it. */
  episodes: number[];
}

/**
 * The scoring guard (docs/PLAN-cast-properties.md chunk 6c): an answer filed, settled and every game on the season brought in
 * line inside one transaction, each game's totals read before and after, then rolled back. Nothing is written and nobody is
 * told. The games where anything moves: a player's total, or (a game scored outside its state) its results at all. Each game
 * is read as if it had revealed everything (its reveal gate lifted on the copy, and brought in line once before the answer
 * goes in, for the baseline), so an episode a game hasn't revealed yet still counts: its scores move when it does.
 */
export async function tryResults(input: SubmitInput): Promise<Tried> {
  const { syncLeagueDecisions } = await import("./season-decisions");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows: leagues } = await client.query(
      `SELECT l.id, l.name, l.state FROM leagues l
         JOIN shows s ON s.slug = l.settings->>'showId'
         JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
        WHERE ss.id = $1 AND l.deleted_at IS NULL AND COALESCE(l.settings->>'archivedAt', '') = '' ORDER BY l.name`,
      [input.seasonId]
    );
    // The baseline: every game as it would be with everything revealed, before the answer.
    const states = new Map<string, LeagueState>();
    const before = new Map<string, Map<string, number>>();
    for (const l of leagues) {
      const state = StateLogic.migrateLeagueState(structuredClone(l.state)) as LeagueState;
      delete (state.settings as { revealedThroughEpisode?: number }).revealedThroughEpisode;
      await syncLeagueDecisions(client, l.id, state, {});
      states.set(l.id, state);
      before.set(l.id, totalsOf(state));
    }
    const { settled } = await submitIn(client, input);
    const ids = [...settled.live, ...settled.out, ...settled.changed];
    const { rows: moved } = ids.length
      ? await client.query("SELECT id, kind, castaway_name, method, event_type FROM season_decisions WHERE id = ANY($1::uuid[])", [ids])
      : { rows: [] as { id: string; kind: string; castaway_name: string; method: string | null; event_type: string | null }[] };
    const words = states.values().next().value ?? null;
    const changes: Tried["changes"] = moved.map((d) => ({
      name: d.castaway_name,
      label: words ? factLabel(words, { kind: d.kind, method: d.method ?? "", eventType: d.event_type ?? "" }) : d.method || d.kind,
      how: settled.live.includes(d.id) ? "in" : settled.out.includes(d.id) ? "out" : "changed",
    }));
    const out: TriedGame[] = [];
    for (const l of leagues) {
      const state = states.get(l.id)!;
      const r = await syncLeagueDecisions(client, l.id, state, {});
      const after = totalsOf(state);
      const outside = scoredOutside(state);
      const was = before.get(l.id)!;
      const players = [...new Set([...was.keys(), ...after.keys()])]
        .map((id) => ({ playerId: id, name: playerName(state, id), before: was.get(id) ?? 0, after: after.get(id) ?? 0 }))
        .filter((p) => p.before !== p.after);
      if (players.length || (outside && r.episodes.length)) out.push({ leagueId: l.id, name: l.name, outside, players, episodes: r.episodes });
    }
    return { changes, games: out };
  } finally {
    await client.query("ROLLBACK").catch(() => undefined);
    client.release();
  }
}

/** Each player's total as the game scores it (StateLogic.computeScores, as compare-totals.js reads it). */
function totalsOf(state: LeagueState): Map<string, number> {
  const rows = StateLogic.computeScores(state) as { playerId: string; total: number }[];
  return new Map(rows.map((r) => [r.playerId, Math.round(Number(r.total) * 100) / 100]));
}

/** Weekly Calls, bingo, squares and a game of questions keep more than their state scores (compare-totals.js says the same):
 *  read from the game's pieces (how it scores), never its type's name. */
const OUTSIDE_SCORES = new Set(["answers", "lines", "squares"]);
function scoredOutside(state: LeagueState): boolean {
  if (OUTSIDE_SCORES.has(String((StateLogic.piecesOf(state) as { scores?: string } | null)?.scores))) return true;
  return !!questionsGame(StateLogic.gameOf(state));
}

function playerName(state: LeagueState, id: string): string {
  const p = (state.players as { id: string; name?: string }[] | undefined)?.find((x) => x.id === id);
  return p?.name ?? id;
}

/** Files the facts one submission reports and its sources for them (a fact new to the season is reported; a result staged
 *  before and never reviewed takes this version; one an admin decided keeps its decision). Inside the caller's transaction. */
async function fileFacts(client: PoolClient, seasonId: string, episode: number, researchId: string, given: SubmittedFact[]): Promise<string[]> {
  const seen = new Set<string>();
  const facts: string[] = [];
  if (given.some((f) => isPlace(f.kind, f.eventType))) await lockExits(client, seasonId);
  // The season cast's own spelling, so the same person from any couch lands on one fact.
  const castState = await seasonCastState(client, seasonId);
  for (const one of given) {
    const f = { ...one, castawayName: one.kind === "noexit" ? "" : canonicalName(castState, one.castawayName) };
    const identity = `${f.kind}|${f.castawayName.toLowerCase()}|${f.eventType ?? ""}`;
    if (seen.has(identity)) continue;
    seen.add(identity);
    // A result staged before and never reviewed (no fact_status) takes this source's version; one an admin decided
    // keeps its decision (canonical or removed, locked).
    const { rows: d } = await client.query(
      `INSERT INTO season_decisions
         (season_id, episode_number, post_merge, kind, castaway_name, method, event_type, confidence, from_research, research_id,
          sources, jury_votes, units, status, fact_status, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true, $9, $10, $11, $12, 'pending', 'reported', clock_timestamp())
       ON CONFLICT (season_id, episode_number, kind, castaway_name, event_type) DO UPDATE SET
         method = CASE WHEN season_decisions.fact_status IS NULL AND season_decisions.status = 'pending' THEN EXCLUDED.method ELSE season_decisions.method END,
         confidence = CASE WHEN season_decisions.fact_status IS NULL AND season_decisions.status = 'pending' THEN EXCLUDED.confidence ELSE season_decisions.confidence END,
         jury_votes = COALESCE(season_decisions.jury_votes, EXCLUDED.jury_votes),
         units = COALESCE(season_decisions.units, EXCLUDED.units),
         post_merge = season_decisions.post_merge OR EXCLUDED.post_merge,
         from_research = true,
         locked_at = CASE WHEN season_decisions.fact_status IS NULL AND season_decisions.status <> 'pending' THEN COALESCE(season_decisions.decided_at, now()) ELSE season_decisions.locked_at END,
         fact_status = COALESCE(season_decisions.fact_status,
           CASE season_decisions.status WHEN 'accepted' THEN 'canonical' WHEN 'rejected' THEN 'removed' ELSE 'reported' END)
       RETURNING id`,
      [
        seasonId,
        episode,
        !!f.postMerge,
        f.kind,
        f.castawayName,
        f.method ?? "",
        f.eventType ?? "",
        f.confidence ?? "high",
        researchId,
        f.sources ?? [],
        Number.isInteger(f.juryVotes) ? f.juryVotes : null,
        f.units != null && Number.isFinite(f.units) && f.units > 0 ? f.units : null,
      ]
    );
    facts.push(d[0].id);
    await client.query(
      `INSERT INTO fact_sources (decision_id, research_id, method, confidence) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING`,
      [d[0].id, researchId, f.method ?? "", f.confidence ?? "high"]
    );
  }
  return facts;
}

interface FactRow {
  id: string;
  kind: string;
  castaway_name: string;
  method: string;
  event_type: string;
  status: string;
  fact_status: FactStatus | null;
  locked: boolean;
}

type Db = PoolClient | typeof pool;

/** When a person first decided a result of the episode (classic's, or one on the desk), who went home apart from the moments: what it had when a later
 *  answer came (fact-status.ts). A fix's lock isn't one, nor a result left to the answers again, nor what's about a person and not the episode (a property,
 *  something they hold). Every change standing on a result keeps how it found it (the desk's History), so one decided twice was decided the first time. */
async function decidedFrom(db: Db, seasonId: string, episode: number): Promise<Decided> {
  const { rows } = await db.query<{ kind: string; at: Date; changes: { fix: boolean; reopen: boolean; was: string | null }[] }>(
    `SELECT d.kind, d.locked_at AS at,
            COALESCE((SELECT jsonb_agg(jsonb_build_object('fix', c.undo->>'type' = 'fix', 'reopen', c.action = 'reopen', 'was', b.was) ORDER BY c.created_at)
                        FROM admin_changes c
                        CROSS JOIN LATERAL (SELECT c.undo->'before'->>'locked_at' AS was WHERE c.entity = 'fact'
                                            UNION ALL
                                            SELECT x->'before'->>'locked_at' FROM jsonb_array_elements(CASE WHEN jsonb_typeof(c.undo->'list') = 'array' THEN c.undo->'list' END) AS x WHERE c.entity = 'season' AND x->>'id' = d.id::text) AS b
                       WHERE c.undone_at IS NULL
                         AND ((c.entity = 'fact' AND c.entity_id = d.id::text) OR (c.entity = 'season' AND c.entity_id = d.season_id::text AND c.undo->>'type' IN ('fix', 'facts')))), '[]'::jsonb) AS changes
       FROM season_decisions d WHERE d.season_id = $1 AND d.episode_number = $2 AND d.locked_at IS NOT NULL AND d.kind NOT IN ('prop', 'holding')`,
    [seasonId, episode]
  );
  const out: Decided = { exits: null, moments: null };
  for (const r of rows) {
    const at = firstDecided(r.at.getTime(), r.changes.map((c): DecisionChange => ({ ...c, was: c.was === null ? null : Date.parse(c.was) })));
    const kind = isExitKind(r.kind) ? "exits" : "moments";
    if (at !== null && (out[kind] === null || at < out[kind])) out[kind] = at;
  }
  // Only who went home was decided, and its games have their moments already, from before results were shared: they had them then too.
  if (out.exits !== null && (out.moments === null || out.moments > out.exits) && (await momentsOfOwn(db, seasonId, episode))) out.moments = out.exits;
  return out;
}

/** Whether the episode's moments stand in a game from before results were shared: a game's own (nothing the season gave it), or the season's as classic
 *  left it (accepted, with no status since no answer has reported it). Neither keeps when. */
async function momentsOfOwn(db: Db, seasonId: string, episode: number): Promise<boolean> {
  const { rows } = await db.query<{ own: boolean }>(
    `SELECT EXISTS (SELECT 1 FROM season_decisions d WHERE d.season_id = $1 AND d.episode_number = $2 AND d.status = 'accepted' AND d.fact_status IS NULL AND d.kind NOT IN ('elimination', 'noexit'))
         OR EXISTS (SELECT 1 FROM leagues l JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
                      CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(l.state->'episodes') = 'array' THEN l.state->'episodes' END) AS e CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(e->'scoringEvents') = 'array' THEN e->'scoringEvents' END) AS v
                     WHERE ss.id = $1 AND l.deleted_at IS NULL AND (e->>'number')::int = $2
                       AND NOT EXISTS (SELECT 1 FROM league_applied_decisions a WHERE a.league_id = l.id AND a.detail->>'eventId' = v->>'id' AND a.detail->'preexisting' IS NULL)) AS own`,
    [seasonId, episode]
  );
  return rows[0].own;
}

/** When each of these answers' senders first said what it says, the way it says it, by answer and result: one asked again takes the place of that sender's
 *  earlier one, withdrawn in the same moment (submitIn's `replaces`), so what it repeats was said then. */
async function firstSaid(db: Db, key: { showId: string; season: number }, episode: number, answers: string[]): Promise<Map<string, number>> {
  const { rows } = await db.query<{ answer: string; decision: string; at: Date }>(
    `WITH RECURSIVE was AS (
       SELECT id AS answer, id, source, submitted_by, couch_id, researched_at FROM episode_research WHERE id = ANY($4::uuid[])
       UNION
       SELECT w.answer, e.id, e.source, e.submitted_by, e.couch_id, e.researched_at FROM was w JOIN episode_research e
         ON e.show_id = $1 AND e.season_number = $2 AND e.episode_number = $3 AND e.source = w.source AND e.withdrawn_at = w.researched_at
        AND e.submitted_by IS NOT DISTINCT FROM w.submitted_by AND e.couch_id IS NOT DISTINCT FROM w.couch_id
     )
     SELECT w.answer, f.decision_id AS decision, min(w.researched_at) AS at
       FROM was w JOIN fact_sources f ON f.research_id = w.id JOIN fact_sources now ON now.research_id = w.answer AND now.decision_id = f.decision_id AND now.method = f.method GROUP BY 1, 2`,
    [key.showId, key.season, episode, answers]
  );
  return new Map(rows.map((r) => [`${r.answer}|${r.decision}`, r.at.getTime()]));
}

/** Everything one episode's facts are settled from: the facts, the submissions that count, their sources and flags. */
async function inputsFor(db: Db, seasonId: string, key: { showId: string; season: number }, episode: number, opts: { locked?: boolean } = {}) {
  const { rows: facts } = await db.query<FactRow>(
    `SELECT id, kind, castaway_name, method, event_type, status, fact_status, locked_at IS NOT NULL AS locked
       FROM season_decisions d
      WHERE season_id = $1 AND episode_number = $2 AND fact_status IS NOT NULL ${opts.locked ? "" : "AND locked_at IS NULL"}
        -- (What a story's people aren't counted by any more stands as it was: a game made by it keeps it, whatever's answered since.)
        AND ${stillCounted("d", 3)}
      ORDER BY (kind = 'elimination') DESC, created_at`,
    [seasonId, episode, await goneResults(db, seasonId)]
  );
  const { rows: subs } = await db.query<{ id: string; key: string; at: Date; covers: Covers | null; source: string; submitted_by: string | null; couch_id: string | null; fix: boolean }>(
    `SELECT id, COALESCE(submitted_by, 'bot:' || source) AS key, researched_at AS at, covers, source, submitted_by, couch_id, ${OF_A_FIX} AS fix
       FROM episode_research
      WHERE show_id = $1 AND season_number = $2 AND episode_number = $3 AND source <> 'combined' AND withdrawn_at IS NULL
      ORDER BY researched_at`,
    [key.showId, key.season, episode]
  );
  const ids = facts.map((f) => f.id);
  const { rows: sources } = ids.length
    ? await db.query<{ decision_id: string; research_id: string; method: string; confidence: string }>(
        "SELECT decision_id, research_id, method, confidence FROM fact_sources WHERE decision_id = ANY($1::uuid[])",
        [ids]
      )
    : { rows: [] };
  const { rows: flags } = await db.query<{ id: string; decision_id: string | null; status: Flag["status"]; created_at: Date; user_id: string | null; couch_id: string | null; reason: string; note: string }>(
    "SELECT id, decision_id, status, created_at, user_id, couch_id, reason, note FROM fact_disputes WHERE season_id = $1 AND episode_number = $2 ORDER BY created_at",
    [seasonId, episode]
  );
  const submissions: Submission[] = subs.map((s) => ({ id: s.id, key: s.key, at: s.at.getTime(), covers: s.covers ?? { only: true }, fix: s.fix }));
  // The two looks after final (fact-status.ts, docs/PLAN-results-settle.md): the episode's final time (noon the day after it
  // airs), whether it had results by then (an answer from before it), and for the bot's answers since, what a person had decided when each came.
  const finalIso = finalAtOf((await seasonSchedules([seasonId])).get(seasonId))(episode);
  const finalAt = finalIso ? Date.parse(finalIso) : null;
  const hadResults = hadResultsBy(finalAt, submissions);
  const late = finalAt !== null && !hadResults ? submissions.filter((s) => s.key.startsWith("bot:") && s.at > finalAt).map((s) => s.id) : [];
  const decided = late.length ? await decidedFrom(db, seasonId, episode) : { exits: null, moments: null };
  const first = decided.exits !== null || decided.moments !== null ? await firstSaid(db, key, episode, late) : new Map<string, number>();
  const inputs: FactInput[] = facts.map((f) => ({
    id: f.id,
    kind: f.kind,
    castawayName: f.castaway_name,
    method: f.method,
    eventType: f.event_type,
    live: f.status === "accepted",
    factStatus: f.fact_status,
    locked: f.locked,
    sources: sources.filter((s) => s.decision_id === f.id).map((s) => ({ researchId: s.research_id, method: s.method, confidence: s.confidence, first: first.get(`${s.research_id}|${f.id}`) })),
    flags: flags.filter((x) => x.decision_id === f.id).map((x) => ({ id: x.id, status: x.status, at: x.created_at.getTime() })),
  }));
  return { facts, subs, submissions, inputs, flags, when: { finalAt, hadResults, decided } };
}

/** An exit or a return in the season, as nobody leaves twice reads it: whether somebody decided it (`firm`), or its sources do. */
interface PlaceRow {
  id: string;
  n: number;
  kind: string;
  name: string;
  type: string | null;
  status: string;
  firm: boolean;
}
/** An exit in another episode than the one being settled that goes in, or comes out to wait. */
interface Turn {
  id: string;
  live: boolean;
  factStatus: FactStatus;
}

/**
 * Nobody leaves a season twice with nothing to say they came back between (docs/PLAN-returns.md): of two exits the earlier stands, in whichever
 * order they came in, and the later one waits for the desk (return-doubts.ts). One somebody decided stands over one nobody did. For these people
 * alone, whose exits or returns have just moved: what a season has had all along isn't gone over.
 *
 * `now`: what the episode being settled says of its own, not written yet. Gives back which of those are held, and what moves in other episodes:
 * an exit held for one that's gone since goes in, by its own sources.
 */
async function exitsInTurn(client: PoolClient, seasonId: string, key: { showId: string; season: number }, names: Set<string>, now: ReadonlyMap<string, FactOutcome>): Promise<{ held: Set<string>; moves: Turn[] }> {
  await lockExits(client, seasonId);
  const { rows } = await client.query<PlaceRow>(
    `SELECT id, episode_number AS n, kind, lower(COALESCE(applied->>'castawayName', castaway_name)) AS name, COALESCE(applied->>'eventType', event_type) AS type, status,
            (locked_at IS NOT NULL OR fact_status IS NULL) AS firm
       FROM season_decisions
      WHERE season_id = $1 AND kind IN ('elimination', 'event') AND lower(COALESCE(applied->>'castawayName', castaway_name)) = ANY($2::text[])
        AND (status = 'accepted' OR (locked_at IS NULL AND fact_status IS NOT NULL))
      ORDER BY episode_number`,
    [seasonId, [...names]]
  );
  const places = rows.filter((r) => isPlace(r.kind, r.type));
  // One waiting in another episode: whether its own sources would have it in.
  const said = new Map<string, FactOutcome>(now);
  for (const n of new Set(places.filter((r) => r.kind === "elimination" && !r.firm && r.status === "pending" && !now.has(r.id)).map((r) => r.n))) {
    const { submissions, inputs, when } = await inputsFor(client, seasonId, key, n);
    for (const o of settleEpisode(inputs, submissions, { confirmAt: await confirmAt(client), ...when })) if (!now.has(o.id)) said.set(o.id, o);
  }
  const isIn = (r: PlaceRow) => (r.firm ? r.status === "accepted" : (said.get(r.id)?.live ?? r.status === "accepted"));
  const held = new Set<string>();
  const moves: Turn[] = [];
  for (const name of names) {
    const theirs = places.filter((r) => r.name === name && isIn(r));
    const nights = [...new Set(theirs.map((r) => r.n))].map((n) => {
      const out = theirs.find((r) => r.n === n && r.kind === "elimination") ?? null;
      return { n, out, back: theirs.some((r) => r.n === n && r.kind !== "elimination"), firm: !!out?.firm };
    });
    const late = new Set(outOfTurn(nights));
    for (const r of theirs) {
      if (r.kind !== "elimination" || r.firm) continue;
      const waits = late.has(r.n);
      if (waits) held.add(r.id);
      if (!now.has(r.id) && waits === (r.status === "accepted")) moves.push({ id: r.id, live: !waits, factStatus: waits ? "reported" : (said.get(r.id)?.factStatus ?? "reported") });
    }
  }
  return { held, moves };
}

/** Writes what exitsInTurn moved in other episodes: a new version for the leagues each. */
async function writeTurns(client: PoolClient, moves: Turn[]): Promise<void> {
  for (const m of moves)
    await client.query("UPDATE season_decisions SET fact_status = $2, status = $3, decided_at = clock_timestamp(), decided_by = NULL WHERE id = $1", [m.id, m.factStatus, m.live ? "accepted" : "pending"]);
}

/** The people these results say left, or came back into the game: whose exits to put in turn once somebody's decided one of them. */
export async function placedBy(db: Db, ids: string[]): Promise<string[]> {
  if (!ids.length) return [];
  const { rows } = await db.query<{ kind: string; type: string | null; names: string[] }>(
    `SELECT kind, COALESCE(applied->>'eventType', event_type) AS type, ARRAY[castaway_name, COALESCE(applied->>'castawayName', castaway_name)] AS names
       FROM season_decisions WHERE id = ANY($1::uuid[])`,
    [ids]
  );
  return [...new Set(rows.filter((r) => isPlace(r.kind, r.type)).flatMap((r) => r.names))];
}

/** After somebody's decided who left (the desk, a fix, an Undo): the exits of these people nobody decided, in turn with it (exitsInTurn). In the
 *  caller's transaction, or its own. True when any moved. */
export async function turnExits(seasonId: string, names: string[], client?: PoolClient): Promise<boolean> {
  if (!names.length) return false;
  if (client) {
    const { moves } = await exitsInTurn(client, seasonId, await seasonKey(client, seasonId), new Set(names.map((n) => n.toLowerCase())), new Map());
    await writeTurns(client, moves);
    return moves.length > 0;
  }
  const own = await pool.connect();
  try {
    await own.query("BEGIN");
    const moved = await turnExits(seasonId, names, own);
    await own.query("COMMIT");
    return moved;
  } catch (e) {
    await own.query("ROLLBACK");
    throw e;
  } finally {
    own.release();
  }
}

/** Results about to go in by themselves that can't be so beside what's in already, or beside each other (lib/game/results-sanity.js): no votes, and
 *  votes; first and second; another winner on one answer's word. They wait as a disputed result does, for another look or for a person. */
async function oddOnes(client: PoolClient, seasonId: string, episode: number, facts: FactRow[], outcomes: FactOutcome[]): Promise<Set<string>> {
  const at = new Map(facts.map((f) => [f.id, f]));
  const as = (f: FactRow, o?: FactOutcome) => ({ id: f.id, kind: f.kind, name: f.castaway_name, eventType: f.event_type, method: o?.method || f.method, agreed: o?.factStatus === "confirmed" });
  const coming = outcomes.filter((o) => o.live && at.get(o.id)!.status !== "accepted").map((o) => as(at.get(o.id)!, o));
  if (!coming.length) return new Set();
  const book = await seasonRulebook(client, seasonId);
  if (!book?.blocks) return new Set();
  const { rows: decided } = await client.query<FactRow>(
    `SELECT id, kind, COALESCE(applied->>'castawayName', castaway_name) AS castaway_name, COALESCE(applied->>'eventType', event_type) AS event_type, COALESCE(applied->>'method', method) AS method
       FROM season_decisions WHERE season_id = $1 AND episode_number = $2 AND status = 'accepted' AND NOT (id = ANY($3::uuid[]))`,
    [seasonId, episode, outcomes.map((o) => o.id)]
  );
  const standing = [...decided.map((f) => as(f)), ...outcomes.filter((o) => o.live && at.get(o.id)!.status === "accepted").map((o) => as(at.get(o.id)!, o))];
  return new Set(toHold(coming, standing, sanityRules(book.blocks, book.aliases)).map((m) => m.id));
}

/** Settles one episode's facts again from their sources and flags, and writes what moved. Inside the caller's transaction. `only`: these facts and
 *  nothing else of the episode's (a fix's Undo). */
async function settle(client: PoolClient, seasonId: string, key: { showId: string; season: number }, episode: number, only?: ReadonlySet<string>): Promise<Settled> {
  const { facts, submissions, inputs, flags, when } = await inputsFor(client, seasonId, key, episode);
  const outcomes = settleEpisode(only ? inputs.filter((f) => only.has(f.id)) : inputs, submissions, { confirmAt: await confirmAt(client), ...when });
  const out: Settled = { live: [], out: [], changed: [] };
  // Whose exit or return goes in or comes out by it: nobody leaves twice.
  const moving = outcomes.flatMap((o) => {
    const f = facts.find((x) => x.id === o.id)!;
    return isPlace(f.kind, f.event_type) && o.live !== (f.status === "accepted") ? [f.castaway_name.toLowerCase()] : [];
  });
  const turns = moving.length ? await exitsInTurn(client, seasonId, key, new Set(moving), new Map(outcomes.map((o) => [o.id, o]))) : null;
  const odd = await oddOnes(client, seasonId, episode, facts, outcomes);
  for (const o of outcomes) {
    const f = facts.find((x) => x.id === o.id)!;
    const cant = odd.has(o.id);
    const held = cant || !!turns?.held.has(o.id);
    const factStatus: FactStatus = cant ? "disputed" : held && o.factStatus === "confirmed" ? "reported" : o.factStatus;
    const status = o.live && !held ? "accepted" : factStatus === "removed" ? "rejected" : "pending";
    const method = o.method ?? f.method;
    if (status === f.status && factStatus === f.fact_status && method === f.method) continue;
    // A new version for the leagues (decided_at is what the season sync's ledger compares): when it goes in or comes
    // out, or what it says changes. Only its status moving (reported to confirmed) changes nothing anywhere.
    const moved = status !== f.status || method !== f.method;
    await client.query(
      `UPDATE season_decisions SET fact_status = $2, status = $3, method = $4,
              decided_at = CASE WHEN $5 THEN clock_timestamp() ELSE decided_at END, decided_by = CASE WHEN $5 THEN NULL ELSE decided_by END
        WHERE id = $1`,
      [o.id, factStatus, status, method, moved]
    );
    if (status === "accepted" && f.status !== "accepted") out.live.push(o.id);
    else if (status !== "accepted" && f.status === "accepted") out.out.push(o.id);
    else if (method !== f.method && status === "accepted") out.changed.push(o.id);
  }
  if (turns) {
    await writeTurns(client, turns.moves);
    for (const m of turns.moves) (m.live ? out.live : out.out).push(m.id);
  }
  for (const o of outcomes) {
    for (const s of o.settle) await client.query("UPDATE fact_disputes SET status = $2, settled_at = now() WHERE id = $1 AND status = 'open'", [s.id, s.status]);
  }
  if (only) return out;
  // "Something's missing": looked at again once a full answer for the episode comes in after it.
  const full = submissions.filter((s) => !("only" in s.covers) && s.covers.kinds === null);
  for (const x of flags.filter((f) => !f.decision_id && f.status === "open")) {
    if (full.some((s) => s.at > x.created_at.getTime())) await client.query("UPDATE fact_disputes SET status = 'checked', settled_at = now() WHERE id = $1", [x.id]);
  }
  return out;
}

/** The same in a caller's transaction that has the episode's lock; `only`: a fix's Undo settles what the fix touched, never the rest of the episode
 *  (results-check.ts restoreFix). */
export const settleIn = async (client: PoolClient, seasonId: string, episode: number, only?: ReadonlySet<string>): Promise<Settled> => settle(client, seasonId, await seasonKey(client, seasonId), episode, only);

/** Whether anything has been said of an episode since a moment that these facts would be settled by: an answer filed or taken back (never a fix's:
 *  it speaks for its own), or a flag on one of them. */
export async function saidSince(client: PoolClient, seasonId: string, episode: number, facts: string[], at: Date): Promise<boolean> {
  const key = await seasonKey(client, seasonId);
  const { rows } = await client.query<{ said: boolean }>(
    `SELECT EXISTS (SELECT 1 FROM episode_research WHERE show_id = $1 AND season_number = $2 AND episode_number = $3 AND source <> 'combined' AND NOT ${OF_A_FIX}
                       AND (researched_at > $4 OR withdrawn_at > $4))
         OR EXISTS (SELECT 1 FROM fact_disputes WHERE decision_id = ANY($5::uuid[]) AND created_at > $4) AS said`,
    [key.showId, key.season, episode, at, facts]
  );
  return rows[0].said;
}

/** Settles one episode again on its own (a flag, a withdrawal), in a transaction under the episode's lock. */
export async function settleNow(seasonId: string, episode: number, before?: (client: PoolClient) => Promise<void>): Promise<Settled> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await lockEpisode(client, seasonId, episode);
    if (before) await before(client);
    const settled = await settleIn(client, seasonId, episode);
    await client.query("COMMIT");
    return settled;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

/**
 * Sends an answer: files it, settles the episode, and brings every league on the season in line. `log` is the line the
 * sender's couch gets in Recent changes (its Undo takes the answer back). `reached`: only people who have come to the episode are told
 * (SyncOptions). Returns how many of the couch's games changed.
 */
export async function sendResults(
  input: SubmitInput,
  log: { kind: string; text: (count: number) => string; detail?: Record<string, unknown> },
  { reached }: Pick<SyncOptions, "reached"> = {}
): Promise<{ researchId: string; batch: string; games: number; leagues: number; settled: Settled; facts: string[]; count: number }> {
  const sent = await submit(input);
  const { rows } = await pool.query("SELECT count(*)::int AS n FROM season_decisions WHERE id = ANY($1::uuid[]) AND status = 'accepted'", [sent.facts]);
  const count: number = rows[0].n;
  const batch = crypto.randomUUID();
  const synced = await syncSeasonLeagues(input.seasonId, input.userId, {
    reached,
    log: {
      kind: log.kind,
      text: log.text(count),
      detail: { count, ...(log.detail ?? {}) },
      couchId: input.couchId,
      episode: input.episode,
      userId: input.userId,
      batch,
      undo: { type: "submission", researchId: sent.researchId, episode: input.episode },
    },
  });
  const games = synced.filter((s) => s.couchId === input.couchId && s.episodes.includes(input.episode)).length;
  const leagues = synced.filter((s) => s.episodes.includes(input.episode)).length;
  return { ...sent, batch, games, leagues, count };
}

/** Takes an answer back: it stops counting, the episode settles again, and every league follows. */
export async function withdrawResults(researchId: string, couchId: string | null, actorId: string): Promise<Settled> {
  const { rows } = await pool.query(
    `SELECT er.episode_number, ss.id AS season_id FROM episode_research er JOIN show_seasons ss ON ss.show_id = er.show_id AND ss.season_number = er.season_number
      WHERE er.id = $1 AND er.source <> 'combined'`,
    [researchId]
  );
  if (!rows.length) throw new HttpError(404, "That answer isn't here any more");
  const { episode_number: episode, season_id: seasonId } = rows[0];
  const settled = await settleNow(seasonId, episode, async (client) => {
    await client.query("UPDATE episode_research SET withdrawn_at = now() WHERE id = $1 AND withdrawn_at IS NULL", [researchId]);
  });
  await syncSeasonLeagues(seasonId, actorId, {
    log: { couchId, episode, userId: actorId, kind: "results", text: "", batch: crypto.randomUUID(), withdrawal: true },
  });
  return settled;
}

/**
 * Re-derives what every answer for the season from `fromEpisode` on says, under the season's rules now (a rulebook
 * fixed, or changed from that episode): each submission's own answers are read again into facts and sources, each
 * episode settled again, then every league brought in line, with a correction line wherever a result came out. Who
 * went home and hand entries say only what they said, so they stay; results an admin decided stay as decided.
 */
export async function restageSeason(seasonId: string, fromEpisode: number, actorId: string | null): Promise<{ episodes: number[]; answers: number }> {
  // Full answers only (they cover every kind of result): a quick check, the bot's included, says only who went home.
  const { rows: subs } = await pool.query<{ id: string; episode_number: number; payload: unknown; covers: Exclude<Covers, { only: true }>; show_id: string; season_number: number }>(
    `SELECT er.id, er.episode_number, er.payload, er.covers, er.show_id, er.season_number FROM episode_research er
       JOIN show_seasons ss ON ss.show_id = er.show_id AND ss.season_number = er.season_number
      WHERE ss.id = $1 AND er.episode_number >= $2 AND er.withdrawn_at IS NULL AND er.source IN ('paste', 'bot', 'autopilot', 'tiebreak', 'library-a', 'library-b', 'library-c')
        AND er.covers IS NOT NULL AND NOT (er.covers ? 'only') AND jsonb_typeof(er.covers->'kinds') = 'null'
      ORDER BY er.episode_number, er.researched_at`,
    [seasonId, Math.max(1, fromEpisode)]
  );
  const episodes = [...new Set(subs.map((s) => s.episode_number))];
  for (const n of episodes) {
    const format = await seasonFormat(pool, seasonId, { episode: n });
    const items = new Map<string, SubmittedFact[]>();
    for (const s of subs.filter((x) => x.episode_number === n)) {
      const read = await researchItems(pool, seasonId, { showId: s.show_id, season: s.season_number, episodeNumber: n, format }, s.payload);
      items.set(
        s.id,
        withNobodyOut(
          read.map((i) => ({ kind: i.kind, castawayName: i.name, method: i.method, eventType: i.eventType, units: i.units, juryVotes: i.juryVotes, postMerge: i.postMerge, confidence: i.confidence, sources: i.sources })),
          format,
          saysNobodyLeft(s.payload)
        )
      );
    }
    await settleNow(seasonId, n, async (client) => {
      for (const [id, facts] of items) {
        await client.query("DELETE FROM fact_sources WHERE research_id = $1", [id]);
        await fileFacts(client, seasonId, n, id, facts);
      }
      // What each couldn't tell, by the same rules; an answer from before that was kept still has none.
      for (const s of subs.filter((x) => x.episode_number === n && x.covers.moments))
        await client.query("UPDATE episode_research SET covers = $2::jsonb WHERE id = $1", [s.id, JSON.stringify(fullCovers({ castNames: s.covers.people, episodeNumber: n, format }, s.payload))]);
    });
  }
  if (episodes.length) await syncSeasonLeagues(seasonId, actorId);
  return { episodes, answers: subs.length };
}

/**
 * Settles again every episode with facts the community still has a say in (the Confirmed threshold changed; a canonical
 * one is the admin's), and syncs only the seasons where something went in, came out or changed.
 */
export async function settleEverything(actorId: string | null): Promise<{ seasons: number; episodes: number }> {
  const { rows } = await pool.query<{ season_id: string; episode_number: number }>(
    `SELECT DISTINCT d.season_id, d.episode_number FROM season_decisions d
      WHERE d.fact_status IN ('reported', 'confirmed', 'disputed', 'removed') AND d.locked_at IS NULL ORDER BY 1, 2`
  );
  const moved = new Set<string>();
  for (const r of rows) {
    const settled = await settleNow(r.season_id, r.episode_number);
    if (settled.live.length || settled.out.length || settled.changed.length) moved.add(r.season_id);
  }
  for (const s of moved) await syncSeasonLeagues(s, actorId);
  return { seasons: moved.size, episodes: rows.length };
}

// ---- reading the shared facts ----

export interface FactView {
  id: string;
  kind: string;
  name: string;
  method: string;
  eventType: string;
  status: FactStatus;
  live: boolean;
  /** "1 source", "2 sources agree", "Disputed". */
  line: string;
  sources: number;
  /** Open flags on it, and whether one is yours. */
  flags: number;
  yours: boolean;
}

/** One episode's shared facts as everyone sees them, with their status. `viewerId`: to mark your own flags. */
export async function episodeFacts(seasonId: string, episode: number, viewerId: string | null): Promise<{ facts: FactView[]; missing: number; yoursMissing: boolean }> {
  const [{ facts, submissions, inputs, flags, when }, confirm, { rows: legacy }] = await Promise.all([
    seasonKey(pool, seasonId).then((key) => inputsFor(pool, seasonId, key, episode, { locked: true })),
    confirmAt(),
    // Results an admin decided before 0112 (or a fixture's) carry no fact_status: canonical when accepted.
    pool.query<FactRow>(
      `SELECT id, kind, castaway_name, method, event_type, status, 'canonical'::text AS fact_status, true AS locked
         FROM season_decisions WHERE season_id = $1 AND episode_number = $2 AND fact_status IS NULL AND status = 'accepted'`,
      [seasonId, episode]
    ),
  ]);
  const outcomes = new Map<string, FactOutcome>(settleEpisode(inputs, submissions, { confirmAt: confirm, ...when }).map((o) => [o.id, o]));
  // What counts in the games: the facts in every league (a removed one is out; one still waiting isn't in yet).
  const views: FactView[] = [...facts, ...legacy]
    .filter((f) => f.status === "accepted")
    .map((f) => {
      const o = outcomes.get(f.id);
      const status = (o?.factStatus ?? f.fact_status ?? "canonical") as FactStatus;
      const open = flags.filter((x) => x.decision_id === f.id && x.status === "open");
      const shown = open.length && status !== "canonical" && status !== "removed" ? "disputed" : status;
      return {
        id: f.id,
        kind: f.kind,
        name: f.castaway_name,
        method: f.method,
        eventType: f.event_type,
        status: shown as FactStatus,
        live: f.status === "accepted",
        line: sourcesLine({ factStatus: shown as FactStatus, yes: o?.yes ?? 1 }),
        sources: o?.yes ?? 0,
        flags: open.length,
        yours: !!viewerId && open.some((x) => x.user_id === viewerId),
      };
    });
  const missing = flags.filter((x) => !x.decision_id && x.status === "open");
  return { facts: views, missing: missing.length, yoursMissing: !!viewerId && missing.some((x) => x.user_id === viewerId) };
}

/** One fact as settling one episode would leave it: in every league or not, and its status. */
export interface WhatIf {
  live: boolean;
  status: FactStatus;
  yes: number;
}

/**
 * What settling one episode would come to with an answer left out (`without`: the desk's Take it back) or one more added
 * (`add`: the desk's paste before it's filed, sent by `key`), nothing written: each fact as it stands and as it would,
 * and the added answer's results that are no fact yet (by kind, person and moment), each as it would settle. A fact an
 * admin decided stays as decided.
 */
export async function settleWhatIf(
  seasonId: string,
  episode: number,
  change: { without?: string; add?: { key: string; covers: Covers; facts: SubmittedFact[] } }
): Promise<{ now: Map<string, WhatIf>; then: Map<string, WhatIf>; added: { fact: SubmittedFact; existing: string | null; then: WhatIf }[] }> {
  const client = await pool.connect();
  try {
    const key = await seasonKey(client, seasonId);
    const { facts, submissions, inputs, when } = await inputsFor(client, seasonId, key, episode, { locked: true });
    const need = await confirmAt(client);
    const view = (o: FactOutcome): WhatIf => ({ live: o.live, status: o.factStatus, yes: o.yes });
    const now = new Map(settleEpisode(inputs, submissions, { confirmAt: need, ...when }).map((o) => [o.id, view(o)]));
    let subs = submissions.filter((s) => s.id !== change.without);
    let ins = inputs;
    const added: { fact: SubmittedFact; existing: string | null; id: string }[] = [];
    if (change.add) {
      const id = "what-if";
      subs = [...subs, { id, key: change.add.key, at: Date.now(), covers: change.add.covers }];
      const castState = await seasonCastState(client, seasonId);
      const identity = (kind: string, name: string, eventType: string) => `${kind}|${name.toLowerCase()}|${eventType}`;
      const byIdentity = new Map(facts.map((f) => [identity(f.kind, f.castaway_name, f.event_type), f.id]));
      ins = inputs.map((f) => ({ ...f, sources: [...f.sources] }));
      const seen = new Set<string>();
      for (const one of change.add.facts) {
        const name = one.kind === "noexit" ? "" : canonicalName(castState, one.castawayName);
        const k = identity(one.kind, name, one.eventType ?? "");
        if (seen.has(k)) continue;
        seen.add(k);
        const existing = byIdentity.get(k) ?? null;
        const source = { researchId: id, method: one.method ?? "", confidence: one.confidence ?? "high" };
        if (existing) ins.find((f) => f.id === existing)!.sources.push(source);
        else ins.push({ id: `new:${added.length}`, kind: one.kind, castawayName: name, method: one.method ?? "", eventType: one.eventType ?? "", live: false, factStatus: null, locked: false, sources: [source], flags: [] });
        added.push({ fact: { ...one, castawayName: name }, existing, id: existing ?? `new:${added.length}` });
      }
    }
    const then = new Map(settleEpisode(ins, subs, { confirmAt: need, ...when }).map((o) => [o.id, view(o)]));
    return { now, then, added: added.map((a) => ({ fact: a.fact, existing: a.existing, then: then.get(a.id)! })) };
  } finally {
    client.release();
  }
}

/** Every live fact on the season that has only one source or is disputed, by episode and person: the "1 source" marks.
 *  Never a role (the Traitors' faction is a secret while someone's still in). */
export async function unsettledFacts(seasonId: string, through: number): Promise<Map<number, Map<string, "reported" | "disputed">>> {
  const { rows } = await pool.query<{ episode_number: number; castaway_name: string; fact_status: string; flags: number }>(
    `SELECT d.episode_number, d.castaway_name, d.fact_status,
            (SELECT count(*)::int FROM fact_disputes x WHERE x.decision_id = d.id AND x.status = 'open') AS flags
       FROM season_decisions d
      WHERE d.season_id = $1 AND d.status = 'accepted' AND d.episode_number <= $2 AND d.kind NOT IN ('role', 'noexit') AND d.fact_status IN ('reported', 'disputed', 'confirmed') AND ${stillCounted("d", 3)}`,
    [seasonId, Number.isFinite(through) ? through : 100000, await goneResults(pool, seasonId)]
  );
  const out = new Map<number, Map<string, "reported" | "disputed">>();
  for (const r of rows) {
    const mark = r.fact_status === "disputed" || r.flags > 0 ? "disputed" : r.fact_status === "reported" ? "reported" : null;
    if (!mark) continue;
    const ep = out.get(r.episode_number) ?? new Map();
    if (ep.get(r.castaway_name) !== "disputed") ep.set(r.castaway_name, mark);
    out.set(r.episode_number, ep);
  }
  return out;
}

/** Who sent each episode's full answers, and how far they agree: Backstage's "filled in by riley · Confirmed". `bot`: the first
 *  was the bot's own (Autopilot, or a tie-break run), with nobody to name. */
export async function fillState(seasonId: string, episodes: number[]): Promise<Map<number, { by: string | null; byCouch: string | null; bot: boolean; sources: number }>> {
  const out = new Map<number, { by: string | null; byCouch: string | null; bot: boolean; sources: number }>();
  if (!episodes.length) return out;
  const { rows } = await pool.query<{ episode_number: number; key: string; who: string | null; couch_id: string | null; source: string; submitted_by: string | null }>(
    `SELECT er.episode_number, COALESCE(er.submitted_by, 'bot:' || er.source) AS key, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS who, er.couch_id, er.source, er.submitted_by
       FROM episode_research er JOIN show_seasons ss ON ss.show_id = er.show_id AND ss.season_number = er.season_number
       LEFT JOIN "user" u ON u.id = er.submitted_by
      WHERE ss.id = $1 AND er.episode_number = ANY($2::int[]) AND er.source <> 'combined' AND er.withdrawn_at IS NULL
        AND er.covers IS NOT NULL AND NOT (er.covers ? 'only') AND jsonb_typeof(er.covers->'kinds') = 'null'
      ORDER BY er.researched_at`,
    [seasonId, episodes]
  );
  const keys = new Map<number, Set<string>>();
  for (const r of rows) {
    if (!out.has(r.episode_number)) out.set(r.episode_number, { by: r.who, byCouch: r.couch_id, bot: !r.submitted_by && r.source !== "paste", sources: 0 });
    keys.set(r.episode_number, (keys.get(r.episode_number) ?? new Set()).add(r.key));
  }
  for (const [n, k] of keys) out.get(n)!.sources = k.size;
  return out;
}

// ---- "Something wrong?" ----

const REASONS = ["didnt-happen", "wrong-person", "wrong-episode", "other", "missing"] as const;
export type FlagReason = (typeof REASONS)[number];

/**
 * Flags a result (or something missing from an episode). Anyone on a couch who has seen the episode; the flag goes to a
 * shared check, so nothing changes in anyone's games until it's settled. Returns how many others flagged it too.
 */
export async function flagResult(user: SessionUser, seasonId: string, couchId: string | null, body: { episode?: unknown; decisionId?: unknown; reason?: unknown; note?: unknown; link?: unknown }): Promise<{ others: number; status: FactStatus | null }> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  await refuseTestPlayer(user.id, "flag results");
  await sharedIsnt(user.id, seasonId);
  if (couchId) await requireCouch(user, couchId);
  const episode = Number(body.episode);
  if (!Number.isInteger(episode) || episode < 1) throw new HttpError(400, "episode required");
  if ((await seenThrough(user.id, seasonId)) < episode) throw new HttpError(403, `Reveal Episode ${episode} first`);
  const reason = String(body.reason ?? "") as FlagReason;
  if (!REASONS.includes(reason)) throw new HttpError(400, "Say what's wrong");
  const note = typeof body.note === "string" ? body.note.trim().slice(0, 500) : "";
  const link = typeof body.link === "string" && body.link.trim() ? body.link.trim().slice(0, 500) : null;
  if (link && !/^https?:\/\//i.test(link)) throw new HttpError(400, "A link starts with https://");
  const decisionId = reason === "missing" ? null : typeof body.decisionId === "string" && isUuid(body.decisionId) ? body.decisionId : null;
  if (reason === "missing" && !note) throw new HttpError(400, "Say what happened");
  if (reason !== "missing") {
    if (!decisionId) throw new HttpError(400, "Which result?");
    const { rows } = await pool.query("SELECT 1 FROM season_decisions WHERE id = $1 AND season_id = $2 AND episode_number = $3 AND status = 'accepted'", [decisionId, seasonId, episode]);
    if (!rows.length) throw new HttpError(404, "That result isn't in this episode");
  }
  await settleNow(seasonId, episode, async (client) => {
    if (decisionId) {
      await client.query(
        `INSERT INTO fact_disputes (season_id, episode_number, decision_id, user_id, couch_id, reason, note, link) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (decision_id, user_id) WHERE status = 'open' AND decision_id IS NOT NULL DO UPDATE SET reason = EXCLUDED.reason, note = EXCLUDED.note, link = EXCLUDED.link`,
        [seasonId, episode, decisionId, user.id, couchId, reason, note, link]
      );
    } else {
      await client.query("INSERT INTO fact_disputes (season_id, episode_number, user_id, couch_id, reason, note, link) VALUES ($1, $2, $3, $4, $5, $6, $7)", [
        seasonId,
        episode,
        user.id,
        couchId,
        reason,
        note,
        link,
      ]);
    }
  });
  if (!decisionId) return { others: 0, status: null };
  const { rows } = await pool.query(
    `SELECT d.fact_status, (SELECT count(*)::int FROM fact_disputes x WHERE x.decision_id = d.id AND x.status = 'open' AND x.user_id IS DISTINCT FROM $2) AS others
       FROM season_decisions d WHERE d.id = $1`,
    [decisionId, user.id]
  );
  return { others: rows[0]?.others ?? 0, status: rows[0]?.fact_status ?? null };
}

/** The episodes of a season with a question open: a disputed result, or a flag no answer has checked yet. */
export async function openQuestions(seasonId: string): Promise<Map<number, number>> {
  const { rows } = await pool.query<{ episode_number: number; n: number }>(
    `SELECT episode_number, count(*)::int AS n FROM (
        SELECT d.episode_number FROM season_decisions d WHERE d.season_id = $1 AND d.fact_status = 'disputed' AND d.locked_at IS NULL
        UNION ALL
        SELECT x.episode_number FROM fact_disputes x
         WHERE x.season_id = $1 AND x.status = 'open'
           AND (x.decision_id IS NULL OR NOT EXISTS (SELECT 1 FROM season_decisions d WHERE d.id = x.decision_id AND (d.fact_status = 'disputed' OR d.locked_at IS NOT NULL)))
      ) q GROUP BY episode_number`,
    [seasonId]
  );
  return new Map(rows.map((r) => [r.episode_number, r.n]));
}

/** The flags sent from a couch, newest first, with how each stands. */
export async function couchFlags(
  seasonId: string,
  couchId: string,
  seen: number,
  label: (f: { kind: string; method: string; eventType: string }) => string = (f) => (f.kind === "event" ? f.eventType : f.method || f.kind)
): Promise<{ id: string; episode: number; who: string; what: string | null; reason: string; status: string; at: string }[]> {
  const { rows } = await pool.query(
    `SELECT x.id, x.episode_number, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS who, x.reason, x.status, x.created_at, d.castaway_name, d.kind, d.method, d.event_type
       FROM fact_disputes x LEFT JOIN "user" u ON u.id = x.user_id LEFT JOIN season_decisions d ON d.id = x.decision_id
      WHERE x.season_id = $1 AND x.couch_id = $2 AND x.episode_number <= $3
      ORDER BY x.created_at DESC LIMIT 20`,
    [seasonId, couchId, Number.isFinite(seen) ? seen : 100000]
  );
  // The fixes sent from the Episodes tab stand with them (result-fixes.ts), in the same words.
  const { rows: fixes } = await pool.query<{ id: string; ep: number; state: string; about: { type: string; names: string[] }; at: Date; who: string | null }>(
    `SELECT DISTINCT ON (f.id) f.id, f.episode_number AS ep, f.state, f.about, f.created_at AS at, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS who
       FROM result_fixes f JOIN result_fix_people p ON p.fix_id = f.id AND p.couch_id = $2 JOIN "user" u ON u.id = p.user_id
      WHERE f.season_id = $1 AND f.episode_number <= $3 AND f.state <> 'back' ORDER BY f.id, p.at`,
    [seasonId, couchId, Number.isFinite(seen) ? seen : 100000]
  );
  const typed = (t: string) => label(t.startsWith("out:") ? { kind: "elimination", method: t.slice(4), eventType: "" } : t.startsWith("group:") ? { kind: "group", method: t.slice(6), eventType: "" } : { kind: "event", method: "", eventType: t });
  const sent = fixes.map((f) => ({ id: f.id, episode: f.ep, who: f.who ?? "someone", what: `${f.about.names.length > 2 ? `${f.about.names.length} people` : f.about.names.join(" and ")} · ${typed(f.about.type)}`, reason: "fix", status: { checking: "open", fixed: "fixed", kept: "same" }[f.state] ?? f.state, at: f.at.toISOString() }));
  const flags = rows.map((r) => ({
    id: r.id,
    episode: r.episode_number,
    who: r.who ?? "someone",
    what: r.castaway_name ? `${r.castaway_name} · ${label({ kind: r.kind, method: r.method, eventType: r.event_type })}` : null,
    reason: r.reason,
    status: r.status,
    at: r.created_at.toISOString(),
  }));
  return [...sent, ...flags].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 20);
}

/** Who can fill in results on a couch: anyone on it, or only people who run games. */
export async function couchFillsResults(couchId: string): Promise<boolean> {
  const { rows } = await pool.query("SELECT results_by_anyone FROM couches WHERE id = $1", [couchId]);
  return rows[0]?.results_by_anyone ?? true;
}

/** A league's results for an episode as a label each, for the plate and the dispute sheet ("Found an idol"). */
export function factLabel(state: LeagueState, f: { kind: string; method: string; eventType: string }): string {
  if (f.kind === "event") return momentName(state, f.eventType);
  if (f.kind === "group") return `Moved to ${f.method}`;
  if (f.kind === "prop") return propLabel(f.eventType, f.method);
  if (f.kind === "holding") return holdingLabel(f.eventType, f.method);
  if (f.kind === "exiled") return "Exiled";
  if (f.kind === "noexit") return "Nobody went home";
  return f.method || f.kind;
}

/** Sets who can fill in results on a couch; a line in Recent changes for the couch's games the setter runs on this season. */
export async function setWhoFills(userId: string, couchId: string, leagueIds: string[], anyone: boolean): Promise<{ anyone: boolean }> {
  await pool.query("UPDATE couches SET results_by_anyone = $2 WHERE id = $1", [couchId, anyone]);
  const batch = crypto.randomUUID();
  const text = anyone ? "Anyone on the couch can fill in results" : "Only people who run games fill in results";
  for (const id of leagueIds) await logChange(pool, id, { userId, kind: "settings.fill", tier: 1, text, batch });
  return { anyone };
}
