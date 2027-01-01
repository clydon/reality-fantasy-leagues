import { lookAgain } from "@/lib/game/said";
import { beenBy, cameIn, closedOn, lateWords, older, tapOf, type Been } from "@/lib/sports/late";
import { clockOf } from "./watch-sessions";
import {
  anchorOf,
  callOffers,
  carries,
  closesAtMs,
  sayFromMs,
  countSoFar,
  decisionOf,
  DEFAULT_SPAN_MIN,
  lineOf,
  mayHear,
  OU_LINE,
  ouOptions,
  openFor,
  ownAsk,
  SPANS_MIN,
  tally,
  type Anchor,
  type CallAsk,
  type CallResult,
  type Decision,
  type DecideOpts,
  type Openness,
  type ResearchWord,
  type Said,
  type Scored,
  type ShowCall,
} from "@/lib/game/show-calls";
import { askable } from "@/lib/game/askable";
import { momentOf } from "@/lib/game/live-results";
import { fnvUnit } from "@/lib/game/fnv.js";
import { isUuid, type SessionUser } from "./auth-helpers";
import { requireCouch } from "./couches";
import { HttpError, pool, tx } from "./db";
import { followsOpenly, keepsTo, seenThrough } from "./guard";
import { whoHears } from "./who-hears";
import { LATE_MS } from "@/lib/game/watch-along";
import { couchResults, groupsAt, researchEarly, researchFinalAt, scoreBook } from "./live-results";
import { firstAfter, type NightNext } from "./night";
import { notifyShowCall } from "./push-events";
import { DEFAULT_RUNTIME_MIN, latestBegun, seasonSchedules } from "./schedule";
import { pollsRead, resultsIn, shutOf, type PollsRead } from "./night-polls";
import { heardBy, sipRead, type SipRead } from "./sip";
import { watchAccess } from "./watch-along";
import { keptOf, NOT_KNOWN, placeOn, readerOf, stampOf, type Airing, type Reader, type SaysCopy } from "./whose-copy";
import { factContextKept, quoteWord } from "./episode-facts";
import * as Facts from "@/lib/game/formats/episode-facts.js";

// Show calls, the server (docs/PLAN-show-calls.md step 2; the rules: src/lib/game/show-calls.ts; migration 0467). Under
// /api/seasons/[seasonId]/watch/[n]/calls, on a couch (`?couch=`; none: yours alone):
//   GET    ?at=&shut=                            what's offered at your point, the calls on the episode as you may see them, and the night's polls (`shut`: the ones you've put away)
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
const MAX_BOTS = 5;

function msParam(v: unknown, name: string): number {
  const ms = Number(v);
  if (!Number.isFinite(ms) || ms < 0 || ms > 21_600_000) throw new HttpError(400, `${name} must be a moment of the episode, in ms`);
  return Math.floor(ms);
}
const words = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");

/** The season's rulebook pieces the offers read: its blocks, its confirmed phase starts, as they were known going into episode n (an offer never
 *  says what the show's about to spring). */
async function bookOf(seasonId: string, n: number): Promise<{ blocks: unknown; aliases: unknown; phaseStarts: Record<string, number> } | null> {
  const book = await scoreBook(seasonId, n - 1);
  return book && book.blocks ? book : null;
}

/** The community results on the episode that count for calls (the couch's, every tap), with the call each was scored from. */
async function resultsFor(seasonId: string, n: number, couch: string | null, me: string, to: Reader | null, session: unknown = null): Promise<Placed> {
  const [{ results }, linked] = await Promise.all([
    couchResults(seasonId, n, couch, me, { all: true, session: to?.beside && typeof session === "string" ? session : null, ...(to ? { where: to } : {}) }),
    pool.query<{ id: string; call_id: string }>("SELECT id, call_id FROM live_results WHERE season_id = $1 AND episode = $2 AND call_id IS NOT NULL AND couch_id IS NOT DISTINCT FROM $3::uuid", [seasonId, n, couch]),
  ]);
  const callOf = new Map(linked.rows.map((r) => [r.id, r.call_id]));
  const here = results.map((r) => ({ ...r, callId: callOf.get(r.id) ?? null }));
  return { here, own: here.map(asMade) };
}
/**
 * The results twice over: `own`, each tap at the minute of whoever made it, which is what a call is decided by, the same for everybody; and `here`, at its
 * minute on the clock of whoever's asking (two-copies.ts), which is when it reaches them and what's been scored where they are.
 */
interface Placed {
  own: CallResult[];
  here: CallResult[];
}
const asMade = (r: CallResult): CallResult => ({ ...r, taps: r.taps.map(({ minute, ...t }) => ({ ...t, at: minute ?? t.at })) });
const reachIn = (here: CallResult[]) => {
  const by = new Map(here.map((r) => [r.id, momentOf(r)]));
  return (r: CallResult) => by.get(r.id) ?? momentOf(r);
};

type SaidRow = { call_id: string; user_id: string; answer: string; at_ms: number; confirmed_at: string | Date; copy_ms: number | null; aired_ms: number | null; late_ms: number | null };
const saysIn = (rows: SaidRow[]): Said[] => rows.map((s) => ({ userId: s.user_id, answer: s.answer, confirmedAt: msOf(s.confirmed_at), atMs: s.at_ms }));
const saysHere = (rows: SaidRow[], to: Reader | null): Said[] => saysIn(rows).map((s, i) => (to ? { ...s, atMs: placeOn(to, stampOf(s.atMs, rows[i]), s.userId, s.confirmedAt) } : s));

