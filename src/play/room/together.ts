// A game played with a room (docs/PLAN-guests.md, "A room"): Alone's own football, results and points (alone.ts), with the room's clock for its
// questions and everybody's answers for the computers'. What each thing came to is worked out here, from this phone's own plays and the room's
// list; the room never says, and what another phone claims is never read.
//
// Everything waits for your television. How far behind it is, is yours to say (`behind`, seconds), and then nothing reaches this screen before
// its time on it: a play, so what a play settled, the points, the table and who's in front; and whatever a person did, said or is called
// (`shown`), unless they were as far behind themselves. A question comes with the break it's asked at, and you've as long to answer as anybody:
// a minute, or till a play that changes it is on your television. An answer given after its snap had been, whoever's it is, is nobody's (call-fair.ts):
// every phone works that out from the same three things, when the ball was snapped, when they tapped, and how far behind they'd said they were.
// Half-time is the one stretch of a game with nothing to give away: once it's half-time on your television too, trivia and what's said come to
// everybody at once (half.ts).
import { ASK_WAS_MS, ASKS, BEHIND_MAX, changed, HALF, LATE_MS, LOBBY, type Askers, type Call, type Line, type Said, type Who } from "../../../rooms/src/protocol";
import { IN_TIME_MS, inOrder } from "../../lib/sports/ask-line";
import { askedAt as whereAsked, asksOf as asksFor, dueAt, EVEN, questionsOf as asksNow, THEIRS, theirTurn, wants, type AskItem } from "../../lib/sports/ask-pace";
import { NAMED_MOST } from "../../lib/sports/ask-words";
import { changesAt } from "../../lib/sports/call-fair";
import { offOf, opened, promptNow, promptsOf, SAME_BREAK_MS, type CallPrompt } from "../../lib/sports/call-prompt";
import { ledgerOf, type NightRow, type PointAnswer, type PointCall } from "../../lib/sports/call-points";
import { OLD_MS } from "../../lib/sports/live";
import { withNone, type Put } from "../../lib/sports/tv-game";
import type { Copy } from "../../lib/game/tv-clock";
import { backAfter } from "../../lib/game/watch-saved";
import type { ProjectedPlayer } from "../../lib/sports/projections";
import type { Play } from "../../lib/sports/sport";
import { COMPUTERS, isBot, TABLE, type Computer } from "../computers";
import { Alone, AWAY_MS, fresh, placed, standings, YOU, type Asked } from "../alone";
import { linesOf } from "../espn";
import { inputOf, type Facts } from "../facts";
import { comeTo, type Came } from "./along";
import { calledIn, Half, halfOf, still, type HalfNow, type HalfTime } from "./half";
import { DRIP_MS } from "./fans";
import type { RoomLink } from "./link";
import { BEAT_MS, bodyOf, checked, clean, costsOf, firstOf, pacedOf, promptOf, questionsOf, reachedAt, RESULT_MS, timeOf } from "./questions";
import { dealt, type Pool } from "./trivia";
import { extraTime } from "../times";

/** Everyone's answers are up this long, once it's shut. */
const CLOSED_MS = 3_200;
/** They come within this of its shutting, or it goes on without them. */
const THEIRS_MS = 2_500;
/** A play's seen before anything's said about it. */
const DRAWN_MS = 5_000;
/** The most the room's told of how far behind a television is (rooms/src/room.ts "behind"). */
const FURTHEST = 600;
/** ESPN has a play about this long after it happened: how old one is that was there before you were. */
const FEED_MS = 15_000;
const FEED_MAX_MS = 60_000;
/** A size changed again within this is one change. */
const SIZE_MS = 600;
/** A phone waits its turn to name a break, so one or two do and the rest needn't. */
const TURN_MS = 1_600;

/** What's yours of a room's night, kept on the phone (keep.ts). */
export interface Mine {
  /** `at`: when it was tapped, by the room's clock. */
  answers: Record<string, { answer: string; bet: number; at?: number; /** What it was before it was changed. */ was?: Said["was"] }>;
  /** Told what came of them. */
  told: string[];
  behind: number;
  /** Stopped, since when by this phone's clock: nothing after that gets here till it goes on. */
  stopped?: number;
  /** And why, where they didn't stop it: gone from it a few minutes, or for so long it's all covered; or it's where they've said they left it, and their television has to be put there. */
  stand?: "gone" | "away" | "put";
  /** When this phone last had it in sight, going (public rooms). */
  last?: number;
  /** How they're watching it, where that isn't live (lib/game/tv-clock.ts Copy). */
  copy?: Copy;
  /** Where they last told us their television was, and what it was taken to the start of (lib/sports/tv-game.ts Put). */
  put?: Put;
  /** What you've tapped of the trivia question that's up. */
  tap?: { k: number; a: 0 | 1 };
}

/** What people can ask here, as it stands on this screen (asking.tsx). */
export interface Asking {
  /** Nobody can just now, and why: your typing's been turned off, there's no time left in the game, you've asked all you can tonight, or there's no signal. */
  shut: "hush" | "over" | "lots" | "dark" | null;
  /** What there is to ask, and who's waiting on each: you, or anybody else. */
  items: (AskItem & { mine: boolean; by: Askers | null })[];
  /** Yours, while it waits, with whoever's asking it with you; and those that come before it, the next first. */
  mine: { item: AskItem | null; by: Askers; ahead: Askers[] } | null;
  /** Whose is next, where it isn't yours. */
  next: Askers | null;
  /** They're strangers, or too many to name. */
  counted: boolean;
  /** Where they come: "ad breaks". */
  at: string;
}

export class Together extends Alone {
  readonly room = true;
  readonly link: RoomLink;
  readonly mine: Mine;
  private readonly turn = Math.random() * TURN_MS;
  private readonly fine = new Map<string, boolean>();
  private costs: number[] | null = null;
  private costsOf = "";
  private reached = 1;
  private readonly seenAt = new Map<string, number>();
  /** How long a play takes to get here from when it happened, at its longest. */
  private feed = FEED_MS;
  private named = new Map<string, number>();
  private noneTill = 0;
  private saying: ReturnType<typeof setTimeout> | null = null;
  private theirs = "";
  /** The room's time as you came in: what was over by then is no news. */
  private readonly cameIn: number;
  /** Gone from this moment of the room's till you're back. */
  private gone: number | null = null;
  /** When each play came up here, and what came of each question was said (the room's time): the column's order. */
  private readonly ups = new Map<string, number>();
  private readonly toldWhen = new Map<string, number>();
  upAt = (id: string) => this.ups.get(id) ?? 0;
  toldAt = (id: string) => this.toldWhen.get(id) ?? 0;
  /** When a line reached this screen. */
  lineAt = (l: Line) => this.cameHere(`l${l.id}`, l.who === this.link.s.me ? l.t + Math.max(0, Math.min(FURTHEST, this.behind) - (l.b ?? 0)) * 1_000 : this.reachedAt(l.t, l.b));
  /** Whoever came in, the same. */
  joinedAt = (key: string, t: number, theirs = 0) => this.cameHere(key, this.reachedAt(t, theirs));
  /** Here once, it's kept when it came: paused for five minutes, everything said before that would otherwise go under every play there'd been. */
  private readonly cameAt = new Map<string, number>();
  private cameHere(key: string, t: number): number {
    const had = this.cameAt.get(key);
    if (had != null) return had;
    if (this.at(this.lookNow) >= t) this.cameAt.set(key, t);
    return t;
  }
  /** The same for anything else somebody did at `t`: `theirs` is how far behind they were. */
  reachedAt = (t: number, theirs = 0) => (this.quiet(t, theirs) ? Math.max(t, this.upAt(this.halfAll!.id)) : t + (Math.max(0, this.behind - theirs) + this.onPurpose) * 1_000);
  /** What a fan's said on Reddit: from when it's on this screen, and where it goes in the column. Never before the play it was said after is up here, whatever the feed made of either; and
   *  after that play, though the comment was typed before the play had got to anybody's phone. */
  fan(c: { at: number; sub?: string; text?: string }): { from: number; t: number } {
    const all = this.facts.plays;
    let i = all.length - 1;
    while (i >= 0 && !(timeOf(all[i]) <= c.at)) i--;
    const up = i < 0 ? 0 : (this.ups.get(all[i].id) ?? Infinity);
    return { from: Math.max(c.at + Math.max(DRIP_MS, this.behind * 1_000), up), t: this.cameHere(`f${c.sub}/${c.at}/${c.text}`, Math.max(c.at + this.behind * 1_000, up + 1)) };
  }
  /** Put away by you before it shut. */
  private passed = new Set<string>();
  kept: (() => void) | null = null;

