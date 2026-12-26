// What a game that replaces as you go says of itself (src/lib/game/pick-view.ts; docs/design-round/replacements-spec.md): somebody's turn to pick someone
// new, and the list of everybody who's been replaced, each as far as whoever's reading has watched and no further. And the turn as it's being chosen on the
// phone (src/new/show/replace/turn.ts): a tap laid over what the server said. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { pickTurn, replacedRows } = jiti("../src/lib/game/pick-view.ts");
const Turn = jiti("../src/new/show/replace/turn.ts");
const S = require("../src/lib/game/state-logic.js");
const Spec = require("../src/lib/game/game-spec/index.js");
const { HOUR, T0, airs, league, single, play, picked, WIN, WON, paced, OUT, POINTS } = require("./helpers/as-you-go-world");
const A = S.AsYouGoLogic;
const G = S.GhostLogic;

const ids = (xs) => xs.map((x) => x.id);
const userOf = (id) => `u-${id}`;
const rows = (s, me, mark, o = {}) => replacedRows(s, { me, mark, runs: false, userOf, now: T0, ...o });
const say = (r) => [r.episode, r.whose.playerId, r.out.id, r.now?.id ?? null, r.how];

test("no team yet, at your own pace: nobody's owed anybody and there's nothing to swap, however much of the season's in", () => {
  const { actionItems } = require("../src/lib/game/action-items.js");
  for (const one of [false, true])
    for (const from of [1, 6]) {
      const s = paced({ out: OUT, points: POINTS, marks: { ann: 0, bo: 3, cy: 0 }, one, settings: { waiverWindows: { schedule: "every", every: 1, swaps: 1 } } });
      for (const c of s.castaways) c.ownerIds = c.ownerIds.filter((id) => id !== "ann");
      for (const e of s.episodes) delete e.lineups.ann;
      // (Joined where the show was for them: the episode before theirs is as far as they can have got with no team.)
      s.players.find((p) => p.id === "ann").lateJoin = { startEpisode: from, catchingUp: true, seenThrough: from - 1 };
      const how = `${one ? "one of a kind" : "shared"}, from Episode ${from}`;
      assert.equal(A.window(s, "ann", from - 1, T0), null, how);
      assert.equal(A.open(A.copyAt(s, "ann", from - 1), "ann", from - 1).count, 0, how);
      assert.equal(pickTurn(s, "ann", from - 1, { now: T0 }), null, how);
      assert.deepEqual(actionItems(G.viewFor(s, "ann", from - 1), "ann", T0).filter((x) => x.kind === "pickup" || x.kind === "waivers"), [], how);
      // Nor does the app fill what isn't there, as they or anybody else goes on.
      const was = JSON.stringify(s.castaways.map((c) => c.ownerIds));
      A.moveOn(s, "ann", from - 1, from);
      assert.equal(JSON.stringify(s.castaways.map((c) => c.ownerIds)), was, how);
      assert.ok(!rows(s, "ann", from - 1).some((r) => r.whose.playerId === "ann"), how);
    }
});

test("a turn: the gap in your team, everybody you could have with the most points first, and who comes in if you don't", () => {
  const s = league({ through: 3, out: { 3: ["c0"] }, points: { 1: [["c0", WIN]], 2: [["c12", WIN], ["c12", "idolFound"]], 3: [["c1", WIN], ["c11", WIN]] } });
  const t = pickTurn(s, "ann", 3, { now: T0 });
  assert.deepEqual([t.open, t.after, t.from, t.until, t.watch, t.all], [true, 3, 4, new Date(airs(4)).toISOString(), false, false]);
  assert.deepEqual(ids(t.team), ["c1", "c2", "c3", "c4"]);
  assert.deepEqual(t.places.map((p) => [p.out.id, p.now, p.how]), [["c0", null, null]]);
  assert.equal(t.free[0].id, "c12");
  assert.equal(t.ifNot, "c12", "the one the app would bring in, as every page says");
  assert.ok(!ids(t.free).some((id) => ["c0", "c1", "c2", "c3", "c4"].includes(id)), "nobody of yours, and nobody who's out");
  // Each one's points an episode at a time, and what earned them: null once they'd gone.
  assert.deepEqual(t.places[0].out.weeks, [WON, 0, 0].map((x, i) => (i === 2 ? t.places[0].out.weeks[2] : x)));
  assert.equal(t.free[0].weeks.length, 3);
  assert.equal(t.free[0].points, t.free[0].weeks.reduce((a, b) => a + b, 0));
  assert.match(t.free[0].why, /immunity.*idol|idol.*immunity/i);
  assert.equal(pickTurn(s, "cy", 3, { now: T0 }), null, "nobody of Cy's is out");
  assert.equal(pickTurn(s, "ann", 2, { now: T0 }), null, "and nothing's said to somebody who hasn't watched it");
});