/** The moment of somebody's clock a decision reaches them: when what decided it has gone by for them, which is its own minute for anybody on the same kind of copy. */
function comesAt(d: Decision, call: ShowCall, results: Placed, said: Said[], madeHere: number, endMs: number): number | null {
  if (d.atMs === null) return null;
  const own = d.atMs;
  const from: number[] = [];
  if (saysOf(call.ask)) from.push(...said.filter((s) => d.answers.includes(s.answer)).map((s) => s.atMs));
  else {
    // A count or a head to head is decided by everything up to it; the rest, by the one result.
    const all = call.ask.form === "ou" || call.ask.form === "h2h";
    const reach = reachIn(results.here);
    from.push(...results.own.filter((r) => (all ? momentOf(r) <= own : momentOf(r) === own)).map(reach));
  }
  if (own === call.madeAtMs) from.push(madeHere);
  if (own === endMs) from.push(endMs);
  return from.length ? Math.max(...from) : own;
}

/** What's been scored at a point: the results whose moment is at or before it. */
const scoredAt = (results: CallResult[], at: number): Scored[] =>
  results
    .filter((r) => momentOf(r) <= at)
    .map((r) => ({ segment: r.segment, kind: r.kind, moment: r.moment, method: r.method ?? null, people: r.people, units: r.units ?? null, slot: r.slot }));

/** Who's left the game at a point of the episode (scored at it): never one of a head to head's two. */
const goneAt = (results: CallResult[], at: number): Set<string> =>
  new Set(results.filter((r) => r.kind === "elimination" && momentOf(r) <= at).flatMap((r) => r.people));

/** Said by the couch (its own question, the vote's over/under), not scored: every other call is decided by what's scored. */
const saysOf = (ask: CallAsk) => ask.form === "own" || (ask.form === "ou" && !ask.count);

// The season's usual numbers an episode, from research's results on the episodes before this one (an over/under's starting line),
// kept a minute a season and episode: the read asks every 8 s.
const USUAL_KEPT_MS = 60_000;
type Usual = { moments: Record<string, number>; out: number | null; ways: string[] };
const usualKept = new Map<string, { at: number; usual: Usual }>();
async function usualAt(seasonId: string, n: number): Promise<Usual> {
  const key = `${seasonId}:${n}`;
  const kept = usualKept.get(key);
  if (kept && Date.now() - kept.at < USUAL_KEPT_MS) return kept.usual;
  const { rows } = await pool.query<{ kind: string; event_type: string | null; n: number; ways: (string | null)[] | null; episodes: number }>(
    `SELECT kind, event_type, count(*)::int AS n, array_agg(DISTINCT COALESCE(applied->>'method', method)) FILTER (WHERE kind = 'elimination') AS ways,
            (SELECT count(DISTINCT episode_number)::int FROM season_decisions WHERE season_id = $1 AND episode_number < $2 AND status = 'accepted') AS episodes
       FROM season_decisions WHERE season_id = $1 AND episode_number < $2 AND status = 'accepted' AND kind IN ('event', 'elimination')
      GROUP BY kind, event_type`,
    [seasonId, n]
  );
  const episodes = rows[0]?.episodes ?? 0;
  const usual: Usual = { moments: {}, out: null, ways: rows.flatMap((r) => (r.ways ?? []).filter((w): w is string => !!w)) };
  if (episodes > 0)
    for (const r of rows) {
      if (r.kind === "event" && r.event_type) usual.moments[r.event_type] = r.n / episodes;
      if (r.kind === "elimination") usual.out = (usual.out ?? 0) + r.n / episodes;
    }
  usualKept.delete(key);
  usualKept.set(key, { at: Date.now(), usual });
  if (usualKept.size > 100) usualKept.delete(usualKept.keys().next().value as string);
  return usual;
}

/** The episode's end, ms in (its runtime): an over/under is Under there, a head to head on a count decided. */
async function endOf(seasonId: string, n: number): Promise<number> {
  const ep = (await seasonSchedules([seasonId])).get(seasonId)?.episodes.find((e) => e.number === n);
  return (ep?.runtimeMin ?? DEFAULT_RUNTIME_MIN) * 60_000;
}
/** What deciding reads of someone's point: whether they've reached the episode's end, and how far their clock goes. */
const decideAt = (endMs: number, at: number | null, seen: boolean, here: CallResult[] = []): DecideOpts => ({ reach: reachIn(here), end: { atMs: endMs, reached: seen || (at != null && at >= endMs) }, upTo: seen || at == null ? Infinity : at });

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
async function callAccess(user: SessionUser, seasonId: string, couchId: string | null, nIn: unknown, now: Date): Promise<{ n: number; couch: string | null; aired: number; airing: Airing | null; before: boolean }> {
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
    return { n, couch: couchId, aired: 0, airing: null, before: true };
  }
}

/**
 * The offers at a point, as the rules work them out from the season. A season with no rulebook yet has none to offer: making one is
 * refused (`strict`), reading answers quietly with nothing offered (BACKLOG 381, 386: Tonight and a game page read it on any show).
 */
async function offersAt(seasonId: string, n: number, results: CallResult[], at: number, strict = false): Promise<{ offers: CallAsk[]; people: string[] }> {
  const [book, cast, schedules, usual, facts, known] = await Promise.all([
    bookOf(seasonId, n),
    castAt(seasonId, n),
    seasonSchedules([seasonId]),
    usualAt(seasonId, n),
    factContextKept(seasonId).catch(() => ({}) as Record<string, Facts.FactEntry>),
    resultsIn(seasonId, n),
  ]);
  if (!book && strict) throw new HttpError(409, "This show has no rulebook to make a game on yet");
  if (!book) return { offers: [], people: cast.people };
  const last = schedules.get(seasonId)?.episodeCount ?? null;
  // Somebody watching behind: a later episode's out already, so the rules may know more than they do.
  const behind = latestBegun(schedules.get(seasonId)) > n;
  const offers = callOffers({ been: behind ? { moments: new Set(Object.keys(usual.moments)), ways: new Set(usual.ways) } : null, blocks: book.blocks as never, episode: n, lastEpisode: last, phaseStarts: book.phaseStarts, groups: cast.groups, scored: scoredAt(results, at), aliases: book.aliases as never, usual, people: cast.people.length, quote: !Facts.factProblem("titleQuote", facts.titleQuote) });
  // Only what the app can score by itself (askable.ts): with no results for the episode yet, that's nothing of its own, and what's left is what a friend types.
  return { offers: offers.filter((o) => askable({ by: o.form === "own" ? "friend" : "app", counts: o.form === "ou" || o.form === "h2h" }, { sport: false, results: known }) === "scored"), people: cast.people };
}

