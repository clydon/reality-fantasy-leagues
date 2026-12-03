import {
  anchorOf,
  callOffers,
  carries,
  closesAtMs,
  decisionOf,
  DEFAULT_SPAN_MIN,
  OU_LINE,
  ouOptions,
  openFor,
  SPANS_MIN,
  tally,
  type Anchor,
  type CallAsk,
  type CallResult,
  type Decision,
  type Openness,
  type ResearchWord,
  type Scored,
  type ShowCall,
} from "@/lib/game/show-calls";
import { momentOf } from "@/lib/game/live-results";
import { fnvUnit } from "@/lib/game/fnv.js";
import { isUuid, type SessionUser } from "./auth-helpers";
import { requireCouch } from "./couches";
import { HttpError, pool } from "./db";
import { seenThrough } from "./guard";
import { couchResults, groupsAt, scoreBook } from "./live-results";
import { notifyCallCorrected, notifyShowCall } from "./push-events";
import { seasonSchedules } from "./schedule";
import { watchAccess } from "./watch-along";

// Show calls, the server (docs/PLAN-show-calls.md step 2; the rules: src/lib/game/show-calls.ts; migration 0467). Under
// /api/seasons/[seasonId]/watch/[n]/calls, on a couch (`?couch=`; none: yours alone):
//   GET    ?at=&started=                         what's offered at your point, and the calls on the episode as you may see them
//   POST   { offer, at, mode?, span?, question?, choices?, answer? }   make one (the offer from GET); `answer`: yours with it
//   DELETE .../calls/[callId]  ?at=               Undo, within 10 s of making it (it never reached anyone); after, its maker
//                                                deletes it while it's open on their clock (`at`), gone for everyone
//   POST   .../calls/[callId]  { answer | null, at | before }   your call, or take it back; `before`: answered before you start
//   POST   .../calls/[callId]  { said, at }      what happened, for the couch's own question
//   POST   .../calls/[callId]  { end: true }     its maker ends it
//   POST   .../calls/[callId]  { carry: true } | { uncarry: true } | { letGo: true }   once research says the occurrence it means
//          wasn't shown (and the rulebook lets that moment carry): carry it to the next episode (Undo for 10 s), or let it go
// A call carried to the next episode can be read and answered before that episode airs, by someone who has seen the one before.
// Only on an episode you may watch that has aired (watch along's access). A call reaches someone else once its Undo has passed and
// their clock reaches its moment (or before they've started watching, outside the live view); what's decided reaches them covered
// until their clock passes the moment it was scored, and named only once they open it on the card (the screen's covered state).

const UNDO_MS = 10_000;
const AHEAD_SLACK_MS = 5000;
const MAX_CALLS_A_NIGHT = 40;
const MAX_CHOICES = 4;
const MAX_BOTS = 5;

function msParam(v: unknown, name: string): number {
  const ms = Number(v);
  if (!Number.isFinite(ms) || ms < 0 || ms > 21_600_000) throw new HttpError(400, `${name} must be a moment of the episode, in ms`);
  return Math.floor(ms);
}
const words = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");

/** The season's rulebook pieces the offers read: its blocks, its confirmed phase starts. */
async function bookOf(seasonId: string): Promise<{ blocks: unknown; aliases: unknown; phaseStarts: Record<string, number> } | null> {
  const book = await scoreBook(seasonId);
  return book && book.blocks ? book : null;
}

/** The community results on the episode that count for calls (the couch's, every tap), with the call each was scored from. */
async function resultsFor(seasonId: string, n: number, couch: string | null, me: string): Promise<CallResult[]> {
  const [{ results }, linked] = await Promise.all([
    couchResults(seasonId, n, couch, me, { all: true }),
    pool.query<{ id: string; call_id: string }>("SELECT id, call_id FROM live_results WHERE season_id = $1 AND episode = $2 AND call_id IS NOT NULL AND couch_id IS NOT DISTINCT FROM $3::uuid", [seasonId, n, couch]),
  ]);
  const callOf = new Map(linked.rows.map((r) => [r.id, r.call_id]));
  return results.map((r) => ({ ...r, callId: callOf.get(r.id) ?? null }));
}

