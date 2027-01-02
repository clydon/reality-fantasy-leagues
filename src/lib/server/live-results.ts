import { goneResults } from "@db/rulebooks.js";
import { createHash } from "crypto";
import { entryShapes } from "@/lib/game/formats/rulebook-entry.js";
import { groupsEndAt } from "@/lib/game/formats/rulebook-compile.js";
import {
  markTimes,
  placesOf,
  reaching,
  researchItems,
  researchMarked,
  researchReaching,
  type Judging,
  type LiveResult,
  type ResearchFact,
  type Seen,
  type Viewer,
} from "@/lib/game/live-results";
import type { KnownMinute } from "@/lib/game/told-night";
import { placeFor, placeSql, type Where } from "@/lib/game/two-copies";
import { LATE_MS } from "@/lib/game/watch-along";
import type { PoolClient } from "pg";
import { asKnown } from "./known-rules";
import { finalAtOf, seasonSchedules } from "./schedule";
import { pool } from "./db";
import { whoIsIn } from "@db/who-is-in.js";
import { teamThere, toCome } from "./came-in";
import { sharesSql } from "./guard";
import { frozenForChecks } from "./request-once";
import { stampOf } from "./whose-copy";

// Community scoring, the read (docs/PLAN-community-scoring.md; the rules are src/lib/game/live-results.ts; migrations 0457,
// 0458). Watch along's poll (watch-along.ts watchRead) carries what reaches you when it asks (`rv`): the couch's results (from
// people on it who share their watch along reactions, or their play in your together session, as its reactions are) and your
// own, judged against research's results once they're in, with research's results nobody scored placed among them; and nothing
// (null) while the version it has still holds. The writes are live-results-write.ts. Nothing here is a final result.

/** A result as it reaches you, with who added it by name for its faces. */
export interface LiveSeen extends Seen {
  names: string[];
}

/** Where your watch along is: your clock (ms into the episode, never past what's aired), your together session, the episode's end (ms). */
export interface LiveView {
  at: number;
  session: string | null;
  end: number;
  /** What's known of your copy (two-copies.ts): where on your clock a minute of somebody else's is. */
  where: Where;
}

interface TapRow {
  id: string;
  entry: string;
  kind: "event" | "elimination";
  moment: string;
  method: string | null;
  people: string[];
  segment: string | null;
  slot: string | null;
  units: number | null;
  group_name: string | null;
  on_people: string[];
  on_moment: string | null;
  member: string | null;
  votes: number | null;
  user_id: string;
  runtime_ms: number;
  copy_ms: number | null;
  aired_ms: number | null;
  late_ms: number | null;
  show_ms: number | null;
  beside: boolean;
  mode: "stream" | "live";
  confirmed_at: Date;
  taken_back_at: Date | null;
  name: string | null;
}

// The parameters every query here shares: $1 season, $2 episode, $3 couch (null: on your own), $4 you, $5 your together session.
const ON_EPISODE = "r.season_id = $1 AND r.episode = $2 AND r.couch_id IS NOT DISTINCT FROM $3::uuid";
// A tap made in your together session: after it began, by someone in it now (watch-along.ts SAID_TOGETHER, for taps; the rules'
// tapDelay reads the same from Viewer.together).
const TAP_TOGETHER = `($5::uuid IS NOT NULL AND t.confirmed_at >= (SELECT created_at FROM watch_sessions WHERE id = $5::uuid)
  AND EXISTS (SELECT 1 FROM watch_session_people p WHERE p.session_id = $5::uuid AND p.user_id = t.user_id AND p.left_at IS NULL))`;
// The taps you may see, as watch along's reactions: yours, and the couch's people's who share their reactions, or their play in
// your together session.
const TAP_SEEN = `(t.user_id = $4 OR ($3::uuid IS NOT NULL AND t.user_id IN (SELECT user_id FROM couch_members WHERE couch_id = $3::uuid)
  AND (${sharesSql("reactions", "t.user_id", "r.season_id")} OR (${sharesSql("play", "t.user_id", "r.season_id")} AND ${TAP_TOGETHER}))))`;

