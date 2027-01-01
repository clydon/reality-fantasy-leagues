// The phone's line to its room (docs/PLAN-guests.md, "How it runs"; the room itself: rooms/src/room.ts): joined, dropped and joined again, what's
// been told put together, and the room's clock. It decides nothing, and it's the only thing on this page that speaks to the room: about twenty
// messages (rooms/src/protocol.ts In), with nowhere to put anything else.
import { CLOSED, isLobby, PAGE, SAY_EVERY_MS, STREAM, TEXT_MAX, type Asker, type Body, type Call, type Fan, type Found, type FoundOpen, type GameOn, type In, type Line, type Lobbies, type Meta, type No, type Out, type Picks, type Quiz, type Reddit, type Vote, type Wanted, type Who, type Yours } from "../../../rooms/src/protocol";
import { isOurPhone } from "../../lib/own-phone";
import { isApart, onApart } from "../../lib/apart";
import { faceFrom } from "../../lib/faces";
import { asSaid, HELD_MOST } from "./emoji";
import { gifOf } from "./gif";

export type { Asker, Body, Call, Found, FoundOpen, GameOn, Line, Lobbies, Meta, No, Picks, Quiz, Vote, Who };

/** Where the rooms are, said by the page itself (scripts/play/build.js --rooms): nowhere, and this page has none. */
export const roomsAt = (): string | null => (typeof document === "undefined" ? null : document.documentElement.dataset.rooms || null);

export interface Told {
  me: string | null;
  you: NonNullable<Out["you"]> | null;
  who: Who[];
  calls: Call[];
  lines: Line[];
  meta: Meta | null;
  on: Record<string, string>;
  vote: Vote | null;
  quiz: Quiz | null;
  picks?: Picks;
  /** Who's waiting to ask one, first first; and what's yours of it. */
  wants?: Wanted[];
  yours?: Yours;
  reddit?: Record<string, Reddit[]>;
  fans?: Reddit[];
  asks: Asker[];
  undo: { who: string[]; until: number } | null;
}
const NOTHING: Told = { me: null, you: null, who: [], calls: [], lines: [], meta: null, on: {}, vote: null, quiz: null, asks: [], undo: null };

/** How the line is: on its way in; in; the connection's gone and it's trying again; and the ends of it. */
export type Way = "joining" | "in" | "lost" | "elsewhere" | "over" | "lots" | "none";

const put = <T extends { id: string | number }>(list: T[], more: T[]): T[] => {
  const m = new Map(list.map((x) => [x.id, x]));
  for (const x of more) m.set(x.id, { ...m.get(x.id), ...x });
  return [...m.values()];
};
/** What's known after one more message. */
export function told(s: Told, o: Out): Told {
  const n: Told = o.all ? { ...NOTHING } : { ...s };
  if (o.me) n.me = o.me;
  if (o.you) n.you = o.you;
  if (o.who) {
    // Somebody whole, each time: what isn't said of them any more isn't so.
    const m = new Map(n.who.map((x) => [x.id, x]));
    for (const x of o.who) m.set(x.id, x);
    n.who = [...m.values()].sort((a, b) => a.came - b.came);
  }
  if (o.calls) {
    // What's been said to one that's open comes a person at a time (Call.yet): kept with what they'd said, the last word of each.
    const had = new Map(n.calls.map((c) => [c.id, c.yet]));
    n.calls = put(n.calls, o.calls.map((c) => (c.yet && had.get(c.id) ? { ...c, yet: [...had.get(c.id)!.filter((x) => !c.yet!.some((y) => y.who === x.who)), ...c.yet] } : c)));
  }
  if (o.lines) n.lines = put(n.lines, o.lines);
  if (o.meta) n.meta = { ...n.meta, ...o.meta, ...(o.meta.run && { run: { skip: undefined, ...n.meta?.run, ...("skip" in o.meta.run ? {} : { skip: undefined }), ...o.meta.run } }) } as Meta;
  if (o.on) n.on = o.on;
  if ("vote" in o) n.vote = o.vote ?? null;
  // Dealt, or in a public lobby dealt again: nothing's left of any before it.
  const had = o.quiz?.ids && o.quiz.k === -1 ? null : n.quiz;
  if (o.quiz) n.quiz = { ids: [], ...had, ...o.quiz, shut: o.quiz.shut, said: { ...had?.said, ...o.quiz.said }, at: { ...had?.at, ...o.quiz.at } } as Quiz;
  if (o.picks) n.picks = { ...n.picks, ...o.picks };
  if (o.wants) n.wants = o.wants;
  if (o.yours) n.yours = o.yours;
  if (o.reddit) n.reddit = { ...n.reddit, ...o.reddit };
  if (o.fans) n.fans = [...(n.fans ?? []), ...o.fans].slice(-STREAM);
  if (o.gone) n.lines = n.lines.filter((l) => !o.gone!.includes(l.id));
  if (o.asks) n.asks = o.asks;
  if ("undo" in o) n.undo = o.undo ?? null;
  return n;
}

