// The page of "Three people for $100. Change one each episode." (src/lib/game/cap/read.ts, its words page.ts), read off the league as each person may see it: whole seasons at
// somebody's own pace, beside the page the rule was said yes to (src/new/dev/cap-play/rules.ts). What everybody paid, made and has cost is that page's, to the dollar and the point;
// nothing of an episode somebody hasn't watched, or of what anybody else has done for one, is in what their phone's sent; and no other game has any of it. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const S = require("../src/lib/game/state-logic.js");
const Bots = require("../src/lib/game/bot-logic.js");
const { BOTS, SPEC, SEASON, dice, madeUp, league, air } = require("./fixtures/cap-season.js");
const R = jiti("../src/new/dev/cap-play/rules.ts");
const W = jiti("../src/lib/game/cap/page.ts");
const { gameView } = jiti("../src/lib/game/game-view.ts");
const { PaidLogic: P, GhostLogic: Gh } = S;

const ref = { leagueId: "l", name: "Salary cap", gameType: "active-roster", gameName: "Salary cap", yourRole: null };
const read = (s, who, seen) => gameView(ref, s, who, seen, (id) => id, undefined, { marks: new Map(s.players.flatMap((p) => (p.automated ? [] : [[p.id, Gh.lateJoinOf(s, p.id)?.seenThrough ?? 0]]))), watcher: who === null });
const act = (s, pid, after, move) => { const r = P.act(s, pid, after, move); assert.ok(!r.error, `${JSON.stringify(move)}: ${r.error}`); };
const his = (l) => l.map((h) => `${h.id} $${h.paid} ${h.points ?? ""}`).sort();
const filled = (s, pid, after) => P.shop(P.at(s, pid, after)).need && act(s, pid, after, { fill: true });
/** A season that's been, and a game on it nobody's begun. */
function begun(season, people = ["you"]) {
  const s = league(season, SPEC(), { people });
  for (let n = 1; n <= season.episodes; n++) air(s, season, n);
  Gh.paceAll(s, R.START);
  Bots.paceTeams(s);
  return s;
}
/** Episode `n` with you: somebody changed one time in two, every place filled, and it's watched. */
function night(season, s, g, n, r) {
  const after = n - 1, out = g.teams.you.filter((h) => R.canTakeOut(season, g, h.id));
  if (out.length && r() < 0.5) { const id = out[Math.floor(r() * out.length)].id; act(s, "you", after, { out: id }); g = R.takeOut(season, g, id); }
  while (R.shop(season, g).need) { const shop = R.shop(season, g), can = [...shop.offer.keys()].filter(shop.can), id = can[Math.floor(r() * can.length)]; act(s, "you", after, { buy: id }); g = R.buy(season, g, id); }
  Bots.catchUpTo(s, n);
  Gh.moveTo(s, "you", n);
  return R.play(season, g);
}

test("whole seasons: what everybody paid, what each of them made, where everybody stands and what anybody's ever cost are the page's it was said yes to", () => {
  for (const [k, season] of [SEASON, ...Array.from({ length: 5 }, (_, i) => madeUp(i + 301, i % 2 ? { n: 10, left: 2 } : {}))].entries()) {
    const r = dice(4400 + k), s = begun(season);
    let g = R.begin(0, BOTS);
    for (let n = R.START; n <= season.episodes; n++) {
      const why = `season ${k}, Episode ${n}`;
      g = night(season, s, g, n, r);
      const v = read(s, "you", n), cap = v.cap, over = n === season.episodes;
      assert.ok(cap, why);
      assert.deepEqual([cap.me, cap.each, cap.total, cap.changes, cap.from, cap.start], ["you", 3, 100, 1, 2, 2], why);
      assert.deepEqual(W.nightsOf(v.table), g.nights.map((x) => x.n), why);
      for (const row of v.table) {
        for (const past of g.nights) assert.deepEqual(his(W.linesOf(cap, row, past.n)), his(past.of[row.playerId]), `${why}: ${row.playerId} in Episode ${past.n}`);
        assert.equal(row.total, R.total(g, row.playerId), why);
      }
      for (const past of g.nights) assert.deepEqual(W.standing(v.table, past.n, n).map((x) => [x.total, x.place]), R.standing(g, past.n).map((x) => [x.total, x.place]), why);
      assert.deepEqual(cap.prices.eps, Array.from({ length: n - 1 + Number(!over) }, (_, i) => i + 2), why);
      for (const c of season.cast) cap.prices.eps.forEach((e, i) => assert.equal(cap.prices.of[c.id][i], R.prices(season, e - 1).get(c.id) ?? null, `${why}: ${c.id} going into Episode ${e}`));
      // What they bought best, and what that had come to cost.
      const mine = W.bestBuy(cap, v.table), best = R.bestBuy(g);
      assert.deepEqual([mine.made, mine.paid, mine.nights], [best.made, best.paid, best.nights], why);
      if (over) {
        assert.ok(v.over && cap.turn === null && cap.next === null, why);
        for (const c of season.cast) assert.equal(W.atTheEnd(cap, c.id), R.atTheEnd(season, c.id), why);
      } else {
        assert.deepEqual(cap.turn.team.map((h) => h.id).sort(), g.teams.you.map((h) => h.id).sort(), why);
        assert.equal(cap.turn.need, R.shop(season, g).need, why);
        // (With nobody left to take their place, whoever's gone is only their card's to say.)
        if (cap.turn.need) assert.deepEqual(cap.turn.gone.map((x) => x.id).sort(), R.goneHome(season, g).map((x) => x.id).sort(), why);
        assert.equal(cap.next?.n ?? n + 1, n + 1, why);
      }
    }
  }
});

