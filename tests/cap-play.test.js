// The salary cap somebody can play (src/new/dev/cap-play/rules.ts), over the drawing's one kept season: the money is always $100, what's paid comes back, double
// is counted once, a computer never reads ahead, both ways end in three totals that add up, and 300 seasons each way never leave anybody with nobody to buy.
/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const R = jiti("../src/new/dev/cap-play/rules.ts");
const W = jiti("../src/new/dev/cap-play/words.ts");
const S = require("../src/new/dev/money-lab/season.json");
const WAYS = ["keep", "fresh"];
const dice = (a) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
/** A season played by somebody with no idea, `each` told everything on the way. */
function season(way, seed, { from, each = () => {}, pick } = {}) {
  const r = dice(seed * 7919);
  let g = R.begin(way, seed, from);
  while (!R.over(S, g)) {
    for (;;) {
      const shop = R.shopOf(S, g.sides.you, g.next);
      if (!shop.need) break;
      const can = [...shop.offer.keys()].filter(shop.can);
      assert.ok(can.length, `${way} ${seed}: nobody to buy for Episode ${g.next} with $${shop.money} and ${shop.need} to get`);
      const was = g;
      g = R.buy(S, g, pick ? pick(can, shop) : can[Math.floor(r() * can.length)]);
      assert.notEqual(g, was);
      if (r() < 0.15 && R.canPutBack(g, g.sides.you.team.at(-1).id)) g = R.putBack(g, g.sides.you.team.at(-1).id);
    }
    if (r() < 0.5) g = R.double(g, g.sides.you.team[Math.floor(r() * g.sides.you.team.length)].id);
    const before = g;
    g = R.play(S, g);
    each(before, g);
  }
  return g;
}

test("what somebody costs is the app's own rule: with four each, every price it kept for this season", () => {
  for (let n = 0; n < S.episodes; n++) {
    const p = R.prices(S, n, 4);
    for (const c of S.cast) assert.equal(p.get(c.id) ?? 0, c.cost[n], `${c.name} after ${n}`);
  }
  assert.deepEqual([...new Set(R.prices(S, 0).values())], [33]);
  for (let n = 1; n < S.episodes; n++) {
    const p = [...R.prices(S, n).values()];
    assert.ok(Math.max(...p) <= 65 && Math.min(...p) >= 1);
  }
});

test("300 seasons each way, from the second episode and from the first: nobody ever can't buy, the bar's always $100, and the totals add up", () => {
  for (const way of WAYS)
    for (const from of [2, 1])
      for (let seed = 1; seed <= (from === 2 ? 300 : 60); seed++) {
        const g = season(way, seed, {
          from,
          each: (was, now) => {
            const k = now.nights.at(-1);
            assert.equal(k.n, was.next);
            for (const who of R.WHO) {
              const l = k.of[who];
              assert.equal(l.length, 3);
              assert.equal(new Set(l.map((x) => x.id)).size, 3);
              assert.equal(R.spent(l) + R.left(l), 100);
              assert.ok(R.left(l) >= 0 && l.every((x) => x.paid >= 1), `${way} ${seed} ${who} ${k.n}: ${l.map((x) => x.paid)}`);
              assert.equal(l.filter((x) => x.twice).length, 1);
              assert.ok(l.every((x) => R.isIn(R.person(S, x.id), k.n - 1)), "played after going home");
              assert.equal(R.nightTotal(k, who), l.reduce((t, x) => t + x.points, 0) + l.find((x) => x.twice).points);
            }
          },
        });
        assert.equal(g.nights.length, S.episodes - from + 1);
        for (const who of R.WHO) {
          assert.equal(R.total(g, who), g.nights.reduce((t, k) => t + R.nightTotal(k, who), 0));
          assert.equal(R.total(g, who), R.bought(g).filter((b) => b.who === who).reduce((t, b) => t + b.made, 0), "what everybody's buys made is the same total");
        }
        assert.deepEqual(R.standing(g).map((x) => x.total), R.WHO.map((w) => R.total(g, w)).sort((a, b) => b - a));
        assert.ok(R.bestBuy(g));
      }
});

