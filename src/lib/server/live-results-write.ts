import { entryShapes, type Entry } from "@/lib/game/formats/rulebook-entry.js";
import { agreesWith, type LiveResult } from "@/lib/game/live-results";
import { isUuid, type SessionUser } from "./auth-helpers";
import { HttpError, pool } from "./db";
import { couchResults, researchFacts } from "./live-results";
import { seasonCastRefs } from "./season-decisions";
import { watchAccess } from "./watch-along";

// Community scoring, the writes (docs/PLAN-community-scoring.md; the rules are src/lib/game/live-results.ts; the read is
// live-results.ts): add a result at a moment (or agree with the same one: no doubling, at the latest moment), confirm a side
// of a split, take yours back, open one or hide it for yourself. Each is made with one of Score it's entries from the season's
// rulebook (formats/rulebook-entry.js) and checked against it: the moment is one of the entry's, the people are in the season's
// cast and as many as the entry takes. Only on an episode you may watch that has aired, at a moment that has, and never once
// research's results for it are in (a draft after that counts for nothing: the user, 2026-11-28). Slice 1 takes the entries
// whose answers are people (one, any, exactly, order, save, count), a talk show's night (lands, tally) and who went home; a
// group's win, votes vote by vote, a team's member and who then on whom are slice 2's.

const AHEAD_SLACK_MS = 5000;
const BURST_MAX = 12;
const PER_EPISODE_MAX = 400;
const SLICE_ONE = new Set(["one", "any", "exactly", "count", "amount", "faceOff", "order", "save", "lands", "tally", "tallyWho", "votes"]);
// One answer a slot: the winner, a place, who's saved, the replacement, the nominees as a set, who went home.
const ONE_ANSWER = new Set(["one", "faceOff", "exactly", "order", "save"]);
const EACH_TIME = new Set(["count", "tally", "tallyWho"]);

function msParam(v: unknown, name: string): number {
  const ms = Number(v);
  if (!Number.isFinite(ms) || ms < 0 || ms > 21_600_000) throw new HttpError(400, `${name} must be a moment of the episode, in ms`);
  return Math.floor(ms);
}

// The parts of a season's rulebook an add reads (its blocks and aliases; one rulebook a season, rulebooks_one_per_season), kept
// 30 s a season: a couch's taps come in bursts, and the whole row is ~30 KB.
const BOOK_KEPT_MS = 30_000;
type ScoreBook = { blocks: unknown; aliases: unknown } | null;
const bookKept = new Map<string, { at: number; book: ScoreBook }>();
async function scoreBook(seasonId: string): Promise<ScoreBook> {
  const kept = bookKept.get(seasonId);
  if (kept && Date.now() - kept.at < BOOK_KEPT_MS) return kept.book;
  const { rows } = await pool.query<{ blocks: unknown; aliases: unknown }>(
    "SELECT blocks, aliases FROM rulebooks WHERE owner_kind = 'season' AND season_id = $1 AND status <> 'archived'",
    [seasonId]
  );
  const book = rows[0] ?? null;
  bookKept.delete(seasonId);
  bookKept.set(seasonId, { at: Date.now(), book });
  if (bookKept.size > 100) bookKept.delete(bookKept.keys().next().value as string);
  return book;
}

/** What one add records, from the season's rulebook: its kind, moment or way out, segment and slot. */
async function recordOf(seasonId: string, body: { entry?: unknown; moment?: unknown; out?: unknown }): Promise<{ entry: Entry; kind: LiveResult["kind"]; moment: string; method: string | null; segment: string | null; slot: string | null; eachTime: boolean }> {
  const book = await scoreBook(seasonId);
  if (!book || !book.blocks) throw new HttpError(409, "This show has no rulebook to score it by yet");
  const shapes = entryShapes(book.blocks);
  const all = [...shapes.segments.flatMap((s) => s.entries.map((e) => ({ e, segment: s.id as string | null }))), ...shapes.anyTime.map((e) => ({ e, segment: null }))];
  const found = all.find((x) => x.e.key === body.entry);
  if (!found) throw new HttpError(400, "That isn't something this show scores");
  const { e, segment } = found;
  if (!SLICE_ONE.has(e.type)) throw new HttpError(409, "That one can't be scored live yet");
  const aliases = (book.aliases ?? {}) as { events?: Record<string, string>; exits?: Record<string, string> };
  const ways = ((book.blocks as { waysOut?: { id: string; name: string }[] }).waysOut ?? []);
  const exitName = (id: string) => aliases.exits?.[id] || ways.find((w) => w.id === id)?.name || id;
  // Who went home: a way out on its own (quit, taken out), or the one a vote causes (`out`).
  const way = ways.find((w) => w.id === e.key);
  if (way) return { entry: e, kind: "elimination", moment: "", method: exitName(way.id), segment, slot: `${e.key}:out`, eachTime: false };
  if (body.out === true) {
    if (e.type !== "votes" || !e.wayOut?.length) throw new HttpError(400, "Nobody goes home from that");
    return { entry: e, kind: "elimination", moment: "", method: exitName(e.wayOut[0]), segment, slot: `${e.key}:out`, eachTime: false };
  }
  if (e.type === "votes") throw new HttpError(409, "Votes, vote by vote, can't be scored live yet: say who went home");
  const moment = typeof body.moment === "string" && e.moments.includes(body.moment) ? body.moment : e.moments.length === 1 && body.moment === undefined ? e.moments[0] : null;
  if (!moment) throw new HttpError(400, "That isn't one of its moments");
  return {
    entry: e, kind: "event", moment: aliases.events?.[moment] || moment, method: null, segment,
    slot: ONE_ANSWER.has(e.type) ? `${e.key}:${moment}` : null, eachTime: EACH_TIME.has(e.type),
  };
}