/** Somebody's face, as the room says it. */
export const faceOf = (x: { id?: string; name: string; face?: string }) => faceFrom(x);

export interface Joining {
  key: string;
  name: string;
  face: string;
  colour: string;
  /** No name typed: the room makes it one of a kind. */
  auto: boolean;
}

/** Tried again this soon, then twice as long, up to a quarter of a minute. */
const AGAIN_MS = 700;
const AGAIN_MAX_MS = 15_000;
/** In a public lobby with more than this in it, nobody's waiting on one phone that's been put down, and every message is some of the day. */
const FEW = 12;
/** Said something and heard nothing for this long: the connection's dead and hasn't said so. */
const DEAF_MS = 7_000;

/** An emoji the room says is this much too soon still goes, that much later. In a crowd it can be two minutes, and nobody'd know what it was about by then. */
const SOON_MS = 6_000;

/** A clock that only goes on: not moved with the phone's own, nor stopped with the page while the phone's asleep (some stop it: the wall clock's
 *  word is taken for that stretch, and no other). */
const steady = (() => {
  let slept = 0;
  let hid: { wall: number; run: number } | null = null;
  const run = () => performance.now();
  const from = Date.now() - run();
  if (typeof document !== "undefined")
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState !== "visible") hid ??= { wall: Date.now(), run: run() };
      else if (hid) {
        const lost = Date.now() - hid.wall - (run() - hid.run);
        if (lost > 1_500) slept += lost;
        hid = null;
      }
    }, true);
  return () => from + run() + slept;
})();

export class RoomLink {
  s: Told = NOTHING;
  way: Way = "joining";
  /** Why the room said no to the last thing that needed a yes, and to what. */
  no: { k: In["k"]; why: No; wait?: number; at: number } | null = null;
  version = 0;
  private onChange: (() => void) | null = null;
  /** The room's clock less this phone's own: the least that's been seen, since every message takes a little to come. */
  private off: number | null = null;
  /** The room's time as it was last heard. */
  heard = 0;
  /** Typed with no signal: it goes when there's some. */
  unsaid: string[] = [];
  /** Emoji tapped faster than the room takes lines, or with no signal: they go together as the next one. */
  held: string[] = [];
  /** The fans' own stream is on this phone's page (fans.ts onAll). Till it is, what comes of it is put by and nothing's drawn for it. */
  private all = false;
  private fans: Fan = 0;
  private askedFans: Fan = 0;
  /** When a line of yours last went (this phone's steady clock), and the emoji in it if that's what it was, till the room's word on it is in. */
  private went = -Infinity;
  private tapped: string[] | null = null;
  private next: ReturnType<typeof setTimeout> | null = null;
  private ws: WebSocket | null = null;
  private tries = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private deaf: ReturnType<typeof setTimeout> | null = null;
  private stopped = false;
  /** It's been told to leave this phone out of what's kept of the night: once is for all of it. */
  private toldApart = false;
  private unhear: (() => void) | null = null;
  /** Whether the phone's put away, for when it can be said. */
  private away: In | null = null;

  constructor(
    readonly base: string,
    readonly code: string,
    private who: Joining
  ) {}

  /** The room's time now. By the phone's steady clock, never the one on its wall: that can be moved, or put itself right, in the middle of a
   *  question. `now`: a moment by the wall clock, as the page's own are. */
  time(now = Date.now()): number {
    return now - Date.now() + steady() + (this.off ?? 0);
  }
  get host() {
    return !!this.s.me && this.s.me === this.s.meta?.host;
  }
  /** A public lobby: nobody's room. */
  get open() {
    return !!this.s.meta?.public;
  }
  /** Whether this is the phone that does what one phone has to: the host's; in a public lobby, whoever's been there longest, and the next along every few
   *  seconds that nothing's come of it. `since`: how long it's been wanted (ms). */
  leads(since: number): boolean {
    if (!this.open) return this.host;
    const here = this.s.who.filter((w) => w.line === "here" && !w.out);
    return here.findIndex((w) => w.id === this.s.me) <= since / 4_000;
  }

