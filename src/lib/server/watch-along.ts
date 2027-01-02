import { dayOnly, seenFrom } from "@/lib/game/day-only";
import { placeFor, type Where } from "@/lib/game/two-copies";
import {
  LATE_MS,
  liveAt,
  MAX_RUNTIME_MS,
  mayWatch,
  type Dropped,
  type LeftAt,
  type Watcher,
  othersThrough,
  START_EARLY_MS,
  TEXT_MAX,
  TOGETHER_CHANGES,
  watchEpisode,
  cleanText,
  type Gif,
  type ReactionKind,
  type TogetherChange,
  type WatchMode,
} from "@/lib/game/watch-along";
import { isUuid, type SessionUser } from "./auth-helpers";
import { requireCouch } from "./couches";
import { HttpError, pool } from "./db";
import { gifFrom, type GifSource } from "./gifs";
import { EVERYTHING, keepsTo, seenThrough } from "./guard";
import { liveGames, type LiveGames } from "./live-games";
import { liveResultsRead, liveResultsVersion, type LiveSeen, type LiveView } from "./live-results";
import { lookAgain, type HeldBy } from "@/lib/game/said";
import { firstAfter, roomVersion, signTicket, type NightNext, type NightStart } from "./night";
import { inNight, nightHeld, nightLines, type NightRow } from "./said";
import { sayOnce, takeBackSent } from "./said-once";
import { sayOut, seasonFor } from "./said-out";
import { DEFAULT_RUNTIME_MIN, latestAired, latestBegun, seasonSchedules, upNext, type SeasonSchedule } from "./schedule";
import { seasonHeaders, type SeasonHeader } from "./show-space";
import { planById, inPlan, type PlanHow, type WatchPlan } from "./watch-plans";
import { tapOf } from "@/lib/sports/late";
import { keptOf, stampOf, whereOf, type Airing, type SaysCopy } from "./whose-copy";
import {
  asWatcher,
  beatOwnSession,
  beatTogether,
  joinTogether,
  leaveOwnSession,
  leaveTogether,
  moveTogether,
  togetherLook,
  togetherOf,
  togetherVersion,
  watchersOn,
  whoIsOn,
  writeOwnSession,
  type TogetherRow,
} from "./watch-sessions";

// Watch along (docs/PLAN-new-design.md step 13 part 1; what's said is a line with a minute, said-write.ts; the pure rules are watch-along.ts):
//   GET    /api/seasons/[id]/watch?couch=                 Tonight's card: which episode you'd watch along, and who on the couch
//          left something on it (never how much, nor what)
//   GET    /api/seasons/[id]/watch/[n]?couch=&at=&since=&open=1
//          what's been said on episode n between two moments: the couch's reactions from just after `since` through 30 s
//          before `at` (where your clock is, in ms), and your own through `at`; with `open`, also the pins (the moments of the
//          comments and GIFs you've passed)
//   POST   /api/seasons/[id]/watch/[n]?couch=             { at, kind, text?, gif? } say something at a moment
//   DELETE /api/seasons/[id]/watch/[n]/[reactionId]       take back something you said
//   POST   /api/seasons/[id]/watch/[n]/session?couch=     { at, mode, running, ad } your watch along's clock, when it starts, pauses
//          or moves; { beat: true } it's still open (paused); { at, leave: true } closed (step 13 part 2, watch-sessions.ts)
//
// Spoiler-safe on the server (said.ts reads what's been said, and hands on only what may reach you): you watch along an episode you've seen or your next one (guard.ts seenThrough), once it's aired
// (the next to air opens as "soon", with nothing in it); the couch's reactions reach you only once your clock is 30 s past their
// moment (never early, and never past what has aired since its airtime), from people on the couch who follow the show openly
// and share My watch along reactions (guard.ts sharesSql, step 15 part 3: a private watcher's stay theirs), said to this couch.
// Watching together, what the people in the session say in it reaches the rest of them whatever that switch says (they're in
// the room, as being in it shows them: When I'm watching doesn't change that either). Alone (no couch, or a couch of one) it's just
// yours. A reaction is a moment of an episode, so it says what that person was watching, as a rating says they've seen it. The
// screen polls the read while its clock runs (docs/HOSTING.md), so a season's air times are kept a little while per server.
//
// Who's on now (step 13 part 2): the card, the read and a session write each carry `now`, the rest of the couch's open watch alongs
// (the card's on the season, the read's on its episode): who, which episode, where their clock is and how it runs. As reactions are
// heard, only from people on the couch who follow the show openly, and only on the couch they opened it on (watch-sessions.ts); the
// poll (`beat`) is the running watch along's heartbeat. It says how far someone is, never what happens.
//
// Watching together (step 13 part 3): a planned night's watch along is one clock for everyone in it (watch-sessions.ts):
//   GET  /api/seasons/[id]/watch/[n]/together?couch=&plan=&v=&beat=1   the night's session: just its version when `v` is still it
//        (the open watch along asks every few seconds), else who's in it, its clock and its last change ("riley paused for everyone")
//   POST /api/seasons/[id]/watch/[n]/together?couch=   { plan, join: true } open it (making it if nobody has: the live airing's
//        clock, or a shared start waiting for someone to start it), which says you're in and leaves your own; { id, change, at, mode,
//        running, ad } anyone in it starts it ("3, 2, 1"), pauses, moves or starts an ad break for everyone; { id, beat: true };
//        { id, leave: true }
// and the read's `together=<id>&sv=<version>`: while it runs the one poll carries the session's version too, and what the people in
// it say while in it reaches the rest of them as they reach that moment (the same clock: no 30 s wait), everyone else's as before.
// A together session is on the plan's couch only, for whoever there may watch that episode along (mayWatch); who's in it is shown
// to the couch's people who open it (joining shows you there, as saying I'm in does), and on now to the couch as part 2 has it.