interface CallRow {
  id: string;
  couch_id: string | null;
  /** Null: somebody who's deleted their account since (0544). */
  made_by: string | null;
  maker: string;
  ask: CallAsk;
  anchor: Anchor;
  made_at_ms: number;
  copy_ms: number | null;
  aired_ms: number | null;
  late_ms: number | null;
  span_ms: number;
  ended_at: string | null;
  research: ResearchWord | null;
  carried_from: string | null;
  let_go_at: string | null;
  created_at: string;
}

/** A timestamp as ms, whether pg gave a Date or a string. */
const msOf = (t: string | Date) => new Date(t).getTime();

/**
 * What research says of a call: its stored word, or for Title quote (the gallery pass, part 3), the episode's title-quote fact from
 * the season's stored research (episode-facts.ts quoteWord), one read for all of an episode's calls on it. `people`: the cast then,
 * where the caller has it.
 */
async function quoteFact(seasonId: string, n: number, people?: string[]): Promise<ResearchWord | null> {
  const [{ rows }, cast] = await Promise.all([
    pool.query<{ facts: unknown; called: Record<string, string> | null }>(
      `SELECT er.payload->'episodeFacts' AS facts, (SELECT json_object_agg(c.name, c.goes_by) FROM season_cast c WHERE c.season_id = ss.id AND c.goes_by IS NOT NULL) AS called
         FROM episode_research er
         JOIN show_seasons ss ON ss.show_id = er.show_id AND ss.season_number = er.season_number
        WHERE ss.id = $1 AND er.episode_number = $2 AND er.source = 'combined' LIMIT 1`,
      [seasonId, n]
    ),
    people ?? castAt(seasonId, n).then((c) => c.people),
  ]);
  return rows.length ? quoteWord(rows[0].facts, cast, rows[0].called ?? {}) : null;
}
const researchOf = async (r: CallRow, seasonId: string, n: number): Promise<ResearchWord | null> => (r.ask.form === "quote" ? quoteFact(seasonId, n) : r.research);

const asCall = (r: CallRow): ShowCall => ({ id: r.id, ask: r.ask, anchor: r.anchor, madeAtMs: r.made_at_ms, spanMs: r.span_ms, ended: !!r.ended_at || !!r.let_go_at });
/** The same, made at its minute on the clock of whoever's asking: when it's open to them, and closes. It opens by our clock and closes by the furthest on they could be (whose-copy.ts `late`), so nobody's
 *  asked what they may have seen; but never on the way in: a minute to answer it in. */
const asHeard = (r: CallRow, to: Reader | null): ShowCall => ({
  ...asCall(r),
  ...(to ? { madeAtMs: placeOn(to, stampOf(r.made_at_ms, r), r.made_by, r.created_at) } : {}),
  ...(to?.late && r.made_by !== to.me ? { spanMs: Math.max(Math.min(r.span_ms, A_MINUTE), r.span_ms - to.late) } : {}),
});
const A_MINUTE = 60_000;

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
  called: { who: string; name: string; you: boolean; answer: string; /** It came late, tapped in time with no signal. */ late?: true }[] | null;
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
  /** An over/under's line. */
  line: number | null;
  /** An over/under on a count: how many at your point (scored up to your clock), while it's undecided for you. */
  sofar: number | null;
  /** Who does a moment where several can be right ("tap one"). */
  many: boolean;
  /** Said by the couch on the card (its own question, the vote's over/under), not scored. */
  says: boolean;
  /** A head to head's kind (who lasts longer, more votes, more, higher). */
  versus: "lasts" | "votes" | "more" | "score" | null;
}

export interface CallsRead {
  offers: CallAsk[];
  people: string[];
  /** Who's left the game at your point (never one of a head to head's two). */
  out: string[];
  calls: CallView[];
  /** Calls tonight: each person's right calls among the decided ones you may see. */
  tally: { who: string; name: string; you: boolean; points: number }[];
  /** Take a sip on it, as you may see it (sip.ts); null: nobody's dealt one. */
  sip: SipRead | null;
  /** The night's polls (night-polls.ts), while you're watching it; null otherwise. */
  polls: PollsRead | null;
  /** When this answer next changes with nothing written (night.ts, PLAN-settle-once step 4a): read again then. */
  next?: NightNext;
}

/** Take a sip on the episode, on the couch they're heard by there: watched privately, or not on their shows, their own. */
const sipOn = async (user: SessionUser, seasonId: string, n: number, couch: string | null, aired: number, at: number | null, airing: Airing | null, says: SaysCopy) =>
  sipRead(user, { season: { id: seasonId, n }, couch: await heardBy(user.id, seasonId, couch), aired, ...(airing ? { airing, says } : {}) }, at);

/**
 * What's offered at your point (`at`: your clock, ms; none outside the live view) and the episode's calls as you may see them:
 * yours, wherever you made them, and the couch's once their Undo has passed and your clock has reached them (before you start watching, all
 * but a question somebody typed themselves: mayHear).
 */
