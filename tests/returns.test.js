// Somebody who leaves and comes back (docs/PLAN-returns.md): on a made-up season (tests/fixtures/scoring-shapes.js's, its exits its
// own) where one comes back and wins, one comes back and goes, one is back and gone the same night, and one goes and is back the same
// night. Every kind of game there plays it. What's held here: a copy at somebody's mark is the season as it stood there, to the byte,
// with nothing that says who'll be back; the same results in any order, taken back and put in again, are the same season; and a
// result that can't be right (a second exit, a return with no exit) goes in nowhere. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const F = require("./fixtures/scoring-shapes.js");
const { isReturn, stintsOf, outOfTurn } = require("../src/lib/game/stints.js");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { gameView } = jiti("../src/lib/game/game-view.ts");
const { episodesSeen, revealIn } = jiti("../src/lib/game/episode-view.ts");
const { castStats, seasonFacts } = jiti("../src/lib/game/cast-stats.ts");
const { castWeeks } = jiti("../src/lib/game/week-view.ts");
const { applyDecision, inTurn, lift, orderPlacementsByEpisode, putBack, undoDetail } = jiti("../src/lib/game/decision-apply.ts");

const { S, G, T } = F.engine();
const V = "Voted Out", FT = "Lost Final Tribal (Jury Vote)", WON = "Sole Survivor";
// c3 goes in 2, is back in 4 and wins; c13 goes in 1, is back in 6 and goes in 7; c6 goes in 4 and is back and gone again in 5; c9 goes in
// 4 and is back the same night, and goes in 6.
const EXITS = {
  1: [["c13", V]],
  2: [["c3", V]],
  3: [],
  4: [["c6", V], ["c9", V]],
  5: [["c10", V], ["c6", V]],
  6: [["c11", V], ["c9", V], ["c8", V]],
  7: [["c14", V], ["c13", V], ["c12", V], ["c1", V], ["c7", V], ["c5", V], ["c4", V], ["c2", V], ["c0", FT, 2], ["c3", WON, 5]],
};
const BACK = { 4: ["c3", "c9"], 5: ["c6"], 6: ["c13"] };
// bo replaced c3 after Episode 2 (c12 in), and cy never replaced c6.
const MOVES = [{ type: "replenish", playerId: "bo", episode: 2, droppedCastawayId: "c3", addedCastawayId: "c12", prev: { added: { acquiredVia: null }, dropped: { replenishClaimed: false, formerOwnerId: null, departedVia: null } } }];
const upTo = (by, k) => Object.fromEntries(Object.entries(by).map(([n, v]) => [n, Number(n) <= k ? v : []]));
const shape = (name) => F.shapes(G).find(([n]) => n === name);
/** The season as a shape's game, its results through episode k only (`k` left out: all of it). */
const play = ([, spec, own, o = {}], k = 7) => {
  const s = F.league(S, G, T, spec, own, { ...o, exits: upTo(EXITS, k), back: upTo(BACK, k), ...(own === "exclusive" && !o.moves && !o.market && spec.extras?.waivers === undefined ? { moves: MOVES } : {}) });
  // What's ahead has something in it, so a copy at k is cut there either way.
  for (const ep of s.episodes) if (ep.number > k) Object.assign(ep, { noExit: true, scoringEvents: [] });
  // (The fixture writes its moves by hand: the loss replaced says so, while it's the one they're out by.)
  const out = S.StintLogic.at(s);
  for (const c of s.castaways) c.replenishClaimed = s.midSeason.log.some((tx) => tx.type === "replenish" && tx.droppedCastawayId === c.id && out.exit(c)?.episode <= tx.episode);
  return s;
};
const outlast = () => play(shape("outlast"));
const who = (s, id) => s.castaways.find((c) => c.id === id);
const order = (s, k) => {
  const at = S.StintLogic.at(s);
  return s.castaways.map((c) => [c.id, at.place(c, k)]).filter(([, p]) => p !== null).sort((a, b) => a[1] - b[1]).map(([id]) => id);
};