/** One of research's results nobody scored, as the read names it: never what it is (the cover names nothing). */
export const RESEARCH_ITEM = /^rs_[0-9a-f]{20}$/;
export const researchItemId = (seasonId: string, n: number, key: string) => `rs_${createHash("sha1").update(`${seasonId}:${n}:${key}`).digest("hex").slice(0, 20)}`;

// The parts of a season's rulebook Score it reads (its blocks and aliases, the phase starts the desk confirmed; one rulebook a
// season, rulebooks_one_per_season), kept 30 s a season: taps come in bursts, the read asks each 5 s, and the whole row is ~30 KB.
const BOOK_KEPT_MS = 30_000;
// `told`: the last episode whoever it's for has seen, so what the show sprang in a later one isn't in it (known-rules.ts).
export type ScoreBook = { blocks: unknown; aliases: unknown; phaseStarts: Record<string, number> } | null;
type KeptBook = NonNullable<ScoreBook> & { id: string; compiled: { told: unknown[] } | null };
const bookKept = new Map<string, { at: number; book: KeptBook | null }>();
export async function scoreBook(seasonId: string, told: number): Promise<ScoreBook> {
  const book = await wholeBook(seasonId);
  if (!book) return null;
  const { blocks, aliases, phaseStarts } = await asKnown(book, told);
  return { blocks, aliases, phaseStarts };
}
async function wholeBook(seasonId: string): Promise<KeptBook | null> {
  const kept = bookKept.get(seasonId);
  if (kept && Date.now() - kept.at < BOOK_KEPT_MS) return kept.book;
  const { rows } = await pool.query<{ id: string; blocks: unknown; aliases: unknown; phase_starts: Record<string, number> | null; sprung: boolean }>(
    "SELECT id, blocks, aliases, phase_starts, COALESCE(compiled ? 'told', false) AS sprung FROM rulebooks WHERE owner_kind = 'season' AND season_id = $1 AND status <> 'archived'",
    [seasonId]
  );
  const book = rows[0] ? { id: rows[0].id, blocks: rows[0].blocks, aliases: rows[0].aliases, phaseStarts: rows[0].phase_starts ?? {}, compiled: rows[0].sprung ? { told: [] } : null } : null;
  bookKept.delete(seasonId);
  bookKept.set(seasonId, { at: Date.now(), book: frozenForChecks(book) });
  if (bookKept.size > 100) bookKept.delete(bookKept.keys().next().value as string);
  return book;
}

/** A rulebook's ways out, as Score it names them. */
export function waysOf(book: ScoreBook): { id: string; name: string }[] {
  const ways = (book?.blocks as { waysOut?: unknown } | undefined)?.waysOut;
  return (Array.isArray(ways) ? ways : [])
    .filter((w): w is { id: string; name?: unknown } => !!w && typeof w === "object" && typeof (w as { id?: unknown }).id === "string")
    .map((w) => ({ id: w.id, name: typeof w.name === "string" ? w.name : w.id }));
}

/**
 * Everyone in the game at episode n (nobody research had leave before it) and their group then: their first, or the one research
 * last moved them to by `through` (n: a swap tonight included; n - 1: as the episode began, which spoils nothing). One small
 * query, as research has the season's groups. From the phase that ends the groups (Survivor's merge, confirmed on the desk) nobody
 * has one, whatever research last recorded: a merged episode's challenges are each person's, never their old tribe's.
 * `told`: for somebody who's seen it (or the couch's own results once they're in): whoever came back in the episode was in it too. As it
 * began nobody had, and saying so would tell whoever is still watching.
 */
