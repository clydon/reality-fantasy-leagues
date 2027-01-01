// A game live on the phone (docs/PLAN-start-a-game-gpt.md track L, step L2; docs/PLAN-sports-live.md, "How live is asked"): the
// phone asks the app for the game's summary, about every 15 s while the game is on and the screen is visible, stops once it's
// final, and backs off while it fails. It keeps the game's plays as a timeline (each answer read by the game's Sport, merged in) and
// gives the game on anyone's clock (clock.ts): now for someone watching live, their own for a later watch, the end for
// everyone else. A later watch of a finished game is the same, with one ask.
//
// The app asks ESPN, not the phone (the user, 2026-11-15: "make sure it's polled by the app, not the client, that way we can
// control polling as to not get rate limited"): `base` defaults to the app's route (LIVE_SITE: src/lib/server/sports/
// live-proxy.ts), which asks ESPN at most once per game every 15 s whoever is watching, the edge sharing each answer; nothing
// reaches Neon. Live points are worked out here, on the phone. A check may still point `base` at ESPN or a stand-in.
//
// Pure: fetch, the time, timers and whether the screen is visible are passed in (the phone's own; a check's 60x replay,
// scripts/dev-test/check-live-clock.js; a browser's, check-espn-browser.js; a test's virtual time, tests/sports-live.test.js).
import { stateOn, type GameClock, type Moment } from "./clock";
import { readInjuries, type GameInjury } from "./live-status";
import { readOdds, type EspnOdds, type Odds } from "./matchup";
import { situationOf, type Situation } from "./situation";
import { headerTeams, isFinal, msOf, str, type BoxPerson, type BoxTeam, type EspnSummary, type GameState, type Play, type TeamSport } from "./sport";

/** ESPN's site API (the app's live route asks it: live-proxy.ts). */
export const ESPN_SITE = "https://site.api.espn.com";
/** The app's live route, ESPN's site API's paths after it: where a phone asks (the default `base`). */
export const LIVE_SITE = "/api/sports/live/site";
/** How often a game on is asked for by someone watching it live: ESPN caches its summary 1-7 s, so 5 s is nearly always a new
 *  answer (the user, 2026-11-29: "We can be much more frequent"; it was 15 s). The edge keeps each answer as long: live-proxy.ts. */
export const EVERY_MS = 5_000;
/** Someone a few minutes behind live: every play up to their moment is here already, so the rest can come slower. */
export const BEHIND_EVERY_MS = 30_000;
/** The longest wait while ESPN fails (it doubles from EVERY_MS). */
export const MAX_BACKOFF_MS = 5 * 60_000;
/** Before the start, wait for it, but ask again at least this often (a start moved earlier). */
export const PRE_WAIT_MS = 10 * 60_000;
/** A live game's last answer older than this isn't now any more (or than two turns, where they're slower): its clock's not shown as if it were (LiveGame.isOld). */
export const OLD_MS = 20_000;
/** Away at least this long, and the asking's begun afresh on coming back (Poller.again); less, and it goes on as it was. */
export const GONE_MS = 10_000;
/** Just back, a phone's line can take a few seconds to come up: the first asks that fail are made again after 1, 2 and 3 seconds, not a turn or more. */
const QUICK = 3;

export type LiveStatus = "pre" | "in" | "post";

/** The least of fetch's answer a poll reads (the browser's Response, or a test's). */
export interface Answer {
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
}

/** What a poller is given: the phone's own fetch, time, timers and screen, or a check's or a test's. */
export interface PollerOptions {
  every?: number;
  fetch?: (url: string) => Promise<Answer>;
  now?: () => number;
  setTimer?: (run: () => void, ms: number) => unknown;
  clearTimer?: (timer: unknown) => void;
  /** Whether the screen is visible (`document.visibilityState === "visible"`); call `visibilityChanged()` when it changes. */
  visible?: () => boolean;
  /** For the jitter (±10%, so a couch's phones don't all ask at once). */
  random?: () => number;
  /** The asking's begun afresh (`again`): for a `fetch` that remembers how the last ones went. */
  again?: () => void;
}