test("a result says somebody's back only by the moment a rulebook builds for it", () => {
  for (const t of ["wayBackCameBack", "edgeCameBack", "t2CameBack"]) assert.equal(isReturn(t), true, t);
  for (const t of ["CameBack", "cameBack", "journeysCameBackWithAdvantage", "wayBackSentHomeAgain", "", null, undefined]) assert.equal(isReturn(t), false, String(t));
});

test("one person's nights read into stints, and what can't be right is a doubt", () => {
  const read = (nights) => { const { stints, doubts } = stintsOf(nights); return [stints.map((s) => [s.from, s.out]), doubts.map((d) => `${d.n} ${d.what}`)]; };
  assert.deepEqual(read([]), [[[null, null]], []]);
  assert.deepEqual(read([{ n: 3, out: "v" }]), [[[null, 3]], []]);
  assert.deepEqual(read([{ n: 3, out: "v" }, { n: 6, back: true }]), [[[null, 3], [6, null]], []]);
  assert.deepEqual(read([{ n: 3, out: "v" }, { n: 6, back: true, out: "v" }]), [[[null, 3], [6, 6]], []], "back, and gone the same night");
  assert.deepEqual(read([{ n: 3, back: true, out: "v" }, { n: 6, out: "v" }]), [[[null, 3], [3, 6]], []], "gone, and back the same night");
  assert.deepEqual(read([{ n: 3, out: "v" }, { n: 6, out: "v" }]), [[[null, 3]], ["6 exit"]], "a second exit with nothing between");
  assert.deepEqual(read([{ n: 3, back: true }, { n: 6, out: "v" }]), [[[null, 6]], ["3 return"]], "back without having left");
});

test("how each of them stands at the end, and at every episode's", () => {
  const s = outlast(), at = S.StintLogic.at(s);
  const outs = (id) => [1, 2, 3, 4, 5, 6, 7].map((k) => (at.gone(who(s, id), k) ? "x" : "·")).join("");
  assert.equal(outs("c3"), "·xx···x");
  assert.equal(outs("c13"), "xxxxx·x");
  assert.equal(outs("c6"), "···xxxx", "back and gone the same night: out at its end");
  assert.equal(outs("c9"), "·····xx", "gone and back the same night: in at its end");
  assert.equal(outs("c0"), "······x");
  assert.equal(S.seasonWinner(s)?.id, "c3", "they came back, and they won");
  assert.equal(S.seasonEnded(s), true);
  assert.deepEqual(who(s, "c3").stints, [{ from: null, out: "e2", method: V }, { from: "e4", out: "e7", method: WON }]);
  assert.equal("stints" in who(s, "c0"), false, "nobody else has any");
  // In the night they're back in, they were in it; whoever's going into it hasn't seen that.
  assert.deepEqual([at.goneBefore(who(s, "c3"), 4), at.backIn(who(s, "c3"), 4), at.playedIn(who(s, "c3"), 4), at.playedIn(who(s, "c3"), 3)], [true, true, true, false]);
  assert.deepEqual([at.leftIn(who(s, "c6"), 4)?.method, at.leftIn(who(s, "c6"), 5)?.method, at.leftIn(who(s, "c6"), 6)], [V, V, null]);
});

test("a place is the last exit's, and whoever went between moves up from the night they're back, never before", () => {
  const s = outlast();
  assert.deepEqual(order(s, 3), ["c13", "c3"]);
  assert.deepEqual(order(s, 4), ["c13", "c6"], "c3 is back, and c9 went and came back");
  assert.deepEqual(order(s, 5), ["c13", "c10", "c6"]);
  assert.deepEqual(order(s, 6), ["c10", "c6", "c11", "c9", "c8"], "c13, the first out, is back");
  assert.deepEqual(order(s, 7).slice(-2), ["c0", "c3"]);
  assert.deepEqual(s.castaways.map((c) => c.placementOrder).sort((a, b) => a - b), Array.from({ length: 15 }, (_, i) => i + 1), "one place each, none twice");
});

