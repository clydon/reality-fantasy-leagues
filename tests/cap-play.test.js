// The salary cap somebody can play (src/new/dev/cap-play/rules.ts), over the drawing's one kept season: $100 always adds up, what you paid is what somebody costs
// you till they're changed or gone, one change an episode and however many went home besides, a computer never reads ahead, and 300 seasons never leave anybody with
// nobody to pick, with two or three of theirs home at once and with fewer than three people left.
/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const R = jiti("../src/new/dev/cap-play/rules.ts");
const W = jiti("../src/new/dev/cap-play/words.ts");
const S = require("../src/new/dev/money-lab/season.json");
const BOTS = ["kim", "dev", "lou", "bea", "gus", "ivy", "nell", "otis", "pam", "roy", "zoe"];
const dice = (a) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const ids = (l) => l.map((h) => h.id);
const can = (s, g) => { const shop = R.shop(s, g); return [...shop.offer.keys()].filter(shop.can); };
const legal = (s, g, team, why) => {
  assert.ok(R.left(team) >= 0 && team.every((h) => h.paid >= 1), `${why}: ${team.map((h) => h.paid)}`);
  assert.equal(new Set(ids(team)).size, team.length);
  assert.ok(team.every((h) => R.isIn(R.person(s, h.id), g.next - 1)), "played after going home");
};
/** Every open place filled by somebody with no idea, and now and then one of theirs changed. */
function turn(s, g, r, change = 0.5) {
  const pick = () => {
    while (R.shop(s, g).need) {
      const l = can(s, g);
      assert.ok(l.length, `${g.seed}: nobody to pick for Episode ${g.next} with $${R.shop(s, g).money} and ${R.shop(s, g).need} to get`);
      const was = g;
      g = R.buy(s, g, l[Math.floor(r() * l.length)]);
      assert.equal(g.teams.you.length, was.teams.you.length + 1);
    }
  };
  // (Before the places are filled one time, after them the next.)
  const swap = () => { const l = R.since(g).filter((h) => R.canTakeOut(s, g, h.id)); if (l.length) g = R.takeOut(s, g, l[Math.floor(r() * l.length)].id); };
  const first = r() < 0.5;
  if (first && r() < change) swap();
  pick();
  if (!first && r() < change) { swap(); pick(); }
  return g;
}
function season(seed, { s = S, people = 3, from, change, each = () => {} } = {}) {
  const r = dice(seed * 7919);
  let g = R.begin(seed, BOTS.slice(0, people - 1), from);
  while (!R.over(s, g)) {
    const arrived = g;
    g = turn(s, g, r, change);
    const set = g;
    g = R.play(s, g);
    each(arrived, set, g);
  }
  return g;
}
/** The season with these home in that episode too. */
const home = (n, who) => ({ ...S, cast: S.cast.map((c) => (who.includes(c.id) ? { ...c, out: n } : c)) });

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

test("300 seasons, and some with 2, 6 and 12 playing and from the first episode: never nobody to pick, never over $100, and the totals are the nights", () => {
  const runs = [[3, 2, 300], [2, 2, 40], [6, 2, 20], [12, 2, 6], [3, 1, 40]];
  for (const [people, from, n] of runs)
    for (let seed = 1; seed <= n; seed++) {
      const g = season(seed, {
        people,
        from,
        each: (arrived, set, now) => {
          const k = now.nights.at(-1);
          assert.equal(k.n, arrived.next);
          assert.equal(now.who.length, people);
          for (const who of now.who) {
            assert.equal(k.of[who].length, 3);
            legal(S, arrived, k.of[who], `${seed} ${who} ${k.n}`);
            assert.equal(R.nightTotal(k, who), k.of[who].reduce((t, x) => t + x.points, 0));
          }
        },
      });
      assert.equal(g.nights.length, S.episodes - from + 1);
      for (const who of g.who) {
        assert.equal(R.total(g, who), g.nights.reduce((t, k) => t + R.nightTotal(k, who), 0));
        assert.equal(R.total(g, who), R.bought(g).filter((b) => b.who === who).reduce((t, b) => t + b.made, 0), "what everybody's buys made is the same total");
      }
      const st = R.standing(g);
      assert.equal(st.length, people);
      for (const x of st) assert.equal(x.place, 1 + g.who.filter((w) => R.total(g, w) > x.total).length);
      assert.ok(R.bestBuy(g) && R.bestBuy(g, "you").who === "you");
    }
});