export async function callsRead(user: SessionUser, seasonId: string, couchId: string | null, nIn: unknown, q: { at?: unknown; shut?: unknown } & SaysCopy, now = new Date()): Promise<CallsRead> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const { n, couch, aired, airing, before } = await callAccess(user, seasonId, couchId, nIn, now);
  const at = before || q.at === undefined || q.at === null || q.at === "" ? null : Math.min(msParam(q.at, "at"), aired);
  const to = at === null || !airing ? null : await readerOf(user.id, q, at, airing);
  const [results, where, finalAt, endMs, soon, sipping] = await Promise.all([
    before ? Promise.resolve({ own: [], here: [] } as Placed) : resultsFor(seasonId, n, couch, user.id, to, q.mate),
    progress(user.id, seasonId, n),
    researchFinalAt(seasonId, n),
    endOf(seasonId, n),
    // A call someone on the couch made in the last few seconds reaches you once its Undo has passed (below): when that is.
    at !== null && couch
      ? pool.query<{ t: string | null }>(
          `SELECT (extract(epoch FROM min(created_at)) * 1000)::text AS t FROM show_calls
            WHERE season_id = $1 AND episode = $2 AND couch_id = $3 AND made_by <> $4 AND created_at > now() - interval '10 seconds'`,
          [seasonId, n, couch, user.id]
        )
      : Promise.resolve(null),
    before ? null : sipOn(user, seasonId, n, couch, aired, at, airing, q),
  ]);
  // (With where they are: somebody who's seen it hears whatever was said late.)
  const asked = at === null || !to ? null : pollsRead(user, seasonId, n, couch, { at, seen: where.seen, shut: shutOf(q.shut), where: to }).catch((e) => (console.error("[night-polls]", e), null));
  // researchEarly's rule, on the final time read once.
  const early = finalAt !== null && Date.now() < finalAt;
  const opts = decideAt(endMs, at, where.seen, results.here);
  const point = { atMs: at, started: where.started };
  // Before it airs: no offers (nothing's on yet), the cast as the episode before ended.
  const [{ offers, people }, { rows }] = await Promise.all([
    before ? castAt(seasonId, n).then((c) => ({ offers: [] as CallAsk[], people: c.people })) : offersAt(seasonId, n, results.here, at ?? 0),
    pool.query<CallRow>(
      `SELECT c.*, COALESCE(NULLIF(u.name, ''), u.username) AS maker FROM show_calls c LEFT JOIN "user" u ON u.id = c.made_by
        WHERE c.season_id = $1 AND c.episode = $2 AND ((c.couch_id IS NOT NULL AND c.couch_id = $3::uuid) OR (c.couch_id IS NULL AND c.made_by = $4))
          AND (c.made_by = $4 OR c.created_at <= now() - interval '10 seconds') AND ($5::boolean IS FALSE OR c.carried_from IS NOT NULL)
        ORDER BY c.made_at_ms, c.created_at`,
      [seasonId, n, couch, user.id, before]
    ),
  ]);
  const ids = rows.map((r) => r.id);
  const [quote, answers, said, carried] = await Promise.all([
    rows.some((r) => r.ask.form === "quote") ? quoteFact(seasonId, n, people) : null,
    // (An answer from somebody watching privately, or who has it off their shows, is theirs to see alone: named, or only counted, it would tell the
    // couch they're watching.)
    pool.query<{ call_id: string; who: string; user_id: string | null; name: string | null; answer: string; taken_back_at: string | null; late_at: string | null }>(
      `SELECT a.call_id, a.who, a.user_id, COALESCE(NULLIF(u.name, ''), u.username) AS name, a.answer, a.taken_back_at, a.late_at
         FROM show_call_answers a LEFT JOIN "user" u ON u.id = a.user_id
        WHERE a.call_id = ANY($1::uuid[]) AND (a.user_id IS NULL OR a.user_id = $2 OR ${followsOpenly("a.user_id", "$3::uuid")})`,
      [ids, user.id, seasonId]
    ),
    pool.query<SaidRow>("SELECT * FROM show_call_said WHERE call_id = ANY($1::uuid[])", [ids]),
    pool.query<{ id: string; carried_from: string; created_at: string }>("SELECT id, carried_from, created_at FROM show_calls WHERE carried_from = ANY($1::uuid[])", [ids]),
  ]);
  const carriedTo = new Map(carried.rows.map((c) => [c.carried_from, c]));
  const nameOf = (who: string, name: string | null) => (who.startsWith("bot:") ? `Bot ${who.slice(4)}` : name ?? "Someone");
  const views: CallView[] = [];
  const decided: { id: string; decision: Decision }[] = [];
  // The moments on your clock the answer changes at (night.ts): each call's opening, closing and decision.
  const moments: number[] = [];
  for (const r of rows) {
    const call = asCall(r);
    const heard = asHeard(r, to);
    const says = said.rows.filter((s) => s.call_id === r.id);
    const mine = r.made_by === user.id;
    const all = answers.rows.filter((a) => a.call_id === r.id && !a.taken_back_at);
    const d = decisionOf(call, results.own, r.ask.form === "quote" ? quote : r.research, saysIn(says), early, opts);
    const comes = comesAt(d, call, results, saysHere(says, to), heard.madeAtMs, endMs);
    moments.push(heard.madeAtMs, closesAtMs(heard));
    if (comes != null) moments.push(comes);
    // It reaches you once you've seen the episode (research's word only then), or once your clock passes the moment it was scored;
    // decided at your point, it's closed for answers (nobody calls what they've seen).
    const reached = d.answer != null && (where.seen || (comes != null && at != null && at >= comes));
    const raw = openFor(heard, point);
    if ((!mine && raw === "notYet") || !mayHear(heard, { mine, seen: where.seen, atMs: at })) continue;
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
      maker: { userId: r.made_by ?? "gone", name: r.maker ?? "A former member", you: mine },
      madeAtMs: heard.madeAtMs,
      closesAtMs: closesAtMs(heard),
      openness,
      yours: all.find((a) => a.user_id === user.id)?.answer ?? null,
      count: all.length,
      called: openness === "closed" ? all.map((a) => ({ who: a.who, name: nameOf(a.who, a.name), you: a.user_id === user.id, answer: a.answer, ...(a.late_at ? { late: true as const } : {}) })) : null,
      decision: d.answer || d.notShown ? { ...d, atMs: comes, answer: reached ? d.answer : null, answers: reached ? d.answers : [], covered: !!d.answer && !reached } : null,
      undoUntil: mine && now.getTime() - msOf(r.created_at) < UNDO_MS ? msOf(r.created_at) + UNDO_MS : null,
      carriedFrom: r.carried_from,
      carriedTo: carriedTo.get(r.id)?.id ?? null,
      letGo: !!r.let_go_at,
      canCarry: d.notShown && carries(call) && !carriedTo.has(r.id) && !r.let_go_at,
      line: r.ask.form === "ou" ? lineOf(r.ask) : null,
      sofar: r.ask.count && !reached ? countSoFar(r.ask.count, scoredAt(results.here, where.seen ? Infinity : at ?? 0)) : null,
      many: !!r.ask.many,
      says: saysOf(r.ask),
      versus: r.ask.versus?.by ?? null,
    });
  }
  const names = new Map(answers.rows.map((a) => [a.who, { name: nameOf(a.who, a.name), you: a.user_id === user.id }]));
  const t = tally(decided, answers.rows.map((a) => ({ callId: a.call_id, userId: a.who, answer: a.answer, takenBack: !!a.taken_back_at })));
  // Next (night.ts): on your clock, a call's moments and scoring's (each tap's, and the couch's LATE_MS after), the episode's end;
  // on the wall's, a call just made reaching you after its Undo, research's word turning final. A moment only once it's near (lib/game/said.ts
  // lookAgain): further off, it would say when something's been called or scored.
  const taps = results.here.flatMap((r) => r.taps.filter((tap) => !tap.takenBack).flatMap((tap) => [tap.at, tap.at + LATE_MS]));
  const next: NightNext = {
    ms: at === null ? null : lookAgain(firstAfter([...moments, ...taps, endMs, sipping?.next, ...((await asked)?.next ?? [])], at), at),
    wall: firstAfter([soon?.rows[0]?.t ? Number(soon.rows[0].t) + 10_000 + 250 : null, early ? finalAt : null], now.getTime()),
  };
  const night = await asked;
  return { offers, people, polls: night && { polls: night.polls, people: night.people }, out: [...goneAt(results.here, where.seen ? Infinity : at ?? 0)], calls: views, tally: t.map((x) => ({ who: x.userId, name: names.get(x.userId)?.name ?? "Someone", you: !!names.get(x.userId)?.you, points: x.points })), sip: sipping?.sip ?? null, next };
}