/** What's been scored at a point: the results whose moment is at or before it. */
const scoredAt = (results: CallResult[], at: number): Scored[] =>
  results.filter((r) => momentOf(r) <= at).map((r) => ({ segment: r.segment, kind: r.kind, moment: r.moment, method: r.method ?? null }));

/** Whoever's in the game as the episode began, and the groups then. */
async function castAt(seasonId: string, n: number): Promise<{ people: string[]; groups: string[] }> {
  const at = await groupsAt(seasonId, n, n - 1);
  return { people: [...at.keys()].sort(), groups: [...new Set([...at.values()].filter((g): g is string => !!g))].sort() };
}

/** Where this person is on episode n: seen it (their mark), or started watching it (a watch along joined, or seen). */
async function progress(userId: string, seasonId: string, n: number): Promise<{ seen: boolean; started: boolean }> {
  if ((await seenThrough(userId, seasonId)) >= n) return { seen: true, started: true };
  const { rows } = await pool.query(
    `SELECT 1 FROM watch_session_people p JOIN watch_sessions s ON s.id = p.session_id WHERE p.user_id = $1 AND s.season_id = $2 AND s.episode = $3 LIMIT 1`,
    [userId, seasonId, n]
  );
  return { seen: false, started: rows.length > 0 };
}

/**
 * Watch along's access, or, for an episode not yet aired, the next one's carried calls: someone on the couch (or alone) who has seen
 * the episode before it may read and answer those before it airs. `before`: that's the case (nothing else on it is open yet).
 */
