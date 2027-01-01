// Money (docs/PLAN-start-a-game-gpt.md track C, C6): a bank everyone starts with (score.bank: its stakes drawn from it, and with
// `out` whoever runs out is out), a stake's odds (ask[].odds: even money, A8's, or the pool, the couch's own: the wrong stakes split
// between the right ones by their stakes), and a stake as a line of its own beside the question's points, so a wager goes with a share,
// a rollover or a shrink, and a parlay multiplies a staked leg. Their shape, words and settings; the sequence's stake lines; grading
// on a made-up season whose every number is worked out by hand below; the walk of a bank that runs out. Tracker row p24. Run with
// `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const S = require("../src/lib/game/state-logic.js");
const G = require("../src/lib/game/game-spec/index.js");
const Seq = require("../src/lib/game/sequence/index.js");

const A = S.AnswerLogic;
const CTX = {
  moments: [{ id: "idolFound", label: "Found an idol", defaultPoints: 2, answeredBy: "research" }],
  results: true, winner: true, roles: [], grouped: true, jury: true, phases: [],
};
const BOOT = { id: "boot", ask: "Who goes home?", answer: "person", points: 10, asked: "each", settle: { by: "results", take: "out" } };
const IDOL = { id: "idol", ask: "An idol found?", answer: "yesNo", points: 2, asked: "each", settle: { by: "moment", moment: "idolFound", take: "happened" } };
const game = (ask, score = {}, rank = { by: "total" }) => ({ spec: 1, get: { by: "none" }, count: null, score: { by: "answers", ...score }, rank, ask });
const problems = (s) => G.specProblems(s, CTX).map((p) => `${p.at}: ${p.problem}`);
const ats = (s) => G.specProblems(s, CTX).map((p) => p.at);
const WORDS = { show: "Survivor 51", castaway: "castaway", moments: CTX.moments };

/** A game of questions on Survivor with ten castaways and `players`, made `spec` through setGame. */
function league(spec, players = ["ann", "bo", "cy", "di"]) {
  const s = S.defaultState();
  S.ensureNextEpisode(s);
  S.updateSettings(s, "showId", "survivor");
  S.updateSettings(s, "leagueTypeId", "questions");
  for (let i = 0; i < 10; i++) S.addCastaway(s, `Castaway ${i}`);
  s.players = players.map((id) => ({ id, name: id, color: "#000" }));
  S.updateSettings(s, "setupComplete", true);
  assert.deepEqual(S.setGame(s, spec, { ctx: CTX }), []);
  return s;
}
const cid = (s, i) => s.castaways[i].id;
/** Episode n's results: who went home (castaway indexes) and who found an idol; none of either, a quiet night. */
function results(s, n, outs, idols = []) {
  const e = S.ensureEpisodeNumber(s, n, false);
  for (const i of outs) S.addElimination(s, e.id, cid(s, i), "Voted Out");
  for (const i of idols) S.addScoringEvent(s, e.id, "idolFound", cid(s, i));
  if (!outs.length && !idols.length) S.EpisodeLogic.setNoExit(s, e.id, true);
}
/** Stakes on one question at an episode: { player: [answer (a castaway index, or as it is), stake] }. */
const bets = (s, question, n, by) =>
  Object.entries(by).map(([playerId, [a, stake]]) => ({ playerId, question, episode: n, answer: { answer: Number.isInteger(a) ? cid(s, a) : a, stake } }));
const obj = (m) => Object.fromEntries(m || []);

test("its shape: a bank, a stake's odds, a stake beside a share, a rollover, a shrink or a parlay; what's refused", () => {
  // p24: a stake beside a split pot.
  assert.deepEqual(problems(game([{ ...BOOT, wager: 5, share: "split" }])), []);
  assert.deepEqual(problems(game([{ ...IDOL, wager: 3, rollover: true, share: "only" }])), []);
  const WIN = { id: "win", ask: "Who wins?", answer: "person", points: 10, closes: "finale", shrink: { points: 1, per: "episode" }, settle: { by: "results", take: "winner" } };
  assert.deepEqual(problems(game([{ ...WIN, wager: "total" }])), []);
  // A parlay's staked leg.
  assert.deepEqual(problems(game([{ ...BOOT, wager: 5 }, IDOL], { parlays: [{ of: ["boot", "idol"], times: 2 }] })), []);
  // The odds: even or the pool, only on a stake.
  assert.deepEqual(problems(game([{ ...BOOT, wager: "total", odds: "pool" }])), []);
  assert.deepEqual(problems(game([{ ...BOOT, odds: "pool" }])), ["ask[0].odds: Only a stake has odds: give it a wager"]);
  const ODDS_WHY = "ask[0].odds: A right stake pays even money, a share of the pool, or a fixed number of times its stake back, or by how likely it is: even, pool, likely, or more than 1 up to 10 in halves (3 is the stake back and twice it won)";
  assert.deepEqual(problems(game([{ ...BOOT, wager: 5, odds: "long" }])), [ODDS_WHY]);
  // Round e3b: or a fixed payout, what a right stake returns, times: more than 1, up to 10, in halves.
  for (const odds of [1.5, 2, 2.5, 3, 10]) assert.deepEqual(problems(game([{ ...BOOT, wager: 5, odds }])), [], `x${odds}`);
  for (const odds of [1, 0, -2, 10.5, 2.25, Infinity]) assert.deepEqual(problems(game([{ ...BOOT, wager: 5, odds }])), [ODDS_WHY], `x${odds}`);
  assert.deepEqual(problems(game([{ ...BOOT, odds: 3 }])), ["ask[0].odds: Only a stake has odds: give it a wager"]);
  assert.deepEqual([G.oddsTimes({ ...BOOT, wager: 5 }), G.oddsTimes({ ...BOOT, wager: 5, odds: "even" }), G.oddsTimes({ ...BOOT, wager: 5, odds: 3 }), G.oddsTimes({ ...BOOT, wager: 5, odds: "pool" }), G.oddsTimes(BOOT)], [2, 2, 3, null, null]);
  // A bank: 1 to 10,000 to start, out or not, on a game with a stake, ranked by its points (or last one standing when it's out).
  const bank = (b, rank, ask = [{ ...BOOT, wager: "total" }]) => game(ask, { bank: b }, rank);
  assert.deepEqual(problems(bank({ start: 500 })), []);
  assert.deepEqual(problems(bank({ start: 500, out: true }, { by: "standing" })), []);
  assert.deepEqual(problems(bank({ start: 500, out: true })), [], "out, ranked by the total: whoever's out is on nothing");
  assert.deepEqual(problems(bank({ start: 500, out: false })), []);
  assert.deepEqual(problems(bank({ start: 0 })), ["score.bank.start: A bank starts with 1 to 10,000"]);
  assert.deepEqual(problems(bank({ start: 10001 })), ["score.bank.start: A bank starts with 1 to 10,000"]);
  assert.deepEqual(problems(bank({ start: 500, out: "yes" })), ["score.bank.out: A bank at zero is out (true), or plays on (false)"]);
  assert.deepEqual(problems(bank(500)), ["score.bank: A bank is { start: 1 to 10,000, out?: true, bonus?: 1 to 1,000, most?: 1 to 10,000, one?: fewer than the bonus }"]);
  assert.deepEqual(problems(bank({ start: 500 }, { by: "total" }, [BOOT])), ["score.bank: A bank is for stakes: stake on at least one question (a wager)"]);
  assert.deepEqual(problems(bank({ start: 500 }, { by: "matchups" })), ["score.bank: Head to head and weeks won read what each episode adds, and a bank's start is there before any: rank by the total"]);
  assert.deepEqual(problems(bank({ start: 500 }, { by: "total", race: { to: 500 } })), ["score.bank: A race with a bank runs past its start: to more than 500"]);
  assert.deepEqual(problems(bank({ start: 500 }, { by: "total", race: { to: 501 } })), []);
  assert.ok(ats(bank({ start: 500, more: 1 })).includes("score.bank.more"), "only start, out, bonus and most");
  // Last one standing needs something that knocks players out: a bank that's out does, one that plays on doesn't.
  assert.ok(ats(bank({ start: 500 }, { by: "standing" })).includes("rank.by"));
  // A bank is a game of questions': a draft's points are its team's.
  assert.ok(ats({ ...G.PRESETS.outlast, score: { ...G.PRESETS.outlast.score, bank: { start: 500 } } }).includes("score.bank"));
  // A stake against the bot's call is still refused (it's on your own call).
  assert.ok(ats(game([{ ...BOOT, wager: 5, beat: { by: "bot" } }])).includes("ask[0].beat"));
  for (const s of [bank({ start: 500, out: true }, { by: "standing" }), game([{ ...BOOT, wager: 5, share: "split" }])]) {
    assert.equal(G.typeOf(s), "questions");
    assert.deepEqual(G.specWaitsFor(s), []);
  }
  // Read the one way.
  assert.deepEqual(G.bankOf(bank({ start: 500 })), { start: 500, out: false, bonus: 0, most: null, one: null });
  assert.deepEqual(G.bankOf(bank({ start: 500, out: true }, { by: "standing" })), { start: 500, out: true, bonus: 0, most: null, one: null });
  assert.equal(G.bankOf(game([BOOT])), null);
  assert.equal(G.answerParts(bank({ start: 500 })), null, "a bank that plays on knocks nobody out: nothing to walk");
  assert.equal(G.answerParts(bank({ start: 500, out: true }, { by: "standing" })).broke, true);
  assert.equal("broke" in G.answerParts(game([BOOT], { lives: 2 }, { by: "standing" })), false, "every game before C6 reads its parts as it did");
  assert.equal(G.drawsOnBank({ ...BOOT, wager: 5 }, null), false);
  assert.equal(G.drawsOnBank({ ...BOOT, wager: 5 }, { start: 500 }), true);
  assert.equal(G.drawsOnBank({ ...BOOT, wager: "total" }, null), true);
  assert.equal(G.drawsOnBank(BOOT, { start: 500 }), false);
});

test("its settings, both ways: a bank in questionsBank, odds with the questions", () => {
  const spec = G.fullSpec(game([{ ...BOOT, wager: "total", odds: "pool" }, { ...IDOL, wager: 5 }], { bank: { start: 500, out: true } }, { by: "standing" }));
  const st = G.settingsOf(spec);
  assert.deepEqual(st.questionsBank, { start: 500, out: true });
  assert.equal(st.questions[0].odds, "pool");
  const back = G.specOf(st);
  assert.deepEqual(back.score, { by: "answers", bank: { start: 500, out: true } });
  // Last one standing is said where only the bank knocks players out (lives or cuts imply it).
  assert.equal(st.questionsRank, "standing");
  assert.equal(back.rank.by, "standing");
  assert.equal(G.specOf(G.settingsOf(G.fullSpec(game([{ ...BOOT, wager: "total" }], { bank: { start: 500, out: true } })))).rank.by, "total");
  assert.deepEqual(back.ask, spec.ask);
  assert.equal(G.settingsOf(G.fullSpec(game([{ ...BOOT, wager: 5 }]))).questionsBank, undefined);
});