export interface WatchFace {
  userId: string;
  name: string;
}

export interface Reaction {
  id: string;
  runtimeMs: number;
  userId: string;
  name: string;
  mine: boolean;
  kind: ReactionKind;
  text: string | null;
  gif: Gif | null;
  /** Yours, said to nobody (watching by yourself), among what the couch says: nobody else has it. */
  alone?: true;
}

export type WatchStatus = "aired" | "live" | "soon";

export interface WatchCard {
  seasonId: string;
  /** The episode you'd watch along (your next, or the next to air when you're caught up); null when there's none. */
  episode: number | null;
  status: WatchStatus | null;
  airAt: string | null;
  runtimeMin: number;
  /** How long it is without its ads, where the listing says that. */
  showMin?: number;
  /** Who on the couch has said something on it: names, as it may be told (lib/game/said.ts), and never how much. */
  left: HeldBy;
  /** Who else on the couch has a watch along of this season open right now (any episode), and where their clock is. */
  now: Watcher[];
}

export interface WatchRead {
  seasonId: string;
  episode: number;
  status: WatchStatus;
  airAt: string | null;
  runtimeMin: number;
  showMin?: number;
  /** Where your clock was read at (ms), and how far into the episode the couch's reactions were sent (-1: none yet). */
  at: number;
  through: number;
  /** The server's time as it read them (ms), to send back as `heard`. */
  asOf: number;
  reactions: Reaction[];
  /** With `open`: the moments of the comments and GIFs you've passed (the couch's through `through`, yours through `at`). */
  pins: number[] | null;
  /** couch: the couch's people's reactions come too; solo: on no couch or a couch of one, just yours. */
  scope: "couch" | "solo";
  you: { following: boolean; private: boolean; seen: boolean };
  gifs: boolean;
  /** Who else on the couch is watching this episode along right now, and where their clock is (read at `at`'s moment); and who's dropped
   *  off it. */
  now: Watcher[];
  gone?: Dropped[];
  /** Left it longer ago than that, and not come back. */
  away?: LeftAt[];
  /** With `together`: your together session's version, and the session when it's moved on from `sv` (step 13 part 3). */
  together?: { version: number | null; state: Together | null };
  /**
   * With `rv` (the version of them it has; empty: none yet): community scoring's results that reach you now (live-results.ts),
   * the couch's and yours, covered until opened; null while `rv` still holds. `rv`: their version now, to send back.
   */
  results?: LiveSeen[] | null;
  rv?: string;
  /** With the results: your games on the couch as a draft of tonight from them (live-games.ts), and your points from each. */
  games?: LiveGames | null;
  /** The night's ask (night.ts, PLAN-settle-once step 4a): a ticket and the room's version as this read saw it; none while it's off. */
  night?: NightStart;
  /** When this read's answer next changes with nothing written (night.ts): what's already said reaching you, scoring's moments. Only once
   *  that's near (said.ts lookAgain): further off, it would say when something's said. */
  next?: NightNext;
}

/** Someone on the couch watching along right now, for the hub's On now (any of the couch's shows). */
export interface OnNow extends Watcher {
  seasonId: string;
  header: SeasonHeader;
  /** Their episode is on air right now (the live airing). */
  live: boolean;
}

export interface SessionWrite {
  /** Your watch along's session (null alone: nobody else would see it, so nothing's kept). */
  session: { id: string; version: number } | null;
  now: Watcher[];
  gone?: Dropped[];
  /** Left it longer ago than that, and not come back. */
  away?: LeftAt[];
}

/** A planned night's together session as its people see it (step 13 part 3). */
export interface Together {
  id: string;
  planId: string;
  version: number;
  /** The plan's: the live airing, or a shared start; and when (the live airing's time as the schedule has it now). */
  how: PlanHow;
  startsAt: string;
  mode: WatchMode;
  /** Its clock where it is now (ms); while a "3, 2, 1" counts, where it starts, `startsInMs` from now. */
  at: number;
  running: boolean;
  ad: boolean;
  startsInMs: number;
  /** Someone has started it (a shared start waits for a tap; the live airing starts as it's opened). */
  started: boolean;
  /** Who last did what to the clock (by null: it stopped when everyone left). */
  change: { what: TogetherChange; by: string | null; userId: string | null; at: string } | null;
  /** Who's opened it, first in first, and whether they're here now. */
  people: { userId: string; name: string; here: boolean }[];
  /** You're in it (opened and not left). */
  you: boolean;
  /** Bingo squares its people have ticked since it began. */
  ticks: number;
}

/** The night's session: its version, and the session itself when it's moved on from the version you have (or you asked without one). */
export interface TogetherAnswer {
  version: number | null;
  together: Together | null;
  /** The night itself (with the session, or before anyone's opened it): how, when, and who's said they're in. */
  night: { how: PlanHow; startsAt: string; in: { userId: string; name: string }[] } | null;
  /** Who else on the couch is watching the episode along now (with the session, when it's sent). */
  now: Watcher[] | null;
  gone?: Dropped[];
  /** Left it longer ago than that, and not come back. */
  away?: LeftAt[];
}

