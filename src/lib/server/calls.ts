import { castOrder } from "@/lib/game/cast-order.js";
import StateLogic from "@/lib/game/state-logic.js";
import * as Seq from "@/lib/game/sequence/index.js";
import { callKeys, callQuestions, goneBefore, isRight, settleSays, verdictOf, type CallBook, type CallFace, type CallQuestion, type EpisodeFacts, type MadeCall, type Verdict } from "@/lib/game/calls";
import { poolCallOf, type GameCalls } from "@/lib/game/game-view";
import { episodesByPlayer } from "@/lib/game/game-plays";
import { pickWindow } from "@/lib/game/pool-view";
import type { LeagueState } from "@/lib/game/types";
import { rulebookFor } from "@/lib/game/formats/blocks/index.js";
import { momentsFor } from "@/lib/game/formats/rulebook-moments";
import { kindOf } from "@/lib/game/formats/rulebook-schema.js";
import type { RulebookBlocks } from "@/lib/game/formats/rulebook-schema";
import { publicMediaSrc } from "@/lib/game/selectors";
import { seasonRulebook } from "@db/rulebooks.js";
import { resolveFormat } from "@db/show-formats.js";
import { asKnown } from "./known-rules";
import { shared } from "./ask";
import { isUuid, type SessionUser } from "./auth-helpers";
import { toCome } from "./came-in";
import { askedMoments } from "./asked-calls";
import { requireCouch } from "./couches";
import { HttpError, pool } from "./db";
import { fnvUnit } from "@/lib/game/fnv.js";
import { isReturn } from "@/lib/game/stints.js";
import { EVERYTHING, seenThrough } from "./guard";
import { LEAGUE_SEASON_JOIN } from "./league-season";
import { latestAired, latestBegun, seasonSchedules, type SeasonSchedule } from "./schedule";
import { seasonHeaders, type SeasonHeader } from "./show-space";

// Call it (docs/PLAN-new-design.md step 12 part 2; migration 0129 episode_calls, episode_call_says):
//   GET  /api/seasons/[id]/calls/[n]?couch=   an episode's two calls (calls.ts callQuestions, from the season's rulebook), yours,
//        how many on the couch have called it; once it's aired and you've seen it, how each call stands and the couch's calls
//   POST /api/seasons/[id]/calls/[n]?couch=   { calls: { [question]: answer | null } } before it airs (null takes one back);
//        { said: { [question]: "yes" | "no" | null } } after you've seen it, for a call the couch settles (a talk show's)
// plus the tallies the season games read: a public pool's Who goes home? (callRights with only 'out') and Weekly Calls' table.
//
// A call is a person's (one per episode and question, whichever couch they're on), made from the next episode to air until it
// starts. Private until airtime: before then nobody else's call leaves the server, only how many have called it; after it,
// the couch's calls and how they did only reach someone who has seen the episode (guard.ts seenThrough), as everything about
// an episode does. Calling needs you to have seen the episode before it (its cast pick names who's still in), except on a talk
// show, whose calls say nothing about what's happened. Only what people share: someone else's call counts for a couch only
// while they follow the show openly (guard.ts visibleFollows), as a rating does. Graded from the season's accepted results
// (season_decisions) every read; nothing polls (docs/HOSTING.md).

export interface CallPerson {
  userId: string;
  name: string;
  calls: Record<string, string>;
  /** How many of their calls this episode were right. */
  right: number;
}

export interface CallSay {
  mine: "yes" | "no" | null;
  yes: number;
  no: number;
  settled: "yes" | "no" | null;
}

export interface EpisodeCalls {
  seasonId: string;
  episode: number;
  airAt: string | null;
  /** open: before it airs, yours to make; behind: see Episode `catchUp` first; closed: it's started (or the season has moved on). */
  status: "open" | "behind" | "closed";
  /** The episode to have seen: before calling (behind), or before seeing how the calls did (closed). */
  catchUp: number | null;
  questions: CallQuestion[];
  /** Your calls, by question. */
  mine: Record<string, string>;
  /** Once it's aired and you've seen it: how each call stands. */
  verdicts: Record<string, Verdict> | null;
  /** The couch's people who called it, you first: only once it's aired and you've seen it. */
  people: CallPerson[];
  /** How many on the couch (alone on it: everyone on Game Your Show) have called it: a count, nobody named. */
  called: number;
  /** A call the couch settles (a talk show's): what's been said, once you've seen it. */
  says: Record<string, CallSay> | null;
  /** The couch's calls (with someone else on it who shares the show), or just yours. */
  scope: "couch" | "solo";
  /** Nobody else on the couch shares the show: your own say settles a talk show's call. */
  alone: boolean;
  /** At your own pace (docs/PLAN-own-pace-games.md part 2): open for an episode that's aired, until you've seen it. */
  paced: boolean;
}

/** Someone who follows the call's season openly (guard.ts visibleFollows): a condition on `c`. */
export const OPEN = "EXISTS (SELECT 1 FROM show_follows f WHERE f.user_id = c.user_id AND f.season_id = c.season_id AND f.following AND NOT f.private)";

const QUESTION_RE = /^(out|m:[\w.-]{1,100})$/;

function episodeNumber(n: unknown): number {
  const e = Number(n);
  if (!Number.isInteger(e) || e < 1 || e > 1000) throw new HttpError(400, "Which episode?");
  return e;
}

/** The season's rulebook as its calls read it: its own, else its show's format read back as blocks. `told`: how far whoever it's for has got
 *  (known-rules.ts); Infinity where it only works something out. */