export async function groupsAt(seasonId: string, n: number, through = n, told = through >= n): Promise<Map<string, string | null>> {
  const [{ rows }, book, at] = await Promise.all([pool.query<{ name: string; goesBy: string | null; from: number | null; grp: string | null }>(
    `SELECT c.name, c.goes_by AS "goesBy", c.shown_from AS "from", NULLIF(COALESCE((SELECT d.method FROM season_decisions d
              WHERE d.season_id = c.season_id AND d.kind = 'group' AND d.status = 'accepted' AND d.castaway_name = c.name AND d.episode_number <= $2
              ORDER BY d.episode_number DESC LIMIT 1), c.tribe_name), '') AS grp
       FROM season_cast c WHERE c.season_id = $1`,
    [seasonId, through]
  ), scoreBook(seasonId, n), whoIsIn(pool, seasonId, { through: told ? n : n - 1 })]);
  const over = !!book && groupsEndAt(book.blocks as never, book.phaseStarts, n);
  // (Nobody who hasn't come in: whoIsIn. Nor a team named after one.)
  const later = toCome(rows, told ? n : n - 1);
  return new Map(rows.filter((r) => at.playedIn(r.name, n)).map((r) => [r.name, over ? null : teamThere(r.grp, later)]));
}

/** When what the couch scored on an episode happened, for somebody who's seen it: the first tap on each that they may see (its page hangs what was
 *  said there on it: lib/game/told-night.ts). */
export async function minutesScored(me: string, seasonId: string, n: number, couchId: string | null): Promise<KnownMinute[]> {
  const { rows } = await pool.query(
    `SELECT r.kind, r.moment AS type, r.people, min(t.runtime_ms) AS at FROM live_results r JOIN live_result_taps t ON t.result_id = r.id
      WHERE ${ON_EPISODE} AND t.taken_back_at IS NULL AND ${TAP_SEEN} GROUP BY r.id ORDER BY at`,
    [seasonId, n, couchId, me, null]
  );
  return rows.map((r) => ({ kind: r.kind, type: r.kind === "elimination" ? "" : r.type, people: r.people, at: r.at }));
}

/**
 * A couch's results on an episode (none: yours alone), as the rules read them, and who added each by name: the taps you may see,
 * or with `all` every tap on the couch's (the write's agreeing: the same result is one, whoever can see whose taps).
 * With `where`, somebody else's tap is at its minute on your clock (two-copies.ts placeFor); without, each at its own.
 */
export async function couchResults(
  seasonId: string,
  n: number,
  couchId: string | null,
  me: string,
  opts: { db?: Pick<PoolClient, "query">; all?: boolean; session?: string | null; where?: Where } = {}
): Promise<{ results: LiveResult[]; names: Map<string, string> }> {
  const { rows } = await (opts.db ?? pool).query<TapRow>(
    `SELECT r.id, r.entry, r.kind, r.moment, r.method, r.people, r.segment, r.slot, r.units, r.group_name, r.on_people, r.on_moment, r.member, r.votes,
            t.user_id, t.runtime_ms, t.copy_ms, t.aired_ms, t.late_ms, t.show_ms, ${TAP_TOGETHER} AS beside, t.mode, t.confirmed_at, t.taken_back_at, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS name
       FROM live_results r
       JOIN live_result_taps t ON t.result_id = r.id
       -- (A tap of somebody who's deleted their account counts as it did, with no name to it: gone.ts.)
       LEFT JOIN "user" u ON u.id = t.user_id
      WHERE ${ON_EPISODE} AND (($6::boolean AND $3::uuid IS NOT NULL) OR ${TAP_SEEN})`,
    [seasonId, n, couchId, me, opts.session ?? null, !!opts.all]
  );
  const byId = new Map<string, LiveResult>();
  const names = new Map<string, string>();
  for (const r of rows) {
    if (r.name) names.set(r.user_id, r.name);
    const res = byId.get(r.id) ?? {
      id: r.id, entry: r.entry, kind: r.kind, moment: r.moment, method: r.method, people: r.people, segment: r.segment, slot: r.slot, units: r.units,
      group: r.group_name, on: r.on_people, onMoment: r.on_moment, member: r.member, votes: r.votes, taps: [],
    };
    const at = !opts.where || r.user_id === me || r.beside ? r.runtime_ms : placeFor(stampOf(r.runtime_ms, r), opts.where);
    res.taps.push({ userId: r.user_id, at, ...(at !== r.runtime_ms ? { minute: r.runtime_ms } : {}), mode: r.mode, confirmedAt: new Date(r.confirmed_at).getTime(), takenBack: !!r.taken_back_at });
    byId.set(r.id, res);
  }
  return { results: [...byId.values()], names };
}

