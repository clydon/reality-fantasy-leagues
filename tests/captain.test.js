// A captain (BACKLOG 1186): one of yours counts twice, in a game it's switched on in. There's always one then, and nobody has to do anything. Until a seat chooses, it's the first it picked who's playing that
// episode: the order it picked in, kept however its team was made (a private draft's sheet, by turns, dealt, its own at its own pace, a late joiner's, one it was given, whoever comes in
// since). Whoever it chooses stays captain until it chooses another, and an episode they've gone home before, or sit out, is the next pick's. The twist: nobody twice in a row. Best ball and
// a whole team; what a screen works out before it's saved (game/captain.ts) is the server's answer. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, as node --test runs it */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const S = require("../src/lib/game/state-logic.js");
const G = require("../src/lib/game/game-spec/index.js");
const Bots = require("../src/lib/game/bot-logic.js");
const { captainAmong, mostOf } = jiti("../src/lib/game/captain.ts");
const { twistsOf } = jiti("../src/lib/game/game-twists.ts");
const { draftView } = jiti("../src/lib/game/draft-view.ts");
const { steady } = require("./fixtures/steady-points.js");
const C = require("../src/lib/game/start-gallery/index.js");
const W = require("../src/lib/game/game-words/index.js");
const { pageCtx } = jiti("../src/lib/game/capability-rows.ts");
const A = S.ActiveRosterLogic;

const CTX = {
  moments: [
    { id: "individualImmunity", label: "Won immunity", defaultPoints: { exclusive: 3, shared: 4 }, answeredBy: "research" },
    { id: "idolFound", label: "Found an idol", defaultPoints: 2, answeredBy: "research" },
    { id: "satOut", label: "Sat out", defaultPoints: -0.5, answeredBy: "research" },
  ],
  results: true, winner: true, roles: [], grouped: true, jury: true, phases: [{ id: "tribes" }, { id: "merged" }],
};
const shared = (count, each, captain = { times: 2 }, more = {}) => ({ preset: "weekly-lineup", get: { by: "draft", each, order: "blind", own: "shared" }, count, score: { by: "moments", points: null, captain }, ...more });
/** Eight castaways (C0 to C7), ann and bo, six episodes, nobody on a team yet. */
function league(spec) {
  const s = S.defaultState();
  S.updateSettings(s, "showId", "survivor");
  for (let i = 0; i < 8; i++) S.addCastaway(s, `C${i}`);
  s.players = ["ann", "bo"].map((id) => ({ id, name: id, color: "#000" }));
  s.draftOrder = ["ann", "bo"];
  S.updateSettings(s, "setupComplete", true);
  assert.deepEqual(S.setGame(s, spec, { ctx: CTX }), []);
  for (let n = 1; n <= 6; n++) S.ensureEpisodeNumber(s, n, false);
  return steady(s);
}
const ep = (s, n) => s.episodes.find((e) => e.number === n);
const cid = (s, i) => s.castaways[i].id;
const ids = (s, xs) => xs.map((i) => cid(s, i));
const no = (s, id) => s.castaways.findIndex((c) => c.id === id);
/** A private draft, turned over: each seat's picks in the order they tapped them. */
const drafted = (spec, ann, bo) => { const s = league(spec); assert.ok(S.BlindDraftLogic.reveal(s, { ann: ids(s, ann), bo: ids(s, bo) })); return s; };
/** Who's captain in episode `n`, by number ("C3" is 3); null: nobody. */
const cap = (s, n, who = "ann") => { const id = A.captainFor(s, ep(s, n).id, who); return id === null ? null : no(s, id); };
const total = (s, who) => S.computeScores(s).find((r) => r.playerId === who).total;
const lineup = (s, n, who, xs) => assert.ok(A.setLineup(s, ep(s, n).id, who, ids(s, xs)));
function results(s, n, events, gone) {
  for (const [i, type] of events) assert.ok(S.addScoringEvent(s, ep(s, n).id, type, cid(s, i)), type);
  if (gone !== undefined) S.addElimination(s, ep(s, n).id, cid(s, gone), "Voted Out");
}