/** At most this many a read, and on an episode from one person. */
const READ_MAX = 300;
const HEARD_OVER_MS = 5000;
const PINS_MAX = 600;
const PER_EPISODE_MAX = 1500;
/** Quick taps are fine, a flood isn't: this many in ten seconds. */
const BURST_MAX = 12;
/** A moment can't be said before it's aired: this much slack for a clock a little ahead. */
const AHEAD_SLACK_MS = 5000;

function episodeNumber(n: unknown): number {
  const e = Number(n);
  if (!Number.isInteger(e) || e < 1 || e > 1000) throw new HttpError(400, "Which episode?");
  return e;
}

function msParam(v: unknown, name: string): number {
  const ms = Number(v);
  if (!Number.isFinite(ms) || ms < 0 || ms > MAX_RUNTIME_MS) throw new HttpError(400, `${name} must be a moment of the episode, in ms`);
  return Math.floor(ms);
}

// A season's air times change only when research or an admin moves them: the poll reads them from here for half a minute
// (each watch along's first read and every write ask again, and keep what they read).
const SCHEDULE_TTL_MS = 30_000;
const kept = new Map<string, { at: number; schedule: SeasonSchedule }>();

async function scheduleOf(seasonId: string, fresh: boolean): Promise<SeasonSchedule> {
  const have = kept.get(seasonId);
  if (!fresh && have && Date.now() - have.at < SCHEDULE_TTL_MS) return have.schedule;
  const schedule = (await seasonSchedules([seasonId])).get(seasonId);
  if (!schedule) throw new HttpError(404, "Season not found");
  kept.set(seasonId, { at: Date.now(), schedule });
  if (kept.size > 500) kept.delete(kept.keys().next().value as string);
  return schedule;
}

interface Context {
  schedule: SeasonSchedule;
  mark: number;
  latest: number;
  /** The latest that may be watched along: that, or one whose day has begun where nobody has said its hour (whoever has it on knows it's out). */
  open: number;
  next: number | null;
  live: number | null;
  /** The couch said to (validated), and whether its other people's reactions come (a couch of one: no). */
  couch: string | null;
  others: boolean;
  /** On the couch (not a site admin looking in): who's on now is only for its own people. */
  member: boolean;
}

async function context(user: SessionUser, seasonId: string, couchId: string | null, now: Date, fresh: boolean): Promise<Context> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const [listed, seen, couch] = await Promise.all([scheduleOf(seasonId, fresh), seenThrough(user.id, seasonId), couchOf(user, couchId)]);
  const schedule = (await seasonFor(user.id, seasonId, listed, seen, now))!;
  const up = upNext(schedule, now);
  const next = schedule.episodes.find((e) => e.airAt && Date.parse(e.airAt) > now.getTime())?.number ?? null;
  return {
    schedule,
    mark: seen === EVERYTHING ? Number.POSITIVE_INFINITY : seen,
    latest: latestAired(schedule, now),
    open: latestBegun(schedule, now),
    next,
    live: up?.live ? up.number : null,
    couch: couch.id,
    others: couch.others,
    member: couch.member,
  };
}

async function couchOf(user: SessionUser, couchId: string | null): Promise<{ id: string | null; others: boolean; member: boolean }> {
  if (!couchId) return { id: null, others: false, member: false };
  const role = await requireCouch(user, couchId);
  const { rows } = await pool.query("SELECT count(*)::int AS n FROM couch_members WHERE couch_id = $1", [couchId]);
  return { id: couchId, others: rows[0].n > 1, member: role !== "viewer" };
}

/**
 * May this person score episode n live on this couch (community scoring, live-results-write.ts): the same checks as saying
 * something (it's aired, it's theirs to watch), with the couch said to and how much of the episode has aired (ms).
 */
export async function watchAccess(user: SessionUser, seasonId: string, couchId: string | null, nIn: unknown, now = new Date()): Promise<{ n: number; couch: string | null; aired: number; airing: Airing }> {
  const { n, couch, aired, airing } = await nightAccess(user, seasonId, couchId, nIn, now);
  if (aired === null) throw new HttpError(409, `Episode ${n} hasn't aired yet`);
  return { n, couch, aired, airing };
}
/** The same, for what can be made before it airs (take a sip's cards: sip.ts): `aired` null till it does. */
export async function nightAccess(user: SessionUser, seasonId: string, couchId: string | null, nIn: unknown, now = new Date()): Promise<{ n: number; couch: string | null; aired: number | null; airing: Airing }> {
  const n = episodeNumber(nIn);
  const ctx = await context(user, seasonId, couchId, now, true);
  const may = mayWatch(n, { mark: ctx.mark, latestAired: ctx.open, next: ctx.next, live: ctx.live });
  if (!may.ok) throw new HttpError(may.status, may.error);
  const airing = airingOf(ctx.schedule, n, now);
  return { n, couch: ctx.couch, aired: may.status === "soon" ? null : airing.aired, airing };
}

/** Who else on the couch is on this episode right now, who's dropped off it, and who's away, as this viewer may be told. */
const onWith = async (user: SessionUser, seasonId: string, ctx: Context, episode: number): ReturnType<typeof whoIsOn> =>
  !ctx.couch || !ctx.others || !ctx.member ? { now: [], gone: [], away: [] } : whoIsOn(user.id, ctx.couch, { seasonId, episode });

/** Who else on the couch is watching along right now (on the season, or one episode of it), as this viewer may be told. */
async function nowOn(user: SessionUser, seasonId: string, ctx: Context, episode?: number): Promise<Watcher[]> {
  if (!ctx.couch || !ctx.others || !ctx.member) return [];
  return (await watchersOn(user.id, ctx.couch, { seasonId, episode })).map(asWatcher);
}

