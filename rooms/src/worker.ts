// The rooms at Cloudflare (docs/PLAN-guests.md, "How it runs"; docs/RELEASE-ROOMS.md): four letters to a room, one Durable Object each, over a
// WebSocket. Everything a room decides is room.ts's; this is its door, its storage and its clock.
//
//   POST /open         a new room: { game, key } -> { code }           GET /look/KQRM    what those letters are, before joining
//   GET  /r/KQRM       the WebSocket                                   GET /             whether rooms are open
//   GET  /lobbies      the public lobbies, a game each (lobbies.ts)    POST /seat        a seat in one: { game, key } -> { id }
//   GET  /l/<id>       a lobby's WebSocket                             POST /seat        in the one with these letters: { letters, key } -> { id, game }
//   GET  /where        the town, region and country whoever's asking is in, as Cloudflare has it
//
// A public lobby has four letters as well, of the same kind: the object that would have been those letters' room keeps a note of which lobby they are (`sign`), so no two of anything ever
// have the same ones, and nobody trying letters can tell more by them than whose they are not. The note outlives the lobby: whoever taps an old link is told it's over.
//
//   GET  /link/Bills-Patriots.png          a game's picture, for a link to one of its rooms (card.ts): anybody's
//   GET  /tags/KQRM    what a chat's told a link is, to be put in the page as our own server hands it out (scripts/server/Caddyfile): that server's alone, which says who's asking
//
// A room sleeps between messages and isn't charged for it, so nothing here uses a timer for longer than a few seconds: what's due later is an alarm.
// What it holds is written before anybody's told it, so a room that's woken is the room it was. It's written whole, as one row: the free plan's day is
// 100,000 rows written, and past it no room can so much as open (developers.cloudflare.com/durable-objects/platform/pricing, read 2026-12-25). An alarm's
// a row too. So a public lobby, with a hundred people's doings, trades time awake for rows: it writes at most once in WRITE_MS and stays awake till it has,
// and waits for what's due within SOON_MS by itself. A friends' room doesn't: there it's the time that would run out first (scripts/dev-test/party-cost.js). If it falls in between, its phones come back and say it again.
import { DurableObject } from "cloudflare:workers";
import { pictureOf, tagsOf } from "./card";
import { codeFrom, codeOk } from "./filter";
import { meaningOf } from "./meaning";
import { nightOf, pack, type Night } from "./night";
import type { Lobbies as Hall } from "./lobbies";
import { CLOSED, FANS, FULL, isLobby, LOBBY, type CameTo, type FoundOpen, type GameOn, type Lobbies as Door, type Spent, type Want } from "./protocol";
import { Room, type Conn, type RoomState } from "./room";
import { FOOTBALL, isLeague, realTeams } from "./sports";

export interface Env {
  ROOMS: DurableObjectNamespace<RoomObject>;
  GATES: DurableObjectNamespace<Gate>;
  HALL: DurableObjectNamespace<Hall>;
  /** Too many requests in ten seconds from one address (Cloudflare's own count). */
  FAST?: { limit(o: { key: string }): Promise<{ success: boolean }> };
  /** The pages that may use it, by comma. */
  SITES: string;
  /** "yes" opens new rooms; anything else and the ones already open go on by themselves. */
  OPEN: string;
  /** How many a new room holds, where that isn't 25; 100 at most (a hundred was tried on a real game, December 24, 2026). */
  HOLDS?: string;
  /** "yes" and there are public lobbies, till the switch on the desk has said (lobbies.ts). */
  LOBBIES?: string;
  /** "yes" and how each night was played is kept as its room closes, with nothing of who played it (night.ts). Anything else, and nothing is. */
  KEEP_NIGHTS?: string;
  /** Where our own server asks from, by comma: whose word is taken for who's asking it (`tags`). Nobody can come from there but it. */
  SITE_IP?: string;
  /** What our own server says to be let at the desk (POST /desk): `wrangler secret put DESK_KEY`. Not there, there's no desk. */
  DESK_KEY?: string;
  /** OpenAI's, for what a line means (meaning.ts): `wrangler secret put OPENAI_KEY`. Not there, the filter's the only one that reads them. */
  OPENAI_KEY?: string;
  /** Checks only: take the address somebody's at from the x-test-ip header, and allow this many rooms a day. */
  TEST?: string;
  /** With that, where everybody's said to be: { city, region, country } as Cloudflare has it. */
  TEST_PLACE?: string;
}

