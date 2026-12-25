// One-of-a-kind teams, live: somebody of yours is out, and two of you can want the same person (StateLogic.AsYouGoLogic, "One of a kind, live";
// docs/design-round/replacements-build.md, slice 3). A pick is theirs the moment nobody who goes before them could still take whoever it is: usually at once.
// Whoever goes first never waits; anybody else keeps their pick, and who they'd have instead, till the ones before them have picked, or till a day before the
// next episode. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const S = require("../src/lib/game/state-logic.js");
const Bots = require("../src/lib/game/bot-logic.js");
const { actionItems } = require("../src/lib/game/action-items.js");
const { HOUR, T0, airs, single, play, own, perEpisode, picked, WIN } = require("./helpers/as-you-go-world");
const A = S.AsYouGoLogic;
const W = S.WaiverLogic;
const G = S.GhostLogic;

/** The clock, as the server runs it (waivers.js): every step due at `now`, the picks waiting in `asks`. What came of them. */
function clock(s, now, asks = {}) {
  const told = [];
  for (let i = 0; i < 8; i++) {
    const step = W.due(s, now);
    if (!step) return told;
    if (step === "line") A.lineUp(s, now);
    else if (step === "settle") told.push(...A.settle(s, S.SpoilerLogic.latestWithResults(s), asks, { now, choose: Bots.placeChoice }));
    else if (step === "fill") A.fill(s, now);
    else assert.fail(step);
  }
  assert.fail(`the clock never settles: ${W.due(s, now)}`);
}
/** A tap: theirs there and then, or kept for them till whoever goes first has picked. What came of everybody waiting. */
function tap(s, asks, who, after, dropId, adds, now = T0) {
  const [add, ifNot] = [].concat(adds);
  const first = A.before(s, who, after, dropId, now);
  const r = A.pick(s, who, after, dropId, add, asks, { ifNot, now });
  assert.equal(r.error, undefined, r.error);
  assert.equal(!!r.asked, first.length > 0);
  A.setAsks(s, after, asks);
  return { first, told: clock(s, now, asks) };
}
const line = (s, after) => A.line(s, after).map((x) => [x.playerId, x.dropId, x.asked]);

test("which games: one of a kind too now, in turn when it's live and with nobody to wait for at your own pace; whatever waits keeps its weeks", () => {
  assert.equal(A.on(single({})), true);
  assert.equal(A.inTurn(single({})), true);
  const own = single({ through: 3 });
  G.paceAll(own, 1);
  assert.deepEqual([A.on(own), A.inTurn(own), S.MidSeasonLogic.bothGet(own)], [true, false, true]);
  assert.equal(A.on(single({ settings: { waiverStartPhase: "merged" } })), false);
  assert.equal(A.on(single({ settings: { replaceRule: "windows", waiverWindows: { schedule: "every", every: 3, swaps: 1 } } })), false);
  // An Outlast's teams are one of a kind too.
  assert.equal(A.on(single({ settings: { leagueTypeId: "classic" } })), true);
});

test("only one of them has lost anybody, as in three weeks of four: nobody to wait for, and it's theirs at once", () => {
  const s = single({ through: 3, out: { 3: ["c3"] } });
  clock(s, T0);
  assert.deepEqual(line(s, 3), [["bo", "c3", false]]);
  assert.deepEqual(A.before(s, "bo", 3, "c3", T0), []);
  const was = perEpisode(s, "bo", 3);
  picked(A.take(s, "bo", 3, "c3", "c9"));
  assert.deepEqual(own(s, "bo"), ["c4", "c5", "c9"]);
  assert.deepEqual(perEpisode(s, "bo", 3), was);
  // Nobody else can have them now, and it says who has.
  assert.match(A.take(s, "ann", 3, "c0", "c9").error, /no swaps/);
  play(s, 4, ["c0"]);
  clock(s, airs(4) + 12 * HOUR);
  assert.match(A.take(s, "ann", 4, "c0", "c9").error, /^bo has c9$/);
  assert.match(A.take(s, "ann", 4, "c0", "c6").error, /^cy has c6$/);
  assert.equal(W.due(s, airs(4) + 12 * HOUR), null);
});