test("picked: they're in the place, still among the faces, and it's open till the next one starts; then it only says who came in, till that one's been seen", () => {
  const s = league({ through: 3, out: { 2: ["c4"], 3: ["c0"] } });
  picked(A.take(s, "ann", 3, "c0", "c11"));
  const t = pickTurn(s, "ann", 3, { now: T0 });
  // In the order they went, whichever's been filled, so nobody moves as you pick.
  assert.deepEqual(t.places.map((p) => [p.out.id, p.now?.id ?? null, p.how]), [["c4", null, null], ["c0", "c11", "you"]]);
  assert.ok(ids(t.free).includes("c11"));
  assert.deepEqual(ids(t.team), ["c1", "c2", "c3"]);
  picked(A.take(s, "ann", 3, "c4", "c12", { via: "for", by: "bo" }));
  assert.deepEqual(pickTurn(s, "ann", 3, { now: T0 }).places.map((p) => p.how), ["friend", "you"]);
  // She's said she's started watching: nothing to choose, but who came in is still news.
  G.lockIn(s, "ann", 4, new Date(airs(4) + HOUR).toISOString());
  const shut = pickTurn(s, "ann", 3, { now: airs(4) + 2 * HOUR });
  assert.deepEqual([shut.open, shut.free.length, shut.ifNot, shut.places.map((p) => p.now.id)], [false, 0, null, ["c12", "c11"]]);
  play(s, 4);
  assert.equal(pickTurn(s, "ann", 4, { now: airs(4) + 3 * HOUR }), null, "watched: nothing to say");
});

test("forgot, and played live: the app's pick is there to change till they watch", () => {
  const s = league({ through: 3, out: { 3: ["c0"] }, points: { 2: [["c12", WIN]] } });
  A.fill(s, airs(4) + HOUR);
  const t = pickTurn(s, "ann", 3, { now: airs(4) + 2 * HOUR });
  assert.deepEqual([t.open, t.watch, t.places[0].now.id, t.places[0].how, t.ifNot], [true, true, "c12", "app", null]);
  assert.equal(pickTurn(s, "ann", 2, { now: airs(4) + 2 * HOUR }), null, "and somebody two behind is told nothing of either");
});

test("nobody left to pick, and a team that can't score any more", () => {
  const s = league({ through: 3, out: { 2: ["c5", "c6", "c7", "c8", "c9", "c10", "c11", "c12"], 3: ["c0", "c13"] } });
  const t = pickTurn(s, "ann", 3, { now: T0 });
  assert.deepEqual([t.nobodyFree, t.places, t.free, t.room], ["left", [], [], null]);
});

/** A lineup game whose people cost money: a cap, or with `trade` a market. Ann's c0 goes in Episode 3; c12 costs the most, then c1, c9 and c11, then the rest. */
const priced = (budget, paid) => {
  const spec = { preset: "weekly-lineup", get: { by: "draft", each: 5, order: "blind", own: "shared", budget }, count: { start: 3 }, ...(budget.trade ? { rank: { by: "worth" } } : { extras: { waivers: { ...Spec.NO_WAIVERS, replace: "always" } } }) };
  const s = league({ settings: Spec.settingsOf(spec), through: 3, out: { 3: ["c0"] }, points: { 1: [["c9", WIN]], 2: [["c12", WIN], ["c12", WIN], ["c1", WIN]], 3: [["c11", WIN]] } });
  s.blindDraft = { ...s.blindDraft, paid: { ann: paid, bo: paid, cy: paid } };
  return s;
};