export async function seasonBook(seasonId: string, told: number): Promise<CallBook> {
  const own = await seasonRulebook(shared, seasonId);
  const row = own && (await asKnown(own, told, shared as never));
  if (row?.blocks) return { blocks: row.blocks as RulebookBlocks, aliases: row.aliases ?? null };
  const { rows } = await pool.query("SELECT s.format FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1", [seasonId]);
  const format = await resolveFormat(pool, rows[0]?.format ?? null);
  const rb = rulebookFor(format.id, format.data);
  return { blocks: rb.blocks as RulebookBlocks, aliases: rb.aliases ?? null };
}

/** The exit methods that mean winning (the winner leaves by winning, never by going home). */
function winnerMethods(book: CallBook): Set<string> {
  return new Set((book.blocks.waysOut ?? []).filter((w) => w.means === "winner").map((w) => book.aliases?.exits?.[w.id] ?? w.name));
}

interface SeasonCastRow {
  id: string;
  name: string;
  goesBy?: string;
  photo: string | null;
  /** The episode they come in at (came-in.ts), null from the start. */
  from: number | null;
}

async function castOf(seasonId: string): Promise<SeasonCastRow[]> {
  const { rows } = await pool.query(`SELECT id, name, goes_by, photo_url, shown_from FROM season_cast WHERE season_id = $1 ORDER BY ${castOrder()}`, [seasonId]);
  return rows.map((r) => ({ id: r.id as string, name: r.name as string, ...(r.goes_by ? { goesBy: r.goes_by as string } : {}), photo: publicMediaSrc(r.photo_url), from: r.shown_from as number | null }));
}

const norm = (s: string) => s.trim().toLowerCase();

/**
 * What the season's accepted results say of each episode through `through`: who went home (as season_cast ids, by name), and
 * once every result is in (an accepted moment, or someone's full answer covering it), which moments happened.
 */
export async function episodeFacts(seasonId: string, book: CallBook, through: number, cast?: SeasonCastRow[]): Promise<Map<number, EpisodeFacts>> {
  const upTo = Number.isFinite(through) ? through : 100000;
  const out = new Map<number, EpisodeFacts>();
  if (upTo < 1) return out;
  const [{ rows }, { rows: full }, people] = await Promise.all([
    pool.query(
      `SELECT episode_number AS n, kind, COALESCE(applied->>'castawayName', castaway_name) AS name, COALESCE(applied->>'method', method) AS method,
              COALESCE(applied->>'eventType', event_type) AS event, units
         FROM season_decisions
        WHERE season_id = $1 AND status = 'accepted' AND kind IN ('elimination', 'noexit', 'event') AND episode_number <= $2`,
      [seasonId, upTo]
    ),
    pool.query(
      `SELECT DISTINCT r.episode_number AS n FROM episode_research r JOIN show_seasons ss ON ss.show_id = r.show_id AND ss.season_number = r.season_number
        WHERE ss.id = $1 AND r.episode_number <= $2 AND r.source <> 'combined' AND r.withdrawn_at IS NULL
          AND r.covers IS NOT NULL AND NOT (r.covers ? 'only') AND jsonb_typeof(r.covers->'kinds') = 'null'`,
      [seasonId, upTo]
    ),
    cast ? Promise.resolve(cast) : castOf(seasonId),
  ]);
  const idOf = new Map(people.map((c) => [norm(c.name), c.id]));
  const wins = winnerMethods(book);
  const finals = new Set<number>(full.map((r) => r.n as number));
  // (One that stands in for another says that one happened too.)
  const idIn = (id: string) => (book.aliases as { events?: Record<string, string> } | null | undefined)?.events?.[id] ?? id;
  const instead = new Map(momentsFor(book.blocks).flatMap((m) => (m.instead ? [[idIn(m.id), idIn(m.instead)] as const] : [])));
  const byEp = new Map<number, { out: string[]; back: string[]; noexit: boolean; events: Set<string> }>();
  for (const r of rows) {
    const e = byEp.get(r.n) ?? { out: [], back: [], noexit: false, events: new Set<string>() };
    if (r.kind === "elimination" && !wins.has(r.method)) e.out.push(idOf.get(norm(r.name ?? "")) ?? `name:${r.name}`);
    if (r.kind === "noexit") e.noexit = true;
    if (r.kind === "event" && r.event && (r.units == null || Number(r.units) > 0)) {
      e.events.add(r.event);
      if (instead.has(r.event)) e.events.add(instead.get(r.event)!);
      finals.add(r.n);
      if (isReturn(r.event)) e.back.push(idOf.get(norm(r.name ?? "")) ?? `name:${r.name}`);
    }
    byEp.set(r.n, e);
  }
  for (const n of new Set([...byEp.keys(), ...finals])) {
    const e = byEp.get(n);
    const final = finals.has(n);
    out.set(n, {
      out: e && e.out.length ? e.out : e?.noexit || final ? [] : null,
      events: final ? (e?.events ?? new Set()) : null,
      ...(e?.back.length ? { back: e.back } : {}),
    });
  }
  return out;
}

/** Who's still in going into episode `n`: the season's cast, less who went home before it (and hasn't come back) and whoever only comes in then or later (a call naming them would say so). */
function stillInAt(cast: SeasonCastRow[], facts: Map<number, EpisodeFacts>, n: number): CallFace[] {
  const gone = goneBefore(facts, n);
  const later = new Set(toCome(cast, n - 1));
  return cast.filter((c) => !gone.has(c.id) && !later.has(c)).map((c) => ({ id: c.id, name: c.name, ...(c.goesBy ? { goesBy: c.goesBy } : {}), photo: c.photo }));
}

/** The next episode to air (calls are open for it), from the schedule: the first with an air time still to come. */
export function openEpisode(schedule: SeasonSchedule | undefined, now: Date): { number: number; airAt: string } | null {
  // (They close as it airs, or at midnight as the day begins for one with no hour: schedule.ts locksAt.)
  for (const ep of schedule?.episodes ?? []) if (ep.airAt && Date.parse(ep.locksAt ?? ep.airAt) > now.getTime()) return { number: ep.number, airAt: ep.locksAt ?? ep.airAt };
  return null;
}