export interface LiveOptions extends PollerOptions {
  sport: TeamSport;
  /** ESPN's league path: "basketball/nba". */
  league: string;
  /** ESPN's event id. */
  event: string;
  /** Where the summary's asked: ESPN's site API, a stand-in (scripts/dev-test/fake-espn.js) or the fallback route; the path
   *  after it is ESPN's own. */
  base?: string;
  /** When the game starts, if the page knows (the episode's air time, sports_events.starts_at); else the summary's. */
  startsAt?: string | number | null;
  /** After every ask, whether or not anything changed. */
  onChange?: (game: LiveGame) => void;
  /** Each answer as it came, once it's been read (new/sports/kept-game.ts keeps the last). */
  onAnswer?: (summary: EspnSummary) => void;
}

/**
 * Asking ESPN on the phone's rhythm, shared by a game's poller (LiveGame) and a field's, card's or draw's (live-event.ts): one
 * ask at a time, on its own while the screen is visible (none while it's hidden, the next when it's due once it's back), a
 * backoff while ESPN fails, until there's nothing more to ask. A subclass says how to ask and take an answer
 * (`fetchAndTake`), when the next ask is (`nextDelay`), and tells its page (`notify`).
 */
export abstract class Poller {
  every: number;
  /** When the last answer was taken, and when the last ask went out (this poller's `now`). */
  asOf: number | null = null;
  askedAt: number | null = null;
  /** When the next ask is due (the live view's refresh ring), set before the page hears of an answer; null when none is. */
  nextAt: number | null = null;
  /** Asks made, and failed in a row (the backoff's). */
  asks = 0;
  failures = 0;
  lastError: string | null = null;

  protected readonly fetcher: (url: string) => Promise<Answer>;
  readonly now: () => number;
  protected readonly random: () => number;
  private readonly setTimer: (run: () => void, ms: number) => unknown;
  private readonly clearTimer: (timer: unknown) => void;
  private readonly visible: () => boolean;
  private timer: unknown = null;
  private running = false;
  private asking: Promise<boolean> | null = null;
  /** Which run of asks this is: whatever an earlier one still brings is dropped (`again`). */
  private turn = 0;
  private hiddenAt: number | null = null;
  private readonly afresh?: () => void;
  /** Begun afresh, and nothing's come yet. */
  catching = false;
  /** When the last answer that was taken was asked for: how old what's on the screen may be. (Not when it came: one asked for before the phone slept can land as it wakes.) */
  freshAt: number | null = null;

  constructor(o: PollerOptions, every: number) {
    this.every = o.every ?? every;
    const get = o.fetch ?? ((url) => fetch(url, typeof AbortSignal !== "undefined" && AbortSignal.timeout ? { signal: AbortSignal.timeout(10_000) } : {}));
    this.fetcher = async (url) => {
      const turn = this.turn;
      const still = () => {
        if (turn !== this.turn) throw new Error("asked again since");
      };
      const res = await get(url);
      still();
      return { ok: res.ok, status: res.status, json: async () => ((body) => (still(), body))(await res.json()) };
    };
    this.afresh = o.again;
    this.now = o.now ?? Date.now;
    this.setTimer = o.setTimer ?? ((run, ms) => setTimeout(run, ms));
    this.clearTimer = o.clearTimer ?? ((t) => clearTimeout(t as ReturnType<typeof setTimeout>));
    this.visible = o.visible ?? (() => true);
    this.random = o.random ?? Math.random;
  }

  /** Nothing more to ask. */
  abstract get done(): boolean;
  /** How long until the next ask, in ms; null when there's none. */
  abstract nextDelay(): number | null;
  /** Ask once and take the answer; throws when the ask fails. True when anything changed. */
  protected abstract fetchAndTake(): Promise<boolean>;
  /** The page's callback, after every ask. */
  protected abstract notify(): void;