  constructor(o: { facts: Facts; averages?: ProjectedPlayer[]; pool?: Pool | null; link: RoomLink; mine: Mine; mode: "live" | "back"; now: number }) {
    super({ facts: o.facts, averages: o.averages, saved: fresh(o.facts.event, o.mode, o.now), now: o.now });
    this.pool = o.pool ?? null;
    this.link = o.link;
    this.mine = o.mine;
    for (const p of o.facts.plays) this.seenAt.set(p.id, Math.min(o.now, timeOf(p) + FEED_MS || o.now));
    this.cameIn = this.at(o.now);
    this.sync(o.now);
    // Opened again on one that's gone on without them: stopped where they left it.
    if (this.mine.stand === "away") this.hide(o.now);
    else if (this.mine.last) this.goneFrom(this.mine.last, o.now);
  }

  private at = (now: number) => this.link.time(now);
  /** How far behind their television is, in seconds; stopped, further with every one that goes by. */
  get behind() {
    return this.mine.behind + (this.mine.stopped == null ? 0 : Math.max(0, this.lookNow - this.mine.stopped) / 1_000);
  }
  setBehind(s: number, now: number) {
    this.mine.behind = Math.max(0, Math.round(s));
    this.from = null;
    // (The room takes up to ten minutes of it, and gives nobody more than one to answer in: further back than that they're watching, with nothing to answer.)
    this.link.send({ k: "behind", s: Math.min(FURTHEST, this.mine.behind) });
    this.moved1(now);
  }
  private moved1(now: number) {
    this.kept?.();
    this.sync(now);
    this.touch();
    this.tapped?.();
  }

  // ---- where you are, in a public room (where.tsx) ----

  /** A public room's live game has the watch along's own clock: stopped, covered, or put to what their television says. */
  get placed(): boolean {
    return this.mode === "live" && this.link.open;
  }
  get stoppedAt(): number | null {
    return this.mine.stopped ?? null;
  }
  get stand() {
    return this.mine.stand ?? null;
  }
  /** Stopped, as of `since`; covered, they're away, as somebody with the phone in their pocket is. */
  stop(since: number, now: number, stand?: Mine["stand"]) {
    this.mine.stopped ??= Math.min(since, now);
    this.mine.stand = stand;
    if (stand === "away") this.hide(now);
    this.moved1(now);
  }
  /** Nobody's been here since then (new/watch/touch.ts says when). Live it just goes on, till it's been long enough to have slept through; on a recording nothing that came since is shown till they've said. */
  goneFrom(since: number, now: number): boolean {
    const is = backAfter(now - since, true);
    if (!this.placed || this.mine.stopped != null || this.finished || !this.plays.length || is === "on" || (is === "gone" && !this.mine.copy)) return false;
    return this.stop(since, now, is), true;
  }
  /** It's stopped where they left it, and their television's to be put there. */
  backThere(now: number) {
    this.mine.stand = "put";
    this.show(now);
    this.moved1(now);
  }
  /** On from where it stopped; `on`: as if it never had. */
  go(now: number, on = false) {
    const b = on ? this.mine.behind : this.mine.behind + Math.max(0, now - (this.mine.stopped ?? now)) / 1_000;
    delete this.mine.stopped;
    delete this.mine.stand;
    this.show(now);
    this.setBehind(b, now);
  }
  /** Put somewhere: a moment of the game by this phone's clock, and how they're watching (none: live, so far behind it). Stopped, it stays stopped there. */
  putTo(at: number, now: number, o: { copy?: Copy; to?: number | null; stand?: "put" } = {}) {
    this.mine.copy = o.copy;
    this.mine.put = o.copy && { at, to: o.to ?? null };
    if (this.mine.stopped != null) {
      this.mine.stopped = now;
      this.mine.stand = o.stand;
      this.show(now);
    }
    this.setBehind((now - at) / 1_000, now);
  }
  /** How they're watching, put back as it was. */
  setCopy(copy?: Copy, put?: Put) {
    this.mine.copy = copy;
    this.mine.put = put;
  }
  /** When a play got to this phone. */
  timeHere = (id: string) => this.seenAt.get(id) ?? 0;
  /** Where their clock is among the plays (`timed`). */
  get spot(): number {
    return this.lookNow - this.behind * 1_000;
  }
  /** What the clock would be at if it had never stopped, and whether that's past the end. */
  ran(now: number): { at: number; over: boolean } {
    const at = now - this.mine.behind * 1_000;
    return { at, over: (this.over || this.off) && this.facts.plays.every((p) => (this.seenAt.get(p.id) ?? 0) <= at) };
  }
  /** None in theirs: each break's passed by itself (lib/sports/tv-game.ts withNone), looked at once a second. */
  private from: { at: number; wall: number } | null = null;
  private noneAt = 0;
  private none(now: number) {
    if (this.mine.copy !== "stream" || this.mine.stopped != null || now - this.noneAt < 1_000) return;
    this.noneAt = now;
    this.from ??= { at: now - this.mine.behind * 1_000, wall: now };
    const at = Math.min(now, withNone("football", this.timed(), this.from.at, now - this.from.wall));
    if (at - (now - this.mine.behind * 1_000) > 1_000) this.setBehind((now - at) / 1_000, now);
  }
  /** Every play there's been by when it got to this phone, which is the clock `behind` is counted on: what somebody's television is put to (lib/sports/tv-game.ts). */
  timed(): Play[] {
    return this.facts.plays.flatMap((p) => ((t) => (t == null ? [] : [{ ...p, at: new Date(t).toISOString() }]))(this.seenAt.get(p.id)));
  }

  // ---- what's reached this screen ----

  /** Whether something a person did at `t` (the room's time) has, on your television's time. `theirs`: how far behind they were. */
  shown(t: number, now: number, theirs = 0): boolean {
    return this.at(now) >= t + (Math.max(0, this.behind - theirs) + this.onPurpose) * 1_000;
  }
  /** On a recording what anybody said comes a minute late, on purpose: theirs runs when they play it and ours is a guess. */
  private get onPurpose() {
    return this.mine?.copy ? 60 : 0;
  }
  /** Half-time by every play there is, and by those this television's got to: kept for as long as the plays are the same. */
  private halves: { n: string; all: HalfTime | null; here: HalfTime | null } | null = null;
  private halfTime(): { all: HalfTime | null; here: HalfTime | null } {
    const [all, here] = [this.facts.plays, this.plays];
    const n = `${all.length}:${here.length}:${all[all.length - 1]?.id}`;
    if (this.halves?.n !== n) this.halves = { n, all: halfOf(all), here: halfOf(here) };
    return this.halves!;
  }
  private get halfAll() {
    return this.halfTime().all;
  }
  /** Said by somebody who's nearer the game than you are, with their television at half-time: "What a kick" isn't yours to read till your own has got
   *  there. From then on it's yours at once: nothing's happening that it could give away. */
  private quiet = (t: number, theirs = 0) => theirs < this.behind && still(this.halfAll, t - theirs * 1_000);
  /** Whether what a person said or did has reached this screen. */
  private heard = (t: number, now: number, theirs = 0) => (this.quiet(t, theirs) ? !!this.halfTime().here : this.shown(t, now, theirs));
  people(now: number): Who[] {
    return this.link.s.who.filter((w) => w.id === this.link.s.me || this.heard(w.came, now, w.behind));
  }
  lines(now: number): Line[] {
    const out = new Set(this.link.s.who.filter((w) => w.out).map((w) => w.id));
    return this.link.s.lines.filter((l) => !out.has(l.who) && (l.who === this.link.s.me || this.heard(l.t, now, l.b)));
  }
  others(now: number) {
    // Strangers walk in and out all night: one who left having answered nothing was never at the table, and nobody's "18th of 300" for them.
    const said = this.link.open ? new Set(this.link.s.calls.flatMap((c) => c.in)) : null;
    const passed = (w: Who) => !!said && !said.has(w.id) && (w.line === "left" || (w.line === "lost" && this.at(now) - w.since > LOBBY.gone));
    return [...this.people(now).filter((w) => w.id !== this.link.s.me && !passed(w)).map((w) => ({ id: w.id, name: w.name })), ...this.bots(now).map((b) => ({ id: b.id, name: b.name }))];
  }
  get started() {
    return this.link.s.meta?.started ?? null;
  }