/** A couch with someone else on it who shares the show is the calls' scope; else (solo, a couch of one) just you. */
export async function scopeOf(user: SessionUser, couchId: string | null): Promise<string | null> {
  if (!couchId) return null;
  await requireCouch(user, couchId);
  const { rows } = await pool.query("SELECT count(*)::int AS n FROM couch_members WHERE couch_id = $1", [couchId]);
  return rows[0].n > 1 ? couchId : null;
}

/** The couch's people who share a season (follow it openly), always yourself: a WHERE fragment on `c`, with $me and $couch. */
export const SHARED = (me: string, couch: string) => `(c.user_id = ${me} OR (c.user_id IN (SELECT user_id FROM couch_members WHERE couch_id = ${couch}) AND ${OPEN}))`;

export type SayRow = { user_id: string; episode: number; question: string; happened: boolean };

/**
 * What people said happened on a season's episodes ($1 the season, $2 the episodes), for a call or a bingo square the couch
 * settles (a talk show's): their says, and every square ticked on a bingo card (step 12 part 3) by someone who has seen that
 * episode, as their say that it happened (a say of their own on it wins). `scope`: a WHERE fragment on `c` (user_id, season_id).
 */
const SAYS = (scope: string) => `SELECT c.user_id, c.episode, c.question, c.happened FROM (
    SELECT user_id, season_id, episode, question, happened FROM episode_call_says WHERE season_id = $1 AND episode = ANY($2::int[])
    UNION ALL
    SELECT b.user_id, b.season_id, b.episode, b.squares->(m.square::int)->>'key', true
      FROM bingo_cards b JOIN bingo_marks m ON m.card_id = b.id
      JOIN show_follows sf ON sf.user_id = b.user_id AND sf.season_id = b.season_id AND sf.seen_through >= b.episode
     WHERE b.season_id = $1 AND b.episode = ANY($2::int[]) AND b.squares->(m.square::int)->>'key' <> 'free'
       AND NOT EXISTS (SELECT 1 FROM episode_call_says s WHERE s.user_id = b.user_id AND s.season_id = b.season_id AND s.episode = b.episode
                         AND s.question = b.squares->(m.square::int)->>'key')
  ) c WHERE ${scope}`;

/**
 * The says on these episodes that count for someone: a viewer's (the couch's people who share the show, and them; with no couch,
 * theirs), a couch's (its people who share the show), or just these people's own.
 */
export async function saysOn(seasonId: string, episodes: number[], who: { viewer: string; couch: string | null } | { couch: string } | { users: string[] }): Promise<SayRow[]> {
  if (!episodes.length) return [];
  const [scope, params] =
    "viewer" in who
      ? who.couch
        ? [SHARED("$3", "$4"), [who.viewer, who.couch]]
        : ["c.user_id = $3", [who.viewer]]
      : "users" in who
        ? ["c.user_id = ANY($3::text[])", [who.users]]
        : [`c.user_id IN (SELECT user_id FROM couch_members WHERE couch_id = $3) AND ${OPEN}`, [who.couch]];
  const { rows } = await pool.query(SAYS(scope), [seasonId, episodes, ...params]);
  return rows.map((r) => ({ user_id: r.user_id, episode: r.episode, question: r.question, happened: !!r.happened }));
}

/** A game scored outside its state (Weekly Calls, Weekly Bingo) is over once its season's last episode is within `through`. */
export function endedThrough(schedule: SeasonSchedule | undefined, through: number, end: number | null = null): boolean {
  // A game over a span (settings.endEpisode, docs/PLAN-sports-data.md step 6) is over at its own last episode.
  if (end !== null && through >= end) return true;
  return !!schedule?.episodeCount && through >= schedule.episodeCount;
}

/** How many on a couch, other than `userId`, share a season (follow it openly): with none, your own say settles a call. */
export async function othersSharing(couchId: string, seasonId: string, userId: string | null): Promise<number> {
  const { rows } = await pool.query(
    `SELECT count(*)::int AS n FROM couch_members m JOIN show_follows f ON f.user_id = m.user_id AND f.season_id = $2 AND f.following AND NOT f.private
      WHERE m.couch_id = $1 AND m.user_id IS DISTINCT FROM $3`,
    [couchId, seasonId, userId]
  );
  return rows[0].n as number;
}

interface Context {
  header: SeasonHeader;
  book: CallBook;
  talk: boolean;
  mark: number;
  airAt: string | null;
  aired: boolean;
  open: { number: number; airAt: string } | null;
  couch: string | null;
  /** Nobody else on the couch shares the show: your own say settles a talk show's call. */
  alone: boolean;
  cast: SeasonCastRow[];
  /** Watched at your own pace (docs/PLAN-own-pace-games.md part 2: every episode out, or a streaming drop): an aired episode's
   *  calls are open to whoever is on it (has seen the one before, not it), on the honour system, as bingo's ticks are; they close
   *  when you've seen it. */
  paced: boolean;
  /** You play a live game on this season at your own pace (docs/PLAN-own-pace-games.md, the Commissioner's switch) and this
   *  episode aired while you haven't watched it, nor has the next one: its calls are open to you as at your own pace. */
  late: boolean;
}

/**
 * Whether `userId` plays a game on this season at their own pace with episode `n`'s window open (StateLogic.GhostLogic.lateWindow,
 * read from the season's schedule here): `n` aired, `n + 1` hasn't, they've watched through `n - 1` only, in a game it's in. Someone catching up
 * (a game at your own pace, a late joiner) has the week they're on open however far the season's got (GhostLogic.catchUpWeek), till they start it.
 */