export interface MakeBody extends SaysCopy {
  offer?: unknown;
  at?: unknown;
  mode?: unknown;
  span?: unknown;
  question?: unknown;
  choices?: unknown;
  /** An over/under's line (a half: 0.5 to 19.5; on a count, above what's been counted at your point). */
  line?: unknown;
  /** A head to head's two: people in the game at your point. */
  pair?: unknown;
  /** Your own question answered with the cast's faces, not words. */
  people?: unknown;
  /** Your own question as an over/under (B0): on `line`, in `unit` (minutes, votes, times, or none). */
  ou?: unknown;
  unit?: unknown;
  answer?: unknown;
  /** Computer players (optional): 0 to 5, each calling one of its answers when it's made. */
  bots?: unknown;
}

/**
 * Make a call from one of the offers at your point (`offer`: its id, worked out again here, so a segment scored at your point since
 * the sheet opened is refused with what's offered instead). Your own question takes `question` and up to four `choices` (Yes and No
 * by default). `answer`: yours, made with it. It reaches nobody until its 10-second Undo has passed; and watched privately, or not on your
 * shows, nobody at all: it's yours alone, on no couch, as what you say there is (watch-along.ts sayAt).
 */
export async function makeCall(user: SessionUser, seasonId: string, couchId: string | null, nIn: unknown, body: MakeBody, now = new Date()): Promise<{ id: string; undoUntil: number; /** Who hears of it once its Undo has passed, by name (lib/who-hears.ts). */ tells: string[] }> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const { n, couch, aired, airing } = await watchAccess(user, seasonId, couchId, nIn, now);
  const to = couch && !(await keepsTo(user.id, seasonId)) ? couch : null;
  const at = msParam(body.at, "at");
  if (at > aired + AHEAD_SLACK_MS) throw new HttpError(409, "That moment hasn't aired yet");
  const spanMin = body.span === undefined ? DEFAULT_SPAN_MIN : Number(body.span);
  if (!(SPANS_MIN as readonly number[]).includes(spanMin)) throw new HttpError(400, `span: ${SPANS_MIN.join(", ")} minutes`);
  // What's been scored where they are: each at its minute on their clock.
  const reader = await readerOf(user.id, body, Math.min(at, aired), airing);
  const results = (await resultsFor(seasonId, n, couch, user.id, reader, body.mate)).here;
  const kept = keptOf(body, Math.min(at, aired), airing);
  const { offers, people } = await offersAt(seasonId, n, results, Math.min(at, aired), true);
  const offer = offers.find((o) => o.id === body.offer);
  if (!offer) throw new HttpError(409, "That's been scored at your point already, or isn't on tonight");
  let ask: CallAsk = offer;
  if (offer.form === "ou") {
    const line = body.line === undefined ? lineOf(offer) : Number(body.line);
    if (!Number.isFinite(line) || line < OU_LINE.min || line > OU_LINE.max || (line * 2) % 2 !== 1) throw new HttpError(400, `line: a half, ${OU_LINE.min} to ${OU_LINE.max}`);
    if (offer.count && line < OU_LINE.count) throw new HttpError(400, `line: ${OU_LINE.count} or more on a count`);
    if (offer.count && line < offer.count.sofar) throw new HttpError(409, `${offer.count.sofar} already, at your point: the line goes above that`);
    // The vote's question says its line; a count's doesn't (its answers do).
    ask = { ...offer, question: offer.count ? offer.question : offer.question.replace(/[\d.]+\?$/, `${line}?`), options: ouOptions(line), line };
  }
  if (offer.form === "h2h") {
    const pair = Array.isArray(body.pair) ? [...new Set(body.pair.map((p) => words(p, 80)))] : [];
    const gone = goneAt(results, Math.min(at, aired));
    if (pair.length !== 2 || pair.some((p) => !people.includes(p))) throw new HttpError(400, "Two people in the game");
    if (pair.some((p) => gone.has(p))) throw new HttpError(409, `${pair.find((p) => gone.has(p))} has left the game at your point`);
    ask = { ...offer, options: pair };
  }
  if (offer.form === "own") {
    // Yes or No, your own words, the cast's faces, or an over/under in a unit (show-calls.ts ownAsk).
    const own = ownAsk(offer, body);
    if (own.error !== undefined) throw new HttpError(400, own.error);
    ask = own.ask;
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
      `INSERT INTO show_calls (season_id, episode, couch_id, made_by, ask, anchor, made_at_ms, span_ms, mode, bots, copy_ms, aired_ms, late_ms)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13) RETURNING id, created_at`,
      [seasonId, n, to, user.id, JSON.stringify(ask), JSON.stringify(anchor), Math.min(at, aired), spanMin * 60_000, body.mode === "live" ? "live" : "stream", bots, kept.copy, kept.aired, kept.late]
    );
    if (answer) await client.query("INSERT INTO show_call_answers (call_id, who, user_id, answer, at_ms) VALUES ($1, $2, $2, $3, $4)", [rows[0].id, user.id, answer, Math.min(at, aired)]);
    // Computer players call it at once, each its own seeded pick among the answers (the same call always gets the same picks).
    for (let i = 1; i <= bots && options.length; i++) {
      const pick = options[Math.floor(fnvUnit(`${rows[0].id}:bot:${i}`) * options.length) % options.length];
      await client.query("INSERT INTO show_call_answers (call_id, who, user_id, answer, at_ms) VALUES ($1, $2, NULL, $3, $4)", [rows[0].id, `bot:${i}`, pick, Math.min(at, aired)]);
    }
    await client.query("COMMIT");
    // The couch hears once its Undo has passed (a call undone never reaches anyone); alone, nobody to tell.
    let tells: string[] = [];
    if (to) {
      tells = (await whoHears({ couchId: to, seasonId, by: user.id, seen: n - 1 })).named.map((p) => p.name);
      const { rows: me } = await pool.query<{ name: string }>(`SELECT COALESCE(NULLIF(name, ''), username) AS name FROM "user" WHERE id = $1`, [user.id]);
      notifyShowCall({ callId: rows[0].id, couchId: to, seasonId, episode: n, question: ask.form === "own" ? null : ask.question, spanMin, byUserId: user.id, byName: me[0]?.name ?? "Someone", holdMs: UNDO_MS + 500 });
    }
    return { id: rows[0].id, undoUntil: msOf(rows[0].created_at) + UNDO_MS, tells };
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