test("a copy at somebody's mark is the season as it stood there: every game, every mark, to the byte", () => {
  for (const sh of F.shapes(G)) {
    const whole = play(sh);
    for (let k = 0; k <= 7; k++) {
      const then = play(sh, k);
      for (const seat of [null, "bo"]) {
        const view = (s) => S.GhostLogic.viewFor(JSON.parse(JSON.stringify(s)), seat, k);
        const [a, b] = [view(whole), view(then)];
        assert.deepEqual(a.castaways, b.castaways, `${sh[0]}@${k}: everyone as they were`);
        assert.doesNotMatch(JSON.stringify(a.episodes.filter((e) => e.number > k)), /"returns"/, `${sh[0]}@${k}: nothing ahead says somebody's back`);
        if (k < 4) assert.doesNotMatch(JSON.stringify(a), /stints/, `${sh[0]}@${k}: nobody has been back yet`);
        assert.equal(F.readOf(S, a, sh[3], seat), F.readOf(S, b, sh[3], seat), `${sh[0]}@${k}: every score as it stood`);
      }
    }
  }
});

test("an Outlast's weeks add up to what each of them is worth, the nights between and all", () => {
  for (const name of ["outlast", "outlast-shared", "outlast-reverse"]) {
    const s = play(shape(name));
    for (let k = 1; k <= 7; k++) {
      const v = S.SpoilerLogic.viewThrough(s, k), w = castWeeks(v);
      for (const c of v.castaways) assert.equal(w.points[c.id].reduce((t, p) => t + p, 0), S.EliminationOrderScoringStrategy.castawayPoints(v, c), `${name}@${k} ${c.id}`);
    }
  }
});

test("two people at two marks: every read of the one behind says nothing of who's back", () => {
  // The same season as it is, and one that parts from it after Episode 3, where nobody's ever back: at 3 nobody can tell them apart.
  const NOBODY = { exits: { ...EXITS, 4: [["c6", V], ["c9", V]], 5: [["c10", V]], 6: [["c11", V], ["c8", V]] }, back: {} };
  const ref = { leagueId: "g", name: "The game", gameType: "", gameName: "Game", yourRole: null };
  const own = { now: Date.parse("2026-12-24T12:00:00Z") };
  for (const name of ["outlast", "outlast-shared", "outlast-reverse", "outlast-cut", "lineup", "best-ball", "best-ball-shared", "group-slots", "market", "matchups", "pool", "pool-second", "pool-cycle"]) {
    const sh = shape(name);
    if (!sh) continue;
    const [, spec, holds, o = {}] = sh;
    const here = play(sh);
    const there = F.league(S, G, T, spec, holds, { ...o, ...NOBODY, ...(holds === "exclusive" && !o.moves && !o.market ? { moves: MOVES } : {}) });
    const reads = (s, seat, k) => {
      const view = S.GhostLogic.viewFor(JSON.parse(JSON.stringify(s)), seat, k);
      return JSON.stringify({
        game: gameView(ref, JSON.parse(JSON.stringify(s)), seat, k, () => null, undefined, own),
        episodes: episodesSeen(ref, JSON.parse(JSON.stringify(s)), seat, k),
        reveals: [1, 2, 3].map((n) => revealIn(ref, JSON.parse(JSON.stringify(s)), seat, n, () => null)),
        stats: castStats(view, { seen: k, book: null }),
        weeks: castWeeks(view),
        free: S.availableFor(view, seat).map((c) => c.id),
      });
    };
    assert.equal(reads(here, "bo", 3), reads(there, "bo", 3), `${name}: bo, on 3, reads the same either way`);
    const ann = S.GhostLogic.viewFor(here, "ann", 5);
    assert.equal(who(ann, "c3").status, "active", `${name}: ann, on 5, has c3 back`);
    assert.equal(who(S.GhostLogic.viewFor(here, "bo", 3), "c3").status, "eliminated", `${name}: bo, on 3, hasn't`);
  }
});