// Marks from outside your couch (W6): the taps on the episode's results in every other couch, and everyone's on their own, from
// people who share their watch along (as a couch's reach it: never a show watched privately), never yours. $3 your couch, $4 you.
const MARK_SEEN = `r.season_id = $1 AND r.episode = $2 AND t.user_id <> $4 AND ($3::uuid IS NULL OR r.couch_id IS DISTINCT FROM $3::uuid)
  AND ${sharesSql("reactions", "t.user_id", "r.season_id")}`;

/**
 * The marks outside your couch on episode n (docs/PLAN-watch-along-split.md W6: a mark times its result for everyone behind, in
 * every couch; only the time crosses): their results as the rules read them, for markTimes. Who marked them isn't read (a tap's
 * person is blank here), so nothing of them can leave the server but a time; a couch's own reach it as the couch's (couchResults).
 */
export async function markResults(seasonId: string, n: number, couchId: string | null, me: string, where: Where): Promise<LiveResult[]> {
  const { rows } = await pool.query<Omit<TapRow, "user_id" | "name" | "beside">>(
    `SELECT r.id, r.entry, r.kind, r.moment, r.method, r.people, r.segment, r.slot, r.units, r.group_name, r.on_people, r.on_moment, r.member, r.votes,
            t.runtime_ms, t.copy_ms, t.aired_ms, t.late_ms, t.show_ms, t.mode, t.confirmed_at, t.taken_back_at
       FROM live_results r JOIN live_result_taps t ON t.result_id = r.id
      WHERE ${MARK_SEEN} AND t.taken_back_at IS NULL`,
    [seasonId, n, couchId, me]
  );
  const byId = new Map<string, LiveResult>();
  for (const r of rows) {
    const res = byId.get(r.id) ?? {
      id: r.id, entry: r.entry, kind: r.kind, moment: r.moment, method: r.method, people: r.people, segment: r.segment, slot: r.slot, units: r.units,
      group: r.group_name, on: r.on_people, onMoment: r.on_moment, member: r.member, votes: r.votes, taps: [],
    };
    res.taps.push({ userId: "", at: placeFor(stampOf(r.runtime_ms, r), where), mode: r.mode, confirmedAt: new Date(r.confirmed_at).getTime() });
    byId.set(r.id, res);
  }
  return [...byId.values()];
}

/**
 * Whether research's word on episode n is still early: before its final run, noon the day after it aired in the season's zone
 * (final-results.js). Early, research can confirm the couch's drafts and calls, never overrule them (the user, 2026-12-02). With no
 * airing to go on, it's taken as final.
 */
export async function researchEarly(seasonId: string, n: number, now = Date.now()): Promise<boolean> {
  const finalAt = await researchFinalAt(seasonId, n);
  return finalAt !== null && now < finalAt;
}

/** When research's word on episode n turns final (ms since 1970: noon the day after it aired, final-results.js), or null with no airing. */
export async function researchFinalAt(seasonId: string, n: number): Promise<number | null> {
  const finalAt = finalAtOf((await seasonSchedules([seasonId])).get(seasonId))(n);
  return finalAt ? Date.parse(finalAt) : null;
}

/**
 * What judging needs beyond the facts, when the couch's results ask it: research's groups at the episode, a night with no exit, and
 * whether research's results are still early (before the final run at noon the day after it aired: they can't overrule the couch).
 */
export async function judgingFor(seasonId: string, n: number, results: LiveResult[], need: { exits?: boolean } = {}): Promise<Judging> {
  const [groupOf, noExit, finalAt] = await Promise.all([
    results.some((r) => r.group) ? groupsAt(seasonId, n) : Promise.resolve(undefined),
    need.exits || results.some((r) => r.kind === "elimination")
      ? pool
          .query("SELECT 1 FROM season_decisions WHERE season_id = $1 AND episode_number = $2 AND status = 'accepted' AND kind = 'noexit' LIMIT 1", [seasonId, n])
          .then((q) => q.rows.length > 0)
      : Promise.resolve(false),
    researchEarly(seasonId, n),
  ]);
  const early = finalAt;
  return { ...(groupOf ? { groupOf } : {}), ...(noExit ? { noExit } : {}), ...(early ? { early } : {}) };
}