/** A call on this episode and couch that this person may act on (a couch's, or yours alone). */
async function callFor(user: SessionUser, seasonId: string, couchId: string | null, nIn: unknown, callId: string, now: Date) {
  if (!isUuid(seasonId) || !isUuid(callId)) throw new HttpError(404, "Call not found");
  const { n, couch, aired, airing, before } = await callAccess(user, seasonId, couchId, nIn, now);
  const { rows } = await pool.query<CallRow>(
    `SELECT c.*, '' AS maker FROM show_calls c WHERE c.id = $1 AND c.season_id = $2 AND c.episode = $3
        AND ((c.couch_id IS NOT NULL AND c.couch_id = $4::uuid) OR (c.couch_id IS NULL AND c.made_by = $5))`,
    [callId, seasonId, n, couch, user.id]
  );
  if (!rows[0] || (before && !rows[0].carried_from)) throw new HttpError(404, "Call not found");
  return { n, couch, aired, airing, before, row: rows[0] };
}

/**
 * Undo: within 10 s of making it, gone with nobody told. After that its maker can still delete it while it's open on their own
 * clock (`at`, the live view's: the time everyone has to answer it), unless they've ended it or it's been decided at their point:
 * gone for everyone, its answers with it (a result scored from it stays a result). Closed, it can only be ended (it already has).
 */
export async function undoCall(user: SessionUser, seasonId: string, couchId: string | null, nIn: unknown, callId: string, q: { at?: unknown } & SaysCopy = {}, now = new Date()): Promise<{ ok: true }> {
  const { n, couch, aired, airing, row } = await callFor(user, seasonId, couchId, nIn, callId, now);
  if (row.made_by !== user.id) throw new HttpError(403, "Only its maker can delete it");
  if (now.getTime() - msOf(row.created_at) > UNDO_MS + 2000) {
    if (q.at === undefined || q.at === null || q.at === "") throw new HttpError(409, "It's gone out to the couch: delete it from its card while it's open");
    const at = Math.min(msParam(q.at, "at"), aired);
    const call = asCall(row);
    if (row.ended_at || openFor(call, { atMs: at, started: true }) !== "open") throw new HttpError(409, "It's closed: it can't be deleted now");
    if (!saysOf(row.ask)) {
      const to = airing && (await readerOf(user.id, q, at, airing));
      const { d, comes } = await decidedFor(row, seasonId, n, couch, user.id, to, at, q.mate);
      if (d.answer && comes != null && at >= comes) throw new HttpError(409, "It's been decided at your point: it can't be deleted now");
    }
  }
  await pool.query("DELETE FROM show_calls WHERE id = $1", [callId]);
  return { ok: true };
}