  start(onChange: () => void) {
    this.onChange = onChange;
    this.stopped = false;
    this.connect();
    addEventListener("online", this.now);
    // Turned off while they're in here, in the app or on another phone.
    this.unhear = onApart(() => this.sayApart());
  }
  stop(leave = false) {
    const said = leave && this.send({ k: "leave" });
    this.stopped = true;
    this.onChange = null;
    removeEventListener("online", this.now);
    this.unhear?.();
    if (this.timer) clearTimeout(this.timer);
    if (this.deaf) clearTimeout(this.deaf);
    if (this.next) clearTimeout(this.next);
    const ws = this.ws;
    this.ws = null;
    // Said goodbye: the room shuts it, once that's reached it.
    if (!said) ws?.close();
  }
  hearAll(on: boolean) {
    this.all = on;
  }
  /** What this phone would show of Reddit, for a private room, which is only told of any while somebody in it would. It goes with each joining, and by itself as it's changed. */
  wantFans(x: Fan) {
    this.fans = x;
    this.askFans();
  }
  private askFans() {
    // (A room from before there was any for it doesn't say `fans`, and isn't asked.)
    if (this.fans === this.askedFans || this.way !== "in" || !this.s.meta?.fans) return;
    if (this.send({ k: "fans", on: this.fans })) this.askedFans = this.fans;
  }
  private sayApart() {
    if (!this.toldApart && this.way === "in" && isApart()) this.toldApart = this.send({ k: "apart" });
  }
  /** Typing again: what was wrong with the last one has been read. */
  seenNo() {
    if (this.no?.k !== "say") return;
    this.no = null;
    this.changed();
  }
  /** Another name, after one was refused. */
  rename(who: Partial<Joining>) {
    this.who = { ...this.who, ...who };
    this.no = null;
    this.join();
    this.changed();
  }
  /** Another face or name, in the lobby. False with no signal: nothing's gone, and nothing's changed. */
  wear(who: Omit<Joining, "key">): boolean {
    this.no = null;
    if (!this.send({ k: "me", name: who.name, face: who.face, colour: who.colour, ...(who.auto && { auto: true }) })) return false;
    this.who = { ...this.who, ...who };
    return true;
  }
  /** Straight away: the signal's back, or the phone's been picked up. */
  now = () => {
    if (this.stopped || ["elsewhere", "over", "lots", "none"].includes(this.way)) return;
    if (this.ws?.readyState === 1) return this.listen();
    this.tries = 0;
    this.connect();
  };

