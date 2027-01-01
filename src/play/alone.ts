// A game played alone (docs/PLAN-guests.md, slice 1): what's asked and when, your answers, the computers', and what each came to. It decides
// nothing about football: every question is ask-pace.ts's (questionsOf at the ad breaks, firstAt for the one you walk in on), every result
// call-view.ts's (standingOf) and every point call-points.ts's, over the plays you've reached and no further, as the app does it. This holds
// the order of things and the time each has. Pure but for the time it's handed; the phone keeps `saved` (keep.ts).
//
// Two clocks. Live, it's the game's own: a break's question comes 8 seconds after it, and it's there a minute, or till a play that settles it or
// plainly changes it (call-fair.ts). ESPN has a play half a minute and more after it's run: an answer tapped after the snap and before that comes back.
// Played back, the plays are
// given out one at a time (the whole game in about 20 minutes), and they wait: for a question, for its result, and for you when you look away.
import { askedAt as playAsked, firstAt, nextAsk, questionNow, questionsOf, wants, type Often } from "../lib/sports/ask-pace";
import { nextCall, offOf, SAME_BREAK_MS, SETTLE_MS, type CallPrompt, type NextCall, type PromptIn } from "../lib/sports/call-prompt";
import { changesAt, snapOf, tooLate, type OffWhy } from "../lib/sports/call-fair";
import { countOf, standingOf, type Standing } from "../lib/sports/call-view";
import { addChip, chipsOf, handOf, ledgerOf, mostOf, stakeIn, START, sumOf, tableOf, type Bet, type Hand, type NightRow, type PointAnswer, type PointCall } from "../lib/sports/call-points";
import { OLD_MS } from "../lib/sports/live";
import type { ProjectedPlayer } from "../lib/sports/projections";
import type { Play } from "../lib/sports/sport";
import { changed } from "../../rooms/src/protocol";
import { HOME_MS } from "../new/sports/midgame/told";
import { answerOf, COMPUTERS, type Computer } from "./computers";
import type { DayClock } from "./espn";
import { inputOf, type Facts } from "./facts";
import { NFL } from "./sports";
import { endedBy, extraTime, goneBy } from "./times";

export const YOU = "you";

/** What somebody said to one: `t`, when in the game; `at`, when by the clock on the wall, and `was`, what they'd said before they changed it, which is what
 *  it's held to the snap by. */
export interface Given {
  answer: string;
  bet: number;
  t: number;
  at?: number;
  was?: [answer: string, bet: number, at: number][];
}
/** How one stands, and why, where it's been called off. */
export type Stood = Standing & { why?: OffWhy; who?: string };
/** When the next question comes: at `at` at the soonest (this phone's clock), or as nextCall has it. */
export type Next = { k: "at"; at: number } | { k: NextCall["k"]; part?: string };

/** A question that's come up, or gone by while you were away. Kept as it was asked: a play put right later doesn't change the question. */
export interface Asked {
  q: CallPrompt;
  /** It was up on this phone. */
  seen: boolean;
  /** Its time's gone: it can't be answered any more. */
  gone: boolean;
  mine: Given | null;
  /** Yours came after the ball had been snapped on it: it's back with you. */
  late?: boolean;
  /** When it came up on this phone (its own clock), live. */
  from?: number;
  /** You've been shown what came of it (or it isn't one you answered). */
  told: boolean;
}
export interface Saved {
  v: 1;
  event: string;
  /** Where it isn't football's. */
  league?: string;
  mode: "live" | "back";
  /** Your moment when you came in (ms on the game's timeline). */
  joined: number;
  asked: Asked[];
  /** The question you walked in on: it quiets the next ones, as one a person makes does. */
  first: { at: number; text: string } | null;
  /** Played back: the plays you've reached. */
  upTo: number;
  /** Your points as they were shown last: the door says them without reading the game. */
  bank: number;
  /** When you were last looking (ms, this phone's). */
  seenAt: number;
  done: boolean;
}

export type Phase = "ask" | "mine" | "closed" | "result";
export interface Up {
  phase: Phase;
  key: string;
  since: number;
  ms: number;
  /** Settled by the same play, and said with it. */
  also?: string[];
}

/** How long each is up. Played back nothing's hurrying anyone, so a question has longer. */
const ASK_MS = { live: 60_000, back: 40_000 };
/** Of a few plays, one's here within this: where none is, or one's here before it was run, it's the phone's own clock that's out, and nothing's held to it. */
const FEED_MOST_MS = 75_000;
/** The computers' come down this far apart. */
const BOT_MS = 480;
/** Played back, it shuts this long after you last touched it: time for another chip, and nobody's waiting on a game that waits for you. Live it's yours to change for its whole minute. */
const MINE_MS = 4_000;
const CLOSED_MS = 3_400;
const RESULT_MS = 4_600;
/** A play's seen before anything's said about it. */
const DRAWN_MS = 5_000;
const BEAT_MS = 2_600;
/** Going straight to the next question: a play each this often, and a result up only this long. */
const SKIP_MS = 170;
const SKIP_RESULT_MS = 2_400;
/** Before it starts, the count to the first of them is up from this long before. */
const SOON_MS = 10 * 60_000;
/** A result older than this at your moment was missed, not news. */
const NEWS_MS = 90_000;
/** Out of sight this long and you've been away. */
export const AWAY_MS = 60_000;
/** The whole game's plays in this long, beside its questions. */
const GAME_MS = 16 * 60_000;

