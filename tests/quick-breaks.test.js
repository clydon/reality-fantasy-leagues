// The questions of a sport whose breaks are its own (ask-breaks.ts) as every screen, a room and our server read them: what's kept, what's said, when it shuts, what came of it, and when the next one comes
// (src/lib/sports/quick-breaks.ts, pace-breaks.ts). Basketball's and hockey's so far, over made-up games, whole ones. What's asked, and what settles each: ask-breaks.test.js and each sport's own.
// Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const A = jiti("../src/lib/sports/ask-pace.ts");
const Q = jiti("../src/lib/sports/quick.ts");
const P = jiti("../src/lib/sports/call-prompt.ts");
const F = jiti("../src/lib/sports/call-fair.ts");
const V = jiti("../src/lib/sports/call-view.ts");
const R = jiti("../src/lib/sports/riding.ts");
const { makeWords } = jiti("../src/lib/sports/make-game.ts");
const { factOf } = jiti("../src/new/sports/midgame/fact.ts");
const { averagesOf, readsSeasons } = jiti("../src/lib/sports/pace-breaks.ts");
const { GAP_MS } = jiti("../src/lib/sports/ask-breaks.ts");
const { hoops, rink, tape, SIDES } = require("./fixtures/made-up-games");

const LEAGUE = "basketball/nba";
const NHL = "hockey/nhl";
const timeOf = (p) => Date.parse(p.at);
/** A game as a phone has it. */
const input = (g, upTo = g.plays.length, league = LEAGUE) => ({
  league, plays: g.plays.slice(0, upTo), sides: SIDES.map((s) => ({ ...s, abbr: s.short.slice(0, 3).toUpperCase() })), total: g.total, homeBy: g.homeBy, edge: g.edge, averages: g.avg, projections: [],
  people: Object.values(g.people).map((p) => ({ id: p.id, name: p.name.replace(/^(\w)\. /, "$1ndy "), team: p.team, position: "G" })), injuries: [], calls: [], starts: timeOf(g.plays[0]),
});
const made = (league, make, all) => all.flatMap((ends) => [1, 2, 3].map((seed) => ({ name: `${league}, ${ends}, ${seed}`, league, over: typeof ends !== "number", g: make({ seed, ends }).g })));
const GAMES = made(LEAGUE, hoops, ["regulation", "overtime", 2, 4]);
const RINKS = made(NHL, rink, ["regulation", "overtime", "shootout", 2, 3]);
/** Every game of each sport, with its questions. */
const each = (f, games = [...GAMES, ...RINKS]) => games.forEach((x) => f(x, A.questionsOf(input(x.g, undefined, x.league))));

test("the NBA and the NHL ask; another league of theirs, with quarters of its own, doesn't; baseball doesn't yet; and football's as it was", () => {
  assert.deepEqual([LEAGUE, "basketball/zt-night", "basketball/wnba", "basketball/mens-college-basketball", NHL, "hockey/zt-night", "hockey/mens-college-hockey", "baseball/mlb", "football/nfl", "football/college-football"].map(A.asksIn), [true, true, false, false, true, true, false, false, true, true]);
  assert.deepEqual([LEAGUE, "basketball/wnba", NHL, "football/nfl", "football/college-football"].map(P.saysOdds), [true, false, true, true, false]);
});

test("one's kept as what it asks and never its words, and every phone reads the same from it", () => {
  each((x, qs) => {
    assert.ok(qs.length >= (x.over ? 9 : 4), `${x.name}: ${qs.length}`);
    for (const q of qs) {
      const a = q.make.part.asks;
      const quick = Q.quickOf(a);
      assert.ok(quick && quick.sport.fine(quick.a, ["1", "2"]), `${x.name} ${q.kind}`);
      assert.equal(q.kind, a.of);
      assert.ok(q.text.endsWith("?") && !/undefined|null|  /.test(q.text), q.text);
      assert.equal(makeWords(x.league, q.make).sentence, q.text);
      assert.deepEqual(JSON.parse(JSON.stringify(q.make)), q.make);
      const v = V.viewOf(q.make, q.at, x.g.plays, SIDES, {}, x.league);
      const words = [v.lead, v.ask, v.short, v.title, V.chipOf(q.make, v, SIDES), R.knownWhen(q.make, x.g.plays), ...v.answers.map((y) => y.label)];
      assert.ok(words.every((w) => w && !/undefined|null|NaN/.test(w)), `${x.name} ${q.kind}: ${words.join(" | ")}`);
      assert.deepEqual(v.answers.map((y) => y.value).sort(), Object.keys(q.odds).sort());
      // The same with nothing later than the break in hand.
      assert.deepEqual(V.viewOf(q.make, q.at, x.g.plays.filter((p) => timeOf(p) <= q.at), SIDES, {}, x.league), v);
    }
  });
});