/** Research's results for the episode as facts, or null while it has none (a night nobody left counts as in). */
export async function researchFacts(seasonId: string, n: number): Promise<ResearchFact[] | null> {
  const { rows } = await pool.query<{ kind: string; castaway_name: string; event_type: string | null; method: string | null }>(
    `SELECT kind, castaway_name, event_type, method FROM season_decisions
      WHERE season_id = $1 AND episode_number = $2 AND status = 'accepted' AND kind IN ('event', 'elimination', 'noexit')
      ORDER BY created_at, castaway_name`,
    [seasonId, n]
  );
  // In research's order (who went home first, first: Score it by stage shows one a vote).
  if (!rows.length) return null;
  const gone = rows.some((r) => r.kind === "event") ? new Set(await goneResults(pool, seasonId)) : new Set<string>();
  return rows
    .filter((r) => r.kind !== "noexit" && !(r.kind === "event" && gone.has(`${seasonId}|${r.event_type}`)))
    .map((r) => ({ kind: r.kind as ResearchFact["kind"], castawayName: r.castaway_name, eventType: r.event_type, method: r.method }));
}

// The events research answers for a season (its rulebook's research and implied rules). The watch along polls every 5 s, so
// this asks only for their award ids (a few hundred bytes; the whole rulebook row is ~30 KB), and at most every 30 s a season.
const ANSWERED_KEPT_MS = 30_000;
const answeredKept = new Map<string, { at: number; ids: Set<string> }>();
/** The event ids research answers on a season: a draft result on any other (a moment the league answers) is never research's to judge. */
export async function answeredEvents(seasonId: string): Promise<Set<string>> {
  const kept = answeredKept.get(seasonId);
  if (kept && Date.now() - kept.at < ANSWERED_KEPT_MS) return kept.ids;
  const { rows } = await pool.query<{ award: string }>(
    `SELECT DISTINCT x->>'award' AS award
       FROM rulebooks r,
            jsonb_array_elements(
              CASE WHEN jsonb_typeof(r.compiled->'rules'->'research') = 'array' THEN r.compiled->'rules'->'research' ELSE '[]'::jsonb END ||
              CASE WHEN jsonb_typeof(r.compiled->'rules'->'implied') = 'array' THEN r.compiled->'rules'->'implied' ELSE '[]'::jsonb END) x
      WHERE r.owner_kind = 'season' AND r.season_id = $1 AND r.status <> 'archived' AND x->>'award' IS NOT NULL`,
    [seasonId]
  );
  const ids = new Set(rows.map((r) => r.award));
  answeredKept.delete(seasonId);
  answeredKept.set(seasonId, { at: Date.now(), ids });
  if (answeredKept.size > 200) answeredKept.delete(answeredKept.keys().next().value as string);
  return ids;
}

/** Who's in a together session now and when it began, as the rules read it (Viewer.together). */
async function sessionPeople(session: string | null): Promise<Viewer["together"]> {
  if (!session) return null;
  const { rows } = await pool.query<{ since: Date; people: string[] | null }>(
    `SELECT s.created_at AS since, array_agg(p.user_id) FILTER (WHERE p.left_at IS NULL) AS people
       FROM watch_sessions s LEFT JOIN watch_session_people p ON p.session_id = s.id
      WHERE s.id = $1 GROUP BY s.created_at`,
    [session]
  );
  return rows[0] ? { people: new Set(rows[0].people ?? []), since: new Date(rows[0].since).getTime() } : null;
}

/**
 * Research's results nobody on your couch scored, as they reach you: placed by the season's rulebook (at a mark from outside your
 * couch where there is one, `timeOf`), covered until you open one.
 */