const timeOf = (p: Play | undefined) => (p?.at ? Date.parse(p.at) : NaN);
const STOPPED = /timeout|warning|^end/;

export const fresh = (event: string, mode: Saved["mode"], now: number, league = NFL): Saved => ({ v: 1, event, ...(league !== NFL && { league }), mode, joined: NaN, asked: [], first: null, upTo: 1, bank: START, seenAt: now, done: false });

export interface Back {
  /** Questions that went by, and what became of yours. */
  missed: number;
  right: number;
  wrong: number;
  points: number;
  /** Yours that were held up by no signal, and are in. */
  landed?: number;
}

export class Alone {
  facts: Facts;
  averages: ProjectedPlayer[];
  readonly saved: Saved;
  up: Up | null = null;
  /** On its way to the next question. */
  skipping = false;
  /** A finger or the focus is on the question, since then: its time waits. */
  protected heldAt: number | null = null;
  /** When yours went on the one that's up: the computers' come down after it. */
  protected placedAt: { key: string; at: number } | null = null;
  /** How many of theirs were down, and whether what it did is in everybody's points yet, as the screen was last drawn. */
  private drawnAs = "";
  /** The chips in hand for the one that's up, or down on your answer. */
  private hand: Hand | null = null;
  /** The game's over, live: its last play is in. */
  over = false;
  /** Called off before its end. */
  off = false;
  /** Said once as you come back. */
  back: Back | null = null;
  /** Everything's told: the end. */
  finished = false;
  version = 0;
  /** With people, over a room (room/together.ts), and not with the computers. */
  readonly room: boolean = false;
  /** What's tapped with no signal still counts once it's back: among friends (room.ts `held`), never among strangers. */
  get late() {
    return this.room;
  }
  /** Yours, tapped in time, that got to the room too late to count. */
  came2late(a: Asked, now: number): boolean {
    return void a, void now, false;
  }
  /** A tap's answered at once, not at the clock's next step: the screen's to set. */
  tapped: (() => void) | null = null;
  /** Live: when the newest play came in while you were here (this phone's clock), and when this began. */
  protected came: { id: string; at: number } | null = null;
  private readonly opened: number;
  protected playAt: number;
  protected hiddenAt: number | null = null;
  /** Live: back after a while, and the game as it is now hasn't come yet: since then you've been away. */
  protected awayFrom: number | null = null;
  protected lookedAt = 0;
  protected stands = new Map<string, Stood>();
  /** The soonest after it was run that any play's got here, by this phone's clock. */
  private lag = Infinity;
  protected standsOf = "";
  protected asks: { sig: string; all: CallPrompt[] } | null = null;

  constructor(o: { facts: Facts; averages?: ProjectedPlayer[]; saved: Saved; now: number }) {
    this.facts = o.facts;
    this.averages = o.averages ?? [];
    this.saved = o.saved;
    this.opened = o.now;
    this.playAt = o.now;
    if (this.mode === "back") this.saved.upTo = Math.max(1, Math.min(this.saved.upTo, this.facts.plays.length));
    if (this.mode === "live" && Number.isFinite(this.saved.joined) && o.now - this.saved.seenAt >= AWAY_MS) this.caughtUp(this.saved.seenAt, o.now);
  }

  get mode() {
    return this.saved.mode;
  }
  /** The plays you've reached. */
  get plays(): Play[] {
    return this.mode === "back" ? this.facts.plays.slice(0, this.saved.upTo) : this.facts.plays;
  }
  /** Ended by whoever runs it, with the game still going. */
  get stopped() {
    return false;
  }
  /** The last one you've reached is the game's last. */
  get ended() {
    return this.mode === "back" ? this.saved.upTo >= this.facts.plays.length : this.over || this.off;
  }

  // ---- your moment ----

  /** Your moment on the game's timeline. Live, a play reaches the phone a while after it happened, so one that came in while you were here is
   *  only as old as that (call-ask.tsx useAskMoment). */
  moment(now: number): number {
    const last = this.plays[this.plays.length - 1];
    const at = timeOf(last);
    if (this.mode === "back") return Number.isFinite(at) ? at + SETTLE_MS : 0;
    return Math.min(now, this.came && this.came.id === last?.id && Number.isFinite(at) ? at + (now - this.came.at) : now);
  }

  /** The plays a result may be told from: those you've seen drawn. */
  protected drawn(now: number): Play[] {
    const plays = this.plays;
    if (this.mode === "back") return now - this.playAt >= BEAT_MS || this.skipping || this.up ? plays : plays.slice(0, -1);
    const until = this.moment(now) - DRAWN_MS;
    return plays.filter((p) => !(timeOf(p) > until));
  }