test("the order somebody picked in is kept however their team was made, and the first of it is captain", () => {
  // A private draft: the order they tapped them, which is never the cast's own.
  const blind = drafted(shared({ best: 3 }, 3), [5, 2, 7], [2, 5, 7]);
  assert.deepEqual([S.PickOrder.of(blind, "ann"), S.PickOrder.of(blind, "bo")], [ids(blind, [5, 2, 7]), ids(blind, [2, 5, 7])]);
  assert.deepEqual([cap(blind, 1), cap(blind, 1, "bo")], [5, 2], "the same three, and two different captains");
  // By turns, and dealt: the draft's own log.
  const turns = league({ ...shared({ best: 2 }, 2), get: { by: "draft", each: 2, order: "snake", own: "exclusive" } });
  S.DraftLogic.forceStart(turns);
  for (const i of [6, 1, 0, 3]) S.DraftLogic.pick(turns, cid(turns, i));
  assert.deepEqual(turns.draftLog.map((e) => [no(turns, e.castawayId), e.playerId]), [[6, "ann"], [1, "bo"], [0, "bo"], [3, "ann"]]);
  assert.deepEqual([cap(turns, 1), cap(turns, 1, "bo")], [6, 1]);
  const dealt = league({ ...shared({ best: 2 }, 2), get: { by: "draft", each: 2, order: "draw", own: "shared" } });
  S.DraftLogic.forceStart(dealt);
  if (!dealt.draw) assert.ok(S.DrawLogic.draw(dealt, "seed"));
  assert.equal(A.captainFor(dealt, ep(dealt, 1).id, "ann"), dealt.draftLog.find((e) => e.playerId === "ann").castawayId, "the first out of the hat");
  // At your own pace: each picks their own.
  const pace = league(shared({ best: 3 }, 3));
  results(pace, 1, [[0, "idolFound"]], 7);
  S.GhostLogic.paceAll(pace, 1);
  assert.equal(S.GhostLogic.pickTeam(pace, "ann", ids(pace, [4, 0, 6])), null);
  assert.equal(cap(pace, 1), 4);
  // One given after the draft.
  const given = drafted(shared({ best: 2 }, 2), [0, 1], [1, 0]);
  given.players.push({ id: "di", name: "di", color: "#000", active: false });
  S.activatePlayer(given, "di", ids(given, [6, 4]));
  assert.equal(cap(given, 1, "di"), 6);
});

test("one who goes home: the next pick who's playing, from the episode after; a choice holds till they go", () => {
  const s = drafted(shared({ best: 2 }, 4), [3, 1, 6, 0], [0, 1, 2, 3]);
  results(s, 1, [[3, "individualImmunity"]], 3);
  assert.deepEqual([cap(s, 1), cap(s, 2)], [3, 1], "captain in the episode they left in, and not the one after");
  assert.ok(A.setCaptain(s, ep(s, 2).id, "ann", cid(s, 6)));
  assert.deepEqual([cap(s, 1), cap(s, 2), cap(s, 3)], [3, 6, 6], "theirs from there on, and nothing before it moves");
  results(s, 3, [], 6);
  assert.deepEqual([cap(s, 3), cap(s, 4)], [6, 1]);
  // Back to the first pick, asked for.
  assert.ok(A.setCaptain(s, ep(s, 4).id, "ann", cid(s, 0)));
  assert.equal(cap(s, 5), 0);
  assert.ok(A.setCaptain(s, ep(s, 5).id, "ann", null));
  assert.deepEqual([cap(s, 4), cap(s, 5)], [0, 1]);
  assert.match(A.validateCaptain(s, ep(s, 4).id, "ann", cid(s, 3)), /one of your team/, "nobody who's gone");
});