async function researchSeen(
  userId: string,
  seasonId: string,
  n: number,
  results: LiveResult[],
  research: ResearchFact[],
  answered: Set<string>,
  ctx: Judging,
  view: LiveView,
  timeOf: (f: ResearchFact) => number | null
): Promise<Seen[]> {
  const book = await scoreBook(seasonId, n);
  if (!book || !book.blocks) return [];
  const placeOf = placesOf(entryShapes(book.blocks as never), book.aliases as never, waysOf(book));
  const items = researchItems(research, results, placeOf, view.end, answered, ctx, timeOf).map((it) => ({ ...it, id: researchItemId(seasonId, n, it.key) }));
  if (!items.length) return [];
  const { rows } = await pool.query<{ item: string; revealed_at: Date | null; hidden_at: Date | null }>(
    "SELECT item, revealed_at, hidden_at FROM live_research_marks WHERE season_id = $1 AND episode = $2 AND user_id = $3",
    [seasonId, n, userId]
  );
  // One you'd opened or hidden, by its id or (BACKLOG 355) by whom it names, as later marks split or join it.
  const idOf = (key: string) => researchItemId(seasonId, n, key);
  const was = (col: "revealed_at" | "hidden_at") => {
    const marked = researchMarked(new Set(rows.filter((m) => m[col]).map((m) => m.item)), research, idOf);
    return new Set(items.filter((it) => marked(it.id, it.kind, it.kind === "event" ? it.moment : it.method ?? "", it.people)).map((it) => it.id));
  };
  return researchReaching(items, { at: view.at, revealed: was("revealed_at"), hidden: was("hidden_at") });
}

/**
 * What reaches you now on episode n: the couch's results and your own, through your clock, watching together or not; a friend's
 * is their word till you've said it too, never one you've hidden, never a draft research proved wrong that you hadn't seen (one you'd opened or
 * added stays, marked, so it's corrected in front of you); and once research's results are in, those nobody scored, timed by
 * marks from outside your couch where there are any (W6: "Marked at 31:05 by someone", never who).
 */
export async function liveResultsRead(userId: string, seasonId: string, n: number, couchId: string | null, view: LiveView): Promise<LiveSeen[]> {
  const [{ results, names }, research] = await Promise.all([couchResults(seasonId, n, couchId, userId, { session: view.session, where: view.where }), researchFacts(seasonId, n)]);
  if (!results.length && !research?.length) return [];
  const others = research?.length ? await markResults(seasonId, n, couchId, userId, view.where) : [];
  const [marks, answered, together, ctx] = await Promise.all([
    results.length
      ? pool.query<{ result_id: string; revealed_at: Date | null; hidden_at: Date | null }>(
          "SELECT result_id, revealed_at, hidden_at FROM live_result_marks WHERE user_id = $1 AND result_id = ANY($2::uuid[])",
          [userId, results.map((r) => r.id)]
        )
      : Promise.resolve({ rows: [] as { result_id: string; revealed_at: Date | null; hidden_at: Date | null }[] }),
    answeredEvents(seasonId),
    sessionPeople(view.session),
    // A group's win is judged by research's groups at the episode (a swap tonight included); someone leaving, by whether research
    // says nobody did.
    research ? judgingFor(seasonId, n, [...results, ...others]) : Promise.resolve({} as Judging),
  ]);
  const revealed = new Set(marks.rows.filter((m) => m.revealed_at).map((m) => m.result_id));
  const hidden = new Set(marks.rows.filter((m) => m.hidden_at).map((m) => m.result_id));
  const mine = new Set(results.filter((r) => r.taps.some((t) => t.userId === userId && !t.takenBack)).map((r) => r.id));
  const seen = reaching(results, { userId, at: view.at, together, revealed, hidden, told: true }, research, answered, new Set([...revealed, ...mine]), ctx);
  const theirs = research?.length ? await researchSeen(userId, seasonId, n, results, research, answered, ctx, view, markTimes(others, research, answered, ctx)) : [];
  return [...seen, ...theirs].sort((a, b) => a.at - b.at).map((s) => ({ ...s, names: s.by.map((id) => names.get(id) ?? "") }));
}

