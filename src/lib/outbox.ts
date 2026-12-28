// What's been tapped and hasn't been answered yet (docs/PLAN-lost-signal.md; the user, 2026-12-23: "we want their actions to be able to be
// submitted a little late so brief disconnections like this don't ruin their experience"). The rules alone: kept on the phone under the
// account's id, sent in order and one at a time, each till our server has said yes or no. The page's own (localStorage, fetch, the hooks) is
// src/new/outbox.ts. tests/outbox.test.js.
//
// Whether there's a signal is known here too, from everything the app asks: nothing answered for 8 seconds, or the phone saying so itself.

export interface Errand {
  /** Made on the phone, the same for every try. */
  key: string;
  /** What it is, for whoever says how it went: "mid", "call", "said", "poll", "score", "result", "lock", "say", "unsay", "sip", "unsip". */
  kind: string;
  /** What it settles: a later one for the same takes its place while it's still here, but for an answer to a call (EACH). */
  slot: string | null;
  url: string;
  method: "POST" | "PUT" | "DELETE";
  body: Record<string, unknown> | null;
  /** Asked before it, each time, till it's a yes: joining the call it answers, or where they are in its game. */
  first: Ahead | Ahead[] | null;
  /** Where it's taken back by its key, once it may have got in (`:key`): what it made goes, and one still on its way is never said. */
  undo?: string;
  /** When the thumb came down, by the server's clock. */
  tapped: number;
  /** `tapped` is by the phone's own clock still: nothing had said the time yet. */
  guess?: true;
  tries: number;
  /** Times the server broke on it. */
  broke: number;
  /** An earlier answer to the same is in: a no to this one leaves that. */
  stands?: boolean;
  /** What the screen needs to say of it (after the page has been closed too). */
  note: Record<string, unknown>;
}
export interface Ahead {
  url: string;
  body: Record<string, unknown>;
}
/** `ago`: how long since the thumb came down, where it's sent a moment after (ms). */
export type NewErrand = Pick<Errand, "kind" | "url"> & Partial<Pick<Errand, "slot" | "method" | "body" | "first" | "undo" | "stands" | "note">> & { ago?: number };

/** What came back; status 0: nothing did. `date`: the server's clock. */
export interface Heard {
  status: number;
  body: { error?: string } & Record<string, unknown>;
  date: number | null;
}
export interface Wires {
  load(): string | null;
  save(list: string | null): void;
  /** One try; it never throws. */
  send(url: string, method: Errand["method"], body: Record<string, unknown> | null, ms: number): Promise<Heard>;
  steady(): number;
  /** In `ms`; what it answers calls it off. */
  later(run: () => void, ms: number): () => void;
  /** One tab at a time. */
  turn(run: () => Promise<void>): Promise<void>;
  online(): boolean;
  key(): string;
}

export interface Told {
  errand: Errand;
  ok: boolean;
  body: Heard["body"];
  /** The server's own words, or none. */
  why: string | null;
  status: number;
  /** Whoever tapped it here is still waiting to hear: they say it. */
  heard: boolean;
}
export interface OutboxState {
  /** No signal: nothing's answered. */
  lost: boolean;
  /** Since when, by the steady clock. */
  since: number | null;
  /** Waiting to send, and it shows: not one that's only on its way. */
  waiting: Errand[];
  /** Everything not answered yet, those on their way too. */
  all: Errand[];
  /** The last time it was gone and came back, by the steady clock. */
  back: { from: number; to: number } | null;
  /** Everything that was waiting went, once the signal was back: when, by the steady clock. */
  sent: number | null;
}

export class Refused extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** An earlier answer to the same is in, and stands. */
    readonly stands = false
  ) {
    super(message);
  }
}
/** Taken out before it went. */
export class TakenOut extends Error {}

