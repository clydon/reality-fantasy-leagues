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
const { told } = jiti("../src/play/room/link.ts");
const { Together } = jiti("../src/play/room/together.ts");
const { bodyOf, checked, listOf, questionsOf } = jiti("../src/play/room/questions.ts");
const { factsOf } = jiti("../src/play/facts.ts");
const { linesOf } = jiti("../src/play/espn.ts");
const { football } = jiti("../src/play/sports.ts");
const { standingOf } = jiti("../src/lib/sports/call-view.ts");
const { ledgerOf, START } = jiti("../src/lib/sports/call-points.ts");
const { makeWords } = jiti("../src/lib/sports/make-game.ts");
const replay = require("../scripts/dev-test/espn-replay");

const KEPT = JSON.parse(fs.readFileSync(path.join(__dirname, "../src/play/kept-game.json"), "utf8"));
const NOTHING = { me: null, you: null, who: [], calls: [], lines: [], meta: null, on: {}, vote: null, quiz: null, asks: [], undo: null };

/** A room and its phones, all on one clock that's ours. */
function night({ mode, starts = 0, now: from }) {
  const n = { now: from, phones: [], conns: 0, gate: 0 };
  const ends = new Map();
  n.room = new Room({ send: (id, t) => ends.get(id)?.hear(JSON.parse(t)), close: (id) => ends.get(id)?.shut(), random: Math.random });
  n.room.s = Room.fresh({ code: "KQRM", game: { event: KEPT.facts.event, league: "football/nfl", mode, starts, teams: [["Broncos", ""], ["Raiders", ""]] }, key: "sam".padEnd(24, "x"), now: from });
  n.phone = (name, { ip = name, skew = 0 } = {}) => {
    const p = { name, id: `c${++n.conns}`, s: NOTHING, version: 0, way: "joining", bytes: [], skew };
    // What together.ts reads of link.ts, on a phone whose own clock is wrong by `skew`.
    Object.assign(p, {
      time: (t = n.now + skew) => t - skew,
      hear: (o) => ((p.s = told(p.s, o)), p.bytes.push(o), p.version++, (p.heard = n.now), o.all && (p.way = "in")),
      shut: () => ((p.way = "lost"), n.room.gone(p.id, n.now)),
      send: (m) => p.way === "in" && (n.room.message(p.id, JSON.stringify(m), n.now), true),
      now: () => {},
      join: () => (n.room.connect({ id: p.id, ip, who: null }), ends.set(p.id, p), n.room.message(p.id, JSON.stringify({ k: "join", key: name.toLowerCase().padEnd(24, "x"), name, animal: "owl", colour: "#5089c9" }), n.now)),
    });
    Object.defineProperty(p, "host", { get: () => p.s.me && p.s.me === p.s.meta?.host });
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
  n.play = (p, facts, averages, behind = 0) => (p.game = new Together({ facts, averages, link: p, mine: { answers: {}, told: [], behind }, mode, now: n.now + p.skew }));
  // What's written down is what there is: a room that's slept is made again from it.
  const kept = structuredClone(n.room.s);
  n.keep = () => {
    for (const p of n.room.dirty) kept[p] = structuredClone(n.room.s[p]);
    n.room.dirty.clear();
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
    return ![sam, mo, bea].every((p) => p.game.finished);
  }, 500);
  assert.equal(early, 0, "nothing's early on the one behind");
  assert.ok([sam, mo, bea].every((p) => p.game.finished), "it ends");
  assert.ok(sam.s.calls.length >= 8, `${sam.s.calls.length} questions`);
  const answered = (p) => sam.s.calls.filter((c) => c.said.some((x) => x.who === p.s.me)).length;
  assert.ok(answered(sam) >= sam.s.calls.length - 1, `Sam had ${answered(sam)} of ${sam.s.calls.length}`);
  assert.ok(answered(bea) >= sam.s.calls.length - 2, `forty seconds behind, Bea still had ${answered(bea)} of ${sam.s.calls.length}`);
  assert.deepEqual(table(mo, n), table(sam, n));
  assert.deepEqual(table(bea, n), table(sam, n));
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