  get plays(): Play[] {
    if (this.mode === "back") return this.facts.plays.slice(0, this.reached ?? 1);
    if (!this.mine || !this.behind) return this.facts.plays;
    const till = this.lookNow - this.behind * 1_000;
    const waits = (p: Play) => (this.seenAt.get(p.id) ?? 0) > till;
    // (ESPN writes some in late, before ones it's given already: that one waits, and what's been on the screen since stays on it.)
    return this.facts.plays.some(waits) ? this.facts.plays.filter((p) => !waits(p)) : this.facts.plays;
  }
  /** In a public lobby, the computers in the places nobody's come to. Somebody who's played and gone has theirs still: nobody's points turn into a
   *  computer's. */
  bots(now: number, before?: PointCall[]): Computer[] {
    const n = this.places(now);
    if (n <= 0) return [];
    const gone = this.leaving(before ?? this.points(now, COMPUTERS)).slice(0, COMPUTERS.length - n);
    return COMPUTERS.filter((c) => !gone.includes(c.id));
  }
  private places(now: number): number {
    if (!this.link.open) return 0;
    const said = new Set(this.link.s.calls.flatMap((c) => c.in));
    return TABLE - this.people(now).filter((w) => w.id === this.link.s.me || (!w.out && (w.line !== "left" || said.has(w.id)))).length;
  }
  /** The computers in the order they give their places up: as each person came, whichever was doing worst just then. By when that was and not how they stand
   *  now, so it's the same on every phone and one that's gone isn't back in another's place. */
  private leaving(calls: PointCall[]): string[] {
    const came = this.link.s.who.map((w) => w.came).sort((a, b) => a - b).slice(1, TABLE);
    const out: string[] = [];
    for (const t of came) {
      const then = calls.map((c) => (c.settled != null && c.settled <= t ? c : { ...c, right: null, off: false, settled: null }));
      const left = COMPUTERS.filter((c) => !out.includes(c.id)).map((c) => ({ id: c.id, bank: ledgerOf(then, c.id).bank }));
      out.push(left.reduce((a, x) => (x.bank <= a.bank ? x : a)).id);
    }
    return out;
  }
  get late() {
    return !this.link.open;
  }
  came2late(a: Asked, now: number) {
    return this.tooLate(now).some((x) => x.id === a.q.id);
  }
  /** How long after a question's shut an answer tapped in time is still taken (room.ts `held`): five minutes among friends, ten seconds among strangers. */
  private get lateMs() {
    return this.late ? LATE_MS : LOBBY.late;
  }
  private readonly noted = new Map<string, number>();
  /** Yours that were tapped in time and got there too late to count, and when that was known: said on your own screen, never just nothing. */
  tooLate(now: number): { id: string; at: number; snapped?: true }[] {
    if (this.link.way !== "in") return [];
    return this.saved.asked.flatMap((a) => {
      const c = this.callOf(a);
      // After the snap: it's here, and it's no use. (One that everybody's was too late for has been called off, and that's been said.)
      if (a.late && a.mine && !this.offNow(a)) {
        if (!this.noted.has(a.q.id)) this.noted.set(a.q.id, this.at(now));
        return [{ id: a.q.id, at: this.noted.get(a.q.id)!, snapped: true as const }];
      }
      if (!this.mine.answers[a.q.id]?.at || !c?.shut || !c.said || this.owed(a, now) || this.waits(a, now) || c.said.some((x) => x.who === this.link.s.me)) return [];
      if (!this.noted.has(a.q.id)) this.noted.set(a.q.id, this.at(now));
      return [{ id: a.q.id, at: this.noted.get(a.q.id)! }];
    });
  }
  get stopped() {
    return !!this.link.s.meta?.ended && !(this.mode === "back" ? this.reached >= this.facts.plays.length : this.over || this.off);
  }
  get ended() {
    if (this.mode === "back") return this.reached >= this.facts.plays.length && !this.link.s.meta?.run?.next;
    return (this.over || this.off) && this.plays.length === this.facts.plays.length;
  }
  /** The time the screen's drawn at: a play comes due between two looks at ESPN. */
  private lookNow = Date.now();

  moment(now: number): number {
    const last = this.plays[this.plays.length - 1];
    if (this.mode === "back") return super.moment(now);
    const at = timeOf(last);
    return Math.min(this.at(now) - this.behind * 1_000, Number.isFinite(at) ? at + (now - (this.seenAt.get(last!.id) ?? now) - this.behind * 1_000) : Infinity);
  }
  protected drawn(now: number): Play[] {
    const plays = this.plays;
    if (this.mode === "back") return now - this.playAt >= BEAT_MS || this.up ? plays : plays.slice(0, -1);
    if (this.ended && now - (this.seenAt.get(plays[plays.length - 1]?.id) ?? 0) > DRAWN_MS + this.behind * 1_000) return plays;
    const until = this.moment(now) - DRAWN_MS;
    return plays.filter((p) => !(timeOf(p) > until));
  }
  take(facts: Facts, o: { over: boolean; off: boolean; now: number }) {
    // One that's only new because nothing had come for a while (you were away, or there was no signal) got to everybody else's phone back then, and a television that's behind has had its seconds
    // since: counted from now, the clock stood where it was for all of them again. How long a play takes to get here is the longest it's taken lately, so none is up early.
    const [was, is] = [this.facts.freshAt, facts.freshAt];
    const gap = was != null && is != null && is - was > OLD_MS;
    for (const p of facts.plays) {
      if (this.seenAt.has(p.id)) continue;
      const age = this.at(o.now) - timeOf(p);
      this.seenAt.set(p.id, gap && age > this.feed ? o.now - (age - this.feed) : o.now);
      if (!gap && age > this.feed) this.feed = Math.min(age, FEED_MAX_MS);
    }
    super.take(facts, o);
  }

  // ---- the room's questions ----