async function lateOn(userId: string, seasonId: string, n: number, mark: number, schedule: SeasonSchedule | undefined, now: Date): Promise<boolean> {
  if (mark !== n - 1) return false;
  // (By when they shut for everybody else: midnight as its day begins, where nobody has said its hour.)
  const at = (k: number) => ((e) => e?.locksAt ?? e?.airAt ?? null)(schedule?.episodes.find((e) => e.number === k));
  const aired = (k: number) => !!at(k) && Date.parse(at(k)!) <= now.getTime();
  if (!aired(n)) return false;
  const { rows } = await pool.query(
    `SELECT l.state, m.player_id FROM league_memberships m JOIN leagues l ON l.id = m.league_id ${LEAGUE_SEASON_JOIN}
      WHERE m.user_id = $1 AND ss.id = $2 AND l.deleted_at IS NULL AND m.player_id IS NOT NULL`,
    [userId, seasonId]
  );
  // A game they've locked in for (the episode-night strip's Lock in: GhostLogic.lockIn) is closed to them, as watching closes it.
  const G = StateLogic.GhostLogic;
  return rows.some((r) =>
    G.isCatchingUp(r.state, r.player_id)
      ? G.catchUpWeek(r.state, r.player_id, mark)?.episode === n
      : !aired(n + 1) && G.playsOwnPace(r.state, r.player_id) && StateLogic.inPlay(r.state, n) && G.lockedInFor(r.state, r.player_id, mark) !== n
  );
}

/** A season watched at your own pace: finished, every listed episode aired, or dropped all at once. */
export function pacedSeason(header: SeasonHeader, schedule: SeasonSchedule | undefined, now: Date): boolean {
  if (header.status === "completed" || header.release === "binge") return true;
  const eps = schedule?.episodes ?? [];
  return eps.length > 0 && eps.every((e) => !!e.airAt && Date.parse(e.airAt) <= now.getTime());
}

async function context(user: SessionUser, seasonId: string, couchId: string | null, n: number, now: Date): Promise<Context> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const header = (await seasonHeaders([seasonId])).get(seasonId);
  if (!header) throw new HttpError(404, "Season not found");
  if (!header.ready) throw new HttpError(409, `${header.show.name} isn't a game yet: Make it a game first`);
  const [schedule, seen, book, couch, cast] = await Promise.all([
    seasonSchedules([seasonId], now).then((m) => m.get(seasonId)),
    seenThrough(user.id, seasonId),
    seasonBook(seasonId, n - 1),
    scopeOf(user, couchId),
    castOf(seasonId),
  ]);
  const it = schedule?.episodes.find((e) => e.number === n);
  const airAt = it?.locksAt ?? it?.airAt ?? null;
  const aired = !!airAt && Date.parse(airAt) <= now.getTime();
  const open = openEpisode(schedule, now);
  if (!aired && (!open || open.number !== n)) throw new HttpError(409, open ? `Calls are open for Episode ${open.number}` : `Episode ${n} has no air time yet`);
  const alone = !couch || (await othersSharing(couch, seasonId, user.id)) === 0;
  const paced = pacedSeason(header, schedule, now);
  const mark = seen === EVERYTHING ? Number.POSITIVE_INFINITY : seen;
  const late = !paced && aired && (await lateOn(user.id, seasonId, n, mark, schedule, now));
  return { header, book, talk: kindOf(book.blocks) === "talk", mark, airAt, aired, open, couch, alone, cast, paced, late };
}

/** Calls for an aired episode you're on, at your own pace (a season watched that way, or you on a live game): open until you've
 *  seen it. */
const pacedOpen = (ctx: Context, n: number) => (ctx.paced || ctx.late) && ctx.aired && ctx.mark === n - 1;

/** One episode's calls, as this viewer may see them. */
export async function episodeCalls(user: SessionUser, seasonId: string, couchId: string | null, nIn: unknown, now = new Date()): Promise<EpisodeCalls> {
  const n = episodeNumber(nIn);
  const ctx = await context(user, seasonId, couchId, n, now);
  return readCalls(user, seasonId, n, ctx);
}