/** How a scored call stands for somebody at their point, and the moment of their clock that reaches them. */
async function decidedFor(row: CallRow, seasonId: string, n: number, couch: string | null, me: string, to: Reader | null, at: number, mate: unknown) {
  const [results, research, early, endMs] = await Promise.all([resultsFor(seasonId, n, couch, me, to, mate), researchOf(row, seasonId, n), researchEarly(seasonId, n), endOf(seasonId, n)]);
  const call = asCall(row);
  const d = decisionOf(call, results.own, research, [], early, decideAt(endMs, at, false, results.here));
  return { d, comes: comesAt(d, call, results, [], asHeard(row, to).madeAtMs, endMs) };
}

export interface CallBody extends SaysCopy {
  answer?: unknown;
  at?: unknown;
  /** When the thumb came down, by the server's clock carried on (src/lib/outbox.ts). */
  tapped?: unknown;
  /** It hadn't closed where you were, and the server can't have heard: your clock had stopped (paused, an ad break) or been set, with no signal. */
  stopped?: unknown;
  before?: unknown;
  said?: unknown;
  end?: unknown;
  carry?: unknown;
  uncarry?: unknown;
  letGo?: unknown;
}

/** When a call's outcome had been shown to somebody whose clock has been further than it is now: scored or said by the time they were there, at a
 *  moment they'd got to. Null when it hadn't: they know nothing of it, and it's theirs to answer. */
async function shownBy(row: CallRow, been: readonly Been[], seasonId: string, n: number, couch: string | null, me: string, to: Reader | null, mate: unknown): Promise<number | null> {
  const call = asCall(row);
  const [results, { rows: said }, end] = await Promise.all([
    resultsFor(seasonId, n, couch, me, to, mate),
    pool.query<SaidRow>("SELECT * FROM show_call_said WHERE call_id = $1", [row.id]),
    endOf(seasonId, n),
  ]);
  const [says, here] = [saysIn(said), saysHere(said, to)];
  const madeHere = asHeard(row, to).madeAtMs;
  let first: number | null = null;
  for (const b of been) {
    const byThen = <T extends { confirmedAt: number }>(xs: T[]) => xs.filter((x) => x.confirmedAt <= b.at);
    const then = { own: results.own.map((r) => ({ ...r, taps: byThen(r.taps) })), here: results.here.map((r) => ({ ...r, taps: byThen(r.taps) })) };
    const d = decisionOf(call, then.own, null, byThen(says), false, decideAt(end, b.to, false, then.here));
    const comes = comesAt(d, call, then, byThen(here), madeHere, end);
    const at = d.answer != null && comes != null ? beenBy([b], comes) : null;
    if (at != null) first = Math.min(first ?? Infinity, at);
  }
  return first;
}