/**
 * What the read would send you now, as a version: it changes when a tap reaches you on your clock (the count of those that
 * have: for the same taps, that count is which ones), when your clock passes the end of a segment the couch scored in or the
 * episode's (where research's results nobody scored are placed), or when anything you'd be sent changes (a tap, a take back,
 * who shares, your marks, research's results). One row of a few dozen bytes, so watch along's poll asks it each 5 s and reads
 * the results only when it moves. The delay here is the rules' tapDelay: yours and your together session's at once, the rest
 * LATE_MS. Once research's results are in, marks from outside your couch time them (W6): it moves when one is added, moved or
 * taken back, and when your clock passes one (each placed result reaches you 30 s past one of their moments).
 */
export async function liveResultsVersion(userId: string, seasonId: string, n: number, couchId: string | null, view: LiveView): Promise<string> {
  // A tap's moment on your clock, as the read places it.
  const theirs = placeSql(view.where, { at: "t.runtime_ms", copy: "t.copy_ms", aired: "t.aired_ms", late: "t.late_ms", show: "t.show_ms" });
  const place = `CASE WHEN t.user_id = $4 OR ${TAP_TOGETHER} THEN t.runtime_ms ELSE ${theirs} END`;
  const { rows } = await pool.query<{ taps: string; marks: string; rmarks: string; ends: string; over: boolean; research: string; others: string }>(
    `SELECT
       (SELECT concat_ws(':', count(*), count(DISTINCT r.id),
                 count(*) FILTER (WHERE t.taken_back_at IS NULL AND ${place} + CASE WHEN t.user_id = $4 OR ${TAP_TOGETHER} THEN 0 ELSE $7::int END <= $6::int),
                 extract(epoch FROM max(t.confirmed_at)), extract(epoch FROM max(t.taken_back_at)))
          FROM live_results r JOIN live_result_taps t ON t.result_id = r.id WHERE ${ON_EPISODE} AND ${TAP_SEEN}) AS taps,
       (SELECT concat_ws(':', count(*), extract(epoch FROM max(greatest(m.revealed_at, m.hidden_at))))
          FROM live_result_marks m JOIN live_results r ON r.id = m.result_id WHERE m.user_id = $4 AND ${ON_EPISODE}) AS marks,
       (SELECT concat_ws(':', count(*), extract(epoch FROM max(greatest(m.revealed_at, m.hidden_at))))
          FROM live_research_marks m WHERE m.season_id = $1 AND m.episode = $2 AND m.user_id = $4) AS rmarks,
       (SELECT count(*) FROM (SELECT max(${place}) FILTER (WHERE t.taken_back_at IS NULL) AS last
          FROM live_results r JOIN live_result_taps t ON t.result_id = r.id WHERE ${ON_EPISODE} AND ${TAP_SEEN} AND r.segment IS NOT NULL GROUP BY r.segment) s
         WHERE s.last + $7::int <= $6::int) AS ends,
       ($6::int >= $8::int) AS over,
       (SELECT md5(coalesce(string_agg(concat_ws(':', kind, castaway_name, event_type, method), ';' ORDER BY kind, castaway_name, event_type, method), ''))
          FROM season_decisions WHERE season_id = $1 AND episode_number = $2 AND status = 'accepted' AND kind IN ('event', 'elimination', 'noexit')) AS research,
       (SELECT concat_ws(':', count(*), count(*) FILTER (WHERE o.last + $7::int <= $6::int), extract(epoch FROM max(o.changed)))
          FROM (SELECT max(${theirs}) FILTER (WHERE t.taken_back_at IS NULL) AS last, max(greatest(t.confirmed_at, t.taken_back_at)) AS changed
                  FROM live_results r JOIN live_result_taps t ON t.result_id = r.id
                 WHERE ${MARK_SEEN} AND EXISTS (SELECT 1 FROM season_decisions d WHERE d.season_id = $1 AND d.episode_number = $2 AND d.status = 'accepted'
                         AND d.kind IN ('event', 'elimination', 'noexit'))
                 GROUP BY r.id) o) AS others`,
    [seasonId, n, couchId, userId, view.session, Math.floor(view.at), LATE_MS, Math.floor(view.end)]
  );
  const r = rows[0];
  return createHash("sha1").update(`${r.taps}|${r.marks}|${r.rmarks}|${r.ends}|${r.over}|${r.research}|${r.others}`).digest("base64url").slice(0, 16);
}
