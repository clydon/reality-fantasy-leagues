// The phone's line to its room (docs/PLAN-guests.md, "How it runs"; the room itself: rooms/src/room.ts): joined, dropped and joined again, what's
// been told put together, and the room's clock. It decides nothing, and it's the only thing on this page that speaks to the room: about twenty
// messages (rooms/src/protocol.ts In), with nowhere to put anything else.
import { CLOSED, type Asker, type Body, type Call, type Found, type GameOn, type In, type Line, type Meta, type No, type Out, type Vote, type Who } from "../../../rooms/src/protocol";

export type { Asker, Body, Call, Found, GameOn, Line, Meta, No, Vote, Who };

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
  asks: Asker[];
  undo: { who: string[]; until: number } | null;
}
const NOTHING: Told = { me: null, you: null, who: [], calls: [], lines: [], meta: null, on: {}, vote: null, asks: [], undo: null };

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
  if (o.calls) n.calls = put(n.calls, o.calls);
  if (o.lines) n.lines = put(n.lines, o.lines);
  if (o.meta) n.meta = { ...n.meta, ...o.meta, ...(o.meta.run && { run: { skip: undefined, ...n.meta?.run, ...("skip" in o.meta.run ? {} : { skip: undefined }), ...o.meta.run } }) } as Meta;
  if (o.on) n.on = o.on;
  if ("vote" in o) n.vote = o.vote ?? null;
  if (o.asks) n.asks = o.asks;
  if ("undo" in o) n.undo = o.undo ?? null;
  return n;
}

export interface Joining {
  key: string;
  name: string;
  animal: string;
  colour: string;
  /** No name typed: the room makes it one of a kind. */
  auto: boolean;
}

/** Tried again this soon, then twice as long, up to a quarter of a minute. */
const AGAIN_MS = 700;
const AGAIN_MAX_MS = 15_000;
/** Said something and heard nothing for this long: the connection's dead and hasn't said so. */
const DEAF_MS = 7_000;

export class RoomLink {
  s: Told = NOTHING;
  way: Way = "joining";
  /** Why the room said no to the last thing that needed a yes, and to what. */
  no: { k: In["k"]; why: No; wait?: number; at: number } | null = null;
  version = 0;
  onChange: (() => void) | null = null;
  /** The room's clock less this phone's: the least that's been seen, since every message takes a little to come. */
  private off: number | null = null;
  private ws: WebSocket | null = null;
  private tries = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private deaf: ReturnType<typeof setTimeout> | null = null;
  private stopped = false;
  /** What couldn't go: the last answer to each question, and whether the phone's put away. */
  private held = new Map<string, In>();

  constructor(
    readonly base: string,
    readonly code: string,
    private who: Joining
  ) {}

  /** The room's time now. */
  time(now = Date.now()): number {
    return now + (this.off ?? 0);
  }
  get host() {
    return !!this.s.me && this.s.me === this.s.meta?.host;
  }

  start() {
    this.stopped = false;
    this.connect();
    addEventListener("online", this.now);
  }
  stop(leave = false) {
    if (leave) this.send({ k: "leave" });
    this.stopped = true;
    removeEventListener("online", this.now);
    if (this.timer) clearTimeout(this.timer);
    if (this.deaf) clearTimeout(this.deaf);
    const ws = this.ws;
    this.ws = null;
    // Said goodbye: the room shuts it, once that's reached it.
    if (!leave) ws?.close();
  }
  /** Typing again: what was wrong with the last one has been read. */
  heard() {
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
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify({ k: "join", ...this.who } satisfies In));
  }
  private connect() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const old = this.ws;
    this.ws = null;
    old?.close();
    const ws = new WebSocket(`${this.base.replace(/^http/, "ws")}/r/${this.code}`);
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
    const at = Date.now();
    const o = JSON.parse(text) as Out;
    if (o.now) this.off = this.off == null || o.now - at > this.off || Math.abs(o.now - at - this.off) > 5_000 ? o.now - at : this.off;
    if (o.no) this.no = { ...o.no, at };
    this.s = told(this.s, o);
    if (o.you && o.you.at !== "in" && !o.all) this.s = { ...NOTHING, you: o.you };
    this.tries = 0;
    if (o.all) {
      this.way = "in";
      this.no = null;
      const held = [...this.held.values()];
      this.held.clear();
      for (const m of held) this.send(m);
    }
    this.changed();
  }

  /** Whether it went. An answer waits for the signal; nothing else is worth saying late. */
  send(m: In): boolean {
    if (this.ws?.readyState === 1 && this.way === "in") {
      this.ws.send(JSON.stringify(m));
      if (m.k === "a" || m.k === "say") this.listen();
      return true;
    }
    if (m.k === "a") this.held.set(m.q, m);
    if (m.k === "away") this.held.set("away", m);
    return false;
  }
  /** From the page a phone gets that's been taken out: the one thing it can still say. */
  ask() {
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify({ k: "ask" } satisfies In));
  }
}

// ---- the door ----

export type Look = { found: Found } | { why: "none" | "wait" | "full-day" | "signal"; wait?: number };
/** Whose room four letters are. A room that can't be had for any reason but its letters is the day's allowance gone, or Cloudflare away: it says
 *  the same, since there's the same to do about it. */
export async function look(base: string, code: string): Promise<Look> {
  try {
    const r = await fetch(`${base}/look/${code}`, { credentials: "omit", signal: AbortSignal.timeout?.(8_000) });
    if (r.ok) return { found: (await r.json()) as Found };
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