test("two of them: whoever's behind goes first and never waits; the other keeps their pick, and it's theirs as the first one picks somebody else", () => {
  // Bo's ahead on points, so Ann goes first.
  const s = single({ through: 3, out: { 3: ["c0", "c3"] }, points: { 1: [["c4", WIN]] } });
  const asks = {};
  clock(s, T0);
  assert.deepEqual(line(s, 3), [["ann", "c0", false], ["bo", "c3", false]]);
  assert.deepEqual(A.before(s, "ann", 3, "c0", T0), []);
  assert.deepEqual(tap(s, asks, "bo", 3, "c3", ["c9", "c10"]), { first: ["ann"], told: [] });
  assert.deepEqual(own(s, "bo"), ["c3", "c4", "c5"], "nothing's his yet");
  // The league says he's picked, never who.
  assert.deepEqual(s.midSeason.queue.in, { bo: { out: ["c3"], swaps: 0 } });
  assert.equal(JSON.stringify(s).includes('"adds"'), false);
  assert.equal(W.due(s, T0 + 72 * HOUR), null, "and three days on, it's still Ann they're waiting for");
  const { told } = tap(s, asks, "ann", 3, "c0", "c11");
  assert.deepEqual(told.map((x) => [x.playerId, x.tx.addedCastawayId, x.tx.waited, x.passed]), [["bo", "c9", true, []]]);
  assert.deepEqual([own(s, "ann"), own(s, "bo")], [["c1", "c11", "c2"], ["c4", "c5", "c9"]]);
  assert.deepEqual([asks.bo, s.midSeason.queue.in], [[], {}]);
});

test("they both want the same person: whoever goes first has them, and who the other would have instead comes in there and then; or the best one free", () => {
  const start = () => {
    const s = single({ through: 3, out: { 3: ["c0", "c3"] }, points: { 1: [["c4", WIN]], 2: [["c12", WIN]] } });
    clock(s, T0);
    return s;
  };
  const s = start(), asks = {};
  tap(s, asks, "bo", 3, "c3", ["c9", "c10"]);
  const [x] = tap(s, asks, "ann", 3, "c0", "c9").told;
  assert.deepEqual([x.tx.addedCastawayId, x.passed], ["c10", [{ castawayId: "c9", byPlayerId: "ann" }]]);
  assert.deepEqual(x.tx.passed, [{ castawayId: "c9", byPlayerId: "ann" }], "and the move says so");
  // Nobody said instead: the best one free (c12 has a win).
  const f = start(), theirs = {};
  tap(f, theirs, "bo", 3, "c3", "c9");
  assert.equal(tap(f, theirs, "ann", 3, "c0", "c9").told[0].tx.addedCastawayId, "c12");
  // It can be changed at once to anybody still free, by either of them, and nobody waits for that.
  assert.deepEqual(A.before(f, "bo", 3, "c3", T0), []);
  picked(A.take(f, "bo", 3, "c3", "c11"));
  picked(A.take(f, "ann", 3, "c9", "c12"));
  assert.deepEqual([own(f, "ann"), own(f, "bo")], [["c1", "c12", "c2"], ["c11", "c4", "c5"]]);
  // Taken back, it's their turn again, and they go first again.
  A.giveBack(f, "ann", 3, "c12");
  assert.deepEqual(line(f, 3), [["ann", "c0", false]]);
});

test("a day before the next episode whoever goes first has had their chance: what's waiting settles, and from then on it's whoever's there", () => {
  const s = single({ through: 3, out: { 3: ["c0", "c3", "c6"] }, points: { 1: [["c4", WIN]], 2: [["c7", WIN], ["c7", WIN]] } });
  const asks = {};
  clock(s, T0);
  assert.deepEqual(line(s, 3).map(([who]) => who), ["ann", "bo", "cy"]);
  tap(s, asks, "bo", 3, "c3", "c9");
  tap(s, asks, "cy", 3, "c6", ["c9", "c10"]);
  assert.equal(A.waitsTill(s, 3), airs(4) - 24 * HOUR);
  assert.equal(W.due(s, airs(4) - 25 * HOUR), null);
  assert.equal(W.due(s, airs(4) - 23 * HOUR), "settle");
  const told = clock(s, airs(4) - 23 * HOUR, asks);
  assert.deepEqual(told.map((x) => [x.playerId, x.tx.addedCastawayId]), [["bo", "c9"], ["cy", "c10"]], "in their order");
  // Ann's is still hers to fill, from who's left, at once; and she's filled in for as the next one starts.
  assert.deepEqual(A.before(s, "ann", 3, "c0", airs(4) - 20 * HOUR), []);
  assert.match(A.take(s, "ann", 3, "c0", "c9").error, /^bo just picked c9$/);
  clock(s, airs(4) + HOUR);
  assert.equal(own(s, "ann").length, 3);
  assert.equal(s.midSeason.log.at(-1).via, "auto");
});