  callOf = (a: Asked): Call | undefined => this.link.s.calls.find((c) => c.id === a.q.id);
  private get first() {
    // In a public lobby anybody can call theirs the first: it's the one this phone could have asked.
    // (Called off, it keeps nobody waiting: by the room's word, so that every phone would ask the same.)
    const c = this.link.s.calls.find((x) => x.first && !x.off && (!this.link.open || this.fine.get(x.id)));
    return c ? { at: c.body.at, text: c.body.text } : null;
  }
  get paced(): boolean {
    return pacedOf(this.link, this.at(this.lookNow));
  }
  /** This phone's own plays could have asked it, or enough of the rest's did. */
  private real(c: Call): boolean {
    const had = this.fine.get(c.id);
    if (had != null) return had || this.backed(c);
    const own = this.mode === "back" && [true, false].some((paced) => questionsOf(this.facts, this.averages, paced).some((x) => JSON.stringify(bodyOf(x.q)) === JSON.stringify(c.body)));
    // The first of them was asked with none before it.
    const ok = own || checked(c.body, !!c.first, this.facts, this.averages, this.mode === "back" ? this.firstBack() : c.first ? null : this.first);
    // What its players make a game can come after it did: asked again then, not left out for good.
    if (ok || (ok === false && this.averages.length)) this.fine.set(c.id, ok);
    return !!ok || this.backed(c);
  }
  /** One this phone wouldn't have asked, and the rest are answering: two of them at least, and a quarter of whoever's playing, which nobody can do
   *  alone. Everybody has to have the same night: of a hundred people, the phones that had left one question out said somebody else had won
   *  (2026-12-24). What nobody has, whoever sends it, is words of their own (`clean`). Never before its play has been here, or gone by. */
  private backed(c: Call): boolean {
    const others = c.in.filter((x) => x !== this.link.s.me).length;
    if (others < 2) return false;
    const playing = new Set(this.link.s.calls.flatMap((x) => x.in)).size;
    const here = this.link.s.who.filter((w) => !w.out && w.line !== "lost").length;
    if (others < Math.max(playing, here / 3) / 4 || !clean(c.body, this.facts)) return false;
    return whereAsked(promptOf(c.body), this.facts.plays) != null || timeOf(this.plays[this.plays.length - 1]) > c.body.at + 60_000;
  }
  private firstBack() {
    const b = this.link.s.meta?.run?.list?.[0]?.body;
    return b ? { at: b.at, text: b.text } : null;
  }
  learn(averages: ProjectedPlayer[]) {
    super.learn(averages);
    this.costsOf = "";
    // What couldn't be asked by what was known then is looked at again.
    for (const [id, ok] of this.fine) if (!ok) this.fine.delete(id);
  }

  /** The list as it stands, from the room's and what's yours. */
  private sync(now: number) {
    const s = this.saved;
    this.lookNow = now;
    if (this.mode === "back") this.roll(now);
    for (const p of this.plays) if (!this.ups.has(p.id)) this.ups.set(p.id, this.mode === "live" ? this.at((this.seenAt.get(p.id) ?? now) + this.behind * 1_000) : this.at(now));
    for (const c of this.link.s.calls) {
      if (s.asked.some((a) => a.q.id === c.id) || !this.real(c)) continue;
      // A touchdown can come twice, under another id with its extra point: the one the room had first stands.
      if (this.mode === "live" && s.asked.some((a) => Math.abs(a.q.at - c.body.at) < SAME_BREAK_MS && !this.callOf(a)?.off)) continue;
      const at0 = whereAsked(promptOf(c.body), this.facts.plays) ?? -1;
      if (at0 >= 0 && !this.plays.includes(this.facts.plays[at0])) continue;
      const a: Asked = { q: promptOf(c.body), seen: false, gone: false, mine: null, told: false };
      s.asked.push(a);
      // Known before you came in, or told before the page was opened again.
      a.told = this.mine.told.includes(c.id) || (c.t < this.cameIn - 20_000 && !!this.standing(a, now).answer);
      s.asked.sort((a, b) => a.q.at - b.q.at);
    }
    for (const a of s.asked) {
      const c = this.callOf(a);
      if (!c) continue;
      const said = c.said?.find((x) => x.who === this.link.s.me);
      const own = this.mine.answers[a.q.id];
      // What the room has of yours is what counts; till it shuts, what you've tapped.
      const [mine, at, b, was] = said ? [said, said.t, said.b, said.was] : c.shut && !this.owed(a, now) && !this.waits(a, now) ? [null] : own ? [own, own.at, this.mode === "live" ? Math.min(BEHIND_MAX, this.behind) : 0, own.was] : [null];
      const held = mine && this.stood(a, { answer: mine.answer, bet: mine.bet }, at, b, was);
      a.late = !!mine && !held;
      a.mine = mine && { ...(held ?? { answer: mine.answer, bet: mine.bet }), t: this.stamp(a, said ? said.t : this.at(now)) };
      a.gone = !!c.shut && !this.owed(a, now);
    }
    const sig = JSON.stringify([this.link.version, s.asked.length]);
    if (sig !== this.theirs) (this.theirs = sig), this.touch();
  }
  /** When an answer came, on the game's own time: played back that's the question's. */
  private stamp = (a: Asked, t: number) => (this.mode === "back" ? a.q.at : t);
  /** Till when it can be answered here: a television behind has its own seconds more, and the whole of them however quick the rest are (room.ts
   *  `until`); once yours is in, it's over when theirs are. */
  private till(c: Call): number {
    const late = this.mode === "live" ? Math.min(BEHIND_MAX, this.behind) * 1_000 : 0;
    if (c.off) return c.closes;
    const whole = c.whole ?? c.t + ASK_WAS_MS;
    return !late || (c.closes < whole && c.in.includes(this.link.s.me ?? "")) ? c.closes : whole + late;
  }
  /** Tapped, and on its way still: nothing's lost while the room would take it. */
  waits(a: Asked, now: number): boolean {
    const c = this.callOf(a);
    const own = this.mine.answers[a.q.id];
    return !!c && !!own?.at && (this.dark || this.sent.has(c.id)) && own.at <= this.till(c) && this.at(now) < this.till(c) + this.lateMs && !c.said?.some((x) => x.who === this.link.s.me);
  }
  /** Who's off the line and could still change the table, and till when: said on the last page. */
  outstanding(now: number): { names: string[]; until: number } | null {
    const at = this.at(now);
    const last = Math.max(0, ...this.link.s.calls.map((c) => c.closes));
    const until = last + this.lateMs;
    const out = !this.late ? [] : this.link.s.who.filter((w) => w.line === "lost" && !w.out && w.id !== this.link.s.me && w.since > last - LATE_MS);
    return at < until && out.length ? { names: out.map((w) => w.name), until: until - this.at(now) + now } : null;
  }
  /** Answers that came late, for the column: whose, to which, and when it was known here. */
  lates(now: number): { id: string; who: string; at: number }[] {
    return this.link.s.calls.flatMap((c) => (c.said ?? []).flatMap((x) => (x.late && x.who !== this.link.s.me && this.saved.asked.some((a) => a.q.id === c.id) && this.shown(x.late, now) ? [{ id: c.id, who: x.who, at: this.cameHere(`w${c.id}${x.who}`, x.late + this.behind * 1_000) }] : [])));
  }
  private owed = (a: Asked, now: number) => ((c) => !!c && this.at(now) < this.till(c))(this.callOf(a));

  /** Played back: where the room's clock says the plays are. */
  private roll(now: number) {
    const run = this.link.s.meta?.run;
    if (!run?.list) return;
    const sig = `${run.list.length}:${this.averages.length}`;
    if (!this.costs || this.costsOf !== sig) (this.costs = costsOf(this.facts.plays, run.list.map((x) => promptOf(x.body)))), (this.costsOf = sig);
    // Ended early, it stops where it was: what was still open counts for nobody.
    const to = reachedAt(run, this.link.s.calls, this.facts.plays, this.costs, Math.min(this.at(now), this.link.s.meta?.ended ?? Infinity));
    if (to === this.reached) return;
    this.reached = this.saved.upTo = to;
    this.playAt = now;
    this.touch();
  }

  // ---- what's fair ----