test("one who's benched: the next pick who's starting; back in the lineup, whoever was chosen has it again", () => {
  const s = drafted(shared({ start: 2 }, 4), [5, 2, 7, 0], [0, 1, 2, 3]);
  lineup(s, 1, "ann", [2, 7]);
  assert.equal(cap(s, 1), 2, "the first pick isn't starting");
  lineup(s, 1, "ann", [7, 5]);
  assert.equal(cap(s, 1), 5);
  assert.ok(A.setCaptain(s, ep(s, 1).id, "ann", cid(s, 7)));
  lineup(s, 2, "ann", [0, 2]);
  assert.deepEqual([cap(s, 1), cap(s, 2)], [7, 2]);
  lineup(s, 3, "ann", [0, 7]);
  assert.equal(cap(s, 3), 7);
  assert.equal(A.validateCaptain(s, ep(s, 3).id, "ann", cid(s, 2)), "Your captain is one of your starters");
  // Nothing of it is ever due, and a game with none never says a word.
  const { actionItems } = require("../src/lib/game/action-items.js");
  assert.deepEqual(actionItems(s, "ann", 0).filter((x) => x.kind === "lineup"), []);
});

test("a first lineup nobody set is their first picks, in the order they tapped them, so there's a captain in it", () => {
  const s = drafted(shared({ start: 2 }, 4), [5, 2, 7, 0], [0, 1, 2, 3]);
  assert.equal(Bots.draftFill(s), 2);
  assert.deepEqual(ep(s, 1).lineups.ann, ids(s, [5, 2]));
  assert.equal(cap(s, 1), 5);
  // A team made before the order was kept is left to its person, as it always was.
  const old = drafted(shared({ start: 2 }, 4), [5, 2, 7, 0], [0, 1, 2, 3]);
  old.players.forEach((p) => { delete p.teamOrder; });
  assert.equal(Bots.draftFill(old), 0);
});

test("whoever comes in since is last in line, whoever they're in for", () => {
  const s = drafted(shared({ best: 2 }, 3), [3, 1, 6], [0, 1, 2]);
  results(s, 1, [], 3);
  S.Core.removeOwner(s, cid(s, 3), "ann");
  S.Core.addOwner(s, cid(s, 4), "ann");
  s.midSeason = { ...(s.midSeason || {}), log: [{ id: "m1", kind: "replace", playerId: "ann", droppedCastawayId: cid(s, 3), addedCastawayId: cid(s, 4), episode: 1, at: "2099-01-01T00:00:00Z" }] };
  assert.deepEqual(S.PickOrder.of(s, "ann"), ids(s, [3, 1, 6, 4]));
  assert.deepEqual([cap(s, 1), cap(s, 2)], [3, 1], "their second pick, not who came in");
  results(s, 2, [], 1);
  results(s, 3, [], 6);
  assert.deepEqual([cap(s, 3), cap(s, 4)], [6, 4]);
});

test("best ball: doubled first, then the best few count; all of them, where all count", () => {
  const s = drafted(shared({ best: 2 }, 3), [0, 1, 2], [1, 0, 2]);
  // Ann: 4 doubled is 8, an 8 and a 4: her captain and the 8 count. Bo: 8 doubled, and a 4.
  results(s, 1, [[0, "idolFound"], [1, "individualImmunity"], [2, "idolFound"]]);
  assert.deepEqual([total(s, "ann"), total(s, "bo")], [16, 20], "no longer a tie");
  const lines = A.episodeScore(s, ep(s, 1), "ann").lines;
  assert.deepEqual(lines.map((l) => [no(s, l.castawayId), l.points, l.counted, l.captain]), [[0, 8, true, true], [1, 8, true, false], [2, 4, false, false]]);
  const all = drafted(shared({ best: 3 }, 3), [2, 1, 0], [1, 0, 2]);
  results(all, 1, [[0, "idolFound"], [1, "individualImmunity"], [2, "satOut"]]);
  assert.deepEqual([total(all, "ann"), total(all, "bo")], [10, 19], "a captain's loss counts double too");
  // Without one it's what it always was.
  const plain = drafted({ ...shared({ best: 2 }, 3), score: { by: "moments", points: null } }, [0, 1, 2], [1, 0, 2]);
  results(plain, 1, [[0, "idolFound"], [1, "individualImmunity"], [2, "idolFound"]]);
  assert.deepEqual([total(plain, "ann"), total(plain, "bo")], [12, 12]);
});