export const TRY_MS = 8_000;
export const MOST = 60;
/** Nothing waits longer than this. */
export const KEEP_MS = 24 * 60 * 60_000;
const AGAIN_MS = [1_000, 2_000, 4_000, 8_000, 15_000];
/** The server's broken on it this often: it's the errand, not the signal, and what's behind it has waited long enough. */
const BROKE_MOST = 6;
/** The most sent at once as a page closes. */
const LEAVING_MOST = 10;
/** Answers to calls: each goes, judged by its own tap. One tapped after the call closed never takes the place of one given in time. */
const EACH = ["mid", "call"];
const each = (e: Errand) => EACH.includes(e.kind);

/** What the server's sent: what it is, when the thumb came down, and the key that says it's the same one again. */
const sentOf = (e: Errand) => (e.method === "DELETE" ? null : { ...e.body, ...whenOf(e), key: e.key });
/** (By the phone's own clock alone, it isn't said: the server's word is as good.) */
const whenOf = (e: Errand) => (e.guess ? {} : { tapped: e.tapped });
const urlOf = (e: Errand) => (e.method === "DELETE" && !e.guess ? `${e.url}${e.url.includes("?") ? "&" : "?"}tapped=${e.tapped}` : e.url);

/** A read of a watch along's as it goes while an answer to a call is still to send: without its heartbeat, so the phone's never heard from past the
 *  call's close by something of its own that got there first (the server judges a late answer by that silence: sports/late.ts). Null for one
 *  that's nothing but one (the clock kept for the couch, the night's session): it's held, and goes again after. */
export function unheard(path: string, method = "GET"): string | null {
  const [at, q] = path.split("?");
  if (method !== "GET") return /\/watch\/[^/]+\/(session|together)$/.test(at) ? null : path;
  if (!q) return path;
  const params = new URLSearchParams(q);
  for (const k of ["beat", "told"]) params.delete(k);
  // (Several reads in one: each one's own.)
  const inner = params.getAll("p");
  if (at === "/api/screen" && inner.length) {
    params.delete("p");
    for (const p of inner) params.append("p", unheard(p)!);
  }
  return `${at}?${params}`;
}

/** What an answer means for what was asked: it's in, it's a no, or it's asked again. */
export function meaning(h: Heard, method: Errand["method"]): "yes" | "no" | "again" {
  if (h.status >= 200 && h.status < 300) return "yes";
  // Gone already is what was wanted; in it already, too.
  if (h.status === 404 && method === "DELETE") return "yes";
  if (h.status === 409 && /already in it/i.test(h.body.error ?? "")) return "yes";
  if (!h.status || [401, 408, 425, 429].includes(h.status) || h.status >= 500) return "again";
  return "no";
}

export class Outbox {
  private list: Errand[] = [];
  private on: { key: string; dropped?: boolean } | null = null;
  private asks = new Map<string, { yes: (body: Heard["body"]) => void; no: (e: Error) => void }>();
  private ears = new Set<(t: Told) => void>();
  private looks = new Set<() => void>();
  private off: number | null = null;
  private lost = false;
  private since: number | null = null;
  private sent: number | null = null;
  private owed = false;
  private wasGone: { from: number; to: number } | null = null;
  private eager = false;
  private stopWait: (() => void) | null = null;
  private failed: "signal" | "server" | null = null;
  /** The last one sent at once because something else had been answered. */
  private hurried: string | null = null;
  private going: Promise<void> | null = null;
  private tryEnds: (() => void)[] = [];
  /** What's been asked and not answered since anything last was: when the first of it was, and the timer on it. */
  private quiet: { from: number; stop: () => void } | null = null;
  private snap: OutboxState = { lost: false, since: null, waiting: [], all: [], back: null, sent: null };

  constructor(private w: Wires) {
    this.read();
    if (!w.online()) this.noSignal();
  }

  // ---- the server's clock ----
  /** The time by the server's clock, carried on by one that can't be set. The most it's been ahead: every answer takes a little to come, and one
   *  kept on the way says an older time. */
  time(): number {
    return Math.round(this.w.steady() + (this.off ?? 0));
  }

