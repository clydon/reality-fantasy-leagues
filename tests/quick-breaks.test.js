// The questions of a sport whose breaks are its own (ask-breaks.ts) as every screen, a room and our server read them: what's kept, what's said, when it shuts, what came of it, and when the next one comes
// (src/lib/sports/quick-breaks.ts, pace-breaks.ts). Basketball's so far, over made-up games, whole ones. What's asked, and what settles each: ask-breaks.test.js and ask-basketball.test.js.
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
const { averagesOf, readsSeasons } = jiti("../src/lib/sports/pace-breaks.ts");
const { GAP_MS } = jiti("../src/lib/sports/ask-breaks.ts");
const { hoops, tape, SIDES } = require("./fixtures/made-up-games");

const LEAGUE = "basketball/nba";
const timeOf = (p) => Date.parse(p.at);
/** A game as a phone has it. */
const input = (g, upTo = g.plays.length) => ({
  league: LEAGUE, plays: g.plays.slice(0, upTo), sides: SIDES.map((s) => ({ ...s, abbr: s.short.slice(0, 3).toUpperCase() })), total: g.total, homeBy: g.homeBy, edge: g.edge, averages: g.avg, projections: [],
  people: Object.values(g.people).map((p) => ({ id: p.id, name: p.name.replace(/^(\w)\. /, "$1ndy "), team: p.team, position: "G" })), injuries: [], calls: [], starts: timeOf(g.plays[0]),
});
const GAMES = ["regulation", "overtime", 2, 4].flatMap((ends) => [1, 2, 3].map((seed) => ({ name: `${ends}, ${seed}`, over: typeof ends !== "number", g: hoops({ seed, ends }).g })));
const each = (f) => GAMES.forEach((x) => f(x, A.questionsOf(input(x.g))));

test("the NBA asks; another league of basketball's, with quarters of its own, doesn't; and football's as it was", () => {
  assert.deepEqual([LEAGUE, "basketball/zt-night", "basketball/wnba", "basketball/mens-college-basketball", "hockey/nhl", "football/nfl", "football/college-football"].map(A.asksIn), [true, true, false, false, false, true, true]);
  assert.deepEqual([LEAGUE, "basketball/wnba", "football/nfl", "football/college-football"].map(P.saysOdds), [true, false, true, false]);
});

test("one's kept as what it asks and never its words, and every phone reads the same from it", () => {
  each((x, qs) => {
    assert.ok(qs.length >= (x.over ? 10 : 4), `${x.name}: ${qs.length}`);
    for (const q of qs) {
      const a = q.make.part.asks;
      const quick = Q.quickOf(a);
      assert.ok(quick && quick.sport.fine(quick.a, ["1", "2"]), `${x.name} ${q.kind}`);
      assert.equal(q.kind, a.of);
      assert.ok(q.text.endsWith("?") && !/undefined|null|  /.test(q.text), q.text);
      assert.equal(makeWords(LEAGUE, q.make).sentence, q.text);
      assert.deepEqual(JSON.parse(JSON.stringify(q.make)), q.make);
      const v = V.viewOf(q.make, q.at, x.g.plays, SIDES, {}, LEAGUE);
      const words = [v.lead, v.ask, v.short, v.title, V.chipOf(q.make, v, SIDES), R.knownWhen(q.make, x.g.plays), ...v.answers.map((y) => y.label)];
      assert.ok(words.every((w) => w && !/undefined|null|NaN/.test(w)), `${x.name} ${q.kind}: ${words.join(" | ")}`);
      assert.deepEqual(v.answers.map((y) => y.value).sort(), Object.keys(q.odds).sort());
      // The same with nothing later than the break in hand.
      assert.deepEqual(V.viewOf(q.make, q.at, x.g.plays.filter((p) => timeOf(p) <= q.at), SIDES, {}, LEAGUE), v);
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
  const { g } = GAMES[0];
  const all = A.questionsOf(input(g));
  for (let n = 1; n <= g.plays.length; n += 7) {
    const had = A.questionsOf(input(g, n));
    assert.deepEqual(had, all.slice(0, had.length), `at ${n}`);
  }
});

test("before everybody's seasons are here nothing's asked; where there are none to be had, the teams are", () => {
  const { g } = GAMES[0];
  assert.deepEqual(A.questionsOf({ ...input(g), averages: undefined }), []);
  const qs = A.questionsOf({ ...input(g), averages: {} });
  assert.ok(qs.length >= 9 && qs.every((q) => !q.people.length));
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
      assert.match(Q.quickOf(q.make.part.asks).sport.fact(p), /^(Halftime|End of the (1st|3rd)|At the end|\d+:\d\d left|\d+(\.\d)? left)$/);
      if (s.answer !== "off") assert.ok(!/undefined|null/.test(V.resultOf(V.viewOf(q.make, q.at, x.g.plays, SIDES, {}, LEAGUE), q.make, s, SIDES, null).what));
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
  });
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

test("only the big ones, for whoever's asked to be asked less", () => {
  const qs = GAMES.slice(0, 6).flatMap((x) => A.questionsOf(input(x.g)));
  const big = qs.filter((q) => A.wants("big", q));
  assert.ok(big.length >= 6 * 2 && big.length <= 6 * 7, `${big.length}`);
  assert.ok(big.every((q) => /-(player|quarter|half|margin|back)$/.test(q.kind)));
});

test("what somebody makes a game: the league's list by how many he's played, for the two teams alone", () => {
  assert.deepEqual([LEAGUE, "basketball/wnba", "football/nfl"].map(readsSeasons), [true, false, false]);
  const list = [{ id: "1", games: 20, stats: { PTS: 511, FGA: 400, "3PA": 130, AST: 90 } }, { id: "2", games: 30, stats: { PTS: 300 } }, { id: "3", games: 0, stats: {} }];
  assert.deepEqual(averagesOf(LEAGUE, list, new Set(["1", "3"])), { 1: { GP: 20, PTS: 25.55, FGA: 20, "3PA": 6.5 } });
  assert.deepEqual(averagesOf(LEAGUE, null, new Set(["1"])), {});
});