  /** While ESPN fails, doubling from `every` to MAX_BACKOFF_MS (just back, a few quick ones first: QUICK); null when it isn't failing. */
  protected backoff(): number | null {
    if (!this.failures) return null;
    if (this.catching && this.failures <= QUICK) return this.failures * 1000;
    return Math.min(this.every * 2 ** (this.failures - (this.catching ? QUICK : 0)), MAX_BACKOFF_MS);
  }
  /** Failing for long enough to say so: once is nothing, and nor are the quick ones as you come back. */
  get failing(): boolean {
    return this.failures > (this.catching ? QUICK : 1);
  }

  /** `every` ±10%. */
  protected jittered(): number {
    return Math.round(this.every * (0.9 + 0.2 * this.random()));
  }

  /** Until a start (asking again at least every PRE_WAIT_MS), then 0-20% of `every` more, so a couch's phones don't all ask at
   *  the start's second; null when it's within `every`. */
  protected untilStart(at: number | null): number | null {
    if (at == null) return null;
    const until = at - this.now();
    return until > this.every ? Math.min(until, PRE_WAIT_MS) + Math.round(this.every * 0.2 * this.random()) : null;
  }

  /**
   * Ask once and take the answer (one ask at a time: a second call while one's out shares it). True when anything changed. A
   * failed ask (no answer, not JSON, ESPN's error, an answer the reader can't read) counts toward the backoff and changes
   * nothing.
   */
  poll(): Promise<boolean> {
    if (this.asking) return this.asking;
    const p: Promise<boolean> = this.ask().finally(() => {
      if (this.asking === p) this.asking = null;
    });
    return (this.asking = p);
  }

  private async ask(): Promise<boolean> {
    this.asks++;
    const turn = this.turn;
    const [out, had] = [this.now(), this.asOf];
    this.askedAt = out;
    let changed = false;
    try {
      changed = await this.fetchAndTake();
      if (turn !== this.turn) return false;
      if (this.asOf !== had) this.freshAt = out;
      this.failures = 0;
      this.catching = false;
      this.lastError = null;
    } catch (e) {
      if (turn !== this.turn) return false;
      this.failures++;
      this.lastError = (e as Error).message;
    }
    // When the next ask is, known before the page hears of this one (cycle keeps to it).
    const wait = this.nextDelay();
    this.nextAt = wait == null ? null : this.now() + wait;
    this.tell();
    return changed;
  }

  /** The page's callback: its error is the page's, and never stops the asking. */
  private tell(): void {
    try {
      this.notify();
    } catch (e) {
      console.error("[live] onChange:", e);
    }
  }

  /** A new rhythm (the live view's: quicker live, slower behind live): the next ask moves to it at once. */
  pace(ms: number): void {
    if (ms === this.every) return;
    this.every = ms;
    if (!this.running || this.asking || this.askedAt == null || this.failures || !this.visible()) return;
    const next = this.nextDelay();
    if (next == null) return;
    this.nextAt = this.askedAt + next;
    const wait = this.nextAt - this.now();
    if (wait <= 0) {
      this.cancel();
      this.cycle();
    } else this.schedule(wait);
    this.tell();
  }

  /**
   * Begun afresh: back after a while away, or the signal is. What's still in the air is dropped (it can hang for its whole ten seconds, or bring the game as it was before the phone slept), the
   * page is told, so it can say what it has is old, and it's asked for now.
   */
  again(): void {
    if (!this.running || !this.visible()) return;
    this.turn++;
    this.asking = null;
    this.failures = 0;
    this.catching = true;
    this.cancel();
    this.afresh?.();
    this.tell();
    this.cycle();
  }

  /** Start asking: now, then on its own while the screen is visible, until there's nothing more to ask. */
  start(): void {
    if (this.running) return;
    this.running = true;
    this.cycle();
  }

  /** Stop asking (the page closed, or someone left the game). */
  stop(): void {
    this.running = false;
    this.cancel();
  }