async function callAccess(user: SessionUser, seasonId: string, couchId: string | null, nIn: unknown, now: Date): Promise<{ n: number; couch: string | null; aired: number; before: boolean }> {
  try {
    return { ...(await watchAccess(user, seasonId, couchId, nIn, now)), before: false };
  } catch (e) {
    if (!(e instanceof HttpError) || e.status !== 409 || !/hasn't aired/.test(e.message)) throw e;
    const n = Number(nIn);
    if (couchId) {
      const role = await requireCouch(user, couchId);
      if (role === "viewer") throw e;
    }
    if (!Number.isInteger(n) || n < 2 || (await seenThrough(user.id, seasonId)) < n - 1) throw e;
    return { n, couch: couchId, aired: 0, before: true };
  }
}

/** The offers at a point, as the rules work them out from the season. */
async function offersAt(seasonId: string, n: number, results: CallResult[], at: number): Promise<{ offers: CallAsk[]; people: string[] }> {
  const [book, cast, schedules] = await Promise.all([bookOf(seasonId), castAt(seasonId, n), seasonSchedules([seasonId])]);
  if (!book) throw new HttpError(409, "This show has no rulebook to make a game on yet");
  const last = schedules.get(seasonId)?.episodeCount ?? null;
  const offers = callOffers({ blocks: book.blocks as never, episode: n, lastEpisode: last, phaseStarts: book.phaseStarts, groups: cast.groups, scored: scoredAt(results, at), aliases: book.aliases as never });
  return { offers, people: cast.people };
}

interface CallRow {
  id: string;
  couch_id: string | null;
  made_by: string;
  maker: string;
  ask: CallAsk;
  anchor: Anchor;
  made_at_ms: number;
  span_ms: number;
  ended_at: string | null;
  research: ResearchWord | null;
  carried_from: string | null;
  let_go_at: string | null;
  created_at: string;
}

/** A timestamp as ms, whether pg gave a Date or a string. */
const msOf = (t: string | Date) => new Date(t).getTime();

const asCall = (r: CallRow): ShowCall => ({ id: r.id, ask: r.ask, anchor: r.anchor, madeAtMs: r.made_at_ms, spanMs: r.span_ms, ended: !!r.ended_at || !!r.let_go_at });

/** One call as someone sees it. */
export interface CallView {
  id: string;
  question: string;
  form: CallAsk["form"];
  answers: CallAsk["answers"];
  /** The choices to tap: the groups, the people in the game as the episode began, Yes and No, or the maker's own. */
  options: string[];
  segmentName: string | null;
  next: boolean;
  settler: CallAsk["settler"];
  /** What Score it's write takes to score it from the call (its shortcut, the card's What happened?): the entry, the rulebook's
   *  moment (null for someone leaving: `out`). */
  entry: string | null;
  scoreMoment: string | null;
  maker: { userId: string; name: string; you: boolean };
  madeAtMs: number;
  closesAtMs: number;
  openness: Openness;
  yours: string | null;
  /** How many have called it (computer players included). */
  count: number;
  /** Who called what: only once it's closed for you. */
  called: { who: string; name: string; you: boolean; answer: string }[] | null;
  /** Its decision: null while undecided; `covered` until your clock passes the moment it was scored. */
  decision: (Omit<Decision, "answer"> & { answer: string | null; covered: boolean }) | null;
  /** You can still Undo it (yours, within 10 s). */
  undoUntil: number | null;
  carriedFrom: string | null;
  /** Carried to the next episode (its call there), or let go. */
  carriedTo: string | null;
  letGo: boolean;
  /** Research says the occurrence it means wasn't shown and the rulebook lets it carry: Carry it to the next episode, or Let it go. */
  canCarry: boolean;
}

export interface CallsRead {
  offers: CallAsk[];
  people: string[];
  calls: CallView[];
  /** Calls tonight: each person's right calls among the decided ones you may see. */
  tally: { who: string; name: string; you: boolean; points: number }[];
}

/**
 * What's offered at your point (`at`: your clock, ms; none outside the live view) and the episode's calls as you may see them:
 * yours, and the couch's once their Undo has passed and your clock has reached them (before you start watching, all of them).
 */
export async function callsRead(user: SessionUser, seasonId: string, couchId: string | null, nIn: unknown, q: { at?: unknown }, now = new Date()): Promise<CallsRead> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const { n, couch, aired, before } = await callAccess(user, seasonId, couchId, nIn, now);
  const at = before || q.at === undefined || q.at === null || q.at === "" ? null : Math.min(msParam(q.at, "at"), aired);
  const [results, where] = await Promise.all([before ? Promise.resolve([]) : resultsFor(seasonId, n, couch, user.id), progress(user.id, seasonId, n)]);
  const point = { atMs: at, started: where.started };
  // Before it airs: no offers (nothing's on yet), the cast as the episode before ended.
  const { offers, people } = before ? { offers: [], people: (await castAt(seasonId, n)).people } : await offersAt(seasonId, n, results, at ?? 0);
  const { rows } = await pool.query<CallRow>(
    `SELECT c.*, COALESCE(NULLIF(u.name, ''), u.username) AS maker FROM show_calls c JOIN "user" u ON u.id = c.made_by
      WHERE c.season_id = $1 AND c.episode = $2 AND c.couch_id IS NOT DISTINCT FROM $3::uuid AND (c.couch_id IS NOT NULL OR c.made_by = $4)
        AND (c.made_by = $4 OR c.created_at <= now() - interval '10 seconds') AND ($5::boolean IS FALSE OR c.carried_from IS NOT NULL)
      ORDER BY c.made_at_ms, c.created_at`,
    [seasonId, n, couch, user.id, before]
  );
  const ids = rows.map((r) => r.id);
  const [answers, said, carried] = await Promise.all([
    pool.query<{ call_id: string; who: string; user_id: string | null; name: string | null; answer: string; taken_back_at: string | null }>(
      `SELECT a.call_id, a.who, a.user_id, COALESCE(NULLIF(u.name, ''), u.username) AS name, a.answer, a.taken_back_at
         FROM show_call_answers a LEFT JOIN "user" u ON u.id = a.user_id WHERE a.call_id = ANY($1::uuid[])`,
      [ids]
    ),
    pool.query<{ call_id: string; user_id: string; answer: string; at_ms: number; confirmed_at: string }>("SELECT * FROM show_call_said WHERE call_id = ANY($1::uuid[])", [ids]),
    pool.query<{ id: string; carried_from: string; created_at: string }>("SELECT id, carried_from, created_at FROM show_calls WHERE carried_from = ANY($1::uuid[])", [ids]),
  ]);
  const carriedTo = new Map(carried.rows.map((c) => [c.carried_from, c]));
  const nameOf = (who: string, name: string | null) => (who.startsWith("bot:") ? `Computer ${who.slice(4)}` : name ?? "Someone");
  const views: CallView[] = [];
  const decided: { id: string; decision: Decision }[] = [];
  for (const r of rows) {
    const call = asCall(r);
    const mine = r.made_by === user.id;
    const all = answers.rows.filter((a) => a.call_id === r.id && !a.taken_back_at);
    const d = decisionOf(call, results, r.research, said.rows.filter((s) => s.call_id === r.id).map((s) => ({ userId: s.user_id, answer: s.answer, confirmedAt: msOf(s.confirmed_at), atMs: s.at_ms })));
    // It reaches you once you've seen the episode (research's word only then), or once your clock passes the moment it was scored;
    // decided at your point, it's closed for answers (nobody calls what they've seen).
    const reached = d.answer != null && (where.seen || (d.atMs != null && at != null && at >= d.atMs));
    const raw = openFor(call, point);
    if (!mine && raw === "notYet") continue;
    const openness: Openness = raw === "open" && reached ? "closed" : raw;
    if (reached) decided.push({ id: r.id, decision: d });
    views.push({
      id: r.id,
      question: r.ask.question,
      form: r.ask.form,
      answers: r.ask.answers,
      options: r.ask.answers === "people" ? people : r.ask.options,
      segmentName: r.ask.segmentName,
      next: r.ask.next,
      settler: r.ask.settler,
      entry: r.ask.entry,
      scoreMoment: r.ask.scoreMoment ?? null,
      maker: { userId: r.made_by, name: r.maker, you: mine },
      madeAtMs: r.made_at_ms,
      closesAtMs: closesAtMs(call),
      openness,
      yours: all.find((a) => a.user_id === user.id)?.answer ?? null,
      count: all.length,
      called: openness === "closed" ? all.map((a) => ({ who: a.who, name: nameOf(a.who, a.name), you: a.user_id === user.id, answer: a.answer })) : null,
      decision: d.answer || d.notShown ? { ...d, answer: reached ? d.answer : null, covered: !!d.answer && !reached } : null,
      undoUntil: mine && now.getTime() - msOf(r.created_at) < UNDO_MS ? msOf(r.created_at) + UNDO_MS : null,
      carriedFrom: r.carried_from,
      carriedTo: carriedTo.get(r.id)?.id ?? null,
      letGo: !!r.let_go_at,
      canCarry: d.notShown && carries(call) && !carriedTo.has(r.id) && !r.let_go_at,
    });
  }
  const names = new Map(answers.rows.map((a) => [a.who, { name: nameOf(a.who, a.name), you: a.user_id === user.id }]));
  const t = tally(decided, answers.rows.map((a) => ({ callId: a.call_id, userId: a.who, answer: a.answer, takenBack: !!a.taken_back_at })));
  return { offers, people, calls: views, tally: t.map((x) => ({ who: x.userId, name: names.get(x.userId)?.name ?? "Someone", you: !!names.get(x.userId)?.you, points: x.points })) };
}

