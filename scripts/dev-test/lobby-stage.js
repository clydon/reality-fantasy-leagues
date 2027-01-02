// Dev-only: Cloudflare's part of the party's rooms in this process, on a clock of ours: the real worker.ts, lobbies.ts and room.ts (rooms/src), with the few
// things of Cloudflare's they use stood in for. A whole night of a thousand phones takes seconds, two people can come at the same millisecond, and what it
// takes of the free plan's day is counted as they'd count it. The network itself is room-stage.js's (wrangler), which this doesn't replace.
//
//   const { stage } = require("./lobby-stage");
//   const c = stage({ LOBBIES: "yes", HOLDS: "100" });     what wrangler.jsonc would have; put the real clock back with c.close()
//   const p = await c.phone({ name: "Priya", ip: "10.0.0.2" }).join("401873137");      asks for a seat and takes it; p.id is its lobby
//     v: which page it says it has open (rooms/src/protocol.ts PAGE); without, one from before that was said
//   await c.phone().letters("KQRM")      by a lobby's own letters (p.s.meta.letters)
//   p.s (what it's been told, put together by the page's own link.ts)   p.send({ k: "say", x: "Hi" })   p.drop()   await p.back()   p.leave()
//   await c.on(60_000)          a minute goes by, with everything that comes due in it
//   await c.door()              what /play's told            await c.ask("/seat", { ip, body })     anything else of the Worker's
//   c.told                      what our own server's been told of who's come in: [{ came: [...], key, text }]; c.answer = async () => ... is how it answers
//   c.sleep()                   every object that could be put away is: it's made again from what it wrote and nothing else
//   c.env.ROOMS.all.get("KQRM").asked      how often each of an object's own ways in has been used ({ fetch, said, ... }): what woke it, but for its own phones
//   c.took()                    { req, rows, ms }: requests, rows written and time awake, all objects together
//   stage(vars, { code: "<folder>" })      another version's rooms/src, to hold beside this one (party-cost.js)
//
// Reads and writes nothing, and needs nothing installed in rooms/.
const path = require("path");
const fs = require("fs");
const os = require("os");

const PAGE = "http://phones.test";
const GAMES = { 401873137: ["Broncos", "Raiders"], 401873138: ["Vikings", "Lions"], 401873139: ["Packers", "Bears"] };
/** cloudflare:workers, as much of it as there is to a class that's handed its two. */
const stub = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "gys-lobby-")), "workers.js");
fs.writeFileSync(stub, "exports.DurableObject = class { constructor(ctx, env) { this.ctx = ctx; this.env = env; } };");
const own = path.join(__dirname, "..", "..", "rooms", "src");
/** The pictures' pieces (rooms/src/card.ts), as Cloudflare hands a file of them over. */
const bits = path.join(path.dirname(stub), "cards.js");
fs.writeFileSync(bits, `const b = require("fs").readFileSync(${JSON.stringify(path.join(own, "cards.bin"))}); module.exports = b.buffer.slice(b.byteOffset, b.byteOffset + b.length);`);
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "cloudflare:workers": stub, "./cards.bin": bits }, moduleCache: true });
const worker = jiti(path.join(own, "worker.ts"));
const { told } = jiti("../../src/play/room/link.ts");
const NOTHING = { me: null, you: null, who: [], calls: [], lines: [], meta: null, on: {}, vote: null, quiz: null, asks: [], undo: null };
const real = { now: Date.now, fetch: globalThis.fetch, setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout, Response: globalThis.Response, digest: crypto.subtle.digest };
const settle = async () => {
  for (let i = 0; i < 6; i++) await new Promise((r) => setImmediate(r));
};