  /** What's asked, from the plays reached. */
  protected input(plays = this.plays): PromptIn {
    return inputOf(this.facts, plays, this.averages, this.saved.first ? [this.saved.first] : []);
  }
  protected prompts(): CallPrompt[] {
    const sig = `${this.plays.length}:${this.asRead}:${this.averages.length}:${this.saved.first?.at}:${this.facts.starts}:${this.facts.edge ?? ""}`;
    if (this.asks?.sig !== sig) this.asks = { sig, all: questionsOf(this.input()) };
    return this.asks.all;
  }
  /** How often you'd be asked: what you've turned down goes by, and nothing of it's said to you. */
  often: Often = "all";
  askMe(often: Often) {
    this.often = often;
  }
  protected wanted = (a: Asked): boolean => !!a.mine || wants(this.often, a.q);
  /** Asked as the app asks now. A room with somebody in it whose page is from before asks as that one can (room/together.ts). */
  get paced(): boolean {
    return true;
  }

  /** The game as it's been read, in a word: another as soon as any play of it says something else, wherever it is. (By the last one alone, a touchdown that was
   *  taken back went on being one till the next snap.) */
  private readOf: { from: Facts; word: string } | null = null;
  protected get asRead(): string {
    if (this.readOf?.from !== this.facts) {
      const p = this.facts.plays;
      this.readOf = { from: this.facts, word: `${p.length}:${p[p.length - 1]?.id}:${p.reduce((n, x) => n + x.text.length, 0)}:${p.reduce((n, x, i) => n + (i + 1) * Object.values(x.score).reduce((a, b) => a + b, 0), 0)}` };
    }
    return this.readOf.word;
  }

  // ---- the plays coming in ----

  /** Live: the game as it's just been read. */
  take(facts: Facts, o: { over: boolean; off: boolean; now: number }) {
    const was = this.facts.plays[this.facts.plays.length - 1]?.id;
    this.facts = facts;
    this.over = o.over;
    this.off = o.off;
    const last = facts.plays[facts.plays.length - 1]?.id;
    // Not one that's only new because you were away: that one's as old as it is.
    if (last && last !== was && was && this.awayFrom == null) {
      this.came = { id: last, at: o.now };
      this.lag = Math.min(this.lag, o.now - snapOf(facts.plays[facts.plays.length - 1]));
    }
    if (this.awayFrom != null) this.caughtUp(this.awayFrom, o.now);
    this.tick(o.now);
    this.touch();
  }
  /** The clock by the day's scores, the last time they had it. */
  private day: DayClock | null = null;
  hear(c: DayClock) {
    this.day = c;
    this.touch();
  }
  /** How many seconds your television's behind: nobody's, alone. */
  get behind(): number {
    return 0;
  }
  /** Live, and the plays here are too old to be read as now: back after a while with nothing fresh yet, or in a dead zone. By how old they are, however you came to it. */
  old(now: number): boolean {
    const at = this.facts.freshAt;
    return this.mode === "live" && !this.over && !this.off && this.plays.length > 0 && at != null && now - this.behind * 1_000 - at > OLD_MS;
  }
  /** The day's scores' clock, when it's further on than the plays'. Never for a television that's behind: its seconds were set by when the plays get here, and this gets here before them. */
  ahead(now: number): DayClock | null {
    const [d, last] = [this.day, this.plays[this.plays.length - 1]];
    if (!d || !last || this.behind || this.mode !== "live" || this.over || this.off) return null;
    // Too old itself only once the plays are too: dropped any sooner, the clock would go back to theirs.
    if (now - d.at > OLD_MS && this.old(now)) return null;
    const league = this.facts.league;
    return goneBy(league, d.period, d.clock, { ended: !!d.between, left: true }) > goneBy(league, last.period, last.clock, { ended: !!endedBy(league, last), left: false }) ? d : null;
  }
  learn(averages: ProjectedPlayer[]) {
    this.averages = averages;
  }

  // ---- looking away and back ----

  hide(now: number) {
    if (this.hiddenAt == null) this.hiddenAt = now;
    this.saved.seenAt = now;
  }
  show(now: number) {
    if (this.hiddenAt == null) return;
    const gone = now - this.hiddenAt;
    this.hiddenAt = null;
    // Played back, no time went by. Live it did, and a question that was up has had its own.
    if (this.mode === "back") {
      this.playAt += gone;
      if (this.up) this.up = { ...this.up, since: this.up.since + gone };
    } else if (gone >= AWAY_MS) {
      this.awayFrom ??= this.saved.seenAt;
      this.up = null;
    }
    this.touch();
  }