const runtimeOf = (schedule: SeasonSchedule, n: number) => schedule.episodes.find((e) => e.number === n)?.runtimeMin ?? DEFAULT_RUNTIME_MIN;
/** How long it was on for, and how long it is by itself where that's known. */
const runsFor = (schedule: SeasonSchedule, n: number): { runtimeMin: number; showMin?: number } => {
  const showMin = schedule.episodes.find((e) => e.number === n)?.showMin;
  return { runtimeMin: runtimeOf(schedule, n), ...(showMin ? { showMin } : {}) };
};
const airAtOf = (schedule: SeasonSchedule, n: number) => schedule.episodes.find((e) => e.number === n)?.airAt ?? null;

/** How long ago episode n first aired, in ms (null before then); at the longest, where only its day is known: from as it began. */
function airedFor(schedule: SeasonSchedule, n: number, now: Date): number | null {
  const at = airAtOf(schedule, n);
  if (!at) return null;
  const ms = now.getTime() - seenFrom(Date.parse(at));
  return ms >= 0 ? ms : null;
}

const airingOf = (schedule: SeasonSchedule, n: number, now: Date): Airing => ({ aired: airedFor(schedule, n, now), slot: runtimeOf(schedule, n) * 60_000, dayOnly: !airAtOf(schedule, n) || dayOnly(Date.parse(airAtOf(schedule, n)!)) });

const NOBODY: HeldBy = { who: [], others: false, couch: false };

/** Tonight's card: the episode you'd watch along, and what the couch left on it. */
export async function watchCard(user: SessionUser, seasonId: string, couchId: string | null, now = new Date()): Promise<WatchCard> {
  const ctx = await context(user, seasonId, couchId, now, true);
  const first = watchEpisode({ mark: ctx.mark, latestAired: ctx.latest, next: ctx.next, live: ctx.live });
  // (One nobody has said the hour of can be started from the beginning of its day: whoever's opening it has it on.)
  const pick = first && first.status === "soon" && first.episode <= ctx.open ? { ...first, status: "aired" as const } : first;
  const [watching, left] = await Promise.all([
    nowOn(user, seasonId, ctx),
    !pick || pick.status === "soon" || !ctx.couch || !ctx.others ? NOBODY : nightHeld(user.id, seasonId, pick.episode, ctx.couch),
  ]);
  if (!pick) return { seasonId, episode: null, status: null, airAt: null, runtimeMin: DEFAULT_RUNTIME_MIN, left, now: watching };
  return {
    seasonId,
    episode: pick.episode,
    status: pick.status,
    airAt: airAtOf(ctx.schedule, pick.episode),
    ...runsFor(ctx.schedule, pick.episode),
    left,
    now: watching,
  };
}

const asReaction = (r: NightRow, me: string): Reaction => ({
  id: r.id,
  runtimeMs: r.runtime_ms,
  userId: r.user_id,
  name: r.name,
  mine: r.user_id === me,
  kind: r.kind,
  text: r.text,
  gif: r.gif,
  ...(r.alone ? { alone: true as const } : {}),
});