test("in a market: who each of yours could go for, with what there is to spend; and where nobody's affordable, that, not that nobody's left", () => {
  const s = priced({ total: 100, trade: {} }, 90);
  const cost = Object.fromEntries(S.PriceLogic.prices(s));
  const t = pickTurn(s, "ann", 3, { now: T0 });
  assert.equal(t.nobodyFree, "afford", "ten to spend, and the cheapest is more");
  assert.deepEqual([t.places, t.swaps.left], [[], 5]);
  assert.deepEqual(Object.keys(t.room).sort(), ["c1", "c2", "c3", "c4"], "each still in could be sold");
  assert.deepEqual([t.room.c1.spend, t.room.c2.spend], [10 + cost.c1, 10 + cost.c2]);
  assert.ok(t.room.c1.fits.includes("c12") && !t.room.c2.fits.includes("c9"));
  // Sold for somebody cheap, there's enough for the empty place, and only who that buys.
  picked(A.take(s, "ann", 3, "c1", "c13"));
  const now = pickTurn(s, "ann", 3, { now: T0 });
  assert.deepEqual([now.nobodyFree, now.places.filter((p) => !p.now).map((p) => p.out.id)], [null, ["c0"]]);
  assert.equal(now.room.c0.spend, 10 + cost.c1 - cost.c13);
  assert.deepEqual(ids(Turn.freeFor(now, "c0")).filter((id) => cost[id] > now.room.c0.spend), []);
  assert.ok(ids(Turn.freeFor(now, "c0")).includes("c13"), "whoever's come in already stays among the faces");
  assert.equal(now.room.c1.spend, 10 + cost.c1, "a place that's filled: as if that were taken back");
  for (const drop of ["c2", "c3"]) for (const id of ids(now.free)) if (id !== "c13") assert.equal(now.room[drop].fits.includes(id), !A.problem(A.copyAt(s, "ann", 3), "ann", 3, drop, id), `${drop} for ${id}, as the route would say`);
});

test("in a market with places empty for weeks: asked for as many as the money buys, never all of them by name", () => {
  const s = priced({ total: 100, trade: {} }, 90);
  play(s, 4, ["c2", "c3"]);
  const cost = Object.fromEntries(S.PriceLogic.prices(s));
  assert.equal(pickTurn(s, "ann", 4, { now: T0 + 6 * 24 * HOUR }).nobodyFree, "afford");
  // One sold for somebody cheap: enough for one place, or for two, but never for three.
  picked(A.take(s, "ann", 4, "c1", "c13"));
  const t = pickTurn(s, "ann", 4, { now: T0 + 6 * 24 * HOUR });
  const has = 10 + cost.c1 - cost.c13;
  const cheapest = Math.min(...t.free.filter((f) => f.id !== "c13").map((f) => cost[f.id]));
  const empty = t.places.filter((p) => !p.now).map((p) => p.out.id);
  assert.equal(empty.length, Math.floor(has / cheapest), `$${has} at $${cheapest} each`);
  assert.ok(empty.length < 3 && empty.includes("c3"), "the last to have gone");
});

test("under a cap: what's left without them, and whoever comes in if you don't is somebody who fits", () => {
  const s = priced({ total: 100 }, 90);
  const cost = Object.fromEntries(S.PriceLogic.prices(s));
  const t = pickTurn(s, "ann", 3, { now: T0 });
  assert.equal(t.room.c0.spend, 100 - cost.c1 - cost.c2 - cost.c3 - cost.c4);
  assert.ok(t.room.c0.fits.length && t.room.c0.fits.every((id) => cost[id] <= t.room.c0.spend));
  assert.equal(Turn.ifNotOf(t).id, t.ifNot);
  assert.ok(t.room.c0.fits.includes(t.ifNot));
  assert.equal(Turn.spendFor(t, "c0"), t.room.c0.spend);
  assert.equal(t.room.c1, undefined, "no swaps, so nobody else is asked about");
});