  /** Here again, and the game's here: what went by while you weren't is counted, and costs nothing. */
  protected caughtUp(from: number, now: number) {
    const s = this.saved;
    this.awayFrom = null;
    this.gather();
    const missed = s.asked.filter((a) => !a.seen && !a.told && a.q.at > from - AWAY_MS && !this.offNow(a) && this.wanted(a)).length;
    const settled = s.asked.filter((a) => a.mine && !a.told && this.standing(a, now).answer);
    for (const a of s.asked) if (!a.seen) a.told = true;
    for (const a of settled) a.told = true;
    const bets = ledgerOf(this.calls(now), YOU).bets;
    const how = settled.map((a) => bets.get(s.asked.indexOf(a)));
    s.seenAt = now;
    if (missed || settled.length) this.back = { missed, right: how.filter((b) => b?.came === "won").length, wrong: how.filter((b) => b?.came === "lost").length, points: how.reduce((n, b) => n + netOf(b), 0) };
  }

  /** Live: the breaks' questions nobody was here for, in their places. The last is left alone while it could still be asked. */
  protected gather() {
    const s = this.saved;
    const last = Math.max(s.joined, ...s.asked.map((a) => a.q.at));
    for (const q of this.prompts()) {
      if (q.at <= last || this.askedAt(q)) continue;
      if (changesAt(q, this.plays) == null && !this.ended) continue;
      s.asked.push({ q, seen: false, gone: true, mine: null, told: false });
    }
    s.asked.sort((a, b) => a.q.at - b.q.at);
  }
  private askedAt = (q: Pick<CallPrompt, "at" | "id">) => this.saved.asked.some((a) => a.q.id === q.id || (a.seen && Math.abs(a.q.at - q.at) < SAME_BREAK_MS && !this.offNow(a)));

  /** The other tab's been at it: this one's where that got to. */
  changed(now: number) {
    this.playAt = now;
    if (this.up && this.current?.gone) this.up = null;
    this.touch();
  }

  // ---- the clock ----

  /** What's due by now. True when anything a screen shows has changed. */
  tick(now: number): boolean {
    if (this.hiddenAt != null || this.awayFrom != null || this.finished) return false;
    const was = this.version;
    this.judge();
    this.step(now);
    this.moved(now);
    this.saved.seenAt = now;
    return this.version !== was;
  }
  /** The screen's drawn again as a chip comes down or goes home, not at the next second. */
  protected moved(now: number) {
    const sig = this.up ? `${this.up.key}:${this.up.phase === "result" ? this.telling(this.up.key, now) : this.landed(now).map((x) => `${x.who}${x.answer}${x.bet}`).join()}:${this.inAlready(now).length}` : "";
    if (sig !== this.drawnAs) (this.drawnAs = sig), this.touch();
  }
  /** Being told, with its chips still on the table: what it did is in nobody's points till they've gone home (table.tsx plays it; told.ts has its times). */
  protected telling(id: string, now: number): boolean {
    const up = this.up;
    return up?.phase === "result" && (up.key === id || !!up.also?.includes(id)) && now - up.since < (up.also?.length ? HOME_MS / 2 : this.skipping ? HOME_MS * 0.5 : HOME_MS);
  }
  /** What the computers say to the one that's up, worked out once: it's looked for ten times a second. */
  private saidOnce: { key: string; all: PointAnswer[] } | null = null;
  protected botsOn(a: Asked, bots: () => Computer[], now: number): PointAnswer[] {
    if (this.saidOnce?.key !== a.q.id) this.saidOnce = { key: a.q.id, all: this.botsSay(bots(), a, this.calls(now)) };
    return this.saidOnce.all;
  }
  /** What the others have on the one that's up, as far as this screen's got: nobody's till yours is, or its time's gone. */
  landed(now: number): PointAnswer[] {
    const [a, up] = [this.current, this.up];
    if (!a || !up || up.phase === "ask") return [];
    const all = this.botsOn(a, () => COMPUTERS, now);
    return up.phase === "mine" ? all.slice(0, Math.floor((now - (this.placedAt?.key === up.key ? this.placedAt.at : up.since)) / BOT_MS)) : all;
  }

  // ---- what's fair (call-fair.ts) ----