export interface MakeBody {
  offer?: unknown;
  at?: unknown;
  mode?: unknown;
  span?: unknown;
  question?: unknown;
  choices?: unknown;
  /** An over/under's line (a half: 0.5 to 19.5). */
  line?: unknown;
  answer?: unknown;
  /** Computer players (optional): 0 to 5, each calling one of its answers when it's made. */
  bots?: unknown;
}

/**
 * Make a call from one of the offers at your point (`offer`: its id, worked out again here, so a segment scored at your point since
 * the sheet opened is refused with what's offered instead). Your own question takes `question` and up to four `choices` (Yes and No
 * by default). `answer`: yours, made with it. It reaches nobody until its 10-second Undo has passed.
 */
export async function makeCall(user: SessionUser, seasonId: string, couchId: string | null, nIn: unknown, body: MakeBody, now = new Date()): Promise<{ id: string; undoUntil: number }> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const { n, couch, aired } = await watchAccess(user, seasonId, couchId, nIn, now);
  const at = msParam(body.at, "at");
  if (at > aired + AHEAD_SLACK_MS) throw new HttpError(409, "That moment hasn't aired yet");
  const spanMin = body.span === undefined ? DEFAULT_SPAN_MIN : Number(body.span);
  if (!(SPANS_MIN as readonly number[]).includes(spanMin)) throw new HttpError(400, `span: ${SPANS_MIN.join(", ")} minutes`);
  const results = await resultsFor(seasonId, n, couch, user.id);
  const { offers, people } = await offersAt(seasonId, n, results, Math.min(at, aired));
  const offer = offers.find((o) => o.id === body.offer);
  if (!offer) throw new HttpError(409, "That's been scored at your point already, or isn't on tonight");
  let ask: CallAsk = offer;
  if (offer.form === "ou") {
    const line = body.line === undefined ? OU_LINE.def : Number(body.line);
    if (!Number.isFinite(line) || line < OU_LINE.min || line > OU_LINE.max || (line * 2) % 2 !== 1) throw new HttpError(400, `line: a half, ${OU_LINE.min} to ${OU_LINE.max}`);
    ask = { ...offer, question: offer.question.replace(/[\d.]+\?$/, `${line}?`), options: ouOptions(line) };
  }
  if (offer.form === "own") {
    const question = words(body.question, 120);
    if (question.length < 3) throw new HttpError(400, "Ask your question in a few words");
    const choices = Array.isArray(body.choices) ? [...new Set(body.choices.map((c) => words(c, 40)).filter(Boolean))] : ["Yes", "No"];
    if (choices.length < 2 || choices.length > MAX_CHOICES) throw new HttpError(400, `Two to ${MAX_CHOICES} answers`);
    ask = { ...offer, question: question.endsWith("?") ? question : `${question}?`, answers: choices.join() === "Yes,No" ? "yesNo" : "choices", options: choices };
  }
  const options = ask.answers === "people" ? people : ask.options;
  const answer = body.answer == null ? null : words(body.answer, 80);
  if (answer && !options.includes(answer)) throw new HttpError(400, "That isn't one of its answers");
  const anchor = anchorOf(ask, scoredAt(results, at), at);
  const bots = body.bots === undefined ? 0 : Number(body.bots);
  if (!Number.isInteger(bots) || bots < 0 || bots > MAX_BOTS) throw new HttpError(400, `bots: 0 to ${MAX_BOTS}`);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows: c } = await client.query("SELECT count(*)::int AS n FROM show_calls WHERE season_id = $1 AND episode = $2 AND made_by = $3", [seasonId, n, user.id]);
    if (c[0].n >= MAX_CALLS_A_NIGHT) throw new HttpError(429, "That's a lot of calls for one episode");
    const { rows } = await client.query<{ id: string; created_at: string }>(
      `INSERT INTO show_calls (season_id, episode, couch_id, made_by, ask, anchor, made_at_ms, span_ms, mode, bots)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id, created_at`,
      [seasonId, n, couch, user.id, JSON.stringify(ask), JSON.stringify(anchor), Math.min(at, aired), spanMin * 60_000, body.mode === "live" ? "live" : "stream", bots]
    );
    if (answer) await client.query("INSERT INTO show_call_answers (call_id, who, user_id, answer, at_ms) VALUES ($1, $2, $2, $3, $4)", [rows[0].id, user.id, answer, Math.min(at, aired)]);
    // Computer players call it at once, each its own seeded pick among the answers (the same call always gets the same picks).
    for (let i = 1; i <= bots && options.length; i++) {
      const pick = options[Math.floor(fnvUnit(`${rows[0].id}:bot:${i}`) * options.length) % options.length];
      await client.query("INSERT INTO show_call_answers (call_id, who, user_id, answer, at_ms) VALUES ($1, $2, NULL, $3, $4)", [rows[0].id, `bot:${i}`, pick, Math.min(at, aired)]);
    }
    await client.query("COMMIT");
    // The couch hears once its Undo has passed (a call undone never reaches anyone); alone, nobody to tell.
    if (couch) {
      const { rows: me } = await pool.query<{ name: string }>(`SELECT COALESCE(NULLIF(name, ''), username) AS name FROM "user" WHERE id = $1`, [user.id]);
      notifyShowCall({ callId: rows[0].id, couchId: couch, seasonId, episode: n, question: ask.question, spanMin, byUserId: user.id, byName: me[0]?.name ?? "Someone", holdMs: UNDO_MS + 500 });
    }
    return { id: rows[0].id, undoUntil: msOf(rows[0].created_at) + UNDO_MS };
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