async function readCalls(user: SessionUser, seasonId: string, n: number, ctx: Context): Promise<EpisodeCalls> {
  const { book, talk, mark, aired, couch } = ctx;
  // Calling needs the episode before it seen (its cast pick says who's still in); seeing how it went needs the episode itself.
  // At your own pace an aired episode reads as if it airs tonight for whoever is on it (pacedOpen), and as behind before that.
  const onIt = pacedOpen(ctx, n);
  const behind = (!aired || ctx.paced) && !talk && mark < n - 1;
  const showsOut = onIt || (aired ? mark >= n : !behind);
  const facts = showsOut && !talk ? await episodeFacts(seasonId, book, aired && !onIt ? n : n - 1, ctx.cast) : new Map<number, EpisodeFacts>();
  // (What it asks about is written down the first time anybody's shown it: asked-calls.ts.)
  const asked = showsOut && !talk ? (await askedMoments(seasonId, [n]))?.get(n) : undefined;
  const questions = showsOut ? callQuestions(book, n, talk || !ctx.cast.length ? null : stillInAt(ctx.cast, facts, n), asked) : [];
  const [{ rows: mine }, { rows: count }] = await Promise.all([
    pool.query("SELECT question, answer FROM episode_calls WHERE user_id = $1 AND season_id = $2 AND episode = $3", [user.id, seasonId, n]),
    pool.query(
      `SELECT count(DISTINCT c.user_id)::int AS n FROM episode_calls c WHERE c.season_id = $1 AND c.episode = $2 AND ${couch ? SHARED("$3", "$4") : `(c.user_id = $3 OR ${OPEN})`}`,
      couch ? [seasonId, n, user.id, couch] : [seasonId, n, user.id]
    ),
  ]);
  const out: EpisodeCalls = {
    seasonId,
    episode: n,
    airAt: ctx.airAt,
    status: onIt ? "open" : behind ? "behind" : aired ? "closed" : "open",
    catchUp: behind ? n - 1 : aired && mark < n && !onIt ? n : null,
    questions,
    mine: Object.fromEntries(mine.map((r) => [r.question, r.answer])),
    verdicts: null,
    people: [],
    called: count[0].n,
    says: null,
    scope: couch ? "couch" : "solo",
    alone: ctx.alone,
    paced: onIt,
  };
  if (!aired || mark < n) return out;

  // It's aired and you've seen it: how each call stands, what the couch said happened, and the couch's calls.
  const saysBy = await saysFor(user.id, seasonId, couch, [n]);
  const settled = settledSays(saysBy, n, user.id, ctx.alone);
  out.says = talk ? Object.fromEntries(questions.filter((q) => q.by === "couch").map((q) => [q.key, settled.get(q.key) ?? { mine: null, yes: 0, no: 0, settled: null }])) : null;
  out.verdicts = Object.fromEntries(questions.map((q) => [q.key, verdictOf(q.key, q.by, facts.get(n) ?? null, settled.get(q.key)?.settled ?? null)]));
  if (couch) {
    const { rows } = await pool.query(
      `SELECT c.user_id, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS name, c.question, c.answer, max(c.updated_at) OVER (PARTITION BY c.user_id) AS at
         FROM episode_calls c JOIN "user" u ON u.id = c.user_id
        WHERE c.season_id = $1 AND c.episode = $2 AND ${SHARED("$3", "$4")}`,
      [seasonId, n, user.id, couch]
    );
    const people = new Map<string, CallPerson & { at: number }>();
    for (const r of rows) {
      const p = people.get(r.user_id) ?? { userId: r.user_id as string, name: r.name as string, calls: {} as Record<string, string>, right: 0, at: new Date(r.at).getTime() };
      p.calls[r.question] = r.answer;
      people.set(r.user_id, p);
    }
    for (const p of people.values()) {
      p.right = Object.entries(p.calls).filter(([k, a]) => {
        const v = out.verdicts?.[k];
        return v?.state === "known" && v.right.includes(a);
      }).length;
    }
    out.people = [...people.values()]
      .sort((a, b) => Number(b.userId === user.id) - Number(a.userId === user.id) || b.right - a.right || a.at - b.at)
      .map((p) => ({ userId: p.userId, name: p.name, calls: p.calls, right: p.right }));
  }
  return out;
}

/** Everyone's says on these episodes who counts for this viewer: the couch's people who share the show, and you (bingo ticks too). */
async function saysFor(userId: string, seasonId: string, couch: string | null, episodes: number[]) {
  return saysOn(seasonId, episodes, { viewer: userId, couch });
}

/** What's settled of an episode's says, by question: two on the couch agreeing, or (alone on the show) your own. */
export function settledSays(says: SayRow[], n: number, me: string, alone: boolean): Map<string, CallSay> {
  const out = new Map<string, CallSay>();
  const here = says.filter((s) => s.episode === n);
  for (const key of new Set(here.map((s) => s.question))) {
    const list = here.filter((s) => s.question === key);
    const mine = list.find((s) => s.user_id === me);
    out.set(key, {
      mine: mine ? (mine.happened ? "yes" : "no") : null,
      yes: list.filter((s) => s.happened).length,
      no: list.filter((s) => !s.happened).length,
      settled: settleSays(alone ? (mine ? [mine.happened] : []) : list.map((s) => s.happened), alone),
    });
  }
  return out;
}

/** Make, change or take back your calls before the episode airs; or, once you've seen it, say what happened (a talk show's). */
export async function callEpisode(
  user: SessionUser,
  seasonId: string,
  couchId: string | null,
  nIn: unknown,
  body: { calls?: unknown; said?: unknown },
  now = new Date()
): Promise<EpisodeCalls> {
  const n = episodeNumber(nIn);
  const ctx = await context(user, seasonId, couchId, n, now);
  const isMap = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
  if (body.calls === undefined && body.said === undefined) throw new HttpError(400, "calls or said required");
  if (body.calls !== undefined) {
    if (!isMap(body.calls)) throw new HttpError(400, "calls must be { question: answer }");
    if (ctx.aired && !pacedOpen(ctx, n)) throw new HttpError(409, ctx.paced && ctx.mark >= n ? `You've seen Episode ${n}: its calls are closed` : `Calls for Episode ${n} closed when it started`);
    const now1 = await readCalls(user, seasonId, n, ctx);
    if (now1.status === "behind") throw new HttpError(403, `See Episode ${n - 1} first: its calls say who's still in`);
    for (const [key, answer] of Object.entries(body.calls)) {
      const q = now1.questions.find((x) => x.key === key);
      if (!q || !QUESTION_RE.test(key)) throw new HttpError(400, `"${key}" isn't one of Episode ${n}'s calls`);
      if (answer === null) {
        await pool.query("DELETE FROM episode_calls WHERE user_id = $1 AND season_id = $2 AND episode = $3 AND question = $4", [user.id, seasonId, n, key]);
        continue;
      }
      if (typeof answer !== "string" || !q.options.some((o) => o.key === answer)) {
        throw new HttpError(400, q.kind === "cast" ? "Call someone still in" : "Yes or no");
      }
      await pool.query(
        `INSERT INTO episode_calls (user_id, season_id, episode, question, answer) VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (user_id, season_id, episode, question) DO UPDATE SET answer = EXCLUDED.answer, updated_at = now()`,
        [user.id, seasonId, n, key, answer]
      );
    }
  }
  if (body.said !== undefined) {
    if (!isMap(body.said)) throw new HttpError(400, "said must be { question: yes | no }");
    if (!ctx.aired || ctx.mark < n) throw new HttpError(403, `See Episode ${n} first`);
    const qs = callQuestions(ctx.book, n, null);
    for (const [key, said] of Object.entries(body.said)) {
      const q = qs.find((x) => x.key === key);
      if (!q || q.by !== "couch") throw new HttpError(400, `"${key}" isn't something the couch says`);
      if (said === null) {
        await pool.query("DELETE FROM episode_call_says WHERE user_id = $1 AND season_id = $2 AND episode = $3 AND question = $4", [user.id, seasonId, n, key]);
        continue;
      }
      if (said !== "yes" && said !== "no") throw new HttpError(400, "Yes or no");
      await pool.query(
        `INSERT INTO episode_call_says (user_id, season_id, episode, question, happened) VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (user_id, season_id, episode, question) DO UPDATE SET happened = EXCLUDED.happened, updated_at = now()`,
        [user.id, seasonId, n, key, said === "yes"]
      );
    }
  }
  return readCalls(user, seasonId, n, ctx);
}