test("nobody twice in a row: the choice refused, the automatic one skips, and the only one left can be it again", () => {
  const s = drafted(shared({ best: 3 }, 3, { times: 2, rest: true }), [3, 1, 6], [0, 1, 2]);
  assert.deepEqual([1, 2, 3, 4].map((n) => cap(s, n)), [3, 1, 3, 1], "her first two picks turn about");
  // She chooses her third for Episode 2: theirs then, her first pick's the one after, and theirs again after that.
  assert.ok(A.setCaptain(s, ep(s, 2).id, "ann", cid(s, 6)));
  assert.deepEqual([1, 2, 3, 4].map((n) => cap(s, n)), [3, 6, 3, 6]);
  assert.equal(A.setCaptain(s, ep(s, 3).id, "ann", cid(s, 6)), false);
  assert.equal(A.validateCaptain(s, ep(s, 3).id, "ann", cid(s, 6)), "C6 was your captain last time. Pick somebody else this time");
  assert.equal(A.validateCaptain(s, ep(s, 3).id, "ann", cid(s, 1)), null);
  // Down to one: captain again and again.
  results(s, 1, [], 3);
  results(s, 2, [], 1);
  assert.deepEqual([cap(s, 2), cap(s, 3), cap(s, 4)], [6, 6, 6]);
  assert.equal(A.validateCaptain(s, ep(s, 4).id, "ann", cid(s, 6)), null);
  // In a lineup, it's of who's starting; and the walk over the season says what each episode says alone.
  const l = drafted(shared({ start: 2 }, 4, { times: 2, rest: true }), [5, 2, 7, 0], [0, 1, 2, 3]);
  lineup(l, 1, "ann", [5, 2]);
  lineup(l, 1, "bo", [0, 1]);
  assert.deepEqual([1, 2, 3].map((n) => cap(l, n)), [5, 2, 5]);
  assert.match(A.validateCaptain(l, ep(l, 2).id, "ann", cid(l, 5), ids(l, [5, 2])), /was your captain last time/);
  assert.equal(A.validateCaptain(l, ep(l, 2).id, "ann", cid(l, 5), ids(l, [5])), null, "starting only them");
  for (const n of [1, 2, 3]) results(l, n, [[5, "idolFound"], [2, "idolFound"], [0, "idolFound"]]);
  const alone = (who) => [1, 2, 3].reduce((t, n) => t + A.episodeScore(l, ep(l, n), who).total, 0);
  assert.deepEqual([total(l, "ann"), total(l, "bo")], [36, 20]);
  assert.deepEqual([alone("ann"), alone("bo")], [36, 20]);
  // A computer player's is its best, or its next best where that was theirs last time.
  const b = drafted(shared({ start: 2 }, 3, { times: 2, rest: true }), [5, 2, 7], [0, 1, 2]);
  b.players[1].automated = true;
  lineup(b, 1, "ann", [5, 2]);
  Bots.run(b);
  const first = cap(b, 1, "bo");
  results(b, 1, [[first, "individualImmunity"], [first, "individualImmunity"]]);
  Bots.run(b);
  assert.ok(ep(b, 2).lineups.bo.includes(cid(b, first)) && cap(b, 2, "bo") !== first);
  assert.equal(Bots.hasWork(b), false);
});

test("a late joiner's is their own first pick, from their own start; the twist never looks before it", () => {
  const s = drafted(shared({ best: 2 }, 3, { times: 2, rest: true }), [3, 1, 6], [0, 1, 2]);
  results(s, 1, [[4, "idolFound"]], 7);
  results(s, 2, [[4, "idolFound"]]);
  const p = S.RosterLogic.addPlayer(s, "cy", "#000", undefined, { late: true }) || s.players.at(-1);
  if (!p.lateJoin) p.lateJoin = { startEpisode: null, catchingUp: true };
  assert.equal(S.GhostLogic.begin(s, p.id, 2, ids(s, [4, 0, 5])), null);
  assert.deepEqual([cap(s, 2, p.id), cap(s, 3, p.id), cap(s, 4, p.id)], [4, 0, 4]);
  // Nobody else can see them, captain and all.
  const seen = S.GhostLogic.viewFor(s, "ann", 2);
  assert.equal(JSON.stringify(seen).includes(p.id), false);
});