/**
 * Research's word on calls not yet told about (the bot research clock, after each check-in): a call it corrected (decided live as
 * one answer, research says another) gets one quiet notice to its players, in the bell only; every word is marked told after.
 */
export async function tellCallCorrections(limit = 200): Promise<number> {
  const { rows } = await pool.query<CallRow & { season_id: string; episode: number }>(
    `SELECT c.*, '' AS maker FROM show_calls c WHERE c.research IS NOT NULL AND c.research->>'told' IS NULL ORDER BY c.created_at LIMIT $1`,
    [limit]
  );
  let told = 0;
  for (const r of rows) {
    const d = decisionOf(asCall(r), await resultsFor(r.season_id, r.episode, r.couch_id, r.made_by), r.research);
    if (d.corrected && d.answer) {
      const { rows: a } = await pool.query<{ user_id: string; answer: string }>("SELECT user_id, answer FROM show_call_answers WHERE call_id = $1 AND user_id IS NOT NULL AND taken_back_at IS NULL", [r.id]);
      notifyCallCorrected({ callId: r.id, seasonId: r.season_id, episode: r.episode, question: r.ask.question, answer: d.answer, was: d.corrected.was, yours: new Map(a.map((x) => [x.user_id, x.answer])) });
      told++;
    }
    await pool.query(`UPDATE show_calls SET research = research || '{"told": true}'::jsonb WHERE id = $1`, [r.id]);
  }
  return told;
}