  /** The snap that settled one or changed it, as far as this screen's got, and why it's off, if it is: worked out again as the game's read: any play of it can be put right, not only the last. */
  private fairs: { sig: string; of: Map<string, { changes: number | null; off: ReturnType<typeof offOf> }> } | null = null;
  private fairOf(a: Asked) {
    const plays = this.plays;
    const sig = `${plays.length}:${this.asRead}`;
    if (this.fairs?.sig !== sig) this.fairs = { sig, of: new Map() };
    let f = this.fairs.of.get(a.q.id);
    if (!f) this.fairs.of.set(a.q.id, (f = this.mode === "back" ? { changes: null, off: null } : { changes: changesAt({ ...a.q, opened: this.askedOf(a) }, plays), off: offOf({ sides: this.facts.sides, people: Object.values(this.facts.people) }, a.q, plays) }));
    return f;
  }
  /** When it was asked, by the clock the snap's told by; null where nothing here can say. */
  protected askedOf(a: Asked): number | null {
    return this.lag > 0 && this.lag < FEED_MOST_MS ? (a.from ?? null) : null;
  }
  /** Called off: what's come of it says so, or it had begun before anybody was asked. */
  protected offNow(a: Asked): { why: OffWhy; at: number; who?: string } | null {
    const { changes, off } = this.fairOf(a);
    const from = this.askedOf(a);
    return off ?? (changes != null && from != null && changes <= from ? { why: "late", at: changes } : null);
  }
  /** What somebody'd said by the snap: their last before it, or nothing. */
  protected stood<T extends { answer: string; bet: number }>(a: Asked, x: T, at: number | undefined, behind = 0, was: Given["was"] = undefined): T | null {
    const { changes } = this.fairOf(a);
    if (changes == null || at == null || !tooLate(at, behind, changes)) return x;
    const had = was?.findLast((w) => !tooLate(w[2], behind, changes));
    return had ? { ...x, answer: had[0], bet: had[1] } : null;
  }
  /** Yours, held to it. */
  protected judge() {
    if (this.mode === "back") return;
    for (const a of this.saved.asked) {
      if (!a.mine || a.told || this.askedOf(a) == null) continue;
      const x = this.stood(a, a.mine, a.mine.at, 0, a.mine.was);
      if (!!a.late !== !x) (a.late = !x), this.touch();
      if (x && x.answer !== a.mine.answer) (a.mine = { answer: x.answer, bet: x.bet, t: a.mine.t }), this.touch();
    }
  }

  /** When the next one comes, for whoever's looked away (ask-pace.ts nextAsk), its count as this phone's clock has it. Null while there's nothing to say: played back, or well before it starts. */
  next(now: number): Next | null {
    if (this.mode === "back" || this.stopped) return null;
    const o = { plays: this.plays, asked: this.saved.asked.map((a) => ({ at: a.q.at, off: !!this.offNow(a) })), quiet: this.firstAt(), over: this.ended, starts: this.facts.starts };
    const n = this.paced ? nextAsk(this.facts.league, o) : this.plays.length ? nextCall(o) : null;
    const at = n?.at == null ? null : this.here(n.at);
    // (Nothing's being played yet: a count once it's nearly here, and nothing before that.)
    if (!n || (!this.plays.length && at != null && !(at > now && at - now < SOON_MS))) return null;
    return at != null && at > now ? { k: "at", at } : { k: n.k, ...(n.part && { part: n.part }) };
  }
  /** The one you walked in on: it quiets the rest for longer. */
  protected firstAt(): number | null {
    return this.saved.first?.at ?? null;
  }
  /** A moment of the game's, as this phone's clock has it once it's on this screen. */
  protected here(t: number): number {
    return t;
  }

  /** Called off while it's up, answered or not: said there and then, and its chips go home. */
  protected dead(now: number): boolean {
    const [a, up] = [this.current, this.up];
    if (!a || a.told || !up || up.phase === "result" || !this.offNow(a)) return false;
    a.gone = true;
    this.tell(a);
    // The one you walked in on keeps the rest away for longer: called off, it doesn't.
    if (this.saved.first && a.q.text === this.saved.first.text) this.saved.first = null;
    this.raise("result", up.key, now, RESULT_MS);
    return true;
  }
  protected tell(a: Asked) {
    a.told = true;
  }

  protected step(now: number) {
    if (this.dead(now)) return;
    const up = this.up;
    const a = this.current;
    if (up?.phase === "ask") {
      if (!a || !this.answerable(a, now) || (!this.heldUp(up) && now - up.since >= up.ms)) this.letGo();
      return;
    }
    if (up?.phase === "mine") {
      if ((!this.heldUp(up) && now - up.since >= up.ms) || !a || !this.answerable(a, now)) this.raise("closed", up.key, now, CLOSED_MS);
      return;
    }
    if (up) {
      if (now - up.since >= up.ms) this.put(now);
      return;
    }
    // Live, a game moves by the second: twice in one is often enough to look, and a phone's battery has to last it.
    if (this.mode === "live") {
      if (now - this.lookedAt < 500 && now >= this.lookedAt) return;
      this.lookedAt = now;
    }
    const s = this.saved;
    if (!Number.isFinite(s.joined)) s.joined = this.moment(now);
    if (this.mode === "live") this.gather();
    // One thing at a time: what's just settled, then what's asked.
    const news = this.news(now);
    if (news) {
      news.told = true;
      // Whatever else the same play settled is said with it, once.
      const also: string[] = [];
      for (let x = this.news(now); x && also.length < 4; x = this.news(now)) (x.told = true), also.push(x.q.id);
      this.settleQuietly(now);
      this.raise("result", news.q.id, now, (this.skipping ? SKIP_RESULT_MS : RESULT_MS) + also.length * 1_300);
      if (also.length && this.up) this.up = { ...this.up, also };
      return;
    }
    this.settleQuietly(now);
    const due = this.due(now);
    if (due) return this.ask(due, now);
    if (this.mode === "live") {
      if (this.ended && (this.off || this.drawn(now).length === this.plays.length) && now - Math.max(this.opened, this.came?.at ?? 0) > DRAWN_MS) this.finish();
      return;
    }
    const wait = now - this.playAt;
    if (this.ended) {
      if (wait >= BEAT_MS) this.finish();
      return;
    }
    if (wait < this.dwell()) return;
    s.upTo++;
    this.playAt = now;
    this.touch();
  }