  /**
   * The phone calls this when the screen's visibility changes: hidden, no asks; visible again, the next ask when it's due (at
   * once if it already is), by the same rhythm; after GONE_MS away, with one due, failing or still in the air, begun afresh.
   */
  visibilityChanged(): void {
    if (!this.running) return;
    if (!this.visible()) {
      this.hiddenAt ??= this.now();
      return this.cancel();
    }
    const gone = this.hiddenAt == null ? 0 : this.now() - this.hiddenAt;
    this.hiddenAt = null;
    if (gone >= GONE_MS && (this.asking || this.failures)) return this.again();
    if (this.timer || this.asking) return;
    if (this.askedAt == null) return this.cycle();
    const next = this.nextDelay();
    if (next == null) return;
    const wait = next - (this.now() - this.askedAt);
    if (wait <= 0 && gone >= GONE_MS) return this.again();
    if (wait <= 0) this.cycle();
    else this.schedule(wait);
  }

  private cancel(): void {
    if (this.timer != null) this.clearTimer(this.timer);
    this.timer = null;
  }

  private schedule(ms: number): void {
    this.cancel();
    if (!this.running || !this.visible()) return;
    this.timer = this.setTimer(() => {
      this.timer = null;
      this.cycle();
    }, Math.max(0, ms));
  }

  private cycle(): void {
    if (!this.running || !this.visible()) return;
    const turn = this.turn;
    void this.poll()
      .catch(() => false)
      .then(() => {
        if (turn !== this.turn) return;
        if (this.nextAt == null) this.running = false;
        else this.schedule(this.nextAt - this.now());
      });
  }
}

const STATUS_ORDER: Record<LiveStatus, number> = { pre: 0, in: 1, post: 2 };

/** An answer missing more of the plays had than this is cut short, not ESPN changing its mind, which drops a play at a time (a
 *  goal or basket wiped on review, a challenged pitch filed again): every sport's, since any answer could come cut. */
export const CUT_SHORT = 3;

/**
 * The timeline after an answer. Each answer holds every play so far, read in its context, so the answer's own plays win: a
 * scoring change, a call changed on review or a play ESPN dropped reads as ESPN has it now. Unless the answer is behind what's
 * already had (one from a cache edge a few seconds older): the newest play had isn't in it and its own newest is one had
 * before, or is earlier. Or it's cut short: it has the newest play but lacks more than CUT_SHORT of the others (ESPN's live soccer
 * answer once came with its commentary cut to its first 40 entries, its key events whole: Liverpool–Chelsea, 2026-10-28, an
 * answer between two whole ones). Then the timeline stays, so times never go back (the plays' are in order: inOrder).
 */
export function mergeTimeline(have: Play[], fresh: Play[]): Play[] {
  if (!have.length) return fresh;
  if (!fresh.length) return have;
  const newest = have[have.length - 1];
  if (fresh.some((p) => p.id === newest.id)) {
    const ids = new Set(fresh.map((p) => p.id));
    return have.filter((p) => !p.final && !ids.has(p.id)).length > CUT_SHORT ? have : fresh;
  }
  const theirs = fresh[fresh.length - 1];
  if (have.some((p) => p.id === theirs.id)) return have;
  const [t, mine] = [msOf(theirs.at), msOf(newest.at)];
  return t != null && mine != null && t < mine ? have : fresh;
}

/** The status an answer says: before, on, or over (final, or called off: a postponement is "post" and not completed). */
function statusOf(summary: EspnSummary): LiveStatus {
  const st = summary.header?.competitions?.[0]?.status?.type?.state;
  return st === "in" || st === "post" ? st : "pre";
}

/** Who's who in a game: a box score's person without their numbers (a later watch's spoiler). */
export type Person = Omit<BoxPerson, "stats">;