test("the list says who came in for whom, newest first, only as far as you've watched, and never what you haven't seen", () => {
  const s = paced({ out: OUT, points: POINTS, marks: { ann: 6, bo: 9, cy: 4 } });
  picked(A.take(s, "ann", 5, "c0", "c12"));
  A.moveOn(s, "bo", 1, 9);
  // Bo, further on, sees both of theirs; Ann only what had happened by Episode 6; Cy, at 4, nothing at all.
  assert.deepEqual(rows(s, "cy", 4), []);
  const ann = rows(s, "ann", 6);
  assert.deepEqual(ann.map(say).filter((r) => r[1] === "ann"), [[5, "ann", "c0", "c12", "them"]]);
  assert.ok(ann.every((r) => r.episode <= 5), "Bo's later ones aren't there");
  assert.ok(rows(s, "bo", 9).some((r) => r.whose.playerId === "bo" && r.episode === 8 && r.how === "app"));
  // What they've scored since: from the episode after, on the reader's own copy.
  const s2 = league({ through: 3, out: { 3: ["c0"] } });
  picked(A.take(s2, "ann", 3, "c0", "c11"));
  picked(A.take(s2, "bo", 3, "c0", "c11"));
  play(s2, 4, [], [["c11", WIN]]);
  play(s2, 5);
  const [r] = rows(s2, "ann", 5).filter((x) => x.whose.you);
  assert.deepEqual([r.since, r.also.map((x) => x.name), r.whose.userId], [{ points: WON, episodes: 2 }, ["bo"], "u-ann"]);
});

test("whoever runs it sees who's still to pick, or hasn't watched it yet, and nobody else does; nor do they, before they've watched it themselves", () => {
  const s = league({ through: 3, out: { 3: ["c0"] } });
  const marks = new Map([["bo", 2]]);
  assert.deepEqual(rows(s, "cy", 3, { marks }), []);
  const runs = rows(s, "cy", 3, { runs: true, marks });
  assert.deepEqual(runs.map((r) => [r.whose.playerId, r.out.id, r.now, r.unseen]), [["ann", "c0", null, false], ["bo", "c0", null, true]]);
  assert.deepEqual(rows(s, "cy", 2, { runs: true }), [], "they haven't watched Episode 3 themselves");
  // Theirs to put back till the next one starts, and a computer player's never.
  picked(A.take(s, "ann", 3, "c0", "c11", { via: "for", by: "cy" }));
  const [r] = rows(s, "cy", 3, { runs: true }).filter((x) => x.whose.playerId === "ann");
  assert.deepEqual([r.how, r.by.name, r.by.you, r.change, r.undo], ["friend", "cy", true, true, true]);
  assert.deepEqual(rows(s, "bo", 3).map((x) => [x.change, x.undo]), [[false, false]], "a friend's isn't yours to change");
  G.lockIn(s, "ann", 4, new Date(airs(4) + HOUR).toISOString());
  assert.deepEqual(rows(s, "cy", 3, { runs: true, now: airs(4) + 2 * HOUR }).filter((x) => x.whose.playerId === "ann").map((x) => [x.change, x.undo]), [[false, false]]);
});

test("a week from before the game went as you go is in the list, and says it was the app that chose where it was", () => {
  const s = league({ through: 3, out: { 3: ["c0"] } });
  const tx = S.MidSeasonLogic.applyPickup(s, "ann", "c11", "c0", { via: "auto", periodId: "wv3", episode: 3, at: new Date(T0).toISOString(), onTime: true });
  s.midSeason.waivers = { periods: [{ id: "wv3", episode: 3, openedAt: "", processAt: null, closesAt: null, phase: "closed", window: false, swaps: 0, addDrop: false, claimsIn: [], autoFills: [tx.id], run: null }] };
  assert.deepEqual(rows(s, "ann", 3).map((r) => [r.how, r.change, r.undo]), [["app", false, false]]);
});

// ---- one of a kind, live: a friend who goes first ----

/** Ann's behind, so she goes first; Bo's lost c3 (and, `two`, c4). Lined up, as the clock does. */
function turns({ two = false } = {}) {
  const s = single({ through: 3, out: { 3: two ? ["c0", "c3", "c4"] : ["c0", "c3"] }, points: { 1: [["c5", WIN]], 2: [["c12", WIN], ["c12", WIN], ["c13", WIN]] } });
  A.lineUp(s, T0);
  return s;
}