/** What's gathered before it's handed round again: a crowd's messages are one message each way. */
const GATHER_MS = 400;
/** A public lobby's written down this often at most. It says how many are in it as that moves by a quarter, and otherwise this often at most. */
const WRITE_MS = 3_000;
const SOON_MS = 20_000;
const TELL_MS = 60_000;
const DAY = 86_400_000;
const LETTERS_REST = 90 * DAY;
/** How long a public lobby's letters are its own, from when it's made. */
const SIGN_KEPT = 30 * DAY;
/** Which lobby four letters are. */
export interface Sign {
  id: string;
  game: GameOn;
  till: number;
}
const PARTS = ["meta", "people", "calls", "lines", "on", "asks", "barred", "refused", "named", "vote", "voted", "votedAt", "undo", "quiz", "half", "n"] as const;

/** One connection, as something that can be matched and not read back: an IPv6 address by its home's half of it. */
export async function mark(ip: string, salt: string, wide = false): Promise<string> {
  const home = ip.includes(":") ? wholeOf(ip).slice(0, wide ? 3 : 4).join(":") : ip;
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}|${home}`));
  return btoa(String.fromCharCode(...new Uint8Array(h).slice(0, 9)));
}

/** An IPv6 address's eight parts, with the ones "::" stands for put back: "2001:db8::1" is in the home "2001:db8:0:0". */
function wholeOf(ip: string): string[] {
  const [a, b] = ip.toLowerCase().split("::").map((x) => x.split(":").filter(Boolean));
  const parts = b ? [...a, ...Array<string>(Math.max(0, 8 - a.length - b.length)).fill("0"), ...b] : a;
  return parts.map((x) => x.replace(/^0+(?=.)/, ""));
}

export class RoomObject extends DurableObject<Env> {
  private room: Room | null = null;
  private tomb = 0;
  /** These letters are a public lobby's, which is another object. */
  private note: Sign | null = null;
  private salt = "";
  private flushedAt = 0;
  private timer = false;
  private wroteAt = 0;
  private writing = false;
  /** A public lobby's own wait for what's next, where that's soon. */
  private wait: { at: number; id: ReturnType<typeof setTimeout> } | null = null;
  /** When the alarm's set for, so far as this knows; undefined till it's looked. */
  private alarmAt: number | null | undefined;
  /** A public lobby's: what it's taken, awake till when, and what the hall was last told. */
  private spent: Spent = { req: 0, rows: 0, ms: 0 };
  private awake = 0;
  private toldAt = 0;
  private told = "";
  private telling: ReturnType<typeof setTimeout> | null = null;
  private closing = false;
  /** Asking what some lines mean: one ask at a time, with everything typed since the last, so a busy talk is an ask every half second and not one a line. */
  private reading = false;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("?", "!"));
    const kv = ctx.storage.kv;
    this.tomb = kv.get<number>("tomb") ?? 0;
    this.note = kv.get<Sign>("sign") ?? null;
    // A room from before it was one row has a row a part.
    const whole = kv.get<{ s: RoomState; salt: string; spent: Spent }>("room");
    const s = whole?.s ?? (kv.get("meta") ? ({ v: 1, ...Object.fromEntries(PARTS.map((p) => [p, kv.get(p)])) } as RoomState) : null);
    if (!s) return;
    this.salt = whole?.salt ?? kv.get<string>("salt")!;
    this.spent = whole?.spent ?? this.spent;
    this.room = this.make();
    this.room.s = s;
    for (const ws of ctx.getWebSockets()) this.room.connect(ws.deserializeAttachment() as Conn);
    // Woken after a fall, not a sleep: whoever's connection went with it has lost theirs.
    this.room.woken(Date.now());
  }
  private make() {
    const to = (id: string) => this.ctx.getWebSockets(id)[0];
    const r = new Room({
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
    r.reads = !!this.env.OPENAI_KEY;
    r.fans = !!this.env.DESK_KEY;
    r.keeps = this.env.KEEP_NIGHTS === "yes";
    return r;
  }

  /** These letters, if nobody has them, nor had them lately. */
  async open(code: string, game: GameOn, key: string): Promise<boolean> {
    if (this.taken) return false;
    await this.begin(Room.fresh({ code, game, key, now: Date.now(), holds: Math.min(100, Number(this.env.HOLDS) || FULL) }));
    return true;
  }
  private get taken() {
    return !!this.room || Math.max(this.tomb, this.note?.till ?? 0) > Date.now();
  }
  /** The same for a public lobby, whose room is another object: kept here, and whose they are. */
  async sign(id: string, game: GameOn): Promise<boolean> {
    if (this.taken) return false;
    this.note = { id, game, till: Date.now() + SIGN_KEPT };
    this.ctx.storage.kv.put("sign", this.note);
    await this.ctx.storage.setAlarm(this.note.till);
    return true;
  }
  signed(): Sign | null {
    return this.note && this.note.till > Date.now() ? this.note : null;
  }
  private async begin(s: RoomState) {
    this.salt = crypto.randomUUID();
    this.room = this.make();
    this.room.s = s;
    this.write(Date.now());
    await this.wake();
  }

  // ---- a public lobby (lobbies.ts is the only one that asks) ----

  /** A new one. When it's over, whatever happens. */
  async lobby(id: string, game: GameOn, holds: number, letters: string | null): Promise<number> {
    if (!this.room) await this.begin(Room.lobby({ id, game, now: Date.now(), holds, letters }));
    return this.room!.diesAt();
  }
  /** A seat for this phone, or why there isn't one, and how many there are now. */
  async hold(key: string, ip: string, who?: { mark: string; quiet: boolean }, /** By its letters. */ by = false): Promise<{ may: "yours" | "yes" | "full" | "house" | "wait"; n: number; faces: [string, string][]; full: boolean } | null> {
    if (!this.room?.public) return null;
    const now = Date.now();
    this.busy(now);
    const may = this.room.hold(key, { ...(await this.from(ip)), ...who }, now, by);
    this.keep(now);
    return { may, ...this.room.shown(now) };
  }
  /** The desk's: heard again; and closed, whoever's in it. */
  async unsilence(id: string): Promise<boolean> {
    if (!this.room?.public || !this.room.unsilence(id)) return false;
    this.write(Date.now());
    return true;
  }
  async silence(id: string): Promise<boolean> {
    if (!this.room?.public || !this.room.silenced(id, Date.now())) return false;
    this.write(Date.now());
    return true;
  }
  /** What Reddit made of the last few plays (POST /said). A private room says what it wants of the next, so nobody has to ask it; null, and it's done with. */
  async said(items: Parameters<Room["said"]>[0], stream?: unknown): Promise<Want | null> {
    const r = this.room;
    if (!r) return null;
    const now = Date.now();
    this.busy(now);
    const want = r.wants(now);
    if (r.public || want) r.said(items, now, stream);
    if (!r.public) r.s.hall = want ?? undefined;
    await this.after(true);
    return want;
  }
  /** What a private room wants of Reddit, to the front desk: as the first of them wants any, or more; as the last one stops; and once in a while, or it's taken to have gone. By this object's own
   *  id, which nobody can join by, or read its letters from. */
  private tellWants(now: number, over = false) {
    const r = this.room!;
    if (r.public || !r.fans) return;
    const want = over ? null : r.wants(now);
    const had = r.s.hall && r.s.hall.till > now ? r.s.hall : null;
    if (want ? had && want.level <= had.level && (had.till - now > FANS.renew || want.till - had.till < FANS.renew / 3) : !had) return;
    r.s.hall = want ?? undefined;
    r.dirty.add("hall");
    this.ctx.waitUntil(
      this.env.HALL.get(this.env.HALL.idFromName("hall"))
        .asks(r.s.meta.game.event, this.ctx.id.toString(), want)
        // Not told: it's said again with the next thing anybody here does.
        .catch(() => void (this.room === r && (r.s.hall = want ? undefined : { level: 1, till: now + FANS.stays })))
    );
  }
  async shut(): Promise<void> {
    if (this.room?.public) await this.over();
  }
  private async from(ip: string): Promise<{ ip: string; net?: string }> {
    return { ip: await mark(ip, this.salt), ...(this.room?.public && ip.includes(":") && { net: await mark(ip, this.salt, true) }) };
  }
  /** Counted against the day. */
  private busy(now: number, ms = 0) {
    if (!this.room?.public) return;
    if (!ms) this.spent.req++;
    const till = now + Math.max(ms, 20);
    this.spent.ms += Math.max(0, till - Math.max(now, this.awake));
    this.awake = Math.max(this.awake, till);
  }
  /** How many are in it, to the door: at once as somebody's first in or last out, and as it fills or stops being full. */
  private tellHall(now: number, over = false) {
    const r = this.room!;
    if (!r.public) return;
    const x = r.shown(now);
    const was = this.told ? (JSON.parse(this.told) as typeof x) : { n: 0, near: 0, faces: [], full: false };
    const closing = !!r.s.meta.closes && !this.closing;
    this.closing ||= closing;
    const said = JSON.stringify(x);
    const lots = Math.abs(x.n - was.n) >= Math.max(1, was.n / 4);
    const soon = !x.n !== !was.n || !x.near !== !was.near || x.full !== was.full ? 0 : lots ? WRITE_MS - 500 : TELL_MS;
    if (!over && !closing && (said === this.told || now - this.toldAt < soon)) {
      // A crowd that came all at once and went quiet: the last of them are told too, with nothing else to say so.
      if (lots) this.telling ??= setTimeout(() => ((this.telling = null), this.room && this.tellHall(Date.now())), soon - (now - this.toldAt));
      return;
    }
    this.told = said;
    this.toldAt = now;
    this.ctx.waitUntil(this.env.HALL.get(this.env.HALL.idFromName("hall")).told(r.s.meta.game.event, r.s.meta.code, { ...x, ...(r.s.meta.closes && { closes: r.s.meta.closes }), spent: this.spent, over }).catch(() => {}));
  }
  look() {
    return this.room && !this.room.s.meta.ended ? this.room.found() : null;
  }
  /** What game these letters are for, and whether it's strangers': all a link to them says (card.ts). */
  about(): { game: GameOn; open: boolean } | null {
    const sign = this.signed();
    const m = this.room?.s.meta;
    return sign ? { game: sign.game, open: true } : m && !m.ended ? { game: m.game, open: false } : null;
  }
  /** A public lobby, to whoever has its letters. */
  lookOpen() {
    if (!this.room?.public) return null;
    this.busy(Date.now());
    return this.room.look(Date.now());
  }
  async fetch(req: Request): Promise<Response> {
    if (!this.room) return new Response(null, { status: 404 });
    this.busy(Date.now());
    const { ip, net } = await this.from(req.headers.get("x-ip") ?? "");
    // A room's people and a few more of each: past that it's nobody's phone.
    if (this.room.conns.size >= (this.room.s.meta.holds ?? FULL) * (this.room.public ? LOBBY.letters * 2 : 3) || [...this.room.conns.values()].filter((c) => c.ip === ip && !c.who).length >= 12) return new Response(null, { status: 429 });
    const [theirs, ours] = Object.values(new WebSocketPair());
    const area = this.room.public ? (JSON.parse(decodeURIComponent(req.headers.get("x-area") ?? "") || "{}") as Conn["area"]) : null;
    const conn: Conn = { id: crypto.randomUUID().slice(0, 13), ip, ...(net && { net }), ...((area?.region || area?.country) && { area }), who: null };
    this.ctx.acceptWebSocket(ours, [conn.id]);
    ours.serializeAttachment(conn);
    this.room.connect(conn);
    return new Response(null, { status: 101, webSocket: theirs });
  }

  async webSocketMessage(ws: WebSocket, data: string | ArrayBuffer) {
    const c = ws.deserializeAttachment() as Conn | null;
    if (!c || !this.room || typeof data !== "string") return;
    this.busy(Date.now());
    // A name's looked at before it's let in: it's what everybody sees of them all night. (A line's looked at once it's on its writer's own phone: `read`.)
    const name = this.env.OPENAI_KEY ? this.room.newName(data) : null;
    const wont = !!name && !!(await meaningOf([name], this.env.OPENAI_KEY))[0]?.hate;
    if (!this.room) return;
    this.room.message(c.id, data, Date.now(), wont);
    await this.after();
  }
  /** What's been typed since the last time, read for what it means. */
  private async read() {
    const r = this.room;
    if (!r || this.reading || !r.toRead.length) return;
    this.reading = true;
    const lines = r.toRead.splice(0, 32);
    this.busy(Date.now(), 400);
    const means = await meaningOf(lines.map((l) => l.text), this.env.OPENAI_KEY);
    this.reading = false;
    if (this.room !== r) return;
    r.read(lines.map((l, i) => [l.id, means[i]]), Date.now());
    await this.after(true);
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
    this.busy(Date.now());
    this.room.gone(c.id, Date.now());
    await this.after();
  }
  async alarm() {
    this.alarmAt = null;
    if (this.note && this.note.till <= Date.now()) {
      this.note = null;
      await this.ctx.storage.deleteAll();
    }
    if (!this.room) return;
    this.busy(Date.now());
    await this.due();
  }
  private async due() {
    if (!this.room) return;
    const now = Date.now();
    if (now >= this.room.diesAt()) return this.over();
    this.room.tick(now);
    await this.after(true);
  }
  /** Its night's done: everything it knew goes, and the letters rest if anybody but the host ever used them. */
  private async over() {
    const used = this.room!.used && !this.room!.public;
    const night = this.room!.keeps ? this.played() : null;
    this.tellHall(Date.now(), true);
    this.tellWants(Date.now(), true);
    for (const ws of this.ctx.getWebSockets()) ws.close(4002, "");
    this.room = null;
    if (this.wait) clearTimeout(this.wait.id);
    this.wait = null;
    await this.ctx.storage.deleteAll();
    if (used) this.ctx.storage.kv.put("tomb", (this.tomb = Date.now() + LETTERS_REST));
    // Last, and waited for by nobody: the room's closed and empty whatever comes of it. It goes with no word of which room it's from.
    if (night) this.ctx.waitUntil(this.keepNight(night.is, night.day));
  }
  /** How tonight was played, picked out while it's all still here; null for a night with nothing in it, or one that can't be made out. */
  private played(): { is: Night; day: string } | null {
    try {
      const s = this.room!.s;
      const is = nightOf(s, () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32);
      return is && { is, day: new Date(s.meta.game.starts).toISOString().slice(0, 10) };
    } catch {
      return null;
    }
  }
  private async keepNight(is: Night, day: string) {
    try {
      await this.env.HALL.get(this.env.HALL.idFromName("hall")).night(day, await pack(is), is.open);
    } catch {
      console.warn("a night wasn't kept");
    }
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
    this.tellWants(now);
    if (at || r.urgent || now - this.flushedAt >= GATHER_MS) this.send(now);
    else if (!this.timer && (r.waiting || r.dirty.size)) {
      this.timer = true;
      this.busy(now, GATHER_MS - (now - this.flushedAt));
      setTimeout(() => {
        this.timer = false;
        if (this.room) this.send(Date.now());
      }, GATHER_MS - (now - this.flushedAt));
    }
    this.tellHall(now);
    if (r.toRead.length && !this.reading) this.ctx.waitUntil(this.read());
    if (r.notes.length) {
      const notes = r.notes.splice(0);
      this.ctx.waitUntil(this.env.HALL.get(this.env.HALL.idFromName("hall")).noted(r.s.meta.code, notes).catch(() => {}));
    }
    if (r.came.length) this.tellCame(r.came.splice(0), now);
    await this.wake();
  }
  /** Somebody new's here: to the front desk, which knows who's been told of tonight. A friends' room is said by this object's own id, and nobody in it by name. */
  private tellCame(who: Room["came"], now: number) {
    const r = this.room!;
    if (!this.env.DESK_KEY || r.ours) return;
    const { game, letters } = r.s.meta;
    const what = { event: game.event, ...(game.league !== FOOTBALL && { league: game.league }), teams: game.teams.map((t) => t[0]), at: now };
    const x: CameTo = r.public ? { ...what, open: true, ...(letters && { letters }) } : { ...what, open: false, room: this.ctx.id.toString(), n: r.inHere };
    this.ctx.waitUntil(this.env.HALL.get(this.env.HALL.idFromName("hall")).came(x, r.public ? who : who.map(({ key }) => ({ key, name: null }))).catch(() => {}));
  }
  /** The alarm, for whatever's next. One that's set for sooner is left: it goes off, finds nothing to do and is set again, which is the same one row. */
  private async wake() {
    const now = Date.now();
    const next = Math.max(this.room!.nextAt(), now + 1);
    if (this.room!.public && next - now <= SOON_MS) {
      if (this.wait && this.wait.at <= next + 20) return;
      if (this.wait) clearTimeout(this.wait.id);
      this.busy(now, next - now);
      this.wait = { at: next, id: setTimeout(() => ((this.wait = null), void this.due()), next - now) };
      return;
    }
    if (this.alarmAt === undefined) this.alarmAt = await this.ctx.storage.getAlarm();
    if (this.alarmAt != null && this.alarmAt <= next + 20) return;
    this.alarmAt = next;
    this.spent.rows++;
    await this.ctx.storage.setAlarm(next);
  }
  private send(now: number) {
    const r = this.room!;
    this.keep(now);
    if (r.waiting) this.flushedAt = now;
    r.flush(now);
  }
  /** What's changed, written down: a public lobby's by and by. */
  private keep(now: number) {
    const r = this.room!;
    if (r.dirty.size) {
      if (!r.public || now - this.wroteAt >= WRITE_MS) this.write(now);
      else if (!this.writing) {
        this.writing = true;
        this.busy(now, WRITE_MS - (now - this.wroteAt));
        setTimeout(() => {
          this.writing = false;
          if (this.room?.dirty.size) this.write(Date.now());
          if (this.room) this.tellHall(Date.now());
        }, WRITE_MS - (now - this.wroteAt));
      }
    }
  }
  private write(now: number) {
    const r = this.room!;
    this.wroteAt = now;
    this.spent.rows++;
    this.ctx.storage.kv.put("room", { s: r.s, salt: this.salt, spent: this.spent });
    r.dirty.clear();
    r.loose.clear();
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
  const fine = x && /^\d{6,12}$/.test(x.event ?? "") && isLeague(x.league) && (x.mode === "live" || x.mode === "back") && Number.isFinite(x.starts) && Array.isArray(x.teams) && x.teams.length === 2 && x.teams.every((t) => Array.isArray(t) && /^[A-Za-z0-9 .'&-]{2,24}$/.test(t[0] ?? "") && /^([0-9a-fA-F]{6})?$/.test(t[1] ?? ""));
  return fine ? { event: x.event, league: x.league, mode: x.mode, starts: x.starts, teams: x.teams.map((t) => [t[0], t[1]] as [string, string]) } : null;
};

/** How many friends' rooms one connection may open in a day, so nobody can use the free day up for everyone. A family's Wi-Fi, or a night of showing it to people, is one connection: three was too few
 *  (the user, 2026-12-26: "yes, raise it to ten"). The page says it in no number (src/play/app.tsx WHY). */
const OPENS = 10;
/** How long the door's count is good for, in seconds: less while there's a lobby with only a few in it, where one more is news. */
const HALL_S = (x: Door) => (!x.on || !Object.values(x.games).some((g) => g.n < 6) ? 60 : 20);
/** And what a public lobby's letters find. */
const LOOK_S = 15;
const HOUR = 3_600_000;
/** (A lobby's teams are strangers' to read, and the first of them in says what they're called: only ever by a name there is, in its own league.) */
const LOBBY_GAME = (g: GameOn | null, now: number): GameOn | null => (g && g.mode === "live" && g.starts > now - 6 * HOUR && g.starts < now + 16 * HOUR && realTeams(g) ? g : null);

/** The town, region and country Cloudflare has a connection down as. A check's is made up: it asks Cloudflare's own page where this PC really is. */
function whereIs(req: Request, env: Env): { town?: string; region?: string; country?: string } {
  const cf = env.TEST ? (JSON.parse(env.TEST_PLACE || "{}") as Record<string, unknown>) : ((req as { cf?: Record<string, unknown> }).cf ?? {});
  const [town, region, country] = [cf.city, cf.region, cf.country].map((x) => (typeof x === "string" && x ? x.slice(0, 60) : undefined));
  return { ...(town && { town }), ...(region && { region }), ...(country && { country }) };
}

/** The site's desk (src/lib/server/lobbies-desk.ts), what Reddit's saying (lobby-reddit.ts), and how nights were played (nights-played.ts): our own server with the key, and nobody's page. */
async function ourServer(req: Request, env: Env, what: string): Promise<Response> {
  const no = (status: number) => Response.json({ why: "no" }, { status, headers: { "cache-control": "no-store" } });
  if (!env.DESK_KEY || env.DESK_KEY.length < 24) return no(404);
  const [a, b] = await Promise.all([req.headers.get("authorization") ?? "", `Bearer ${env.DESK_KEY}`].map((x) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(x))));
  const [x, y] = [new Uint8Array(a), new Uint8Array(b)];
  if (x.reduce((n, v, i) => n | (v ^ y[i]), 0)) return no(403);
  const m = (await req.text().then((t) => (t.length < 20_000 ? JSON.parse(t) : null)).catch(() => null)) as Record<string, unknown> | null;
  if (what === "/nights") {
    // As they're kept, some at a time: { after } is the last answer's `next`.
    const { nights, next } = await env.HALL.get(env.HALL.idFromName("hall")).nights(typeof m?.after === "string" ? m.after : null);
    return Response.json({ nights: nights.map((x) => btoa(Array.from(x, (b) => String.fromCharCode(b)).join(""))), next }, { headers: { "cache-control": "no-store" } });
  }
  if (what === "/said") {
    if (typeof m?.event !== "string" || !Array.isArray(m.items) || m.items.length > 20) return no(400);
    return Response.json({ lobbies: await env.HALL.get(env.HALL.idFromName("hall")).said(m.event, m.items, m.stream) }, { headers: { "cache-control": "no-store" } });
  }
  const is = await env.HALL.get(env.HALL.idFromName("hall")).desk({ do: String(m?.do ?? "look"), ...(typeof m?.on === "boolean" && { on: m.on }), ...(typeof m?.id === "string" && { id: m.id }) });
  return Response.json(is, { headers: { "cache-control": "no-store" } });
}

/** What a chat's told a link is. Nothing at all where that isn't known, and the page keeps the words it came with: letters nobody has, too many tried by whoever's asking, or a game with a made-up
 *  name. A friends' room is found here exactly as it is by typing its letters, no sooner and no oftener: whoever tries a lot of them waits, by their own connection and not our server's. */
async function tags(req: Request, env: Env, code: string): Promise<Response> {
  const say = (text: string) => new Response(text, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
  const from = req.headers.get("cf-connecting-ip") ?? "";
  if (!env.TEST && !(from && (env.SITE_IP ?? "").split(",").includes(from))) return new Response(null, { status: 404 });
  const gate = env.GATES.get(env.GATES.idFromName(await mark(req.headers.get("x-for") || "?", "gate")));
  if (await gate.wait()) return say("");
  const room = codeOk(code) ? env.ROOMS.get(env.ROOMS.idFromName(code)) : null;
  const is = room && (await room.about());
  if (!is) return void (await gate.wrong()), say("");
  return say(tagsOf(code, is.game as GameOn, is.open));
}
/** The same bytes for everybody, for good: a new drawing has a new address. */
async function picture(url: URL): Promise<Response> {
  const cache = (caches as unknown as { default: Cache }).default;
  const kept = new Request(url.origin + url.pathname + url.search);
  const had = await cache.match(kept);
  if (had) return had;
  const [, a, b] = /^\/link\/([A-Za-z0-9]+)-([A-Za-z0-9]+)\.png$/.exec(url.pathname) ?? [];
  const png = a && b ? pictureOf(a, b) : null;
  if (!png) return new Response(null, { status: 404 });
  const r = new Response(png, { headers: { "content-type": "image/png", "content-length": String(png.length), "cache-control": "public, max-age=31536000, immutable", "cross-origin-resource-policy": "cross-origin", "x-content-type-options": "nosniff" } });
  await cache.put(kept, r.clone());
  return r;
}

export { Lobbies } from "./lobbies";
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const from = req.headers.get("origin") ?? "";
    if (["/desk", "/said", "/nights"].includes(url.pathname) && req.method === "POST") return ourServer(req, env, url.pathname);
    if (url.pathname.startsWith("/link/") && (req.method === "GET" || req.method === "HEAD")) return picture(url);
    const asked = /^\/tags\/([A-Za-z]{4})$/.exec(url.pathname)?.[1];
    if (asked) return tags(req, env, asked.toUpperCase());
    const ours = env.SITES.split(",").includes(from);
    const cors = { ...(ours && { "access-control-allow-origin": from }), vary: "origin", "cache-control": "no-store" };
    const say = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });
    if (!ours) return say({ why: "not-here" }, 403);
    if (url.pathname === "/") return say({ open: env.OPEN === "yes" });
    const ip = (env.TEST && (req.headers.get("x-test-ip") ?? url.searchParams.get("ip"))) || req.headers.get("cf-connecting-ip") || "?";
    if (env.FAST && !env.TEST && !(await env.FAST.limit({ key: ip })).success) return say({ why: "fast" }, 429);
    // Roughly where a phone is, for our own page to hand on once somebody has an account (src/lib/say-where.ts). Cloudflare makes it of the connection; it's answered to whoever it's of, and nothing's kept.
    if (url.pathname === "/where") return say(whereIs(req, env));
    const gate = env.GATES.get(env.GATES.idFromName(await mark(ip, "gate")));

    if (url.pathname === "/open" && req.method === "POST") {
      if (env.OPEN !== "yes") return say({ why: "closed" }, 503);
      const m = (await req.text().then((t) => (t.length < 2_000 ? JSON.parse(t) : null)).catch(() => null)) as { game?: unknown; key?: unknown } | null;
      const game = GAME(m?.game);
      if (!game || typeof m?.key !== "string" || m.key.length < 16 || m.key.length > 64) return say({ why: "bad" }, 400);
      if (!(await gate.mayOpen(Number(env.TEST) || OPENS))) return say({ why: "lots" }, 429);
      for (let i = 0; i < 8; i++) {
        const code = codeFrom(Math.random);
        if (await env.ROOMS.get(env.ROOMS.idFromName(code)).open(code, game, m.key)) return say({ code });
      }
      return say({ why: "closed" }, 503);
    }

    const hall = () => env.HALL.get(env.HALL.idFromName("hall"));
    /** Letters that aren't anybody's: counted, whatever they were tried for, and a few of them is a wait. */
    const none = async () => {
      const w = await gate.wrong();
      return say(w ? { why: "wait", wait: w } : { why: "none" }, w ? 429 : 404);
    };
    /** The public lobby some letters are; or what's said where they aren't one, which is the same whether they're a friends' room's or nobody's. */
    const signOf = async (code: string): Promise<{ sign: Sign; no?: undefined } | { sign?: undefined; no: Response }> => {
      const wait = await gate.wait();
      if (wait) return { no: say({ why: "wait", wait }, 429) };
      const sign = codeOk(code) ? ((await env.ROOMS.get(env.ROOMS.idFromName(code)).signed()) as Sign | null) : null;
      return sign ? { sign } : { no: await none() };
    };
    if (url.pathname === "/lobbies") {
      // The same for everybody, and asked for at every door: read once in a while for each of Cloudflare's own places.
      const cache = (caches as unknown as { default: Cache }).default;
      const kept = new Request(`${url.origin}/lobbies`);
      const had = await cache.match(kept);
      if (had) return say(await had.json());
      const x = (await hall().door()) as Door;
      await cache.put(kept, Response.json(x, { headers: { "cache-control": `max-age=${HALL_S(x)}` } }));
      return say(x);
    }
    if (url.pathname === "/seat" && req.method === "POST") {
      const m = (await req.text().then((t) => (t.length < 2_000 ? JSON.parse(t) : null)).catch(() => null)) as { game?: unknown; letters?: unknown; key?: unknown } | null;
      if (typeof m?.letters === "string") {
        if (typeof m.key !== "string" || m.key.length < 16 || m.key.length > 64) return say({ why: "bad" }, 400);
        const { sign, no } = await signOf(m.letters);
        if (!sign) return no;
        const r = await hall().seat(sign.game, m.key, ip, sign.id);
        return say("id" in r ? { ...r, game: sign.game } : r, "id" in r ? 200 : 503);
      }
      const game = LOBBY_GAME(GAME(m?.game), Date.now());
      if (!game || typeof m?.key !== "string" || m.key.length < 16 || m.key.length > 64) return say({ why: "bad" }, 400);
      const r = await hall().seat(game, m.key, ip);
      return say(r, "id" in r ? 200 : 503);
    }
    const lobby = /^\/l\/([a-z0-9]+)$/.exec(url.pathname)?.[1];
    if (lobby && isLobby(lobby)) {
      if (req.headers.get("upgrade") !== "websocket") return say({ why: "bad" }, 426);
      const h = new Headers(req.headers);
      h.set("x-ip", ip);
      // (For whoever runs the site, as somebody comes in: `tellCame`. A friends' room has none.)
      const { region, country } = whereIs(req, env);
      h.set("x-area", encodeURIComponent(JSON.stringify({ region, country })));
      const r = await env.ROOMS.get(env.ROOMS.idFromName(`lobby:${lobby}`)).fetch(new Request(req, { headers: h }));
      if (r.status !== 404) return r;
      // It's over. A page can't tell one refusal from another, so it's let in to be told.
      const [theirs, ours] = Object.values(new WebSocketPair());
      ours.accept();
      ours.close(CLOSED.over, "");
      return new Response(null, { status: 101, webSocket: theirs });
    }

    const at = /^\/(look|r)\/([A-Z]{4})$/.exec(url.pathname);
    if (!at) return say({ why: "none" }, 404);
    const [, what, code] = at;
    // A public lobby's are the same for everybody, and somebody may have sent them to a lot of people at once: read once in a while, like the door's count.
    const open = what === "look" && url.searchParams.has("open");
    const cache = (caches as unknown as { default: Cache }).default;
    const kept = new Request(`${url.origin}/look-open/${code}`);
    const had = open && (await cache.match(kept));
    if (had) return say(await had.json());
    const wait = await gate.wait();
    if (wait) return say({ why: "wait", wait }, 429);
    if (!codeOk(code)) return none();
    const room = env.ROOMS.get(env.ROOMS.idFromName(code));
    if (what === "look") {
      const found = await room.look();
      if (found) return say(found);
      const sign = open && (await room.signed());
      if (!sign) return none();
      const is = await env.ROOMS.get(env.ROOMS.idFromName(`lobby:${sign.id}`)).lookOpen();
      const x: FoundOpen = { code, public: true, ...(is ?? { game: sign.game, here: 0, faces: [], full: false, started: true, over: true as const }) } as FoundOpen;
      await cache.put(kept, Response.json(x, { headers: { "cache-control": `max-age=${x.over ? 60 : LOOK_S}` } }));
      return say(x);
    }
    if (req.headers.get("upgrade") !== "websocket") return say({ why: "bad" }, 426);
    const h = new Headers(req.headers);
    h.set("x-ip", ip);
    const r = await room.fetch(new Request(req, { headers: h }));
    return r.status === 404 ? none() : r;
  },
} satisfies ExportedHandler<Env>;