test("what you paid is what they cost you till they go, and it comes back whole: an episode only ever takes out whoever went home", () => {
  let came = 0;
  for (let seed = 1; seed <= 100; seed++)
    season(seed, {
      each: (arrived, set, now) => {
        if (R.over(S, now)) return;
        const gone = R.goneHome(S, now), mine = set.teams.you;
        came += gone.length;
        assert.deepEqual(now.teams.you, mine.filter((h) => R.isIn(R.person(S, h.id), now.next - 1)));
        assert.equal(R.left(now.teams.you), R.left(mine) + gone.reduce((t, x) => t + x.paid, 0));
      },
    });
  assert.ok(came > 100, `${came}`);
});

test("one change an episode, for you and for a computer, and whoever went home is besides", () => {
  let both = 0;
  for (let seed = 1; seed <= 100; seed++)
    season(seed, {
      people: 4,
      change: 1,
      each: (arrived, set, now) => {
        if (!arrived.nights.length) return;
        for (const who of now.who) {
          const had = arrived.teams[who], out = had.filter((h) => !ids(now.nights.at(-1).of[who]).includes(h.id));
          assert.ok(out.length <= 1, `${who} changed ${out.length}`);
          for (const h of had.filter((x) => !out.includes(x))) assert.deepEqual(now.nights.at(-1).of[who].filter((l) => l.id === h.id).map((l) => [l.paid, l.from]), [[h.paid, h.from]], "a price moved on somebody you have");
          if (out.length && had.length < 3) both++;
        }
        if (R.changed(set).length) for (const h of R.since(set)) assert.equal(R.takeOut(S, set, h.id), set, "a second change");
      },
    });
  assert.ok(both > 20, `${both}`);
});

test("a change is two taps: their money's back at once, today's price for somebody new, and whoever's out isn't for sale till Back", () => {
  let tried = 0;
  for (let seed = 1; seed <= 40; seed++)
    season(seed, {
      each: (arrived, set, now) => {
        if (R.over(S, now) || now.teams.you.length < 3) return;
        const p = R.prices(S, now.next - 1);
        for (const h of now.teams.you) {
          const g = R.takeOut(S, now, h.id), shop = R.shop(S, g);
          assert.deepEqual([shop.money, shop.need], [R.left(now.teams.you) + h.paid, 1]);
          assert.ok(!shop.offer.has(h.id));
          const fits = [...p].filter(([id, cost]) => !ids(now.teams.you).includes(id) && cost <= shop.money);
          if (fits.length) assert.deepEqual(new Map([...shop.offer].filter(([id]) => shop.can(id))), new Map(fits));
          else assert.ok(can(S, g).every((id) => shop.offer.get(id) === shop.money), "the cheapest comes for what there is");
          assert.ok(can(S, g).length);
          assert.deepEqual(R.back(g).teams.you, now.teams.you);
          tried++;
        }
      },
    });
  assert.ok(tried > 200, `${tried}`);
});

test("two home at once, and all three: every place is open, whoever's picked first leaves somebody for the rest, and the change is still there", () => {
  for (const count of [2, 3])
    for (let seed = 1; seed <= 60; seed++) {
      const r = dice(seed);
      let g = turn(S, R.begin(seed, BOTS.slice(0, 2)), r);
      const more = 1 + Math.floor(r() * 6);
      for (let i = 0; i < more; i++) g = turn(S, R.play(S, g), r);
      const n = g.next, out = g.teams.you.slice(0, count), s = home(n, ids(out)), left = g.teams.you.slice(count).filter((h) => R.isIn(R.person(s, h.id), n));
      const now = R.play(s, g), shop = R.shop(s, now);
      assert.ok(R.goneHome(s, now).length >= count);
      assert.deepEqual(now.teams.you, left);
      assert.deepEqual([shop.need, shop.money], [3 - left.length, 100 - left.reduce((t, h) => t + h.paid, 0)]);
      // Whoever's first, and whoever's next.
      const all = (at) => {
        if (!R.shop(s, at).need) return legal(s, at, at.teams.you, `${seed}`);
        const l = can(s, at);
        assert.ok(l.length, `${seed}: nobody for the next place`);
        for (const id of seed % 10 ? [l[0], l.at(-1), l[Math.floor(r() * l.length)]] : l) all(R.buy(s, at, id));
      };
      all(now);
      const filled = R.fill(s, now);
      assert.equal(filled.teams.you.length, 3);
      assert.deepEqual(R.back(filled).teams.you, left, "filled in one tap, and undone in one");
      for (const h of left) {
        assert.ok(R.canTakeOut(s, now, h.id) && R.canTakeOut(s, filled, h.id), "the change went with them");
        all(R.takeOut(s, now, h.id));
      }
      for (const w of ["kim", "dev"]) assert.equal(R.play(s, filled).nights.at(-1).of[w].length, 3);
    }
});