/** A call on this episode and couch that this person may act on (a couch's, or yours alone). */
async function callFor(user: SessionUser, seasonId: string, couchId: string | null, nIn: unknown, callId: string, now: Date) {
  if (!isUuid(seasonId) || !isUuid(callId)) throw new HttpError(404, "Call not found");
  const { n, couch, aired, before } = await callAccess(user, seasonId, couchId, nIn, now);
  const { rows } = await pool.query<CallRow>(
    `SELECT c.*, '' AS maker FROM show_calls c WHERE c.id = $1 AND c.season_id = $2 AND c.episode = $3 AND c.couch_id IS NOT DISTINCT FROM $4::uuid
        AND (c.couch_id IS NOT NULL OR c.made_by = $5)`,
    [callId, seasonId, n, couch, user.id]
  );
  if (!rows[0] || (before && !rows[0].carried_from)) throw new HttpError(404, "Call not found");
  return { n, couch, aired, before, row: rows[0] };
}

/**
 * Undo: within 10 s of making it, gone with nobody told. After that its maker can still delete it while it's open on their own
 * clock (`at`, the live view's: the time everyone has to answer it), unless they've ended it or it's been decided at their point:
 * gone for everyone, its answers with it (a result scored from it stays a result). Closed, it can only be ended (it already has).
 */