  protected askedOf(a: Asked): number | null {
    return this.callOf(a)?.t ?? null;
  }
  protected judge() {
    // It's done as the list is (`sync`).
  }
  /** Those that make no sense any more by this phone's plays, said to the room, television or no television: it shuts one as a second phone says so, and can then be
   *  asked the next break's. Only what's just been asked: what's long gone holds nothing up. */
  private readonly offSaid = new Set<string>();
  private offFrom: Facts | null = null;
  private sayOff(now: number) {
    if (this.mode !== "live" || this.link.way !== "in" || this.over || this.offFrom === this.facts) return;
    this.offFrom = this.facts;
    const plays = this.facts.plays;
    for (const c of this.link.s.calls.slice(-2)) {
      if (c.off || this.offSaid.has(c.id) || this.at(now) - c.t > 2 * SAME_BREAK_MS || !this.fine.get(c.id)) continue;
      const q = promptOf(c.body);
      const off = offOf({ sides: this.facts.sides, people: Object.values(this.facts.people) }, q, plays);
      const changes = off ? null : changesAt({ ...q, opened: c.t }, plays);
      const why = off?.why ?? (changes != null && changes <= c.t ? "late" : null);
      if (why) this.offSaid.add(c.id), this.link.send({ k: "off", q: c.id, why });
    }
  }
  protected firstAt() {
    return this.first?.at ?? null;
  }
  protected here(t: number) {
    const now = this.lookNow;
    return t + this.behind * 1_000 - this.at(now) + now;
  }

  /** A break this phone sees and the room hasn't: named to it. The room opens it as a second phone does. */
  private name(now: number) {
    const last: Play | undefined = this.facts.plays[this.facts.plays.length - 1];
    const start = this.started;
    if (this.mode !== "live" || start == null || this.at(now) < start || this.over || this.link.way !== "in") return;
    // One that somebody's made up is nothing to go by, where that somebody's a stranger.
    const calls = this.link.open ? this.link.s.calls.filter((c) => this.real(c)) : this.link.s.calls;
    const input = { ...inputOf(this.facts, this.facts.plays, this.averages, this.first ? [this.first] : []), theirs: this.link.s.calls.filter((c) => c.by && this.real(c)).map((c) => promptOf(c.body)) };
    const live = last ? Math.min(this.at(now), timeOf(last) + now - (this.seenAt.get(last.id) ?? now)) : this.at(now);
    const all = this.asksOf(input);
    const newest = all[all.length - 1];
    const had = (x: CallPrompt) => calls.some((c) => c.id === x.id || (!c.off && Math.abs(c.body.at - x.at) < SAME_BREAK_MS));
    // Trivia's on till the crown's been handed over: the 2nd half's own question waits for it, or those playing would lose two of theirs to it.
    const [half, round] = [this.halfAll, this.link.s.quiz?.rounds?.at(-1)];
    if (half && !half.kick && round && calledIn(half, round) && this.at(now) < (round.over ?? Infinity) + HALF.crown) return;
    // (Looked for ten times a second, and the plays read for it only till it's been asked.)
    const due = this.paced ? dueAt(all, live) : newest ? promptNow(input, live, opened(this.facts.plays, newest.make.part) ? null : newest) : null;
    let q: CallPrompt | null = due && !had(due) && this.named.get(due.id) !== -1 && (!this.paced || changesAt(due, this.facts.plays) == null) ? due : null;
    let first = false;
    // Started between breaks: the host's phone asks the best there is, never five minutes of nothing.
    if (!q && last && !calls.length && this.link.leads(this.at(now) - start - 1_200) && this.at(now) - start > 1_200 && !extraTime(this.facts.league, last.period) && this.averages.length && now >= this.noneTill) {
      q = firstOf(this.facts, this.averages, this.facts.plays, live, this.paced);
      first = !!q;
      // Nothing near even just now: looked for again in a moment, not ten times a second.
      if (!q) this.noneTill = now + 2_000;
    }
    if (!q || had(q)) return;
    const since = this.named.get(q.id);
    if (since == null) return void this.named.set(q.id, now + (this.link.host ? 0 : this.turn));
    if (since < 0 || now < since) return;
    this.named.set(q.id, -1);
    // Somebody's waiting, and it's one of ours that gives its place up: theirs, whoever's first in the line. Every phone works out the same, from the line as it was when the break came.
    const line = first || !this.paced ? [] : inOrder(this.link.s.wants ?? [], q.at + IN_TIME_MS);
    const theirs = line.length ? theirTurn(input, q, line, all, this.even) : null;
    const own = theirs && changesAt(theirs.q, this.facts.plays) == null ? theirs : null;
    this.link.send({ k: "q", body: bodyOf(own?.q ?? q), ...(first && { first }), ...(own && { want: own.want }) });
  }
  /** How far one that's somebody's can lean. Among friends with a page from before people could ask, no further than that can show: it's one night for all of them. */
  private get even(): number {
    return !this.link.open && this.link.s.who.some((w) => !w.out && w.line !== "left" && (w.v ?? 1) < ASKS) ? EVEN : THEIRS;
  }
  private asksOf(input: Parameters<typeof promptsOf>[0]): CallPrompt[] {
    const sig = `${input.plays.length}:${this.asRead}:${this.averages.length}:${this.first?.at}:${input.starts}:${this.paced}:${input.theirs?.map((q) => `${q.id}${q.kind}`).join()}`;
    if (this.asks?.sig !== sig) this.asks = { sig, all: this.paced ? asksNow(input) : promptsOf(input) };
    return this.asks.all;
  }

  // ---- what people ask for ----

  /** One of yours comes up whatever you've turned down: you asked for it. */
  protected wanted = (a: Asked): boolean => !!a.mine || !!this.link.s.yours?.calls.includes(a.q.id) || wants(this.often, a.q);
  /** Whose one is, where it isn't one of ours; and whether it's yours, and not the one you'd picked. */
  askedBy(a: Asked): { by: Askers; you: boolean; swapped: boolean } | null {
    const by = this.callOf(a)?.by;
    const yours = this.link.s.yours;
    return by ? { by, you: !!yours?.calls.includes(a.q.id) || !!by.who?.includes(this.link.s.me ?? ""), swapped: !!yours?.swapped.includes(a.q.id) } : null;
  }
  get counted(): boolean {
    return this.link.open || this.link.s.who.filter((w) => !w.out && w.line !== "left").length > NAMED_MOST;
  }
  private menuOf: { sig: string; items: AskItem[]; say: Map<string, AskItem | null> } | null = null;
  private lots = false;
  /** Null where nobody can ask at all: played back, before it's begun and once it's over, in a room from before it, or with a friend's page from before there was anything at a break to give up. */
  asking(now: number): Asking | null {
    const { meta, wants: line, yours, me } = this.link.s;
    const of = asksFor(this.facts.league);
    if (!of || this.mode !== "live" || !meta?.asks || this.started == null || this.at(now) < this.started || this.ended || this.stopped || !this.paced) return null;
    // By this television's plays, and not the game's: who's been thrown to most is news.
    const plays = this.plays;
    const sig = `${plays.length}:${plays.at(-1)?.id}:${this.averages.length}`;
    const input = () => inputOf(this.facts, plays, this.averages, []);
    if (this.menuOf?.sig !== sig) this.menuOf = { sig, items: of.menu(input()), say: new Map() };
    const { items, say } = this.menuOf;
    const sayOf = (kind: string, man?: string): AskItem | null => {
      const k = `${kind}:${man ?? ""}`;
      if (!say.has(k)) say.set(k, items.find((x) => x.kind === kind && x.man === man) ?? of.say(input(), kind, man));
      return say.get(k)!;
    };
    // Somebody nearer the game than you asked about what's just happened to them: theirs is here when that is.
    const here = inOrder(line ?? []).filter((w) => w.id === yours?.id || this.shown(w.turns[0][0], now));
    const k = here.findIndex((w) => w.id === yours?.id);
    // Come up, and not on this television yet: it's next, as far as this screen knows.
    const coming = k < 0 ? this.link.s.calls.find((c) => yours?.calls.includes(c.id) && !c.off && !this.shown(c.t, now)) : undefined;
    const [kind, man] = coming ? [String(coming.body.kind), (coming.body.people as string[] | undefined)?.[0]] : k >= 0 ? [here[k].kind, here[k].man] : [];
    const mine = kind ? { item: sayOf(kind, man), by: coming?.by ?? here[k], ahead: here.slice(0, Math.max(0, k)) } : null;
    if (this.link.no?.k === "want" && this.link.no.why === "lots") this.lots = true;
    return {
      shut: this.dark ? "dark" : this.link.s.who.find((w) => w.id === me)?.hush ? "hush" : of.over(plays) ? "over" : this.lots ? "lots" : null,
      items: items.map((x) => {
        const w = here.find((y) => y.kind === x.kind && y.man === x.man);
        return { ...x, mine: !!w && w.id === yours?.id, by: w ?? null };
      }),
      mine,
      next: k === 0 || coming ? null : (here[0] ?? null),
      counted: this.counted,
      at: of.at,
    };
  }
  /** Asked, in place of the one they were waiting on; and taken back. */
  want(x: Pick<AskItem, "kind" | "man">) {
    this.link.send({ k: "want", kind: x.kind, ...(x.man && { man: x.man }) });
    this.tapped?.();
  }
  unwant() {
    this.link.send({ k: "unwant" });
    this.tapped?.();
  }