// ---- the results themselves, applied and taken back ----
const NAMES = Object.fromEntries(Array.from({ length: 15 }, (_, i) => [`c${i}`, `C${i}`]));
const row = (n, kind, id, more) => ({ episode_number: n, post_merge: false, kind, castaway_name: NAMES[id], method: "", event_type: "", jury_votes: null, units: null, applied: null, ...more });
const RESULTS = Object.keys(EXITS).flatMap((k) => [
  ...EXITS[k].map(([id, method, votes]) => row(Number(k), "elimination", id, { method, jury_votes: votes ?? null })),
  ...(BACK[k] ?? []).map((id) => row(Number(k), "event", id, { event_type: "wayBackCameBack" })),
]);
const CAST = Object.values(NAMES).map((name, i) => ({ id: `row${i}`, name, tribeName: null, photoUrl: null }));
/** Everyone as they stand, by name and episode, whatever the ids. */
const standing = (s) => {
  const n = new Map(s.episodes.map((e) => [e.id, e.number]));
  return s.castaways.map((c) => [c.name, c.status, n.get(c.exitEpisodeId) ?? null, c.exitMethod ?? null, c.placementOrder ?? null, (c.stints ?? []).map((x) => [n.get(x.from) ?? null, n.get(x.out) ?? null, x.method])]);
};
const fresh = (rows, seen = 7) => seasonFacts({ settings: {}, cast: CAST, withTribes: false, decisions: rows, seen });

test("a season's results applied in turn are the same season, in whatever order they came", () => {
  const s = outlast();
  assert.deepEqual(standing(fresh(RESULTS)), standing(s));
  assert.deepEqual(standing(fresh([...RESULTS].reverse())).map((x) => [x[0], x[1], x[2], x[5]]), standing(s).map((x) => [x[0], x[1], x[2], x[5]]), "(a night's exits keep the order they came in)");
  for (let k = 0; k <= 7; k++) assert.deepEqual(standing(fresh(RESULTS, k)), standing(S.SpoilerLogic.viewThrough(s, k)), `through ${k}: the season then is the copy cut there`);
  const turns = inTurn(RESULTS).filter((d) => d.episode_number === 4 || d.episode_number === 5).map((d) => `${d.episode_number} ${d.castaway_name} ${d.kind === "event" ? "back" : "out"}`);
  assert.deepEqual(turns, ["4 C3 back", "4 C6 out", "4 C9 out", "4 C9 back", "5 C6 back", "5 C10 out", "5 C6 out"]);
});

test("any one result taken back and put in again leaves the season as it was; taken back, it's the season without it", () => {
  for (const [i, gone] of RESULTS.entries()) {
    const s = fresh([]);
    const got = new Map();
    // As the season sync does it (season-decisions.ts): the person's other exits and returns lifted out, and put back in turn.
    const sync = (rows) => {
      const theirs = [...got.keys()].filter((d) => d !== gone && d.castaway_name === gone.castaway_name);
      const out = new Map(lift(s, theirs.map((d) => ({ ...got.get(d), d }))).map((x) => [x.detail.d, x]));
      for (const d of inTurn(rows)) {
        if (out.has(d) && !putBack(s, out.get(d))) got.delete(d);
        else if (!got.has(d)) { const { detail } = applyDecision(s, d, CAST); if (detail) got.set(d, detail); }
      }
      orderPlacementsByEpisode(s);
    };
    sync(RESULTS);
    assert.equal(got.size, RESULTS.length, "everything went in");
    undoDetail(s, got.get(gone));
    got.delete(gone);
    const without = RESULTS.filter((_, j) => j !== i);
    sync(without);
    assert.deepEqual(standing(s), standing(fresh(without)), `without ${gone.castaway_name}'s ${gone.kind} in ${gone.episode_number}`);
    sync(RESULTS);
    // (The night's own order is the order they came; the one put back came last.)
    const order = (x) => standing(x).map((y) => [y[0], y[1], y[2], y[3], y[5]]);
    assert.deepEqual(order(s), order(outlast()), "and back in");
  }
});