  private changed() {
    this.version++;
    this.onChange?.();
  }
  private join() {
    if (this.ws?.readyState !== 1) return;
    this.askedFans = this.fans;
    this.ws.send(JSON.stringify({ k: "join", v: PAGE, ...this.who, ...(this.fans && { fans: this.fans }), ...(isOurPhone() && { own: true as const }) } satisfies In));
  }
  private connect() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const old = this.ws;
    this.ws = null;
    old?.close();
    let ws: WebSocket;
    try {
      ws = new WebSocket(`${this.base.replace(/^http/, "ws")}/${isLobby(this.code) ? "l" : "r"}/${this.code}`);
    } catch {
      // Refused before it was tried: some browsers throw where the rest say it closed.
      return this.later();
    }
    this.ws = ws;
    ws.onopen = () => {
      if (ws !== this.ws) return;
      this.join();
      this.listen();
    };
    ws.onmessage = (e) => ws === this.ws && this.hear(String(e.data));
    ws.onclose = (e) => {
      if (ws !== this.ws || this.stopped) return;
      this.ws = null;
      const ends = { [CLOSED.elsewhere]: "elsewhere", [CLOSED.over]: "over", [CLOSED.lots]: "lots", [CLOSED.none]: "none" } as Record<number, Way>;
      this.way = ends[e.code] ?? (this.way === "joining" ? "joining" : "lost");
      this.changed();
      if (!ends[e.code]) this.later();
    };
  }
  private later() {
    if (this.timer || this.stopped) return;
    const ms = Math.min(AGAIN_MAX_MS, AGAIN_MS * 2 ** this.tries++);
    this.timer = setTimeout(() => this.connect(), ms * (0.7 + Math.random() * 0.6));
  }
  /** Something back within a few seconds, or it's gone. The room answers "?" by itself, asleep. */
  private listen() {
    if (this.deaf || this.ws?.readyState !== 1) return;
    this.ws.send("?");
    this.deaf = setTimeout(() => {
      this.deaf = null;
      const ws = this.ws;
      if (!ws) return;
      this.ws = null;
      ws.close();
      this.way = this.way === "in" ? "lost" : this.way;
      this.changed();
      this.connect();
    }, DEAF_MS);
  }

  private hear(text: string) {
    if (this.deaf) clearTimeout(this.deaf);
    this.deaf = null;
    if (text === "!") return;
    const at = steady();
    const o = JSON.parse(text) as Out;
    if (o.now) this.off = this.off == null || o.now - at > this.off || Math.abs(o.now - at - this.off) > 5_000 ? o.now - at : this.off;
    this.heard = Math.max(this.heard, o.now ?? 0);
    // A tap a moment too soon isn't anybody's to be told about: it goes as soon as it can. One that has to wait longer than it'd mean anything is said, and gone.
    const early = o.no?.k === "say" && o.no.why === "soon" && this.tapped && (o.no.wait ?? 0) <= SOON_MS;
    if (early) {
      this.held = [...this.tapped!, ...this.held].slice(0, HELD_MOST);
      this.letIn(o.no!.wait! + 150);
    } else if (o.no) this.no = { ...o.no, at: Date.now() };
    if (o.no?.k === "say" || o.lines?.some((l) => l.who === this.s.me)) this.tapped = null;
    this.s = told(this.s, o);
    if (o.you && o.you.at !== "in" && !o.all) this.s = { ...NOTHING, you: o.you };
    this.tries = 0;
    if (o.all) {
      this.way = "in";
      this.no = null;
      if (this.away) this.send(this.away);
      this.away = null;
      this.sayApart();
      this.askFans();
      this.catchUp();
    }
    if (!this.all && Object.keys(o).every((k) => k === "now" || k === "fans")) return;
    this.changed();
  }

  /** What was typed in the dark, one at a time as the room takes them. */
  private catchUp() {
    if (this.way !== "in" || this.stopped) return;
    if (!this.unsaid.length) return this.let();
    this.went = steady();
    this.send({ k: "say", x: this.unsaid.shift()! });
    this.changed();
    if (this.unsaid.length || this.held.length) setTimeout(() => this.catchUp(), SAY_EVERY_MS + 400);
  }
  /** Something to say: now, or when there's a signal. */
  say(x: string): boolean {
    // What was tapped and hasn't gone goes in front of it: apart, one of the two would be too soon after the other.
    // (A GIF's a line of its own.)
    const all = this.held.length && !gifOf(x) && [...x].length + this.held.length * 2 < TEXT_MAX ? `${this.held.join("")} ${x}` : x;
    if (this.send({ k: "say", x: all })) {
      this.went = steady();
      this.tapped = null;
      if (all !== x) this.held = [];
      return true;
    }
    if (this.unsaid.length >= 3) return false;
    this.unsaid.push(x);
    this.changed();
    return true;
  }
  /** An emoji tapped: it's a line of its own, at once; and a few in a row are the first, then the rest of them together. */
  tap(e: string) {
    this.seenNo();
    if (this.held.length >= HELD_MOST) return;
    this.held = [...this.held, e];
    this.let();
    this.changed();
  }
  /** What's held goes, if the room would take it now. */
  private let() {
    if (!this.held.length || this.way !== "in" || this.unsaid.length || this.stopped) return;
    const wait = this.went + SAY_EVERY_MS + 150 - steady();
    if (wait > 0) return this.letIn(wait);
    const x = asSaid(this.held, this.s.lines.filter((l) => l.who === this.s.me), this.time());
    if (!this.send({ k: "say", x, tap: true })) return;
    this.went = steady();
    this.tapped = this.held;
    this.held = [];
    this.changed();
  }
  private letIn(ms: number) {
    if (this.next) clearTimeout(this.next);
    this.next = setTimeout(() => {
      this.next = null;
      this.let();
    }, ms);
  }
  /** Whether it went. An answer that didn't is together.ts's to send again; nothing else is worth saying late. */
  send(m: In): boolean {
    if (m.k === "away" && this.open && this.s.who.filter((w) => w.line === "here").length > FEW) return true;
    if (this.ws?.readyState === 1 && this.way === "in") {
      this.ws.send(JSON.stringify(m));
      if (m.k === "a" || m.k === "say") this.listen();
      return true;
    }
    if (m.k === "away") this.away = m;
    return false;
  }
  /** From the page a phone gets that's been taken out: the one thing it can still say. */
  ask() {
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify({ k: "ask" } satisfies In));
  }
}