test("an answer to the first one is taken before there's a play, when our server hasn't the two teams yet", () => {
  const { g } = GAMES[0];
  const [q] = A.questionsOf({ ...input(g), plays: [], starts: timeOf(g.plays[0]) });
  const quick = Q.quickOf(q.make.part.asks);
  assert.equal(q.id, "opens");
  // (server/sports/midgame.ts makeOf: where the sport names no answers, they're the two teams there are odds for.)
  assert.ok(quick.sport.fine(quick.a, []));
  assert.deepEqual(quick.sport.says(quick.a, "", [], []).answers, []);
  assert.deepEqual(quick.sport.says(quick.a, "", [], SIDES).answers.map((x) => x.value), Object.keys(q.odds));
});

test("in a long rest nobody has the ball yet: it's theirs to start the next quarter", () => {
  const { g } = GAMES[0];
  const half = g.plays.findIndex((p) => p.kind === "period-end" && p.period === 2);
  const quick = Q.quickOf({ kind: "quick", of: "basketball-first", team: "1" });
  const lead = (n) => quick.sport.says(quick.a, SIDES[0].short, g.plays.slice(0, n), SIDES).lead;
  assert.ok(half > 0);
  assert.equal(lead(half + 1), `${SIDES[0].short} ball to start the 3rd`);
  assert.equal(lead(half), `${SIDES[0].short} ball`);
});

test("the plays coming one at a time never change one that's been asked", () => {
  for (const { g, league } of [GAMES[0], RINKS[0]]) {
    const all = A.questionsOf(input(g, undefined, league));
    for (let n = 1; n <= g.plays.length; n += 7) {
      const had = A.questionsOf(input(g, n, league));
      assert.deepEqual(had, all.slice(0, had.length), `${league} at ${n}`);
    }
  }
});

test("before everybody's seasons are here nothing's asked; where there are none to be had, the teams are", () => {
  for (const { g, league } of [GAMES[0], RINKS[0]]) {
    assert.deepEqual(A.questionsOf({ ...input(g, undefined, league), averages: undefined }), []);
    // (Hockey's number of saves goes by how the night's going, and not by his season.)
    const qs = A.questionsOf({ ...input(g, undefined, league), averages: {} });
    assert.ok(qs.length >= 9 && qs.every((q) => !q.people.length || q.kind === "hockey-saves"), `${league}: ${qs.length}`);
  }
});

test("it stays open through the break, whoever comes on, and shuts at the first play that's played", () => {
  const t = tape("basketball", { avg: {} });
  t.add("jump-ball", { team: "1", clock: "12:00", spot: { ball: "1" } }).add("field-goal", { team: "1", who: "100", did: { PTS: 2, FGA: 1 }, pts: 2, clock: "6:50", wait: 300, spot: { ball: "2" } });
  t.add("timeout", { team: "2", clock: "6:50", spot: { ball: "2" } }).add("substitution", { team: "2", who: "205", line: { 200: {} } }).add("substitution", { team: "1", who: "105", line: { 100: {} } });
  const q = A.questionsOf(input(t.g)).at(-1);
  assert.equal(q.id, "zt2");
  assert.equal(F.changesAt(q, t.g.plays), null);
  const off = (c, plays) => P.offOf(input(t.g), { ...c, until: c.at + 1 }, plays);
  assert.equal(off(q, t.g.plays), null);
  t.add("miss", { team: "2", who: "200", did: { FGA: 1 }, clock: "6:31", wait: 130 });
  assert.equal(F.changesAt(q, t.g.plays), timeOf(t.g.plays.at(-1)));
  assert.equal(off(q, t.g.plays), null, "the break's still a break");
  // ESPN takes the timeout back: it's nobody's.
  assert.equal(off(q, t.g.plays.map((p) => (p.id === "zt2" ? { ...p, kind: "substitution" } : p))).why, "back");
});