test("nothing is guessed: a second exit with no return, or a return with no exit, goes in nowhere", () => {
  const s = fresh([row(2, "elimination", "c3", { method: V })]);
  assert.match(applyDecision(s, row(5, "elimination", "c3", { method: V }), CAST).skip, /already eliminated/);
  assert.match(applyDecision(s, row(4, "event", "c0", { event_type: "wayBackCameBack" }), CAST).skip, /came back without having left/);
  assert.deepEqual([s.castaways.find((c) => c.name === "C3").exitEpisodeId, s.castaways.some((c) => c.stints), s.episodes.some((e) => e.returns)], [s.episodes.find((e) => e.number === 2).id, false, false]);
});

test("a season nobody comes back in keeps nothing of this", () => {
  for (const sh of F.shapes(G)) {
    const s = F.league(S, G, T, sh[1], sh[2], sh[3]);
    assert.doesNotMatch(JSON.stringify(s), /"stints"|"returns"/, sh[0]);
    const was = JSON.stringify(s);
    assert.equal(S.StintLogic.settle(s), false);
    orderPlacementsByEpisode(s);
    assert.equal(JSON.stringify(s), was, `${sh[0]}: nothing moved`);
  }
});

// ---- the five answers, game by game (docs/PLAN-returns.md, "To settle with the user first") ----
const ids = (list) => (list || []).map((c) => c.id ?? c);
const through = (s, k, seat = "bo") => S.GhostLogic.viewFor(JSON.parse(JSON.stringify(s)), seat, k);

test("a pool: a pick on them the night they went stays wrong; they can be picked from the episode after they're back", () => {
  const picks = { 2: { ann: ["c3"], bo: ["c0"] }, 3: { ann: ["c0"], bo: ["c1"] }, 4: { ann: ["c1"], bo: ["c9"] }, 5: { ann: ["c3"], bo: ["c2"] }, 6: { ann: ["c2"], bo: ["c3"] }, 7: { ann: ["c3"], bo: ["c0"] } };
  const [, spec] = shape("pool");
  const s = F.league(S, G, T, spec, null, { pick: true, exits: EXITS, back: BACK, picks });
  const right = (seat) => Object.fromEntries(S.PickEmLogic.history(s, seat).rows.map((r) => [r.episode, r.correct]));
  assert.deepEqual([2, 5, 7].map((n) => right("ann")[n]), [false, true, true], "c3 went in 2, and that pick is wrong for good; back in 4, they're safe in 5 and win in 7");
  assert.equal(right("bo")[4], false, "c9 went in 4 and was back before it ended: they went all the same");
  const free = (k) => ids(S.PickEmLogic.eligibility(through(s, k), s.episodes[k].id, "bo").available);
  assert.equal(free(3).includes("c3"), false, "on 3, c3 is gone: no pick for 4");
  assert.equal(free(4).includes("c3"), true, "on 4, c3 is back: a pick for 5");
});

test("a drafted person who comes back is still yours if you never replaced them; if you did, they're free to claim", () => {
  const s = outlast(), at = (k) => through(s, k, null);
  // cy never replaced c6: theirs all along. bo replaced c3 with c12: c12 stays bo's, and c3 is anybody's.
  const owners = (id, ks) => ks.map((k) => S.Core.ownersOf(at(k), id).join());
  assert.deepEqual(owners("c6", [3, 4, 5]), ["cy", "cy", "cy"]);
  assert.deepEqual(owners("c3", [1, 2, 4]), ["bo", "", ""]);
  assert.deepEqual(owners("c12", [2, 4]), ["bo", "bo"]);
  assert.deepEqual([3, 4, 6].map((k) => ids(S.availableFor(at(k), "ann", "replace")).includes("c3")), [false, true, true]);
});

