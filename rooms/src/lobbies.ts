// The public lobbies' front desk (docs/PLAN-guests.md, "The public lobby"): one small Durable Object that knows which there are, gives out the seats, and
// says how many are in each. A lobby itself is a room like any other (room.ts, `public`), made as the first person joins its game: nothing's here for a
// game nobody's joined. It also holds the day: strangers may have a share of what Cloudflare gives for nothing, and friends' parties always have the rest.
import { DurableObject } from "cloudflare:workers";
import { LOBBY, type GameOn, type Lobbies as Door } from "./protocol";
import { mark, type Env, type Spent } from "./worker";

interface Kept {
  id: string;
  event: string;
  n: number;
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
interface Day {
  day: string;
  /** What the ones that are over took. */
  spent: Spent;
  /** What this one's had asked of it. */
  asked: number;
  /** Lobbies made as each connection came in. */
  by: Record<string, number>;
}
/** The share of a free day public lobbies may have: 100,000 requests, 100,000 rows written, and 13,000 GB-seconds, which is 104,000,000 ms of one room
 *  awake. Friends' parties have what's left, whatever strangers do. */
export const SHARE: Spent = { req: 60_000, rows: 45_000, ms: 55_000_000 };
/** What a seat's taken to come to by the end of the night, kept back as it's given, so a lobby that's open can finish. Counted, not guessed
 *  (scripts/dev-test/lobby-cost.js). */
export const SEAT: Spent = { req: 35, rows: 18, ms: 20_000 };
/** Lobbies one connection can be the first into, in a day. */
const FIRSTS = 6;
/** Nobody's put in one with fewer than this while there's another with this many: company, before room. */
const COMPANY = 12;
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

export type Seat = { id: string } | { why: "off" | "full-day" | "house" | "lots" };

export class Lobbies extends DurableObject<Env> {
  private readonly all: Kept[];
  private day: Day;
  private on: boolean | null;
  private wroteAt = 0;
  private salt: string;
  /** One at a time for a game: two people at the same second are in the same lobby. */
  private readonly line = new Map<string, Promise<unknown>>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const kv = ctx.storage.kv;
    this.all = kv.get<Kept[]>("all") ?? [];
    this.on = kv.get<boolean>("on") ?? null;
    this.day = kv.get<Day>("day") ?? this.fresh(Date.now());
    this.salt = kv.get<string>("salt") ?? "";
    if (!this.salt) kv.put("salt", (this.salt = crypto.randomUUID()));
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
      const x = pick(this.all.filter((y) => y.event === event && !y.closes));
      if (x?.n) games[event] = { n: x.n, faces: x.faces };
    }
    return { on: true, ...(!this.spare() && { full: true }), games };
  }

  /** A seat in this game's lobby, which is made now if there isn't one with room. */
  async seat(game: GameOn, key: string, ip: string): Promise<Seat> {
    const before = this.line.get(game.event);
    const mine = (async () => {
      await before?.catch(() => {});
      return this.seated(game, key, ip);
    })();
    this.line.set(game.event, mine);
    try {
      return await mine;
    } finally {
      if (this.line.get(game.event) === mine) this.line.delete(game.event);
    }
  }
  private async seated(game: GameOn, key: string, ip: string): Promise<Seat> {
    const now = Date.now();
    this.tidy(now);
    if (!this.open) return { why: "off" };
    if (!this.spare()) return { why: "full-day" };
    const tried = new Set<string>();
    for (;;) {
      const x = pick(this.all.filter((y) => y.event === game.event && !y.closes && !tried.has(y.id)));
      if (!x) break;
      tried.add(x.id);
      const r = await this.room(x.id).hold(key, ip);
      if (!r) {
        this.drop(x);
        continue;
      }
      Object.assign(x, { n: r.n, faces: r.faces, full: r.full, at: now });
      if (r.may === "house") return { why: "house" };
      if (r.may !== "full") return (this.keep(now), { id: x.id });
    }
    const who = await mark(ip, this.salt);
    if ((this.day.by[who] ?? 0) >= FIRSTS) return { why: "lots" };
    this.day.by[who] = (this.day.by[who] ?? 0) + 1;
    const id = Array.from(crypto.getRandomValues(new Uint8Array(14)), (n) => "abcdefghijklmnopqrstuvwxyz0123456789"[n % 36]).join("");
    const dies = await this.room(id).lobby(id, game, Math.min(LOBBY.holds, Number(this.env.HOLDS) || LOBBY.holds));
    await this.room(id).hold(key, ip);
    this.all.push({ id, event: game.event, n: 0, faces: [], full: false, at: now, dies, opened: now, spent: NONE });
    this.keep(now, true);
    return { id };
  }
  private room = (id: string) => this.env.ROOMS.get(this.env.ROOMS.idFromName(`lobby:${id}`));

  /** What a lobby says of itself (worker.ts tellHall). */
  told(event: string, id: string, x: { closes?: number; n: number; faces: [string, string][]; full: boolean; spent: Spent; over: boolean }) {
    const now = Date.now();
    this.tidy(now);
    const had = this.all.find((y) => y.id === id && y.event === event);
    if (!had) return;
    Object.assign(had, { n: x.n, faces: x.faces, full: x.full, spent: x.spent, at: now, ...(x.closes && { closes: x.closes }) });
    if (x.over) this.drop(had);
    this.keep(now, x.over);
  }
}