test("results that came late, or an episode with no time: halfway to it, or a day after they came", () => {
  const late = single({ through: 3, out: { 3: ["c0", "c3"] } });
  clock(late, airs(4) - 10 * HOUR);
  assert.equal(A.waitsTill(late, 3), airs(4) - 5 * HOUR);
  const untimed = single({ through: 3, out: { 3: ["c0", "c3"] }, airing: false });
  clock(untimed, T0);
  assert.equal(A.waitsTill(untimed, 3), T0 + 24 * HOUR);
  assert.equal(W.due(untimed, T0 + 25 * HOUR), null, "nobody's waiting, so nothing's due");
});

test("two places each: everybody's first before anybody's second, in the same order", () => {
  const s = single({ through: 3, out: { 3: ["c0", "c1", "c3", "c4", "c6"] }, points: { 1: [["c5", WIN]], 2: [["c7", WIN], ["c7", WIN]] } });
  const asks = {};
  clock(s, T0);
  assert.deepEqual(line(s, 3).map(([who, drop]) => who + drop), ["annc0", "boc3", "cyc6", "annc1", "boc4"]);
  tap(s, asks, "ann", 3, "c0", "c9");
  // Her second waits for Bo's and Cy's first.
  assert.deepEqual(tap(s, asks, "ann", 3, "c1", ["c10", "c11"]).first, ["bo", "cy"]);
  assert.deepEqual(tap(s, asks, "cy", 3, "c6", "c12").first, ["bo"]);
  const { told } = tap(s, asks, "bo", 3, "c3", "c10");
  assert.deepEqual(told.map((x) => [x.playerId, x.tx.addedCastawayId]), [["cy", "c12"], ["ann", "c11"]]);
  assert.deepEqual(line(s, 3), [["bo", "c4", false]]);
});

test("taking turns: whoever picks goes to the back, and it carries on from one episode to the next; the app picking for them doesn't count", () => {
  const s = single({ through: 3, out: { 3: ["c0", "c3"] }, settings: { replenishOrderBy: "rolling" } });
  const asks = {};
  clock(s, T0);
  // Level, so the draft's order backwards: Ann, Bo, Cy.
  assert.deepEqual(s.midSeason.queue.order, ["ann", "bo", "cy"]);
  tap(s, asks, "ann", 3, "c0", "c9");
  assert.deepEqual(s.midSeason.queue.order, ["ann", "bo", "cy"], "a turn's order stands while it's on");
  clock(s, airs(4) + HOUR); // Bo forgets.
  play(s, 4, ["c1", "c4", "c6"]);
  clock(s, airs(4) + 12 * HOUR);
  assert.deepEqual(s.midSeason.queue.order, ["bo", "cy", "ann"]);
});

test("a computer player whose turn it is picks there and then, by its own choice, so nobody waits for one", () => {
  const s = single({ through: 3, out: { 3: ["c0", "c3", "c6"] }, points: { 1: [["c4", WIN]], 2: [["c7", WIN], ["c7", WIN]] }, bot: ["ann", "cy"] });
  const asks = {};
  assert.equal(W.due(s, T0), "line");
  clock(s, T0, asks);
  assert.equal(own(s, "ann").length + 0, 3);
  assert.deepEqual(line(s, 3).map(([who]) => who), ["bo", "cy"], "Ann has hers; Cy, after Bo, hasn't");
  tap(s, asks, "bo", 3, "c3", "c10");
  assert.deepEqual(line(s, 3), [], "and Cy the moment Bo has");
  assert.equal(new Set(s.castaways.filter((c) => c.ownerIds.length).map((c) => c.id)).size, s.castaways.reduce((n, c) => n + c.ownerIds.length, 0), "nobody's on two teams");
});