test("a replacement is owed for each time they go, and never while they're in", () => {
  const [, spec, own] = shape("outlast");
  const s = play(["waivers", { ...spec, extras: { waivers: { ...G.fullSpec({ preset: "outlast" }).extras.waivers, replace: "always" } } }, own, { moves: MOVES }]);
  // (The season isn't over at any of these marks.)
  const lost = (k, pid) => [...S.WaiverLogic.replacementsOwed(through(s, k, null), pid, null).lossIds].sort();
  assert.deepEqual([4, 5, 6].map((k) => lost(k, "di")), [[], ["c10"], ["c10", "c11", "c9"]], "c9 went in 4 and was back the same night; gone in 6, they're owed for");
  assert.deepEqual([4, 5].map((k) => lost(k, "cy")), [["c6"], ["c6"]], "c6, gone in 4, was back and gone again in 5: one replacement, not two");
  assert.deepEqual(lost(6, "bo"), [], "bo's c3 is somebody else's to pick up");
});

test("an Outlast: worth what everyone still in is worth once they're back, and at the end where they finished", () => {
  const s = outlast();
  const worth = (k, id) => { const v = through(s, k, null); return S.EliminationOrderScoringStrategy.castawayPoints(v, who(v, id)); };
  assert.deepEqual([1, 2, 3, 4, 7].map((k) => worth(k, "c3")), [2, 2, 2, 3, 15], "2nd out while they're gone; back, as everyone in; and won");
  assert.equal(worth(4, "c3"), worth(4, "c0"), "back in 4: the same as somebody who never left");
  assert.equal(worth(5, "c6"), 3, "c6's place is their last exit's");
  assert.deepEqual([4, 5, 6].map((k) => worth(k, "c10")), [3, 2, 1], "c10 went after c13; c13 is back in 6, so c10 is the first out");
});

test("a lineup: not carried into the episode after they go, nor back into one by itself; a whole team counts them the night they're back", () => {
  const s = play(shape("lineup"));
  assert.deepEqual([3, 4, 5, 6].map((n) => S.ActiveRosterLogic.carriesInto(s, "c6", "cy", n)), [true, true, false, false]);
  const best = play(shape("best-ball"));
  assert.deepEqual([4, 5, 6].map((n) => S.ActiveRosterLogic.teamFor(best, best.episodes[n - 1], "cy").includes("c6")), [true, true, false]);
});

test("the first exit settles who goes first and the order they go; where they end settles who wins, who makes the final and who outlasts whom", () => {
  const facts = (k) => S.AnswerLogic.facts(through(outlast(), k, null));
  const once = (settle, more = {}) => ({ id: "q", ask: "?", answer: "person", points: 1, settle, asked: "once", closes: "start", pick: 1, ...more });
  const right = (q, k = 7) => G.verdictOf(q, 1, facts(k)).right;
  assert.deepEqual(right(once({ by: "results", take: "out" })), ["c13"], "the first to go is the first to go, back since or not");
  assert.deepEqual(right(once({ by: "results", take: "winner" })), ["c3"]);
  assert.deepEqual(right(once({ by: "results", take: "top", place: 2 }, { pick: 2 })), ["c3", "c0"]);
  const boots = right(once({ by: "results", take: "order" }, { answer: "order" }));
  assert.deepEqual(boots.slice(0, 5), ["c13", "c3", "c6", "c9", "c10"], "each where they first went");
  assert.equal(new Set(boots).size, boots.length, "and once");
  // Every pair with c3 in it is theirs in the end; one their going had decided opens again when they're back.
  const pairs = once({ by: "results", take: "outlast" }, { answer: "pairs", pairs: 7 });
  const mine = (k) => Object.entries(G.verdictOf(pairs, 1, facts(k)).each).find(([key]) => key.split("|").includes("c3"));
  const [key, end] = mine(7), other = key.split("|").find((x) => x !== "c3");
  assert.deepEqual(end.right, ["c3"]);
  assert.deepEqual(mine(3)[1].right, [other], "on 3, whoever's with them has outlasted them");
  assert.equal(mine(4)[1].state, EXITS[4].some(([id]) => id === other) && !BACK[4].includes(other) ? "known" : "waiting", "on 4 they're back, and it isn't settled");
});

// ---- what a screen is told ----
const REF = { leagueId: "g", name: "The game", gameType: "", gameName: "Game", yourRole: null };

