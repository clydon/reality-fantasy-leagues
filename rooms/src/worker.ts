// The rooms at Cloudflare (docs/PLAN-guests.md, "How it runs"; docs/RELEASE-ROOMS.md): four letters to a room, one Durable Object each, over a
// WebSocket. Everything a room decides is room.ts's; this is its door, its storage and its clock.
//
//   POST /open         a new room: { game, key } -> { code }           GET /look/KQRM    what those letters are, before joining
//   GET  /r/KQRM       the WebSocket                                   GET /             whether rooms are open
//
// A room sleeps between messages and isn't charged for it, so nothing here uses a timer for longer than a second: what's due later is an alarm.
// What it holds is written before anybody's told it, one row a part, so a room that's woken is the room it was.
import { DurableObject } from "cloudflare:workers";
import { codeFrom, codeOk } from "./filter";
import { FULL, type GameOn } from "./protocol";
import { Room, type Conn, type RoomState } from "./room";

interface Env {
  ROOMS: DurableObjectNamespace<RoomObject>;
  GATES: DurableObjectNamespace<Gate>;
  /** Too many requests in ten seconds from one address (Cloudflare's own count). */
  FAST?: { limit(o: { key: string }): Promise<{ success: boolean }> };
  /** The pages that may use it, by comma. */
  SITES: string;
  /** "yes" opens new rooms; anything else and the ones already open go on by themselves. */
  OPEN: string;
  /** How many a new room holds, where that isn't 25; 100 at most (a hundred was tried on a real game, December 24, 2026). */
  HOLDS?: string;
  /** Checks only: take the address somebody's at from the x-test-ip header, and allow this many rooms a day. */
  TEST?: string;
}

/** What's gathered before it's handed round again: a crowd's messages are one message each way. */
const GATHER_MS = 400;
const DAY = 86_400_000;
const LETTERS_REST = 90 * DAY;
const PARTS = ["meta", "people", "calls", "lines", "on", "asks", "barred", "refused", "named", "vote", "voted", "votedAt", "undo", "quiz", "half", "n"] as const;