test("at your own pace: in your copy it's as it was then, and nothing from a later episode says otherwise", () => {
  const s = league(shared({ best: 3 }, 3));
  results(s, 1, [[4, "idolFound"]]);
  results(s, 2, [[0, "idolFound"]], 4);
  results(s, 3, [[0, "idolFound"]], 0);
  S.GhostLogic.paceAll(s, 1);
  assert.equal(S.GhostLogic.pickTeam(s, "ann", ids(s, [4, 0, 6])), null);
  const mine = S.GhostLogic.viewFor(s, "ann", 1);
  assert.equal(A.captainFor(mine, ep(mine, 2).id, "ann"), cid(s, 4), "still captain: they go home in the one to watch");
  const t = twistsOf(mine, "ann", 2, new Map()).captain;
  assert.deepEqual([t.castawayId, t.among.length, t.order, t.named, t.rests, t.team, t.open], [cid(s, 4), 3, ids(s, [4, 0, 6]), null, null, true, true]);
  assert.equal(S.GhostLogic.applyAs(s, "ann", 1, ep(s, 2).id, (v) => { assert.ok(A.setCaptain(v, ep(v, 2).id, "ann", cid(s, 6))); return null; }), null);
  assert.deepEqual([cap(s, 1), cap(s, 2), cap(s, 3)], [4, 6, 6]);
});

test("a result put right never changes who was captain", () => {
  const s = drafted(shared({ best: 2 }, 3, { times: 2, rest: true }), [3, 1, 6], [6, 1, 3]);
  results(s, 1, [[3, "satOut"], [1, "idolFound"], [6, "individualImmunity"]]);
  results(s, 2, [[1, "idolFound"]]);
  const was = [1, 2, 3].flatMap((n) => [cap(s, n), cap(s, n, "bo")]);
  const before = total(s, "ann");
  s.episodes[0].scoringEvents = [];
  results(s, 1, [[3, "individualImmunity"]]);
  assert.notEqual(total(s, "ann"), before);
  assert.deepEqual([1, 2, 3].flatMap((n) => [cap(s, n), cap(s, n, "bo")]), was);
});

test("put in a game that's going, it starts with the next episode: nothing already played is scored again", () => {
  const s = drafted({ ...shared({ best: 2 }, 3), score: { by: "moments", points: null } }, [3, 1, 6], [6, 1, 3]);
  results(s, 1, [[3, "idolFound"], [6, "idolFound"]]);
  const was = [total(s, "ann"), total(s, "bo")];
  assert.deepEqual(S.setGame(s, { ...S.gameOf(s), score: { ...S.gameOf(s).score, captain: { times: 2, rest: true, from: 2 } } }, { ctx: CTX }), []);
  assert.deepEqual([total(s, "ann"), total(s, "bo")], was);
  assert.deepEqual([cap(s, 1), cap(s, 2), cap(s, 3)], [null, 3, 1]);
  assert.deepEqual(G.specOf(s.settings).score.captain, { times: 2, rest: true, from: 2 });
});

test("one goes on any team that wins on points, and comes off one that can't have it any more", () => {
  const plain = { ...shared({ best: 3 }, 3), score: { by: "moments", points: null }, rank: { by: "total" } };
  const on = G.withCaptain(plain, 2);
  assert.deepEqual([on.score.captain, G.withCaptain(on, 0).score.captain], [{ rest: true, times: 2 }, undefined], "switched on, nobody's captain twice in a row");
  const same = { ...on, score: { ...on.score, captain: { times: 2 } } };
  assert.deepEqual(G.withCaptain(same, 3).score.captain, { times: 3 }, "that taken off, it stays off");
  for (const s of [on, { ...on, get: { ...on.get, own: "exclusive", order: "snake" } }, { ...on, get: { ...on.get, each: 4 } }]) assert.equal(G.captainFits(s), s);
  for (const [s, why] of [[{ ...on, rank: { by: "worth" } }, "by worth"], [{ ...on, closes: "game" }, "locked a game at a time"], [{ ...on, score: { ...on.score, hits: "objective" } }, "each objective once"], [{ ...on, count: { all: true } }, "nothing to choose, by moments"]])
    assert.deepEqual([G.canCaptain(s), G.captainFits(s).score.captain], [false, undefined], why);
  assert.ok(G.canCaptain({ get: { by: "draft", each: 3, own: "shared" }, count: { all: true }, score: { by: "stats", points: {} }, rank: { by: "total" } }), "a sport's whole team");
});