test("the night they're back says so, to whoever's seen it: the episode, the reveal and the bell", () => {
  const { exitLine } = jiti("../src/lib/game/exits.ts");
  const s = outlast();
  const seen = Object.fromEntries(episodesSeen(REF, JSON.parse(JSON.stringify(s)), "cy", 7).map((e) => [e.number, e]));
  assert.deepEqual(seen[4].back.map((b) => [b.id, b.left]), [["c3", 2], ["c9", 4]]);
  assert.equal("back" in seen[3], false);
  assert.deepEqual(seen[2].out.map((o) => [o.id, o.finish, o.place]), [["c3", null, 14]], "Episode 2 has c3 going home 14th, whatever came after");
  assert.deepEqual(revealIn(REF, JSON.parse(JSON.stringify(s)), "cy", 5, () => null).back.map((b) => [b.id, b.left, b.mine]), [["c6", 4, true]]);
  const line = (n) => exitLine(s, s.episodes[n - 1]);
  assert.equal(line(4), "C3 and C9 came back · C6 and C9 went home");
  assert.equal(line(2), "C3 went home");
  assert.equal(line(7), "C3 won");
});

test("where they wait is the rulebook's own words, until they're back or out of it for good", () => {
  const { compileRulebook } = jiti("../src/lib/game/formats/rulebook-compile.js");
  const { waitsAt } = jiti("../src/lib/game/selectors.ts");
  const { blocks } = require("../src/lib/game/formats/library/big-brother.rulebook.json");
  const book = (place) => compileRulebook({ ...blocks, show: "ZT House", twists: [{ id: "edge", type: "comeback", name: "The way back", who: "peopleWhoLeft", how: "winHeadToHead", ...(place ? { place } : {}) }] }, { reader: "research" });
  const { data, problems } = book("the Edge");
  assert.deepEqual(problems, []);
  assert.deepEqual(data.wayBack, { place: "the Edge", back: "edgeCameBack", gone: "edgeOutForGood" });
  assert.equal("wayBack" in book(null).data, false);
  const way = data.exitMethods[0];
  const rows = [row(1, "elimination", "c1", { method: way }), row(2, "elimination", "c2", { method: way }), row(3, "event", "c1", { event_type: "edgeCameBack" }), row(3, "event", "c2", { event_type: "edgeOutForGood" })];
  const at = (seen) => { const s = seasonFacts({ settings: { rulebook: { data, reader: "research" } }, cast: CAST, withTribes: false, decisions: rows, seen }); return ["C1", "C2"].map((n) => waitsAt(s, s.castaways.find((c) => c.name === n))); };
  assert.deepEqual([1, 2, 3].map(at), [["the Edge", null], ["the Edge", "the Edge"], [null, null]]);
});

test("nobody leaves twice with nothing between: the earlier exit stands, one somebody decided stands over one nobody did", () => {
  const turn = (...nights) => outOfTurn(nights.map(([n, what, firm]) => ({ n, out: what.includes("o") ? {} : null, back: what.includes("b"), firm: !!firm })));
  assert.deepEqual(turn([2, "o"]), []);
  assert.deepEqual(turn([2, "o"], [3, "o"]), [3]);
  assert.deepEqual(turn([2, "o"], [3, "o"], [5, "o"]), [3, 5]);
  assert.deepEqual(turn([2, "o"], [4, "b"], [5, "o"]), []);
  assert.deepEqual(turn([2, "o"], [4, "b"], [5, "o"], [6, "o"]), [6]);
  assert.deepEqual(turn([2, "o"], [4, "bo"]), [], "back and gone again in one night");
  assert.deepEqual(turn([2, "o"], [3, "o", true]), [2], "3 was decided, 2 wasn't");
  assert.deepEqual(turn([2, "o", true], [3, "o", true]), [], "both decided: theirs to put right");
  assert.deepEqual(turn([2, "o", true], [3, "o", true], [4, "o"]), [4]);
  assert.deepEqual(turn([2, "o"], [3, "o"], [5, "o", true]), [3, 2]);
});