/** What's been said on an episode between two moments, as this viewer may be sent it (above). */
export async function watchRead(
  user: SessionUser,
  seasonId: string,
  couchId: string | null,
  nIn: unknown,
  /** `games`: on no couch, the one whose games of yours come with it (just me: src/new/just-me.ts), which tells it nothing. */
  q: { at?: unknown; since?: unknown; heard?: unknown; open?: boolean; beat?: boolean; together?: string | null; sv?: unknown; rv?: string | null; games?: string | null } & SaysCopy,
  gifs: boolean,
  now = new Date()
): Promise<WatchRead> {
  const n = episodeNumber(nIn);
  const at = q.at === undefined || q.at === null || q.at === "" ? 0 : msParam(q.at, "at");
  // Exclusive: what's after `since` (-1, or nothing: from the start).
  const since = q.since === undefined || q.since === null || q.since === "" ? -1 : Number(q.since) === -1 ? -1 : msParam(q.since, "since");
  // Said at a moment you'd already passed when it was sent (a slow signal, a friend behind you), it isn't after `since`: it's what's come since
  // you last asked. A few seconds over, for one being written as you did; the phone knows what it has.
  const heard = since >= 0 && Number(q.heard) > 0 && Number.isFinite(Number(q.heard)) ? Number(q.heard) - HEARD_OVER_MS : null;
  // The night's version, read before anything it covers (night.ts): whatever's written after it moves it past what the phone has.
  const version = isUuid(seasonId) ? roomVersion(seasonId, couchId && isUuid(couchId) ? couchId : null) : null;
  const ctx = await context(user, seasonId, couchId, now, !!q.open);
  const may = mayWatch(n, { mark: ctx.mark, latestAired: ctx.open, next: ctx.next, live: ctx.live });
  if (!may.ok) throw new HttpError(may.status, may.error);
  // Watching together: the session must be this episode's on this couch, with you in it; else the read is your own watch along's.
  const mate = q.together ? await sessionYoureIn(user, q.together, seasonId, n, ctx) : null;
  // The running watch along's poll is its heartbeat (written now and then: watch-sessions.ts), then who else is on it.
  if (q.beat && ctx.couch) await (mate ? beatTogether(user.id, mate.id, false) : beatOwnSession(user.id, seasonId, n, ctx.couch, false));
  const where = whereOf(q, at, airingOf(ctx.schedule, n, now));
  const others = onWith(user, seasonId, ctx, n);
  const together = q.together ? togetherFor(user, mate, q.sv) : undefined;
  const aired = airedFor(ctx.schedule, n, now);
  const through = ctx.others ? othersThrough(at, aired) : -1;
  // Your own come back through where you are, without the wait (you said them); never past what's aired either.
  const mineThrough = aired === null ? -1 : Math.min(at, aired);
  const { rows: follow } = await pool.query("SELECT following, private FROM show_follows WHERE user_id = $1 AND season_id = $2", [user.id, seasonId]);
  const you = { following: !!follow[0]?.following, private: !!follow[0]?.private, seen: n <= ctx.mark };
  const ticket = signTicket({ u: user.id, c: ctx.couch, s: seasonId, n, w: !!ctx.couch && ctx.others && ctx.member });
  const night = ticket && version ? { ticket, v: await version } : undefined;
  const base = {
    seasonId,
    episode: n,
    status: may.status,
    airAt: airAtOf(ctx.schedule, n),
    ...runsFor(ctx.schedule, n),
    at,
    asOf: now.getTime(),
    scope: (ctx.others ? "couch" : "solo") as "couch" | "solo",
    you,
    gifs,
    ...(await others),
    ...(together ? { together: await together } : {}),
    ...(night ? { night } : {}),
  };
  const scoring = typeof q.rv === "string";
  if (mineThrough < 0) return { ...base, through: -1, reactions: [], pins: q.open ? [] : null, ...(scoring ? { results: [], rv: "", games: null } : {}), ...(night ? { next: { ms: null, wall: null } } : {}) };

  // Yours on this couch (or on none, alone), and the couch's people's; each through its own moment. Watching together, what the
  // session's people said in it (since it began, while they're in it) comes through your clock, as yours does: the same clock.
  const [said, results, scoredAhead] = await Promise.all([
    nightLines({ me: user.id, seasonId, episode: n, couch: ctx.couch, others: ctx.others, mark: ctx.mark, ms: mineThrough, session: mate?.id ?? null, since, heard, where }),
    // Community scoring, when the poll asks: what's been scored through your clock (the couch's 30 s behind it; your together
    // session's at once), or nothing new while the version it has holds.
    scoring ? scoredFor(user.id, seasonId, n, ctx.couch, { at: mineThrough, session: mate?.id ?? null, end: runtimeOf(ctx.schedule, n) * 60_000, where }, q.rv as string, ctx.couch ?? (q.games && isUuid(q.games) ? q.games : null)) : Promise.resolve(null),
    // The night's next moments (night.ts): only for a phone that asks the night, so only with a ticket.
    night && scoring ? scoredNext(seasonId, n, where) : Promise.resolve([]),
  ]);
  const end = runtimeOf(ctx.schedule, n) * 60_000;
  return {
    ...base,
    through,
    reactions: said.lines.slice(-READ_MAX).map((r) => asReaction(r, user.id)),
    pins: q.open ? said.minutes.slice(-PINS_MAX) : null,
    ...(results ?? {}),
    ...(night ? { next: { ms: lookAgain(firstAfter([said.next, ...scoredAhead, ...(scoring ? [end] : [])], mineThrough), mineThrough), wall: null } } : {}),
  };
}

/**
 * The moments on any clock at which community scoring's answer could change for someone on the episode: each tap's moment, and
 * LATE_MS after it (the couch's taps reach you then; once research is in, any couch's marks time its results: W6). Generous: an
 * extra moment costs the phone one read.
 */
async function scoredNext(seasonId: string, n: number, where: Where): Promise<number[]> {
  const { rows } = await pool.query<{ m: number; copy_ms: number | null; aired_ms: number | null; late_ms: number | null; show_ms: number | null }>(
    `SELECT DISTINCT t.runtime_ms AS m, t.copy_ms, t.aired_ms, t.late_ms, t.show_ms FROM live_results r JOIN live_result_taps t ON t.result_id = r.id
      WHERE r.season_id = $1 AND r.episode = $2 AND t.taken_back_at IS NULL`,
    [seasonId, n]
  );
  // (At its own minute for whoever made it, and at its minute on your clock for you.)
  return rows.flatMap((r) => [Number(r.m), Number(r.m) + LATE_MS, placeFor(stampOf(Number(r.m), r), where) + LATE_MS]);
}

/** Community scoring's part of the read: their version now, and the results only when it isn't the one the poll has; with your games on `on`, as they'd
 *  stand by them (live-games.ts: only those you play). */
async function scoredFor(userId: string, seasonId: string, n: number, couch: string | null, view: LiveView, had: string, on: string | null): Promise<{ results: LiveSeen[] | null; rv: string; games: LiveGames | null }> {
  const rv = await liveResultsVersion(userId, seasonId, n, couch, view);
  if (rv === had) return { rv, results: null, games: null };
  const results = await liveResultsRead(userId, seasonId, n, couch, view);
  return { rv, results, games: await liveGames(userId, seasonId, n, on, results) };
}