test("its words: the stake beside a share, the pool's odds, the bank", () => {
  const d = (s) => G.describeSpec(G.fullSpec(s), WORDS);
  // p24.
  const p24 = d(game([{ ...BOOT, wager: 5, share: "split" }]));
  assert.match(p24.sentence, /10 points each time, split between everyone right\. Stake up to 5 points on it: double or nothing\.$/);
  assert.ok(p24.rules.some((r) => r.endsWith("The points are a pot, split between everyone who gets it right: the fewer of you, the more each gets. Your stake stays yours: it isn't shared, carried over or shrunk.")), p24.rules.join("\n"));
  // A bank that's out, every stake the pool's.
  const pool = d(game([{ ...BOOT, wager: "total", odds: "pool" }, { ...IDOL, wager: "total", odds: "pool" }], { bank: { start: 500, out: true } }, { by: "standing" }));
  assert.match(pool.sentence, /Stake any of your bank on each: right, a share of the wrong stakes; wrong, you lose it\. Everyone starts with a bank of 500 points\. Run out and you're out\. Last one standing wins\.$/);
  assert.ok(pool.rules.includes("Before each episode: Who goes home? 10 points if you're right. Stake any of your bank on it: right, you take a share of the wrong stakes, by how much you staked; wrong, you lose it. If nobody's right, every stake comes back."), pool.rules.join("\n"));
  assert.ok(pool.rules.includes("Everyone starts with a bank of 500 points, and every stake comes out of it: you can't stake more than you have left, less what's still riding on answers to be settled. Run out and you're out."));
  assert.ok(pool.rules.some((r) => r.startsWith("Last one standing wins:")));
  // Out, ranked by the total: once one is left it's over.
  const outTotal = d(game([{ ...BOOT, wager: "total" }], { bank: { start: 500, out: true } }));
  assert.ok(outTotal.rules.includes("Once you're out you answer nothing more: your bank stays empty. Once one of you is left, or none, it's over."), outTotal.rules.join("\n"));
  assert.ok(outTotal.rules.includes("Most points wins."));
  // A bank that plays on, ranked by the total; a fixed stake of it.
  const on = d(game([{ ...BOOT, wager: 50 }], { bank: { start: 500 } }));
  assert.match(on.sentence, /Stake up to 50 points of your bank on it: double or nothing\. Everyone starts with a bank of 500 points\.$/);
  assert.ok(on.rules.includes("Everyone starts with a bank of 500 points, and every stake comes out of it: you can't stake more than you have left, less what's still riding on answers to be settled. Run out and you can still answer, with nothing to stake."));
  assert.ok(on.rules.includes("Most points wins."));
  // A parlay's staked leg.
  const parlay = d(game([{ ...BOOT, wager: 5 }, IDOL], { parlays: [{ of: ["boot", "idol"], times: 2 }] }));
  assert.ok(parlay.rules.includes('A parlay: right on "Who goes home?" and "Is an idol found?" together, and your points on them are double. A stake you win on them is too.'), parlay.rules.join("\n"));
  // A wager alone reads as it always did.
  const alone = d(game([{ ...BOOT, wager: 5 }]));
  assert.match(alone.sentence, /10 points for each right answer\. Stake up to 5 points on it: double or nothing\.$/);
  assert.ok(alone.rules.includes("Before each episode: Who goes home? 10 points if you're right. Stake up to 5 points on it: right, you win them too; wrong, you lose them."));
});

test("the sequence's stakes: even money, and the pool", () => {
  const list = [{ playerId: "a", stake: 5, right: true }, { playerId: "b", stake: 3, right: false }, { playerId: "c", stake: 2, right: true }];
  assert.deepEqual(obj(Seq.stakes(list, "even")), { a: 5, b: -3, c: 2 });
  // The pool: the wrong stakes (3) split between the right ones by their stakes (5 and 2 of 7): 15/7 = 2.14, 6/7 = 0.86.
  assert.deepEqual(obj(Seq.stakes(list, "pool")), { a: 2.14, b: -3, c: 0.86 });
  // Nobody right: every stake comes back; everyone right: nothing to win.
  assert.deepEqual(obj(Seq.stakes([{ playerId: "a", stake: 5, right: false }], "pool")), {});
  assert.deepEqual(obj(Seq.stakes([{ playerId: "a", stake: 5, right: true }, { playerId: "b", stake: 1, right: true }], "pool")), {});
  assert.deepEqual(obj(Seq.stakes([{ playerId: "a", stake: 5, right: false }], "even")), { a: -5 });
  // The pool's shares add up to the pot exactly: 20 three ways is 6.67, 6.67 and 6.66 (the cents left over to the first); 10 three
  // ways 3.34, 3.33, 3.33.
  const three = (pot) => [...["a", "b", "c"].map((playerId) => ({ playerId, stake: 1, right: true })), { playerId: "d", stake: pot, right: false }];
  assert.deepEqual(obj(Seq.stakes(three(20), "pool")), { a: 6.67, b: 6.67, c: 6.66, d: -20 });
  assert.deepEqual(obj(Seq.stakes(three(10), "pool")), { a: 3.34, b: 3.33, c: 3.33, d: -10 });
  // By the largest remainder: stakes of 1 and 2 on a pot of 1: 0.333 and 0.667, so 0.33 and 0.67.
  assert.deepEqual(obj(Seq.stakes([{ playerId: "a", stake: 1, right: true }, { playerId: "b", stake: 2, right: true }, { playerId: "c", stake: 1, right: false }], "pool")), { a: 0.33, b: 0.67, c: -1 });
  assert.deepEqual(obj(Seq.plus(new Map([["a", 10], ["b", 3.33]]), new Map([["a", -3], ["c", 2], ["b", 0.005]]))), { a: 7, b: 3.34, c: 2 });
});

test("graded: a stake beside a split pot (p24), the pool from a bank, a rollover carried on its points alone, a staked parlay", () => {
  // p24: ten castaways; Episode 1, Castaway 9 goes home.
  let s = league(game([{ ...BOOT, wager: 5, share: "split" }]));
  results(s, 1, [9]);
  results(s, 2, []);
  // ann, bo and di right (the 10-point pot three ways: 3.33 each), ann staking 5, bo 2, di nothing; cy wrong, staking 4.
  // Episode 2 a quiet night: nobody went home, so it doesn't count either way, every stake back.
  let g = A.grade(s, [...bets(s, "boot", 1, { ann: [9, 5], bo: [9, 2], cy: [8, 4], di: [9, 0] }), ...bets(s, "boot", 2, { ann: [1, 5], cy: [2, 4] })]);
  assert.deepEqual(obj(g.earned.get("boot|1")), { ann: 8.33, bo: 5.33, di: 3.33, cy: -4 });
  assert.deepEqual(obj(g.earned.get("boot|2")), {});
  assert.deepEqual(obj(g.points), { ann: 8.33, bo: 5.33, di: 3.33, cy: -4 });

  // A bank of 100, any of it staked, at the pool's odds. ann and di right (10 points each); the wrong stakes, bo's 20 and cy's 40, are
  // a pot of 60 split by the right ones' stakes (ann's 30 and di's 10 of 40): ann 45, di 15.
  s = league(game([{ ...BOOT, wager: "total", odds: "pool" }], { bank: { start: 100 } }));
  results(s, 1, [9]);
  g = A.grade(s, bets(s, "boot", 1, { ann: [9, 30], bo: [8, 20], cy: [7, 40], di: [9, 10] }));
  assert.deepEqual(obj(g.earned.get("boot|1")), { ann: 55, di: 25, bo: -20, cy: -40 });
  assert.deepEqual(obj(g.points), { ann: 155, bo: 80, cy: 60, di: 125 });
  // Every seat starts with the bank, answers or not.
  assert.deepEqual(obj(A.grade(s, []).points), { ann: 100, bo: 100, cy: 100, di: 100 });

  // An idol found? 2 points, only the only one right, rolling over, a stake of up to 3 beside it. Episode 1, Castaway 0 finds one: ann
  // and bo both right (nobody's points: they roll over) and win their stakes (3 and 1), cy wrong (loses 2). Episode 2, none found: ann
  // the only one right on "no", the window worth 4 (its 2 and the 2 carried), and her stake of 2: 6. The stakes won in Episode 1
  // don't stop the carry: it's on the points alone.
  s = league(game([{ ...IDOL, share: "only", rollover: true, wager: 3 }]));
  results(s, 1, [9], [0]);
  results(s, 2, [8]);
  g = A.grade(s, [...bets(s, "idol", 1, { ann: ["yes", 3], bo: ["yes", 1], cy: ["no", 2] }), ...bets(s, "idol", 2, { ann: ["no", 2], bo: ["yes", 0] })]);
  assert.deepEqual([g.worth.get("idol|1"), g.worth.get("idol|2")], [2, 4]);
  assert.deepEqual(obj(g.earned.get("idol|1")), { ann: 3, bo: 1, cy: -2 });
  assert.deepEqual(obj(g.earned.get("idol|2")), { ann: 6 });

  // A parlay of who goes home (a stake of up to 5) and an idol found, doubled. ann right on both: (10 + 5) x 2 and 2 x 2. bo right on
  // who goes home only: 15. cy wrong on who goes home (loses 5), right on the idol: 2.
  s = league(game([{ ...BOOT, wager: 5 }, IDOL], { parlays: [{ of: ["boot", "idol"], times: 2 }] }));
  results(s, 1, [9], [0]);
  g = A.grade(s, [
    ...bets(s, "boot", 1, { ann: [9, 5], bo: [9, 5], cy: [8, 5] }),
    ...["ann", "bo", "cy"].map((p, i) => ({ playerId: p, question: "idol", episode: 1, answer: ["yes", "no", "yes"][i] })),
  ]);
  assert.deepEqual(obj(g.earned.get("boot|1")), { ann: 30, bo: 15, cy: -5 });
  assert.deepEqual(obj(g.earned.get("idol|1")), { ann: 4, cy: 2 });
});

test("a stake is held to what's left of a bank, as answered", () => {
  const q = G.fullQuestion({ ...BOOT, wager: 5 });
  assert.equal(G.answerProblem(q, { answer: "x", stake: 5 }, null), null, "with no bank, up to the wager");
  assert.equal(G.answerProblem(q, { answer: "x", stake: 5 }, null, { most: 3.5 }), "Stake 0 to 3 points");
  assert.equal(G.answerProblem(q, { answer: "x", stake: 3 }, null, { most: 3.5 }), null);
  assert.equal(G.answerProblem(q, { answer: "x", stake: 4 }, null, { most: 40 }), null);
  assert.equal(G.answerProblem(q, { answer: "x", stake: 6 }, null, { most: 40 }), "Stake 0 to 5 points");
  assert.equal(G.answerProblem(q, { answer: "x", stake: 1 }, null, { most: 0 }), "You have no points to stake yet: stake 0");
});

test("a bank that runs out: out at nothing, their answers after it counting for nobody, the last one standing", () => {
  const spec = game([{ ...BOOT, wager: "total" }], { bank: { start: 10, out: true } }, { by: "standing" });
  const s = league(spec, ["ann", "bo", "cy"]);
  results(s, 1, [9]);
  results(s, 2, [8]);
  // Episode 1: ann stakes all 10 on Castaway 8, wrong: 0, out. bo stakes 4 on Castaway 9, right: 10 + 10 + 4 = 24. cy stakes nothing,
  // wrong: 10. Episode 2: ann's answer counts for nobody; bo stakes all 24 on Castaway 8, right: 24 + 10 + 24 = 58; cy stakes all 10
  // on Castaway 1, wrong: 0, out. One left: it's over at Episode 2.
  const rows = [...bets(s, "boot", 1, { ann: [8, 10], bo: [9, 4], cy: [7, 0] }), ...bets(s, "boot", 2, { ann: [8, 0], bo: [8, 24], cy: [1, 10] })];
  const w = A.walk(s, rows, A.facts(s));
  assert.deepEqual(w.out, { ann: 1, cy: 2 });
  assert.equal(w.ends, 2);
  assert.deepEqual(w.totals, { ann: 0, bo: 58, cy: 0 });
  const v = A.withWalk(s, w);
  // Episode 2's early results: cy's stake lost there doesn't empty her bank until they're final (the walk waits on the newest).
  S.EpisodeLogic.setResultsStage(s, s.episodes.find((e) => e.number === 2).id, "early");
  assert.deepEqual(A.walk(s, rows, A.facts(s)).out, { ann: 1 });
  S.EpisodeLogic.setResultsStage(s, s.episodes.find((e) => e.number === 2).id, "final");
  assert.deepEqual(S.computeScores(v).map((r) => [r.playerId, r.total, r.out]), [["bo", 58, null], ["cy", 0, 2], ["ann", 0, 1]]);
  // A bank that plays on: nothing to walk, ann on nothing still in.
  const on = league(game([{ ...BOOT, wager: "total" }], { bank: { start: 10 } }), ["ann", "bo", "cy"]);
  results(on, 1, [9]);
  const first = bets(on, "boot", 1, { ann: [8, 10], bo: [9, 4], cy: [7, 0] });
  assert.equal(A.walk(on, first, A.facts(on)), null);
  assert.deepEqual(obj(A.grade(on, first).points), { ann: 0, bo: 24, cy: 10 });
});

// ---------- C6 part 2: a ticket a player builds ----------
const IMM = { id: "imm", ask: "Who wins immunity?", answer: "person", points: 1, asked: "each", settle: { by: "moment", moment: "individualImmunity", take: "who" } };
const LEG_BOOT = { ...BOOT, points: 1 };
const LEG_IDOL = { ...IDOL, points: 1 };
const TICKET = { id: "ticket", ask: "Build a ticket", answer: "ticket", points: 0, asked: "each", wager: "total", settle: { by: "legs", of: ["boot", "imm", "idol"] } };
const T_CTX = { ...CTX, moments: [...CTX.moments, { id: "individualImmunity", label: "Won immunity", defaultPoints: 3, answeredBy: "research" }] };
const sheet = (ticket = TICKET, score = { bank: { start: 100 } }) => game([LEG_BOOT, IMM, LEG_IDOL, ticket], score);
const tProblems = (s) => G.specProblems(s, T_CTX).map((p) => `${p.at}: ${p.problem}`);

test("a ticket: its shape, its defaults, what's refused, its words", () => {
  assert.deepEqual(tProblems(sheet()), []);
  assert.equal(G.typeOf(sheet()), "questions");
  assert.deepEqual(tProblems(sheet({ ...TICKET, wager: 20, legs: { min: 2, max: 2 }, pays: [4] })), []);
  assert.deepEqual(tProblems(sheet({ ...TICKET, legs: { min: 3 }, pays: [2, 5] })), []);
  assert.deepEqual(tProblems(sheet(TICKET, {})), [], "staking your points, no bank");
  // Read the one way: two legs at least, as many as it's built from, each leg doubling what rides on it (3 for two, 7 for three).
  const t = G.ticketOf(G.fullQuestion(TICKET));
  assert.deepEqual([t.of, t.min, t.max, t.pays(2), t.pays(3), t.pays(1)], [["boot", "imm", "idol"], 2, 3, 3, 7, 1]);
  assert.deepEqual([G.ticketOf({ ...TICKET, pays: [2, 5] }).pays(2), G.ticketOf({ ...TICKET, pays: [2, 5] }).pays(3)], [2, 5]);
  assert.equal(G.ticketOf(BOOT), null);
  // Refused, each with why.
  const bad = (t, at) => assert.ok(tProblems(sheet(t)).some((p) => p.startsWith(`ask[3].${at}`)), `${at}: ${tProblems(sheet(t)).join(" | ")}`);
  bad({ ...TICKET, settle: { by: "legs", of: ["boot"] } }, "settle.of");
  bad({ ...TICKET, settle: { by: "legs", of: ["boot", "nope"] } }, "settle.of");
  bad({ ...TICKET, settle: { by: "legs", of: ["boot", "boot"] } }, "settle.of");
  bad({ ...TICKET, settle: { by: "legs", of: ["boot", "ticket"] } }, "settle.of");
  bad({ ...TICKET, settle: { by: "results", take: "out" } }, "settle");
  bad({ ...TICKET, wager: undefined }, "wager");
  bad({ ...TICKET, odds: "pool" }, "odds");
  bad({ ...TICKET, points: 5 }, "points");
  bad({ ...TICKET, share: "split" }, "share");
  bad({ ...TICKET, legs: { min: 4 } }, "legs.min");
  bad({ ...TICKET, legs: { min: 3, max: 2 } }, "legs.max");
  bad({ ...TICKET, pays: [3] }, "pays");
  bad({ ...TICKET, pays: [5, 2] }, "pays");
  bad({ ...TICKET, legs: { minimum: 2 } }, "legs.minimum");
  // A leg asked another way, or one that isn't one right-or-wrong answer.
  assert.ok(tProblems(game([LEG_BOOT, { ...IMM, asked: "every", every: 2 }, TICKET], { bank: { start: 100 } })).some((p) => p.includes('"imm" is asked another way')));
  assert.ok(tProblems(game([LEG_BOOT, { ...IMM, pick: 2 }, LEG_IDOL, TICKET], {})).some((p) => p.includes(`"imm" isn't one answer that's right or wrong`)));
  // Only a ticket is settled by its legs; a ticket is a game of questions'; it's never a life's question.
  assert.ok(tProblems(game([LEG_BOOT, LEG_IDOL, { ...LEG_IDOL, id: "x", settle: { by: "legs", of: ["boot", "idol"] } }])).some((p) => p.endsWith("Only a ticket is settled by its legs")));
  assert.ok(tProblems(game([{ ...LEG_BOOT, asked: "once", closes: "start", settle: { by: "results", take: "out" } }, { ...LEG_IDOL, asked: "once" }, { ...TICKET, asked: "once", closes: "finale", settle: { by: "legs", of: ["boot", "idol"] } }], {})).some((p) => p.includes('"boot" is asked another way')), "a ticket closing after its legs");
  assert.ok(tProblems(game([{ ...LEG_IDOL, wager: 5, pays: [5] }])).includes("ask[0].pays: Only a ticket has legs and pays"));
  assert.equal(G.livesQuestion(TICKET), false);
  assert.equal(G.draftPlayable(TICKET), false);
  // Its words.
  const d = G.describeSpec(G.fullSpec(sheet()), { ...WORDS, moments: T_CTX.moments });
  assert.match(d.sentence, /everyone answers three questions before each episode: who goes home, who wins immunity and whether an idol is found, all season\. A point for each right answer\. Build a ticket from who goes home, who wins immunity and whether an idol is found: put two to three of your calls on it and stake any of your bank; all of them right wins 3 times your stake for two, 7 for three\. Everyone starts with a bank of 100 points\.$/);
  assert.ok(d.rules.includes(`Before each episode: Build a ticket: from "Who goes home?", "Who wins immunity?" and "Is an idol found?", put two to three of your answers on it and stake any of your bank on all of them being right. All right, you win 3 times your stake for two, 7 for three; one wrong, or left blank, you lose your stake. A leg that doesn't count drops out and the ticket rides on the rest (none left: your stake back).`), d.rules.join("\n"));
  // Answered as { legs, stake }.
  const q = G.fullQuestion(TICKET);
  assert.equal(G.answerProblem(q, { legs: ["boot", "idol"], stake: 10 }, null, { most: 100 }), null);
  assert.equal(G.answerProblem(q, { legs: ["boot"], stake: 10 }, null, { most: 100 }), "Put 2 to 3 on it");
  assert.equal(G.answerProblem(q, { legs: ["boot", "boot"], stake: 10 }, null, { most: 100 }), "Put each question on it once");
  assert.equal(G.answerProblem(q, { legs: ["boot", "nope"], stake: 10 }, null, { most: 100 }), "Put only this ticket's questions on it");
  assert.equal(G.answerProblem(q, { legs: ["boot", "idol"], stake: 101 }, null, { most: 100 }), "Stake 0 to 100 points");
  assert.equal(G.answerProblem(q, "boot", null, { most: 100 }), "Your ticket and your stake: { legs: [questions], stake }");
});

test("a ticket graded: every leg right pays by the legs, one wrong or blank loses, a leg that doesn't count drops out", () => {
  const s = S.defaultState();
  S.ensureNextEpisode(s);
  S.updateSettings(s, "showId", "survivor");
  S.updateSettings(s, "leagueTypeId", "questions");
  for (let i = 0; i < 10; i++) S.addCastaway(s, `Castaway ${i}`);
  s.players = ["ann", "bo", "cy", "di"].map((id) => ({ id, name: id, color: "#000" }));
  S.updateSettings(s, "setupComplete", true);
  assert.deepEqual(S.setGame(s, sheet(), { ctx: T_CTX }), []);
  const e1 = S.ensureEpisodeNumber(s, 1, false);
  S.addElimination(s, e1.id, cid(s, 9), "Voted Out");
  S.addScoringEvent(s, e1.id, "individualImmunity", cid(s, 0));
  S.addScoringEvent(s, e1.id, "idolFound", cid(s, 1));
  results(s, 2, []);
  S.ensureEpisodeNumber(s, 3, false);
  const say = (n, by) => Object.entries(by).flatMap(([playerId, a]) => Object.entries(a).map(([question, answer]) => ({ playerId, question, episode: n, answer: question === "ticket" ? answer : typeof answer === "number" ? cid(s, answer) : answer })));
  const rows = [
    // Episode 1 (Castaway 9 out, Castaway 0 immune, an idol found): ann right on all three, a ticket of all three for 10: 7 x 10 = 70.
    // bo wrong on immunity, his ticket of the boot and immunity for 20 lost. cy right on the boot and the idol, a ticket of the two for
    // 5: 3 x 5 = 15. di right on the boot, immunity left blank, a ticket of the two for 10 lost.
    ...say(1, {
      ann: { boot: 9, imm: 0, idol: "yes", ticket: { legs: ["boot", "imm", "idol"], stake: 10 } },
      bo: { boot: 9, imm: 2, ticket: { legs: ["boot", "imm"], stake: 20 } },
      cy: { boot: 9, idol: "yes", ticket: { legs: ["boot", "idol"], stake: 5 } },
      di: { boot: 9, ticket: { legs: ["boot", "imm"], stake: 10 } },
    }),
    // Episode 2, a quiet night (nobody home: the boot doesn't count; no idol found): ann's ticket of the boot and the idol rides on the
    // idol alone, right: once her stake, 10. bo's the same way, wrong on the idol: 5 lost.
    ...say(2, {
      ann: { boot: 1, idol: "no", ticket: { legs: ["boot", "idol"], stake: 10 } },
      bo: { boot: 2, idol: "yes", ticket: { legs: ["boot", "idol"], stake: 5 } },
    }),
    // Episode 3, no results yet: nothing either way.
    ...say(3, { ann: { boot: 1, idol: "no", ticket: { legs: ["boot", "idol"], stake: 10 } } }),
  ];
  const g = A.grade(s, rows);
  assert.deepEqual(obj(g.earned.get("ticket|1")), { ann: 70, bo: -20, cy: 15, di: -10 });
  assert.deepEqual(g.verdicts.get("ticket|1").tickets, { ann: { right: true, legs: 3 }, bo: { right: false, legs: 1 }, cy: { right: true, legs: 2 }, di: { right: false, legs: 1 } });
  assert.deepEqual(obj(g.earned.get("ticket|2")), { ann: 10, bo: -5 });
  assert.equal(g.verdicts.get("ticket|3").state, "waiting");
  assert.deepEqual(obj(g.earned.get("ticket|3")), {});
  // The bank, the legs' own points and the tickets: ann 100 + 3 + 70 + 1 (the idol, Episode 2) + 10 = 184; bo 100 + 1 - 20 - 5 = 76;
  // cy 100 + 2 + 15 = 117; di 100 + 1 - 10 = 91.
  assert.deepEqual(obj(g.points), { ann: 184, bo: 76, cy: 117, di: 91 });
  // Right as the reads have it: won, lost, or none of its legs counted.
  assert.equal(G.isRight(G.fullQuestion(TICKET), g.verdicts.get("ticket|1"), { playerId: "ann" }, []), true);
  assert.equal(G.isRight(G.fullQuestion(TICKET), g.verdicts.get("ticket|1"), { playerId: "bo" }, []), false);
  // Every leg that doesn't count: the stake back. A pays list of its own: 2 for two right.
  const q = G.fullQuestion({ ...TICKET, pays: [2, 5] });
  const off = { state: "off", why: "Nobody went home" };
  const v = G.ticketVerdict(q, [{ q: G.fullQuestion(LEG_BOOT), v: off, answers: [] }, { q: G.fullQuestion(LEG_IDOL), v: off, answers: [] }], [{ playerId: "ann", answer: { legs: ["boot", "idol"], stake: 10 } }]);
  assert.deepEqual(v.tickets, { ann: { right: null, legs: 0 } });
  assert.deepEqual(obj(G.windowPoints(q, v, [{ playerId: "ann", answer: { legs: ["boot", "idol"], stake: 10 } }])), {});
  // A push (an over/under right on its line) drops out, as a leg that's off.
  const OU = G.fullQuestion({ id: "ou", ask: "Idols found: over or under 1?", answer: "overUnder", line: 1, points: 1, asked: "each", settle: { by: "moment", moment: "idolFound", take: "count" } });
  const push = { state: "known", right: [], value: 1 };
  const idolRight = { state: "known", right: ["yes"] };
  const pv = G.ticketVerdict(G.fullQuestion({ ...TICKET, settle: { by: "legs", of: ["ou", "idol"] } }), [{ q: OU, v: push, answers: [{ playerId: "ann", answer: "over" }] }, { q: G.fullQuestion(LEG_IDOL), v: idolRight, answers: [{ playerId: "ann", answer: "yes" }] }], [{ playerId: "ann", answer: { legs: ["ou", "idol"], stake: 10 } }]);
  assert.deepEqual(pv.tickets, { ann: { right: true, legs: 1 } });
  const won = { state: "known", right: [], tickets: { ann: { right: true, legs: 2 } } };
  assert.deepEqual(obj(G.windowPoints(q, won, [{ playerId: "ann", answer: { legs: ["boot", "idol"], stake: 10 } }])), { ann: 20 });
});

// ---------- Round e3b (the user's rules, 2026-12-11): a fixed payout, bonus bets each episode, a limit an episode ----------
// The betting pool as its base makes it (start-gallery bases.json `bank`): a bank of 500, 100 bonus bets each episode, up to 100 from
// the bank each episode; who goes home and who wins immunity pay x3, an idol found even money, the ticket x4 for two legs and x5 for
// three (its stake's winnings, 3 and 4 times).
const POOL_BANK = { start: 500, bonus: 100, most: 100 };
const pool = (bank = POOL_BANK, more = []) =>
  game([{ ...BOOT, points: 0, wager: "total", odds: 3 }, { ...IMM, points: 0, wager: "total", odds: 3 }, { ...IDOL, points: 0, wager: "total" }, { ...TICKET, pays: [3, 4] }, ...more], { bank });
/** A game of questions on Survivor with ten castaways, made `spec` on the ticket's context (immunity and idols researched). */
function poolLeague(spec = pool(), players = ["ann", "bo", "cy", "di", "ed"]) {
  const s = S.defaultState();
  S.ensureNextEpisode(s);
  S.updateSettings(s, "showId", "survivor");
  S.updateSettings(s, "leagueTypeId", "questions");
  for (let i = 0; i < 10; i++) S.addCastaway(s, `Castaway ${i}`);
  s.players = players.map((id) => ({ id, name: id, color: "#000" }));
  S.updateSettings(s, "setupComplete", true);
  assert.deepEqual(S.setGame(s, spec, { ctx: T_CTX }), []);
  return s;
}
/** Episode n's night: who went home, who won immunity, who found an idol (castaway indexes); nobody home, a quiet night. */
function night(s, n, { out = [], imm = [], idol = [] } = {}) {
  const e = S.ensureEpisodeNumber(s, n, false);
  for (const i of out) S.addElimination(s, e.id, cid(s, i), "Voted Out");
  for (const i of imm) S.addScoringEvent(s, e.id, "individualImmunity", cid(s, i));
  for (const i of idol) S.addScoringEvent(s, e.id, "idolFound", cid(s, i));
  if (!out.length) S.EpisodeLogic.setNoExit(s, e.id, true);
}
/** One seat's bets at an episode: { question: [answer (a castaway index, or as it is), stake], ticket: [[legs], stake] }. */
const slip = (s, playerId, n, by) =>
  Object.entries(by).map(([question, [a, stake]]) => ({ playerId, question, episode: n, answer: question === "ticket" ? { legs: a, stake } : { answer: Number.isInteger(a) ? cid(s, a) : Array.isArray(a) ? a.map((x) => (Number.isInteger(x) ? cid(s, x) : x)) : a, stake } }));
const BONUS = (n) => `${G.BONUS_LINE}|${n}`;

test("round e3b, its shape: a fixed payout on a stake; a bank's bonus bets and its most an episode; what's refused", () => {
  assert.deepEqual(tProblems(pool()), []);
  assert.equal(G.typeOf(pool()), "questions");
  assert.deepEqual(G.specWaitsFor(pool()), []);
  const bank = (b, rank = { by: "total" }, ask = [{ ...BOOT, wager: "total" }]) => game(ask, { bank: b }, rank);
  // Read the one way: bonus 0 and most null when the spec leaves them out, so a bank before them reads as it did.
  assert.deepEqual(G.bankOf(pool()), { start: 500, out: false, bonus: 100, most: 100, one: null });
  assert.deepEqual(G.bankOf(bank({ start: 500, most: 50 })), { start: 500, out: false, bonus: 0, most: 50, one: null });
  assert.deepEqual(G.bankOf(bank({ start: 0, bonus: 50 })), { start: 0, out: false, bonus: 50, most: null, one: null });
  assert.equal(G.bankOf(bank({ start: 0 })), null, "a bank of nothing with no bonus bets isn't one");
  // Bonus bets: 1 to 1,000; with them a bank may start at 0, and nobody's is ever out of play.
  assert.deepEqual(problems(bank({ start: 500, bonus: 100 })), []);
  assert.deepEqual(problems(bank({ start: 0, bonus: 100 })), []);
  assert.deepEqual(problems(bank({ start: 500, bonus: 1000, most: 10000 })), []);
  assert.deepEqual(problems(bank({ start: 500, bonus: 100, out: false })), []);
  for (const bonus of [0, -1, 1.5, 1001, "100", null]) assert.deepEqual(problems(bank({ start: 500, bonus })), ["score.bank.bonus: Free chips each episode are a whole number, 1 to 1,000 (leave it out for none)"], String(bonus));
  assert.deepEqual(problems(bank({ start: 500, bonus: 100, out: true })), ["score.bank.out: With free chips each episode nobody's bank is ever out of play"]);
  assert.deepEqual(problems(bank({ start: 500, bonus: 100, out: true }, { by: "standing" })).slice(0, 1), ["score.bank.out: With free chips each episode nobody's bank is ever out of play"]);
  assert.equal(G.bankOf(bank({ start: 500, bonus: 100, out: true })).out, false, "and read as never out, whatever a stored spec says");
  assert.equal(G.answerParts(bank({ start: 500, bonus: 100 })), null, "nobody's knocked out: nothing to walk");
  assert.deepEqual(problems(bank({ start: 0 })), ["score.bank.start: A bank starts with 1 to 10,000"], "0 only with bonus bets");
  assert.deepEqual(problems(bank({ start: -1, bonus: 100 })), ["score.bank.start: A bank starts with 0 to 10,000"]);
  // Bonus bets are an episode's: a stake asked each episode has to be there to use them on.
  const ONCE = { id: "first", ask: "Who goes home first?", answer: "person", points: 0, wager: "total", settle: { by: "results", take: "out" } };
  assert.deepEqual(problems(bank({ start: 500, bonus: 100 }, { by: "total" }, [ONCE])), ["score.bank.bonus: Free chips are for each episode: stake on a question asked each episode"]);
  assert.deepEqual(problems(bank({ start: 500 }, { by: "total" }, [ONCE])), [], "a bank without them is fine asked once");
  // The most from the bank each episode: 1 to 10,000, with bonus bets or without.
  assert.deepEqual(problems(bank({ start: 500, most: 100 })), []);
  for (const most of [0, -1, 2.5, 10001, "all", null]) assert.deepEqual(problems(bank({ start: 500, most })), ["score.bank.most: The most from a bank each episode is a whole number, 1 to 10,000 (leave it out for no limit)"], String(most));
  // A race still runs past the start (from 0 with bonus bets: any target).
  assert.deepEqual(problems(bank({ start: 0, bonus: 100 }, { by: "total", race: { to: 300 } })), []);
  assert.deepEqual(problems(bank({ start: 500, bonus: 100 }, { by: "total", race: { to: 500 } })), ["score.bank: A race with a bank runs past its start: to more than 500"]);
  // Settings, both ways, whole.
  const st = G.settingsOf(G.fullSpec(pool()));
  assert.deepEqual(st.questionsBank, POOL_BANK);
  assert.deepEqual([st.questions[0].odds, st.questions[2].odds, st.questions[3].pays], [3, undefined, [3, 4]]);
  assert.deepEqual(G.specOf(st).score, { by: "answers", bank: POOL_BANK });
  assert.deepEqual(G.specOf(st).ask, G.fullSpec(pool()).ask);
  // The cover's reserved window can never be a question: an id starts with a letter or a digit.
  assert.equal(G.BONUS_LINE, "$bonus");
  assert.deepEqual(problems(game([{ ...BOOT, id: G.BONUS_LINE }])), ["ask[0].id: A question's id is letters, digits, '.', '_' or '-', up to 40"]);
});

test("round e3b, a fixed payout: a right stake wins its stake times one less than it returns; even money is 2", () => {
  const list = [{ playerId: "a", stake: 5, right: true }, { playerId: "b", stake: 3, right: false }, { playerId: "c", stake: 2, right: true }];
  assert.deepEqual(obj(Seq.stakes(list, 3)), { a: 10, b: -3, c: 4 });
  assert.deepEqual(obj(Seq.stakes(list, 2)), obj(Seq.stakes(list, "even")));
  assert.deepEqual(obj(Seq.stakes(list, 1.5)), { a: 2.5, b: -3, c: 1 });
  assert.deepEqual(obj(Seq.stakes(list, 2.5)), { a: 7.5, b: -3, c: 3 });
  // Who goes home, 10 points and a stake of up to 5 at x3. Episode 1, Castaway 9 goes home: ann right staking 5 (10 + 5 x 2 = 20), bo
  // wrong staking 4 (-4), cy right staking nothing (10). Episode 2 a quiet night: every stake back.
  let s = league(game([{ ...BOOT, wager: 5, odds: 3 }]));
  results(s, 1, [9]);
  results(s, 2, []);
  const rows = [...bets(s, "boot", 1, { ann: [9, 5], bo: [8, 4], cy: [9, 0] }), ...bets(s, "boot", 2, { ann: [1, 5] })];
  let g = A.grade(s, rows);
  assert.deepEqual(obj(g.earned.get("boot|1")), { ann: 20, bo: -4, cy: 10 });
  assert.deepEqual(obj(g.earned.get("boot|2")), {});
  assert.deepEqual(obj(g.points), { ann: 20, bo: -4, cy: 10 });
  // The question's own points read the same straight from pointsFor (nothing reads a fixed payout as even money).
  const q = G.fullQuestion({ ...BOOT, wager: 5, odds: 3 });
  const known = g.verdicts.get("boot|1");
  assert.deepEqual(obj(G.pointsFor(q, known, rows.filter((r) => r.episode === 1))), { ann: 20, bo: -4, cy: 10 });
  assert.deepEqual(obj(G.stakeLines(q, known, rows.filter((r) => r.episode === 1))), { ann: 10, bo: -4 });
  // A payout of 2 grades exactly as even money does.
  const two = league(game([{ ...BOOT, wager: 5, odds: 2 }]));
  const plain = league(game([{ ...BOOT, wager: 5 }]));
  for (const x of [two, plain]) results(x, 1, [9]);
  const same = (x) => obj(A.grade(x, bets(x, "boot", 1, { ann: [9, 5], bo: [8, 4], cy: [9, 0] })).points);
  assert.deepEqual(same(two), same(plain));
  assert.deepEqual(same(plain), { ann: 15, bo: -4, cy: 10 });
  // From a bank of 100 (no bonus bets): ann's 30 at x3 wins 60, bo's 20 is lost.
  s = league(game([{ ...BOOT, points: 0, wager: "total", odds: 3 }], { bank: { start: 100 } }));
  results(s, 1, [9]);
  g = A.grade(s, bets(s, "boot", 1, { ann: [9, 30], bo: [8, 20] }));
  assert.deepEqual(obj(g.points), { ann: 160, bo: 80, cy: 100, di: 100 });
  assert.equal(g.earned.has(BONUS(1)), false, "no bonus bets, no cover");
  // A parlay doubles a staked leg at x3, its points and its winnings: (10 + 5 x 2) x 2.
  s = league(game([{ ...BOOT, wager: 5, odds: 3 }, IDOL], { parlays: [{ of: ["boot", "idol"], times: 2 }] }));
  results(s, 1, [9], [0]);
  g = A.grade(s, [...bets(s, "boot", 1, { ann: [9, 5] }), { playerId: "ann", question: "idol", episode: 1, answer: "yes" }]);
  assert.deepEqual(obj(g.earned.get("boot|1")), { ann: 40 });
});

test("round e3b, loosened (the user, 2026-12-12): at most 50 of the bonus bets on one bet, the rest of it the bank's", () => {
  const ONE = { start: 500, bonus: 100, most: 100, one: 50 };
  assert.deepEqual(tProblems(pool(ONE)), []);
  assert.deepEqual(G.bankOf(pool(ONE)), { start: 500, out: false, bonus: 100, most: 100, one: 50 });
  // Refused: a most on one bet with no bonus bets, or not below them.
  const bad = (b) => problems(game([{ ...BOOT, wager: "total" }], { bank: b })).filter((p) => p.startsWith("score.bank.one"));
  assert.equal(bad({ start: 500, one: 50 }).length, 1);
  assert.equal(bad({ start: 500, bonus: 100, one: 100 }).length, 1);
  assert.equal(bad({ start: 500, bonus: 100, one: 0 }).length, 1);
  assert.deepEqual(bad({ start: 500, bonus: 100, one: 99 }), []);
  const s = poolLeague(pool(ONE));
  night(s, 1, { out: [9], imm: [0], idol: [1] });
  S.ensureEpisodeNumber(s, 2, false);
  const rows = [
    // ann: 150 on the boot, wrong; 50 on immunity, right at x3 (+100). The bonus bets cover 50 of the boot: 0 on the night.
    ...slip(s, "ann", 1, { boot: [8, 150], imm: [0, 50] }),
    // bo: 150 on the boot alone, wrong: 50 covered, -100 (his other 50 bonus bets lapsed).
    ...slip(s, "bo", 1, { boot: [8, 150] }),
    // cy: 50 and 50, both wrong: all bonus bets, all covered: nothing.
    ...slip(s, "cy", 1, { boot: [8, 50], imm: [3, 50] }),
    // di: 150 on the boot, right: +300.
    ...slip(s, "di", 1, { boot: [9, 150] }),
    // ed: a ticket of 80 and the boot for 40, both lost: 50 and 40 of them covered, -30.
    ...slip(s, "ed", 1, { boot: [8, 40], ticket: [["boot", "imm"], 80] }),
  ];
  const g = A.grade(s, rows);
  assert.deepEqual(obj(g.earned.get(BONUS(1))), { ann: 50, bo: 50, cy: 100, ed: 90 });
  assert.deepEqual(obj(g.points), { ann: 500, bo: 400, cy: 500, di: 800, ed: 470 });
  // The stake's most: 50 bonus bets and the bank's 100 on one bet; what's on the night's other bets comes off.
  const parts = (held, key = "boot|4") => { const p = G.stakeParts(500, new Map(held), key, undefined, G.bankOf(pool(ONE))); return [p.most, p.bonus, p.bank, p.by]; };
  assert.deepEqual(parts([]), [150, 50, 100, "limit"]);
  assert.deepEqual(parts([["imm|4", 50]]), [150, 50, 100, "limit"], "the other 50 bonus bets");
  assert.deepEqual(parts([["imm|4", 150]]), [50, 50, 0, "limit"], "the bank's 100 on immunity");
  assert.deepEqual(parts([["imm|4", 50], ["idol|4", 50]]), [100, 0, 100, "limit"], "bonus bets all placed");
  // Over it, the words say which: 50 bonus bets and the bank's 100.
  const boot = G.fullSpec(pool(ONE)).ask[0];
  assert.equal(G.answerProblem(boot, { answer: "x", stake: 200 }, null, G.stakeParts(500, new Map(), "boot|4", undefined, G.bankOf(pool(ONE)))), "Stake 0 to 150: 50 free and up to 100 from your bank this episode");
});

test("split bets (the user, 2026-12-12: \"Can't decide? Pick two.\"): the stake shared, each pick at 1.5x won, the wrong half covered", () => {
  const SPLIT = { most: 2, odds: 2.5 };
  const spec = game([{ ...BOOT, points: 0, wager: "total", odds: 3, split: SPLIT }, { ...IMM, points: 0, wager: "total", odds: 3, split: SPLIT }, { ...IDOL, points: 0, wager: "total" }], { bank: POOL_BANK });
  assert.deepEqual(tProblems(spec), []);
  assert.deepEqual(G.splitBet(G.fullSpec(spec).ask[1]), { most: 2, odds: 2.5, least: 10, step: 10 });
  // Refused: a split on a yes or no, a split paying as much as one pick, or with the pool's odds.
  const bad = (q) => problems(game([q], { bank: POOL_BANK })).filter((p) => p.includes(".split"));
  assert.equal(bad({ ...IDOL, wager: "total", split: SPLIT }).length, 1);
  assert.equal(bad({ ...BOOT, wager: "total", odds: 3, split: { most: 2, odds: 3 } }).length, 1);
  assert.equal(bad({ ...BOOT, wager: "total", odds: "pool", split: SPLIT }).length, 1);
  const s = poolLeague(spec);
  night(s, 1, { out: [9], imm: [0] });
  S.ensureEpisodeNumber(s, 2, false);
  const rows = [
    // ann: 100 on immunity split between Castaway 0 (right) and 3: +75 on the 50, -50 on the other: +25; her bonus bets cover the 50.
    ...slip(s, "ann", 1, { imm: [[0, 3], 100] }),
    // bo: 40 on the boot split between 9 (right) and 8: +30, -20: +10; 20 covered.
    ...slip(s, "bo", 1, { boot: [[9, 8], 40] }),
    // cy: 60 split between 2 and 3 for immunity, both wrong: -60, all covered.
    ...slip(s, "cy", 1, { imm: [[2, 3], 60] }),
    // di: 100 on Castaway 0 alone: +200.
    ...slip(s, "di", 1, { imm: [0, 100] }),
  ];
  const g = A.grade(s, rows);
  assert.deepEqual(obj(g.earned.get("imm|1")), { ann: 25, cy: -60, di: 200 });
  assert.deepEqual(obj(g.earned.get("boot|1")), { bo: 10 });
  assert.deepEqual(obj(g.earned.get(BONUS(1))), { ann: 50, bo: 20, cy: 60 });
  assert.deepEqual(obj(g.points), { ann: 575, bo: 530, cy: 500, di: 700, ed: 500 });
  // The answer's checks: two picks, at least 10 on each, shared evenly in 10s.
  const imm = G.fullSpec(spec).ask[1];
  const say = (answer, stake) => G.answerProblem(imm, { answer, stake }, null);
  assert.equal(say(["a", "b"], 20), null);
  assert.equal(say(["a", "b"], 100), null);
  assert.equal(say(["a", "b", "c"], 30), "Split between two");
  assert.equal(say(["a", "b"], 15), "A split needs at least 10 on each: 20 or more");
  assert.equal(say(["a", "b"], 30), "A split shares its stake evenly: a stake in 20s", "15 on each would win 22.50");
  assert.equal(say(["a", "a"], 20) !== null, true, "two different picks");
  assert.equal(G.answerProblem(G.fullSpec(spec).ask[2], { answer: ["yes", "no"], stake: 20 }, null), "Bet on one");
});

test("two piles on one question (the user, 2027-01-01): each name pays and loses what's on it, and one made before there were any settles as it did", () => {
  // Paying by how likely it is, as a new pool does: ten in, so one name's worth what it's worth whoever it is.
  const spec = game([{ ...BOOT, points: 0, wager: "total", odds: "likely", split: { most: 2 } }, { ...IMM, points: 0, wager: "total", odds: 3, split: { most: 2, odds: 2.5 } }], { bank: POOL_BANK });
  assert.deepEqual(tProblems(spec), []);
  const s = poolLeague(spec);
  night(s, 1, { out: [9], imm: [0] });
  S.ensureEpisodeNumber(s, 2, false);
  const piles = (who, q, on, each) => slip(s, who, 1, { [q]: [on, each.reduce((t, n) => t + n, 0)] }).map((r) => ({ ...r, answer: { ...r.answer, each } }));
  const rows = [
    // ann: 90 on the one who wins immunity and 10 on another: +135, -10. bo: the same the other way round: +15, -90.
    ...piles("ann", "imm", [0, 3], [90, 10]),
    ...piles("bo", "imm", [0, 3], [10, 90]),
    // cy: before there were piles, 100 shared between them: +75, -50, as it always settled.
    ...slip(s, "cy", 1, { imm: [[0, 3], 100] }),
    // di: piles that don't add up to what's bet are read as shared too: nobody's own say what they staked.
    ...piles("di", "imm", [0, 3], [90, 10]).map((r) => ({ ...r, answer: { ...r.answer, each: [500, 10] } })),
  ];
  const g = A.grade(s, rows);
  assert.deepEqual(obj(g.earned.get("imm|1")), { ann: 125, bo: -75, cy: 25, di: 25 });
  assert.deepEqual(obj(g.earned.get(BONUS(1))), { ann: 10, bo: 90, cy: 50, di: 50 }, "what the free chips covered is what was lost on the wrong one");
  // By how likely: what's on the right one, at its own odds.
  const boot = [...piles("ann", "boot", [9, 8], [70, 30]), ...slip(s, "bo", 1, { boot: [9, 70] }), ...slip(s, "cy", 1, { boot: [8, 30] })];
  const b = obj(A.grade(s, boot).earned.get("boot|1"));
  assert.ok(b.bo > 0);
  assert.equal(b.ann, b.bo + b.cy, "the same as two people, one on each");
  // What can't be sent.
  const imm = G.fullSpec(spec).ask[1];
  const say = (stake, each) => G.answerProblem(imm, { answer: ["a", "b"], stake, each }, null);
  assert.equal(say(50, [30, 20]), null);
  assert.equal(say(15, [10, 5]), null, "no least, and no steps, once they're chips");
  for (const each of [[50], [60, -10], [50, 0], [25.5, 24.5], "50", null]) assert.equal(say(50, each), "Put a chip or more on each", JSON.stringify(each));
  assert.equal(say(50, [30, 30]), "What's on each has to add up to the bet");
  assert.match(G.answerProblem(imm, { answer: ["a", "b"], stake: 300, each: [150, 150] }, null, G.stakeParts(500, new Map(), "imm|2", undefined, G.bankOf(spec))), /^Stake 0 to 200: 100 free and up to 100 from your bank this episode$/);
});

test("round e3b, bonus bets graded: each episode's cover its losing stakes first, a line of its own under the reserved window", () => {
  const s = poolLeague();
  // Episode 1: Castaway 9 goes home, Castaway 0 wins immunity, an idol is found.
  night(s, 1, { out: [9], imm: [0], idol: [1] });
  // Episode 2, a quiet night: nobody goes home (who goes home doesn't count), Castaway 0 immune again, no idol.
  night(s, 2, { imm: [0] });
  S.ensureEpisodeNumber(s, 3, false);
  const rows = [
    // ann, some lose: 100 on the boot, right at x3 (+200); 60 on immunity, wrong (-60); 40 on the idol, right at even money (+40).
    // Her bonus bets cover the 60: the night is +240.
    ...slip(s, "ann", 1, { boot: [9, 100], imm: [2, 60], idol: ["yes", 40] }),
    // bo, all lose, under the bonus: 50 and 30 lost, and a ticket of the two for 20 lost with them: 100 lost, 100 covered. Nothing.
    ...slip(s, "bo", 1, { boot: [8, 50], imm: [3, 30], ticket: [["boot", "imm"], 20] }),
    // cy, all lose, over the bonus: 120 and 80 lost, 100 of it covered: -100.
    ...slip(s, "cy", 1, { boot: [8, 120], idol: ["no", 80] }),
    // di, none lose: 10 on the boot (+20), the idol right with nothing on it, and a ticket of the two for 20: x4, so +60. No cover.
    ...slip(s, "di", 1, { boot: [9, 10], idol: ["yes", 0], ticket: [["boot", "idol"], 20] }),
    // ed never bets: his 100 bonus bets lapse, his bank stays.
    // Episode 2. ann: 100 on the boot is void (back, neither won nor lost), 50 on immunity right (+100), 30 on the idol wrong (-30,
    // covered): +100. cy: 150 on the void boot, 150 on the idol wrong: 150 lost, 100 covered: -50.
    ...slip(s, "ann", 2, { boot: [1, 100], imm: [0, 50], idol: ["yes", 30] }),
    ...slip(s, "cy", 2, { boot: [2, 150], idol: ["yes", 150] }),
    // Episode 3 has no results: nothing either way, and nothing covered yet.
    ...slip(s, "ann", 3, { boot: [1, 100], idol: ["no", 100] }),
    ...slip(s, "bo", 3, { boot: [1, 200] }),
  ];
  const g = A.grade(s, rows);
  assert.deepEqual(obj(g.earned.get("boot|1")), { ann: 200, bo: -50, cy: -120, di: 20 });
  assert.deepEqual(obj(g.earned.get("imm|1")), { ann: -60, bo: -30 });
  assert.deepEqual(obj(g.earned.get("idol|1")), { ann: 40, cy: -80 });
  assert.deepEqual(obj(g.earned.get("ticket|1")), { bo: -20, di: 60 });
  assert.deepEqual(obj(g.earned.get(BONUS(1))), { ann: 60, bo: 100, cy: 100 }, "only seats with something covered");
  assert.deepEqual(obj(g.earned.get("boot|2")), {}, "a void bet is neither");
  assert.deepEqual(obj(g.earned.get("imm|2")), { ann: 100 });
  assert.deepEqual(obj(g.earned.get("idol|2")), { ann: -30, cy: -150 });
  assert.deepEqual(obj(g.earned.get(BONUS(2))), { ann: 30, cy: 100 });
  assert.equal(g.earned.has(BONUS(3)), false, "an episode still to settle covers nothing yet");
  assert.equal(g.earned.has(BONUS(0)), false);
  // The bank after: ann 500 + 240 + 100; bo 500; cy 500 - 100 - 50; di 500 + 80; ed 500.
  assert.deepEqual(obj(g.points), { ann: 840, bo: 500, cy: 350, di: 580, ed: 500 });
  // The losing stakes are read from the stake lines themselves, window by window.
  const boot = G.fullSpec(pool()).ask[0];
  assert.deepEqual(obj(G.lostStakes(boot, g.verdicts.get("boot|1"), rows.filter((r) => r.question === "boot" && r.episode === 1))), { bo: 50, cy: 120 });
  assert.deepEqual(obj(G.lostStakes(boot, g.verdicts.get("boot|2"), rows.filter((r) => r.question === "boot" && r.episode === 2))), {}, "off: nothing lost");
  assert.deepEqual(obj(G.lostStakes(boot, g.verdicts.get("boot|3"), rows.filter((r) => r.question === "boot" && r.episode === 3))), {}, "waiting: nothing lost");
  const ticket = G.fullSpec(pool()).ask[3];
  assert.deepEqual(obj(G.lostStakes(ticket, g.verdicts.get("ticket|1"), rows.filter((r) => r.question === "ticket" && r.episode === 1))), { bo: 20 });
  assert.deepEqual(obj(G.bonusCover(new Map([["a", 40], ["b", 100], ["c", 250], ["d", 0]]), G.bankOf(pool()))), { a: 40, b: 100, c: 100 });
  assert.deepEqual(obj(G.bonusCover(new Map([["a", 40]]), { start: 500, out: false, bonus: 0, most: null })), {});
  assert.deepEqual(obj(G.bonusCover(new Map([["a", 40]]), null)), {});
  assert.deepEqual([...G.bonusCovered(g.earned, "ann")], [[1, 60], [2, 30]]);
  assert.deepEqual([...G.bonusCovered(g.earned, "ed")], []);
  // Everything that adds `earned` up by episode has the cover in it (game-plays.ts episodesOfEarned: the season grid's squares).
  const jiti = require("jiti")(__filename, { alias: { "@": require("path").join(__dirname, "..", "src") } });
  const { episodesOfEarned } = jiti("../src/lib/game/game-plays.ts");
  const byEp = episodesOfEarned(g.earned);
  assert.deepEqual([...byEp.get("ann")], [[1, 240], [2, 100]]);
  assert.deepEqual([...byEp.get("bo")], [[1, 0]]);
  assert.deepEqual([...byEp.get("cy")], [[1, -100], [2, -50]]);
  assert.deepEqual([...byEp.get("di")], [[1, 80]]);
  assert.equal(byEp.has("ed"), false);
  // Graded as it stood once each episode was in (the walk's facts): Episode 1 alone, then both.
  assert.deepEqual(obj(A.grade(s, rows, G.factsThrough(A.facts(s), 1)).points), { ann: 740, bo: 500, cy: 400, di: 580, ed: 500 });
  assert.deepEqual(obj(A.grade(s, rows, G.factsThrough(A.facts(s), 2)).points), obj(g.points));
});

test("round e3b, bonus bets: from a bank of nothing; no cover asked once; a bank without them graded exactly as it was", () => {
  // The pure use-or-lose game: nobody starts with a bank. ann's 50 on the boot hits at x3 (+100); bo's 50 misses (covered): 0.
  let s = poolLeague(pool({ start: 0, bonus: 50 }), ["ann", "bo", "cy"]);
  night(s, 1, { out: [9], imm: [0] });
  let g = A.grade(s, [...slip(s, "ann", 1, { boot: [9, 50] }), ...slip(s, "bo", 1, { boot: [8, 50] })]);
  assert.deepEqual(obj(g.points), { ann: 100, bo: 0, cy: 0 });
  assert.deepEqual(obj(g.earned.get(BONUS(1))), { bo: 50 });
  // A stake asked once has no bonus bets: lost, it's the bank's.
  const WIN = { id: "win", ask: "Who wins?", answer: "person", points: 0, closes: "finale", wager: "total", settle: { by: "results", take: "winner" } };
  s = poolLeague(pool(POOL_BANK, [WIN]), ["ann", "bo"]);
  night(s, 1, { out: [9], imm: [0] });
  const rows = [
    { playerId: "ann", question: "win", episode: 0, answer: { answer: cid(s, 3), stake: 80 } },
    { playerId: "bo", question: "win", episode: 0, answer: { answer: cid(s, 0), stake: 80 } },
    ...slip(s, "ann", 1, { boot: [8, 70] }),
  ];
  g = A.grade(s, rows, { ...A.facts(s), winner: cid(s, 0), ended: true, over: true });
  assert.deepEqual(obj(g.earned.get("win|0")), { ann: -80, bo: 80 });
  assert.deepEqual(obj(g.earned.get(BONUS(1))), { ann: 70 }, "the episode's own stake is covered");
  assert.equal(g.earned.has(BONUS(0)), false, "the one asked once isn't");
  assert.deepEqual(obj(g.points), { ann: 420, bo: 580 });
  // A bank with neither bonus bets nor a limit: the same sheet at even money, graded to the old numbers (ann 500 + 100 - 60 + 40, bo
  // 500 - 50 - 30 - 20, cy 500 - 120 - 80, di 500 + 10 + 3 x 20), with no window of the grade's own.
  s = poolLeague(game([{ ...BOOT, points: 0, wager: "total" }, { ...IMM, points: 0, wager: "total" }, { ...IDOL, points: 0, wager: "total" }, TICKET], { bank: { start: 500 } }));
  night(s, 1, { out: [9], imm: [0], idol: [1] });
  g = A.grade(s, [
    ...slip(s, "ann", 1, { boot: [9, 100], imm: [2, 60], idol: ["yes", 40] }),
    ...slip(s, "bo", 1, { boot: [8, 50], imm: [3, 30], ticket: [["boot", "imm"], 20] }),
    ...slip(s, "cy", 1, { boot: [8, 120], idol: ["no", 80] }),
    ...slip(s, "di", 1, { boot: [9, 10], idol: ["yes", 0], ticket: [["boot", "idol"], 20] }),
  ]);
  assert.deepEqual(obj(g.points), { ann: 580, bo: 400, cy: 300, di: 570, ed: 500 });
  assert.deepEqual([...g.earned.keys()].sort(), ["boot|1", "idol|1", "imm|1", "ticket|1"]);
  // A limit an episode alone covers nothing either.
  s = poolLeague(pool({ start: 500, most: 100 }), ["ann"]);
  night(s, 1, { out: [9], imm: [0] });
  g = A.grade(s, slip(s, "ann", 1, { boot: [8, 70] }));
  assert.deepEqual(obj(g.points), { ann: 430 });
  assert.equal(g.earned.has(BONUS(1)), false);
});

test("round e3b, the stake's most: the episode's bonus bets, then the bank up to its limit; what other episodes put at risk held back", () => {
  const bank = G.bankOf(pool());
  const most = (points, held, key, staking, covered) => G.stakeMost(points, new Map(held), key, staking ? new Map(staking) : undefined, bank, covered ? new Map(covered) : undefined);
  // Nothing down: 100 bonus bets and 100 from the bank.
  assert.equal(most(500, [], "boot|4"), 200);
  // Other stakes the same episode come off it; the stake being sized doesn't count against itself.
  assert.equal(most(500, [["imm|4", 60]], "boot|4"), 140);
  assert.equal(most(500, [["imm|4", 150]], "boot|4"), 50);
  assert.equal(most(500, [["imm|4", 150], ["idol|4", 50]], "boot|4"), 0);
  assert.equal(most(500, [["boot|4", 80], ["imm|4", 60]], "boot|4"), 140);
  // What this answer sends stands in for what's stored (a stake changed, a stake taken back as 0).
  assert.equal(most(500, [["imm|4", 150]], "boot|4", [["imm|4", 20]]), 180);
  assert.equal(most(500, [["imm|4", 150]], "boot|4", [["imm|4", 0]]), 200);
  assert.equal(most(500, [], "boot|4", [["imm|4", 90], ["idol|4", 30]]), 80);
  // The bank holds it where it's smaller than the limit; an empty bank still has its bonus bets.
  assert.equal(most(30, [], "boot|4"), 130);
  assert.equal(most(0, [], "boot|4"), 100);
  assert.equal(most(0, [["imm|4", 100]], "boot|4"), 0);
  assert.equal(most(30.5, [], "boot|4"), 130, "whole");
  // Another episode still to settle: only what its bonus bets don't cover is at risk (150 down: 50 of the bank).
  assert.equal(most(120, [["boot|3", 150]], "boot|4"), 170);
  assert.equal(most(120, [["boot|3", 80]], "boot|4"), 200, "all bonus bets there: the bank is free");
  assert.equal(most(120, [["boot|3", 100], ["idol|3", 50]], "boot|4"), 170, "an episode's stakes together");
  assert.equal(most(120, [["boot|3", 150], ["boot|5", 130]], "boot|4"), 140, "two others, each its own bonus bets");
  assert.equal(most(40, [["boot|3", 150]], "boot|4"), 100);
  // ...and an episode partly settled has only the cover its bonus bets have left (the grade's: bonusCovered).
  assert.equal(most(120, [["idol|3", 50]], "boot|4", null, [[3, 100]]), 170, "its bonus bets spent: the 50 is the bank's");
  assert.equal(most(120, [["idol|3", 50]], "boot|4", null, [[3, 70]]), 200, "30 of them left: 20 at risk");
  // A stake asked once (episode 0) is the bank's whole: held back, with no bonus bets and no limit of its own.
  assert.equal(most(120, [["win|0", 90]], "boot|4"), 130);
  assert.equal(most(500, [["boot|4", 150], ["first|0", 20]], "win|0"), 430, "500 less the 50 at risk in Episode 4 and the 20 asked once");
  assert.equal(most(500, [], "win|0"), 500);
  // Its parts, for words and reads.
  const parts = (points, held, key) => G.stakeParts(points, new Map(held), key, undefined, bank);
  assert.deepEqual(parts(500, [["imm|4", 60]], "boot|4"), { most: 140, bonus: 40, bank: 100, by: "limit", terms: { start: 500, bonus: 100, most: 100, one: null } });
  assert.deepEqual(parts(30, [], "boot|4"), { most: 130, bonus: 100, bank: 30, by: "balance", terms: { start: 500, bonus: 100, most: 100, one: null } });
  assert.equal(parts(500, [], "win|0").by, null, "asked once: the new rules don't reach it");
  // A limit and no bonus bets; bonus bets and no limit.
  const only = (b, points, held, key) => G.stakeMost(points, new Map(held), key, undefined, b);
  assert.equal(only({ start: 500, out: false, bonus: 0, most: 100 }, 500, [["imm|4", 30]], "boot|4"), 70);
  assert.equal(only({ start: 500, out: false, bonus: 0, most: 100 }, 500, [["boot|3", 100]], "boot|4"), 100, "each episode its own limit");
  assert.equal(only({ start: 500, out: false, bonus: 0, most: 100 }, 150, [["boot|3", 100]], "boot|4"), 50, "the 100 riding on Episode 3 is all the bank's");
  assert.equal(only({ start: 500, out: false, bonus: 100, most: null }, 500, [["imm|4", 30]], "boot|4"), 570);
  // A bank with neither, and no bank at all: exactly what it always was, whichever episode a stake is in.
  const held = [["imm|4", 150], ["boot|3", 100], ["win|0", 20]];
  const old = { start: 500, out: false, bonus: 0, most: null };
  for (const b of [undefined, null, old, { start: 500 }]) {
    assert.equal(only(b, 500, held, "boot|4"), 230);
    assert.equal(only(b, 500, held, "win|0"), 250);
    assert.equal(only(b, 100, held, "boot|4"), 0);
    assert.equal(only(b, 8.33, [], "boot|1"), 8);
    assert.equal(G.stakeMost(500, new Map(held), "boot|4", new Map([["imm|4", 0], ["idol|4", 40]]), b), 340);
    assert.deepEqual(G.stakeParts(500, new Map(held), "boot|4", undefined, b), { most: 230, bonus: 0, bank: 230, by: null, terms: { start: b ? 500 : 0, bonus: 0, most: null, one: null } });
  }
  assert.equal(G.stakeMost(500, new Map(held), "boot|4"), 230, "called as it always was");
});

test("round e3b, a stake over its most is told which limit it hit", () => {
  const q = G.fullQuestion({ ...BOOT, points: 0, wager: "total", odds: 3 });
  const said = (bank, points, held, stake = 100000) => G.answerProblem(q, { answer: "x", stake }, null, G.stakeParts(points, new Map(held), "boot|4", undefined, bank));
  const POOLED = G.bankOf(pool());
  assert.equal(said({ ...POOLED, most: 50 }, 500, []), "Stake 0 to 150: 100 free and up to 50 from your bank this episode");
  assert.equal(said(POOLED, 500, [], 200), null, "at its most: taken");
  assert.equal(said(POOLED, 500, [], 201), "Stake 0 to 200: 100 free and up to 100 from your bank this episode");
  assert.equal(said(POOLED, 500, [["imm|4", 99]]), "Stake 0 to 101: 1 free and up to 100 from your bank this episode");
  assert.equal(said(POOLED, 500, [["imm|4", 150]]), "Stake 0 to 50: none of your free chips left and up to 50 from your bank this episode");
  assert.equal(said(POOLED, 500, [["imm|4", 200]]), "Stake 0: none of your free chips left and no more from your bank this episode");
  assert.equal(said(POOLED, 500, [["imm|4", 200]], 0), null, "a stake of nothing is always taken");
  assert.equal(said(POOLED, 30, []), "Stake 0 to 130: 100 free and the 30 left in your bank");
  assert.equal(said(POOLED, 0, []), "Stake 0 to 100: 100 free and nothing left in your bank");
  assert.equal(said(POOLED, 0, [["imm|4", 100]]), "Stake 0: none of your free chips left and nothing left in your bank");
  assert.equal(said({ ...POOLED, bonus: 0 }, 500, [["imm|4", 30]]), "Stake 0 to 70: up to 70 from your bank this episode");
  assert.equal(said({ ...POOLED, bonus: 0 }, 500, [["imm|4", 100]]), "Stake 0: no more from your bank this episode");
  // A ticket's stake is held, and told, the same way.
  const t = G.fullQuestion({ ...TICKET, pays: [3, 4] });
  assert.equal(G.answerProblem(t, { legs: ["boot", "idol"], stake: 500 }, null, G.stakeParts(500, new Map([["boot|4", 60]]), "ticket|4", undefined, POOLED)), "Stake 0 to 140: 40 free and up to 100 from your bank this episode");
  // The question's own most says itself as it always did; so does a bank without the new rules, and a stake asked once.
  const capped = G.fullQuestion({ ...BOOT, points: 0, wager: 50, odds: 3 });
  assert.equal(G.answerProblem(capped, { answer: "x", stake: 51 }, null, G.stakeParts(500, new Map(), "boot|4", undefined, POOLED)), "Stake 0 to 50 points");
  assert.equal(G.answerProblem(capped, { answer: "x", stake: 51 }, null, G.stakeParts(0, new Map([["imm|4", 70]]), "boot|4", undefined, POOLED)), "Stake 0 to 30: 30 free and nothing left in your bank", "the bank's limit under the question's own");
  assert.equal(said({ start: 500, out: false, bonus: 0, most: null }, 500, [["imm|4", 100]]), "Stake 0 to 400 points");
  assert.equal(said(null, 0, []), "You have no points to stake yet: stake 0");
  assert.equal(G.answerProblem(q, { answer: "x", stake: 999 }, null, G.stakeParts(500, new Map(), "boot|0", undefined, POOLED)), "Stake 0 to 500 points");
  assert.equal(G.answerProblem(q, { answer: "x", stake: 1.5 }, null, G.stakeParts(500, new Map(), "boot|4", undefined, POOLED)), "Stake 0 to 200: 100 free and up to 100 from your bank this episode", "a whole number");
});

test("round e3b, the limit and the grade agree: staking the most every episode and losing it all never takes a bank below nothing", () => {
  // Two episodes open at once (Episode 2's bets made before Episode 1 has results), then both settle, lost.
  const s = poolLeague(pool(), ["ann"]);
  const qs = A.questions(s);
  const bank = G.bankOf(S.gameOf(s));
  const rows = [];
  const stakeAt = (question, n, wrong) => {
    const g = A.grade(s, rows);
    const held = G.heldStakes(qs, rows, g.verdicts, "ann", bank);
    const most = G.stakeMost(g.points.get("ann"), held, `${question}|${n}`, undefined, bank, G.bonusCovered(g.earned, "ann"));
    rows.push(...slip(s, "ann", n, { [question]: [wrong, most] }));
    return most;
  };
  S.ensureEpisodeNumber(s, 1, false);
  S.ensureEpisodeNumber(s, 2, false);
  assert.equal(stakeAt("boot", 1, 8), 200);
  assert.equal(stakeAt("imm", 1, 3), 0, "the episode's limit is reached");
  assert.equal(stakeAt("boot", 2, 8), 200, "the next episode has its own bonus bets and limit: 100 of the bank is at risk in each");
  night(s, 1, { out: [9], imm: [0] });
  assert.equal(A.grade(s, rows).points.get("ann"), 400, "Episode 1: 200 lost, 100 covered");
  night(s, 2, { out: [7], imm: [0] });
  assert.equal(A.grade(s, rows).points.get("ann"), 300);
  // On to a bank that runs dry: 100 a night from the bank, three more nights, then only the bonus bets.
  for (let n = 3; n <= 8; n++) {
    S.ensureEpisodeNumber(s, n, false);
    const most = stakeAt("boot", n, 0);
    night(s, n, { out: [9 - n], imm: [1] });
    const left = A.grade(s, rows).points.get("ann");
    assert.equal(most, n <= 5 ? 200 : 100, `Episode ${n}`);
    assert.equal(left, Math.max(0, 300 - 100 * (n - 2)), `after Episode ${n}`);
  }
  assert.equal(A.grade(s, rows).points.get("ann"), 0, "empty, never below, and still betting its bonus bets");
});

test("round e3b, its words: what a bet pays, the bonus bets, the limit, what a losing bet costs; a bank without them as it was", () => {
  const d = (spec) => G.describeSpec(G.fullSpec(spec), { ...WORDS, moments: T_CTX.moments });
  const p = d(pool());
  assert.match(p.sentence, /Bet on each: right pays ×3 on who goes home and who wins immunity, ×2 on whether an idol is found; wrong, you lose your stake\. Build a ticket from who goes home, who wins immunity and whether an idol is found: put two to three of your calls on it; all of them right pays ×4 for two, ×5 for three\. Everyone starts with a bank of 500 points and gets 100 free chips to bet each episode: use them or lose them\. You can add up to 100 from your bank each episode\.$/);
  for (const rule of [
    "Before each episode: Who goes home? Bet on it: right pays ×3, so you win 2 times your stake; wrong, you lose your stake.",
    "Before each episode: Is an idol found? Bet on it: right pays ×2, so you win your stake; wrong, you lose your stake.",
    `Before each episode: Build a ticket: from "Who goes home?", "Who wins immunity?" and "Is an idol found?", put two to three of your answers on it and bet on all of them being right. All right, it pays ×4 for two, ×5 for three; one wrong, or left blank, you lose your stake. A leg that doesn't count drops out and the ticket rides on the rest (none left: your stake back).`,
    "Everyone starts with a bank of 500 points and gets 100 free chips to bet each episode: use them or lose them.",
    "A bet uses your free chips first, then your bank: up to 100 from your bank each episode.",
    "A losing bet costs your free chips first: each episode, your bank only loses what you lost past them. A right bet wins the same either way.",
    "You can't bet more of your bank than you have, less what's still riding on bets to be settled. With an empty bank you still get your free chips.",
    "Most points wins.",
  ]) assert.ok(p.rules.includes(rule), `${rule}\n${p.rules.join("\n")}`);
  assert.ok(!p.rules.some((r) => /—/.test(r)) && !/—/.test(p.sentence), "no em dashes");
  const first = p.rules.indexOf("Everyone starts with a bank of 500 points and gets 100 free chips to bet each episode: use them or lose them.");
  assert.deepEqual(p.ruleAt.slice(first, first + 4), ["start", "start", "start", "start"], "the bank's rules are the start's");
  assert.match(p.short.line, /Bank of 500/);
  // From a bank of nothing, with no limit.
  const zero = d(pool({ start: 0, bonus: 50 }));
  assert.match(zero.sentence, /Everyone gets 50 free chips to bet each episode: use them or lose them\.$/);
  assert.ok(zero.rules.includes("Everyone gets 50 free chips to bet each episode: use them or lose them. Nobody starts with a bank: what you win goes into yours."));
  assert.ok(zero.rules.includes("A bet uses your free chips first, then your bank."));
  assert.match(zero.short.line, /50 free each episode$/);
  // A limit an episode, no bonus bets: the bank's own line, and the limit's.
  const lim = d(game([{ ...BOOT, wager: "total" }], { bank: { start: 500, most: 100 } }));
  assert.match(lim.sentence, /Everyone starts with a bank of 500 points\. You can stake up to 100 of it each episode\.$/);
  assert.ok(lim.rules.includes("Everyone starts with a bank of 500 points, and every stake comes out of it: you can't stake more than you have left, less what's still riding on answers to be settled. Run out and you can still answer, with nothing to stake."));
  assert.ok(lim.rules.includes("You can stake up to 100 from your bank each episode."));
  // A fixed payout with no bank: the question's points, then the bet.
  const fixed = d(game([{ ...BOOT, wager: 5, odds: 2.5 }]));
  assert.match(fixed.sentence, /10 points for each right answer\. Bet up to 5 points on it: right pays ×2\.5; wrong, you lose your stake\.$/);
  assert.ok(fixed.rules.includes("Before each episode: Who goes home? 10 points if you're right. Bet up to 5 points on it: right pays ×2.5, so you win 1.5 times your stake; wrong, you lose your stake."), fixed.rules.join("\n"));
  // The same sheet on a bank with neither, at even money: every word as it was.
  const was = d(game([{ ...BOOT, points: 0, wager: "total" }, { ...IMM, points: 0, wager: "total" }, { ...IDOL, points: 0, wager: "total" }, TICKET], { bank: { start: 500 } }));
  assert.match(was.sentence, /Stake any of your bank on each: double or nothing\. Build a ticket from who goes home, who wins immunity and whether an idol is found: put two to three of your calls on it and stake any of your bank; all of them right wins 3 times your stake for two, 7 for three\. Everyone starts with a bank of 500 points\.$/);
  assert.ok(was.rules.includes("Before each episode: Who goes home? 0 points if you're right. Stake any of your bank on it: right, you win them too; wrong, you lose them."));
  assert.ok(was.rules.includes("Everyone starts with a bank of 500 points, and every stake comes out of it: you can't stake more than you have left, less what's still riding on answers to be settled. Run out and you can still answer, with nothing to stake."));
  assert.equal(was.short.line.includes("bonus"), false);
});

test("round e3b, Start a game: the betting pool's base comes with the new rules; A bank's three settings, in order", () => {
  const C = require("../src/lib/game/start-gallery/index.js");
  const base = C.baseById("bank");
  // Tuned after the six-way playthrough (2026-12-12), then loosened the same day (the user: "maybe the big nights are part of the
  // fun"), then: "These settings are technically possible but the straight forward nonrestrictive approach is the default." A bank
  // and bonus bets, no limit on one bet or from the bank an episode; the ticket two legs at x4.
  assert.deepEqual(base.spec.score.bank, { start: 500, bonus: 100 });
  assert.deepEqual(base.spec.ask.map((q) => [q.id, q.wager, q.odds, q.pays]), [["boot", "total", "likely", undefined], ["imm", "total", "likely", undefined], ["idol", "total", "likely", undefined], ["ticket", "total", "likely", undefined]]);
  // (Each by how likely it is, since note 1221: saying yes to everything had won half the leagues. What that pays: tests/plays-build-engine.test.js.)
  // Split bets on the two who-bets (the user, 2026-12-12): two picks, half on each, each paying its own; Off takes them away, On puts them back.
  assert.deepEqual(base.spec.ask.map((q) => q.split || null), [{ most: 2 }, { most: 2 }, null, null]);
  const pg0 = {};
  const noSplit = C.setControl(C.expand(base.spec), "bank", "split", false, pg0);
  assert.equal(noSplit.ask.some((q) => q.split), false);
  assert.deepEqual(C.setControl(noSplit, "bank", "split", true, pg0).ask.map((q) => q.split || null), [{ most: 2 }, { most: 2 }, null, null]);
  // At a fixed payout a split pays half a times under it.
  const fixed = { ...base.spec, ask: base.spec.ask.map(({ split, ...q }) => ({ ...q, odds: split ? 3 : undefined, ...(split ? { split: { most: 2, odds: 2.5 } } : {}), ...(q.id === "ticket" ? { pays: [3] } : {}) })) };
  assert.deepEqual(C.setControl(C.setControl(C.expand(fixed), "bank", "split", false, pg0), "bank", "split", true, pg0).ask.map((q) => q.split || null), [{ most: 2, odds: 2.5 }, { most: 2, odds: 2.5 }, null, null]);
  assert.equal(base.about, "Everyone starts with 500 points and gets 100 free chips to bet each episode: use them or lose them. The less likely a bet, the more it pays. Points, never money.");
  assert.ok(!/—/.test(base.about) && !/long shot/i.test(JSON.stringify(base)), "no em dash, no long shots");
  // Its ticket: two legs, what each pays multiplied.
  assert.equal(G.ticketOf(G.fullSpec(base.spec).ask[3]).likely, true);
  // The other banks are exactly as they were: no bonus bets, no limit, even money.
  for (const id of ["props"]) {
    const b = C.baseById(id);
    assert.deepEqual(b.spec.score.bank, { start: 500 }, id);
    assert.ok(b.spec.ask.every((q) => q.odds === undefined && q.pays === undefined), id);
  }
  for (const b of [...C.BASES, ...C.SPORT]) {
    if (b.id === "bank" || !b.spec) continue;
    const own = b.spec.score && b.spec.score.bank;
    if (own) assert.deepEqual(Object.keys(own).filter((k) => k !== "start" && k !== "out"), [], `${b.id}: no bonus bets or limit of its own`);
    assert.ok(!(b.spec.ask || []).some((q) => typeof q.odds === "number"), `${b.id}: no fixed payout`);
  }
  // ...in the files themselves too (the sports' banks, sp-bank and s-bank, among them): one bank with bonus bets, the betting pool's.
  const raw = JSON.stringify(require("../src/lib/game/start-gallery/bases.json")) + JSON.stringify(require("../src/lib/game/start-gallery/sports.json"));
  assert.equal((raw.match(/"bonus":/g) || []).length, 1);
  assert.equal((raw.match(/"odds":"likely"/g) || []).length, 4, "the betting pool's four");
  assert.equal((raw.match(/"split":/g) || []).length, 2, "and their split bets");
  // The change's controls on the base: where everyone starts, the bonus bets, the most from the bank; then what a guess can take.
  const pg = {};
  const state = (s) => C.changeStates(s, "bets", pg).find((c) => c.id === "bank");
  let s = C.expand(base.spec);
  const on = state(s);
  assert.equal(on.on, true);
  assert.deepEqual(on.controls.map((k) => [k.id, k.label, k.value]), [
    ["start", "Everyone starts with", 500],
    ["bonus", "Free chips to bet each episode", 100],
    ["most", "Most from your bank each episode", "none"],
    ["one", "Most free chips on one bet", "none"],
    ["split", "Bet on two at once", true],
  ], "At zero and the most on one bet in all aren't offered while bonus bets are on");
  const ctl = (st, id) => st.controls.find((k) => k.id === id);
  assert.deepEqual(ctl(on, "start").options, [[0, "0"], [250, "250"], [500, "500"], [1000, "1,000"]], "0 only with bonus bets");
  assert.deepEqual(ctl(on, "bonus").options, [[0, "Off"], [50, "50"], [100, "100"], [200, "200"]]);
  assert.deepEqual(ctl(on, "bonus").other, { min: 1, max: G.MAX_BONUS }, "and Other");
  assert.equal(ctl(on, "bonus").sub, "Lost if unused");
  assert.deepEqual(ctl(on, "most").options, [[50, "50"], [100, "100"], [250, "250"], ["none", "No limit"]]);
  assert.deepEqual(ctl(on, "one").options, [[25, "25"], [50, "50"], ["none", "No limit"]], "a quarter or half of the bonus bets");
  assert.equal(ctl(on, "one").sub, "More comes from your bank");
  // Each set, the engine's check passing all the way.
  const ok = (x) => assert.deepEqual(G.specProblems(x, T_CTX), [], JSON.stringify(x.score));
  ok(s);
  s = C.setControl(s, "bank", "start", 0, pg);
  assert.deepEqual(s.score.bank, { start: 0, bonus: 100 });
  ok(s);
  s = C.setControl(s, "bank", "one", 50, pg);
  s = C.setControl(s, "bank", "most", 100, pg);
  assert.deepEqual(s.score.bank, { start: 0, bonus: 100, one: 50, most: 100 });
  ok(s);
  s = C.setControl(s, "bank", "most", "none", pg);
  assert.deepEqual(s.score.bank, { start: 0, bonus: 100, one: 50 });
  assert.equal(ctl(state(s), "most").value, "none");
  ok(s);
  s = C.setControl(s, "bank", "most", 250, pg);
  s = C.setControl(s, "bank", "bonus", 200, pg);
  assert.deepEqual(s.score.bank, { start: 0, bonus: 200, most: 250, one: 50 });
  ok(s);
  assert.deepEqual(ctl(state(s), "one").options, [[50, "50"], [100, "100"], ["none", "No limit"]], "a quarter or half of 200");
  // Fewer bonus bets than the most on one bet: it comes down to half of them.
  assert.deepEqual(C.setControl(s, "bank", "bonus", 50, pg).score.bank, { start: 0, bonus: 50, most: 250, one: 25 });
  ok(C.setControl(s, "bank", "bonus", 50, pg));
  assert.deepEqual(C.setControl(s, "bank", "one", "none", pg).score.bank, { start: 0, bonus: 200, most: 250 });
  // Bonus bets off: a bank of nothing has nothing to play with (its start comes back), 0 isn't offered, and At zero is.
  s = C.setControl(s, "bank", "bonus", 0, pg);
  assert.deepEqual(s.score.bank, { start: 100, most: 250 });
  ok(s);
  const off = state(s);
  assert.deepEqual(off.controls.map((k) => [k.id, k.value]), [["start", 100], ["bonus", 0], ["most", 250], ["take", "total"], ["split", true], ["out", false]]);
  assert.deepEqual(ctl(off, "start").options, [[100, "100"], [500, "500"], [1000, "1,000"]]);
  assert.equal(ctl(off, "out").label, "At zero");
  // You're out, then bonus bets on again: nobody's bank is ever out of play, so it goes.
  s = C.setControl(s, "bank", "out", true, pg);
  assert.equal(s.score.bank.out, true);
  ok(s);
  s = C.setControl(s, "bank", "bonus", 50, pg);
  assert.deepEqual(s.score.bank, { start: 100, most: 250, bonus: 50 });
  ok(s);
  // ...and You're out set where it isn't offered (a typed game's order sets a control straight) turns the bonus bets off.
  const typed = C.setControl(C.setControl(C.expand(base.spec), "bank", "start", 0, pg), "bank", "out", true, pg);
  assert.deepEqual(typed.score.bank, { start: 100, out: true });
  ok(typed);
  assert.deepEqual(C.setControl(C.expand(base.spec), "bank", "out", false, pg).score.bank, { start: 500, bonus: 100 }, "Keep playing, where it is already, changes nothing");
  // The change made on another game starts as it always did: a bank of 100, no bonus bets, no limit.
  const sheet = C.applyChange(C.expand(C.baseById("sheet").spec), "bank", pg);
  assert.deepEqual(sheet.score.bank, { start: 100 });
  assert.deepEqual(state(sheet).controls.map((k) => [k.id, k.value]), [["start", 100], ["bonus", 0], ["most", "none"], ["take", "total"], ["split", false], ["out", false]]);
  // The example's numbers, with the settings as they stand. With no limits a great night is everything on a who-bet that hits: the
  // 100 bonus bets and the whole bank (600 x 2); never bet, you stay at the start.
  const base2 = (...sets) => sets.reduce((x, [k, v]) => C.setControl(x, "bank", k, v, pg), C.expand(fixed));
  assert.equal(C.bankExample(base.spec).best, null, "by how likely it is: no one number to say");
  assert.deepEqual(C.bankExample(fixed), { start: 500, bonus: 100, most: null, best: 3, stake: 600, great: 1200, never: 500 });
  // With the limits set: 50 bonus bets on one bet and 100 from the bank: the first who-bet 150 (+300), the second 50 (+100).
  assert.deepEqual(C.bankExample(base2(["one", 50], ["most", 100])), { start: 500, bonus: 100, most: 100, best: 3, stake: 200, great: 400, never: 500 });
  assert.deepEqual(C.bankExample(base2(["one", 50], ["most", 50])), { start: 500, bonus: 100, most: 50, best: 3, stake: 150, great: 300, never: 500 });
  assert.deepEqual(C.bankExample(base2(["most", 100])), { start: 500, bonus: 100, most: 100, best: 3, stake: 200, great: 400, never: 500 }, "any of the bonus bets on one: the same night on one bet");
  assert.deepEqual(C.bankExample(base2(["start", 0])), { start: 0, bonus: 100, most: null, best: 3, stake: 100, great: 200, never: 0 });
  assert.deepEqual(C.bankExample(sheet), { start: 100, bonus: 0, most: null, best: 2, stake: 100, great: 100, never: 100 }, "the old game: even money on the whole bank");
  assert.equal(C.bankExample(C.baseById("sheet").spec), null, "no bank, no example");
});

test("round e3b, no bank is ever staked below nothing: seeded seasons of random bets within the limit, an episode's bets settling at different times", () => {
  // "An idol found in this episode or the next?" settles an episode after the others asked with it, so while the next episode's bets
  // are open an episode is partly settled: its bonus bets may have covered losses already (bonusCovered), and what's still riding
  // there is the bank's past what cover is left.
  const SOON = { id: "soon", ask: "An idol found in this episode or the next?", answer: "yesNo", points: 0, asked: "each", over: 2, wager: "total", settle: { by: "moment", moment: "idolFound", take: "happened" } };
  const sheet = (bank) => game([{ ...BOOT, points: 0, wager: "total", odds: 3 }, { ...IDOL, points: 0, wager: "total" }, SOON], { bank });
  // A seeded source (mulberry32): the same bets every run.
  let seed = 11;
  const rand = (n) => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n);
  };
  const seats = ["ann", "bo", "cy"];
  let partly = 0;
  for (const bank of [POOL_BANK, { start: 50, bonus: 100 }, { start: 0, bonus: 50, most: 20 }, { start: 200, most: 60 }, { start: 200 }]) {
    for (let season = 0; season < 6; season++) {
      const s = poolLeague(sheet(bank), seats);
      const qs = A.questions(s);
      const terms = G.bankOf(S.gameOf(s));
      const rows = [];
      const low = () => Math.min(...seats.map((p) => A.grade(s, rows).points.get(p)));
      for (let n = 1; n <= 8; n++) {
        S.ensureEpisodeNumber(s, n, false);
        for (const p of seats) {
          for (const q of ["boot", "idol", "soon"]) {
            const g = A.grade(s, rows);
            const covered = G.bonusCovered(g.earned, p);
            if (covered.has(n - 1) && rows.some((r) => r.playerId === p && r.question === "soon" && r.episode === n - 1 && r.answer.stake > 0)) partly++;
            const most = G.stakeMost(g.points.get(p), G.heldStakes(qs, rows, g.verdicts, p, terms), `${q}|${n}`, undefined, terms, covered);
            const stake = most && rand(4) ? rand(most + 1) : rand(3) ? most : 0;
            rows.push(...slip(s, p, n, { [q]: [q === "boot" ? rand(10) : rand(2) ? "yes" : "no", stake] }));
          }
          if (terms.most !== null || terms.bonus) {
            const down = rows.filter((r) => r.playerId === p && r.episode === n).reduce((t, r) => t + r.answer.stake, 0);
            assert.ok(down <= terms.bonus + (terms.most ?? Infinity), `${JSON.stringify(bank)}: Episode ${n}, ${p} has ${down} down`);
          }
        }
        night(s, n, { out: [10 - n], imm: [0], idol: rand(2) ? [1] : [] });
        assert.ok(low() >= 0, `${JSON.stringify(bank)}: season ${season}, after Episode ${n}: ${low()}`);
      }
    }
  }
  assert.ok(partly > 20, `an episode partly settled while the next one's bets were made, often (${partly})`);
});