/** Your call on it (or `answer: null` to take it back), the couch's say on its own question, or its maker ending it. */
export async function actOnCall(user: SessionUser, seasonId: string, couchId: string | null, nIn: unknown, callId: string, body: CallBody, now = new Date()): Promise<{ ok: true }> {
  const { n, couch, aired, airing, row } = await callFor(user, seasonId, couchId, nIn, callId, now);
  const tapped = tapOf(body.tapped, now.getTime());
  const ago = now.getTime() - (tapped ?? now.getTime());
  // At its minute on their own clock, as they were shown it.
  const to = airing && body.before !== true && body.at !== undefined && body.at !== null ? await readerOf(user.id, body, Math.min(msParam(body.at, "at"), aired), airing, ago) : null;
  const call = asHeard(row, to);
  // One whose words haven't reached them is answered as one that isn't there: its answers are words too.
  if (row.ask.form === "own" && row.made_by !== user.id) {
    const at = body.before === true || body.at === undefined || body.at === null ? null : Math.min(msParam(body.at, "at"), aired);
    if (!mayHear(call, { mine: false, seen: (await seenThrough(user.id, seasonId)) >= n, atMs: at })) throw new HttpError(404, "Call not found");
  }
  if (body.carry === true || body.letGo === true || body.uncarry === true) return carryOrLetGo(user, seasonId, n, couch, row, body, now);
  if (body.end === true) {
    if (row.made_by !== user.id) throw new HttpError(403, "Only its maker can end it");
    await pool.query("UPDATE show_calls SET ended_at = COALESCE(ended_at, now()) WHERE id = $1", [callId]);
    return { ok: true };
  }
  if (body.said !== undefined) {
    if (!saysOf(row.ask)) throw new HttpError(409, "Score it in Score it, or on the card's What happened?");
    const said = words(body.said, 80);
    if (!(row.ask.answers === "people" ? (await castAt(seasonId, n)).people : row.ask.options).includes(said)) throw new HttpError(400, "That isn't one of its answers");
    const at = Math.min(msParam(body.at, "at"), aired);
    if (at < sayFromMs(call)) throw new HttpError(409, call.ended ? "It hasn't come up where you are yet" : "It's still open: say what happened once it's closed");
    // The latest said counts (decisionOf): from when the thumb came down, so one that waited for a signal isn't the last word over what's been
    // said since.
    const kept = airing ? keptOf(body, at, airing, ago) : NOT_KNOWN;
    await pool.query(
      `INSERT INTO show_call_said (call_id, user_id, answer, at_ms, confirmed_at, copy_ms, aired_ms, late_ms) VALUES ($1, $2, $3, $4, to_timestamp($5::float8 / 1000), $6, $7, $8)
       ON CONFLICT (call_id, user_id) DO UPDATE SET answer = EXCLUDED.answer, at_ms = EXCLUDED.at_ms, confirmed_at = EXCLUDED.confirmed_at, copy_ms = EXCLUDED.copy_ms, aired_ms = EXCLUDED.aired_ms, late_ms = EXCLUDED.late_ms WHERE show_call_said.confirmed_at <= EXCLUDED.confirmed_at + interval '2 seconds'`,
      [callId, user.id, said, at, tapped ?? now.getTime(), kept.copy, kept.aired, kept.late]
    );
    return { ok: true };
  }
  // Your call: at your clock in the live view, or before you've started watching (`before`).
  const before = body.before === true;
  const at = before ? null : Math.min(msParam(body.at, "at"), aired);
  const begun = before ? (await progress(user.id, seasonId, n)).started : true;
  const mineOn = async (db: { query: typeof pool.query }) => (await db.query<{ answer: string; at_ms: number | null; answered_at: Date; taken_back_at: Date | null }>("SELECT answer, at_ms, answered_at, taken_back_at FROM show_call_answers WHERE call_id = $1 AND who = $2", [callId, user.id])).rows[0] ?? null;
  const newer = (x: Awaited<ReturnType<typeof mineOn>>) => at != null && !!x && older(tapped, msOf(x.taken_back_at ?? x.answered_at));
  const had = await mineOn(pool);
  // Said again, its first answer lost on the way (docs/PLAN-lost-signal.md): it's in already, whatever's happened to the call since. Or a newer one
  // of theirs is, from another phone.
  if (at != null) {
    const again = body.answer === null ? !had || had.taken_back_at != null : !!had && had.taken_back_at == null && had.answer === words(body.answer, 80) && Math.abs(Number(had.at_ms) - at) <= AHEAD_SLACK_MS;
    if (again || newer(had)) return { ok: true };
  }
  // Said late (docs/PLAN-lost-signal.md): their word for where they were counts for five minutes after the call closed on their own clock, if
  // nothing of theirs was heard from as it did; and one they'd been shown the outcome of stays closed, wherever they've set it since. Watching
  // privately, or on no couch, there's nobody it could matter to.
  const kept = at != null && couch && row.couch_id ? await clockOf(user.id, seasonId, n) : undefined;
  const further = kept && kept.clock.at < closesAtMs(call) ? kept.clock.been.filter((b) => b.to > kept.clock.at) : [];
  const shown = further.length ? await shownBy(row, further, seasonId, n, couch, user.id, to, body.mate) : null;
  /** How it comes in, with this many of theirs late tonight already. */
  const came = (lates: number) => {
    if (kept === undefined) return "open" as const;
    const c = cameIn({ closed: closedOn(kept?.clock ?? null, closesAtMs(call), shown), tapped, heard: kept?.heard ?? 0, now: now.getTime(), lates, stopped: body.stopped === true });
    if (c !== "open" && c !== "late") throw new HttpError(409, lateWords(c));
    return c;
  };
  came(0);
  /** Nobody's clock: no phone of theirs has ever said it's on this episode, so where they say they were is all there is. */
  const unheard = kept === null;
  if (openFor(call, { atMs: at, started: begun }) !== "open") throw new HttpError(409, before ? "You've started watching: it's closed for you" : "It's closed at your point");
  // Decided at your point (someone scored it before your clock): closed, so nobody calls what they've seen.
  if (at != null && !saysOf(row.ask)) {
    const { d, comes } = await decidedFor(row, seasonId, n, couch, user.id, to, at, body.mate);
    // (From a phone that's never been heard from here, once it's decided at all: every real one says where it is as it starts.)
    if (d.answer && (unheard || (comes != null && at >= comes))) throw new HttpError(409, "It's been decided at your point");
  }
  if (unheard && saysOf(row.ask) && (await pool.query("SELECT 1 FROM show_call_said WHERE call_id = $1 LIMIT 1", [callId])).rows.length) throw new HttpError(409, "It's been decided at your point");
  const answer = body.answer === null ? null : words(body.answer, 80);
  const options = row.ask.answers === "people" ? (await castAt(seasonId, n)).people : row.ask.options;
  if (answer !== null && !options.includes(answer)) throw new HttpError(400, "That isn't one of its answers");
  await tx(async (db) => {
    // One at a time, so two at once can't both be the eighth.
    await db.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`late:${user.id}:${seasonId}:${n}`]);
    const { rows: lates } = await db.query("SELECT count(*)::int AS n FROM show_call_answers a JOIN show_calls c ON c.id = a.call_id WHERE a.user_id = $1 AND c.season_id = $2 AND c.episode = $3 AND a.late_at IS NOT NULL AND a.call_id <> $4", [user.id, seasonId, n, callId]);
    const late = came(lates[0].n) === "late";
    // Ended while this was on its way in: what happened can be said from that moment, so nothing's answered after it. (Held till this is in: an end waits its turn.)
    const { rows: still } = await db.query<{ ended_at: string | null }>("SELECT ended_at FROM show_calls WHERE id = $1 FOR SHARE", [callId]);
    if (!still.length) throw new HttpError(404, "Call not found");
    if (still[0].ended_at) throw new HttpError(409, before ? "It's closed" : "It's closed at your point");
    // (Looked at again: the other phone's may have come in since.)
    if (newer(await mineOn(db))) return;
    // When it was given, so the newer of two from two phones is known.
    const when = tapped ?? now.getTime();
    if (answer === null) await db.query("UPDATE show_call_answers SET taken_back_at = to_timestamp($3::float8 / 1000) WHERE call_id = $1 AND who = $2", [callId, user.id, when]);
    else
      await db.query(
        `INSERT INTO show_call_answers (call_id, who, user_id, answer, at_ms, late_at, answered_at) VALUES ($1, $2, $2, $3, $4, CASE WHEN $5 THEN now() END, to_timestamp($6::float8 / 1000))
         ON CONFLICT (call_id, who) DO UPDATE SET answer = EXCLUDED.answer, at_ms = EXCLUDED.at_ms, answered_at = EXCLUDED.answered_at, taken_back_at = NULL, late_at = EXCLUDED.late_at`,
        [callId, user.id, answer, at, late, when]
      );
  });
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
  const results = await resultsFor(seasonId, n, couch, user.id, null);
  const d = decisionOf(asCall(row), results.own, await researchOf(row, seasonId, n), [], await researchEarly(seasonId, n), decideAt(await endOf(seasonId, n), null, true));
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