// ---------- what the season games read ----------

/**
 * How many calls each of these people got right on a season, from episode `from` through `through` (a viewer's mark), as the
 * season's results (or, a talk show's, the couch's says: `couchId`'s people who share the show) settle them. `only`: some
 * questions ('out' for a public pool's Who goes home?). `byEpisode`: each episode's too (step A12 part 4a of
 * docs/PLAN-start-a-game-gpt.md: a stage's table at each episode). C2 part 3: each right call a line, counted by the scoring
 * sequence (Seq.tally).
 */
export async function callRights(
  seasonId: string,
  userIds: string[],
  opts: { from: number; through: number; couchId: string | null; only?: (key: string) => boolean; book?: CallBook; byEpisode?: Map<number, Map<string, number>>; bots?: { playerId: string; level: string | undefined }[] }
): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  const upTo = Number.isFinite(opts.through) ? opts.through : 100000;
  const bots = opts.bots ?? [];
  if ((!userIds.length && !bots.length) || upTo < Math.max(1, opts.from)) return out;
  const { rows } = userIds.length
    ? await pool.query("SELECT user_id, episode, question, answer FROM episode_calls WHERE season_id = $1 AND user_id = ANY($2::text[]) AND episode BETWEEN $3 AND $4", [
        seasonId,
        userIds,
        Math.max(1, opts.from),
        upTo,
      ])
    : { rows: [] as { user_id: string; episode: number; question: string; answer: string }[] };
  const calls: MadeCall[] = rows.map((r) => ({ userId: r.user_id, episode: r.episode, key: r.question, answer: r.answer }));
  const book = opts.book ?? (await seasonBook(seasonId, upTo));
  const talk = kindOf(book.blocks) === "talk";
  const factsAll = talk || !bots.length ? null : await episodeFacts(seasonId, book, upTo);
  // E1c: computer players' calls, guessed (the user, 2026-11-18: "calls are guesses so that could be essentially randomized"), the
  // same on every read: made up here as each episode is graded, by the seat (their tally's id), never stored.
  // (Bounded by the season's latest aired episode too: with no mark and no end, upTo is open-ended, and a talk show or a season with
  // no results yet has no facts to bound it, so it guessed up to episode 100,000 on every read. The branch review, 2026-11-19.)
  if (bots.length) calls.push(...(await botCalls(seasonId, book, bots, Math.max(1, opts.from), Math.min(upTo, latestEpisodeIn(factsAll, upTo), await latestAiredEpisode(seasonId)), factsAll)));
  if (!calls.length) return out;
  const episodes = [...new Set(calls.map((c) => c.episode))];
  const facts = talk ? new Map<number, EpisodeFacts>() : (factsAll ?? (await episodeFacts(seasonId, book, upTo)));
  // A talk show's calls are settled by what the couch says (its people who share the show); with no couch, by your own say.
  const said = new Map<string, "yes" | "no" | null>();
  if (talk) {
    const says = await saysOn(seasonId, episodes, opts.couchId ? { couch: opts.couchId } : { users: userIds });
    const alone = !opts.couchId || (await othersSharing(opts.couchId, seasonId, null)) <= 1;
    const at = (s: { user_id: string; episode: number; question: string }) => (opts.couchId ? `${s.episode}|${s.question}` : `${s.user_id}|${s.episode}|${s.question}`);
    for (const k of new Set(says.map(at))) said.set(k, settleSays(says.filter((s) => at(s) === k).map((s) => !!s.happened), alone));
  }
  const verdictFor = (c: MadeCall) =>
    verdictOf(c.key, talk && c.key.startsWith("m:") ? "couch" : "results", facts.get(c.episode) ?? null, said.get(opts.couchId ? `${c.episode}|${c.key}` : `${c.userId}|${c.episode}|${c.key}`) ?? null);
  // Each call against its own verdict (a talk show with no couch settles each person's by their own say).
  const right = calls.filter((c) => !(opts.only && !opts.only(c.key)) && isRight(verdictFor(c), c.answer));
  return Seq.tally(right.map((c) => ({ id: c.userId, episode: c.episode, n: 1 })), opts.byEpisode);
}

/** The season's latest episode that has aired (0 when none has): how far computer players' calls can go. */
async function latestAiredEpisode(seasonId: string): Promise<number> {
  const { rows } = await pool.query("SELECT max(number) AS n FROM season_episodes WHERE season_id = $1 AND air_at IS NOT NULL AND air_at <= now()", [seasonId]);
  return Number(rows[0]?.n) || 0;
}

/** The last episode facts reach (what's been graded so far), else `upTo`. */
function latestEpisodeIn(facts: Map<number, EpisodeFacts> | null, upTo: number): number {
  if (!facts || !facts.size) return upTo;
  return Math.min(upTo, Math.max(...facts.keys()));
}