  /** How long the play you're on is up: a score longer, a stoppage less, and the whole game about what the door says. */
  protected dwell(): number {
    if (this.skipping) return SKIP_MS;
    const plays = this.facts.plays;
    const at = this.saved.upTo - 1;
    const each = Math.max(3_800, Math.min(6_500, GAME_MS / plays.length));
    const p = plays[at];
    if (!p) return each;
    if (STOPPED.test(p.kind)) return each * 0.5;
    const before = Object.values(plays[at - 1]?.score ?? {}).reduce((n, v) => n + v, 0);
    return Object.values(p.score).reduce((n, v) => n + v, 0) !== before ? each * 1.5 : each;
  }

  protected touch = () => void this.version++;
  protected raise(phase: Phase, key: string, now: number, ms: number) {
    this.up = { phase, key, since: now, ms };
    this.touch();
  }
  protected put(now: number) {
    this.up = null;
    this.playAt = Math.max(this.playAt, now - BEAT_MS);
    this.touch();
  }
  protected finish() {
    this.finished = true;
    this.saved.done = true;
    this.touch();
  }

  // ---- the questions ----

  /** The one that's up. */
  get current(): Asked | null {
    return this.up ? (this.saved.asked.find((a) => a.q.id === this.up!.key) ?? null) : null;
  }

  /** What's to be asked now. */
  protected due(now: number): CallPrompt | null {
    const s = this.saved;
    if (this.ended) return null;
    if (this.mode === "back" && !this.skipping && now - this.playAt < BEAT_MS) return null;
    // Asked as you left, and still open.
    const left = s.asked.find((a) => a.seen && !a.gone && !a.mine);
    if (left) {
      if (this.answerable(left, now)) return left.q;
      left.gone = true;
    }
    const last = this.plays[this.plays.length - 1];
    const all = this.prompts();
    const at = this.moment(now);
    // Played back, whatever was asked at the play that's up, and before the first of them the one from before the kickoff (unless the kickoff's own run settled it).
    const up = this.plays.length - 1;
    const here = this.mode === "back" ? all.find((q) => ((i) => (i === up || (i === -1 && !up)) && !this.askedAt(q) && changesAt(q, this.plays) == null)(playAsked(q, this.plays))) : questionNow(all, this.plays, at);
    if (here && !this.askedAt(here) && wants(this.often, here)) return here;
    if (this.often === "none") return null;
    // Nothing's been asked yet: the best there is this moment, never five minutes of waiting for the next break.
    if (s.asked.some((a) => a.seen)) return null;
    if (last && extraTime(this.facts.league, last.period)) return null;
    const q = firstAt(this.input(), at);
    if (!q) return null;
    s.first = { at: q.at, text: q.text };
    return q;
  }

  protected ask(q: CallPrompt, now: number) {
    const s = this.saved;
    const had = s.asked.find((a) => a.q.id === q.id);
    if (had) had.seen = true;
    else s.asked.push({ q, seen: true, gone: false, mine: null, told: false, from: now });
    this.skipping = false;
    this.heldAt = null;
    this.back = null;
    this.raise("ask", q.id, now, ASK_MS[this.mode]);
  }

  /** Whether an answer still counts: nothing's settled it, nor changed it, nor called it off. */
  protected answerable(a: Asked, now: number): boolean {
    void now;
    if (this.mode === "back") return changesAt(a.q, this.plays) == null;
    return !this.ended && this.fairOf(a).changes == null && !this.offNow(a);
  }

  protected letGo() {
    const a = this.current;
    if (a) {
      a.gone = true;
      a.told = true;
    }
    this.up = null;
    this.touch();
  }
  /** Yours to put away: it goes by, and costs nothing. */
  pass(now: number) {
    if (this.up?.phase === "ask") this.letGo();
    else if (this.up) this.put(now);
    this.tapped?.();
  }