const PAGE = { ctx: { ...pageCtx({ show: "Survivor", season: 51, rulebook: "survivor" }), couch: 4, pool: 18 }, pack: { episodes: { total: 13, aired: 0, next: { number: 1 } } } };
test("no game comes with one: it's switched on, and then it's never the same one twice in a row until that's taken off", () => {
  const page = C.pageFacts(PAGE, { show: "Survivor", line: { next: 1, total: 13, rest: 0 } });
  const base = (id) => C.baseSpec(C.baseById(id), { from: 1, to: null }, page), captain = (s) => G.fullSpec(s).score?.captain;
  for (const b of C.BASES) if (b.spec) for (const g of ((s) => (s.stages ? s.stages.map((x) => x.game).filter(Boolean) : [s]))(base(b.id))) assert.equal(captain(g), undefined, b.id);
  // (Salary cap has none: its page is three people and what they cost, no-screen.js.)
  assert.ok(!C.canPut(base("cap"), "captain", page));
  for (const id of ["fantasy", "h2h", "few", "bestball"]) {
    assert.ok(C.canPut(base(id), "captain", page), id);
    const on = C.applyChange(base(id), "captain", page);
    assert.deepEqual(captain(on), { rest: true, times: 2 }, id);
    assert.deepEqual(captain(C.setControl(on, "captain", "rest", false, page)), { times: 2 }, `${id}: taken off by itself`);
    assert.equal(captain(C.dropChange(on, "captain", page)), undefined, id);
  }
  // Who can have whom changed, it's as it was: on or off.
  const own = (s, v) => C.setControl(s, "draft", "own", v, page), on = C.applyChange(base("fantasy"), "captain", page);
  assert.deepEqual([captain(own(base("fantasy"), "exclusive")), captain(own(own(base("fantasy"), "exclusive"), "shared")), captain(own(on, "exclusive"))], [undefined, undefined, { rest: true, times: 2 }]);
  // Randomize: one of its twists, now and then, and the same way.
  let some = 0, all = 0;
  for (let i = 0; i < 200; i++) {
    const r = G.rollSpec(PAGE, {}, `captain${i}`);
    for (const g of r.spec?.stages ? r.spec.stages.map((x) => x.game).filter(Boolean) : r.spec ? [r.spec] : []) {
      if (!G.canCaptain(G.fullSpec(g))) continue;
      all++;
      if (captain(g)) { some++; assert.equal(captain(g).rest, true, `roll ${i}`); }
    }
  }
  assert.ok(some > 0 && some < all / 2, `${some} of ${all}`);
});

test("one typed in words has one when the words ask for it, and the same one can stay only when they say so", () => {
  const made = (words, captain) => G.fullSpec(W.checkDraft({ game: { preset: "weekly-lineup", get: { by: "draft", each: 5, order: "blind", own: "shared" }, count: { start: 3 }, ...(captain ? { score: { by: "moments", points: null, captain } } : {}) }, said: [{ part: "count.start", quote: "start 3" }, ...(captain ? [{ part: "score.captain", quote: "captain" }] : [])] }, { ctx: PAGE.ctx, words }).spec).score.captain;
  assert.equal(made("everyone picks 5 in secret, start 3"), undefined);
  assert.deepEqual(made("everyone picks 5 in secret, start 3, a captain scores double", { times: 2 }), { times: 2, rest: true });
  assert.deepEqual(made("everyone picks 5 in secret, start 3, a captain scores double, can't pick the same captain twice in a row", { times: 2 }), { times: 2, rest: true });
  assert.deepEqual(made("everyone picks 5 in secret, start 3, a captain scores double, you can keep the same captain", { times: 2 }), { times: 2 });
});