  // ---- whether there's a signal ----
  /** Something's been asked, by anyone in the app. `ended`: how it went, once it has (null: called off by the page itself). */
  asked(): (h: { ok: boolean; date?: number | null } | null) => void {
    this.quiet ??= { from: this.w.steady(), stop: this.w.later(() => this.noSignal(), TRY_MS) };
    const from = this.w.steady();
    return (h) => {
      if (h?.ok) this.answered(h.date ?? null, from);
      else if (!h) this.unasked();
    };
  }
  private unasked() {
    this.quiet?.stop();
    this.quiet = null;
  }
  /** Our server's said something. */
  answered(date: number | null, from: number | null = null) {
    if (date != null) {
      const off = date - this.w.steady();
      const first = this.off == null;
      if (first || off > this.off!) this.off = off;
      if (first && this.list.some((x) => x.guess)) {
        this.read();
        this.list = this.list.map(({ guess, ...x }) => (guess ? { ...x, tapped: Math.round(x.tapped + off) } : x));
        this.write();
      }
    }
    this.unasked();
    // The phone says there's none, and what's just come had been on its way since before. (One asked since that gets through is a signal,
    // whatever the phone says.)
    if (this.lost && !this.w.online() && !(from != null && from > (this.since ?? 0))) return;
    const was = this.lost;
    if (was) this.wasGone = { from: this.since ?? this.w.steady(), to: this.w.steady() };
    this.lost = false;
    this.since = null;
    // What was waiting for a signal goes at once: each time there was none, and once where nothing had said so yet. Not through even then, with everything
    // else answered, it isn't the signal it's short of, and it keeps to the wait it has (December 24, 2026: one went 18 times in 5.6 seconds).
    if (this.failed === "signal" && this.list.length && (was || this.hurried !== this.list[0].key)) {
      this.hurried = this.list[0].key;
      this.back();
    } else if (was && !this.list.length) this.owed = false;
    if (was) this.say();
  }
  noSignal() {
    this.unasked();
    if (this.lost) return;
    this.lost = true;
    this.owed ||= this.list.length > 0;
    this.since = this.w.steady();
    this.sent = null;
    this.say();
  }

  // ---- what's kept ----
  private read() {
    try {
      const v = JSON.parse(this.w.load() ?? "[]");
      this.list = Array.isArray(v) ? v.filter((x) => x && typeof x.key === "string" && typeof x.url === "string" && x.url.startsWith("/api/")) : [];
    } catch {
      this.list = [];
    }
  }
  private write() {
    this.w.save(this.list.length ? JSON.stringify(this.list) : null);
  }
  /** Another tab has changed what's kept: what isn't there any more has gone from there. */
  changedElsewhere() {
    this.read();
    for (const [key, ask] of [...this.asks])
      if (key !== this.on?.key && !this.list.some((x) => x.key === key)) {
        this.asks.delete(key);
        ask.yes({});
      }
    this.say();
    this.now();
  }