  /** The chips on your answer, or in your hand till there's one. */
  get pile(): number[] {
    const a = this.current;
    return a ? handOf(this.hand, a.q.id, a.mine && !a.late ? a.mine.bet : null, a.q.make) : [];
  }
  /** What's up and still to be answered, or changed. */
  protected touchable(now: number): Asked | null {
    const [a, up] = [this.current, this.up];
    return a && (up?.phase === "ask" || up?.phase === "mine") && this.answerable(a, now) ? a : null;
  }
  /** A tap on an answer: all that's in hand goes on it, or the middle chip, and what was on the other one goes across. */
  choose(answer: string, now: number) {
    const a = this.touchable(now);
    if (!a) return;
    const [pile, bet] = [this.pile, this.stake(now)];
    this.hand = { key: a.q.id, pile: sumOf(pile) === bet ? pile : bet ? [bet] : [] };
    if (a.mine?.answer !== answer || a.mine.bet !== bet || a.late) this.place(a, { answer, bet }, now);
    this.tapped?.();
  }
  /** Another chip on it, or as much of one as there's room for. */
  chip(n: number, now: number) {
    const a = this.touchable(now);
    if (a) this.pileUp(a, addChip(this.pile, n, this.left(now), mostOf(a.q.make)), now);
  }
  /** The last one back. */
  less(now: number) {
    const a = this.touchable(now);
    if (a) this.pileUp(a, this.pile.slice(0, -1), now);
  }
  private pileUp(a: Asked, pile: number[], now: number) {
    if (pile.length === this.pile.length) return;
    this.hand = { key: a.q.id, pile };
    if (a.mine && !a.late && this.up!.phase === "mine") this.place(a, { answer: a.mine.answer, bet: sumOf(pile) }, now);
    else this.touch();
    this.tapped?.();
  }
  /** Yours, as it is now. */
  protected place(a: Asked, x: { answer: string; bet: number }, now: number) {
    const [m, up] = [a.mine, this.up!];
    a.mine = { ...x, t: Math.max(a.q.at, Math.round(this.moment(now))), at: now, ...(m?.at != null && { was: changed(m.was, [m.answer, m.bet, m.at] as [string, number, number]) }) };
    if (this.placedAt?.key !== up.key) this.placedAt = { key: up.key, at: now };
    if (this.mode === "back") return this.raise("mine", up.key, now, MINE_MS);
    this.up = { ...up, phase: "mine" };
    this.touch();
  }
  /** A finger or the focus on it, and off it again. */
  hold(on: boolean, now: number) {
    if (on === (this.heldAt != null)) return;
    const up = this.up;
    if (!on && up && this.heldUp(up)) this.up = { ...up, since: up.since + Math.max(0, now - Math.max(this.heldAt!, up.since)) };
    this.heldAt = on ? now : null;
    this.touch();
  }
  /** Its time stands still while there's a finger on it: till you've answered, and played back after that too. */
  private heldUp = (up: Up) => this.heldAt != null && (up.phase === "ask" || (up.phase === "mine" && this.mode === "back"));
  get held() {
    return this.heldAt != null;
  }
  /** Straight to the next question. */
  skip() {
    this.skipping = true;
    this.touch();
    this.tapped?.();
  }

  // ---- how each stands ----

  standing(a: Asked, now: number): Stood {
    const plays = this.drawn(now);
    // Called off comes before anything that came of it, and at once: there's nothing being drawn on the field that it would give away.
    const dead = this.mode === "live" ? this.offNow(a) : null;
    if (dead) return { answer: "off", at: dead.at, now: null, both: null, why: dead.why, ...(dead.who && { who: dead.who }) };
    const over = this.ended && !this.off && plays.length === this.plays.length;
    const last = plays[plays.length - 1];
    const sig = `${plays.length}:${this.asRead}:${over}:${this.off}`;
    if (sig !== this.standsOf) {
      this.stands.clear();
      this.standsOf = sig;
    }
    let st = this.stands.get(a.q.id);
    if (!st) {
      st = standingOf(a.q.make, plays, over);
      // Called off: whatever wasn't known by then counts for nobody.
      if (this.off && !st.answer) st = { ...st, answer: "off", at: timeOf(last) };
      this.stands.set(a.q.id, st);
    }
    return st;
  }

  /** One of yours that's just settled and hasn't been told, the first to. */
  protected news(now: number): Asked | null {
    const of = this.saved.asked.filter((a) => a.mine && !a.told && this.standing(a, now).answer);
    const first = of.sort((a, b) => (this.standing(a, now).at ?? 0) - (this.standing(b, now).at ?? 0))[0] ?? null;
    const at = first && this.standing(first, now).at;
    if (first && this.mode === "live" && at != null && this.moment(now) - at > NEWS_MS && !this.ended && !this.standing(first, now).why) first.told = true;
    return first?.told ? null : first;
  }
  /** Results nobody has to be told: of the ones you let go by. */
  protected settleQuietly(now: number) {
    for (const a of this.saved.asked) if (!a.mine && !a.told && a.gone && this.standing(a, now).answer) a.told = true;
  }

  /** Every question so far with everyone's answers, as the points have it. One of yours whose result you haven't been told is still open, and one
   *  that's being told is till its chips are home. `all`: that one too (what it's about to say it did). */
  calls(now: number, all = false): PointCall[] {
    const out: PointCall[] = [];
    for (const a of this.saved.asked) {
      const st = this.standing(a, now);
      const known = st.answer && (a.told || !a.mine) && (all || !this.telling(a.q.id, now));
      const answers = this.botsSay(COMPUTERS, a, out);
      if (a.mine && !a.late) answers.push({ who: YOU, name: "You", you: true, answer: a.mine.answer, bet: a.mine.bet, t: a.mine.t });
      out.push({ at: a.q.at, odds: a.q.odds, right: known ? [st.answer!] : null, off: !!known && st.answer === "off", settled: known ? (st.at ?? a.q.at) : null, answers });
    }
    return out;
  }

