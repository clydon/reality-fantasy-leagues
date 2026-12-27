// A night in a room, whole, on a made-up clock (docs/PLAN-guests.md, "A room"): the room itself (rooms/src/room.ts) and two or three phones' own
// code (src/play/room/together.ts), with nothing between them but time. Played back and live, every phone's list, results and table the same, the
// app's own questions and points, a television forty seconds behind told nothing early, and a phone that lies fooling only itself. Over
// WebSockets and in a browser it's scripts/dev-test/check-rooms.js's.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { Room } = jiti("../rooms/src/room.ts");
const { told, RoomLink } = jiti("../src/play/room/link.ts");
const { COMPUTERS } = jiti("../src/play/computers.ts");
const { Together } = jiti("../src/play/room/together.ts");
const { bodyOf, checked, listOf, questionsOf } = jiti("../src/play/room/questions.ts");
const { factsOf } = jiti("../src/play/facts.ts");
const { linesOf } = jiti("../src/play/espn.ts");
const { football } = jiti("../src/play/sports.ts");
const { standingOf } = jiti("../src/lib/sports/call-view.ts");
const { ledgerOf, START } = jiti("../src/lib/sports/call-points.ts");
const { makeWords } = jiti("../src/lib/sports/make-game.ts");
const { dealt, written } = jiti("../src/play/room/trivia.ts");
const { halfOf } = jiti("../src/play/room/half.ts");
const { ASK_MS, HALF } = jiti("../rooms/src/protocol.ts");
const { changesAt } = jiti("../src/lib/sports/call-fair.ts");
const { winOf } = jiti("../src/lib/sports/call-points.ts");
const replay = require("../scripts/dev-test/espn-replay");

const KEPT = JSON.parse(fs.readFileSync(path.join(__dirname, "../src/play/kept-game.json"), "utf8"));
const NOTHING = { me: null, you: null, who: [], calls: [], lines: [], meta: null, on: {}, vote: null, quiz: null, asks: [], undo: null };