/** A seat's guess, the same every time: FNV-1a over what it's a guess about, scaled to [0, 1) (fnv.js, the one copy). */
const guessOf = (text: string): number => fnvUnit(text);

/**
 * Computer players' calls (E1c), episode by episode from `from` through `to`: who goes home, someone still in before that episode
 * (the season's results so far), at random; each other call yes or no, a sharp player leaning to no (most things don't happen), a
 * casual one even. Deterministic by seat, episode and question, so they never change once graded.
 */
async function botCalls(seasonId: string, book: CallBook, bots: { playerId: string; level: string | undefined }[], from: number, to: number, facts: Map<number, EpisodeFacts> | null): Promise<MadeCall[]> {
  if (to < from) return [];
  const [cast, asked] = await Promise.all([castOf(seasonId), askedMoments(seasonId, Array.from({ length: to - from + 1 }, (_, i) => from + i))]);
  const out: MadeCall[] = [];
  for (let n = 1; n <= to; n++) {
    if (n >= from) {
      const keys = callKeys(book, n, cast.length > 0, asked?.get(n));
      const gone = facts ? goneBefore(facts, n) : null;
      const later = new Set(toCome(cast, n - 1));
      const still = cast.filter((c) => !gone?.has(c.id) && !later.has(c));
      for (const b of bots) {
        const lean = b.level === "sharp" ? 0.3 : b.level === "casual" ? 0.5 : 0.4;
        for (const key of keys) {
          const g = guessOf(`${b.playerId}|${n}|${key}`);
          const answer = key === "out" ? still[Math.floor(g * still.length)]?.id : g < lean ? "yes" : "no";
          if (answer) out.push({ userId: b.playerId, episode: n, key, answer });
        }
      }
    }
  }
  return out;
}

/** Your calls on the open episode (how many of its questions you've called, of how many), for a Weekly Calls move. */
export async function callsMade(userId: string, seasonId: string, now = new Date()): Promise<{ episode: number; airAt: string | null; made: number; of: number; late?: true } | null> {
  const [schedule, seen] = await Promise.all([seasonSchedules([seasonId], now).then((m) => m.get(seasonId)), seenThrough(userId, seasonId)]);
  // The episode that aired while you haven't watched it is the one to call first, until you do (readCalls' `late`); the next one's calls
  // ask for the one before it to be seen (its `behind`), so they aren't due before then: Home said they were (the due check, 2026-12-23).
  const mark = seen === EVERYTHING ? Number.POSITIVE_INFINITY : seen;
  const book = await seasonBook(seasonId, mark);
  const aired = latestBegun(schedule, now);
  // (Further back, only a game you're catching up in holds yours open: lateOn. A finished season's game at your own pace asked for none, all season.)
  const on = mark + 1;
  const late = on <= aired && (await lateOn(userId, seasonId, on, mark, schedule, now));
  const next = late ? null : openEpisode(schedule, now);
  if (next && kindOf(book.blocks) !== "talk" && mark < next.number - 1) return null;
  const open = late ? { number: on, airAt: null } : next;
  if (!open) return null;
  const cast = (await pool.query("SELECT 1 FROM season_cast WHERE season_id = $1 LIMIT 1", [seasonId])).rows.length > 0;
  const talk = kindOf(book.blocks) === "talk";
  const keys = callKeys(book, open.number, !talk && cast, talk ? undefined : (await askedMoments(seasonId, [open.number]))?.get(open.number));
  const { rows } = await pool.query("SELECT question FROM episode_calls WHERE user_id = $1 AND season_id = $2 AND episode = $3", [userId, seasonId, open.number]);
  return { episode: open.number, airAt: open.airAt, made: rows.filter((r) => keys.includes(r.question)).length, of: keys.length, ...(late ? { late } : {}) };
}

/** A season's cast by id, for mapping a league's castaways to the season's (a pool's Who goes home?). */
export async function seasonCastIds(seasonId: string): Promise<{ id: string; name: string }[]> {
  return (await castOf(seasonId)).map((c) => ({ id: c.id, name: c.name }));
}

/**
 * A game's calls as one viewer reads them (season-games.ts, couch-hub.ts): each player's right calls through `mark`, and your
 * move: a public pool's Who goes home? for its pick's episode (your Call it's 'out', as one of the pool's castaways), or Weekly
 * Calls' next show. Null for a game that reads no calls.
 */