test("what came of it is the sport's own, with the play that settled it in a word or two", () => {
  each((x, qs) => {
    for (const q of qs) {
      const s = V.standingOf(q.make, x.g.plays, true);
      assert.ok(s.answer === "off" || s.answer in q.odds, `${x.name} ${q.kind}`);
      const p = x.g.plays.find((y) => timeOf(y) === s.at);
      assert.match(Q.quickOf(q.make.part.asks).sport.fact(p), /^(Halftime|End of the (1st|2nd|3rd)|At the end|In overtime|\d+:\d\d left|\d+(\.\d)? left)$/);
      if (s.answer !== "off") assert.ok(!/undefined|null/.test(V.resultOf(V.viewOf(q.make, q.at, x.g.plays, SIDES, {}, x.league), q.make, s, SIDES, null).what));
    }
  });
});

test("a number of points climbs, and stops where it was settled", () => {
  let n = 0;
  each((x) => {
    const o = input(x.g);
    // Every one there could be at a quarter's end, whatever was asked there.
    for (const q of x.g.plays.flatMap((p, i) => (x.over && p.kind === "period-end" && p.period < 4 ? A.quickAt(o, i) : [])).filter((y) => y.kind === "basketball-player")) {
      n++;
      const v = V.viewOf(q.make, q.at, x.g.plays, SIDES, {}, LEAGUE);
      const s = V.standingOf(q.make, x.g.plays, true);
      assert.ok(v.track.to - v.track.from >= 3 && v.track.unit === "points");
      assert.ok(s.now >= v.track.from && (s.answer === "yes") === s.now >= v.track.to, `${x.name}: ${s.now} of ${v.track.to}, ${s.answer}`);
      assert.match(R.waitWords(q.make, x.g.plays.filter((p) => timeOf(p) <= q.at)), /^\d+ points to go$/);
    }
  }, GAMES);
  assert.ok(n > 30, `${n}`);
});

test("when the next one comes: what's known and no more", () => {
  const { g } = GAMES[0];
  const starts = timeOf(g.plays[0]);
  const all = A.questionsOf(input(g));
  /** As a phone has it once the play at `i` is here and everything up to it's been asked. */
  const at = (i) => A.nextAsk(LEAGUE, { plays: g.plays.slice(0, i + 1), starts, asked: all.filter((q) => q.at <= timeOf(g.plays[i])).map((q) => ({ at: q.at })), quiet: null, over: false });
  assert.deepEqual(A.nextAsk(LEAGUE, { plays: [], starts, asked: [], quiet: null, over: false }), { k: "break", at: starts + 7 * 60_000 + 8_000 });
  const ends = g.plays.flatMap((p, i) => (p.kind === "period-end" ? [i] : []));
  const outs = g.plays.flatMap((p, i) => (p.kind === "timeout" ? [i] : []));
  // Halftime: its second comes by the clock, twelve minutes after it began.
  assert.deepEqual(at(ends[1]), { k: "break", at: timeOf(g.plays[ends[1]]) + 12 * 60_000 + 8_000 });
  // Both of a quarter's timeouts gone: in the 2nd the next is halftime's, and in the 4th there isn't one.
  const second = (q) => outs.filter((i) => g.plays[i].period === q)[1];
  assert.equal(at(second(2) + 1).k, "half");
  assert.equal(at(second(4) + 1).k, "none");
  assert.equal(at(second(1) + 1).k, "break");
  assert.ok(at(second(1) + 1).at >= timeOf(g.plays[second(1)]) + GAP_MS);
  assert.equal(at(g.plays.length - 1).k, "none");
});