export async function undoCall(user: SessionUser, seasonId: string, couchId: string | null, nIn: unknown, callId: string, q: { at?: unknown } = {}, now = new Date()): Promise<{ ok: true }> {
  const { n, aired, row } = await callFor(user, seasonId, couchId, nIn, callId, now);
  if (row.made_by !== user.id) throw new HttpError(403, "Only its maker can delete it");
  if (now.getTime() - msOf(row.created_at) > UNDO_MS + 2000) {
    if (q.at === undefined || q.at === null || q.at === "") throw new HttpError(409, "It's gone out to the couch: delete it from its card while it's open");
    const at = Math.min(msParam(q.at, "at"), aired);
    const call = asCall(row);
    if (row.ended_at || openFor(call, { atMs: at, started: true }) !== "open") throw new HttpError(409, "It's closed: it can't be deleted now");
    if (row.ask.form !== "own" && row.ask.form !== "ou") {
      const d = decisionOf(call, await resultsFor(seasonId, n, row.couch_id, user.id), row.research);
      if (d.answer && d.atMs != null && at >= d.atMs) throw new HttpError(409, "It's been decided at your point: it can't be deleted now");
    }
  }
  await pool.query("DELETE FROM show_calls WHERE id = $1", [callId]);
  return { ok: true };
}

export interface CallBody {
  answer?: unknown;
  at?: unknown;
  before?: unknown;
  said?: unknown;
  end?: unknown;
  carry?: unknown;
  uncarry?: unknown;
  letGo?: unknown;
}

/** Your call on it (or `answer: null` to take it back), the couch's say on its own question, or its maker ending it. */
export async function actOnCall(user: SessionUser, seasonId: string, couchId: string | null, nIn: unknown, callId: string, body: CallBody, now = new Date()): Promise<{ ok: true }> {
  const { n, couch, aired, row } = await callFor(user, seasonId, couchId, nIn, callId, now);
  const call = asCall(row);
  if (body.carry === true || body.letGo === true || body.uncarry === true) return carryOrLetGo(user, seasonId, n, couch, row, body, now);
  if (body.end === true) {
    if (row.made_by !== user.id) throw new HttpError(403, "Only its maker can end it");
    await pool.query("UPDATE show_calls SET ended_at = COALESCE(ended_at, now()) WHERE id = $1", [callId]);
    return { ok: true };
  }
  if (body.said !== undefined) {
    if (row.ask.form !== "own" && row.ask.form !== "ou") throw new HttpError(409, "Score it in Score it, or on the card's What happened?");
    const said = words(body.said, 80);
    if (!row.ask.options.includes(said)) throw new HttpError(400, "That isn't one of its answers");
    const at = Math.min(msParam(body.at, "at"), aired);
    if (at < closesAtMs(call)) throw new HttpError(409, "It's still open: say what happened once it's closed");
    await pool.query(
      `INSERT INTO show_call_said (call_id, user_id, answer, at_ms) VALUES ($1, $2, $3, $4)
       ON CONFLICT (call_id, user_id) DO UPDATE SET answer = EXCLUDED.answer, at_ms = EXCLUDED.at_ms, confirmed_at = now()`,
      [callId, user.id, said, at]
    );
    return { ok: true };
  }
  // Your call: at your clock in the live view, or before you've started watching (`before`).
  const before = body.before === true;
  const at = before ? null : Math.min(msParam(body.at, "at"), aired);
  const begun = before ? (await progress(user.id, seasonId, n)).started : true;
  if (openFor(call, { atMs: at, started: begun }) !== "open") throw new HttpError(409, before ? "You've started watching: it's closed for you" : "It's closed at your point");
  // Decided at your point (someone scored it before your clock): closed, so nobody calls what they've seen.
  if (at != null && row.ask.form !== "own" && row.ask.form !== "ou") {
    const d = decisionOf(call, await resultsFor(seasonId, n, row.couch_id, user.id), row.research);
    if (d.answer && d.atMs != null && at >= d.atMs) throw new HttpError(409, "It's been decided at your point");
  }
  if (body.answer === null) {
    await pool.query("UPDATE show_call_answers SET taken_back_at = now() WHERE call_id = $1 AND who = $2", [callId, user.id]);
    return { ok: true };
  }
  const answer = words(body.answer, 80);
  const options = row.ask.answers === "people" ? (await castAt(seasonId, n)).people : row.ask.options;
  if (!options.includes(answer)) throw new HttpError(400, "That isn't one of its answers");
  await pool.query(
    `INSERT INTO show_call_answers (call_id, who, user_id, answer, at_ms) VALUES ($1, $2, $2, $3, $4)
     ON CONFLICT (call_id, who) DO UPDATE SET answer = EXCLUDED.answer, at_ms = EXCLUDED.at_ms, answered_at = now(), taken_back_at = NULL`,
    [callId, user.id, answer, at]
  );
  return { ok: true };
}