  // ---- playing along ----

  private cameOf: { sig: string; all: Came[] } | null = null;
  /** What everything anybody's in on has come to, as this television's got to; worked out again as a play comes. */
  along(): Came[] {
    const { picks, who, me } = this.link.s;
    if (!picks?.all) return [];
    const plays = this.plays;
    const over = this.ended && !this.off;
    const out = who.filter((w) => w.out).map((w) => w.id);
    const sig = `${plays.length}:${plays.at(-1)?.id}:${over}:${out.join()}:${picks.seed}:${this.facts.total}`;
    if (this.cameOf?.sig !== sig) this.cameOf = { sig, all: comeTo({ picks: picks.all, seed: picks.seed, facts: { ...this.facts, plays }, over, me, back: this.mode === "back", out: new Set(out) }) };
    return this.cameOf.all;
  }

  // ---- trivia at half-time ----

  /** This season's numbers for tonight's players, which it's made of (trivia.ts). */
  pool: Pool | null = null;
  private readonly half = new Half();
  private halfWas = "";
  private halfSaid: { sig: string; due: number } | null = null;
  private deals: { sig: string; ids: string[] } | null = null;
  /** Trivia as it stands here, and whose the crown is. */
  trivia(now: number): HalfNow {
    const { quiz, meta } = this.link.s;
    const { all, here } = this.halfTime();
    const on = this.mode === "live" && !!meta?.quiz && !this.stopped && !this.dark;
    return this.half.now({ quiz, pool: this.pool, h: here && { ...here, to: all!.to }, out: this.link.s.who.filter((w) => w.out).map((w) => w.id), at: this.at(now), on, more: on && here && !here.kick && quiz?.rounds?.at(-1)?.over ? Math.min(HALF.round, this.deal().length) : 0, kickedAt: here?.kick ? this.upAt(here.kick) : 0, tap: this.mine.tap ?? null });
  }
  /** A round of it, and a few over: about whoever's been in the game so far, nothing that's been asked tonight, and never the two a question with points
   *  on it was between: one of them costs something and the other doesn't. (The half's own comes up after this: room.ts callRound.) The same on every phone. */
  private deal(): string[] {
    const { quiz, meta } = this.link.s;
    if (!this.pool || !meta) return [];
    const sig = `${quiz?.k}:${quiz?.rounds?.length ?? 0}:${this.facts.plays.length}`;
    if (this.deals?.sig !== sig) {
      const ids = dealt(this.pool, `${meta.code}:${quiz?.rounds?.length ?? 0}`, HALF.round + HALF.spare, { not: quiz?.ids.slice(0, quiz.k + 1), told: quiz?.ids.slice(quiz.rounds?.[0]?.k ?? Infinity, quiz.k + 1), today: linesOf(this.facts), apart: this.link.s.calls.map((c) => (c.body?.people as string[] | undefined) ?? []) });
      this.deals = { sig, ids: ids.length < HALF.least ? [] : ids };
    }
    return this.deals.ids;
  }
  /** It's half-time: said to the room as this phone's plays come, television or no television, with what it would ask. The room waits for a second one to
   *  say so, and for whoever's furthest behind. */
  private sayHalf(now: number) {
    const [h, q] = [this.halfAll, this.link.s.quiz];
    if (this.mode !== "live" || !h || h.kick || !this.pool || this.over || this.link.way !== "in" || !this.link.s.meta?.quiz || q?.rounds?.some((r) => calledIn(h, r))) return;
    const sig = `${h.id}:${q?.rounds?.length ?? 0}`;
    if (this.halfSaid?.sig !== sig) this.halfSaid = { sig, due: now + this.turn };
    if (now < this.halfSaid.due) return;
    this.halfSaid.due = Infinity;
    this.askRound();
  }
  private askRound() {
    const ids = this.deal();
    if (ids.length) this.link.send({ k: "half", n: this.link.s.quiz?.rounds?.length ?? 0, ids });
  }
  /** Another round, if somebody else would. */
  another() {
    this.askRound();
    this.tapped?.();
  }
  /** A public lobby closes an hour after its game: said as this phone's plays end, whatever its television's got to, and again if nothing's come of it. */
  private finals = { due: 0, n: 0 };
  private sayFinal(now: number) {
    if (!this.link.open || !(this.over || this.off) || this.link.s.meta?.closes || this.link.way !== "in" || this.finals.n >= 4) return;
    if (!this.finals.due) this.finals.due = now + this.turn * 4;
    if (now < this.finals.due) return;
    this.finals = { due: now + 90_000, n: this.finals.n + 1 };
    this.link.send({ k: "final" });
  }
  /** One of the two. It can be changed till it's shut. */
  pick(k: number, a: 0 | 1) {
    if (this.dark) return;
    this.mine.tap = { k, a };
    this.link.send({ k: "t", n: k, a });
    this.kept?.();
    this.touch();
    this.tapped?.();
  }
  /** The screen's drawn again as any of it changes, not at the next second. */
  private halftime(now: number) {
    this.sayHalf(now);
    const { on, card, row, line, crowns } = this.trivia(now);
    const sig = `${on}:${card?.key}:${card?.phase}:${!!row}:${line?.key}:${crowns.join()}`;
    if (sig !== this.halfWas) (this.halfWas = sig), this.touch();
  }

  // ---- the order of things ----

  tick(now: number): boolean {
    this.sayFinal(now);
    if (this.finished) return false;
    const was = this.version;
    this.none(now);
    this.sync(now);
    if (this.hiddenAt == null) this.step(now), this.moved(now), this.halftime(now);
    this.saved.seenAt = now;
    if (this.placed && this.hiddenAt == null && this.mine.stopped == null && now - (this.mine.last ?? 0) > 15_000) {
      this.mine.last = now;
      this.kept?.();
    }
    return this.version !== was;
  }