test("nothing of an episode you haven't watched, and nothing anybody's done for one, is in what your phone's sent", () => {
  for (const seed of [1, 2, 3]) {
    const at = 5, one = madeUp(seed);
    // The same to Episode 5, and another season altogether after it; and the others have gone on, each of the two ways.
    const two = { episodes: one.episodes, cast: one.cast.map((c, i) => ({ ...c, out: c.out !== null && c.out <= at ? c.out : i % 3 ? null : at + 1 + (i % 4), points: c.points.map((p, e) => (e < at ? p : (i * 7 + e) % 9)) })) };
    for (const c of two.cast) c.points = c.points.map((p, e) => (c.out !== null && e + 1 > c.out ? 0 : p));
    const said = [[one, 0], [two, 1]].map(([season, k]) => {
      const s = begun(season, ["you", "ann"]);
      let g = R.begin(0, BOTS);
      const same = dice(seed + 9);
      for (let n = R.START; n <= at; n++) { filled(s, "ann", n - 1); g = night(season, s, g, n, same); Gh.moveTo(s, "ann", n); }
      for (let n = at + 1; n <= at + 3; n++) {
        const seat = P.at(s, "ann", n - 1), out = seat.team.filter((h) => P.canTakeOut(seat, h.id));
        if (k && out.length) act(s, "ann", n - 1, { out: out[0].id });
        filled(s, "ann", n - 1);
        Bots.catchUpTo(s, n);
        Gh.moveTo(s, "ann", n);
      }
      const v = read(s, "you", at);
      return { cap: v.cap, table: v.table.map(({ playerId, total, weeks }) => ({ playerId, total, weeks })), ann: read(s, "ann", at + 3).cap };
    });
    assert.deepEqual(said[0].cap, said[1].cap, `season ${seed}`);
    assert.deepEqual(said[0].table, said[1].table, `season ${seed}`);
    assert.notDeepEqual(said[0].ann, said[1].ann, "the two are the same, so this proves nothing");
  }
});

test("before the first episode there's the money and nobody; somebody who only watches has no turn; and no other game has any of this", () => {
  const season = madeUp(77), s = begun(season);
  const v = read(s, "you", 1);
  assert.deepEqual([v.cap.next, v.cap.turn.first, v.cap.turn.need, v.cap.turn.money], [null, true, 3, 100]);
  assert.deepEqual(v.cap.prices.eps, [2]);
  let g = R.begin(0, BOTS);
  const r = dice(3);
  for (let n = 2; n <= 4; n++) g = night(season, s, g, n, r);
  const on = read(s, null, 4);
  assert.deepEqual([on.cap.me, on.cap.start, on.cap.turn, on.cap.next], [null, null, null, null]);
  assert.match(W.gapWords(W.standing(on.table, 4, 4), (id) => id), /^.+ (are level|leads by \d+)$/);
  for (const budget of [{ total: 100 }, null]) {
    const spec = SPEC();
    if (budget) spec.get.budget = budget;
    else delete spec.get.budget;
    const other = league(season, spec);
    air(other, season, 1);
    assert.ok(!("cap" in read(other, "you", null)), budget ? "a budget at today's prices keeps its own page" : "no budget");
  }
});

test("its words", () => {
  assert.equal(W.ruleWords({ each: 3, total: 100, changes: 1 }), "Three people for $100. Change one each episode.");
  assert.equal(W.ruleWords({ each: 4, total: 120, changes: 2 }, true), "Four teams for $120. Change two each episode.");
  assert.equal(W.ruleWords({ each: 3, total: 100, changes: 0 }), "Three people for $100.");
  const at = (...l) => W.standing(l.map(([playerId, total]) => ({ playerId, total, you: playerId === "You", weeks: [] })), null, 1), gap = (...l) => W.gapWords(at(...l), (id) => id);
  assert.equal(gap(["You", 12], ["Kim", 9]), "You lead by 3");
  assert.equal(gap(["You", 9], ["Kim", 12]), "Kim leads you by 3");
  assert.equal(gap(["You", 9], ["Kim", 9]), "Level with Kim");
  assert.equal(gap(["You", 1.5], ["A", 9], ["B", 9], ["C", 2]), "4th, 7.5 behind A and B");
  assert.equal(gap(["You", 9], ["Kim", 12], ["Dev", 12]), "Kim and Dev lead you by 3");
  assert.equal(gap(["Kim", 12], ["Dev", 9]), "Kim leads by 3");
  assert.equal(gap(["Kim", 9], ["Dev", 9]), "Kim and Dev are level");
  assert.equal(gap(["You", 9]), null);
  assert.equal(W.wonWords(at(["You", 20], ["Kim", 2]), (id) => id), "You won by 18");
  assert.equal(W.wonWords(at(["You", 20], ["Kim", 20], ["Dev", 1]), (id) => id), "You and Kim tied");
  // As much of what it was for as fits under a face: never a fourth line.
  assert.deepEqual(W.whyWords([]), ["A quiet night"]);
  assert.deepEqual(W.whyWords(["Won a reward", "Got no votes", "Voted right"]), ["Won a reward", "Got no votes"]);
  assert.deepEqual(W.whyWords(["Had an idol used against them", "Got no votes"]), ["Had an idol used against them"]);
});