export async function leagueCalls(o: {
  state: LeagueState;
  couchId: string | null;
  seasonId: string;
  playerId: string | null;
  userId: string;
  mark: number | null;
  userOf: (playerId: string) => string | null;
  book?: CallBook;
  now?: Date;
}): Promise<GameCalls | null> {
  // Step R1 part 2: Weekly Calls by its pieces (a game scored by the show's calls), never a league type.
  const calls = StateLogic.piecesOf(o.state).hasCalls;
  const pooled = StateLogic.pickEmCallsOn(o.state);
  if (!calls && !pooled) return null;
  const now = o.now ?? new Date();
  // A game over a span counts its own shows only (settings.endEpisode).
  const end = StateLogic.endEpisode(o.state);
  const through = Math.min(o.mark ?? Number.POSITIVE_INFINITY, end ?? Number.POSITIVE_INFINITY);
  const book = o.book ?? (await seasonBook(o.seasonId, through));
  const userIds = o.state.players.map((p) => o.userOf(p.id)).filter((id): id is string => !!id);
  // E1c: Weekly Calls' computer players call too (their tally is by seat); a pool's Who goes home? is a person's alone.
  const bots = calls && !pooled ? (o.state.players as (LeagueState["players"][number] & { botLevel?: string })[]).filter((p) => p.automated && !p.disabled).map((p) => ({ playerId: p.id, level: p.botLevel })) : [];
  const tallyOf = (p: string) => o.userOf(p) ?? (bots.some((b) => b.playerId === p) ? p : null);
  // A game waiting for its phase (step A3 of docs/PLAN-start-a-game-gpt.md) has no calls of its own yet: nothing counts, and
  // there's nothing to call for it.
  const start = StateLogic.startEpisode(o.state);
  // U1 step 2b: each episode's too, for the season grid (game-plays.ts).
  const byEpisode = new Map<number, Map<string, number>>();
  const rights =
    start === null
      ? new Map<string, number>()
      : await callRights(o.seasonId, userIds, { from: start, through, couchId: calls ? o.couchId : null, only: pooled ? (k) => k === "out" : undefined, book, byEpisode, bots });
  const right = (p: string) => rights.get(tallyOf(p) ?? "") ?? 0;
  if (pooled) {
    if (!o.playerId) return { right, move: null };
    const view = StateLogic.GhostLogic.viewFor(o.state, o.playerId, o.mark);
    const { ep } = pickWindow(view);
    let mine: string | null = null;
    if (ep) {
      const { rows } = await pool.query("SELECT answer FROM episode_calls WHERE user_id = $1 AND season_id = $2 AND episode = $3 AND question = 'out'", [
        o.userId,
        o.seasonId,
        ep.number,
      ]);
      if (rows[0]) {
        const cast = await castOf(o.seasonId);
        const called = cast.find((c) => c.id === rows[0].answer);
        mine = view.castaways.find((c) => c.seasonCastId === rows[0].answer || (!!called && norm(c.name) === norm(called.name)))?.id ?? null;
      }
    }
    return { right, move: poolCallOf(view, mine, right(o.playerId)) };
  }
  // Weekly Calls: through the latest show that's aired and you've seen; your move is the next show's calls; over once the season's
  // last show is within that (Noticed's "Weekly Calls never finishes").
  const [schedule, made] = await Promise.all([seasonSchedules([o.seasonId], now).then((m) => m.get(o.seasonId)), callsMade(o.userId, o.seasonId, now)]);
  const aired = latestAired(schedule, now);
  return {
    right,
    episodes: episodesByPlayer(o.state.players, tallyOf, byEpisode),
    through: Math.min(through, aired),
    ended: endedThrough(schedule, Math.min(through, aired), end),
    // Past a span's last show there's nothing left to call for this game.
    // Nor before the seat's own start: those calls count for nothing here.
    move: start !== null && made && (end === null || made.episode <= end) && !(made.late && o.playerId && made.episode < (StateLogic.GhostLogic.startFor(o.state, o.playerId) ?? start)) ? { epId: "", episode: made.episode, airsAt: made.airAt, open: true, call: null, available: [], made: made.made, of: made.of, right: o.playerId ? right(o.playerId) : 0 } : null,
  };
}

/** The season-cast id of one of a league's castaways (linked by seasonCastId, else by name): what a pool's call is stored as. */
export async function seasonCastIdOf(seasonId: string, castaway: { name: string; seasonCastId?: string | null }): Promise<string | null> {
  const cast = await castOf(seasonId);
  if (castaway.seasonCastId && cast.some((c) => c.id === castaway.seasonCastId)) return castaway.seasonCastId;
  return cast.find((c) => norm(c.name) === norm(castaway.name))?.id ?? null;
}

/**
 * Weekly Calls' move on the home (/api/me/home), beside actionItems' (whose league states don't hold calls): for each of your
 * Weekly Calls games, the next show's calls while you haven't made them all. Step R1 part 2: a game is Weekly Calls by its pieces
 * (`states`: each game's, as the home read them, a hash each), never by its stored type; a game whose state wasn't read has none.
 */
export function weeklyCallMoves(userId: string, games: CallGame[], states: Map<string, LeagueState>, now = new Date()): Promise<CallMove[]> {
  return callMoves(userId, games, (g) => {
    const state = states.get(g.leagueId);
    return !!state && hasCalls(state);
  }, now);
}

/** What the home's Weekly Calls moves read of a game's state: whether it's Weekly Calls (a card keeps this: cards.ts HomeList `calls`). */
export const hasCalls = (state: LeagueState): boolean => !!StateLogic.piecesOf(state).hasCalls;

type CallGame = { leagueId: string; name: string; seasonId: string | null; archived?: boolean; span?: { from: number; to: number } | null };
type CallMove = { kind: "calls"; text: string; href: string; leagueId: string; leagueName: string; episode: number; deadline: string | null; late?: true; who: "you" };

/** The home's Weekly Calls moves, given whether each game is Weekly Calls (`calls`: read from its state above, or from its card:
 *  home-cards.ts), so both reads make them one way (BACKLOG 506). */
export async function callMoves<G extends CallGame>(userId: string, games: G[], calls: (g: G) => boolean, now = new Date()): Promise<CallMove[]> {
  const out = [];
  for (const g of games) {
    if (!calls(g) || !g.seasonId || g.archived) continue;
    const made = await callsMade(userId, g.seasonId, now).catch(() => null);
    if (!made || !made.of || made.made >= made.of) continue;
    // A game over a span asks for no calls past its last show.
    if (g.span && made.episode > g.span.to) continue;
    out.push({
      kind: "calls" as const,
      // (An episode you're watching late, or years late, is no week's.)
      text: made.of - made.made === 1 && made.made ? "Make your last call" : `Make ${made.late ? "your" : "this week's"} ${made.of === 1 ? "call" : `${made.of === 2 ? "two" : made.of} calls`}`,
      href: `/show/${g.seasonId}/tonight`,
      leagueId: g.leagueId,
      leagueName: g.name,
      episode: made.episode,
      deadline: made.airAt,
      ...(made.late ? { late: true as const } : {}),
      who: "you" as const,
    });
  }
  return out;
}
