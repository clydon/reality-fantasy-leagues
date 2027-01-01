// A room on a clock that's ours, and phones that only say what they're told to: no plays, and nothing of the page's own but how it puts together what it's told (src/play/room/link.ts). For what somebody
// could do to a room (tests/rooms.test.js, tests/rooms-ask.test.js); a whole night's questions and points are room-night.js's.
//
//   const { room, body } = require("./fixtures/room-plain");
//   const r = room({ mode, host, ip, holds, lobby });   const mo = r.phone("Mo", { ip, key, join: { v: 2 } });   mo.send({ k: "say", x: "Hi" });   r.start();   r.on(ms);   mo.drop();   mo.join()
//   `lobby`: a public one, with nobody its host: whoever comes has been given their seat. `body(id, more)`: a question at a break of its own, five minutes after the last one's.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const { Room } = jiti("../../rooms/src/room.ts");
const { told } = jiti("../../src/play/room/link.ts");

const NOTHING = { me: null, you: null, who: [], calls: [], lines: [], meta: null, on: {}, vote: null, quiz: null, asks: [], undo: null };
// Each at a break of its own, five minutes after the last.
const breaks = [];
const breakOf = (id) => (breaks.includes(id) ? breaks.indexOf(id) : breaks.push(id) - 1) * 300_000 + 1;
const body = (id, more = {}) => ({ id, kind: "drive", at: breakOf(id), until: 2, text: "Do the Broncos score on this drive?", odds: { yes: 40, no: 60 }, make: {}, team: null, people: [], ...more });

/** A room on a clock that's ours, and phones that only say what they're told to. Each has a connection of its own unless `ip` says. */
function room({ mode = "live", host = "Sam", ip = "home", holds, lobby = false } = {}) {
  const r = { now: 1_800_000_000_000, n: 0, ends: new Map() };
  const make = () => new Room({ send: (id, t) => r.ends.get(id)?.hear(t), close: (id, code) => r.ends.get(id)?.shut(code), random: Math.random });
  r.room = make();
  const game = { event: "401873137", league: "football/nfl", mode, starts: r.now, teams: [["Broncos", ""], ["Raiders", ""]] };
  r.room.s = lobby ? Room.lobby({ id: "kqrmkqrmkqrm12", game, now: r.now, holds }) : Room.fresh({ code: "KQRM", game, key: "sam".padEnd(24, "x"), now: r.now, holds });
  // What's written down is what there is: a room that's slept is made again from its own notes and nothing else (rooms/src/worker.ts send).
  const kept = structuredClone(r.room.s);
  r.keep = () => {
    // (A public one's loose ends are written with whatever's next: room.ts `loose`.)
    for (const p of [...r.room.dirty, ...r.room.loose]) kept[p] = structuredClone(r.room.s[p]);
    r.room.dirty.clear();
    r.room.loose.clear();
    assert.deepEqual(kept, r.room.s, "all of it's kept");
  };
  r.run = (ms = 0) => {
    for (const end = r.now + ms; ; ) {
      const next = r.room.nextAt();
      if (next > end) break;
      r.now = Math.max(r.now, next);
      r.room.tick(r.now);
      r.room.flush(r.now);
      r.keep();
      if (r.room.nextAt() <= r.now) break;
    }
    r.now = Math.max(r.now, r.now + 0);
    return r;
  };
  r.on = (ms) => {
    const end = r.now + ms;
    r.run(ms);
    r.now = end;
    r.room.tick(r.now);
    r.room.flush(r.now);
    r.keep();
  };
  r.phone = (name, o = {}) => {
    const p = { name, key: (o.key ?? `${name}${r.n}`).toLowerCase().padEnd(24, "x"), ip: o.ip ?? `ip${++r.n}`, s: NOTHING, got: [], no: null, closed: null };
    p.join = (more = {}) => {
      const id = (p.id = `c${++r.n}`);
      p.closed = null;
      r.ends.set(p.id, {
        hear: (t) => {
          p.got.push(t);
          const m = JSON.parse(t);
          if (m.no) p.no = m.no;
          p.s = m.you && m.you.at !== "in" ? { ...NOTHING, you: m.you } : told(p.s, m);
        },
        shut: (code) => (id === p.id && (p.closed = code), r.ends.delete(id), r.room.gone(id, r.now)),
      });
      if (lobby) p.seat = r.room.hold(p.key, { ip: p.ip }, r.now);
      r.room.connect({ id: p.id, ip: p.ip, who: null });
      p.send({ k: "join", key: p.key, name, face: "tv.egg.happy.smile", colour: "#5089c9", ...more });
      return p;
    };
    p.send = (m) => {
      p.no = null;
      r.room.message(p.id, typeof m === "string" ? m : JSON.stringify(m), r.now);
      r.room.flush(r.now);
      r.keep();
      return p;
    };
    p.drop = () => (r.ends.delete(p.id), r.room.gone(p.id, r.now), r.room.flush(r.now), r.keep(), p);
    Object.defineProperty(p, "me", { get: () => p.s.me });
    return p.join(o.join);
  };
  if (!lobby) r.host = r.phone(host, { key: "sam", ip });
  r.start = (...who) => {
    for (const p of lobby ? who : [r.host]) p.send({ k: "start" });
    r.on(4_000);
    // (A lobby's begun as enough of them say so, and waits a moment for a question of trivia that's still up.)
    for (let i = 0; i < 60 && r.room.s.meta.started == null; i++) r.on(1_000);
    r.on(4_000);
  };
  /** Asleep, and made again from what was written down. */
  r.sleep = () => {
    const s = structuredClone(kept);
    const was = r.room;
    r.room = make();
    r.room.s = s;
    for (const c of was.conns.values()) r.room.connect({ ...c });
    r.room.woken(r.now);
  };
  /** A question everybody can see. */
  r.ask = (id, a, b, more) => {
    a.send({ k: "q", body: body(id, more) });
    b.send({ k: "q", body: body(id, more) });
  };
  return r;
}

module.exports = { room, body };