/** Say something at a moment of an episode you're watching along: a comment, a note or a GIF. */
export async function sayAt(
  user: SessionUser,
  seasonId: string,
  couchId: string | null,
  nIn: unknown,
  /** `key`: the phone's own for this line, the same however often it's sent (said-once.ts). */
  body: { at?: unknown; kind?: unknown; text?: unknown; gif?: unknown; key?: unknown; tapped?: unknown } & SaysCopy,
  src: GifSource | null,
  now = new Date()
): Promise<Reaction> {
  const n = episodeNumber(nIn);
  const at = msParam(body.at, "at");
  let text: string | null = null;
  let gif: Gif | null = null;
  const kind = body.kind;
  // A note (Score it, typed: a moment no game tracks, "Jelly cried") is said as a comment is; it never scores.
  if (kind === "text" || kind === "note") {
    text = cleanText(body.text);
    if (!text) throw new HttpError(400, "Say something");
    if (text.length > TEXT_MAX) throw new HttpError(400, `Keep it to ${TEXT_MAX} characters`);
  } else if (kind === "gif") {
    if (!src) throw new HttpError(409, "GIFs aren't on here");
    gif = gifFrom(src, body.gif);
    if (!gif) throw new HttpError(400, "That GIF isn't one of KLIPY's");
  } else {
    throw new HttpError(400, "kind must be text, note or gif");
  }
  const ctx = await context(user, seasonId, couchId, now, true);
  const may = mayWatch(n, { mark: ctx.mark, latestAired: ctx.open, next: ctx.next, live: ctx.live });
  if (!may.ok) throw new HttpError(may.status, may.error);
  const aired = airedFor(ctx.schedule, n, now);
  if (may.status === "soon" || aired === null) throw new HttpError(409, `Episode ${n} hasn't aired yet`);
  if (at > aired + AHEAD_SLACK_MS) throw new HttpError(409, "That moment hasn't aired yet");
  const { rows: counts } = await pool.query(
    `SELECT count(*) FILTER (WHERE created_at > now() - interval '10 seconds')::int AS burst, count(*)::int AS total
       FROM chat_messages WHERE user_id = $1 AND season_id = $2 AND episode = $3 AND ${inNight("chat_messages")}`,
    [user.id, seasonId, n]
  );
  if (counts[0].burst >= BURST_MAX) throw new HttpError(429, "Slow down a little");
  if (counts[0].total >= PER_EPISODE_MAX) throw new HttpError(409, "That's a lot for one episode");
  const { line } = await sayOnce({
    user: user as SessionUser & { username?: string | null },
    // "What you say stays yours": on no couch at all.
    couchId: ctx.couch && !(await keepsTo(user.id, seasonId)) ? ctx.couch : null,
    seasonId,
    saidIn: kind === "note" ? "note" : "watch",
    episode: n,
    atMs: Math.min(at, aired),
    kept: keptOf(body, Math.min(at, aired), airingOf(ctx.schedule, n, now), now.getTime() - (tapOf(body.tapped, now.getTime()) ?? now.getTime())),
    // A GIF's words are "GIF", as in Chat, for whatever reads only words.
    text: text ?? "GIF",
    gif,
  }, body.key);
  return asReaction({ id: line.id, runtime_ms: line.at_ms!, user_id: line.user_id, name: line.author_name, kind, text, gif: line.gif }, user.id);
}

/**
 * Your watch along's clock, kept for the couch (who's on now): written when it starts, pauses or moves (`at`, `mode`, `running`, its `pace`; `away`: not touched
 * since that long ago, where `at` is where it was then), a beat while it's open and paused (`beat`), and closing it (`leave`, with where it stopped). Only on an episode you may watch
 * along that has aired; alone (no couch) nothing's kept. Answers with who else on the couch is on that episode now.
 */
export async function sessionWrite(
  user: SessionUser,
  seasonId: string,
  couchId: string | null,
  nIn: unknown,
  body: { at?: unknown; mode?: unknown; running?: unknown; ad?: unknown; beat?: unknown; leave?: unknown; pace?: unknown; away?: unknown } & SaysCopy,
  now = new Date()
): Promise<SessionWrite> {
  const n = episodeNumber(nIn);
  const at = body.at === undefined || body.at === null ? null : msParam(body.at, "at");
  // A beat (every 20 s while paused) may use the schedule kept for half a minute; a clock write reads it afresh, as saying something does.
  const ctx = await context(user, seasonId, couchId, now, body.beat !== true);
  const may = mayWatch(n, { mark: ctx.mark, latestAired: ctx.open, next: ctx.next, live: ctx.live });
  if (!may.ok) throw new HttpError(may.status, may.error);
  if (may.status === "soon" || airedFor(ctx.schedule, n, now) === null) throw new HttpError(409, `Episode ${n} hasn't aired yet`);
  // Started before anybody could say it was out, it's out for them (said-out.ts), where it's a show of theirs.
  if (n > ctx.latest && body.beat !== true && body.leave !== true)
    await sayOut(user, seasonId, { episode: n, out: true }, now).catch((e) => {
      if (!(e instanceof HttpError)) throw e;
    });
  if (!ctx.couch) return { session: null, now: [] };
  if (body.leave === true) {
    await leaveOwnSession(user.id, seasonId, n, ctx.couch, at);
    return { session: null, ...(await onWith(user, seasonId, ctx, n)) };
  }
  let session: SessionWrite["session"] = null;
  if (body.beat === true) await beatOwnSession(user.id, seasonId, n, ctx.couch, true);
  else {
    if (at === null) throw new HttpError(400, "at must be a moment of the episode, in ms");
    if (body.mode !== "stream" && body.mode !== "live") throw new HttpError(400, "mode must be stream or live");
    session = await writeOwnSession(user.id, seasonId, n, ctx.couch, { at, mode: body.mode, running: body.running === true, ad: body.ad === true, kept: keptOf(body, at, airingOf(ctx.schedule, n, now)), ...paceIn(body) });
  }
  return { session, ...(await onWith(user, seasonId, ctx, n)) };
}

// ---------- watching together (step 13 part 3) ----------