test("a friend goes first: the page says who, and by when you'll know; what you've picked is yours to see, and nobody else's", () => {
  const s = turns();
  const ann = pickTurn(s, "ann", 3, { now: T0, userOf });
  assert.deepEqual([ann.places[0].first, ann.places[0].asked, ann.instead], [[], null, null], "Ann goes first, so there's nobody to wait for");
  const bo = pickTurn(s, "bo", 3, { now: T0, userOf });
  assert.deepEqual(bo.places[0].first.map((x) => [x.playerId, x.userId, x.name]), [["ann", "u-ann", "ann"]]);
  assert.equal(bo.knows, new Date(airs(4) - 24 * HOUR).toISOString());
  assert.deepEqual([ann.ifNot, bo.ifNot], ["c12", "c13"], "if nobody picks, the best goes to Ann, and Bo's is the best after that");
  // Bo picks c12, and says nothing of who he'd have instead: the best one left.
  const asks = [{ dropId: "c3", adds: ["c12"] }];
  A.setAsks(s, 3, { bo: asks });
  const picked1 = pickTurn(s, "bo", 3, { now: T0, userOf, asks });
  assert.deepEqual([picked1.places[0].now, picked1.places[0].asked.id, picked1.instead.who.id, picked1.instead.chosen], [null, "c12", "c13", false]);
  const said = pickTurn(s, "bo", 3, { now: T0, asks: [{ dropId: "c3", adds: ["c12", "c9"] }] });
  assert.deepEqual([said.instead.who.id, said.instead.chosen], ["c9", true]);
  // Nobody else reads it: Ann's page says nothing of it, and whoever runs the game sees that he has, never who.
  assert.equal(JSON.stringify(pickTurn(s, "ann", 3, { now: T0, userOf })).includes('"asked":{'), false);
  const cy = rows(s, "cy", 3, { runs: true });
  assert.deepEqual(cy.map((r) => [r.whose.playerId, r.out.id, r.asked && r.asked.first.playerId]), [["ann", "c0", null], ["bo", "c3", "ann"]]);
  assert.deepEqual(pickTurn(s, "bo", 3, { now: T0, userOf, asks: [] }).places, [], "his page, opened to pick for him: there's nothing left to fill");
  // Settled, with somebody else: why, on his page and in the list.
  picked(A.take(s, "ann", 3, "c0", "c12"));
  A.settle(s, 3, { bo: asks }, { now: T0 });
  const after = pickTurn(s, "bo", 3, { now: T0, userOf });
  assert.deepEqual([after.places[0].now.id, after.places[0].beat], ["c13", { who: "c12", by: "ann" }]);
  const list = rows(s, "cy", 3);
  assert.deepEqual(list.find((r) => r.whose.playerId === "ann").wanted.map((x) => x.playerId), ["bo"]);
  assert.deepEqual(list.find((r) => r.whose.playerId === "bo").beat, { who: "c12", by: "ann" });
});

test("two places, and a friend before each: the first tap's for the first, and the second waits behind one more", () => {
  const s = turns({ two: true });
  const bo = pickTurn(s, "bo", 3, { now: T0, userOf });
  assert.deepEqual(bo.places.map((p) => [p.out.id, p.first.map((x) => x.playerId)]), [["c3", ["ann"]], ["c4", ["ann"]]]);
  picked(A.take(s, "ann", 3, "c0", "c12"));
  assert.deepEqual(pickTurn(s, "bo", 3, { now: T0, userOf }).places.map((p) => p.first), [[], []]);
});