  protected step(now: number) {
    this.resend();
    if (this.stopped) return void ((this.up = null), this.finish());
    this.sayOff(now);
    this.name(now);
    if (this.gone != null) this.back2(now);
    if (this.dead(now)) return;
    const up = this.up;
    const a = this.current;
    const c = a && this.callOf(a);
    if (up?.phase === "ask" || up?.phase === "mine") {
      const over = !a || !c || this.at(now) >= this.till(c) || (this.mode === "live" && !this.answerable(a, now));
      if (!over) {
        // It shuts sooner once everybody's in.
        const ms = this.till(c) - this.at(now) + (now - up.since);
        if (ms < up.ms - 400) this.up = { ...up, ms };
        return;
      }
      if (a) a.seen = true;
      this.flush();
      // Shut by a play, before the room's own clock has: there's no waiting for the rest of them, and whoever was in is on the table.
      return this.raise("closed", up.key, now, c && this.at(now) < c.closes ? CLOSED_MS : THEIRS_MS + CLOSED_MS);
    }
    if (up?.phase === "closed") {
      // From when everyone's answers are here, and not before.
      if ((c?.said || this.dark) && up.ms > CLOSED_MS) {
        this.up = { ...up, since: now, ms: CLOSED_MS };
        return this.touch();
      }
      if (now - up.since >= up.ms) this.put(now);
      return;
    }
    if (up) {
      if (now - up.since >= up.ms) this.put(now);
      return;
    }
    const news = this.news(now);
    if (news) {
      this.tell(news);
      // Whatever else the same play settled is said with it, once: three in a row was three goes at the same touchdown.
      const also: string[] = [];
      for (let x = this.news(now); x && also.length < 4; x = this.news(now)) (this.tell(x), also.push(x.q.id));
      this.raise("result", news.q.id, now, RESULT_MS + also.length * 1_300);
      if (also.length && this.up) this.up = { ...this.up, also };
      return;
    }
    const due = this.saved.asked.find((x) => !x.seen && !this.passed.has(x.q.id) && this.open(x, now) && this.wanted(x));
    if (due) {
      due.seen = true;
      // Said as somebody's back, and still there after a question that came straight on top of it.
      if (now - this.backAt > 5_000) this.back = null;
      const k = this.callOf(due)!;
      return this.raise(due.mine ? "mine" : "ask", due.q.id, now, this.till(k) - this.at(now));
    }
    if (this.over_(now)) this.finish();
  }
  /** Its break has reached this screen, and there's time to answer it. */
  private open(a: Asked, now: number): boolean {
    const c = this.callOf(a);
    if (!c || c.shut === true && !this.owed(a, now)) return false;
    if (this.mode === "live" && !this.answerable(a, now)) return false;
    return this.shown(c.t, now) && this.at(now) < this.till(c) - 800;
  }
  private over_(now: number): boolean {
    if (!this.ended) return false;
    return this.mode === "back" ? now - this.playAt >= BEAT_MS : this.off || this.drawn(now).length === this.facts.plays.length;
  }

  /** What's just settled, yours or anybody's: said once, to everyone it's news to. */
  protected news(now: number): Asked | null {
    const all = this.saved.asked.filter((a) => {
      if (a.told) return false;
      const c = this.callOf(a);
      const st = this.standing(a, now);
      return !!c?.shut && !this.owed(a, now) && (!!c.said?.length || !!a.mine) && !!st.answer && this.wanted(a);
    });
    const first = all.sort((a, b) => (this.standing(a, now).at ?? 0) - (this.standing(b, now).at ?? 0))[0] ?? null;
    if (!first) return null;
    const at = this.standing(first, now).at;
    if (this.mode === "live" && at != null && this.moment(now) - at > 90_000 && !this.ended && !this.standing(first, now).why) return this.tell(first), null;
    return first;
  }
  protected tell(a: Asked) {
    a.told = true;
    this.toldWhen.set(a.q.id, this.at(this.lookNow));
    if (!this.mine.told.includes(a.q.id)) this.mine.told.push(a.q.id);
    this.kept?.();
  }

  // ---- looking away and back ----

  hide(now: number) {
    if (this.hiddenAt != null) return;
    this.hiddenAt = now;
    this.gone ??= this.at(now);
    this.flush();
    this.link.send({ k: "away", on: true });
  }
  show(now: number) {
    if (this.hiddenAt == null || this.mine.stand === "away") return;
    const from = this.gone!;
    this.hiddenAt = null;
    this.link.now();
    this.link.send({ k: "away", on: false });
    if (this.at(now) - from < AWAY_MS && !this.dark) this.gone = null;
    // The question that was up is still up if there's time; one that isn't has gone by.
    this.touch();
  }
  private waited = 0;
  private backAt = 0;
  /** Here again, once the room's said what's happened: what went by is counted, and cost nothing. */
  private back2(now: number) {
    if (this.link.way !== "in") return;
    const from = this.gone!;
    // An answer that's been sent again is said to be in once it is, or not at all.
    const came = [...this.sent].filter((id) => this.link.s.calls.some((c) => c.id === id && c.in.includes(this.link.s.me!)));
    if (this.sent.size > came.length && this.at(now) - this.link.heard < 3_000 && this.waited < 25) return void this.waited++;
    this.waited = 0;
    this.sent.clear();
    this.gone = null;
    const s = this.saved;
    const missed = s.asked.filter((a) => ((c) => !!c && this.till(c) > from && !a.mine && !this.owed(a, now) && !this.passed.has(c.id) && !this.offNow(a) && this.wanted(a))(this.callOf(a)));
    const settled = s.asked.filter((a) => a.mine && !a.told && this.standing(a, now).answer);
    for (const a of [...missed, ...settled]) {
      a.seen = true;
      if (this.standing(a, now).answer) this.tell(a);
    }
    const bets = ledgerOf(this.calls(now), YOU).bets;
    const how = settled.map((a) => bets.get(s.asked.indexOf(a)));
    // Still up, with time to answer it: that's the next thing to look at, not what went by.
    if (this.up && !(this.current && this.owed(this.current, now))) this.up = null;
    this.backAt = now;
    if (missed.length || settled.length || came.length) this.back = {
      landed: came.length,
      missed: missed.length, right: how.filter((b) => b?.came === "won").length, wrong: how.filter((b) => b?.came === "lost").length, points: how.reduce((n, b) => n + (b?.came === "won" ? b.win : b?.came === "lost" ? -b.bet : 0), 0) };
    this.touch();
  }

  // ---- yours ----

  pass(now: number) {
    const up = this.up;
    if (up?.phase === "ask") this.passed.add(up.key);
    if (up) this.put(now);
    this.tapped?.();
  }
  protected touchable(now: number): Asked | null {
    const a = super.touchable(now);
    const c = a && this.callOf(a);
    return c && this.at(now) < this.till(c) ? a : null;
  }
  /** An answer's said at once; a chip, as they stop tapping. */
  choose(answer: string, now: number) {
    super.choose(answer, now);
    this.flush();
  }
  protected place(a: Asked, x: { answer: string; bet: number }, now: number) {
    const had = this.mine.answers[a.q.id];
    const at = Math.round(this.at(now));
    this.mine.answers[a.q.id] = { ...x, at, ...(had?.at != null && { was: changed(had.was, [had.answer, had.bet, had.at] as [string, number, number]) }) };
    a.mine = { ...x, t: this.stamp(a, this.at(now)) };
    // The same minute, not a new one.
    this.up = { ...this.up!, phase: "mine" };
    this.kept?.();
    this.touch();
    if (this.saying) clearTimeout(this.saying);
    this.saying = setTimeout(() => this.flush(), SIZE_MS);
    this.unsaid = a.q.id;
  }
  private unsaid: string | null = null;
  /** The last word on it, sent. */
  private flush() {
    this.resend();
    if (this.saying) clearTimeout(this.saying);
    this.saying = null;
    const id = this.unsaid;
    this.unsaid = null;
    const x = id && this.mine.answers[id];
    if (x) this.link.send({ k: "a", q: id, a: x.answer, b: x.bet, at: x.at });
  }
  /** Back on the line: whatever was tapped with the connection gone, or going, said again with when it was. The room takes it for five minutes. */
  private lined = false;
  private resend() {
    const on = this.link.way === "in";
    if (on === this.lined) return;
    this.lined = on;
    if (!on) return void (this.gone ??= this.link.heard);
    // Trivia's only what's up now: a tap the signal went under is made again, and that it's half-time is said again.
    this.halfSaid = null;
    const [z, tap, me] = [this.link.s.quiz, this.mine.tap, this.link.s.me!];
    if (z && tap && tap.k === z.k && z.shut == null && !z.in.includes(me)) this.link.send({ k: "t", n: tap.k, a: tap.a });
    const now = this.link.time();
    for (const c of this.link.s.calls) {
      const x = this.mine.answers[c.id];
      if (!x?.at || now > this.till(c) + this.lateMs + (this.late ? 60_000 : 5_000)) continue;
      const said = c.said?.find((w) => w.who === this.link.s.me);
      if (said ? said.answer === x.answer && said.bet === x.bet : c.in.includes(this.link.s.me!) && x.at < this.gone!) continue;
      this.link.send({ k: "a", q: c.id, a: x.answer, b: x.bet, at: x.at });
      this.sent.add(c.id);
    }
  }
  /** Sent again as the signal came back, and not yet said to be in. */
  private readonly sent = new Set<string>();
  /** Nobody can hear this phone. */
  get dark() {
    // The phone often knows before the line does.
    return this.link.way !== "in" || (typeof navigator !== "undefined" && navigator.onLine === false);
  }
  hold() {
    // The room's clock runs, whoever's finger is on it.
  }
  skip() {
    if (this.link.host) this.link.send({ k: "skip" });
    this.tapped?.();
  }
  /** Played back: hurried on to the next question. */
  get hurried() {
    return this.link.s.meta?.run?.skip != null;
  }