test("a draft the app turns to shared, for there aren't enough to go round, has a captain only if it had one", () => {
  const spec = { preset: "weekly-lineup", get: { by: "draft", each: 5, order: "snake", own: "exclusive" }, count: { start: 2 }, score: { by: "moments", points: null }, extras: { draft: { at: null, timer: 0, away: "wait", opens: "start" } } };
  for (const [x, captain] of [[spec, undefined], [G.withCaptain(spec, 2), { rest: true, times: 2 }]]) {
    const s = league(x);
    assert.equal(S.settleDraftShare(s).was, "snake");
    assert.deepEqual([S.gameOf(s).get.own, G.specOf(s.settings).score.captain], ["shared", captain]);
  }
});

test("what a screen works out before it's saved is what the server says", () => {
  const pick = (xs, n) => xs[n % xs.length];
  for (let k = 0; k < 60; k++) {
    const rest = k % 2 === 1;
    const order = [0, 1, 2, 3, 4, 5].map((i) => (i * (k % 5 === 4 ? 1 : 5) + k) % 6).filter((x, i, a) => a.indexOf(x) === i).slice(0, 4);
    const s = drafted(shared({ start: 2 }, order.length, { times: 2, ...(rest ? { rest: true } : {}) }), order, order);
    lineup(s, 1, "ann", [order[0], order[1]]);
    const two = [pick(order, k), pick(order, k + 1 + (k % 2))].filter((x, i, a) => a.indexOf(x) === i);
    lineup(s, 2, "ann", two);
    const named = k % 3 ? cid(s, pick(two, k)) : null;
    const view = twistsOf(s, "ann", 2, new Map()).captain;
    const mine = captainAmong(ids(s, two), view, named);
    if (named) A.setCaptain(s, ep(s, 2).id, "ann", named);
    assert.equal(mine, A.captainFor(s, ep(s, 2).id, "ann"), `case ${k}`);
  }
});

test("somebody else's captain shows where their lineup does, and nowhere else", () => {
  const { lockedMatchup } = jiti("../src/lib/game/week-view.ts");
  const s = drafted(shared({ start: 2 }, 3), [5, 2, 7], [2, 5, 7]);
  lineup(s, 1, "ann", [5, 2]);
  lineup(s, 1, "bo", [5, 7]);
  A.setCaptain(s, ep(s, 1).id, "bo", cid(s, 7));
  const at = (now, canChange) => lockedMatchup(s, "ann", { episode: 1, opponent: "bo" }, now, canChange);
  // Head to head on a show: who bo starts is bo's till it locks for the two of them, and so is the captain.
  assert.deepEqual([at().theirs, at().captains], [null, { mine: cid(s, 5), theirs: null }]);
  // Starters kept secret until they lock: nothing of bo's, then as each one's game begins, theirs alone.
  s.settings.hideStartersUntilLock = true;
  assert.equal(at(), null);
  const e = ep(s, 1);
  Object.assign(e, { airsAt: "2026-12-22T01:15:00Z", gameStarts: { g1: { at: "2026-12-20T18:00:00Z" }, g2: { at: "2026-12-22T01:15:00Z" } }, holdingGames: { [cid(s, 5)]: ["g1"], [cid(s, 7)]: ["g2"] } });
  const one = at(Date.parse("2026-12-20T20:00:00Z"));
  assert.deepEqual([one.theirs, one.hidden, one.captains.theirs], [[cid(s, 5)], 1, null], "bo's captain is the one still to start: said by nothing");
  e.lineupsLocked = true;
  const late = Date.parse("2026-12-22T02:00:00Z");
  assert.deepEqual([at(late).captains.theirs, at(late, () => true).captains.theirs], [null, null], "aired, and one of them hasn't watched it yet");
  assert.equal(at(late, () => false).captains.theirs, cid(s, 7));
  // A game with no captain says nothing of one.
  const none = drafted(shared({ start: 2 }, 3, undefined, { score: { by: "moments", points: null } }), [5, 2, 7], [2, 5, 7]);
  assert.equal("captains" in lockedMatchup(none, "ann", { episode: 1, opponent: "bo" }), false);
});