  /** What some computers say to one, each betting what it had when this was asked: only what was settled by then. */
  protected botsSay(bots: Computer[], a: Asked, before: PointCall[]): PointAnswer[] {
    const then = before.map((c) => (c.settled != null && c.settled <= a.q.at ? c : { ...c, right: null, off: false, settled: null }));
    return bots.flatMap((c) => {
      const l = ledgerOf(then, c.id);
      const said = a.q.odds && answerOf(c, `${this.saved.event}:${a.q.id}`, a.q.odds, l.bank, l.left, chipsOf(a.q.make));
      return said ? [{ who: c.id, name: c.name, you: false, answer: said.answer, bet: said.bet, t: a.q.at }] : [];
    });
  }

  /** What's left to bet, with the one that's up put back. */
  left(now: number): number {
    const i = this.saved.asked.indexOf(this.current!);
    return ledgerOf(this.calls(now).map((c, k) => (k === i ? { ...c, answers: c.answers.filter((x) => !x.you) } : c)), YOU).left;
  }
  /** What's on it, or what a tap on an answer would put there. */
  stake(now: number): number {
    const a = this.current;
    return a ? stakeIn(this.pile, !!a.mine && !a.late, this.left(now), a.q.make) : 0;
  }

  /** What's kept, as it stands. */
  save(now: number): Saved {
    this.saved.bank = ledgerOf(this.calls(now, true), YOU).bank;
    return this.saved;
  }

  /** Your bet on one, as it counts. */
  betOn(a: Asked, now: number): Bet | null {
    return ledgerOf(this.calls(now, true), YOU).bets.get(this.saved.asked.indexOf(a)) ?? null;
  }

  /** Whoever else is playing. */
  /** Who's in the running, and the list with only their answers in it: here, everybody. */
  split(now: number): { all: PointCall[]; inIt: { id: string; name: string }[]; not: { id: string; name: string }[] } {
    return { all: this.calls(now), inIt: this.others(now), not: [] };
  }
  others(now: number): { id: string; name: string }[] {
    return void now, COMPUTERS;
  }
  /** In a room, and nobody can hear this phone. */
  get dark() {
    return false;
  }
  /** Who's answered the one that's up, while it isn't said what: yours isn't on it yet. */
  inAlready(now: number): { who: string; name: string; bot?: boolean }[] {
    const up = this.up;
    return up?.phase === "ask" ? COMPUTERS.slice(0, Math.floor((now - up.since) / 900)).map((c) => ({ who: c.id, name: c.name, bot: true })) : [];
  }
  /** In a room, who's still to answer. */
  thinking(now: number): { name: string }[] {
    return void now, [];
  }
  /** The table: everyone who's playing, you and every computer in it from the start. */
  table(now: number): NightRow[] {
    return standings(this.calls(now), this.others(now));
  }
  /** How many of yours are settled, and right. */
  count(now: number) {
    const { right, decided } = countOf(this.calls(now));
    return { right, of: decided };
  }
}

/** What a bet did to a bank. */
export const netOf = (b: Bet | null | undefined) => (b?.came === "won" ? b.win : b?.came === "lost" ? -b.bet : 0);

/** call-points.ts tableOf, with whoever hasn't answered yet in it at 200: here everyone's playing from the start. */
export function standings(calls: PointCall[], others: { id: string; name: string }[] = COMPUTERS): NightRow[] {
  const rows = tableOf(calls);
  for (const p of [...others, { id: YOU, name: "You" }])
    if (!rows.some((r) => r.who === p.id)) rows.push({ who: p.id, name: p.name, you: p.id === YOU, bank: START, right: 0, of: 0, place: null });
  return placed(rows);
}
/** Who won, as the last page says it: by name, by both where two have as many (it said "Gus wins the night" over Max's same 254, 2026-12-24), and more
 *  than two by how many. */
export function wonWords(rows: NightRow[], name: (r: NightRow) => string, what: string): { big: string; line: string | null } {
  const top = rows.filter((r) => r.place === 1);
  if (!top.length) return { big: "All level", line: null };
  if (top.length === 1) return { big: name(top[0]), line: `wins ${what}` };
  return top.length === 2 ? { big: top.map(name).join(" and "), line: "tie for the win" } : { big: `${top.length} tie`, line: "for the win" };
}
/** The most points first, each with their place: shared by whoever has as many, and nobody's while everybody has the same. */
export function placed(rows: NightRow[]): NightRow[] {
  rows.sort((a, b) => b.bank! - a.bank! || b.right - a.right || Number(b.you) - Number(a.you) || a.name.localeCompare(b.name));
  const level = rows.every((r) => r.bank === rows[0].bank);
  rows.forEach((r, i) => {
    const over = rows[i - 1];
    r.place = level ? null : over && over.bank === r.bank ? over.place : i + 1;
  });
  return rows;
}