  // ---- what it came to ----

  inAlready(now: number): { who: string; name: string; bot?: boolean }[] {
    const c = this.up?.phase === "ask" && this.current ? this.callOf(this.current) : null;
    if (!c) return [];
    const at = new Map((c.said ?? c.yet ?? []).map((x) => [x.who, x.t]));
    return this.people(now).filter((w) => w.id !== this.link.s.me && !w.out && c.in.includes(w.id) && this.shown(at.get(w.id) ?? c.t, now, w.behind)).map((w) => ({ who: w.id, name: w.name }));
  }
  /** Everybody else's on the one that's up, as each has reached this screen: nobody's till yours is on it or its time's gone, never sooner than the
   *  question was up on this television, and none from after what it asks about was known here. One of a computer's comes down a moment after the last. */
  landed(now: number): PointAnswer[] {
    const [a, up] = [this.current, this.up];
    const c = a && this.callOf(a);
    if (!a || !c || !up || up.phase === "ask") return [];
    const me = this.link.s.me;
    const who = new Map(this.people(now).filter((w) => !w.out).map((w) => [w.id, w]));
    // Once it's shut here it's everybody's at once.
    const all = up.phase !== "mine";
    const said = (c.said ?? c.yet ?? []).flatMap((x): PointAnswer[] => {
      const w = who.get(x.who);
      const held = !w || x.who === me || !(all || this.shown(x.t, now, w.behind)) ? null : this.stood(a, { answer: x.answer, bet: x.bet }, x.t, x.b ?? this.behindOf(x.who), x.was);
      return held ? [{ who: x.who, name: w!.name, you: false, ...held, t: this.stamp(a, x.t) }] : [];
    });
    if (this.places(now) <= 0) return said;
    const down = this.botsOn(a, () => this.bots(now), now);
    return [...said, ...(all ? down : down.slice(0, Math.max(0, Math.floor((this.at(now) - c.t - this.behind * 1_000) / 1_800))))];
  }
  calls(now: number, whole = false): PointCall[] {
    if (this.places(now) <= 0) return this.points(now, [], whole);
    const all = this.points(now, COMPUTERS, whole);
    const here = new Set(this.bots(now, all).map((b) => b.id));
    return all.map((c) => ({ ...c, answers: c.answers.filter((a) => !isBot(a.who) || here.has(a.who)) }));
  }
  private points(now: number, bots: Computer[], whole = false): PointCall[] {
    const [me, names] = [this.link.s.me, new Map(this.link.s.who.map((w) => [w.id, w.name]))];
    const out: PointCall[] = [];
    for (const a of this.saved.asked) {
      const st = this.standing(a, now);
      const known = st.answer && (a.told || !a.mine) && (whole || !this.telling(a.q.id, now));
      const c = this.callOf(a);
      const open = this.owed(a, now) && (this.up?.key === a.q.id || !a.seen);
      // Nobody else's till yours is in or its time's gone; and none that came after it was known.
      const answers: PointAnswer[] = open || !bots.length ? [] : this.botsSay(bots, a, out);
      if (!open)
        for (const x of c?.said ?? [])
          if (x.who !== me) {
            const held = this.stood(a, { answer: x.answer, bet: x.bet }, x.t, x.b ?? this.behindOf(x.who), x.was);
            if (held) answers.push({ who: x.who, name: names.get(x.who) ?? "", you: false, ...held, t: this.stamp(a, x.t) });
          }
      if (a.mine && !a.late) answers.push({ who: YOU, name: "You", you: true, answer: a.mine.answer, bet: a.mine.bet, t: a.mine.t });
      out.push({ at: a.q.at, odds: a.q.odds, right: known ? [st.answer!] : null, off: !!known && st.answer === "off", settled: known ? (st.at ?? a.q.at) : null, answers });
    }
    return out;
  }
  /** How far behind somebody is now, where the room didn't say what they were as they answered (one from before 2026-12-27). */
  private behindOf = (id: string) => Math.min(BEHIND_MAX, this.link.s.who.find((w) => w.id === id)?.behind ?? 0);
  /** You've let every one go by, or only ever answered once the play had been run: you're watching, on your own phone as on everybody else's. */
  private get watching(): boolean {
    return !this.saved.asked.some((a) => a.mine && !a.late) && this.missedBy(this.link.s.me ?? "") >= 2;
  }
  /** How many are playing. */
  playing(now: number): number {
    return this.split(now).inIt.length + (this.watching ? 0 : 1);
  }
  /** Everybody's points. Whoever's been taken out, and whoever's let every one go by, is in it at the foot with no place: nobody loses to somebody
   *  who isn't playing. Let back in, or once they've tapped one, they're where their points put them. You as anybody: four phones on one sofa said
   *  "3rd of 3" and yours "2nd of 4" (2026-12-24, the first real night). */
  table(now: number): NightRow[] {
    const { all, inIt, not } = this.split(now);
    const rows = standings(all, inIt);
    return [
      ...(this.watching && rows.length > 1 ? [...placed(rows.filter((r) => !r.you)), ...rows.filter((r) => r.you).map((r) => ({ ...r, place: null }))] : rows),
      ...not.map((w): NightRow => {
        const mine = this.calls(now).flatMap((c) => ((a) => (a && c.right && !c.off ? [c.right.includes(a.answer)] : []))(c.answers.find((a) => a.who === w.id)));
        return { who: w.id, name: w.name, you: w.id === YOU, bank: ledgerOf(this.calls(now), w.id).bank, right: mine.filter(Boolean).length, of: mine.length, place: null };
      }),
    ];
  }
  /** Who's in the running, and the list with only their answers in it. */
  split(now: number): { all: PointCall[]; inIt: { id: string; name: string }[]; not: { id: string; name: string }[] } {
    const out = new Set(this.link.s.who.filter((w) => w.out).map((w) => w.id));
    const calls = this.calls(now);
    const said = new Set(calls.flatMap((c) => c.answers.map((a) => a.who)));
    const idle = (id: string) => !isBot(id) && !said.has(id) && this.missedBy(id) >= 2;
    const others = this.others(now);
    const not = others.filter((w) => out.has(w.id) || idle(w.id));
    const gone = new Set(not.map((w) => w.id));
    return { all: calls.map((c) => ({ ...c, answers: c.answers.filter((a) => !gone.has(a.who)) })), inIt: others.filter((w) => !gone.has(w.id)), not };
  }
  /** Who's still to answer the one that's up, of whoever's playing: somebody who's let two go by is watching (room.ts). */
  thinking(now: number): Who[] {
    const c = this.current && this.callOf(this.current);
    if (!c) return [];
    return this.people(now).filter((w) => w.id !== this.link.s.me && w.line === "here" && !w.out && !c.in.includes(w.id) && this.missedBy(w.id) < 2);
  }
  /** Questions gone by that somebody here hasn't answered, in a row up to now. */
  missedBy(id: string): number {
    const who = this.link.s.who.find((w) => w.id === id);
    let n = 0;
    for (const c of [...this.link.s.calls].reverse()) {
      if (!c.shut || c.off || !this.saved.asked.some((a) => a.q.id === c.id)) continue;
      if ((who && c.t < who.came) || c.in.includes(id)) break;
      n++;
    }
    return n;
  }
  protected gather() {
    // The room has them.
  }
}