/** How its clock runs, and since when nobody's touched it, as a phone says. */
function paceIn(body: { pace?: unknown; away?: unknown; running?: unknown }): { pace?: number; away?: number } {
  const [pace, away] = [Number(body.pace), Number(body.away)];
  return { ...(pace >= 0.5 && pace < 1 && { pace }), ...(away > 0 && Number.isFinite(away) && body.running !== true && { away }) };
}

/** A together session of this episode on this couch with you in it (not left): its id, version and night (one small query), or null. */
async function sessionYoureIn(user: SessionUser, id: string, seasonId: string, n: number, ctx: Context): Promise<{ id: string; version: number; planId: string } | null> {
  if (!isUuid(id) || !ctx.couch) return null;
  return togetherLook(user.id, { id }, { seasonId, episode: n, couchId: ctx.couch });
}

const sameVersion = (v: unknown, version: number) => v !== undefined && v !== null && v !== "" && Number(v) === version;

/** The read's `together`: the session's version, and the session when it's moved on from `sv` (a number, or nothing for it all). */
async function togetherFor(user: SessionUser, mate: { id: string; version: number; planId: string } | null, sv: unknown): Promise<{ version: number | null; state: Together | null }> {
  if (!mate) return { version: null, state: null };
  if (sameVersion(sv, mate.version)) return { version: mate.version, state: null };
  const [s, { plan }] = await Promise.all([togetherOf({ id: mate.id }), planById(user, mate.planId, new Date())]);
  return s ? { version: s.version, state: asTogether(s, plan, user.id) } : { version: null, state: null };
}

function asTogether(s: TogetherRow, plan: { how: PlanHow; startsAt: string }, me: string): Together {
  return {
    id: s.id,
    planId: s.planId,
    version: s.version,
    how: plan.how,
    startsAt: plan.startsAt,
    mode: s.mode,
    at: s.at,
    running: s.running,
    ad: s.ad,
    startsInMs: s.startsInMs,
    started: s.change !== null,
    change: s.change && s.changedAt ? { what: s.change, by: s.changedBy?.name ?? null, userId: s.changedBy?.userId ?? null, at: s.changedAt } : null,
    people: s.people,
    you: s.people.some((p) => p.userId === me && p.here),
    ticks: s.ticks,
  };
}

/** The night (a plan on this couch, for this episode, not called off) and what this viewer may do with it. */
async function nightOf(user: SessionUser, seasonId: string, couchId: string | null, n: number, planId: unknown, now: Date) {
  if (typeof planId !== "string" || !isUuid(planId)) throw new HttpError(400, "Which watch along?");
  const ctx = await context(user, seasonId, couchId, now, true);
  if (!ctx.couch || !ctx.member) throw new HttpError(403, "Watching together is the couch's: join it first");
  const { row, plan } = await planById(user, planId, now);
  if (row.couch_id !== ctx.couch || row.season_id !== seasonId || row.episode !== n) throw new HttpError(404, "Watch along not found");
  if (row.cancelled_at) throw new HttpError(409, "That watch along was called off");
  const may = mayWatch(n, { mark: ctx.mark, latestAired: ctx.open, next: ctx.next, live: ctx.live });
  if (!may.ok) throw new HttpError(may.status, may.error);
  return { ctx, plan, aired: airedFor(ctx.schedule, n, now) };
}

const togetherAnswer = async (user: SessionUser, s: TogetherRow | null, plan: WatchPlan, on: ReturnType<typeof onWith>): Promise<TogetherAnswer> => ({
  version: s?.version ?? null,
  together: s ? asTogether(s, plan, user.id) : null,
  night: { how: plan.how, startsAt: plan.startsAt, in: plan.people.filter((x) => x.answer === "in").map((x) => ({ userId: x.userId, name: x.name })) },
  ...(await on),
});

/**
 * A planned night's together session (GET .../watch/[n]/together?plan=&v=&beat=1): only its version when `v` is still it, else the
 * session (null before anyone's opened it) and who else on the couch is on the episode. `beat`: the open watch along's heartbeat.
 */
export async function togetherRead(user: SessionUser, seasonId: string, couchId: string | null, nIn: unknown, q: { plan?: unknown; v?: unknown; beat?: boolean }, now = new Date()): Promise<TogetherAnswer> {
  const n = episodeNumber(nIn);
  // The poll's look: you're in it and it hasn't moved, in one small query (and the heartbeat now and then). Anything else, in full.
  if (q.v !== undefined && q.v !== null && q.v !== "" && typeof q.plan === "string" && isUuid(q.plan) && isUuid(seasonId) && couchId && isUuid(couchId)) {
    const look = await togetherLook(user.id, { planId: q.plan }, { seasonId, episode: n, couchId });
    if (look && sameVersion(q.v, look.version)) {
      if (q.beat) await beatTogether(user.id, look.id, false);
      return { version: look.version, together: null, night: null, now: null };
    }
  }
  const { ctx, plan } = await nightOf(user, seasonId, couchId, n, q.plan, now);
  let s = await togetherOf({ planId: plan.id });
  if (s && q.beat && (await beatTogether(user.id, s.id, false))) s = await togetherOf({ id: s.id });
  if (s && sameVersion(q.v, s.version)) return { version: s.version, together: null, night: null, now: null };
  return togetherAnswer(user, s, plan, onWith(user, seasonId, ctx, n));
}

/**
 * Watching together (POST .../watch/[n]/together): `{ plan, join: true }` opens the night's session (making it if nobody has),
 * `{ id, change, at, mode, running, ad }` moves its clock for everyone in it, `{ id, beat: true }` says you're still here, `{ id,
 * leave: true }` you've closed it. Answers with the session and who else is on the episode.
 */
