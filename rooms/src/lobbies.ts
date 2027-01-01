// The public lobbies' front desk (docs/PLAN-guests.md, "The public lobby"): one small Durable Object that knows which there are, gives out the seats, and
// says how many are in each. A lobby itself is a room like any other (room.ts, `public`), made as the first person joins its game: nothing's here for a
// game nobody's joined. It also holds the day: strangers may have a share of what Cloudflare gives for nothing, and friends' parties always have the rest.
import { DurableObject } from "cloudflare:workers";
import { codeFrom } from "./filter";
import { FANS, LOBBY, type Area, type Came, type CameTo, type Desk, type GameOn, type Lobbies as Door, type Note, type Reddit, type Spent, type Trouble, type Want } from "./protocol";
import { FOOTBALL, leagueOf } from "./sports";
import { mark, type Env, type RoomObject } from "./worker";

interface Kept {
  id: string;
  /** Its four letters. None for one that was made before they had any. */
  letters?: string;
  teams: string[];
  starts: number;
  event: string;
  /** Where it isn't football. */
  league?: string;
  n: number;
  /** With whoever's only watching (room.ts `shown`); absent from one that hasn't said. */
  near?: number;
  faces: [string, string][];
  full: boolean;
  /** When it was last heard from, and when it's over. */
  at: number;
  dies: number;
  opened: number;
  /** Its game's over: whoever's in it can stay a while, and nobody new's put there. */
  closes?: number;
  /** All it's taken, and how much of that was before today. */
  spent: Spent;
  before?: Spent;
}
/** Trouble as it's kept: with whether the desk last silenced them or let them be heard. */
type Told = Trouble & { quieted?: boolean };
interface Day {
  day: string;
  /** What the ones that are over took. */
  spent: Spent;
  /** What this one's had asked of it. */
  asked: number;
  /** Lobbies made as each connection came in. */
  by: Record<string, number>;
}
/** A private room somebody wants Reddit in (worker.ts `tellWants`): its object's own id, and never its letters. In no list anybody's shown: our server's told the games, and no page is told a thing. */
interface Asks extends Want {
  id: string;
  event: string;
  /** The last of `recent` it's been given. */
  n: number;
  /** Its `till` as it was written down. */
  wrote: number;
}
interface Item {
  p: string;
  big?: boolean;
  all: Reddit[];
}
/** A game's newest comments, kept here for a private room that's just begun to ask, and so that one's woken only for what somebody in it would see. */
const RECENT = { most: 12, for: 10 * 60_000 };
const ASKS_MOST = 1_000;
/** How nights were played (night.ts): a row each, this many, and none bigger than this (a hundred people's is 8 KB). Then the oldest game's goes, by being written over: a night's one row written,
 *  however many there are. */
export const NIGHTS = { most: 500, bytes: 64_000, page: 40 };
interface KeptNight {
  /** The game's own day. */
  day: string;
  night: Uint8Array;
}
/** Kept this long, whether or not there's ever another (`alarm`), and this many of them at most. Whoever's silenced is for the night. */
const REPORTS_KEPT = 14 * 86_400_000;
const REPORTS_MOST = 200;
const NIGHT = 12 * 3_600_000;
/** The share of a free day public lobbies may have: 100,000 requests, 100,000 rows written, and 13,000 GB-seconds, which is 104,000,000 ms of one room
 *  awake. Friends' parties have what's left, whatever strangers do. */
export const SHARE: Spent = { req: 60_000, rows: 45_000, ms: 55_000_000 };
/** What a seat's taken to come to by the end of the night, kept back as it's given, so a lobby that's open can finish. Counted on a whole real game with ninety
 *  of them talking (Rams at Seahawks, December 25, 2026), three times what the quieter one it was first set by came to
 *  (scripts/dev-test/lobby-cost.js). */
export const SEAT: Spent = { req: 110, rows: 41, ms: 62_000 };
/** Lobbies one connection can be the first into, in a day. */
const FIRSTS = 6;
/** Nobody's put in one with fewer than this while there's another with this many: company, before room. */
const COMPANY = 12;
/** How many people are kept as told of tonight, at the most; and how long our own server has to hear it. */
const TOLD_MOST = 3_000;
const HEAR_MS = 5_000;
const WRITE_MS = 10_000;
const NONE: Spent = { req: 0, rows: 0, ms: 0 };
const add = (a: Spent, b: Spent, by = 1): Spent => ({ req: a.req + b.req * by, rows: a.rows + b.rows * by, ms: a.ms + b.ms * by });
const most = (a: Spent, b: Spent): Spent => ({ req: Math.max(a.req, b.req), rows: Math.max(a.rows, b.rows), ms: Math.max(a.ms, b.ms) });