  private stamp(ago: number) {
    return { key: this.w.key(), tapped: Math.round(this.time() - ago), ...(this.off == null ? { guess: true as const } : {}), tries: 0, broke: 0 };
  }
  /** To send, from now till it's answered. `done`: the server's answer, or its no (Refused). */
  put({ ago = 0, ...n }: NewErrand): { key: string; done: Promise<Heard["body"]> } {
    const e: Errand = { slot: null, method: "POST", body: null, note: {}, ...n, first: Array.isArray(n.first) && !n.first.length ? null : (n.first ?? null), ...this.stamp(ago) };
    this.read();
    const old = e.slot && !each(e) ? this.list.findIndex((x) => x.slot === e.slot && x.key !== this.on?.key) : -1;
    if (old < 0 && this.list.length >= MOST) return { key: e.key, done: Promise.reject(new Refused("Too much is waiting to send already", 0)) };
    if (old >= 0) {
      const was = this.list[old];
      e.first ??= was.first;
      // It may have got in with its answer lost: this one says so by going again whatever happens.
      e.tries = was.tries;
      this.list[old] = e;
      this.settle(was.key, new TakenOut("Changed before it was sent"));
    } else this.list.push(e);
    this.owed ||= this.lost;
    this.write();
    const done = new Promise<Heard["body"]>((yes, no) => this.asks.set(e.key, { yes, no }));
    // Nobody has to be listening.
    done.catch(() => {});
    this.say();
    // (Straight off, unless it's known to be no use: then as the signal's back, or in its turn.)
    if (!this.stopWait || this.failed !== "server") this.now();
    return { key: e.key, done };
  }
  /** Undone. One that never left the phone is just gone; one that may have got in is taken back by its key, now or once there's a signal. False:
   *  it's in already, or it may be and nothing can take it back from here, so it's left to go. */
  takeOut(key: string): boolean {
    this.read();
    const at = this.list.findIndex((x) => x.key === key);
    const e = this.list[at];
    if (!e) return false;
    const left = e.tries > 0 || this.on?.key === key;
    if (left && !e.undo) return false;
    const back: Errand[] = left ? [{ kind: "unsay", slot: null, url: e.undo!.replace(":key", key), method: "DELETE", body: null, first: null, note: {}, ...this.stamp(0) }] : [];
    this.list.splice(at, 1, ...back);
    this.write();
    this.settle(key, new TakenOut("Taken back"));
    this.say();
    if (left && this.failed !== "server") this.now();
    return true;
  }
  private settle(key: string, r: Heard["body"] | Error): boolean {
    const ask = this.asks.get(key);
    this.asks.delete(key);
    if (r instanceof Error) ask?.no(r);
    else ask?.yes(r);
    return !!ask;
  }