/**
 * Once research says the occurrence a call means wasn't shown in its episode, and the rulebook lets that moment carry (someone
 * leaving: carries), anyone in it (or its maker) carries it to the next episode, a call there with everyone's answers carried and
 * changeable until that episode starts (its first occurrence: nth 1, from the start), or lets it go (no points either way). The
 * first to choose decides. `uncarry`: Undo a carry within 10 s.
 */
async function carryOrLetGo(user: SessionUser, seasonId: string, n: number, couch: string | null, row: CallRow, body: CallBody, now: Date): Promise<{ ok: true; id?: string; undoUntil?: number }> {
  const { rows: inIt } = await pool.query("SELECT 1 FROM show_call_answers WHERE call_id = $1 AND user_id = $2 AND taken_back_at IS NULL", [row.id, user.id]);
  if (row.made_by !== user.id && !inIt.length) throw new HttpError(403, "Only someone in the call can carry it or let it go");
  if (body.uncarry === true) {
    const { rowCount } = await pool.query("DELETE FROM show_calls WHERE carried_from = $1 AND created_at > $2::timestamptz - interval '12 seconds'", [row.id, now.toISOString()]);
    if (!rowCount) throw new HttpError(409, "It's carried: too late to undo");
    return { ok: true };
  }
  const results = await resultsFor(seasonId, n, couch, user.id);
  const d = decisionOf(asCall(row), results, row.research);
  if (!d.notShown || !carries(asCall(row))) throw new HttpError(409, "Only a call research says wasn't shown, on someone leaving, can carry");
  if (row.let_go_at) throw new HttpError(409, "It's been let go");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`show_call_carry:${row.id}`]);
    const { rows: done } = await client.query("SELECT id FROM show_calls WHERE carried_from = $1", [row.id]);
    if (done.length) throw new HttpError(409, "It's been carried already");
    if (body.letGo === true) {
      await client.query("UPDATE show_calls SET let_go_at = now() WHERE id = $1", [row.id]);
      await client.query("COMMIT");
      return { ok: true };
    }
    const ask: CallAsk = { ...row.ask, next: false };
    const anchor: Anchor = { ...row.anchor, nth: 1, afterMs: 0 };
    const { rows } = await client.query<{ id: string; created_at: string }>(
      `INSERT INTO show_calls (season_id, episode, couch_id, made_by, ask, anchor, made_at_ms, span_ms, mode, bots, carried_from)
       SELECT season_id, episode + 1, couch_id, made_by, $2, $3, 0, 30000, mode, bots, id FROM show_calls WHERE id = $1 RETURNING id, created_at`,
      [row.id, JSON.stringify(ask), JSON.stringify(anchor)]
    );
    await client.query(
      `INSERT INTO show_call_answers (call_id, who, user_id, answer, at_ms)
       SELECT $2, who, user_id, answer, NULL FROM show_call_answers WHERE call_id = $1 AND taken_back_at IS NULL`,
      [row.id, rows[0].id]
    );
    await client.query("COMMIT");
    return { ok: true, id: rows[0].id, undoUntil: msOf(rows[0].created_at) + UNDO_MS };
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}