export async function togetherWrite(
  user: SessionUser,
  seasonId: string,
  couchId: string | null,
  nIn: unknown,
  body: { plan?: unknown; join?: unknown; id?: unknown; change?: unknown; at?: unknown; mode?: unknown; running?: unknown; ad?: unknown; beat?: unknown; leave?: unknown },
  now = new Date()
): Promise<TogetherAnswer> {
  const n = episodeNumber(nIn);
  if (body.join === true) {
    const { ctx, plan, aired } = await nightOf(user, seasonId, couchId, n, body.plan, now);
    if (aired === null) throw new HttpError(409, `Episode ${n} hasn't aired yet: open it at airtime`);
    // The live airing starts as it's opened, where it's got to; a shared start waits for someone in it to start it.
    let first: Parameters<typeof joinTogether>[2] = { at: 0, mode: "stream", running: false, ad: false, change: null };
    if (plan.how === "live" && !(await togetherOf({ planId: plan.id }))) {
      const live = liveAt(aired);
      if (live !== null) first = { at: live, mode: "live", running: true, ad: false, change: "start" };
    }
    const id = await joinTogether(user.id, { id: plan.id, couchId: ctx.couch!, seasonId, episode: n }, first);
    await inPlan(plan.id, user.id);
    return togetherAnswer(user, await togetherOf({ id }), plan, onWith(user, seasonId, ctx, n));
  }
  if (typeof body.id !== "string" || !isUuid(body.id)) throw new HttpError(400, "Which watch along?");
  const was = await togetherOf({ id: body.id });
  if (!was || was.seasonId !== seasonId || was.episode !== n || was.couchId !== couchId) throw new HttpError(404, "Watch along not found");
  // Leaving always works (a night called off while you watch too); the rest is for whoever may still watch it along.
  if (body.leave === true) {
    await leaveTogether(user.id, was.id);
    return { version: await togetherVersion(was.id), together: null, night: null, now: null };
  }
  const { ctx, plan } = await nightOf(user, seasonId, couchId, n, was.planId, now);
  if (body.beat === true) {
    await beatTogether(user.id, was.id, true);
  } else {
    const change = body.change as TogetherChange;
    if (!TOGETHER_CHANGES.includes(change)) throw new HttpError(400, `change must be one of ${TOGETHER_CHANGES.join(", ")}`);
    const at = body.at === undefined || body.at === null ? null : msParam(body.at, "at");
    if (at === null) throw new HttpError(400, "at must be a moment of the episode, in ms");
    if (body.mode !== "stream" && body.mode !== "live") throw new HttpError(400, "mode must be stream or live");
    if (change === "start" && Date.parse(plan.startsAt) - now.getTime() > START_EARLY_MS) {
      throw new HttpError(409, "Not yet: it can be started from 15 minutes before its time");
    }
    const moved = await moveTogether(user.id, was.id, { at, mode: body.mode, running: body.running === true, ad: body.ad === true }, change);
    if (!moved) throw new HttpError(409, "You've left this watch along: open it again to join in");
  }
  return togetherAnswer(user, await togetherOf({ id: was.id }), plan, onWith(user, seasonId, ctx, n));
}

/**
 * The hub's On now: who else on the couch has a watch along open right now, on which show and episode (never what happens in it).
 * Only for the couch's own people; as everywhere, only someone who follows the show openly, on the couch they opened it on.
 */
export async function couchOnNow(user: SessionUser, couchId: string, now = new Date()): Promise<{ now: OnNow[] }> {
  if ((await requireCouch(user, couchId)) === "viewer") return { now: [] };
  const rows = await watchersOn(user.id, couchId);
  if (!rows.length) return { now: [] };
  const seasons = [...new Set(rows.map((r) => r.seasonId))];
  const [headers, schedules] = await Promise.all([seasonHeaders(seasons), Promise.all(seasons.map((id) => scheduleOf(id, false)))]);
  const onAir = new Map(seasons.map((id, i) => [id, upNext(schedules[i], now)]));
  return {
    now: rows
      .filter((r) => headers.has(r.seasonId))
      .map((r) => {
        const up = onAir.get(r.seasonId);
        return { ...asWatcher(r), seasonId: r.seasonId, header: headers.get(r.seasonId)!, live: !!up?.live && up.number === r.episode };
      }),
  };
}

/** Take back something you said at a moment. `sent`: by the key it was sent under, which may never have got here (said-once.ts). */
export async function unsay(user: SessionUser, seasonId: string, nIn: unknown, reactionId: string, sent = false): Promise<{ ok: true }> {
  const n = episodeNumber(nIn);
  if (!isUuid(seasonId) || !isUuid(reactionId)) throw new HttpError(404, "Not found");
  if (sent) {
    await takeBackSent(user.id, reactionId, (db, line) => db.query("DELETE FROM chat_messages WHERE id = $1 AND user_id = $2", [line, user.id]));
    return { ok: true };
  }
  // Where it was kept before 0510 too: that's copied over once the new code is live, and would bring back one taken back in between.
  const { rowCount } = await pool.query(
    `WITH was AS (DELETE FROM watch_reactions WHERE id = $1 AND user_id = $2)
     DELETE FROM chat_messages WHERE id = $1 AND user_id = $2 AND season_id = $3 AND episode = $4 AND (${inNight("chat_messages")} OR said_in = 'episode')`,
    [reactionId, user.id, seasonId, n]
  );
  if (!rowCount) throw new HttpError(404, "Not found");
  return { ok: true };
}

export { LATE_MS };