const today = (x: { spent: Spent; before?: Spent }) => add(x.spent, x.before ?? NONE, -1);

/** Which of a game's lobbies somebody's put in: the emptiest that has company in it, so a second one isn't left with three; then the fullest with a seat. */
export function pick<T extends { n: number; full: boolean; opened: number }>(all: T[]): T | null {
  const open = all.filter((x) => !x.full).sort((a, b) => a.opened - b.opened);
  const thin = open.filter((x) => x.n > 0 && x.n < COMPANY && all.some((y) => y !== x && y.n > x.n)).sort((a, b) => a.n - b.n)[0];
  return thin ?? open.sort((a, b) => b.n - a.n)[0] ?? null;
}
/** Whether the day has another seat in it: what's been taken, and for whoever's in one now, no less than a seat comes to. */
export function spare(over: Spent, open: { n: number; spent: Spent; before?: Spent }[], asked: number): boolean {
  const all = open.reduce((s, x) => add(s, most(today(x), add(NONE, SEAT, x.n))), add(over, { req: asked, rows: 0, ms: 0 }));
  const then = add(all, SEAT);
  return then.req <= SHARE.req && then.rows <= SHARE.rows && then.ms <= SHARE.ms;
}
/** How much of what lobbies may have is gone or spoken for, in hundredths, by whichever's furthest: at 100 there isn't another seat. */
export function usedOf(over: Spent, open: { n: number; spent: Spent; before?: Spent }[], asked: number): number {
  const all = open.reduce((s, x) => add(s, most(today(x), add(NONE, SEAT, x.n))), add(over, { req: asked, rows: 0, ms: 0 }));
  return Math.min(100, Math.floor(Math.max(all.req / SHARE.req, all.rows / SHARE.rows, all.ms / SHARE.ms) * 100));
}

export type Seat = { id: string } | { why: "off" | "full-day" | "house" | "lots" } | { /** By its letters: that one has nobody else in it tonight, or is finished. */ why: "full" | "over" } | { why: "wait"; wait: number };