test("keeping a team: what comes back is what was paid, whoever's left stays at what they cost, and nobody's swapped", () => {
  let came = 0;
  for (let seed = 1; seed <= 60; seed++)
    season("keep", seed, {
      each: (was, now) => {
        if (R.over(S, now)) return;
        const gone = R.goneHome(S, now);
        came += gone.length;
        const mine = was.sides.you.team, left = now.sides.you.team;
        assert.deepEqual(left, mine.filter((h) => !gone.some((x) => x.id === h.id)));
        assert.equal(R.left(left), R.left(mine) + gone.reduce((t, x) => t + mine.find((h) => h.id === x.id).paid, 0));
        for (const h of left) assert.equal(R.putBack(now, h.id), now, "somebody who's played can't be put back");
      },
    });
  assert.ok(came > 50);
});

test("a new team every episode: $100 again, and your last three are in as far as they still fit, at the new prices", () => {
  for (let seed = 1; seed <= 60; seed++)
    season("fresh", seed, {
      each: (was, now) => {
        if (R.over(S, now)) return;
        const p = R.prices(S, now.next - 1), team = now.sides.you.team;
        for (const h of team) assert.deepEqual([h.paid, h.from], [p.get(h.id), now.next]);
        assert.ok(team.every((h) => was.sides.you.team.some((x) => x.id === h.id)) && R.left(team) >= 0);
        const all = was.sides.you.team.filter((h) => R.isIn(R.person(S, h.id), now.next - 1));
        if (all.reduce((t, h) => t + p.get(h.id), 0) <= 100 && all.length === 3) assert.equal(team.length, 3);
      },
    });
});

test("a computer never reads ahead: with everything still to come changed, it buys the same people; and it isn't the same twice", () => {
  const sides = new Set();
  for (let next = 2; next <= S.episodes; next++) {
    const other = { ...S, cast: S.cast.map((c, i) => ({ ...c, out: c.out !== null && c.out >= next ? next + ((c.out + i) % 5) : c.out, points: c.points.map((x, e) => (e >= next - 1 ? 40 - x * i : x)), why: c.why.map(() => []) })) };
    for (const who of ["kim", "dev"])
      for (const way of WAYS)
        for (let seed = 1; seed <= 8; seed++) {
          const a = R.botSide(S, { team: [], double: null }, next, way, who, seed);
          assert.deepEqual(a, R.botSide(other, { team: [], double: null }, next, way, who, seed));
          if (next === 2) sides.add(a.team.map((h) => h.id).sort().join());
        }
  }
  assert.ok(sides.size > 8, `${sides.size} first teams`);
});

test("Back undoes the last thing done, one at a time, and never an episode", () => {
  let g = R.begin("keep", 5);
  const steps = [g];
  for (let i = 0; i < 3; i++) {
    const shop = R.shopOf(S, g.sides.you, g.next);
    g = R.buy(S, g, [...shop.offer.keys()].filter(shop.can).at(-1));
    steps.push(g);
  }
  assert.equal(g.sides.you.double, g.sides.you.team[0].id, "the first one counts double till somebody else is tapped");
  g = R.double(g, g.sides.you.team[2].id);
  for (const x of steps.reverse()) {
    g = R.back(g);
    assert.deepEqual(g.sides.you, x.sides.you);
  }
  assert.equal(R.back(g), g);
  const done = R.play(S, steps[0]);
  assert.equal(done.nights.length, 1);
  assert.equal(R.back(done), done);
});

test("the way out of a dead end: where the cheapest there are cost more than there is, they cost a share of it, and nobody else changes", () => {
  const all = new Map([["a", 65], ["b", 40], ["c", 12], ["d", 12]]);
  assert.deepEqual([...R.offers(all, [], 1, 1)], [["a", 65], ["b", 40], ["c", 1], ["d", 1]]);
  assert.deepEqual([...R.offers(all, [], 20, 2)], [["a", 65], ["b", 40], ["c", 10], ["d", 10]]);
  assert.deepEqual(R.offers(all, ["d"], 12, 1).get("c"), 12);
  assert.equal(R.affords(R.offers(all, [], 24, 2), "b", 24, 2), false);
});

test("everything that scored this season has a few words of its own", () => {
  const all = new Set(S.cast.flatMap((c) => c.why.flat().map(([w]) => w)));
  for (const w of all) assert.ok(w === "Each jury vote received" || W.KNOWN.includes(w), w);
});