/** One connection, as something that can be matched and not read back: an IPv6 address by its home's half of it. */
async function mark(ip: string, salt: string): Promise<string> {
  const home = ip.includes(":") ? ip.split(":").slice(0, 4).join(":") : ip;
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}|${home}`));
  return btoa(String.fromCharCode(...new Uint8Array(h).slice(0, 9)));
}

export class RoomObject extends DurableObject<Env> {
  private room: Room | null = null;
  private tomb = 0;
  private salt = "";
  private flushedAt = 0;
  private timer = false;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("?", "!"));
    const kv = ctx.storage.kv;
    this.tomb = kv.get<number>("tomb") ?? 0;
    const meta = kv.get<RoomState["meta"]>("meta");
    if (!meta) return;
    this.salt = kv.get<string>("salt")!;
    this.room = this.make();
    this.room.s = { v: 1, ...Object.fromEntries(PARTS.map((p) => [p, kv.get(p)])) } as RoomState;
    for (const ws of ctx.getWebSockets()) this.room.connect(ws.deserializeAttachment() as Conn);
    // Woken after a fall, not a sleep: whoever's connection went with it has lost theirs.
    this.room.woken(Date.now());
  }
  private make() {
    const to = (id: string) => this.ctx.getWebSockets(id)[0];
    return new Room({
      send: (id, text) => {
        try {
          to(id)?.send(text);
        } catch {
          // Gone, and its close hasn't come yet.
        }
      },
      close: (id, code) => {
        try {
          to(id)?.close(code, "");
        } catch {
          // The same.
        }
      },
      random: Math.random,
    });
  }

  /** These letters, if nobody has them, nor had them lately. */
  async open(code: string, game: GameOn, key: string): Promise<boolean> {
    if (this.room || this.tomb > Date.now()) return false;
    this.salt = crypto.randomUUID();
    this.room = this.make();
    this.room.s = Room.fresh({ code, game, key, now: Date.now(), holds: Math.min(100, Number(this.env.HOLDS) || FULL) });
    this.ctx.storage.kv.put("salt", this.salt);
    for (const p of PARTS) this.ctx.storage.kv.put(p, this.room.s[p]);
    await this.ctx.storage.setAlarm(this.room.nextAt());
    return true;
  }
  look() {
    return this.room && !this.room.s.meta.ended ? this.room.found() : null;
  }
  async fetch(req: Request): Promise<Response> {
    if (!this.room) return new Response(null, { status: 404 });
    const ip = await mark(req.headers.get("x-ip") ?? "", this.salt);
    // A room's people and a few more of each: past that it's nobody's phone.
    if (this.room.conns.size >= (this.room.s.meta.holds ?? FULL) * 3 || [...this.room.conns.values()].filter((c) => c.ip === ip && !c.who).length >= 12) return new Response(null, { status: 429 });
    const [theirs, ours] = Object.values(new WebSocketPair());
    const conn: Conn = { id: crypto.randomUUID().slice(0, 13), ip, who: null };
    this.ctx.acceptWebSocket(ours, [conn.id]);
    ours.serializeAttachment(conn);
    this.room.connect(conn);
    return new Response(null, { status: 101, webSocket: theirs });
  }

  async webSocketMessage(ws: WebSocket, data: string | ArrayBuffer) {
    const c = ws.deserializeAttachment() as Conn | null;
    if (!c || !this.room || typeof data !== "string") return;
    this.room.message(c.id, data, Date.now());
    await this.after();
  }
  async webSocketClose(ws: WebSocket) {
    await this.left(ws);
  }
  async webSocketError(ws: WebSocket) {
    await this.left(ws);
  }
  private async left(ws: WebSocket) {
    const c = ws.deserializeAttachment() as Conn | null;
    if (!c || !this.room) return;
    this.room.gone(c.id, Date.now());
    await this.after();
  }
  async alarm() {
    if (!this.room) return;
    const now = Date.now();
    if (now >= this.room.diesAt()) return this.over();
    this.room.tick(now);
    await this.after(true);
  }
  /** Its night's done: everything it knew goes, and the letters rest if anybody but the host ever used them. */
  private async over() {
    const used = this.room!.used;
    for (const ws of this.ctx.getWebSockets()) ws.close(4002, "");
    this.room = null;
    await this.ctx.storage.deleteAll();
    if (used) this.ctx.storage.kv.put("tomb", (this.tomb = Date.now() + LETTERS_REST));
  }

  /** Keep it, tell everybody, and be woken for whatever's next. */
  private async after(at = false) {
    const r = this.room!;
    // Who each connection is outlives a sleep.
    for (const ws of this.ctx.getWebSockets()) {
      const had = ws.deserializeAttachment() as Conn;
      const now = r.conns.get(had.id);
      if (now && (now.who !== had.who || now.ask !== had.ask)) ws.serializeAttachment(now);
    }
    const now = Date.now();
    if (at || r.urgent || now - this.flushedAt >= GATHER_MS) this.send(now);
    else if (!this.timer && (r.waiting || r.dirty.size)) {
      this.timer = true;
      setTimeout(() => {
        this.timer = false;
        if (this.room) this.send(Date.now());
      }, GATHER_MS - (now - this.flushedAt));
    }
    const next = r.nextAt();
    const set = await this.ctx.storage.getAlarm();
    if (set == null || Math.abs(set - next) > 20) await this.ctx.storage.setAlarm(Math.max(next, now + 1));
  }
  private send(now: number) {
    const r = this.room!;
    for (const p of r.dirty) this.ctx.storage.kv.put(p, r.s[p]);
    r.dirty.clear();
    if (r.waiting) this.flushedAt = now;
    r.flush(now);
  }
}

/** One connection's doings at the door: how many rooms it's opened today, and how many wrong letters it's tried. */
export class Gate extends DurableObject<Env> {
  private get at() {
    return this.ctx.storage.kv.get<{ opened: number[]; wrong: number[]; until: number }>("at") ?? { opened: [], wrong: [], until: 0 };
  }
  private async keep(x: { opened: number[]; wrong: number[]; until: number }) {
    this.ctx.storage.kv.put("at", x);
    await this.ctx.storage.setAlarm(Date.now() + DAY);
  }
  async alarm() {
    await this.ctx.storage.deleteAll();
  }
  /** How long it has to wait, in ms. */
  wait(): number {
    return Math.max(0, this.at.until - Date.now());
  }
  async wrong(): Promise<number> {
    const now = Date.now();
    const x = this.at;
    x.wrong = [...x.wrong.filter((t) => now - t < 10 * 60_000), now];
    if (x.wrong.length >= 5) [x.wrong, x.until] = [[], now + 60_000];
    await this.keep(x);
    return Math.max(0, x.until - now);
  }
  async mayOpen(most: number): Promise<boolean> {
    const now = Date.now();
    const x = this.at;
    x.opened = x.opened.filter((t) => now - t < DAY);
    if (x.opened.length >= most) return false;
    x.opened.push(now);
    await this.keep(x);
    return true;
  }
}

const GAME = (g: unknown): GameOn | null => {
  const x = g as GameOn;
  const fine = x && /^\d{6,12}$/.test(x.event ?? "") && x.league === "football/nfl" && (x.mode === "live" || x.mode === "back") && Number.isFinite(x.starts) && Array.isArray(x.teams) && x.teams.length === 2 && x.teams.every((t) => Array.isArray(t) && /^[A-Za-z0-9 .'&-]{2,24}$/.test(t[0] ?? "") && /^([0-9a-fA-F]{6})?$/.test(t[1] ?? ""));
  return fine ? { event: x.event, league: x.league, mode: x.mode, starts: x.starts, teams: x.teams.map((t) => [t[0], t[1]] as [string, string]) } : null;
};

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const from = req.headers.get("origin") ?? "";
    const ours = env.SITES.split(",").includes(from);
    const cors = { ...(ours && { "access-control-allow-origin": from }), vary: "origin", "cache-control": "no-store" };
    const say = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });
    if (!ours) return say({ why: "not-here" }, 403);
    if (url.pathname === "/") return say({ open: env.OPEN === "yes" });
    const ip = (env.TEST && (req.headers.get("x-test-ip") ?? url.searchParams.get("ip"))) || req.headers.get("cf-connecting-ip") || "?";
    if (env.FAST && !env.TEST && !(await env.FAST.limit({ key: ip })).success) return say({ why: "fast" }, 429);
    const gate = env.GATES.get(env.GATES.idFromName(await mark(ip, "gate")));

    if (url.pathname === "/open" && req.method === "POST") {
      if (env.OPEN !== "yes") return say({ why: "closed" }, 503);
      const m = (await req.text().then((t) => (t.length < 2_000 ? JSON.parse(t) : null)).catch(() => null)) as { game?: unknown; key?: unknown } | null;
      const game = GAME(m?.game);
      if (!game || typeof m?.key !== "string" || m.key.length < 16 || m.key.length > 64) return say({ why: "bad" }, 400);
      if (!(await gate.mayOpen(Number(env.TEST) || 3))) return say({ why: "lots" }, 429);
      for (let i = 0; i < 8; i++) {
        const code = codeFrom(Math.random);
        if (await env.ROOMS.get(env.ROOMS.idFromName(code)).open(code, game, m.key)) return say({ code });
      }
      return say({ why: "closed" }, 503);
    }

    const at = /^\/(look|r)\/([A-Z]{4})$/.exec(url.pathname);
    if (!at) return say({ why: "none" }, 404);
    const [, what, code] = at;
    const wait = await gate.wait();
    if (wait) return say({ why: "wait", wait }, 429);
    const none = async () => {
      const w = await gate.wrong();
      return say(w ? { why: "wait", wait: w } : { why: "none" }, w ? 429 : 404);
    };
    if (!codeOk(code)) return none();
    const room = env.ROOMS.get(env.ROOMS.idFromName(code));
    if (what === "look") {
      const found = await room.look();
      return found ? say(found) : none();
    }
    if (req.headers.get("upgrade") !== "websocket") return say({ why: "bad" }, 426);
    const h = new Headers(req.headers);
    h.set("x-ip", ip);
    const r = await room.fetch(new Request(req, { headers: h }));
    return r.status === 404 ? none() : r;
  },
} satisfies ExportedHandler<Env>;