/**
 * A game live on the phone: ask it with `start()`, show it with `state(clock)`. Its `status`, `final` and `detail` are the
 * game's now, for asking and for someone watching live; anyone else is shown only `state(clock)` (and `sport.where` of its
 * last play), since everything else here can be ahead of their clock.
 */
export class LiveGame extends Poller {
  readonly sport: TeamSport;
  readonly league: string;
  readonly event: string;
  /** The plays so far, the final's correction last once it's final (TeamSport.timeline). */
  plays: Play[] = [];
  /** The two sides (their ids, names and home or away), from the summary's header, without its score or winner. */
  teams: BoxTeam[] = [];
  /** Who's who (ESPN's box score's people so far, by athlete id), without their numbers. */
  people: Record<string, Person> = {};
  /** The game's injury report (ESPN's summary's `injuries`: who's questionable, doubtful or out before it starts), as of the last
   *  answer that had one; the plays say the rest as they reach you (live-status.ts). */
  injuries: GameInjury[] = [];
  status: LiveStatus = "pre";
  final = false;
  /** ESPN's words for where the game is now ("Top 3rd", "Final/OT"). */
  detail: string | null = null;
  /** When it starts: the page's, until ESPN's summary says (ESPN's latest wins while it's still to start). */
  startsAt: Moment | null;
  /** The sportsbook's line as of the last answer (ESPN's pickcenter), and the last one read before the game began. */
  line: Odds | null = null;
  lineAtStart: Odds | null = null;
  /** Where the game stands as of the last answer (situation.ts: the score, the clock, football's possession and down and
   *  distance): the game's now, for someone watching live, never anyone's own clock. */
  situation: Situation | null = null;
  /** When ESPN's game clock last changed (this poller's `now`): where the live clock's estimate runs from (nfl-clock.ts). */
  clockSince: number | null = null;
  /** When the newest play first came in (this poller's `now`): a play after a break runs the clock from then (nfl-clock.ts). */
  playSince: number | null = null;

  private readonly base: string;
  private readonly onChange?: (game: LiveGame) => void;
  private readonly onAnswer?: (summary: EspnSummary) => void;
  /** Answers in a row that looked behind what's had (take). */
  private behind = 0;

  constructor(o: LiveOptions) {
    super(o, EVERY_MS);
    this.sport = o.sport;
    this.league = o.league;
    this.event = o.event;
    this.base = (o.base ?? LIVE_SITE).replace(/\/$/, "");
    this.startsAt = msOf(o.startsAt ?? null);
    this.onChange = o.onChange;
    this.onAnswer = o.onAnswer;
  }

  /**
   * The last answer this phone had of the game, `at` when it had it: drawn till the first of this visit's (the app closed in the middle, and opened again).
   * Nothing's been asked by it, and one that comes after an answer changes nothing.
   */
  seed(summary: EspnSummary, at: number): void {
    if (this.asOf !== null) return;
    this.take(summary);
    this.asOf = this.freshAt = at;
    this.notify();
  }

  /** ESPN's summary for the game. */
  get url(): string {
    const path = this.league.split("/").map(encodeURIComponent).join("/");
    return `${this.base}/apis/site/v2/sports/${path}/summary?event=${encodeURIComponent(this.event)}`;
  }

  /** The sides' ids: the score starts at 0 each. */
  get sides(): string[] {
    return this.teams.map((t) => t.id);
  }

  /** Nothing more to ask: final, or called off. */
  get done(): boolean {
    return this.status === "post";
  }

  /** Whether what's here is too old to be read as now: on, and nothing's come for longer than it should take. `till`: the moment that's on the screen, for a clock that's behind live. */
  isOld(till = Infinity): boolean {
    return this.status === "in" && this.freshAt != null && Math.min(this.now(), till) - this.freshAt > Math.max(OLD_MS, 2 * this.every);
  }

  /** The game as of a moment (Infinity or none: the end; a moment that isn't one: nothing yet), 0-0 before the first play. */
  stateAt(at?: Moment | string | Date | null): GameState {
    return this.sport.reduce(this.plays, at, this.sides);
  }