test("with two people left it's the two of them, and with one it's the one: no place is open for somebody who isn't there", () => {
  const order = [...S.cast].sort((a, b) => a.out - b.out);
  // (Down to two before the last episode but one, to one before the last.)
  const late = new Map(order.map((c, i) => [c.id, i < order.length - 2 ? Math.min(c.out, S.episodes - 2) : i < order.length - 1 ? S.episodes - 1 : S.episodes]));
  const s = { ...S, cast: S.cast.map((c) => ({ ...c, out: late.get(c.id) })) };
  const g = season(3, { s, people: 6, each: (arrived, set, now) => now.who.forEach((w) => legal(s, arrived, now.nights.at(-1).of[w], `${w} ${arrived.next}`)) });
  assert.deepEqual(g.nights.slice(-3).map((k) => g.who.map((w) => k.of[w].length)), [3, 2, 1].map((n) => g.who.map(() => n)));
  const two = { ...g, next: S.episodes - 1, teams: { ...g.teams, you: [] }, undo: [] };
  assert.equal(R.shop(s, two).need, 2);
  const both = R.fill(s, two);
  assert.ok(R.ready(s, both));
  assert.equal(R.canChange(s, { ...both, undo: [] }), false, "nobody to change them for");
});

test("Pick for me is the dearest that fits, each leaving enough for the rest", () => {
  const g = R.fill(S, R.begin(1, ["kim"])), p = R.prices(S, 1);
  assert.equal(g.teams.you.length, 3);
  assert.equal(g.teams.you[0].paid, Math.max(...p.values()));
  assert.equal(R.fill(S, g), g);
});

test("a computer never reads ahead: with everything still to come changed, it picks the same people; and it isn't the same twice", () => {
  const teams = new Set();
  for (let next = 2; next <= S.episodes; next++) {
    const other = { ...S, cast: S.cast.map((c, i) => ({ ...c, out: c.out !== null && c.out >= next ? next + ((c.out + i) % 5) : c.out, points: c.points.map((x, e) => (e >= next - 1 ? 40 - x * i : x)), why: c.why.map(() => []) })) };
    const left = [...R.prices(S, next - 1)].sort((a, b) => a[1] - b[1]).slice(0, 2).map(([id, paid]) => ({ id, paid, from: 2 }));
    for (const team of [[], left])
      for (const [i, who] of BOTS.slice(0, 4).entries())
        for (let seed = 1; seed <= 6; seed++) {
          const a = R.botTeam(S, team, next, who, i, seed);
          assert.deepEqual(a, R.botTeam(other, team, next, who, i, seed));
          if (next === 2 && !team.length) teams.add(ids(a).sort().join());
        }
  }
  assert.ok(teams.size > 8, `${teams.size} first teams`);
});

test("Back undoes the last thing done, one at a time, and never an episode", () => {
  let g = R.begin(5, ["kim", "dev"]);
  const steps = [g];
  for (let i = 0; i < 3; i++) steps.push((g = R.buy(S, g, can(S, g).at(-1))));
  g = R.takeOut(S, g, g.teams.you[1].id);
  assert.equal(g.teams.you.length, 2, "anybody just picked can be taken out again");
  for (const x of steps.reverse()) {
    g = R.back(g);
    assert.deepEqual(g.teams.you, x.teams.you);
  }
  assert.equal(R.back(g), g);
  const done = R.play(S, steps[0]);
  assert.equal(done.nights.length, 1);
  assert.equal(R.back(done), done);
  assert.equal(R.play(S, g), g, "nothing's played with a place open");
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