test("everybody forgets: filled in as the next one starts, in their order, nobody twice; late, they can change it till its results are in", () => {
  const s = single({ through: 3, out: { 3: ["c0", "c1", "c3"] }, points: { 1: [["c4", WIN]], 2: [["c12", WIN], ["c12", WIN], ["c13", WIN]] } });
  clock(s, T0);
  assert.equal(W.due(s, airs(4) - HOUR), null);
  clock(s, airs(4) + HOUR);
  assert.deepEqual(s.midSeason.log.map((x) => [x.playerId, x.droppedCastawayId, x.addedCastawayId, x.via]).slice(0, 2), [["ann", "c0", "c12", "auto"], ["bo", "c3", "c13", "auto"]]);
  assert.equal(new Set(s.midSeason.log.map((x) => x.addedCastawayId)).size, 3);
  // Bo hasn't watched it yet: his to change, to anybody still free.
  assert.deepEqual(A.window(s, "bo", 3, airs(4) + 3 * HOUR), { after: 3, until: new Date(airs(5)).toISOString(), watch: true });
  picked(A.take(s, "bo", 3, "c3", "c14"));
  // Its results are in: nothing of it's open any more, whoever's watched what, so nobody's told somebody's gone to a team that lost somebody in it.
  play(s, 4, ["c2"]);
  assert.equal(A.window(s, "bo", 3, airs(4) + 12 * HOUR), null);
});

test("a swap goes after everybody's empty places, and there and then when there are none; if whoever it was has gone, they stay as they are", () => {
  const swaps = { waiverWindows: { schedule: "every", every: 3, swaps: 1 } };
  const s = single({ through: 3, out: { 3: ["c0"] }, points: { 1: [["c1", WIN]] }, settings: swaps });
  const asks = {};
  clock(s, T0);
  assert.deepEqual(tap(s, asks, "bo", 3, "c4", "c9").first, ["ann"], "Ann needs somebody, though she's ahead of him");
  assert.deepEqual(s.midSeason.queue.in, { bo: { out: [], swaps: 1 } }, "that he's asked, never who for");
  const { told } = tap(s, asks, "ann", 3, "c0", "c9");
  assert.deepEqual(told, [{ playerId: "bo", dropId: "c4", tx: null, passed: [{ castawayId: "c9", byPlayerId: "ann" }] }]);
  assert.deepEqual(own(s, "bo"), ["c3", "c4", "c5"]);
  assert.deepEqual(s.midSeason.queue.stayed, [{ playerId: "bo", castawayId: "c4", wanted: "c9", byPlayerId: "ann" }]);
  assert.equal(A.swapsLeft(s, "bo", 3), 1, "it isn't used");
  // Nobody's place is empty now: at once.
  assert.deepEqual(tap(s, asks, "bo", 3, "c4", "c10").first, []);
  assert.deepEqual(own(s, "bo"), ["c10", "c3", "c5"]);
  // Whoever he let go is there for anybody; once somebody has them, he can't have them back, but he can still change who came in.
  picked(A.take(s, "cy", 3, "c6", "c4"));
  assert.equal(A.giveBack(s, "bo", 3, "c4"), null);
  assert.match(A.backProblem(s, s.midSeason.log.find((x) => x.playerId === "bo")), /^cy has c4 now$/);
  picked(A.take(s, "bo", 3, "c4", "c11"));
  assert.deepEqual([own(s, "bo"), own(s, "cy")], [["c11", "c3", "c5"], ["c4", "c7", "c8"]]);
});

// Whoever's last after Episode 3 is out, and their whole team is there for a swap: everybody's after the same people.
const chop = () =>
  single({ through: 3, points: { 1: [["c0", WIN], ["c3", WIN]], 2: [["c0", WIN]] }, settings: { waiverWindows: { schedule: "everyEpisode", every: 3, swaps: 1 }, draftCut: [{ at: { episode: 3 }, out: 1, tie: "keep", quiet: "cut" }], draftRank: "standing" } });