test("hockey has two intermissions, so what's next says which: after the 1st, then in the 2nd", () => {
  // (One where television had all three of every period's.)
  const { g } = RINKS[1];
  const starts = timeOf(g.plays[0]);
  const all = A.questionsOf(input(g, undefined, NHL));
  const ask = (i, more = {}) => A.nextAsk(NHL, { plays: g.plays.slice(0, i + 1), starts, asked: all.filter((q) => q.at <= timeOf(g.plays[i])).map((q) => ({ at: q.at })), quiet: null, over: false, ...more });
  const ends = g.plays.flatMap((p, i) => (p.kind === "period-end" ? [i] : []));
  const seen = [1, 2, 3].map((period) => g.plays.flatMap((p, i) => (p.period === period && p.kind !== "period-end" && p.kind !== "end-of-game" ? [ask(i)] : [])).map((n) => [n.k, n.part].join(" ").trim()).filter((k, i, a) => k !== a[i - 1]));
  // Television's three, and then it's the period's end; in the 3rd, and in its last three minutes whatever there's been, there are no more.
  assert.deepEqual(seen, [["break", "half 1st"], ["break", "half 2nd"], ["break", "none"]]);
  // An intermission's second comes by the clock; once it's been had, the next is in the period that's coming.
  assert.deepEqual(ask(ends[0]), { k: "break", at: timeOf(g.plays[ends[0]]) + 15 * 60_000 + 8_000 });
  const both = (i) => ask(i, { asked: [{ at: timeOf(g.plays[i]) }, { at: timeOf(g.plays[i]) + 15 * 60_000 }] });
  assert.deepEqual([0, 1].map((n) => [both(ends[n]).k, both(ends[n]).part]), [["second", "2nd"], ["second", "3rd"]]);
  // Before it starts: it's listed for eight minutes sooner than it does.
  assert.deepEqual(A.nextAsk(NHL, { plays: [], starts, asked: [], quiet: null, over: false }), { k: "break", at: starts + 5 * 60_000 + 8_000 });
  const late = RINKS.filter((x) => x.over && x.g.plays.some((p) => p.period > 3));
  for (const x of late) assert.equal(A.nextAsk(NHL, { plays: x.g.plays.slice(0, x.g.plays.findIndex((p) => p.period > 3) + 2), starts, asked: [], quiet: null, over: false }).k, "none");
  assert.ok(late.length >= 6);
});

test("one about two players has the both of them, and where they're the two answers, whose side each is on", () => {
  const kinds = new Set();
  each((x, qs) => {
    for (const q of qs.filter((y) => /-(two|race)$/.test(y.kind))) {
      const v = V.viewOf(q.make, q.at, x.g.plays, SIDES, {}, x.league);
      kinds.add(q.kind);
      assert.deepEqual([v.person, v.and], q.people);
      assert.ok(q.make.ofName.includes(" and "), q.make.ofName);
      if (q.kind === "hockey-race") assert.deepEqual(v.answers.map((a) => [a.person, a.team]), q.people.map((id) => [id, id[0]]));
    }
  }, RINKS);
  assert.equal(kinds.size, 2);
});

test("a number of saves climbs, and a shootout's aren't in it", () => {
  let n = 0;
  each((x) => {
    const o = input(x.g, undefined, NHL);
    for (const q of x.g.plays.flatMap((p, i) => (x.over && p.kind === "period-end" && p.period < 3 ? A.quickAt(o, i) : [])).filter((y) => y.kind === "hockey-saves")) {
      n++;
      const v = V.viewOf(q.make, q.at, x.g.plays, SIDES, {}, NHL);
      const s = V.standingOf(q.make, x.g.plays, true);
      assert.ok(v.track.to - v.track.from >= 4 && v.track.unit === "saves");
      assert.ok((s.answer === "yes") === s.now >= v.track.to, `${x.name}: ${s.now} of ${v.track.to}, ${s.answer}`);
      assert.match(R.waitWords(q.make, x.g.plays.filter((p) => timeOf(p) <= q.at)), /^\d+ saves to go$/);
    }
  }, RINKS);
  assert.ok(n > 10, `${n}`);
});

test("a period's end is said as its end, where the last face-off was that same second", () => {
  const at = "2027-01-01T20:00:00Z";
  const ps = [{ id: "1", at, period: 3, clock: "19:59", kind: "faceoff" }, { id: "2", at, period: 3, clock: "20:00", kind: "period-end" }];
  const [v, s] = [{ track: null }, { answer: "no", at: timeOf(ps[1]), now: null, both: null }];
  const fact = Q.quickOf({ kind: "quick", of: "hockey-more" }).sport.fact;
  assert.equal(factOf(ps, v, s, false, false, fact), "End of the 3rd");
  assert.equal(factOf(ps.slice(0, 1), v, s, false, false, fact), "0:01 left");
});