// ---- the door ----

export type Look = { found: Found } | { /** A public lobby's. */ open: FoundOpen } | { why: "none" | "wait" | "full-day" | "signal"; wait?: number };
/** Whose room four letters are, or which public lobby. A room that can't be had for any reason but its letters is the day's allowance gone, or Cloudflare away: it says
 *  the same, since there's the same to do about it. */
export async function look(base: string, code: string): Promise<Look> {
  try {
    const r = await fetch(`${base}/look/${code}?open=1`, { credentials: "omit", signal: AbortSignal.timeout?.(8_000) });
    if (r.ok) return ((x) => ("public" in x ? { open: x } : { found: x }))((await r.json()) as Found | FoundOpen);
    const m = (await r.json().catch(() => ({}))) as { why?: string; wait?: number };
    return m.why === "none" ? { why: "none" } : m.why === "wait" ? { why: "wait", wait: m.wait } : { why: "full-day" };
  } catch {
    return { why: navigator.onLine === false ? "signal" : "full-day" };
  }
}
export async function openRoom(base: string, game: GameOn, key: string): Promise<{ code: string } | { why: "lots" | "full-day" | "signal" }> {
  try {
    const r = await fetch(`${base}/open`, { method: "POST", credentials: "omit", body: JSON.stringify({ game, key }), signal: AbortSignal.timeout?.(10_000) });
    const m = (await r.json().catch(() => ({}))) as { code?: string; why?: string };
    return r.ok && m.code ? { code: m.code } : { why: m.why === "lots" ? "lots" : "full-day" };
  } catch {
    return { why: navigator.onLine === false ? "signal" : "full-day" };
  }
}
/** Which public lobbies there are, and who's in them. Not said, there are none: the door is as it is without. */
export async function lobbies(base: string): Promise<Lobbies> {
  try {
    const r = await fetch(`${base}/lobbies`, { credentials: "omit", signal: AbortSignal.timeout?.(4_000) });
    const m = (await r.json()) as Lobbies;
    return r.ok && m.on ? m : { on: false, games: {} };
  } catch {
    return { on: false, games: {} };
  }
}
const NO_SEAT = ["house", "lots", "off", "full", "over", "none"] as const;
/** A seat in a game's lobby, or in the one with some letters: which one it is, or why there isn't one. */
export async function seat(base: string, to: { game: GameOn } | { letters: string }, key: string): Promise<{ id: string; game?: GameOn } | { why: (typeof NO_SEAT)[number] | "full-day" | "signal" } | { why: "wait"; wait: number }> {
  try {
    const r = await fetch(`${base}/seat`, { method: "POST", credentials: "omit", body: JSON.stringify({ ...to, key }), signal: AbortSignal.timeout?.(10_000) });
    const m = (await r.json().catch(() => ({}))) as { id?: string; game?: GameOn; why?: string; wait?: number };
    if (m.why === "wait") return { why: "wait", wait: m.wait ?? 4_000 };
    return r.ok && m.id ? { id: m.id, ...(m.game && { game: m.game }) } : { why: NO_SEAT.find((x) => x === m.why) ?? "full-day" };
  } catch {
    return { why: navigator.onLine === false ? "signal" : "full-day" };
  }
}
/** A code has no vowels and nothing that looks like something else: an O is a Q, an I is an L. A pasted address is its last four letters. */
export const tidy = (x: string) =>
  x
    .toUpperCase()
    .trim()
    .replace(/^.*[/#](?=[A-Z]{4}$)/, "")
    .replace(/[O0]/g, "Q")
    .replace(/[I1]/g, "L")
    .replace(/[^A-Z]/g, "")
    .slice(0, 4);