  /** The game on someone's clock now. */
  state(clock: GameClock): GameState {
    return stateOn(this.sport, this.plays, clock, this.now(), this.sides);
  }

  protected async fetchAndTake(): Promise<boolean> {
    const res = await this.fetcher(this.url);
    if (!res.ok) throw new Error(`ESPN answered ${res.status}`);
    const summary = (await res.json()) as EspnSummary;
    if (!summary?.header) throw new Error("ESPN's answer has no game");
    let changed: boolean;
    try {
      changed = this.take(summary);
    } catch (e) {
      throw new Error(`couldn't read ESPN's answer: ${(e as Error).message}`);
    }
    this.onAnswer?.(summary);
    return changed;
  }

  protected notify(): void {
    this.onChange?.(this);
  }

  /**
   * Take an answer: its plays merged in, its status (never back), the sides, who's who, the start and the line. An answer
   * behind what's had changes nothing (an "in" after "post"; plays behind, mergeTimeline), unless its plays look behind twice
   * in a row: an old cache edge's answer doesn't come twice 15 s apart, so that's ESPN dropping its newest play (a basket wiped
   * on review), and it's taken. True when it brought new plays or a new status.
   */
  take(summary: EspnSummary): boolean {
    const status = statusOf(summary);
    if (STATUS_ORDER[status] < STATUS_ORDER[this.status]) return false;
    const plays = this.sport.timeline(summary);
    if (!plays.length && this.plays.length) return false;
    if (mergeTimeline(this.plays, plays) !== plays && ++this.behind < 2) return false;
    this.behind = 0;
    const [was, wasStatus, wasFinal] = [this.plays, this.status, this.final];
    const comp = summary.header?.competitions?.[0];
    this.plays = plays;
    this.status = status;
    this.final = isFinal(summary);
    this.detail = str(comp?.status?.type?.detail);
    // The sides, without the header's score or winner: the score is the state's, on someone's clock (a later watch's spoiler).
    const teams = headerTeams(summary);
    if (teams.length) this.teams = teams.map((t) => ({ ...t, score: 0, winner: null }));
    const box = this.sport.readBox(summary);
    if (box) this.people = Object.fromEntries(Object.entries(box.people).map(([id, p]) => [id, { id: p.id, name: p.name, team: p.team, position: p.position, ...(p.number && { number: p.number }) }]));
    if (Array.isArray((summary as { injuries?: unknown }).injuries)) this.injuries = readInjuries(summary);
    const date = msOf(comp?.date ?? null);
    if (status === "pre" ? date != null : this.startsAt == null) this.startsAt = date;
    const line = readOdds((summary as EspnSummary & { pickcenter?: EspnOdds[] }).pickcenter?.[0]);
    if (line) this.line = line;
    if (status === "pre" && line) this.lineAtStart = line;
    const clockWas = this.situation?.clock ?? null;
    this.situation = situationOf(summary);
    if (this.clockSince == null || (this.situation?.clock ?? null) !== clockWas) this.clockSince = this.now();
    if (plays.length && plays[plays.length - 1]?.id !== was[was.length - 1]?.id) this.playSince = this.now();
    this.asOf = this.now();
    return status !== wasStatus || this.final !== wasFinal || plays.length !== was.length || plays[plays.length - 1]?.id !== was[was.length - 1]?.id;
  }

  /**
   * How long until the next ask, in ms; null when there's none (final, or called off). Before the start, until it (asking again
   * at least every PRE_WAIT_MS), then 0-20% of `every` more, so a couch's phones don't all ask at the start's second; while it's
   * on, every `every` ±10%; while ESPN fails, doubling from `every` to MAX_BACKOFF_MS.
   */
  nextDelay(): number | null {
    if (this.done) return null;
    const wait = this.backoff() ?? (this.status === "pre" ? this.untilStart(this.startsAt) : null);
    return wait ?? this.jittered();
  }
}