test("only the big ones, for whoever's asked to be asked less", () => {
  for (const games of [GAMES.slice(0, 6), RINKS.slice(0, 6)]) {
    const qs = games.flatMap((x) => A.questionsOf(input(x.g, undefined, x.league)));
    const big = qs.filter((q) => A.wants("big", q));
    assert.ok(big.length >= 6 * 2 && big.length <= 6 * 7, `${games[0].league}: ${big.length}`);
    assert.ok(big.every((q) => /-(player|quarter|half|margin|back|race|man|next|shots|total|point|saves|more|tie)$/.test(q.kind)));
  }
});

test("what somebody makes a game: the league's list by how many he's played, for the two teams alone", () => {
  assert.deepEqual([LEAGUE, "basketball/wnba", NHL, "football/nfl"].map(readsSeasons), [true, false, true, false]);
  const list = [{ id: "1", games: 20, stats: { PTS: 511, FGA: 400, "3PA": 130, AST: 90 } }, { id: "2", games: 30, stats: { PTS: 300 } }, { id: "3", games: 0, stats: {} }];
  assert.deepEqual(averagesOf(LEAGUE, list, new Set(["1", "3"])), { 1: { GP: 20, PTS: 25.55, FGA: 20, "3PA": 6.5 } });
  assert.deepEqual(averagesOf(LEAGUE, null, new Set(["1"])), {});
  assert.deepEqual(averagesOf(NHL, [{ id: "1", games: 20, stats: { SOG: 61, G: 9, A: 0, HIT: 30 } }], new Set(["1"])), { 1: { GP: 20, SOG: 3.05, G: 0.45 } });
});

test("somebody who walks in is asked with the ball in play: no play shuts it but one that settles it, or is a good part of what it's waiting on, or a goal; and there's no break to be taken back", () => {
  const seen = { kinds: new Set(), none: 0, count: 0, goal: 0, done: 0 };
  for (const x of [...GAMES, ...RINKS]) {
    for (let n = 25; n < x.g.plays.length - 30; n += 17) {
      const at = timeOf(x.g.plays[n - 1]) + 6_000;
      const q = A.firstAt(input(x.g, n, x.league), at);
      if (!q) continue;
      seen.kinds.add(q.kind);
      assert.equal(q.until, Infinity, "it wasn't asked at a break");
      const opened = at + 15_000;
      const quick = Q.quickOf(q.make.part.asks);
      const done = quick.sport.came(quick.a, x.g.plays, n - 1, false).at;
      const by = F.changer({ ...q, opened }, x.g.plays);
      const i = x.g.plays.indexOf(by);
      // However it's been kept: a room sends it as 0, and what a phone kept comes back as nothing.
      for (const until of [0, null]) assert.equal(F.changer({ ...q, until, opened }, x.g.plays), by);
      // Nothing that had been seen as it came up, unless that settled it.
      if (by && timeOf(by) <= opened) assert.ok(done != null && done <= opened, `${x.name}: ${q.text}`);
      if (!by) assert.ok(done == null, `${x.name}: ${q.text} is settled, and nothing changed it`), seen.none++;
      else if (done != null && timeOf(by) >= done) seen.done++;
      else {
        const sum = (p) => Object.values(p.score).reduce((a, b) => a + b, 0);
        const goal = x.league === NHL && sum(by) !== sum(x.g.plays[i - 1]);
        const [was, now] = [i, i + 1].map((k) => quick.sport.standing(quick.a, x.g.plays.slice(0, k)));
        const part = !!was && (now.now - was.now) / (was.to - was.now) >= 0.2;
        assert.ok(goal || part, `${x.name}: ${q.text} by ${by.text}`);
        seen[goal ? "goal" : "count"]++;
      }
      assert.notEqual(P.offOf(input(x.g, n, x.league), { ...q, opened }, x.g.plays)?.why, "back", `${x.name}: ${q.text}`);
      // The same one at a break is shut by the next play that's played, as ever.
      const next = x.g.plays.slice(n).find((p) => quick.sport.snap(p));
      assert.ok(timeOf(F.changer({ ...q, until: at + 60_000 }, x.g.plays) ?? next) <= timeOf(next));
    }
  }
  assert.ok(seen.kinds.size >= 5 && seen.count > 10 && seen.goal > 10 && seen.done > 10, JSON.stringify([...seen.kinds, seen]));
});