/** A room and its phones, all on one clock that's ours. */
function night({ mode, starts = 0, now: from, lobby = false }) {
  const n = { now: from, phones: [], conns: 0, gate: 0 };
  const ends = new Map();
  n.room = new Room({ send: (id, t) => ends.get(id)?.hear(JSON.parse(t)), close: (id) => ends.get(id)?.shut(), random: Math.random });
  const game = { event: KEPT.facts.event, league: "football/nfl", mode, starts, teams: [["Broncos", ""], ["Raiders", ""]] };
  n.room.s = lobby ? Room.lobby({ id: "kqrmkqrmkqrm12", game, now: from }) : Room.fresh({ code: "KQRM", game, key: "sam".padEnd(24, "x"), now: from });
  n.phone = (name, { ip = name, skew = 0 } = {}) => {
    const p = { name, id: `c${++n.conns}`, s: NOTHING, version: 0, way: "joining", bytes: [], skew };
    // What together.ts reads of link.ts, on a phone whose own clock is wrong by `skew`.
    Object.assign(p, {
      time: (t = n.now + skew) => t - skew,
      hear: (o) => ((p.s = told(p.s, o)), p.bytes.push(o), p.version++, (p.heard = n.now), o.all && (p.way = "in")),
      shut: () => ((p.way = "lost"), n.room.gone(p.id, n.now)),
      send: (m) => p.way === "in" && (n.room.message(p.id, JSON.stringify(m), n.now), true),
      now: () => {},
      // (A lobby's seat is given at the front desk first.)
      join: () => (lobby && n.room.hold(name.toLowerCase().padEnd(24, "x"), { ip }, n.now), n.room.connect({ id: p.id, ip, who: null }), ends.set(p.id, p), n.room.message(p.id, JSON.stringify({ k: "join", key: name.toLowerCase().padEnd(24, "x"), name, animal: "owl", colour: "#5089c9" }), n.now)),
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
    n.room.message(p.id, JSON.stringify({ k: "join", key: p.name.toLowerCase().padEnd(24, "x"), name: p.name, animal: "owl", colour: "#5089c9" }), n.now);
    n.room.flush(n.now);
  };
  n.play = (p, facts, averages, behind = 0, pool = null) => (p.game = new Together({ facts, averages, pool, link: p, mine: { answers: {}, told: [], behind }, mode, now: n.now + p.skew }));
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
const tapsOf = (n, how) => () => {
  for (const p of n.phones) {
    const g = p.game;
    if (g?.up?.phase !== "ask" || p.answered === g.up.key) continue;
    const since = n.now + p.skew - g.up.since;
    const x = how(p, g.current.q, since);
    if (!x) continue;
    p.answered = g.up.key;
    if (x === "pass") continue;
    if (x.bet) g.size(x.bet, n.now + p.skew);
    g.choose(x.answer, n.now + p.skew);
  }
};

test("played back: three phones, one with its clock four minutes out, are at the same play and end with the same table", () => {
  const n = night({ mode: "back", now: 1_800_000_000_000 });
  const [sam, mo, kit] = [n.phone("Sam"), n.phone("Mo", { skew: 240_000 }), n.phone("Kit")];
  const { facts, averages } = KEPT;
  for (const p of [sam, mo, kit]) n.play(p, facts, averages);
  sam.send({ k: "start", ...listOf(facts, averages) });
  const began = n.now;
  const seen = new Map();
  const asks = tapsOf(n, (p, q, since) => (p === kit ? since > 2_000 && "pass" : since > (p === sam ? 1_500 : 4_000) && { answer: Object.keys(q.odds)[p === sam ? 0 : 1], bet: p === sam ? 40 : 10 }));
  let apart = 0;
  let results = 0;
  n.run(60 * 60_000, () => {
    asks();
    const at = [sam, mo, kit].map((p) => p.game.plays.length);
    apart = Math.max(apart, Math.max(...at) - Math.min(...at));
    for (const p of [sam, mo, kit]) {
      const up = p.game.up;
      if (!up || p.last === `${up.key}${up.phase}`) continue;
      p.last = `${up.key}${up.phase}`;
      if (up.phase === "ask") seen.set(p.name, [...(seen.get(p.name) ?? []), p.game.current.q.text]);
      if (up.phase === "result") {
        results += 1 + (up.also?.length ?? 0);
        // Never before its play.
        assert.ok(standingOf(p.game.current.q.make, p.game.plays, p.game.ended).answer, "a result's known from the plays that are up");
      }
    }
    return ![sam, mo, kit].every((p) => p.game.finished);
  });
  assert.ok([sam, mo, kit].every((p) => p.game.finished), "it ends");
  const own = questionsOf(facts, averages).map((x) => x.q.text);
  assert.ok(own.length > 8, `${own.length} questions`);
  for (const p of ["Sam", "Mo", "Kit"]) assert.deepEqual(seen.get(p), own, `${p} is asked every one, once, in order`);
  assert.equal(results, own.length * 3, "everyone's shown what came of each");
  assert.ok(apart <= 1, `never more than a play apart: ${apart}`);
  const minutes = (n.now - began) / 60_000;
  assert.ok(minutes > 12 && minutes < 26, `${minutes.toFixed(1)} minutes`);
  // The points are the app's own sum over what each said.
  const calls = questionsOf(facts, averages).map(({ q }) => {
    const st = standingOf(q.make, facts.plays, true);
    return { at: q.at, odds: q.odds, right: [st.answer], off: st.answer === "off", settled: st.at, answers: [{ who: "Sam", name: "Sam", you: false, answer: Object.keys(q.odds)[0], bet: 40 }, { who: "Mo", name: "Mo", you: false, answer: Object.keys(q.odds)[1], bet: 10 }] };
  });
  const rows = table(sam, n);
  for (const who of ["Sam", "Mo"]) assert.equal(rows.find((r) => r[0] === who)[1], ledgerOf(calls, who).bank, `${who}'s points`);
  assert.equal(rows.find((r) => r[0] === "Kit")[1], START);
  assert.equal(rows.find((r) => r[0] === "Kit")[4], null, "somebody who's only watching has no place");
  assert.deepEqual([sam, mo, kit].map((p) => p.game.playing(n.now + p.skew)), [2, 2, 2], "and every phone says how many are playing");
  assert.deepEqual(table(mo, n), rows);
  assert.deepEqual(table(kit, n), rows);
});

test("played back: somebody late is where the rest are, and hurrying on is everybody's", () => {
  const n = night({ mode: "back", now: 1_800_000_000_000 });
  const { facts, averages } = KEPT;
  const sam = n.phone("Sam");
  n.play(sam, facts, averages);
  sam.send({ k: "start", ...listOf(facts, averages) });
  const asks = tapsOf(n, (_, q) => ({ answer: Object.keys(q.odds)[0] }));
  n.run(150_000, asks);
  const mo = n.phone("Mo");
  n.play(mo, facts, averages);
  n.run(300, asks);
  assert.equal(mo.game.plays.length, sam.game.plays.length);
  assert.equal(mo.s.who.find((w) => w.name === "Mo").late, true);
  n.run(60 * 60_000, () => (asks(), sam.game.up != null || sam.s.meta.run.next == null));
  const [was, k] = [sam.game.plays.length, sam.s.calls.length];
  mo.game.skip();
  n.run(200);
  assert.equal(sam.s.meta.run.skip, undefined, "only the host's");
  const t = n.now;
  sam.game.skip();
  n.run(60_000, () => sam.s.calls.length === k);
  assert.ok(n.now - t < 9_000, `${n.now - t} ms to the next one`);
  assert.ok(sam.game.plays.length > was);
  assert.equal(mo.game.plays.length, sam.game.plays.length);
});

// ---- live ----

const recorded = (event) => JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/espn", `nfl-${event}.json`), "utf8"));
const LIVE = fs.readdirSync(path.join(__dirname, "fixtures/espn")).flatMap((f) => /^nfl-(\d+)\.json$/.exec(f)?.[1] ?? []).find((e) => football.timeline(recorded(e)).length > 120);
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

test("live: the room's questions are the app's, opened as a second phone sees the break; a television behind is told nothing early", () => {
  const f = feedOf(LIVE);
  const kick = Date.parse(f.plays[0].at);
  const n = night({ mode: "live", starts: kick, now: kick - 60_000 });
  const [sam, mo, bea] = [n.phone("Sam"), n.phone("Mo"), n.phone("Bea")];
  const BEHIND = 40;
  const cache = { t: 0, facts: null };
  const feed = () => {
    if (n.now - cache.t >= 10_000) Object.assign(cache, { t: n.now, facts: f.at(n.now) });
    return cache.facts;
  };
  const start = { ...f.at(kick - 1000), plays: [] };
  for (const p of [sam, mo, bea]) n.play(p, start, f.averages, 0);
  bea.game.setBehind(BEHIND, n.now);
  sam.send({ k: "start" });
  const asks = tapsOf(n, (p, q, since) => since > 5_000 && { answer: Object.keys(q.odds)[p === mo ? 1 : 0] });
  let last = null;
  let early = 0;
  let landed = 0;
  const shownAt = new Map();
  n.run(5 * 3_600_000, () => {
    const facts = feed();
    if (facts !== last) for (const p of [sam, mo, bea]) p.game.take(facts, { over: facts.over, off: false, now: n.now });
    last = facts;
    asks();
    // Bea's phone is where Sam's was forty seconds ago, never further on: the plays, and so all that comes of them.
    if (!shownAt.has(sam.game.plays.length)) shownAt.set(sam.game.plays.length, n.now);
    const t = shownAt.get(bea.game.plays.length);
    if (bea.game.plays.length && t && n.now - t < BEHIND * 1000 - 200) early++;
    const up = bea.game.current;
    if (up && !bea.game.plays.some((p) => p.id === up.q.id)) early++;
    // Nor anybody's answer before that moment's been on her own television.
    if (bea.game.up?.phase === "mine") for (const x of bea.game.landed(n.now)) (landed++, n.now < bea.s.calls.find((c) => c.id === up.q.id && [...(c.said ?? []), ...(c.yet ?? [])].some((y) => y.who === x.who)).t + BEHIND * 1000 && early++, x.t + BEHIND * 1000 > n.now && early++);
    return ![sam, mo, bea].every((p) => p.game.finished);
  }, 500);
  assert.equal(early, 0, "nothing's early on the one behind");
  assert.ok(landed > 0, "and her friends' do land on hers");
  assert.ok([sam, mo, bea].every((p) => p.game.finished), "it ends");
  assert.ok(sam.s.calls.length >= 8, `${sam.s.calls.length} questions`);
  const answered = (p) => sam.s.calls.filter((c) => c.said.some((x) => x.who === p.s.me)).length;
  assert.ok(answered(sam) >= sam.s.calls.length - 1, `Sam had ${answered(sam)} of ${sam.s.calls.length}`);
  assert.ok(answered(bea) >= sam.s.calls.length - 2, `forty seconds behind, Bea still had ${answered(bea)} of ${sam.s.calls.length}`);
  assert.deepEqual(table(mo, n), table(sam, n));
  assert.deepEqual(table(bea, n), table(sam, n));
});

/** A night of calls with everything going wrong in it that can: a touchdown taken back once it's been asked about, somebody hurt just as he's asked about, a phone whose person waits to see
 *  the snap, a television thirty seconds behind, a phone with no signal, and one that tries to take its answer back once it's seen what came of it. `lag`: how late ESPN has everything. */
function hardNight(lobby, EVENT, LAG) {
  const f = feedOf(EVENT);
  const T = (p) => Date.parse(p.at);
  const made = (id, k) => f.plays.reduce((s, p) => s + (p.deltas?.[id]?.[k] ?? 0), 0);
  const averages = Object.values(f.whole.people).map((p) => ({ id: p.id, name: p.name, side: p.team, position: null, PYDS: made(p.id, "PYDS"), RYDS: made(p.id, "RYDS"), RECYDS: made(p.id, "RECYDS") }));
  // The one that's taken back: an ordinary run, just before one of television's own stops and long enough after the last question, told as a touchdown till it's been looked at.
  const asks = questionsOf(f.whole, averages).map((x) => x.q.at);
  // (With a question of its own at that stop, where there's one like that.)
  const calm = (i) => f.plays[i + 1]?.kind === "official-timeout" && T(f.plays[i]) - Math.max(...asks.filter((t) => t < T(f.plays[i]))) > 6 * 60_000 && ["rush", "catch"].includes(f.plays[i].kind) && f.plays[i].spot.ball === f.plays[i].team && [0, 1].every((k) => JSON.stringify(f.plays[i].score) === JSON.stringify(f.plays[i - 1 + 2 * k].score));
  const could = f.plays.flatMap((p, i) => (p.period >= 2 && i > 20 && calm(i) ? [i] : []));
  const next = could.find((i) => asks.includes(T(f.plays[i + 1])));
  const fake = next ?? could[0];
  const TOLD = T(f.plays[fake]) + LAG + 50_000;
  let hurt = null;
  const at = (t) => {
    const plays = f.plays.filter((p) => T(p) <= t - LAG).map((p, i) => {
      if (t < TOLD && i >= fake) return { ...p, score: { ...p.score, [f.plays[fake].team]: p.score[f.plays[fake].team] + 7 }, ...(i === fake && { text: `${p.text} TOUCHDOWN.` }) };
      if (i === fake) return { ...p, text: `${p.text} The play was REVERSED.` };
      return hurt && p.id === hurt.play ? { ...p, text: p.text + hurt.says } : p;
    });
    return { ...f.whole, plays, over: plays.length === f.plays.length };
  };
  const kick = T(f.plays[0]);
  const n = night({ mode: "live", starts: kick, now: kick - 60_000, lobby });
  const [sam, mo, bea, kit, jo] = ["Sam", "Mo", "Bea", "Kit", "Jo"].map((x) => n.phone(x));
  const all = [sam, mo, bea, kit, jo];
  for (const p of all) n.play(p, { ...f.whole, plays: [] }, averages);
  bea.game.setBehind(30, n.now);
  // (In a public lobby, their plays say it's begun.)
  for (const p of lobby ? all : [sam]) p.send({ k: "start" });
  const one = (q, k) => Object.keys(q.odds)[k];
  const seen = { late: 0, undone: 0, dark: 0 };
  let facts = null;
  let asked = 0;
  n.run(5 * 3_600_000, () => {
    if (n.now - asked >= 5_000) {
      asked = n.now;
      facts = at(n.now);
      for (const p of all) p.game.take(facts, { over: facts.over, off: false, now: n.now });
    }
    const c = sam.s.calls.at(-1);
    if (c && !c.shut) {
      const since = n.now - c.t;
      const q = c.body;
      // Somebody's hurt soon after he's asked about, on a play that isn't his: the first time there's one like that.
      const i = f.plays.findIndex((p) => p.id === q.id);
      if (!hurt && q.kind === "player" && T(f.plays[i + 1]) - q.at < 200_000 && !f.plays[i + 1].people.includes(q.people[0]) && since < 1_000) {
        const who = f.whole.people[q.people[0]];
        const [first, ...rest] = who.name.split(" ");
        hurt = { play: f.plays[i + 1].id, who: who.id, says: ` ${f.whole.sides.find((s) => s.id === who.team).abbr}-${first[0]}.${rest.join(" ")} was injured during the play.`, call: c.id };
      }
      const snap = changesAt({ ...q, opened: c.t }, f.plays);
      const can = (p) => (p.game.up?.phase === "ask" || p.game.up?.phase === "mine") && p.game.up.key === c.id;
      const once = (p, k) => (p.done ??= new Set()).has(`${c.id}${k}`) || (p.done.add(`${c.id}${k}`), false);
      if (since > 4_000 && can(sam) && !once(sam, 1)) sam.game.size(10, n.now), sam.game.choose(one(q, 0), n.now);
      if (since > 4_000 && can(jo) && !once(jo, 1)) jo.game.size(10, n.now), jo.game.choose(one(q, 1), n.now);
      const snapped = snap != null && snap > c.t && snap < c.t + ASK_MS.live - 5_000;
      if (snapped && n.now > snap + 2_000) {
        if (can(mo) && !once(mo, 1)) seen.late++, mo.game.size(10, n.now), mo.game.choose(one(q, 0), n.now);
        if (can(jo) && !once(jo, 2)) seen.undone++, jo.game.choose(one(q, 0), n.now);
      }
      if (!snapped && since > 50_000 && can(mo) && !once(mo, 1)) mo.game.size(10, n.now), mo.game.choose(one(q, 0), n.now);
      if (since > 3_000 && can(kit) && !once(kit, 0)) n.room.gone(kit.id, n.now), (kit.heard = n.now), (kit.way = "lost");
      if (since > 6_000 && can(kit) && !once(kit, 1)) kit.game.size(10, n.now), kit.game.choose(one(q, 0), n.now);
    }
    // Hers comes up half a minute after theirs, and she's her own minute however quick they were.
    const hers = bea.game.up?.phase === "ask" && bea.game.current;
    if (hers && n.now - bea.game.up.since > 40_000) bea.game.size(10, n.now), bea.game.choose(one(hers.q, 0), n.now);
    if (kit.way === "lost" && (!c || n.now - c.t > (lobby ? 14_000 : 55_000))) (seen.dark++, (kit.id = `k${n.now}`), n.rejoin(kit));
    return !all.every((p) => p.game.finished);
  }, 1_000);
  return { n, f, at, all, sam, mo, bea, kit, jo, averages, seen, next: next != null, fake: f.plays[fake].id, hurt, snap: (c) => changesAt({ ...c.body, opened: c.t }, at(Infinity).plays) };
}
for (const [lobby, event, lag] of [[false, "401873031", 40_000], [true, "401872958", 90_000]])
  test(`the minute, ${lobby ? "in a public lobby" : "among friends"}: a touchdown taken back, somebody hurt, one who waits to see, thirty seconds behind, no signal: every chip's where it should be on every phone`, () => {
    const { n, f, all, sam, mo, bea, kit, jo, seen, next, fake, hurt, snap } = hardNight(lobby, event, lag);
    const calls = sam.s.calls;
    assert.ok(all.every((p) => p.game.finished) && calls.length >= 9, `${calls.length} questions, to the end`);
    assert.ok(seen.late && seen.undone && seen.dark, JSON.stringify(seen));
    // (SAY=1: the night as it went.)
    if (process.env.SAY) for (const c of calls) console.log(new Date(c.body.at).toISOString().slice(11, 19), ((c.t - c.body.at) / 1000).toFixed(0), "open", ((c.closes - c.t) / 1000).toFixed(0), c.off ?? "", c.body.text, c.body.id === fake ? "FAKE" : "", snap(c) && ((snap(c) - c.t) / 1000).toFixed(0), JSON.stringify(c.said.map((x) => [n.phones.find((p) => p.s.me === x.who).name, x.answer, x.bet, Math.round((x.t - c.t) / 1000), x.b ?? 0, x.late ? "late" : "", (x.was ?? []).length])));
    const why = (id) => calls.find((c) => c.id === id)?.off;
    assert.deepEqual([why(fake), hurt && why(hurt.call)], ["back", "hurt"], "both called off, by the phones' own plays");
    // The next one's asked with no four minutes' wait: at the break that was on as it was taken back.
    const k = calls.findIndex((c) => c.id === fake);
    assert.ok(calls[k].closes - calls[k].t < ASK_MS.live - 10_000, "shut there and then");
    assert.equal(next, lobby);
    if (next) assert.ok(calls[k + 1].body.at - calls[k].body.at < 4 * 60_000, `${(calls[k + 1].body.at - calls[k].body.at) / 1_000} s after it`);
    // What each of them should have, worked out here from what they did and how the game went.
    const ends = f.plays;
    const should = (p, said) => {
      let bank = START;
      const what = { won: 0, lost: 0, back: 0 };
      for (const c of calls) {
        const a = said(c);
        const came = c.off ? "off" : standingOf(c.body.make, ends, true).answer;
        if (!a || came === "off") {
          if (!c.off && c.said.some((x) => x.who === p.s.me)) what.back++;
          continue;
        }
        const right = came === a[0];
        what[right ? "won" : "lost"]++;
        bank += right ? winOf(a[1], c.body.odds[a[0]]) : -a[1];
      }
      return { bank, ...what };
    };
    const one = (c, i) => Object.keys(c.body.odds)[i];
    const did = (p, c) => c.said.some((x) => x.who === p.s.me);
    const inTime = (c, p) => ((x) => x && (snap(c) == null || x.t - (p === bea ? 30_000 : 0) < snap(c)))(c.said.find((y) => y.who === p.s.me));
    const want = new Map([
      [sam, should(sam, (c) => did(sam, c) && [one(c, 0), 10])],
      [mo, should(mo, (c) => inTime(c, mo) && [one(c, 0), 10])],
      [bea, should(bea, (c) => inTime(c, bea) && [one(c, 0), 10])],
      [kit, should(kit, (c) => inTime(c, kit) && [one(c, 0), 10])],
      // Changed once it was too late, what she'd said first stands, win or lose.
      [jo, should(jo, (c) => did(jo, c) && [one(c, 1), 10])],
    ]);
    for (const [p, w] of want) for (const q of all) assert.equal(q.game.table(n.now).find((r) => (q === p ? r.you : r.name === p.name)).bank, w.bank, `${p.name}'s points on ${q.name}'s phone: ${JSON.stringify(w)}`);
    for (const p of all.slice(1)) assert.deepEqual(table(p, n), table(sam, n));
    assert.ok(want.get(mo).back > want.get(sam).back, "whoever waited to see had his back");
    assert.ok(calls.some((c) => c.said.some((x) => x.who === bea.s.me && x.t > snap(c)) && inTime(c, bea)), "thirty seconds behind, she'd answered one before it was snapped on hers");
    assert.ok(calls.some((c) => c.said.some((x) => x.who === kit.s.me)), "and what was tapped in the dark counts");
    // Somebody who comes back at the end has the same.
    assert.equal(mo.game.tooLate(n.now).length > 0, true, "and it's said on his own screen");
  });

test("a public lobby: five at least; whoever comes takes the place of the bot that's doing worst, and every phone has the same table all night", () => {
  const f = feedOf(LIVE);
  const kick = Date.parse(f.plays[0].at);
  const n = night({ mode: "live", starts: kick, now: kick - 60_000, lobby: true });
  const cache = { t: 0, facts: null };
  const feed = () => (n.now - cache.t >= 10_000 && Object.assign(cache, { t: n.now, facts: f.at(n.now) }), cache.facts);
  const all = [n.phone("Sam")];
  n.play(all[0], { ...f.at(kick - 1000), plays: [] }, f.averages);
  const bots = (p) => p.game.table(n.now).filter((r) => r.who.startsWith("bot:")).map((r) => r.who).sort();
  assert.equal(bots(all[0]).length, 4);
  // Alone, its own word starts it.
  all[0].send({ k: "start" });
  const asks = tapsOf(n, (p, q, since) => since > 3_000 && { answer: Object.keys(q.odds)[p === all[1] ? 1 : 0] });
  const came = { 60: "Mo", 95: "Bea", 130: "Kit", 131: "Jo", 150: "Al" };
  const said = [];
  let [last, looked] = [null, null];
  n.run(5 * 3_600_000, () => {
    const min = Math.floor((n.now - kick) / 60_000);
    if (came[min]) {
      const name = came[min];
      delete came[min];
      const was = new Map(all[0].game.table(n.now).map((r) => [r.who, r.bank]));
      const had = bots(all[0]);
      const p = n.phone(name);
      n.play(p, f.at(n.now), f.averages);
      all.push(p);
      n.room.flush(n.now);
      all[0].game.tick(n.now);
      const now = bots(all[0]);
      const gone = had.filter((x) => !now.includes(x));
      said.push([name, had.length, now.length]);
      assert.equal(had.length - now.length, had.length ? 1 : 0, `${name} takes one place`);
      if (gone.length) assert.equal(was.get(gone[0]), Math.min(...had.map((x) => was.get(x))), "the worst of them");
      assert.equal(all[0].game.table(n.now).find((r) => r.you).bank, was.get("you"), "and nobody's points move");
      assert.ok(all[0].game.table(n.now).length >= 5);
    }
    // Somebody who looks in and goes, having answered nothing, was never at the table.
    if (min === 160 && !looked) {
      const was = all[0].game.table(n.now).length;
      looked = n.phone("Pat");
      assert.equal(all[0].game.table(n.now).length, was + 1);
      looked.send({ k: "leave" });
      n.room.flush(n.now);
      n.phones.splice(n.phones.indexOf(looked), 1);
      assert.equal(all[0].game.table(n.now).length, was, "one who only looked in has no place");
    }
    const facts = feed();
    if (facts !== last) for (const p of all) p.game.take(facts, { over: facts.over, off: false, now: n.now });
    last = facts;
    asks();
    return !all.every((p) => p.game.finished);
  }, 1_000);
  n.run(20_000);
  assert.deepEqual(said.map((x) => x[1]), [4, 3, 2, 1, 0]);
  assert.ok(all.every((p) => p.game.finished), "it ends");
  assert.ok(all[0].s.calls.length >= 8 && all[0].s.calls.every((c) => c.shut), `${all[0].s.calls.length} questions`);
  for (const p of all.slice(1)) assert.deepEqual(table(p, n), table(all[0], n), `${p.name}'s table is Sam's`);
  assert.ok(all[0].s.meta.closes > n.now, "and it closes in an hour");
  assert.equal(COMPUTERS.length, 4);
});

test("a public lobby, with somebody making questions up: nobody's shown one, and everybody's asked the real ones", () => {
  const f = feedOf(LIVE);
  const kick = Date.parse(f.plays[0].at);
  const n = night({ mode: "live", starts: kick, now: kick - 60_000, lobby: true });
  const all = ["Sam", "Mo", "Bea", "Kit"].map((x) => n.phone(x));
  const trolls = [n.phone("Vic"), n.phone("Xan")];
  for (const p of all) n.play(p, { ...f.at(kick - 1000), plays: [] }, f.averages), p.send({ k: "start" });
  const asks = tapsOf(n, (p, q, since) => since > 3_000 && { answer: Object.keys(q.odds)[0] });
  let [last, t, k] = [null, 0, 0];
  n.run(90 * 60_000, () => {
    if (n.now - t >= 10_000) (t = n.now), (last = f.at(n.now)), all.forEach((p) => p.game.take(last, { over: false, off: false, now: n.now }));
    // Two of them on two connections, every two minutes: at this very moment, as the first of the night.
    if (Math.floor((n.now - kick) / 120_000) > k) {
      k++;
      for (const x of trolls) x.send({ k: "q", first: true, body: { id: `made${k}`, kind: "drive", at: n.now, until: n.now + 60_000, text: "Is Vic the best?", odds: { yes: 50, no: 50 }, make: { part: null }, team: null, people: [] } });
    }
    asks();
  }, 500);
  const made = all[0].s.calls.filter((c) => c.id.startsWith("made"));
  const real = all[0].s.calls.filter((c) => !c.id.startsWith("made"));
  assert.ok(made.length > 5, "the room can't tell");
  assert.ok(all.every((p) => p.game.saved.asked.every((a) => !a.q.id.startsWith("made"))), "every phone can");
  assert.ok(real.length >= 4 && real.every((c) => c.in.length >= 3), `${real.length} real ones`);
});

test("live, started between breaks: the first question's the best there is, whoever it's about, and it's on every phone", () => {
  const f = feedOf(LIVE);
  let players = 0;
  // Ten minutes into each quarter or so, with everybody's numbers.
  for (const into of [35, 62, 78, 128]) {
    const from = Date.parse(f.plays[0].at) + into * 60_000;
    const n = night({ mode: "live", starts: from - into * 60_000, now: from });
    const [sam, mo] = [n.phone("Sam"), n.phone("Mo")];
    const averages = f.averages.map((a) => ((l) => ({ ...a, PYDS: l?.PATT ? 230 : 0, RYDS: l?.RATT > 3 ? 60 : 0, RECYDS: l?.TGT ? 55 : 0 }))(linesOf(f.whole)[a.id]));
    let [last, t] = [f.at(from), n.now];
    for (const p of [sam, mo]) n.play(p, last, averages);
    sam.send({ k: "start" });
    n.run(60_000, () => {
      if (n.now - t >= 10_000) (t = n.now), (last = f.at(n.now)), [sam, mo].forEach((p) => p.game.take(last, { over: false, off: false, now: n.now }));
      return !sam.game.up || !mo.game.up;
    }, 250);
    const c = sam.s.calls[0];
    if (!c) continue;
    players += c.body.people.length > 0;
    for (const p of [sam, mo]) assert.equal(p.game.up?.phase, "ask", `${into} minutes in, on ${p.name}'s: ${c.body.text}`);
  }
  assert.ok(players > 0, "one of them about somebody");
});

test("live: a television that's behind is asked again after two let go by, however quick the rest are", () => {
  const f = feedOf(LIVE);
  const kick = Date.parse(f.plays[0].at);
  const n = night({ mode: "live", starts: kick, now: kick - 60_000 });
  const [sam, mo, dev] = [n.phone("Sam"), n.phone("Mo"), n.phone("Dev")];
  for (const p of [sam, mo, dev]) n.play(p, { ...f.at(kick - 1000), plays: [] }, f.averages, 0);
  dev.game.setBehind(50, n.now);
  sam.send({ k: "start" });
  // The two with it live are in within three seconds, and he's in the kitchen for the first two.
  const shown = new Set();
  const asks = tapsOf(n, (p, q, since) => (p === dev ? (shown.add(q.id), shown.size <= 2 ? "pass" : since > 4_000 && { answer: Object.keys(q.odds)[0] }) : since > 2_500 && { answer: Object.keys(q.odds)[p === mo ? 1 : 0] }));
  const his = () => sam.s.calls.filter((c) => c.said?.some((x) => x.who === dev.s.me)).length;
  let last = null;
  let t = 0;
  n.run(3 * 3_600_000, () => {
    if (n.now - t >= 10_000) (t = n.now), (last = f.at(n.now)), [sam, mo, dev].forEach((p) => p.game.take(last, { over: last.over, off: false, now: n.now }));
    asks();
    return his() < 2;
  }, 500);
  assert.equal(his(), 2, `asked again, and in: he was shown ${shown.size} of ${sam.s.calls.length}`);
  assert.ok(shown.size <= 5, `not after half a night: ${shown.size}`);
  const had = sam.s.calls.find((c) => c.said?.some((x) => x.who === dev.s.me));
  assert.ok(had.closes < had.t + 15_000, "the rest had shut it by then");
  assert.deepEqual(table(dev, n), table(sam, n));
});

// ---- half-time ----

/** What each team's players have done this season, made up for whoever does something in the game: what trivia's asked from. Far enough apart that nothing
 *  in one half turns it round. */
function poolFor(whole) {
  const by = { PATT: ["passingYards", "passingTouchdowns", "completions"], RATT: ["rushingYards", "rushingAttempts", "rushingTouchdowns"], TGT: ["receptions", "receivingYards", "receivingTouchdowns", "receivingYardsAfterCatch"], SACK: ["sacks"], FGA: ["fieldGoalsMade"] };
  const lines = linesOf(whole);
  const n = (p, k) => (whole.sides[0].id === p.team ? 4_000 : 3_000) + ((Number(p.id.slice(-4)) * k) % 9) * 300;
  return Object.values(whole.people).flatMap((p) => ((stats) => (stats.length ? [{ id: p.id, name: p.name, side: whole.sides.findIndex((s) => s.id === p.team), n: Object.fromEntries(stats.map((s, i) => [s, n(p, i + 7)])) }] : []))(Object.entries(by).flatMap(([k, stats]) => (lines[p.id]?.[k] ? stats : []))));
}
const read = new Map();
/** The feed at a moment, read once for each play that's come. */
const factsAt = (f, t) => ((k) => read.get(k) ?? read.set(k, f.at(t)).get(k))(f.plays.filter((p) => Date.parse(p.at) <= t - 20_000).length);
/** A real game from `before` minutes ahead of its half, with friends in it: everybody taps their bets, and trivia as `knows` has it (how often each is
 *  right, by question). */
function halfNight({ before = 4, knows = {}, behind = {}, lobby = 0, bets = true }) {
  const f = feedOf(LIVE);
  const pool = poolFor(f.whole);
  const h = halfOf(f.plays);
  const n = night({ mode: "live", starts: h.from - 90 * 60_000, now: h.from - before * 60_000 });
  const w = { n, f, pool, h, seen: new Map(), early: [], think: {} };
  const right = (z, p) => (knows[p.name]?.(z.n, z.k) ?? false ? z.q.right : 1 - z.q.right);
  w.join = (name, late = true) => {
    const p = n.phone(name);
    if (late) n.play(p, w.facts, f.averages, behind[name] ?? 0, pool), p.game.take(w.facts, { over: false, off: false, now: n.now });
    return p;
  };
  w.facts = factsAt(f, n.now);
  w.sam = w.join("Sam", false);
  w.mo = w.join("Mo", false);
  if (lobby) {
    w.sam.send({ k: "quiz", ids: dealt(pool, "KQRM") });
    n.run(lobby, () => {
      const q = n.room.s.quiz;
      if (q.k < 0 || q.shut || q.in.length) return;
      const x = written(q.ids[q.k], pool);
      w.sam.send({ k: "t", n: q.k, a: x.right });
      w.mo.send({ k: "t", n: q.k, a: 1 - x.right });
    });
  }
  const bet = tapsOf(n, (p, q, since) => bets && since > 3_000 && { answer: Object.keys(q.odds)[p.name.length % 2] });
  let t = 0;
  w.tick = () => {
    if (n.now - t >= 10_000) {
      t = n.now;
      w.facts = factsAt(f, n.now);
      for (const p of n.phones) p.game?.take(w.facts, { over: false, off: false, now: n.now });
    }
    bet();
    for (const p of n.phones) {
      if (p.down) continue;
      const z = p.game?.trivia(n.now);
      const card = z?.card;
      // Never a word of it before this phone's own half-time, nor after its own kick-off.
      const own = p.game && halfOf(p.game.plays);
      if ((card || z?.row) && (!own || own.kick)) w.early.push(`${p.name} ${card?.phase} ${(n.now - h.from) / 1000}`);
      if (!card) continue;
      const key = `${card.key}:${card.phase}`;
      if (p.last !== key) (p.last = key), w.seen.set(p.name, [...(w.seen.get(p.name) ?? []), { key, t: n.now, phase: card.phase, id: card.q?.id, crowns: card.crowns }]);
      if (card.phase !== "ask") continue;
      p.shownAt = p.shownKey === card.key ? p.shownAt : n.now;
      p.shownKey = card.key;
      if (knows[p.name] && p.tapped !== card.k && n.now - p.shownAt >= (w.think[p.name] ?? 2_000)) (p.tapped = card.k), p.game.pick(card.k, right(card, p));
    }
  };
  w.start = () => {
    for (const p of n.phones) n.play(p, w.facts, f.averages, behind[p.name] ?? 0, pool), p.game.setBehind(behind[p.name] ?? 0, n.now);
    w.sam.send({ k: "start" });
  };
  w.to = (ms, each) => n.run(h.from + ms - n.now, () => (w.tick(), each?.()), 250);
  w.crowns = (p) => p.game.trivia(n.now).crowns.map((id) => p.s.who.find((x) => x.id === id).name);
  w.lose = (p) => (n.room.gone(p.id, n.now), (p.heard = n.now), (p.way = "lost"));
  w.back = (p) => ((p.id = `m${n.now}`), n.rejoin(p));
  return w;
}

test("half-time: the same questions at the same moment on every phone once each one's television is there, and every phone the same crown at the end of it", () => {
  // Mo knows the most of the first ten and Kit, who comes in for the second, of all of it; Dee's signal goes in the middle of the first.
  const w = halfNight({ lobby: 75_000, behind: { Bea: 50 }, knows: { Sam: (n) => n % 3 === 0, Mo: (n, k) => k % 10 !== 4, Bea: (n) => n % 2 === 0, Dee: () => true, Kit: () => true, Late: () => true } });
  const { n, h, sam, mo } = w;
  const [bea, dee] = [w.join("Bea", false), w.join("Dee", false)];
  w.start();
  w.to(-30_000);
  for (const p of n.phones) assert.deepEqual(w.crowns(p), ["Sam"], "the lobby's crown, all the first half");
  const asked = new Set(n.room.s.quiz.ids.slice(0, n.room.s.quiz.k + 1));
  assert.ok(asked.size >= 4);
  const banks = () => n.phones.map((p) => table(p, n));
  // Dee's in a tunnel for a minute and a half of it, with an answer just tapped.
  w.to(210_000, () => !(dee.game.trivia(n.now).card?.phase === "ask" && dee.tapped === dee.game.trivia(n.now).card.k));
  const cut = n.room.s.quiz.k;
  w.lose(dee);
  w.to(n.now - h.from + 90_000);
  assert.equal(dee.game.trivia(n.now).card, null, "nothing's asked of a phone that nobody can hear");
  w.back(dee);
  dee.game.take(w.facts, { over: false, off: false, now: n.now });
  w.to(10.4 * 60_000);
  assert.deepEqual(w.early, [], "not before a phone's own half-time");
  // One round, the same for everybody who was there.
  const { rounds, ids } = n.room.s.quiz;
  assert.equal(rounds.length, 1);
  assert.ok(rounds[0].t - h.from > 60_000 && rounds[0].t - h.from < 150_000, `called ${(rounds[0].t - h.from) / 1000} s in`);
  assert.ok(ids.slice(rounds[0].k).every((id) => !asked.has(id)), "nothing the lobby's had");
  const pairs = n.room.s.calls.map((c) => c.body.people).filter((x) => x.length === 2);
  assert.ok(ids.slice(rounds[0].k).every((id) => !pairs.some((two) => two.every((x) => id.split(":").includes(x)))), "nor about two there are points on");
  const asks = (p) => w.seen.get(p.name).filter((x) => x.phase === "ask");
  assert.equal(asks(sam).length, 10);
  for (const p of [mo, bea]) {
    assert.deepEqual(asks(p).map((x) => x.id), asks(sam).map((x) => x.id));
    assert.ok(asks(p).every((x, i) => Math.abs(x.t - asks(sam)[i].t) <= 500), `${p.name}'s at the same moment, fifty seconds behind or not`);
  }
  assert.ok(asks(dee).length < 9 && asks(dee).length > 3, `${asks(dee).length}`);
  const gaps = asks(sam).slice(1).map((x, i) => x.t - asks(sam)[i].t);
  assert.ok(Math.min(...gaps) >= HALF.every - 250 && Math.max(...gaps) <= 30_000, `one every ${Math.min(...gaps) / 1000} to ${Math.max(...gaps) / 1000} s`);
  assert.ok(n.room.s.quiz.said[cut].some((x) => x[0] === dee.s.me), "what she'd tapped before it went is in");
  // Handed over at the same moment, to the same person.
  for (const p of [sam, mo, bea, dee]) {
    assert.deepEqual(w.crowns(p), ["Mo"], p.name);
    assert.deepEqual(w.seen.get(p.name).filter((x) => x.phase === "crown").map((x) => x.crowns), [[mo.s.me]]);
    assert.deepEqual(((x) => [x.crowns, x.right, x.of])(p.game.trivia(n.now).line), [[mo.s.me], 9, 10], "one line of it in the talk, for whoever was in the kitchen");
  }
  assert.ok(!sam.game.saved.asked.some((a) => ids.includes(a.q.id)), "nothing of it's in the questions with points on them");
  const before = banks();
  // Kit comes in, and two of them would have another: the kick-off cuts it off.
  const kit = w.join("Kit");
  w.think.Sam = 9_000;
  w.to(12 * 60_000);
  for (const p of [sam, kit]) assert.ok(p.game.trivia(n.now).row, "a way to have another");
  kit.game.another();
  w.to(12 * 60_000 + 10_000);
  assert.deepEqual(kit.game.trivia(n.now).row.want, [kit.s.me], "one of them asking waits for somebody else");
  assert.equal(n.room.s.quiz.rounds.length, 1);
  bea.game.another();
  w.to(12 * 60_000 + 15_000);
  assert.equal(n.room.s.quiz.rounds.length, 2);
  // On to the kick-off, as each phone has it.
  const kick = f(w);
  let [samGone, beaGone] = [0, 0];
  w.to(kick - h.from + 4 * 60_000, () => {
    const z = (p) => p.game.trivia(n.now).card;
    if (!samGone && halfOf(sam.game.plays).kick) (samGone = n.now), assert.equal(z(sam), null, "gone the moment it kicks off, whatever it was in the middle of");
    if (!beaGone && halfOf(bea.game.plays).kick) (beaGone = n.now), assert.equal(z(bea), null);
  });
  assert.ok(beaGone - samGone >= 49_000, "each in its own time");
  assert.deepEqual(w.early, []);
  const quiz = n.room.s.quiz;
  const last = Math.max(...Object.entries(quiz.at).filter(([, t]) => t < kick).map(([k]) => Number(k)));
  assert.ok(w.seen.get("Bea").some((x) => x.key === `q${last}:told`), "the one that's behind is told what was up as it kicked off");
  assert.ok(quiz.k > last, "the room, which can't read a play, goes on");
  assert.deepEqual(w.seen.get("Bea").filter((x) => x.phase === "ask" && x.t > samGone), [], "but nobody's asked what would count for nothing");
  assert.ok(quiz.rounds[1].over, "and it rests, with nobody answering");
  // Somebody who comes in when it's all over counts as the rest do.
  const late = w.join("Late");
  w.to(kick - h.from + 5 * 60_000);
  const told = n.phones.map((p) => [w.crowns(p), ((x) => [x.crowns, x.right, x.of])(p.game.trivia(n.now).line)]);
  for (const x of told) assert.deepEqual(x, told[0], "every phone the same crown, and the same count");
  assert.deepEqual(told[0][0], ["Mo"]);
  const counted = Object.entries(quiz.at).filter(([, t]) => t < kick).length;
  assert.equal(told[0][1][2], counted, "of the ones that opened before the kick-off, and no more");
  assert.ok(n.phones.every((p) => !p.game.trivia(n.now).row && !p.game.trivia(n.now).card));
  void [late, before];
});
/** When the second half kicked off. */
const f = (w) => Date.parse(w.f.plays.find((p) => p.period > 2).at);

test("half-time, two of you and one puts their phone down: the other's asked all the same, they're in from the next one as they're back, and it's one crown", () => {
  const w = halfNight({ knows: { Sam: (n) => n % 3 !== 1, Mo: () => true } });
  const { n, h, sam, mo } = w;
  w.start();
  const quiz = () => n.room.s.quiz;
  const past = (k) => (w.to(9 * 60_000, () => !(quiz()?.at?.[k] && quiz().k === k && quiz().shut && n.now > quiz().shut + 7_000)), assert.equal(quiz().k, k));
  const gone = [];
  // The page closed for a minute after the third...
  past(2);
  w.lose(mo);
  gone.push([n.now, n.now + 60_000]);
  w.to(n.now - h.from + 60_000);
  assert.ok(quiz().k >= 4, `on by herself: ${quiz().k}`);
  assert.ok(quiz().said[4].length === 1 && quiz().shut);
  w.back(mo);
  mo.game.take(w.facts, { over: false, off: false, now: n.now });
  // ...and the phone locked for half of one after the seventh.
  past(6);
  mo.down = true;
  mo.game.hide(n.now);
  gone.push([n.now, n.now + 25_000]);
  w.to(n.now - h.from + 25_000);
  mo.game.show(n.now);
  mo.down = false;
  w.to(10 * 60_000);
  const asks = (p) => w.seen.get(p.name).filter((x) => x.phase === "ask");
  assert.equal(asks(sam).length, 10);
  assert.ok(asks(sam).slice(1).every((x, i) => x.t - asks(sam)[i].t <= 30_000), "it never stands still");
  const there = asks(sam).filter((x) => !gone.some(([a, b]) => x.t >= a && x.t < b));
  assert.ok(there.length < 10 && there.every((x) => asks(mo).some((y) => y.id === x.id && y.t - x.t <= 500)), "what came up while he was there, he was asked");
  assert.deepEqual([...there.map((x) => quiz().said[quiz().ids.indexOf(x.id)].length)], there.map(() => 2), "and had the time to answer, however quick she is");
  const [a, b] = [sam, mo].map((p) => [w.crowns(p), ((x) => [x.right, x.of])(p.game.trivia(n.now).line)]);
  assert.deepEqual(a, b);
  assert.equal(a[0].length, 1);
  // Mo by himself, and Sam not touching it: there's nobody to win hers off.
  const solo = halfNight({ lobby: 75_000, knows: { Mo: () => true } });
  solo.start();
  solo.to(8 * 60_000);
  for (const p of [solo.sam, solo.mo]) {
    const z = p.game.trivia(solo.n.now);
    assert.deepEqual([solo.crowns(p), z.line, z.row.alone.id, z.row.alone.right], [["Sam"], null, solo.mo.s.me, 10], p.name);
    assert.ok(!solo.seen.get(p.name).some((x) => x.phase === "crown"));
  }
});

test("half-early, on the phones: a round two of them start in the middle of a drive is nobody else's, and half-time has its own all the same", () => {
  const w = halfNight({ before: 8, knows: { Sam: () => true, Mo: (n) => n % 2 === 0 } });
  const { n, sam, mo, h } = w;
  // Two phones that aren't the page at all.
  const [al, jo] = [n.phone("Al"), n.phone("Jo")];
  w.start();
  al.game = jo.game = null;
  const ids = dealt(w.pool, "theirs", 10);
  n.run(20_000, w.tick, 250);
  for (const p of [al, jo]) p.send({ k: "half", n: 0, ids });
  const cheat = () => {
    const q = n.room.s.quiz;
    if (q && q.shut == null) for (const p of [al, jo]) if (!q.in.includes(p.s.me)) p.send({ k: "t", n: q.k, a: written(q.ids[q.k], w.pool).right });
  };
  w.to(-20_000, cheat);
  assert.equal(n.room.s.quiz.rounds.length, 1);
  assert.ok(n.room.s.quiz.k >= 3, "the two of them have it to themselves");
  for (const p of [sam, mo]) {
    assert.equal(w.seen.get(p.name), undefined, "nobody else sees a word of it");
    assert.deepEqual(w.crowns(p), [], "nor is there a crown in it");
  }
  // (They'd know every answer at half-time too, as anybody who reads this page's numbers does: here they've had their fun.)
  w.to(9 * 60_000);
  const { rounds } = n.room.s.quiz;
  assert.equal(rounds.length, 2, "half-time's own");
  assert.ok(rounds[1].t > h.from);
  assert.deepEqual(w.early, []);
  for (const p of [sam, mo]) {
    assert.equal(w.seen.get(p.name).filter((x) => x.phase === "ask").length, 10);
    assert.deepEqual(w.crowns(p), ["Sam"], "for what was asked at half-time and nothing before it");
  }
});

test("half-time's talk: what somebody says as the half ends waits for your own half-time, and from then on it's there at once, for eleven minutes of it", () => {
  const w = halfNight({ behind: { Bea: 50, Ed: 50 } });
  const { n, h, sam, mo } = w;
  const [bea, ed] = [w.join("Bea", false), w.join("Ed", false)];
  w.start();
  const has = (p, x) => p.game.lines(n.now).some((l) => l.text === x);
  const own = (p) => !!halfOf(p.game.plays);
  w.to(10_000);
  sam.send({ k: "say", x: "WHAT A KICK" });
  // Somebody as far behind as she is hasn't seen it either: what they say is said beside her, as ever.
  ed.send({ k: "say", x: "come on, one more play" });
  n.run(500, w.tick, 250);
  assert.ok(has(mo, "WHAT A KICK"), "nobody's kept waiting who isn't behind");
  assert.ok(has(bea, "come on, one more play"));
  let shown = null;
  w.to(150_000, () => {
    if (!own(bea)) assert.ok(!has(bea, "WHAT A KICK"), `told ${(n.now - h.from) / 1000} s in, before her own half-time`);
    else if (has(bea, "WHAT A KICK")) shown ??= n.now;
  });
  const hers = bea.game.upAt(h.id);
  assert.ok(hers - h.from >= 65_000, "her television's fifty seconds after the feed");
  assert.ok(shown - hers <= 500, "and there as it comes");
  // Her own half-time has come: beside the question it's about, not fifty seconds after it.
  sam.send({ k: "say", x: "no way he has 61" });
  n.run(500, w.tick, 250);
  assert.ok(has(bea, "no way he has 61"));
  assert.ok(Math.abs(bea.game.lineAt(bea.s.lines.at(-1)) - n.now) < 1_000);
  // From the half's own end, and not from when anybody said so.
  w.to(11 * 60_000 - 2_000);
  mo.send({ k: "say", x: "pizza is here" });
  n.run(500, w.tick, 250);
  assert.ok(has(bea, "pizza is here"));
  w.to(11 * 60_000 + 1_000);
  sam.send({ k: "say", x: "they are coming back out" });
  n.run(48_000, w.tick, 250);
  assert.ok(!has(bea, "they are coming back out"), "the second half could be on somebody's television by now");
  n.run(3_000, w.tick, 250);
  assert.ok(has(bea, "they are coming back out"));
});

test("a question's words are the app's own, whoever passes it on: no name, number or part of it is anybody's to type", () => {
  const { facts, averages } = KEPT;
  const qs = questionsOf(facts, averages);
  const first = { at: qs[0].q.at, text: qs[0].q.text };
  const RUDE = "Buy it at evil.example";
  const again = (q, make) => ({ ...q, make, text: makeWords("football/nfl", make).sentence });
  let tried = 0;
  for (const { q } of qs.slice(1)) {
    const b = bodyOf(q);
    const [m, asks] = [b.make, b.make.part?.asks];
    const made = [again(b, { ...m, words: { label: RUDE, in: RUDE, the: RUDE, closes: RUDE } })];
    if (m.ofName) made.push(again(b, { ...m, ofName: RUDE }), again({ ...b, make: m }, { ...m, ofName: RUDE, part: asks?.to ? { ...m.part, asks: { ...asks, to: asks.to + 25 } } : m.part }));
    if (asks?.kind === "more") {
      const of = [{ ...asks.of[0], name: RUDE }, asks.of[1]];
      made.push({ ...again(b, { ...m, part: { ...m.part, asks: { ...asks, of } } }), odds: { [RUDE]: 50, [asks.of[1].name]: 50 } });
    }
    for (const x of made)
      for (const knows of [averages, averages.filter((a) => !q.people.includes(a.id)), []]) {
        tried++;
        assert.ok(!checked(x, false, facts, knows, first), `${x.text} ${JSON.stringify(x.make.words)}`);
      }
  }
  assert.ok(tried > 40, `${tried} tries`);
});

test("a phone that never got one team's page is asked about its players all the same", () => {
  const { facts, averages } = KEPT;
  const qs = questionsOf(facts, averages);
  const first = { at: qs[0].q.at, text: qs[0].q.text };
  const about = qs.slice(1).filter(({ q }) => q.people.length);
  assert.ok(about.length >= 3, `${about.length} about somebody`);
  const less = (q) => averages.filter((a) => a.side !== averages.find((x) => x.id === q.people[0]).side);
  for (const { q } of about) {
    assert.equal(checked(bodyOf(q), false, facts, less(q), first), true, q.text);
    assert.equal(checked({ ...bodyOf(q), at: q.at - 20 * 60_000 }, false, facts, less(q), first), false, "at a time that's nowhere near it");
    assert.equal(checked({ ...bodyOf(q), text: "Is Sam the best of us?" }, false, facts, less(q), first), false, "in words that aren't its own");
  }
  // And all night: Kit has the one team's, and is asked what the rest are.
  const n = night({ mode: "back", now: 1_800_000_000_000 });
  const [sam, kit] = [n.phone("Sam"), n.phone("Kit")];
  n.play(sam, facts, averages);
  n.play(kit, facts, less(about[0].q));
  sam.send({ k: "start", ...listOf(facts, averages) });
  const asks = tapsOf(n, (p, q, since) => since > 1_500 && { answer: Object.keys(q.odds)[p === kit ? 1 : 0] });
  n.run(60 * 60_000, () => (asks(), !(sam.game.finished && kit.game.finished)));
  const said = (p) => p.s.calls.filter((c) => c.said.some((x) => x.who === p.s.me)).length;
  assert.equal(said(kit), said(sam), "every one of them");
  assert.deepEqual(table(kit, n), table(sam, n));
});

test("dead-zone, on the phones: in the dark it shuts on time, counts when it's back, and every table takes it", () => {
  const n = night({ mode: "back", now: 1_800_000_000_000 });
  const { facts, averages } = KEPT;
  const [sam, mo] = [n.phone("Sam"), n.phone("Mo")];
  for (const p of [sam, mo]) n.play(p, facts, averages);
  sam.send({ k: "start", ...listOf(facts, averages) });
  n.run(60_000, () => mo.game.up?.phase !== "ask");
  assert.equal(mo.game.up.phase, "ask");
  // The tunnel, then the tap.
  const lose = () => {
    n.room.gone(mo.id, n.now);
    mo.heard = n.now;
    mo.way = "lost";
  };
  const back = () => {
    mo.id = `m${n.now}`;
    n.rejoin(mo);
  };
  lose();
  const q = mo.game.current.q;
  mo.game.choose(Object.keys(q.odds)[0], n.now);
  assert.equal(mo.game.up.phase, "mine", "the tap lands as it always does");
  sam.game.choose(Object.keys(q.odds)[1], n.now);
  n.run(29_000);
  assert.ok(sam.s.calls[0].shut, "nobody waits for a phone that's gone");
  n.run(2_500);
  assert.notEqual(mo.game.up?.phase, "mine", "and it shuts on that phone by its own countdown");
  assert.ok(mo.game.saved.asked[0].mine, "with its answer still on it");
  n.run(40_000);
  back();
  n.run(3_500);
  const late = sam.s.calls[0].said.find((x) => x.who === mo.s.me);
  assert.ok(late?.late, "back, and it's in");
  assert.equal(mo.game.back?.landed, 1, "and says so");
  assert.equal(sam.game.lates(n.now).length, 1, "as it does on everyone's");
  // A missed one costs nothing, and is said once.
  n.run(5 * 60_000, () => sam.game.up?.phase !== "ask");
  lose();
  sam.game.choose(Object.keys(sam.game.current.q.odds)[0], n.now);
  n.run(80_000);
  back();
  n.run(4_000);
  assert.ok(mo.game.back?.missed >= 1, "one it never answered");
  assert.equal(mo.game.back.landed, 0);
  // To the end, both of them, with the same table; and with Mo out at the end, Sam's last page says it could change.
  const asks = tapsOf(n, (_, x) => ({ answer: Object.keys(x.odds)[0] }));
  n.run(60 * 60_000, () => (asks(), !(sam.s.meta.run.k === sam.s.meta.run.of && sam.s.calls.at(-1).shut)));
  lose();
  n.run(60 * 60_000, () => !sam.game.finished);
  const o = sam.game.outstanding(n.now);
  if (n.now < sam.s.calls.at(-1).closes + 5 * 60_000) assert.deepEqual(o.names, ["Mo"]);
  n.run(6 * 60_000);
  assert.equal(sam.game.outstanding(n.now), null, "for five minutes and no more");
  back();
  n.run(20 * 60_000, () => !mo.game.finished);
  assert.deepEqual(table(mo, n), table(sam, n));
});

test("the table: a friend's chip lands as it's put down once yours is on it, goes across if it's changed, and what it did is in nobody's points till the chips are home", () => {
  const n = night({ mode: "back", now: 1_800_000_000_000 });
  const { facts, averages } = KEPT;
  const [sam, mo, kit] = [n.phone("Sam"), n.phone("Mo"), n.phone("Kit")];
  for (const p of [sam, mo, kit]) n.play(p, facts, averages);
  sam.send({ k: "start", ...listOf(facts, averages) });
  n.run(60_000, () => [sam, mo, kit].some((p) => p.game.up?.phase !== "ask"));
  const [yes, no] = Object.keys(sam.game.current.q.odds);
  const on = (p) => p.game.landed(n.now).map((x) => [x.name, x.answer, x.bet]);
  mo.game.choose(yes, n.now);
  n.run(800);
  assert.deepEqual([on(sam), sam.game.inAlready(n.now).map((x) => x.name)], [[], ["Mo"]], "that he's in, and not where, till yours is");
  sam.game.choose(no, n.now);
  n.run(800);
  assert.deepEqual([on(sam), on(mo)], [[["Mo", yes, 20]], [["Sam", no, 20]]]);
  mo.game.size(40, n.now);
  mo.game.choose(no, n.now);
  n.run(800);
  assert.deepEqual(on(sam), [["Mo", no, 40]], "changed, it's across");
  assert.ok(!sam.s.calls[0].shut && sam.game.up.phase === "mine", "and it's all still open");
  const bank = (p) => p.game.table(n.now).map((r) => r.bank);
  const asks = tapsOf(n, (_, q) => ({ answer: Object.keys(q.odds)[0] }));
  n.run(20 * 60_000, () => (asks(), sam.game.up?.phase !== "result"));
  const was = bank(sam);
  assert.ok(was.every((x) => x === START), "it's being told, and nobody's points have moved");
  assert.ok(sam.game.betOn(sam.game.current, n.now).came, "though the card knows what it did");
  const t = n.now;
  n.run(6_000, () => bank(sam).every((x) => x === START));
  assert.ok(n.now - t > 2_000 && n.now - t < 2_900, `they have ${n.now - t} ms later`);
});

test("what somebody types waits for your television, unless they're as far behind as you are", () => {
  const n = night({ mode: "back", now: 1_800_000_000_000 });
  const [sam, mo, bea] = [n.phone("Sam"), n.phone("Mo"), n.phone("Bea")];
  for (const p of [sam, mo, bea]) n.play(p, KEPT.facts, KEPT.averages);
  bea.game.setBehind(40, n.now);
  mo.game.setBehind(30, n.now);
  n.run(200);
  sam.send({ k: "say", x: "TOUCHDOWN" });
  mo.send({ k: "say", x: "Did you see that" });
  const texts = (p) => p.game.lines(n.now).map((l) => l.text);
  n.run(300);
  assert.deepEqual(texts(sam), ["TOUCHDOWN", "Did you see that"]);
  assert.deepEqual(texts(mo), ["Did you see that"], "your own is there at once");
  assert.deepEqual(texts(bea), []);
  n.run(10_000);
  assert.deepEqual(texts(bea), ["Did you see that"], "ten seconds nearer, ten seconds' wait");
  n.run(29_000);
  assert.deepEqual(texts(bea), ["Did you see that"]);
  n.run(1_500);
  assert.deepEqual(texts(bea), ["TOUCHDOWN", "Did you see that"]);
  // Nor what somebody's just come in calling themselves.
  n.phone("Rams won");
  n.run(300);
  assert.ok(!bea.game.people(n.now).some((w) => w.name === "Rams won"));
  assert.ok(sam.game.people(n.now).some((w) => w.name === "Rams won"));
});

test("one table for everybody: a phone that wouldn't have asked one is asked it as soon as enough of the rest have answered", () => {
  const { facts, averages } = KEPT;
  // Kit's phone makes something else of the same players, so what it would ask of them is something else too.
  const odd = averages.map((a) => ({ ...a, PYDS: a.PYDS * 0.45, RYDS: a.RYDS * 2.4, RECYDS: a.RECYDS * 0.4 }));
  const first = ((q) => ({ at: q.at, text: q.text }))(questionsOf(facts, averages)[0].q);
  const left = questionsOf(facts, averages).slice(1).filter(({ q }) => !checked(bodyOf(q), false, facts, odd, first));
  assert.ok(left.length >= 2, `${left.length} it wouldn't have`);
  const night4 = (others) => {
    const n = night({ mode: "back", now: 1_800_000_000_000 });
    const ps = ["Sam", "Mo", "Dev", "Kit"].slice(0, others).map((x) => n.phone(x));
    const kit = n.phone("Kit2");
    for (const p of ps) n.play(p, facts, averages);
    n.play(kit, facts, odd);
    ps[0].send({ k: "start", ...listOf(facts, averages) });
    const asks = tapsOf(n, (p, q, since) => since > (p === kit ? 1_000 : 2_000) && { answer: Object.keys(q.odds)[p === ps[0] ? 0 : 1] });
    n.run(60 * 60_000, () => (asks(), ![...ps, kit].every((p) => p.game.finished)));
    return { n, sam: ps[0], kit, said: (p) => p.s.calls.filter((c) => c.said.some((x) => x.who === p.s.me)).length };
  };
  const { n, sam, kit, said } = night4(3);
  assert.equal(said(kit), said(sam), "every one of them, in time to answer");
  assert.deepEqual(table(kit, n), table(sam, n), "and the same table");
  // One other person's word isn't enough.
  const two = night4(1);
  assert.ok(two.said(two.kit) < two.said(two.sam));
});

test("phone-lies, list-lies: a question that's made up, or mispriced, is shown to nobody", () => {
  const n = night({ mode: "back", now: 1_800_000_000_000 });
  const [sam, mo] = [n.phone("Sam"), n.phone("Mo")];
  const { facts, averages } = KEPT;
  n.play(mo, facts, averages);
  const l = listOf(facts, averages);
  const real = l.list.length;
  // The host's phone hands the room a list with one mispriced, one about somebody who isn't there and one with words of its own.
  l.list[1].body = { ...l.list[1].body, odds: Object.fromEntries(Object.keys(l.list[1].body.odds).map((k, i) => [k, i ? 90 : 10])) };
  l.list[2].body = { ...l.list[2].body, text: "Is Mo an idiot?" };
  l.list[3].body = { ...l.list[3].body, make: { ...l.list[3].body.make, ofName: "Mo's mum" }, text: l.list[3].body.text.replace(/^\S+/, "Mo's mum") };
  sam.send({ k: "start", ...l });
  const seen = [];
  n.run(60 * 60_000, () => {
    const up = mo.game.up;
    if (up?.phase === "ask" && seen.at(-1) !== mo.game.current.q.text) seen.push(mo.game.current.q.text);
    if (up?.phase === "ask") mo.game.choose(Object.keys(mo.game.current.q.odds)[0], n.now);
    return !mo.game.finished;
  });
  assert.equal(seen.length, real - 3);
  assert.ok(!seen.some((t) => /idiot|mum/.test(t)));
});

test("ended early: the points are what they were, nothing's settled by what nobody saw, and it says so", async () => {
  const { facts, averages } = KEPT;
  const n = night({ mode: "back", now: 1_800_000_000_000 });
  const [sam, mo] = ["Sam", "Mo"].map((x) => n.phone(x));
  for (const p of [sam, mo]) n.play(p, facts, averages);
  sam.send({ k: "start", ...listOf(facts, averages) });
  const taps = tapsOf(n, (p, q, since) => since > 1_500 && { answer: Object.keys(q.odds)[p === sam ? 0 : 1], bet: 40 });
  // On till something's been settled and something else is still open.
  n.run(30 * 60_000, () => {
    taps();
    const a = sam.game.saved.asked.filter((x) => x.mine);
    return !(a.some((x) => x.told) && a.some((x) => !x.told) && !sam.game.up);
  });
  const before = table(sam, n);
  const at = sam.game.plays.length;
  assert.ok(at < facts.plays.length - 20 && before[0][1] !== before[1][1], "somebody's in front, in the middle of it");
  sam.send({ k: "end" });
  n.run(3_000);
  for (const p of [sam, mo]) {
    assert.ok(p.game.finished && p.game.stopped && !p.game.ended, "it's the last page, and not the final");
    assert.equal(p.game.plays.length, at, "with no more plays than there were");
    assert.deepEqual(table(p, n), before, "and the points as they stood");
  }
});

test("a play a flag or a review held is later once the next snap's in: whoever comes in then has the same questions as whoever was asked them", () => {
  const { facts, averages } = KEPT;
  const qs = questionsOf(facts, averages);
  const first = { at: qs[0].q.at, text: qs[0].q.text };
  for (const { q } of qs.slice(1)) {
    const i = facts.plays.findIndex((p) => p.id === q.id);
    // Asked when it was stamped, and moved on by up to a couple of minutes since (sport.ts holdOutcomes).
    for (const ms of [0, 5_000, 29_300, 110_000]) assert.equal(checked({ ...bodyOf(q), at: q.at - ms }, false, facts, averages, first), true, `${q.text}, ${ms / 1000} s on`);
    assert.equal(checked({ ...bodyOf(q), at: q.at - 20 * 60_000 }, false, facts, averages, first), false, "a time that's nowhere near it is somebody's own");
    assert.ok(i >= 0);
  }
});