/** The people an add names, as the season's cast has them, as many as its entry takes. */
async function peopleOf(seasonId: string, entry: Entry, kind: LiveResult["kind"], raw: unknown): Promise<string[]> {
  const list = Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string" && x.trim() !== "") : [];
  if (entry.who.among === "episode" && kind === "event") {
    if (list.length) throw new HttpError(400, "That's about the night, not anyone in it");
    return [];
  }
  const client = await pool.connect();
  try {
    const cast = await seasonCastRefs(client, seasonId);
    const byName = new Map(cast.map((c) => [c.name.toLowerCase(), c.name]));
    const names = [...new Set(list.map((x) => byName.get(x.trim().toLowerCase()) ?? null))];
    if (!names.length || names.includes(null)) throw new HttpError(400, "Name someone in the cast");
    const one = kind === "elimination" || entry.type === "one" || entry.type === "faceOff" || entry.type === "order" || entry.type === "save";
    if (one && names.length !== 1) throw new HttpError(400, "That one is one person");
    if (entry.type === "exactly" && names.length !== entry.count) throw new HttpError(400, `That one is ${entry.count} people`);
    return (names as string[]).sort();
  } finally {
    client.release();
  }
}

/**
 * Add a result at a moment (or agree with the same one already in: one result, at the latest moment), as one of Score it's
 * entries. `replaces`: one of yours it changes (taken back in the same step: approach B, tap another to change it).
 */
export async function addLiveResult(
  user: SessionUser,
  seasonId: string,
  couchId: string | null,
  nIn: unknown,
  body: { entry?: unknown; moment?: unknown; out?: unknown; people?: unknown; at?: unknown; mode?: unknown; replaces?: unknown },
  now = new Date()
): Promise<{ id: string; agreed: boolean }> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const { n, couch, aired } = await watchAccess(user, seasonId, couchId, nIn, now);
  const at = msParam(body.at, "at");
  if (at > aired + AHEAD_SLACK_MS) throw new HttpError(409, "That moment hasn't aired yet");
  if ((await researchFacts(seasonId, n)) !== null) throw new HttpError(409, `Episode ${n}'s results are in, so its draft is research's now`);
  const mode = body.mode === "live" ? "live" : "stream";
  const rec = await recordOf(seasonId, body);
  const people = await peopleOf(seasonId, rec.entry, rec.kind, body.people);
  const replaces = typeof body.replaces === "string" && isUuid(body.replaces) ? body.replaces : null;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // One add at a time an episode a couch: agreeing is read and written whole.
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`live:${seasonId}:${n}:${couch ?? user.id}`]);
    const { rows: counts } = await client.query(
      `SELECT count(*) FILTER (WHERE t.confirmed_at > now() - interval '10 seconds')::int AS burst, count(*)::int AS total
         FROM live_result_taps t JOIN live_results r ON r.id = t.result_id WHERE t.user_id = $1 AND r.season_id = $2 AND r.episode = $3`,
      [user.id, seasonId, n]
    );
    if (counts[0].burst >= BURST_MAX) throw new HttpError(429, "Slow down a little");
    if (counts[0].total >= PER_EPISODE_MAX) throw new HttpError(429, "That's a lot for one episode");
    if (replaces) {
      await client.query(
        `UPDATE live_result_taps t SET taken_back_at = now() FROM live_results r
          WHERE t.result_id = $1 AND t.user_id = $2 AND r.id = t.result_id AND r.season_id = $3 AND r.episode = $4 AND r.couch_id IS NOT DISTINCT FROM $5::uuid`,
        [replaces, user.id, seasonId, n, couch]
      );
    }
    // Every tap on the couch's, not only those you may see: the same result is one, whoever shares their watch along.
    const { results } = await couchResults(seasonId, n, couch, user.id, { db: client, all: true });
    const match = agreesWith(results, { kind: rec.kind, moment: rec.moment, method: rec.method, people, segment: rec.segment, at: Math.min(at, aired) }, rec.eachTime);
    let id = match?.id ?? null;
    if (!id) {
      const { rows } = await client.query<{ id: string }>(
        `INSERT INTO live_results (season_id, episode, couch_id, entry, kind, moment, method, people, segment, slot, units)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING id`,
        [seasonId, n, couch, rec.entry.key, rec.kind, rec.moment, rec.method, people, rec.segment, rec.slot, rec.eachTime ? 1 : null]
      );
      id = rows[0].id;
    }
    await client.query(
      `INSERT INTO live_result_taps (result_id, user_id, runtime_ms, mode) VALUES ($1, $2, $3, $4)
       ON CONFLICT (result_id, user_id) DO UPDATE SET runtime_ms = GREATEST(live_result_taps.runtime_ms, EXCLUDED.runtime_ms), mode = EXCLUDED.mode, confirmed_at = now(), taken_back_at = NULL`,
      [id, user.id, Math.min(at, aired), mode]
    );
    await client.query("COMMIT");
    return { id, agreed: !!match };
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