test("a swap that waits, and one that didn't happen", () => {
  const s = single({ through: 3, out: { 3: ["c0"] }, points: { 2: [["c12", WIN]] }, settings: { waiverWindows: { schedule: "every", every: 3, swaps: 1 } } });
  A.lineUp(s, T0);
  assert.deepEqual(pickTurn(s, "bo", 3, { now: T0, userOf }).swaps.first.map((x) => x.name), ["ann"]);
  const asks = [{ dropId: "c4", swap: true, adds: ["c12"] }];
  A.setAsks(s, 3, { bo: asks });
  const t = pickTurn(s, "bo", 3, { now: T0, userOf, asks });
  assert.deepEqual([t.places.map((p) => [p.out.id, p.swap, p.asked.id]), t.swaps.left, ids(t.team)], [[["c4", true, "c12"]], 0, ["c3", "c5"]]);
  picked(A.take(s, "ann", 3, "c0", "c12"));
  A.settle(s, 3, { bo: asks }, { now: T0 });
  const done = pickTurn(s, "bo", 3, { now: T0, userOf });
  assert.deepEqual([done.places, done.stayed.map((x) => [x.out.id, x.beat]), done.swaps.left], [[], [["c4", { who: "c12", by: "ann" }]], 1]);
});

// ---- on the phone ----

const read = 1000;
test("a tap is drawn at once: in the first gap, then the next; on whoever's in, taken back; on somebody else, changed", () => {
  const s = league({ through: 3, out: { 2: ["c4"], 3: ["c0"] }, points: { 2: [["c12", WIN]] } });
  const base = pickTurn(s, "ann", 3, { now: T0 });
  const key = Turn.turnKey("g", base);
  const now = () => Turn.withTaps(base, "g", read);
  assert.equal(Turn.ifNotOf(now()).id, "c12");
  const go = (id, last) => {
    const to = Turn.tapOn(now(), id, last);
    return [to, Turn.tap(key, to.out, to.now)];
  };
  const [one] = go("c12");
  assert.deepEqual(one, { out: "c4", now: "c12" });
  assert.deepEqual(now().places.map((p) => p.now?.id ?? null), ["c12", null]);
  assert.notEqual(Turn.ifNotOf(now()).id, "c12", "they're in already, so it's the next best");
  assert.deepEqual(go("c13")[0], { out: "c0", now: "c13" });
  assert.equal(Turn.ifNotOf(now()), null);
  assert.deepEqual(go("c11", "c0")[0], { out: "c0", now: "c11" }, "both full: the last one changes");
  const [back, n] = go("c12");
  assert.deepEqual(back, { out: "c4", now: null });
  assert.deepEqual(now().places.map((p) => p.now?.id ?? null), [null, "c11"]);
  // The server wouldn't: as it was read. It has it: said by whatever's read after, so another phone's change isn't hidden.
  Turn.settle(key, "c4", n, false);
  assert.equal(now().places[0].now, null);
  const m = Turn.tap(key, "c0", "c13");
  Turn.settle(key, "c0", m, true);
  assert.equal(now().places[1].now.id, "c13");
  assert.equal(Turn.withTaps(base, "g", Date.now() + 1000).places[1].now, null);
});

test("a tap while a friend goes first: it's who you've picked, not who's in; who you'd have instead is changed beside it; again, and it's taken back", () => {
  const s = turns();
  const base = pickTurn(s, "bo", 3, { now: T0, userOf });
  const key = Turn.turnKey("w", base);
  const now = () => Turn.withTaps(base, "w", read);
  const go = (id) => {
    const to = Turn.tapOn(now(), id, "c3");
    return Turn.tap(key, to.out, to.now);
  };
  go("c12");
  assert.deepEqual([now().places[0].now, now().places[0].asked.id, now().instead], [null, "c12", { who: now().free.find((f) => f.id === "c13"), chosen: false }]);
  assert.deepEqual([Turn.placesLeft(now()).length, Turn.placesWaiting(now()).length, Turn.placesIn(now()).length], [0, 1, 0]);
  assert.equal(Turn.insteadOf(now()).some((f) => f.id === "c12"), false, "never the one they've picked");
  Turn.tap(key, Turn.INSTEAD, "c9");
  assert.deepEqual([now().instead.who.id, now().instead.chosen], ["c9", true]);
  // Picked themselves, they can't be who comes in instead: the best one left again.
  go("c9");
  assert.deepEqual([now().places[0].asked.id, now().instead.who.id, now().instead.chosen], ["c9", "c12", false]);
  go("c9");
  assert.deepEqual([now().places[0].asked, now().instead], [null, null]);
});