test("somebody's knocked out and their whole team comes free: swaps go in turn, since everybody's after the same people", () => {
  const s = chop();
  assert.deepEqual([...S.KnockoutLogic.run(s).out.entries()], [["cy", 3]]);
  const asks = {};
  clock(s, T0);
  // Bo's behind Ann on points, so Bo goes first.
  assert.deepEqual(s.midSeason.queue.order, ["bo", "ann"]);
  assert.deepEqual(tap(s, asks, "ann", 3, "c2", "c6").first, ["bo"]);
  assert.deepEqual(own(s, "ann"), ["c0", "c1", "c2"]);
  const { first, told } = tap(s, asks, "bo", 3, "c5", "c6");
  assert.deepEqual(first, []);
  assert.deepEqual(told.map((x) => [x.playerId, x.tx, x.passed[0].castawayId]), [["ann", null, "c6"]]);
  // Bo's used his, so nobody's ahead of Ann now.
  assert.deepEqual(tap(s, asks, "ann", 3, "c2", "c7").first, []);
  assert.deepEqual([own(s, "ann"), own(s, "bo")], [["c0", "c1", "c7"], ["c3", "c4", "c6"]]);
});

test("it never matters who taps first: whatever order they pick in, everybody ends up with the same people", () => {
  // A small seeded generator, so a run that fails can be run again.
  const seeded = (n) => () => ((n = (n * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let seed = 1; seed <= 300; seed++) {
    const r = seeded(seed), pick = (list) => list[Math.floor(r() * list.length)];
    const teams = { cy: ["c6", "c7", "c8"], bo: ["c3", "c4", "c5"], ann: ["c0", "c1", "c2"] };
    const lost = Object.values(teams).flatMap((t) => t.filter(() => r() < 0.45));
    if (!lost.length) continue;
    const free = ["c9", "c10", "c11", "c12", "c13", "c14", "c15", "c16", "c17"];
    // (Nobody level, so "the best one free" is one person whoever asks.)
    const points = { 1: [["c1", WIN]], 2: [[pick(["c4", "c7"]), WIN], ...free.flatMap((id, i) => Array.from({ length: i + 1 }, () => [id, WIN]))] };
    // Who each wants for each place, a few people everybody's after, and the one person each would have instead.
    const wants = [];
    for (const drop of lost) {
      const who = Object.keys(teams).find((t) => teams[t].includes(drop));
      wants.push({ drop, who, add: pick(free.slice(0, 5).filter((id) => !wants.some((w) => w.who === who && w.add === id))) });
    }
    const instead = Object.fromEntries(Object.keys(teams).map((t) => [t, pick(free.filter((id) => !wants.some((w) => w.who === t && w.add === id)))]));
    const play1 = (order) => {
      const s = single({ through: 3, out: { 3: lost }, points }), asks = {};
      clock(s, T0);
      for (const w of order) {
        const places = A.open(s, w.who, 3).lossIds;
        if (!places.includes(w.drop)) assert.fail(`seed ${seed}: ${w.drop} isn't open`);
        // Somebody tapping sees who's still there, and who they've picked: whoever they want, else who they'd have instead, else the best one.
        const theirs = (asks[w.who] || []).map((a) => a.adds[0]);
        const there = (id) => !theirs.includes(id) && A.askProblem(s, w.who, 3, w.drop, [id]) === null;
        const add = [w.add, instead[w.who]].find(there) ?? s.castaways.map((c) => c.id).filter(there).sort((a, b) => W.castawayPoints(s, b) - W.castawayPoints(s, a))[0];
        tap(s, asks, w.who, 3, w.drop, [add, there(instead[w.who]) && add !== instead[w.who] ? instead[w.who] : undefined]);
      }
      clock(s, T0, asks);
      assert.equal(A.line(s, 3).length, 0, `seed ${seed}: every place is filled`);
      const had = s.castaways.filter((c) => c.ownerIds.length > 1);
      assert.deepEqual(had, [], `seed ${seed}: nobody's on two teams`);
      for (const t of Object.keys(teams)) assert.equal(own(s, t).length, 3, `seed ${seed}: ${t} has three`);
      return Object.fromEntries(Object.keys(teams).map((t) => [t, own(s, t).join()]));
    };
    // Each seat's own taps stay in their own order (its first is its first place); who taps when is anybody's.
    const shuffled = () => {
      const by = Object.keys(teams).map((t) => wants.filter((w) => w.who === t)).filter((l) => l.length).map((l) => [...l]);
      const out = [];
      while (by.some((l) => l.length)) out.push(pick(by.filter((l) => l.length)).shift());
      return out;
    };
    const first = play1(wants);
    for (let k = 0; k < 4; k++) assert.deepEqual(play1(shuffled()), first, `seed ${seed}`);
  }
});

test("anybody taps anything in any order, all season: nobody's on two teams, nobody's short while there's somebody to have, and what's waiting is as the league says", () => {
  const seeded = (n) => () => ((n = (n * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const seen = { waited: 0, beaten: 0, stayed: 0, back: 0, swaps: 0, refused: 0 };
  for (let seed = 1; seed <= 120; seed++) {
    const r = seeded(seed * 7919), pick = (list) => list[Math.floor(r() * list.length)];
    const order = pick(["leastPoints", "mostPoints", "rolling"]), swaps = pick([0, 1, 2]);
    const s = single({ through: 0, bot: r() < 0.3 ? "cy" : null, settings: { replenishOrderBy: order, replaceRule: pick(["always", "always", "whenShort"]), replenishAt: 1, waiverWindows: { schedule: pick(["every", "everyEpisode"]), every: 2, swaps } } });
    const who = ["ann", "bo", "cy"], asks = {};
    const holds = (what) => {
      const at = `seed ${seed}, ${what}`;
      assert.equal(W.due(s, now), null, `${at}: something's left for the clock`);
      for (const c of s.castaways) assert.ok(c.ownerIds.length < 2, `${at}: ${c.id} is on ${c.ownerIds}`);
      for (const p of who) assert.equal(own(s, p).length, 3, `${at}: ${p} has ${own(s, p)}`);
      const said = s.midSeason.queue?.in ?? {}, kept = Object.fromEntries(Object.entries(asks).filter(([, l]) => l.length));
      assert.deepEqual(Object.keys(said).sort(), Object.keys(kept).sort(), `${at}: who's waiting`);
      for (const p of Object.keys(kept)) assert.deepEqual(said[p], { out: kept[p].filter((a) => !a.swap).map((a) => a.dropId), swaps: kept[p].filter((a) => a.swap).length }, `${at}: ${p}'s`);
    };
    let now = T0;
    for (let n = 1; n <= 6; n++) {
      now = airs(n) + 12 * HOUR;
      const inn = s.castaways.filter((c) => c.status === "active");
      const gone = new Set(Array.from({ length: pick([0, 1, 2, 2]) }, () => pick(r() < 0.8 ? inn.filter((c) => c.ownerIds.length) : inn)?.id).filter(Boolean));
      play(s, n, [...gone], [[pick(inn).id, WIN]]);
      for (const k of Object.keys(asks)) delete asks[k];
      for (const x of clock(s, now, asks)) if (x.tx?.waited) seen.waited++;
      holds(`Episode ${n}'s results`);
      for (let k = 0; k < 14; k++) {
        now += r() * 11 * HOUR;
        if (now >= airs(n + 1)) break;
        const p = pick(who), w = A.window(s, p, null, now);
        if (!w) continue;
        const open = A.open(s, p, n).lossIds, made = A.made(s, p, n), mine = own(s, p).filter((id) => S.getCastaway(s, id).status === "active");
        const drop = pick([...open, ...open, ...made.map((x) => x.droppedCastawayId), ...(asks[p] ?? []).map((a) => a.dropId), ...(swaps ? mine : [])]);
        const free = s.castaways.filter((c) => c.status === "active" && !c.ownerIds.length).map((c) => c.id);
        if (!drop || !free.length) continue;
        const before = JSON.stringify([s.castaways, asks]);
        const res = r() < 0.2 ? A.unpick(s, p, n, drop, asks) : A.pick(s, p, n, drop, r() < 0.1 ? pick(s.castaways).id : pick(free), asks, { ifNot: r() < 0.4 ? pick(free) : undefined, now, by: r() < 0.1 ? "ann" : null });
        if (res.error) {
          seen.refused++;
          assert.equal(JSON.stringify([s.castaways, asks]), before, `seed ${seed}: refused (${res.error}), and something moved`);
          continue;
        }
        A.setAsks(s, n, asks, now);
        for (const x of clock(s, now, asks)) (seen.waited++, x.passed.length && seen.beaten++, !x.tx && seen.stayed++);
        holds(`${p}'s tap ${k} after Episode ${n}`);
      }
      now = airs(n + 1) + 60e3;
      clock(s, now, asks);
      holds(`Episode ${n + 1} on`);
      // Nobody plays short while there's somebody they could have (not somebody they've just let go: they come back by taking that back).
      const free = (p) => s.castaways.some((c) => c.status === "active" && !c.ownerIds.length && !A.letGo(s, p, n).has(c.id));
      for (const p of who) if (free(p)) assert.equal(A.open(s, p, n).count, 0, `seed ${seed}: ${p} plays short in Episode ${n + 1}`);
    }
    seen.swaps += s.midSeason.log.filter((x) => x.type === "trade").length;
    seen.back += s.midSeason.log.filter((x) => x.passed).length;
  }
  assert.ok(seen.waited > 60 && seen.beaten > 15 && seen.stayed > 3 && seen.swaps > 60, `the walk went where it should: ${JSON.stringify(seen)}`);
});

test("replacements anybody can have, under one-of-a-kind teams: there and then, two of them the same one, whoever goes first", () => {
  const s = single({ through: 3, out: { 3: ["c0", "c3"] }, settings: { waiverOwn: { replace: "shared" } } });
  assert.equal(A.inTurn(s, "replace"), false);
  assert.deepEqual(A.before(s, "bo", 3, "c3", T0), []);
  picked(A.take(s, "bo", 3, "c3", "c9"));
  picked(A.take(s, "ann", 3, "c0", "c9"));
  assert.deepEqual([own(s, "ann"), own(s, "bo")], [["c1", "c2", "c9"], ["c4", "c5", "c9"]]);
  assert.equal(W.due(s, T0), null);
});

test("somebody behind sees nothing of it: not that there's a turn, nor who's in it", () => {
  const s = single({ through: 3, out: { 3: ["c0", "c3"] } });
  const asks = {};
  clock(s, T0);
  tap(s, asks, "bo", 3, "c3", "c9");
  const behind = G.viewFor(s, "cy", 2);
  assert.equal(behind.midSeason.queue, undefined);
  assert.equal(JSON.stringify(behind.midSeason).includes("bo"), false);
  assert.ok(G.viewFor(s, "cy", 3).midSeason.queue);
  assert.ok(s.midSeason.queue, "and the league's own is as it was");
});

test("results put right: somebody who isn't out after all has nothing to wait for, and the order's read again", () => {
  const s = single({ through: 3, out: { 3: ["c0", "c3"] }, points: { 1: [["c4", WIN]] } });
  const asks = {};
  clock(s, T0);
  tap(s, asks, "bo", 3, "c3", "c9");
  S.removeElimination(s, "ep3", "c0");
  clock(s, T0, asks);
  assert.deepEqual(own(s, "bo"), ["c4", "c5", "c9"], "Ann has nobody to replace, so it's his");
  assert.deepEqual(line(s, 3), []);
});

test("what Home asks: whoever hasn't picked, never somebody who has and is waiting", () => {
  const s = single({ through: 3, out: { 3: ["c0", "c3", "c4"] }, points: { 1: [["c5", WIN]] } });
  const asks = {};
  clock(s, T0);
  const asked = (who) => actionItems(s, who, 3, { now: T0 }).filter((x) => x.kind === "pickup").map((x) => x.text);
  assert.deepEqual(asked("bo"), ["Replace c3 and c4"]);
  tap(s, asks, "bo", 3, "c3", "c9");
  assert.deepEqual(asked("bo"), ["Replace c4"]);
  tap(s, asks, "bo", 3, "c4", "c10");
  assert.deepEqual([asked("bo"), asked("ann")], [[], ["Replace c0"]]);
});