export class Lobbies extends DurableObject<Env> {
  private readonly all: Kept[];
  private day: Day;
  private on: boolean | null;
  private wroteAt = 0;
  private salt: string;
  private trouble: Told[];
  /** Whoever's silenced tonight, by their connection. */
  private quiet: Record<string, number>;
  private asked: Asks[];
  /** Phones our own server's been told of tonight, by a mark of their own, and when. */
  private toldOf: Record<string, number> | null = null;
  private readonly recent = new Map<string, { n: number; t: number; x: Item }[]>();
  private n = 0;
  /** Which of the nights' places are taken, and by which day's: read as the first night comes since this was last put away. */
  private days: Map<string, string> | null = null;
  /** One at a time for a game: two people at the same second are in the same lobby. */
  private readonly line = new Map<string, Promise<unknown>>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const kv = ctx.storage.kv;
    this.all = kv.get<Kept[]>("all") ?? [];
    this.on = kv.get<boolean>("on") ?? null;
    this.day = kv.get<Day>("day") ?? this.fresh(Date.now());
    this.trouble = kv.get<Told[]>("trouble") ?? [];
    this.quiet = kv.get<Record<string, number>>("quiet") ?? {};
    this.asked = kv.get<Asks[]>("asks") ?? [];
    // Higher than any it gave before it was last put away.
    this.n = Date.now() * 1_000;
    this.salt = kv.get<string>("salt") ?? "";
    if (!this.salt) kv.put("salt", (this.salt = crypto.randomUUID()));
    // (Reports from before they went by themselves have nothing set to take them.)
    void this.forgetIn(Date.now());
  }
  private fresh = (now: number): Day => ({ day: new Date(now).toISOString().slice(0, 10), spent: NONE, asked: 0, by: {} });
  private get open() {
    return this.on ?? this.env.LOBBIES === "yes";
  }
  /** Written as something's really changed, or now and then: counts that are lost with a sleep are told again within a minute. */
  private keep(now: number, must = false) {
    if (!must && now - this.wroteAt < WRITE_MS) return;
    this.wroteAt = now;
    this.ctx.storage.kv.put("all", this.all);
    this.ctx.storage.kv.put("day", this.day);
    this.day.asked += 2;
  }
  /** Midnight in Greenwich is a new day's allowance; and whatever's over is out of the list. */
  private tidy(now: number) {
    const day = new Date(now).toISOString().slice(0, 10);
    if (day !== this.day.day) {
      this.day = this.fresh(now);
      // What an open one took yesterday was yesterday's.
      for (const x of this.all) x.before = x.spent;
    }
    this.day.asked++;
    for (let i = this.all.length - 1; i >= 0; i--) if (this.all[i].dies < now) this.drop(this.all[i]);
  }
  private drop(x: Kept) {
    this.day.spent = add(this.day.spent, today(x));
    this.all.splice(this.all.indexOf(x), 1);
  }
  private spare = () => spare(this.day.spent, this.all, this.day.asked);

  door(): Door {
    const now = Date.now();
    this.tidy(now);
    if (!this.open) return { on: false, games: {} };
    const games: Door["games"] = {};
    for (const event of new Set(this.all.map((x) => x.event))) {
      const all = this.all.filter((y) => y.event === event && !y.closes);
      // (One number's one game's. Somebody who says it's another sport's has a lobby to himself, and the door goes on counting the one everybody's in.)
      const most = all.reduce<Kept | null>((a, b) => (a && a.n >= b.n ? a : b), null);
      const x = pick(all.filter((y) => leagueOf(y) === leagueOf(most!)));
      if (x?.n) games[event] = { ...(x.league && { league: x.league }), n: x.n, faces: x.faces };
    }
    const used = usedOf(this.day.spent, this.all, this.day.asked);
    return { on: true, ...(!this.spare() && { full: true }), ...(used >= 70 && { used }), games };
  }

  /** A seat in this game's lobby, which is made now if there isn't one with room; or in `to` and no other, for whoever has its letters. */
  async seat(game: GameOn, key: string, ip: string, to?: string): Promise<Seat> {
    const before = this.line.get(game.event);
    const mine = (async () => {
      await before?.catch(() => {});
      return this.seated(game, key, ip, to);
    })();
    this.line.set(game.event, mine);
    try {
      return await mine;
    } finally {
      if (this.line.get(game.event) === mine) this.line.delete(game.event);
    }
  }
  private async seated(game: GameOn, key: string, ip: string, to?: string): Promise<Seat> {
    const now = Date.now();
    this.tidy(now);
    if (!this.open) return { why: "off" };
    if (!this.spare()) return { why: "full-day" };
    const who = await mark(ip, this.salt);
    const from = { mark: who, quiet: now - (this.quiet[who] ?? -Infinity) < NIGHT };
    const tried = new Set<string>();
    if (to) {
      // (Its letters were looked up on the way here.)
      this.day.asked += 2;
      const x = this.all.find((y) => y.id === to && !y.closes);
      const r = x && (await this.room(to).hold(key, ip, from, true));
      if (x && !r) this.drop(x);
      if (!x || !r) return { why: "over" };
      Object.assign(x, { n: r.n, faces: r.faces, full: r.full, at: now });
      if (r.may === "house" || r.may === "full") return { why: r.may };
      if (r.may === "wait") return { why: "wait", wait: LOBBY.pace };
      return (this.keep(now), { id: to });
    }
    for (;;) {
      const x = pick(this.all.filter((y) => y.event === game.event && leagueOf(y) === game.league && !y.closes && !tried.has(y.id)));
      if (!x) break;
      tried.add(x.id);
      const r = await this.room(x.id).hold(key, ip, from);
      if (!r) {
        this.drop(x);
        continue;
      }
      Object.assign(x, { n: r.n, faces: r.faces, full: r.full, at: now });
      if (r.may === "house") return { why: "house" };
      if (r.may === "wait") return { why: "wait", wait: LOBBY.pace };
      if (r.may !== "full") return (this.keep(now), { id: x.id });
    }
    if ((this.day.by[who] ?? 0) >= FIRSTS) return { why: "lots" };
    this.day.by[who] = (this.day.by[who] ?? 0) + 1;
    const id = Array.from(crypto.getRandomValues(new Uint8Array(14)), (n) => "abcdefghijklmnopqrstuvwxyz0123456789"[n % 36]).join("");
    const letters = await this.lettersFor(id, game);
    const dies = await this.room(id).lobby(id, game, Math.min(LOBBY.holds, Number(this.env.HOLDS) || LOBBY.holds), letters);
    await this.room(id).hold(key, ip, from);
    this.all.push({ id, ...(letters && { letters }), event: game.event, ...(game.league !== FOOTBALL && { league: game.league }), teams: game.teams.map((t) => t[0]), starts: game.starts, n: 0, faces: [], full: false, at: now, dies, opened: now, spent: NONE });
    this.keep(now, true);
    return { id };
  }
  /** Four letters nobody has, friends or strangers. (None, and it's a lobby without.) */
  private async lettersFor(id: string, game: GameOn): Promise<string | null> {
    for (let i = 0; i < 8; i++) {
      const code = codeFrom(Math.random);
      this.day.asked += 3;
      if (await this.env.ROOMS.get(this.env.ROOMS.idFromName(code)).sign(id, game)) return code;
    }
    return null;
  }
  private room = (id: string) => this.env.ROOMS.get(this.env.ROOMS.idFromName(`lobby:${id}`));

  /** From our own server, to every lobby of a game with somebody in it, playing or only watching: how many that was. */
  async said(event: string, items: unknown[], stream?: unknown): Promise<number> {
    this.tidy(Date.now());
    const to = this.open ? this.all.filter((x) => x.event === event && (x.near ?? x.n) > 0 && !x.closes) : [];
    await Promise.all([...to.map((x) => this.room(x.id).said(items as Parameters<RoomObject["said"]>[0], stream).catch(() => {})), this.saidAsked(event, items, stream)]);
    // (The public ones. That there are any others isn't said to anybody, our own server among them.)
    return to.length;
  }

  // ---- private rooms that want Reddit ----

  /** One does, or more of it, or for longer; or none any more. Not counted against what public lobbies may have: `used` is anybody's to read. */
  asks(event: string, id: string, want: Want | null) {
    const had = this.asked.find((x) => x.id === id);
    this.asked = this.asked.filter((x) => x !== had && x.till > Date.now()).slice(-ASKS_MOST);
    if (want) this.asked.push({ id, event, ...want, n: had?.n ?? 0, wrote: want.till });
    if (had || want) this.ctx.storage.kv.put("asks", this.asked);
  }
  /** What's new to each of them, if there's something in it that somebody there would see: it's asleep, and every wake is one of the day's requests and a row. */
  private async saidAsked(event: string, items: unknown[], stream: unknown) {
    const now = Date.now();
    const had = (this.recent.get(event) ?? []).filter((r) => now - r.t < RECENT.for);
    for (const x of items as Item[]) if (typeof x?.p === "string" && Array.isArray(x.all) && !had.some((r) => r.x.p === x.p)) had.push({ n: ++this.n, t: now, x });
    this.recent.set(event, had.slice(-RECENT.most));
    for (const [k, all] of this.recent) if (!all.some((r) => now - r.t < RECENT.for)) this.recent.delete(k);
    let write = false;
    await Promise.all(
      this.asked.filter((x) => x.event === event && x.till > now).map(async (x) => {
        const news = (this.recent.get(event) ?? []).filter((r) => r.n > x.n);
        const said = x.level === 3 && Array.isArray(stream) && stream.length > 0;
        if (!said && !news.some((r) => x.level > 1 || r.x.all.some((c) => c && !c.unliked))) return;
        x.n = news.at(-1)?.n ?? x.n;
        const want = await this.env.ROOMS.get(this.env.ROOMS.idFromString(x.id)).said(news.map((r) => r.x), said ? stream : undefined).catch(() => undefined);
        // Not answering: it's tried with the next, till its time's up.
        if (want === undefined) return;
        if (!want) this.asked = this.asked.filter((y) => y !== x);
        write ||= !want || want.level !== x.level || want.till - x.wrote > FANS.renew;
        if (want) Object.assign(x, want);
      })
    );
    if (!write) return;
    for (const x of this.asked) x.wrote = x.till;
    this.ctx.storage.kv.put("asks", this.asked);
  }

  // ---- how nights were played ----

  /** One, from a room that's closed, public or private: which room isn't said, nor noted here. It goes in any empty place there is, so not even what order they came in can be read off them. */
  night(day: string, night: Uint8Array, open: boolean) {
    if (this.env.KEEP_NIGHTS !== "yes" || !/^\d{4}-\d\d-\d\d$/.test(day) || night.length > NIGHTS.bytes) return;
    const kv = this.ctx.storage.kv;
    this.days ??= new Map([...kv.list<KeptNight>({ prefix: "night/" })].map(([k, x]) => [k, x.day]));
    const empty = Array.from({ length: NIGHTS.most }, (_, i) => `night/${String(i).padStart(4, "0")}`).filter((k) => !this.days!.has(k));
    const at = empty.length ? empty[Math.floor(Math.random() * empty.length)] : [...this.days].reduce((a, b) => (b[1] < a[1] ? b : a))[0];
    kv.put(at, { day, night } satisfies KeptNight);
    this.days.set(at, day);
    // (A public lobby's is counted against what lobbies may have. A friends' room's isn't, as nothing of theirs is: that's anybody's to read.)
    if (open) (this.day.asked++, (this.day.spent = add(this.day.spent, { req: 0, rows: 1, ms: 0 })));
  }
  /** For our own server: some of them, and where the rest go on from. */
  nights(after: string | null): { nights: Uint8Array[]; next: string | null } {
    const some = [...this.ctx.storage.kv.list<KeptNight>({ prefix: "night/", limit: NIGHTS.page, ...(after?.startsWith("night/") && { startAfter: after }) })];
    return { nights: some.map(([, x]) => x.night), next: some.length === NIGHTS.page ? some.at(-1)![0] : null };
  }

  // ---- somebody's here ----

  /** People new to a room, told to our own server for whoever runs the site: each once an evening, whichever rooms they're in and however often they're back. It's said and let go: nobody in a
   *  room waits for it, and with that server away nobody hears of them. (A public lobby's is counted against what lobbies may have; a friends' room's isn't, since that's anybody's to read.) */
  async came(x: CameTo, who: { key: string; name: string | null; area?: Area }[]): Promise<void> {
    if (!this.env.DESK_KEY) return;
    const now = Date.now();
    const had = (this.toldOf ??= this.ctx.storage.kv.get<Record<string, number>>("told") ?? {});
    const fresh: { mark: string; name: string | null; area?: Area }[] = [];
    for (const p of who) {
      const m = await mark(p.key, this.salt);
      if (now - (had[m] ?? -Infinity) < NIGHT || fresh.some((f) => f.mark === m)) continue;
      had[m] = now;
      fresh.push({ mark: m, name: p.name, ...(p.area && { area: p.area }) });
    }
    if (!fresh.length) return;
    this.toldOf = Object.fromEntries(Object.entries(had).filter(([, t]) => now - t < NIGHT).slice(-TOLD_MOST));
    this.ctx.storage.kv.put("told", this.toldOf);
    if (x.open) this.day.asked += 2;
    const all: Came[] = x.open ? fresh.map(({ name, area }) => ({ ...x, name, ...(area && { area }) })) : [{ ...x, room: await mark(x.room, this.salt) }];
    await fetch(`${this.env.SITES.split(",")[0]}/api/rooms/came`, { method: "POST", headers: { authorization: `Bearer ${this.env.DESK_KEY}`, "content-type": "application/json" }, body: JSON.stringify({ came: all }), redirect: "manual", signal: AbortSignal.timeout(HEAR_MS) }).then(
      (r) => void r.body?.cancel(),
      () => {}
    );
  }

  /** Trouble in one: kept for the desk, and whoever's silenced is in the next one too. */
  noted(id: string, notes: Note[]) {
    const now = Date.now();
    this.tidy(now);
    const x = this.all.find((y) => y.id === id);
    if (!x) return;
    for (const n of notes) {
      this.trouble.push({ ...n, id: `${n.t.toString(36)}${n.who}${n.k[0]}${this.trouble.length}`, lobby: id, event: x.event });
      if (n.k === "quiet" && n.mark) this.quiet[n.mark] = now;
    }
    this.trouble = this.trouble.filter((n) => now - n.t < REPORTS_KEPT).slice(-REPORTS_MOST);
    for (const [k, t] of Object.entries(this.quiet)) if (now - t > NIGHT) delete this.quiet[k];
    this.ctx.storage.kv.put("trouble", this.trouble);
    this.ctx.storage.kv.put("quiet", this.quiet);
    this.day.asked += 2;
    void this.forgetIn(now);
  }
  /** The next of them to go, on its fourteenth day. One that's set for sooner is left: it goes off, finds what's due and is set again. */
  private async forgetIn(now: number) {
    if (!this.trouble.length) return;
    const due = Math.max(now + 1_000, Math.min(...this.trouble.map((x) => x.t)) + REPORTS_KEPT);
    const set = await this.ctx.storage.getAlarm();
    if (set == null || set > due) await this.ctx.storage.setAlarm(due);
  }
  async alarm() {
    const now = Date.now();
    this.trouble = this.trouble.filter((x) => now - x.t < REPORTS_KEPT);
    this.quiet = Object.fromEntries(Object.entries(this.quiet).filter(([, t]) => now - t < NIGHT));
    this.ctx.storage.kv.put("trouble", this.trouble);
    this.ctx.storage.kv.put("quiet", this.quiet);
    await this.forgetIn(now);
  }

  /** The desk: what there is, and the three things that can be done about it. Every one of them answers with how it stands after. */
  async desk(m: { do: string; on?: boolean; id?: string }): Promise<Desk> {
    const now = Date.now();
    this.tidy(now);
    if (m.do === "switch" && typeof m.on === "boolean") {
      this.on = m.on;
      this.ctx.storage.kv.put("on", m.on);
      // Off is off for whoever's in one too.
      if (!m.on) for (const x of [...this.all]) await this.close(x);
      this.keep(now, true);
    }
    const lobby = m.do === "shut" && this.all.find((x) => x.id === m.id);
    if (lobby) await this.close(lobby), this.keep(now, true);
    const t = (m.do === "undo" || m.do === "silence") && this.trouble.find((x) => x.id === m.id);
    if (t && (m.do === "undo") === this.silenced(t, now)) {
      // Everything there is of theirs says the same: it's one person, silenced or not.
      const all = this.trouble.filter((x) => x === t || (t.mark ? x.mark === t.mark : x.who === t.who && x.lobby === t.lobby));
      for (const x of all) {
        if (m.do === "undo") x.undone = now;
        else delete x.undone;
        x.quieted = m.do === "silence";
      }
      if (t.mark) {
        if (m.do === "undo") delete this.quiet[t.mark];
        else this.quiet[t.mark] = now;
      }
      for (const [lobby, who] of new Map(all.map((x) => [`${x.lobby}/${x.who}`, [x.lobby, x.who] as const])).values()) await (m.do === "undo" ? this.room(lobby).unsilence(who) : this.room(lobby).silence(who)).catch(() => false);
      this.ctx.storage.kv.put("trouble", this.trouble);
      this.ctx.storage.kv.put("quiet", this.quiet);
    }
    return {
      on: this.open,
      set: this.on != null,
      lobbies: [...this.all].sort((a, b) => b.n - a.n).map(({ id, letters, event, league, teams, starts, n, near = n, full, opened, closes }) => ({ id, ...(letters && { letters }), event, ...(league && { league }), teams, starts, n, near, full, opened, ...(closes && { closes }) })),
      // Never a connection's mark: it's nothing to anybody but here.
      trouble: [...this.trouble].reverse().map((x) => (({ mark: _, quieted: __, ...rest }) => (void _, void __, { ...rest, ...(this.silenced(x, now) && { silenced: true }) }))(x)),
      used: usedOf(this.day.spent, this.all, this.day.asked),
      reads: !!this.env.OPENAI_KEY,
      // Whether public lobbies are on or off, or used up for the day.
      ...(m.do === "games" && { asks: [...new Set(this.asked.filter((x) => x.till > now).map((x) => x.event))].sort() }),
    };
  }
  /** Whether nobody hears whoever it's about: by their connection, which is them in the next lobby too; or by what was last done about it. */
  private silenced = (t: Told, now: number) => (t.mark ? now - (this.quiet[t.mark] ?? -Infinity) < NIGHT : (t.quieted ?? t.k === "quiet") && !t.undone);
  private async close(x: Kept) {
    await this.room(x.id).shut().catch(() => {});
    if (this.all.includes(x)) this.drop(x);
  }

  /** What a lobby says of itself (worker.ts tellHall). */
  told(event: string, id: string, x: { closes?: number; n: number; near?: number; faces: [string, string][]; full: boolean; spent: Spent; over: boolean }) {
    const now = Date.now();
    this.tidy(now);
    const had = this.all.find((y) => y.id === id && y.event === event);
    if (!had) return;
    Object.assign(had, { n: x.n, near: x.near ?? x.n, faces: x.faces, full: x.full, spent: x.spent, at: now, ...(x.closes && { closes: x.closes }) });
    if (x.over) this.drop(had);
    this.keep(now, x.over);
  }
}