/** A result you may act on: on an episode you may score, on this couch (or yours alone), and its episode. */
async function resultFor(user: SessionUser, seasonId: string, couchId: string | null, nIn: unknown, resultId: string, now: Date) {
  if (!isUuid(seasonId) || !isUuid(resultId)) throw new HttpError(404, "Result not found");
  const { n, couch, aired } = await watchAccess(user, seasonId, couchId, nIn, now);
  // On a couch, any of its results; on your own, only yours.
  const { rows } = await pool.query(
    `SELECT id FROM live_results r WHERE id = $1 AND season_id = $2 AND episode = $3 AND couch_id IS NOT DISTINCT FROM $4::uuid
        AND (couch_id IS NOT NULL OR EXISTS (SELECT 1 FROM live_result_taps t WHERE t.result_id = r.id AND t.user_id = $5))`,
    [resultId, seasonId, n, couch, user.id]
  );
  if (!rows.length) throw new HttpError(404, "Result not found");
  return { n, aired };
}

/** Confirm a side of a split (or agree with a friend's): it's the most recently confirmed, so it counts (B1b). */
export async function confirmLiveResult(user: SessionUser, seasonId: string, couchId: string | null, nIn: unknown, resultId: string, body: { at?: unknown; mode?: unknown }, now = new Date()) {
  const { n, aired } = await resultFor(user, seasonId, couchId, nIn, resultId, now);
  if ((await researchFacts(seasonId, n)) !== null) throw new HttpError(409, `Episode ${n}'s results are in, so its draft is research's now`);
  const at = Math.min(msParam(body.at, "at"), aired);
  await pool.query(
    `INSERT INTO live_result_taps (result_id, user_id, runtime_ms, mode) VALUES ($1, $2, $3, $4)
     ON CONFLICT (result_id, user_id) DO UPDATE SET runtime_ms = GREATEST(live_result_taps.runtime_ms, EXCLUDED.runtime_ms), confirmed_at = now(), taken_back_at = NULL`,
    [resultId, user.id, at, body.mode === "live" ? "live" : "stream"]
  );
  return { ok: true };
}

/** Take yours back: a result nobody stands behind is gone (approach B: tap yours again to take it off). */
export async function takeBackLiveResult(user: SessionUser, seasonId: string, couchId: string | null, nIn: unknown, resultId: string, now = new Date()) {
  await resultFor(user, seasonId, couchId, nIn, resultId, now);
  const { rowCount } = await pool.query("UPDATE live_result_taps SET taken_back_at = now() WHERE result_id = $1 AND user_id = $2 AND taken_back_at IS NULL", [resultId, user.id]);
  if (!rowCount) throw new HttpError(404, "That one isn't yours to take back");
  return { ok: true };
}

/** Open a covered result, or hide one for yourself alone (approach B: Hide Jordan's for me). */
export async function markLiveResult(user: SessionUser, seasonId: string, couchId: string | null, nIn: unknown, resultId: string, mark: unknown, now = new Date()) {
  if (mark !== "reveal" && mark !== "hide") throw new HttpError(400, "reveal or hide");
  await resultFor(user, seasonId, couchId, nIn, resultId, now);
  const col = mark === "reveal" ? "revealed_at" : "hidden_at";
  await pool.query(
    `INSERT INTO live_result_marks (result_id, user_id, ${col}) VALUES ($1, $2, now())
     ON CONFLICT (result_id, user_id) DO UPDATE SET ${col} = COALESCE(live_result_marks.${col}, now())`,
    [resultId, user.id]
  );
  return { ok: true };
}