test("a private draft turned over: yours is in the order you picked, your captain first; nobody else's says an order", () => {
  const s = drafted(shared({ best: 3 }, 3), [5, 2, 7], [7, 5, 2]);
  const of = (me) => draftView({ leagueId: "L", name: "Few", gameType: "weekly-lineup", gameName: "Few", yourRole: "member" }, s, me, null, (p) => p, { queue: [], mine: null }, () => null);
  const team = (v, who) => v.teams.find((t) => t.playerId === who).castawayIds.map((id) => no(s, id));
  const v = of("ann");
  assert.equal(v.captain, 2);
  assert.deepEqual([team(v, "ann"), team(v, "bo")], [[5, 2, 7], [2, 5, 7]], "theirs is the cast's order: who they picked first is their captain, and theirs to say");
  assert.deepEqual(team(of("bo"), "bo"), [7, 5, 2]);
});

test("the reveal: your captain's points are doubled, and it says it was them", () => {
  const { revealIn } = jiti("../src/lib/game/episode-view.ts");
  const s = drafted(shared({ best: 2 }, 3), [5, 2, 7], [2, 5, 7]);
  results(s, 1, [[5, "individualImmunity"], [2, "idolFound"]], 0);
  const got = revealIn({ leagueId: "g", name: "Pick a few", gameName: "g", gameType: "active-roster" }, s, "ann", 1, () => null).lineup;
  const five = got.starters.find((x) => x.name === "C5");
  const two = got.starters.find((x) => x.name === "C2");
  assert.deepEqual([five.captain, five.tag.word, five.points], [2, "Captain ×2", 2 * five.items.reduce((t, i) => t + i.points, 0)]);
  assert.deepEqual(["captain" in two, two.points], [false, two.items.reduce((t, i) => t + i.points, 0)]);
});

test("the most a team could have made has the best of them captain", () => {
  const { bestLineup } = jiti("../src/new/show/season-story.ts");
  // Her captain's 5, counted as 10; a 7 beside it, and a 9 left on the bench: 9 twice and the 7 was there to be had.
  const week = { episode: 1, started: [{ id: "a", points: 10 }, { id: "b", points: 7 }], bench: [{ id: "c", points: 9 }, { id: "d", points: -2 }], captain: { id: "a", times: 2 } };
  assert.equal(mostOf(week, 2), 25);
  assert.equal(mostOf({ ...week, captain: null }, 2), 19, "a game with none: the best two, as they counted");
  assert.equal(mostOf({ started: [{ id: "a", points: -4 }], bench: [], captain: { id: "a", times: 2 } }, 1), 0);
  assert.deepEqual([bestLineup({ weeks: [week] }, 2).best, bestLineup({ weeks: [week] }, 2).pct], [25, 68]);
});

test("an episode's plays say whose face wears the ×2, and how many times over theirs counted with the episode's own", () => {
  const { playsOf } = jiti("../src/lib/game/glance.ts");
  const week = { episode: 1, started: [{ id: "a", points: 20, why: [] }, { id: "b", points: 7, why: [] }], bench: [], captain: { id: "a", times: 2 }, times: 2, total: 27 };
  const rows = (w) => playsOf({ field: [{ playerId: "p", row: { weeks: [w] }, picks: [] }] }, { table: [], plays: { rows: {} } }, 1)[0].plays.map((x) => [x.id, x.captain ?? null, x.times ?? null]);
  assert.deepEqual(rows(week), [["a", 2, 4], ["b", null, 2]]);
  assert.deepEqual(rows({ ...week, captain: null, times: 1 }), [["a", null, null], ["b", null, null]], "a game with none: nobody wears it");
});