function stage(vars = {}, { now = Date.parse("2027-01-10T18:00:00Z"), code = own } = {}) {
  const worker = jiti(path.join(code, "worker.ts"));
  const c = { worker, now, due: [], n: 0, cost: { req: 0, rows: 0, ms: 0 }, till: 0 };
  /** Awake till then: an object with a timer to come isn't asleep, and is charged for the wait. (All of them as one: for a night with one room.) */
  const awake = (till) => ((c.cost.ms += Math.max(0, till - Math.max(c.now, c.till))), (c.till = Math.max(c.till, till)));
  Date.now = () => c.now;
  const later = (at, run, of = null) => {
    const x = { at, run, of, n: ++c.n };
    c.due.push(x);
    return x;
  };
  globalThis.setTimeout = (run, ms = 0) => (c.phones || awake(c.now + ms), later(c.now + ms, run));
  globalThis.clearTimeout = (x) => void (c.due = c.due.filter((y) => y !== x));
  // Quicker than a thread of its own, and in its turn.
  crypto.subtle.digest = async (_, b) => require("crypto").createHash("sha256").update(Buffer.from(b)).digest().buffer.slice(0);
  globalThis.Response = class extends real.Response {
    constructor(body, o = {}) {
      super(body, { ...o, status: o.status === 101 ? 200 : o.status });
      if (o.status === 101) Object.defineProperty(this, "status", { value: 101 }), (this.webSocket = o.webSocket);
    }
  };
  globalThis.WebSocketRequestResponsePair = class {};
  globalThis.WebSocketPair = class {
    constructor() {
      const [a, b] = [{ far: null, on: {}, shut: null }, { far: null, on: {}, shut: null }];
      for (const [x, y] of [[a, b], [b, a]])
        Object.assign(x, {
          far: y,
          accept() {},
          send: (t) => y.on.message?.(t),
          // Whoever shuts it, both ends hear.
          close: (code) => x.shut ?? ((x.shut = y.shut = code ?? 1000), y.on.close?.(code), queueMicrotask(() => x.on.close?.(code))),
          serializeAttachment: (v) => (x.kept = structuredClone(v)),
          deserializeAttachment: () => structuredClone(x.kept),
        });
      this[0] = a;
      this[1] = b;
    }
  };
  const cached = new Map();
  globalThis.caches = { default: { match: async (r) => ((x) => (x && x.till > c.now ? new real.Response(x.text) : undefined))(cached.get(r.url)), put: async (r, a) => void cached.set(r.url, { text: await a.text(), till: c.now + Number(/max-age=(\d+)/.exec(a.headers.get("cache-control"))[1]) * 1000 }) } };

  const env = { SITES: PAGE, OPEN: "yes", TEST: "500", HOLDS: "100", ...vars };
  const spaces = [];
  /** An object's own id, as Cloudflare makes one of its name: nothing to be read in it. */
  const hex = (name, id) => require("crypto").createHash("sha256").update(`${name}/${id}`).digest("hex");
  const space = (name, make) => {
    const all = new Map();
    const get = (id) => {
      const o = all.get(id) ?? { name: `${name}:${id}`, store: new Map(), socks: [], alarm: null, obj: null, busy: 0, asked: {} };
      all.set(id, o);
      const ctx = {
        id: { toString: () => hex(name, id) },
        storage: {
          kv: {
            get: (k) => structuredClone(o.store.get(k)),
            put: (k, v) => (c.cost.rows++, void o.store.set(k, structuredClone(v))),
            list: ({ prefix = "", startAfter = "", limit = Infinity } = {}) => [...o.store].filter(([k]) => k.startsWith(prefix) && k > startAfter).sort(([a], [b]) => (a < b ? -1 : 1)).slice(0, limit).map(([k, v]) => [k, structuredClone(v)]),
          },
          getAlarm: async () => o.alarm?.at ?? null,
          setAlarm: async (at) => {
            c.cost.rows++;
            c.due = c.due.filter((x) => x !== o.alarm);
            o.alarm = later(at, () => ((o.alarm = null), c.cost.req++, live().alarm()), o);
          },
          deleteAll: async () => (o.store.clear(), void (c.due = c.due.filter((x) => x !== o.alarm)), (o.alarm = null)),
        },
        setWebSocketAutoResponse() {},
        waitUntil: (p) => void p,
        getWebSockets: (tag) => o.socks.filter((s) => s.ws.shut == null && (!tag || s.tag === tag)).map((s) => s.ws),
        acceptWebSocket(ws, [tag]) {
          o.socks.push({ ws, tag });
          ws.on.message = (t) => (c.cost.req++, live().webSocketMessage(ws, t));
          ws.on.close = () => live().webSocketClose(ws);
        },
      };
      const live = () => (awake(c.now + 20), (o.obj ??= new (make())(ctx, env)));
      return new Proxy({}, { get: (_, f) => (f === "then" ? undefined : (...a) => (c.cost.req++, (o.asked[f] = (o.asked[f] ?? 0) + 1), Promise.resolve().then(() => live()[f](...a.map((x) => (x instanceof Request ? x : structuredClone(x)))))) ) });
    };
    spaces.push(all);
    return { idFromName: (x) => x, idFromString: (x) => ((id) => { if (id == null) throw new Error("no such object"); return id; })([...all.keys()].find((id) => hex(name, id) === x)), get, all };
  };
  env.ROOMS = space("room", () => worker.RoomObject);
  env.GATES = space("gate", () => worker.Gate);
  env.HALL = space("hall", () => worker.Lobbies);

  c.env = env;
  c.rooms = () => [...env.ROOMS.all.values()].map((o) => o.obj?.room).filter(Boolean);
  c.sleep = () => {
    for (const all of spaces) for (const o of all.values()) if (!c.due.some((x) => !x.of && x.at <= c.now + 3_000)) o.obj = null;
  };
  c.took = () => ({ ...c.cost });
  c.on = async (ms) => {
    const end = c.now + ms;
    await settle();
    for (;;) {
      const x = c.due.filter((y) => y.at <= end).sort((a, b) => a.at - b.at || a.n - b.n)[0];
      if (!x) break;
      c.now = Math.max(c.now, x.at);
      c.due = c.due.filter((y) => y !== x);
      await x.run();
      await settle();
    }
    c.now = end;
  };
  c.at = (ms, run) => later(c.now + ms, run);
  c.fetch = (at, { ip = "10.0.0.1", origin = PAGE, body, up = false } = {}) => worker.default.fetch(Object.assign(new Request(`http://rooms.test${at}${at.includes("?") ? "&" : "?"}ip=${ip}`, { method: body === undefined ? "GET" : "POST", ...(body !== undefined && { body: typeof body === "string" ? body : JSON.stringify(body) }), headers: { origin, ...(up && { "x-up": "1" }) } })), env);
  c.ask = async (at, o) => ((r) => r.json().then((x) => ({ status: r.status, ...x })))(await c.fetch(at, o));
  c.door = () => c.ask("/lobbies");
  c.game = (event, starts = c.now) => ({ event: String(event), league: "football/nfl", mode: "live", starts, teams: (GAMES[event] ?? ["Bills", "Jets"]).map((t) => [t, ""]) });
  /** A connection, by its address: its near end, or why there isn't one. */
  c.wire = async (at, { ip }) => {
    const h = new Headers({ origin: PAGE });
    const req = new Request(`http://rooms.test${at}?ip=${ip}`, { headers: h });
    // A Request can't be made with this header by hand; the Worker only asks whether it's there.
    Object.defineProperty(req, "headers", { value: { get: (k) => (k === "upgrade" ? "websocket" : h.get(k)), [Symbol.iterator]: () => h[Symbol.iterator](), entries: () => h.entries() } });
    const r = await worker.default.fetch(req, env);
    return r.status === 101 ? r.webSocket : r.status;
  };
  c.phone = (o = {}) => {
    const n = ++c.n;
    const p = { name: "Priya", ip: `10.${(n >> 16) & 255}.${(n >> 8) & 255}.${n & 255}`, key: `key${n}`.padEnd(24, "x"), animal: "owl", colour: "#5089c9", s: NOTHING, got: [], no: null, closed: null, id: null, sent: 0, ...o };
    p.seat = (event, starts) => c.ask("/seat", { ip: p.ip, body: { game: c.game(event, starts), key: p.key } });
    p.letters = (code) => p.join(null, null, c.ask("/seat", { ip: p.ip, body: { letters: code, key: p.key } }));
    p.join = async (event, starts, asked = null) => {
      const r = await (asked ?? p.seat(event, starts));
      p.why = r.why ?? null;
      if (!r.id) return p;
      p.id = r.id;
      return p.back();
    };
    p.back = async () => {
      p.closed = p.no = null;
      const ws = await c.wire(`/${p.id.length > 4 ? "l" : "r"}/${p.id}`, { ip: p.ip });
      if (typeof ws === "number") return (p.closed = ws), p;
      p.ws = ws;
      p.closed = ws.shut;
      ws.on.message = (t) => {
        p.got.push(t);
        const m = JSON.parse(t);
        if (m.no) p.no = m.no;
        // The page has nothing for a reaction any more (2026-12-26), and the room still takes one from a page left open since before: kept here, to be checked.
        const cheers = m.cheers || (!m.all && p.s.cheers) ? { ...(!m.all && p.s.cheers), ...m.cheers } : null;
        p.s = { ...told(p.s, m), ...(cheers && { cheers }) };
        p.heard?.(m);
      };
      ws.on.close = (code) => p.ws === ws && (p.closed = code);
      if (p.closed == null) p.send({ k: "join", key: p.key, name: p.name, animal: p.animal, colour: p.colour, ...(p.v && { v: p.v }) });
      await settle();
      return p;
    };
    p.send = (m) => (p.ws && p.ws.shut == null && (p.sent++, p.ws.send(JSON.stringify(m))), p);
    p.drop = () => ((ws) => ((p.ws = null), ws?.close(1006), p))(p.ws);
    Object.defineProperty(p, "me", { get: () => p.s.me });
    Object.defineProperty(p, "here", { get: () => p.s.who.filter((w) => !w.out && w.line !== "left").length });
    return p;
  };
  // Our own server, as the rooms tell it somebody's come in (lobbies.ts `came`): it hears, and answers as c.answer does. Nothing else a room asks for goes anywhere near a network.
  c.told = [];
  c.answer = async () => new real.Response("{}");
  globalThis.fetch = async (url, o) => (String(url).startsWith(PAGE) ? (c.told.push({ url: String(url), key: o.headers.authorization, text: o.body, ...JSON.parse(o.body) }), c.answer()) : real.fetch(url, o));
  c.close = () => {
    Date.now = real.now;
    Object.assign(globalThis, { fetch: real.fetch, setTimeout: real.setTimeout, clearTimeout: real.clearTimeout, Response: real.Response });
    crypto.subtle.digest = real.digest;
  };
  return c;
}
const breaks = [];
/** A question as a phone names one; `at` is its break's own, five minutes from any other's. */
const body = (id, more = {}) => ({ id, kind: "drive", at: 1_900_000_000_000 + (breaks.includes(id) ? breaks.indexOf(id) : breaks.push(id) - 1) * 300_000, until: 2_000_000_000_000, text: "Do the Broncos score on this drive?", odds: { yes: 40, no: 60 }, make: {}, team: null, people: [], ...more });
module.exports = { stage, body, settle, jiti, worker };