  // ---- sending ----
  /** The signal's back, or may be (the phone says so, or it's been picked up): now, and at once again if the try that's out is from before. */
  back() {
    if (this.on) this.eager = true;
    else this.now();
  }
  /** Now, whatever it was waiting for. */
  now() {
    this.stopWait?.();
    this.stopWait = null;
    if (this.list.length) void this.go();
  }
  private go(): Promise<void> {
    return (this.going ??= this.w
      .turn(() => this.run())
      .catch(() => {
        this.stopWait ??= this.w.later(() => this.now(), AGAIN_MS[0]);
      })
      .finally(() => {
        this.going = null;
        // One put in as the last was being finished with.
        if (this.list.length && !this.stopWait) void this.go();
      }));
  }
  private async run() {
    for (;;) {
      this.read();
      const old = this.list.filter((x) => !x.guess && this.time() - x.tapped > KEEP_MS);
      if (old.length) {
        this.list = this.list.filter((x) => !old.includes(x));
        this.write();
        for (const x of old) this.tell(x, { status: 0, body: {}, date: null }, false, null);
        this.say();
      }
      const e = this.list[0];
      if (!e) break;
      this.on = { key: e.key };
      const heard = this.asked();
      const h = await this.attempt(e);
      this.on = null;
      heard({ ok: !!h.status, date: h.date });
      this.read();
      const at = this.list.findIndex((x) => x.key === e.key);
      let m = meaning(h, e.method);
      // Taken back while it was out, or another tab's done with it.
      const gone = at < 0;
      if (gone) m = "yes";
      const newer = m === "again" && at >= 0 && e.slot && !each(e) ? this.list.findIndex((x, i) => i > at && x.slot === e.slot) : -1;
      if (m === "again" && h.status === 500 && e.broke + 1 >= BROKE_MOST) m = "no";
      if (m === "again" && newer < 0) {
        this.list[at] = { ...e, tries: e.tries + 1, broke: e.broke + (h.status === 500 ? 1 : 0) };
        this.write();
        this.failed = h.status ? "server" : "signal";
        this.owed ||= this.lost;
        const ms = this.eager ? 0 : AGAIN_MS[Math.min(e.tries, AGAIN_MS.length - 1)];
        this.eager = false;
        this.stopWait?.();
        this.stopWait = this.w.later(() => {
          this.stopWait = null;
          void this.go();
        }, ms);
        if (!h.status && !this.w.online()) this.noSignal();
        this.ended();
        this.say();
        return;
      }
      if (m === "again") {
        // Answered again since: only the last one's worth sending, and it asks what this one would have first.
        const last = this.list[newer];
        this.list[at] = { ...last, first: last.first ?? e.first, tries: e.tries + 1 };
        this.settle(e.key, new TakenOut("Changed before it was sent"));
      }
      if (at >= 0) this.list.splice(newer < 0 ? at : newer, 1);
      // Whether there's an answer of theirs in, for the ones after it.
      if (each(e) && e.slot && m !== "again") {
        const stands = m === "yes" ? e.note.value !== null : e.stands;
        this.list = this.list.map((x) => (x.slot === e.slot ? { ...x, stands } : x));
      }
      this.write();
      this.failed = null;
      this.eager = false;
      // A no is said by whoever tapped it: "it's sent" beside it would be the other way about.
      if (m === "no") this.owed = false;
      if (gone) this.settle(e.key, h.body);
      else if (m !== "again") this.tell(e, h, m === "yes", m === "no" ? (h.status >= 500 ? null : (h.body.error ?? null)) : null);
      this.ended();
      this.say();
    }
    if (this.owed) {
      this.owed = false;
      this.sent = this.w.steady();
      this.say();
    }
  }
  private async attempt(e: Errand): Promise<Heard> {
    for (const x of e.first ? [e.first].flat() : []) {
      const h = await this.w.send(x.url, "POST", x.body, TRY_MS);
      if (meaning(h, "POST") !== "yes") return h;
    }
    return this.w.send(urlOf(e), e.method, sentOf(e), TRY_MS);
  }
  private tell(errand: Errand, h: Heard, ok: boolean, why: string | null) {
    const heard = this.settle(errand.key, ok ? h.body : new Refused(why ?? "", h.status, errand.stands));
    for (const f of this.ears) f({ errand, ok, body: h.body, why, status: h.status, heard });
  }
  private ended() {
    const all = this.tryEnds;
    this.tryEnds = [];
    for (const f of all) f();
  }
  /** Whether one of these is still to send. */
  waits(kinds: readonly string[]): boolean {
    return this.list.some((x) => kinds.includes(x.kind));
  }
  /** Before anything's heard of how things went: what was tapped is said first, or tried (docs/PLAN-lost-signal.md: "a phone never hears what
   *  happened before saying what it tapped"). Done at once with nothing waiting. */
  async saidFirst(kinds: readonly string[]): Promise<void> {
    if (!this.waits(kinds)) return;
    await new Promise<void>((done) => {
      this.tryEnds.push(done);
      // (Another tab may have the turn.)
      this.w.later(done, TRY_MS + 1_000);
      this.now();
    });
    // Tried, and the next one's going already: that one too, for as long as they get through.
    if (this.on && !this.failed) return this.saidFirst(kinds);
  }
  /** The page is going: a few once more, answers first (they're the ones that can be too late), for the browser to carry on with. What's said twice is
   *  once to the server; the rest go as the app opens. */
  leaving() {
    this.read();
    const go = this.list.filter((e) => e.key !== this.on?.key && !e.first);
    for (const e of [...go.filter(each), ...go.filter((x) => !each(x))].slice(0, LEAVING_MOST)) void this.w.send(urlOf(e), e.method, sentOf(e), TRY_MS);
  }

  // ---- who's listening ----
  onTold(f: (t: Told) => void): () => void {
    this.ears.add(f);
    return () => void this.ears.delete(f);
  }
  subscribe = (f: () => void): (() => void) => {
    this.looks.add(f);
    return () => void this.looks.delete(f);
  };
  state = (): OutboxState => this.snap;
  private say() {
    this.snap = { lost: this.lost, since: this.since, waiting: this.lost ? [...this.list] : this.list.filter((x) => x.tries > 0), all: [...this.list], back: this.wasGone, sent: this.sent };
    for (const f of this.looks) f();
  }
}