test("a swap is a place of its own while it's being chosen, and leaves nothing behind when it's taken back", () => {
  const s = league({ through: 3, settings: { waiverWindows: { schedule: "every", every: 3, swaps: 1 } } });
  const base = pickTurn(s, "ann", 3, { now: T0 });
  assert.deepEqual([base.places, base.swaps], [[], { left: 1, of: 1, every: 3, first: [] }]);
  const key = Turn.turnKey("h", base);
  const at = () => Turn.withTaps(base, "h", read, "c1");
  assert.deepEqual(at().places.map((p) => [p.out.id, p.now, p.swap]), [["c1", null, true]]);
  assert.ok(!ids(at().team).includes("c1"));
  const to = Turn.tapOn(at(), "c11");
  Turn.tap(key, to.out, to.now);
  assert.deepEqual([at().places[0].now.id, at().swaps.left], ["c11", 0]);
  Turn.tap(key, "c1", null);
  assert.deepEqual([Turn.withTaps(base, "h", read).places, Turn.withTaps(base, "h", read).swaps.left], [[], 1]);
  assert.ok(ids(Turn.withTaps(base, "h", read).team).includes("c1"));
});

test("a list of what's due read before a tap doesn't ask for them again; one read after it is right on its own", () => {
  const key = Turn.turnKey("due", { playerId: "ann", after: 3 });
  assert.equal(Turn.pickedSince("due", "c0", 1000), false);
  const n = Turn.tap(key, "c0", "c12");
  assert.equal(Turn.pickedSince("due", "c0", Date.now() + 5000), true, "still on its way");
  Turn.settle(key, "c0", n, true);
  assert.equal(Turn.pickedSince("due", "c0", 1000), true);
  assert.equal(Turn.pickedSince("due", "c0", Date.now() + 5000), false);
  assert.equal(Turn.pickedSince("another", "c0", 1000), false);
  Turn.tap(Turn.turnKey("due", { playerId: "bo", after: 3 }), "c5", "c12", false);
  assert.equal(Turn.pickedSince("due", "c5", 1000), false, "a friend's isn't yours");
  Turn.tap(key, "c0", null);
  assert.equal(Turn.pickedSince("due", "c0", 1000), false, "taken back");
});

test("a swap somebody came to make is what a tap's for, whoever else is out", () => {
  const s = league({ through: 3, out: { 3: ["c0"] }, settings: { waiverWindows: { schedule: "every", every: 3, swaps: 1 } } });
  const base = pickTurn(s, "ann", 3, { now: T0 });
  const key = Turn.turnKey("k", base);
  const at = () => Turn.withTaps(base, "k", read, "c1");
  assert.equal(Turn.placeFor(at()).out.id, "c0", "with nothing said, whoever's out comes first");
  assert.equal(Turn.placeFor(at(), null, "c1").out.id, "c1");
  const to = Turn.tapOn(at(), "c11", null, "c1");
  assert.deepEqual(to, { out: "c1", now: "c11" });
  Turn.tap(key, to.out, to.now);
  assert.deepEqual(Turn.placesAsked(at(), "c1").map((p) => p.now.id), ["c11"], "done, and c0's place still theirs to fill");
  assert.deepEqual(Turn.placesLeft(at()).map((p) => p.out.id), ["c0"]);
  assert.deepEqual(Turn.tapOn(at(), "c12", "c1", "c1"), { out: "c1", now: "c12" }, "another tap changes the swap, never c0's");
});

test("by when, in a clock or in the episode you'd watch, and for a friend by name", () => {
  const words = { episode: "Episode", ep: "Ep", names: null };
  assert.deepEqual(Turn.whenOf({ from: 6, until: null, watch: true }, words), { by: "before you watch Episode 6", until: "you watch Episode 6", from: "Episode 6", knows: null });
  assert.equal(Turn.whenOf({ from: 6, until: null, watch: true }, words, "Rose").by, "before Rose watches Episode 6");
  assert.match(Turn.whenOf({ from: 8, until: new Date(Date.now() + 3 * 24 * HOUR).toISOString(), watch: false }, words).by, /^by \w{3} \d+(:\d\d)? [AP]M$/);
  assert.equal(Turn.whenOf({ from: 8, until: null, watch: false }, words).by, "before Episode 8");
});