test("the blind replays build a ticket from the answers a seat gives with it", () => {
  const B = require("../scripts/dev-test/blind.js");
  const q = { id: "ticket", answer: "ticket", wager: "total", stakeMost: 50, ticket: { of: ["boot", "imm", "idol"], min: 2, max: 3, pays: [3, 7] } };
  assert.deepEqual(B.ticketFor(q, { boot: "c1", idol: { answer: "yes", stake: 2 } }), { legs: ["boot", "idol"], stake: 2 });
  assert.equal(B.ticketFor(q, { boot: "c1" }), undefined, "fewer than it takes: none");
  assert.deepEqual(B.ticketFor({ ...q, stakeMost: 0 }, { boot: "c1", imm: "c2", idol: "no" }), { legs: ["boot", "imm", "idol"], stake: 0 });
  // Stakes drawn from one bank fit what's left of it together: 3 left, 2 on each of three, so 2, 1 and 0.
  const body = { boot: { answer: "c1", stake: 2 }, idol: { answer: "no", stake: 2 }, ticket: { legs: ["boot", "idol"], stake: 2 }, imm: "c2" };
  B.fitStakes([{ id: "boot", stakeMost: 3 }, { id: "idol", stakeMost: 3 }, { id: "ticket", stakeMost: 3 }, { id: "imm", stakeMost: null }], body);
  assert.deepEqual([body.boot.stake, body.idol.stake, body.ticket.stake, body.imm], [2, 1, 0, "c2"]);
});
