// A room and its phones on one clock that's ours: the room itself (rooms/src/room.ts) and each phone's own code (src/play/room/together.ts), with nothing between them but time. Used by
// tests/rooms-night.test.js, and by scripts/dev-test/two-pages.js, which has a phone or two with another day's code.
//
//   const { night, table, put } = require("./fixtures/room-night");
//   const n = night({ mode: "live" | "back", starts, now, lobby });   n.phone("Mo", { skew, v, code });  n.play(p, facts, averages);  n.run(ms, each, step)
//   `code`: { Together, told } of the page that phone has open, where it isn't this one's; `v`: which it says it is (PAGE; 0 says nothing, as one from before it was said)
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const { Room } = jiti("../../rooms/src/room.ts");
const { PAGE } = jiti("../../rooms/src/protocol.ts");
const { told, RoomLink } = jiti("../../src/play/room/link.ts");
const { Together } = jiti("../../src/play/room/together.ts");
const { chipsOf, pileOf } = jiti("../../src/lib/sports/call-points.ts");

const { football } = jiti("../../src/play/sports.ts");
const { factsOf } = jiti("../../src/play/facts.ts");
const replay = require("../../scripts/dev-test/espn-replay");

const ESPN = path.join(__dirname, "espn");
const KEPT = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "..", "src", "play", "kept-game.json"), "utf8"));
const NOTHING = { me: null, you: null, who: [], calls: [], lines: [], meta: null, on: {}, vote: null, quiz: null, asks: [], undo: null };

/** A room and its phones, all on one clock that's ours. `Is`: the room's own code, where it's another day's (scripts/dev-test/two-pages.js). */
function night({ mode, starts = 0, now: from, lobby = false, Is = Room }) {
  const n = { now: from, phones: [], conns: 0, gate: 0 };
  const ends = new Map();
  n.room = new Is({ send: (id, t) => ends.get(id)?.hear(JSON.parse(t)), close: (id) => ends.get(id)?.shut(), random: Math.random });
  const game = { event: KEPT.facts.event, league: "football/nfl", mode, starts, teams: [["Broncos", ""], ["Raiders", ""]] };
  n.room.s = lobby ? Is.lobby({ id: "kqrmkqrmkqrm12", game, now: from }) : Is.fresh({ code: "KQRM", game, key: "sam".padEnd(24, "x"), now: from });
  n.phone = (name, { ip = name, skew = 0, v = PAGE, code = { Together, told } } = {}) => {
    const p = { name, id: `c${++n.conns}`, s: NOTHING, version: 0, way: "joining", bytes: [], skew, v, code };
    // What together.ts reads of link.ts, on a phone whose own clock is wrong by `skew`.
    Object.assign(p, {
      time: (t = n.now + skew) => t - skew,
      hear: (o) => ((p.s = p.code.told(p.s, o)), p.bytes.push(o), p.version++, (p.heard = n.now), o.all && (p.way = "in")),
      shut: () => ((p.way = "lost"), n.room.gone(p.id, n.now)),
      send: (m) => p.way === "in" && (n.room.message(p.id, JSON.stringify(m), n.now), true),
      now: () => {},
      // (A lobby's seat is given at the front desk first.)
      join: () => (lobby && n.room.hold(name.toLowerCase().padEnd(24, "x"), { ip }, n.now), n.room.connect({ id: p.id, ip, who: null }), ends.set(p.id, p), n.room.message(p.id, JSON.stringify({ k: "join", key: name.toLowerCase().padEnd(24, "x"), name, animal: "owl", colour: "#5089c9", ...(v && { v }) }), n.now)),
    });
    Object.defineProperty(p, "host", { get: () => p.s.me && p.s.me === p.s.meta?.host });
    Object.defineProperty(p, "open", { get: () => !!p.s.meta?.public });
    p.leads = RoomLink.prototype.leads.bind(p);
    n.phones.push(p);
    p.join();
    n.room.flush(n.now);
    return p;
  };
  /** The same phone on another connection. */
  n.rejoin = (p) => {
    p.way = "joining";
    n.room.connect({ id: p.id, ip: p.name, who: null });
    ends.set(p.id, p);
    n.room.message(p.id, JSON.stringify({ k: "join", key: p.name.toLowerCase().padEnd(24, "x"), name: p.name, animal: "owl", colour: "#5089c9", ...(p.v && { v: p.v }) }), n.now);
    n.room.flush(n.now);
  };
  n.play = (p, facts, averages, behind = 0, pool = null) => (p.game = new p.code.Together({ facts, averages, pool, link: p, mine: { answers: {}, told: [], behind }, mode, now: n.now + p.skew }));
  // What's written down is what there is: a room that's slept is made again from it.
  const kept = structuredClone(n.room.s);
  n.keep = () => {
    for (const p of [...n.room.dirty, ...n.room.loose]) kept[p] = structuredClone(n.room.s[p]);
    n.room.dirty.clear();
    n.room.loose.clear();
    assert.deepEqual(kept, n.room.s, "all of it's kept");
  };
  /** On by `ms`, `step` at a time. */
  n.run = (ms, each, step = 100) => {
    for (const end = n.now + ms; n.now < end; ) {
      n.now += step;
      if (n.now >= n.room.nextAt()) n.room.tick(n.now);
      n.room.flush(n.now);
      for (const p of n.phones) p.game?.tick(n.now + p.skew);
      n.room.flush(n.now);
      if (n.room.dirty.size) n.keep();
      if (each?.() === false) return n.keep();
    }
  };
  return n;
}
// With each one's place: whoever lets them go by has none on anybody's phone, their own among them ("3rd of 3" on one, "2nd of 4" on another: 2026-12-24).
const table = (p, n) => p.game.table(n.now + p.skew).map((r) => [r.you ? p.name : r.name, r.bank, r.right, r.of, r.place]).sort();
/** So much in hand, a chip at a time: as somebody taps them. */
const put = (g, bet, now) => pileOf(bet, chipsOf(g.current.q.make)).forEach((c) => g.chip(c, now));

const recorded = (event) => JSON.parse(fs.readFileSync(path.join(ESPN, `nfl-${event}.json`), "utf8"));
const LIVE = fs.readdirSync(ESPN).flatMap((f) => /^nfl-(\d+)\.json$/.exec(f)?.[1] ?? []).find((e) => football.timeline(recorded(e)).length > 120);
/** ESPN's page of a game as it would be at a moment, read as the phone reads it. */
function feedOf(event) {
  const summary = recorded(event);
  const plays = football.timeline(summary).filter((p) => !p.final);
  const whole = factsOf(event, summary);
  const at = (t) => {
    // Twenty seconds behind the field, as ESPN is.
    const s = replay.asOf(summary, t - 20_000, { sport: football });
    return { ...(factsOf(event, s) ?? { ...whole, plays: [] }), over: s.header.competitions[0].status.type.state === "post" };
  };
  const averages = whole.sides.flatMap((side) => Object.values(whole.people).filter((p) => p.team === side.id).map((p) => ({ id: p.id, name: p.name, side: side.id, position: p.position, PYDS: /QB/.test(p.position ?? "") ? 230 : 0, RYDS: /RB/.test(p.position ?? "") ? 60 : 0, RECYDS: /WR|TE/.test(p.position ?? "") ? 55 : 0 })));
  return { plays, at, whole, averages };
}

module.exports = { night, table, put, feedOf, KEPT, LIVE };
