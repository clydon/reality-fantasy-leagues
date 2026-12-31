// What scores (src/lib/game/formats/rulebook-scores.js, docs/PLAN-rulebook-research.md): the question lists every moment,
// the ladder and the rarity steps; the review takes a rung for each moment (its points are the rung's plus rarity on a
// positive one, never the AI's own number), adds what's missing as custom moments, leaves out repeats, names and off-ladder
// rungs, keeps what it wasn't told about, holds back what's past the reader's mark without a trace, and leaves out what's
// settled. Answers here are made up; the ladder's own arithmetic is checked too. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const S = require("../src/lib/game/formats/rulebook-scores.js");
const { momentsFor } = require("../src/lib/game/formats/rulebook-moments.js");
const { BUILT_IN_BLOCKS } = require("../src/lib/game/formats/blocks/index.js");

const clone = (x) => JSON.parse(JSON.stringify(x));
const challenge = () => clone(BUILT_IN_BLOCKS.challenge.blocks);
const survivor = () => clone(BUILT_IN_BLOCKS.survivor.blocks);
/** A show built as Survivor is, with nobody's own choice of what finishing pays (Survivor's own is prices.test.js's): the pricing's to say, as on any other. */
const likeIt = () => {
  const b = survivor();
  for (const n of Object.values(b.momentNotes)) delete n.fixed;
  return Object.assign(b, { points: { ...b.points, finalist: { exclusive: 4, shared: 6 }, soleSurvivor: { exclusive: 2, shared: 6 } } });
};
const rung = (id) => S.LADDER.find((r) => r.id === id);
const wrap = (o) => "Sure, here it is:\n```json\n" + JSON.stringify(o) + "\n```\nLet me know if you want changes.";
/** Every moment of `blocks` on `rung` at `rarity`, `except` by id. */
const allOn = (blocks, rung, rarity = "mostEpisodes", except = {}) => Object.fromEntries(momentsFor(blocks).map((m) => [m.id, { rung, rarity, ...(except[m.id] || {}) }]));

test("the ladder keeps the four promises by construction, at every rarity, in exclusive and shared leagues", () => {
  const p = Object.fromEntries(S.LADDER.map((r) => [r.id, r.points]));
  // Rarity counts from earned up: a small edge is still a small edge, so the promises hold at every rarity.
  assert.ok(p.edge < S.RARITY_FROM && p.earned >= S.RARITY_FROM);
  for (const mode of [1, S.SHARED_RARITY]) {
    for (const { bump: b } of S.RARITY) {
      const bump = b * mode;
      // 1. The week's biggest win beats any two small edges, and an earned plus an edge, at the same rarity.
      assert.ok(p.wonAlone + bump > p.edge * 2 && p.wonAlone + bump > p.earned + bump + p.edge, `mode ${mode}, rarity +${bump}`);
      // 4. The outcome is a bonus on a season already earned: everything the winner collects in the last episode (priced as
      //    the wonSeason rung, finalist and all) is under two of the biggest weekly wins.
      assert.ok(p.wonSeason + bump < 2 * (p.wonAlone + bump), `mode ${mode}, rarity +${bump}: the finale`);
    }
  }
  // 3. What most people get each week stays under what one or two get.
  assert.ok(p.along < p.earned && p.edge < p.earned);
  // 2. The worst week (the worst way out, plus a slip; rarity adds nothing to a loss) is under one biggest win.
  assert.ok(Math.abs(p.ownFault + p.slip) < p.wonAlone && Math.abs(p.ownFault + p.slip * 2) <= p.wonAlone);
  // Top to bottom, strictly falling, the season's win on top; rarity's steps rising from 0.
  for (let i = 1; i < S.LADDER.length; i++) assert.ok(S.LADDER[i].points < S.LADDER[i - 1].points, S.LADDER[i].id);
  assert.equal(S.LADDER[0].id, "wonSeason");
  assert.deepEqual(S.RARITY.map((r) => r.bump), [0, 1, 2, 0]);
  assert.deepEqual(S.RARITY.filter((r) => r.zero).map((r) => r.id), ["oneOff"], "the one-off twist scores nothing at all");
});

test("the question lists every moment with its id and worth, the ladder, rarity, the show's parts, and the season so far", () => {
  const blocks = challenge();
  const q = S.buildScoresPrompt({ show: "The Challenge", season: "season 42", airing: true, aired: 5, episodeCount: 14, blocks });
  for (const m of momentsFor(blocks)) assert.ok(q.includes(`"${m.id}": ${m.label}`), m.id);
  // What the parts build is there to be read, not priced; what somebody added is priced.
  const [, already, asked] = q.split(/Already priced, the same on every show|The moments to price, each with its id/);
  assert.ok(already.includes('"winner"') && already.includes('"dailyChallengeWon"') && !already.includes('"captain"'));
  assert.ok(asked.includes('"captain"') && asked.includes('"nominatedSurvived"') && !asked.includes('- "winner"'));
  assert.ok(q.includes("now 1 (2 when shared)"), "a split value, in words");
  for (const r of S.LADDER) assert.ok(q.includes(`${r.id}: ${r.points > 0 ? "+" : ""}${r.points}. ${r.test}`), r.id);
  for (const r of S.RARITY) assert.ok(q.includes(r.zero ? `${r.id}: 0 in all, whatever its rung. ${r.test}` : `${r.id}: +${r.bump}. ${r.test}`), r.id);
  assert.match(q, /perUnit: for a moment counted per amount/);
  assert.match(q, /Daily challenge \(segment "dailyChallenge"\)/);
  assert.match(q, /5 of 14 episodes have aired/);
  assert.match(q, /recaps of this season's first 5 episodes/);
  assert.match(q, /its earlier seasons too/);
  assert.match(q, /No names and no results, anywhere/);
  assert.match(q, /"known": "pastSeasons" when this kind of moment has happened in earlier seasons/);
  assert.match(q, /"firstEpisode": the first episode of this season in which it could happen/);
  assert.match(q, /"counted": one of "yesNo"/);
  assert.doesNotMatch(q, /have been watched/, "the whole season is read: what's past the reader is held on our side");
  // A finished season: no airing line, how many episodes it has, and the search isn't pointed at particular episodes.
  const done = S.buildScoresPrompt({ show: "Survivor", season: "season 50", episodeCount: 13, blocks: survivor() });
  assert.doesNotMatch(done, /still airing/);
  assert.match(done, /This season has 13 episodes/);
  assert.doesNotMatch(done, /first \d+ episodes/);
});

test("the review takes each rung's points plus rarity on a positive one, keeps what it wasn't told, and writes a split value's halves", () => {
  const blocks = challenge();
  const answer = wrap({
    schema: 1,
    scores: {
      dailyChallengeWon: { rung: "wonAlone", rarity: "mostEpisodes", why: "the week's contest" },
      eliminationWon: { rung: "edge", rarity: "someEpisodes", why: "somebody's own idea of it" },
      winner: { rung: "out", rarity: "onceOrTwice", points: 99 },
      disqualified: { rung: "moon" },
      nominatedSurvived: { rung: "earned" },
      nobody: { rung: "edge" },
    },
    add: [],
  });
  const r = S.reviewScores(S.parseScoresAnswer(answer), blocks);
  const row = (id) => r.rows.find((x) => x.id === id);
  assert.deepEqual([row("dailyChallengeWon").before, row("dailyChallengeWon").after, row("dailyChallengeWon").rung, row("dailyChallengeWon").rarity, row("dailyChallengeWon").changed], [4, 8, "wonAlone", "mostEpisodes", true]);
  assert.equal(row("eliminationWon").after, 8, "a built moment stands where its kind does, whatever the answer says");
  assert.equal(row("finalist").after, 8, "bigPlay plus once or twice");
  assert.equal(row("winner").after, rung("wonSeason").points + 2, "the rung's points plus rarity, never the answer's own number");
  assert.equal(row("eliminated").after, -4, "rarity adds nothing to a loss");
  assert.equal(row("quit").after, -6, "nor to the worst way out");
  assert.equal(row("medicallyRemoved").after, 0, "nor to nothing");
  assert.equal(row("medicallyRemoved").changed, false, "the same value isn't a change");
  // No rarity given: the common one, with a warning; the rung still counts.
  assert.deepEqual([row("nominatedSurvived").after, row("nominatedSurvived").rarity, row("nominatedSurvived").changed], [4, "mostEpisodes", true]);
  assert.ok(r.warnings.some((w) => w.at === "scores.nominatedSurvived.rarity" && /no rarity given/.test(w.message)));
  // Not scored, or a rung that isn't on the ladder: kept, with a warning.
  assert.deepEqual([row("captain").after, row("captain").rung, row("captain").changed], [1, null, false]);
  assert.deepEqual([row("disqualified").after, row("disqualified").changed], [-6, true], "a built one needs no answer at all");
  assert.ok(r.warnings.some((w) => w.at === "scores.captain" && /not scored, kept at 1 \(2 when shared\)/.test(w.message)));
  assert.ok(!r.warnings.some((w) => w.at === "scores.disqualified"), "so nothing is said about what it answered for one");
  assert.ok(S.reviewScores({ scores: { captain: { rung: "moon" } } }, blocks).warnings.some((w) => w.at === "scores.captain" && /"moon" isn't a rung/.test(w.message)));
  assert.ok(r.warnings.some((w) => w.at === "scores.nobody"));
  // A split value keeps its two halves: the shared one with the rarity step counted double.
  assert.deepEqual(r.blocks.points.finalist, { exclusive: 8, shared: 10 });
  assert.equal(row("finalist").beforeWord, "6 (10 when shared)");
  assert.equal(r.blocks.points.dailyChallengeWon, 8);
  assert.equal(r.blocks.points.medicallyRemoved, 0, "an override it already had stays");
  assert.deepEqual(r.problems, []);
  assert.deepEqual(r.held, []);
  assert.ok(r.changes >= 1);
  // The same answer again gives the same review: nothing random in it.
  assert.deepEqual(S.reviewScores(S.parseScoresAnswer(answer), blocks), r);
});

test("a one-off twist scores 0 whatever its rung, in both halves; a set point like the final keeps its bonus (the user, 2026-11-20)", () => {
  const blocks = survivor();
  const [first, second] = momentsFor(blocks).filter((m) => m.custom).map((m) => m.id);
  const answer = wrap({ schema: 1, scores: { ...allOn(blocks, "edge"), [first]: { rung: "earned", rarity: "oneOff", why: "a mutiny offer" }, [second]: { rung: "bigPlay", rarity: "onceOrTwice" } }, add: [{ id: "flippedCoin", label: "Won a coin flip", rung: "wonAlone", rarity: "oneOff", why: "a one-time twist", known: "thisSeason", counted: "yesNo" }] });
  const r = S.reviewScores(S.parseScoresAnswer(answer), blocks);
  const row = (id) => r.rows.find((x) => x.id === id);
  assert.deepEqual([row(first).after, row(first).afterShared, row(first).rarity], [0, 0, "oneOff"], "earned, but a one-off: nothing in either half");
  assert.equal(row(second).after, rung("bigPlay").points + 2, "the final's kind of moment keeps once-or-twice's step");
  const coin = (r.added || []).find((a) => a.id === "flippedCoin");
  assert.deepEqual([coin?.points, coin?.pointsShared, coin?.rarity], [0, 0, "oneOff"], "an added one-off joins at 0");
  // The question says so.
  const q = S.buildScoresPrompt({ show: "Survivor", blocks });
  assert.match(q, /oneOff: 0 in all, whatever its rung/);
  assert.match(q, /a mutiny, a coin flip/);
});

test("what's missing joins as custom moments with the rung's points; repeats, names and bad rungs are left out", () => {
  const blocks = challenge();
  const answer = wrap({
    schema: 1,
    scores: allOn(blocks, "edge"),
    add: [
      { id: "calledOut", label: "Called out an opponent", rung: "earned", rarity: "someEpisodes", why: "rare", known: "pastSeasons", firstEpisode: 1, counted: "yesNo", answeredBy: "research", reliability: "usually", during: { segment: "elimination" }, exceptWinners: true },
      { label: "Won the elimination", rung: "wonAlone" },
      { label: "Served as the team's captain", rung: "edge" },
      { label: "Bananas got in a fight", rung: "slip" },
      { label: "Each point in the Daily challenge", rung: "perUnit", points: 0.25, counted: "perUnit", answeredBy: "research" },
      { label: "Each lap", rung: "perUnit", points: 9, counted: "perUnit" },
      { label: "Looked tired", rung: "nothing", rarity: "often", counted: "sometimes", answeredBy: "fans", during: { segment: "nope" } },
      { label: "Flew to the moon", rung: "rocket" },
      { rung: "edge" },
    ],
    leftOut: [{ note: "A thing that didn't fit", firstEpisode: 1 }, "A bare sentence", 7],
  });
  const r = S.reviewScores(S.parseScoresAnswer(answer), blocks, { castNames: ["Bananas Devenanzio", "Cara Maria Sorbello"] });
  assert.deepEqual(
    r.added.map((m) => [m.id, m.points, m.rung, m.rarity, m.known, m.firstEpisode]),
    [
      ["calledOut", 5, "earned", "someEpisodes", "pastSeasons", 1],
      ["eachPointInTheDailyChallenge", 0.25, "perUnit", null, "thisSeason", 1],
      ["lookedTired", 0, "nothing", "mostEpisodes", "thisSeason", 1],
    ]
  );
  const custom = r.blocks.customMoments.find((m) => m.id === "calledOut");
  assert.deepEqual(custom, { id: "calledOut", label: "Called out an opponent", counted: "yesNo", answeredBy: "research", reliability: "usually", during: { segment: "elimination" }, exceptWinners: true });
  assert.deepEqual(r.blocks.points.calledOut, { exclusive: 5, shared: 6 });
  assert.equal(r.blocks.points.lookedTired, undefined, "nothing scores nothing: no override");
  const tired = r.blocks.customMoments.find((m) => m.id === "lookedTired");
  assert.deepEqual(tired, { id: "lookedTired", label: "Looked tired", counted: "yesNo", answeredBy: "research", reliability: "usually" }, "answers it doesn't know are tidied");
  assert.ok(r.warnings.some((w) => w.at === "add.lookedTired.counted" && /it said "sometimes"/.test(w.message)));
  assert.ok(r.warnings.some((w) => w.at === "add.lookedTired.during" && /"nope"/.test(w.message)));
  assert.ok(r.warnings.some((w) => w.at === "add.lookedTired.rarity" && /"often" isn't a rarity/.test(w.message)));
  assert.deepEqual(
    r.skipped.map((x) => x.why),
    ["the rulebook has it: Won the Elimination", "the rulebook has it: Served as team captain", "names Bananas Devenanzio", "perUnit points should be between 0.02 and 4", '"rocket" isn\'t a rung of the ladder', "no description"]
  );
  assert.deepEqual(r.leftOut, ["A thing that didn't fit", "A bare sentence"], "with no mark, every note shows");
  assert.deepEqual(r.problems, [], "the blocks it builds pass the schema");
  assert.ok(r.lines.some((l) => /New moment: Called out an opponent/.test(l)));
  // The new moments build, with their points.
  const built = momentsFor(r.blocks);
  assert.deepEqual(built.find((m) => m.id === "calledOut").defaultPoints, { exclusive: 5, shared: 6 });
  assert.deepEqual(built.find((m) => m.id === "calledOut").from, { custom: "calledOut", segment: "elimination" });
});

test("past the reader's mark, a new-this-season moment is held without a trace; the show's own repertoire never is", () => {
  const blocks = challenge();
  const answer = {
    schema: 1,
    scores: allOn(blocks, "edge"),
    add: [
      { id: "purged", label: "Eliminated in a purge", rung: "out", rarity: "onceOrTwice", known: "pastSeasons", firstEpisode: 9 },
      { id: "earlyTwist", label: "Won the opening twist", rung: "earned", known: "thisSeason", firstEpisode: 2 },
      { id: "lateTwist", label: "Won the Redemption Arena", rung: "bigPlay", known: "thisSeason", firstEpisode: 9 },
      { id: "anyTime", label: "Threw a drink", rung: "slip", known: "thisSeason" },
    ],
    leftOut: [
      { note: "A format from the final didn't fit", firstEpisode: 14 },
      { note: "An opening-night thing didn't fit", firstEpisode: 1 },
      "A bare sentence about the season",
    ],
  };
  const at3 = S.reviewScores(answer, blocks, { mark: 3, episodeCount: 14 });
  assert.deepEqual(at3.added.map((m) => m.id), ["purged", "earlyTwist", "anyTime"], "known from past seasons shows whatever its episode; this season's shows once reached");
  assert.deepEqual(at3.held, ["lateTwist"]);
  const shown = JSON.stringify({ ...at3, held: undefined });
  assert.ok(!shown.includes("Redemption") && !shown.includes("lateTwist"), "no trace of what's held: not in the rows, blocks, lines or problems");
  assert.ok(!at3.blocks.customMoments.some((m) => m.id === "lateTwist") && at3.blocks.points.lateTwist === undefined);
  assert.deepEqual(at3.leftOut, ["An opening-night thing didn't fit"], "notes past the mark are held too; a bare sentence concerns the whole season");
  // Past it: it shows, and the note from the final at the end.
  assert.deepEqual(S.reviewScores(answer, blocks, { mark: 9, episodeCount: 14 }).added.map((m) => m.id), ["purged", "earlyTwist", "lateTwist", "anyTime"]);
  assert.equal(S.reviewScores(answer, blocks, { mark: 14, episodeCount: 14 }).leftOut.length, 3);
  // No mark (0, null, the whole season): nothing is held.
  for (const mark of [0, null, Infinity]) {
    const r = S.reviewScores(answer, blocks, { mark, episodeCount: 14 });
    assert.equal(r.added.length, 4, `mark ${mark}`);
    assert.deepEqual(r.held, []);
    assert.equal(r.leftOut.length, 3);
  }
});

test("settled rows are out of the review: used or put away, they don't come back", () => {
  const blocks = challenge();
  const answer = {
    schema: 1,
    scores: allOn(blocks, "edge", "mostEpisodes", { eliminationWon: { rung: "wonAlone" } }),
    add: [
      { id: "calledOut", label: "Called out an opponent", rung: "earned", known: "pastSeasons" },
      { id: "threwADrink", label: "Threw a drink", rung: "slip", known: "pastSeasons" },
    ],
  };
  const r = S.reviewScores(answer, blocks, { settled: { eliminationWon: "used", calledOut: "used", dailyChallengeWon: "dismissed" } });
  assert.ok(!r.rows.some((x) => x.id === "eliminationWon" || x.id === "dailyChallengeWon"), "settled moments aren't rows any more");
  assert.deepEqual(r.added.map((m) => m.id), ["threwADrink"]);
  assert.equal(r.blocks.points.eliminationWon, blocks.points.eliminationWon, "nor in the blocks to apply: the override stays what it was");
  assert.ok(!r.blocks.customMoments.some((m) => m.id === "calledOut"));
  assert.ok(r.rows.some((x) => x.id === "quit" && x.changed), "the rest is as before");
});

test("picking: declined rows and additions stay as they are, the rest go in, and nothing picked changes nothing", () => {
  const blocks = challenge();
  const r = S.reviewScores(
    {
      schema: 1,
      scores: allOn(blocks, "edge", "mostEpisodes", { eliminationWon: { rung: "wonAlone" }, eliminated: { rung: "out" } }),
      add: [
        { id: "calledOut", label: "Called out an opponent", rung: "earned", known: "pastSeasons", counted: "yesNo", answeredBy: "research", reliability: "usually" },
        { id: "threwADrink", label: "Threw a drink", rung: "slip", known: "pastSeasons", counted: "eachTime", answeredBy: "league" },
      ],
    },
    blocks
  );
  const picked = S.pickScores(blocks, r, ["eliminated", "threwADrink"]);
  assert.equal(picked.points.eliminationWon, 8, "accepted: its kind's points");
  assert.equal(picked.points.eliminated, undefined, "declined: no override written");
  assert.equal(momentsFor(picked).find((m) => m.id === "eliminated").defaultPoints, -6, "declined: worth what it was");
  assert.deepEqual(picked.points.finalist, { exclusive: 8, shared: 10 }, "an accepted split value, as the review has it");
  assert.deepEqual(picked.points.captain, { exclusive: 2, shared: 2 }, "one flattened by the answer, too");
  assert.ok(picked.customMoments.some((m) => m.id === "calledOut") && picked.points.calledOut === 4, "an accepted addition joins with its points");
  assert.ok(!picked.customMoments.some((m) => m.id === "threwADrink") && picked.points.threwADrink === undefined, "a declined addition doesn't");
  assert.equal(picked.customMoments.length, blocks.customMoments.length + 1);
  // Nothing declined is the review's own blocks; everything declined is the rulebook as it was.
  assert.deepEqual(S.pickScores(blocks, r), r.blocks);
  assert.deepEqual(S.pickScores(blocks, r, [...r.rows.map((x) => x.id), ...r.added.map((x) => x.id)]), blocks);
  assert.deepEqual(blocks, challenge(), "the rulebook given isn't touched");
});

test("outcomes, not moments: what a moment brings with it is priced inside its rung, from the structure or research's implies", () => {
  const blocks = likeIt();
  // The structure's chains: the winner reaches the finalist way out; immunity means zero votes at the Tribal it protects.
  const chains = S.chainsOf(blocks);
  assert.deepEqual([...chains.get("soleSurvivor")], ["finalist"]);
  assert.deepEqual([...chains.get("immunityChallengeWon")], ["tribalCouncilZeroVotes"]);
  assert.deepEqual([...chains.get("fireMakingWon")], ["finalist"], "fire making is won into the final");
  assert.equal(S.chainsOf(challenge()).size, 0, "The Challenge: the winner isn't a finalist too, the elimination isn't a vote");
  const scores = allOn(blocks, "edge");
  const r = S.reviewScores({ schema: 1, scores, add: [] }, blocks);
  const row = (id) => r.rows.find((x) => x.id === id);
  assert.deepEqual([row("finalist").after, row("soleSurvivor").after, row("soleSurvivor").outcome, row("soleSurvivor").includes], [8, 6, 14, ["finalist"]], "the winner: 6 on top of the finalist's 8, 14 in all");
  assert.deepEqual([row("tribalCouncilZeroVotes").after, row("immunityChallengeWon").after, row("immunityChallengeWon").outcome], [2, 6, 8], "immunity: 6 on top of the zero votes it brings, 8 in all");
  assert.equal(row("finalist").outcome, undefined, "what's brought along is priced as itself");
  assert.deepEqual(r.blocks.points.soleSurvivor, { exclusive: 6, shared: 6 });
  assert.match(S.buildScoresPrompt({ show: "Survivor", blocks }), /list the other's id in "implies": we price the two together/);
  // Research's implies adds a chain the structure can't see; an id it doesn't know is a warning; itself is ignored.
  const more = { ...scores, chosenForReward: { rung: "earned", rarity: "mostEpisodes", implies: ["immunityChallengeSecond", "chosenForReward", "nope"] } };
  const r2 = S.reviewScores({ schema: 1, scores: more, add: [] }, blocks);
  const reward = r2.rows.find((x) => x.id === "chosenForReward");
  assert.deepEqual([reward.after, reward.outcome, reward.includes], [2, 4, ["immunityChallengeSecond"]], "research's chain: 2 on top of the 2 it brings");
  assert.ok(r2.warnings.some((w) => w.at === "scores.chosenForReward.implies" && /"nope"/.test(w.message)));
  // A rung no more than what it brings: worth 0 on top, said plainly.
  const low = { ...scores, chosenForReward: { rung: "edge", rarity: "mostEpisodes", implies: ["immunityChallengeSecond"] } };
  const r3 = S.reviewScores({ schema: 1, scores: low, add: [] }, blocks);
  assert.equal(r3.rows.find((x) => x.id === "chosenForReward").after, 0);
  assert.ok(r3.warnings.some((w) => /its rung is no more than what it brings along/.test(w.message)));
  // Declining the finalist's row keeps the winner's priced value: the pair still lands on the rung.
  const picked = S.pickScores(blocks, r, ["finalist"]);
  assert.deepEqual(picked.points.soleSurvivor, { exclusive: 6, shared: 6 });
});

test("two halves: a shared league's rarity step counts double, written as a pair only where the halves differ", () => {
  const blocks = challenge();
  const scores = allOn(blocks, "edge", "mostEpisodes", {
    nominatedSurvived: { rung: "wonAlone", rarity: "someEpisodes" },
    captain: { rung: "edge", rarity: "onceOrTwice" },
  });
  const r = S.reviewScores({ schema: 1, scores, add: [{ id: "calledOut", label: "Called out an opponent", rung: "earned", rarity: "someEpisodes", known: "pastSeasons" }] }, blocks);
  const row = (id) => r.rows.find((x) => x.id === id);
  assert.deepEqual([row("nominatedSurvived").after, row("nominatedSurvived").afterShared, r.blocks.points.nominatedSurvived], [9, 10, { exclusive: 9, shared: 10 }], "some episodes: +1 exclusive, +2 shared");
  assert.deepEqual([row("dailyChallengeWon").after, row("dailyChallengeWon").afterShared, r.blocks.points.dailyChallengeWon], [8, 8, 8], "most episodes: no step, one number");
  assert.deepEqual(r.blocks.points.winner, { exclusive: 14, shared: 16 }, "the title: 14, 16 shared");
  assert.deepEqual(r.blocks.points.captain, { exclusive: 2, shared: 2 }, "a small edge gains nothing in either, and keeps its pair as the rulebook had one");
  assert.deepEqual([r.added[0].points, r.added[0].pointsShared, r.blocks.points.calledOut], [5, 6, { exclusive: 5, shared: 6 }]);
  // Pricing runs per half: on Survivor the winner's and the finalist's steps cancel, so the title on top is 6 in both.
  const sv = likeIt();
  const r2 = S.reviewScores({ schema: 1, scores: allOn(sv, "edge"), add: [] }, sv);
  const win = r2.rows.find((x) => x.id === "soleSurvivor");
  assert.deepEqual([win.after, win.afterShared, r2.blocks.points.finalist], [6, 6, { exclusive: 8, shared: 10 }]);
});

test("an added-by-hand moment worth nothing is proposed for dropping; accepted it goes, declined it stays", () => {
  const blocks = challenge();
  const r = S.reviewScores({ schema: 1, scores: allOn(blocks, "edge", "mostEpisodes", { captain: { rung: "nothing", why: "not about one person" }, dailyChallengeWon: { rung: "nothing" } }), add: [] }, blocks);
  const captain = r.rows.find((x) => x.id === "captain");
  assert.deepEqual([captain.drop, captain.changed, captain.after, captain.rung], [true, true, 0, "nothing"], "added by hand: dropped");
  const daily = r.rows.find((x) => x.id === "dailyChallengeWon");
  assert.deepEqual([daily.drop, daily.after], [false, 8], "built from a segment: its kind's points, never dropped");
  assert.ok(!r.blocks.customMoments.some((m) => m.id === "captain") && r.blocks.points.captain === undefined, "gone from the blocks");
  assert.deepEqual(r.problems, []);
  assert.ok(r.lines.some((l) => /captain/i.test(l)));
  const kept = S.pickScores(blocks, r, ["captain"]);
  assert.ok(kept.customMoments.some((m) => m.id === "captain") && kept.points.captain !== undefined, "declined: kept as it was");
  const gone = S.pickScores(blocks, r, []);
  assert.ok(!gone.customMoments.some((m) => m.id === "captain") && gone.points.captain === undefined, "accepted: dropped");
  assert.match(S.LADDER.find((x) => x.id === "nothing").test, /isn't something one person did/);
  assert.match(S.buildScoresPrompt({ show: "Below Deck", blocks }), /isn't something one person did or had done to them .* stands on nothing/);
});

test("a chat's chatter around the JSON is fine, and no JSON at all is said plainly", () => {
  assert.equal(S.parseScoresAnswer('Here:\n{"schema": 1, "scores": {}}\nDone.').schema, 1);
  assert.throws(() => S.parseScoresAnswer("I couldn't find anything."), /no JSON object/);
  const r = S.reviewScores({}, survivor());
  assert.equal(r.changes, 0);
  assert.equal(r.rows.length, momentsFor(survivor()).length);
  assert.ok(r.rows.every((x) => !x.changed));
});

test("how rare a moment is comes from the results where there are enough, and a one-off stays one", () => {
  const { rarityCounted } = require("../src/lib/game/formats/moment-worth.js");
  const of = (times, episodes) => rarityCounted({ x: { times, episodes } }, "x");
  assert.deepEqual([of(1, 7), of(0, 12)], [null, null], "too few episodes, or never yet: nothing to go by");
  assert.deepEqual([of(1, 8), of(2, 12), of(3, 12), of(5, 12), of(6, 12), of(12, 12)], ["onceOrTwice", "onceOrTwice", "someEpisodes", "someEpisodes", "mostEpisodes", "mostEpisodes"]);
  assert.equal(rarityCounted(null, "x"), null);
  const blocks = survivor();
  const scores = { chosenForReward: { rung: "earned", rarity: "onceOrTwice" }, satOut: { rung: "earned", rarity: "oneOff" } };
  const counts = { advantagesGot: { episodes: 13, times: 9 }, chosenForReward: { episodes: 13, times: 10 }, satOut: { episodes: 13, times: 10 } };
  const at = (r, id) => r.rows.find((x) => x.id === id);
  const plain = S.reviewScores({ scores }, blocks);
  const known = S.reviewScores({ scores }, blocks, { counts });
  assert.deepEqual([at(plain, "advantagesGot").after, at(known, "advantagesGot").after], [5, 4], "a built one: its kind's rarity, then the count's");
  assert.deepEqual([at(plain, "chosenForReward").after, at(known, "chosenForReward").after], [6, 4], "an added one: the answer's, then the count's");
  assert.equal(at(known, "satOut").after, 0, "a one-off is what it is, not how often");
});

test("a vote's sides and its majority are two facts: both pay, a wrong vote with the crowd comes to nothing, and being right alone never costs", () => {
  const blocks = clone(BUILT_IN_BLOCKS.traitors.blocks);
  const r = S.reviewScores({ scores: {} }, blocks);
  const pts = (id) => r.rows.find((x) => x.id === `${id}AtRoundTable` || x.id === `roundTable${id}`)?.after;
  // Each side's best sign of playing well is worth the same, and what only takes being on a side is small.
  assert.deepEqual([pts("traitorsCaught"), pts("traitorsTurned"), pts("traitorsSpotted")], [12, 12, 4]);
  assert.deepEqual([pts("traitorsWrong"), pts("traitorsFooled"), r.rows.find((x) => x.id === "traitorsRecruited").after], [-1, 1, 2]);
  // The vote is a risk anybody can see coming; being picked off in secret only ever happens to one side, and nobody can.
  assert.deepEqual([r.rows.find((x) => x.id === "banishedAsTraitor").after, r.rows.find((x) => x.id === "murdered").after], [-6, 0]);
  // Its own list leaves the majority out; a rulebook nobody hand-wrote has both.
  const own = clone(blocks);
  for (const s of own.segments) delete s.momentsOff;
  const all = S.reviewScores({ scores: {} }, own).rows;
  const worth = (id) => all.find((x) => x.id === id)?.after;
  assert.deepEqual([worth("roundTableVotedWithMajority"), worth("roundTableVotedAgainstMajority")], [1, 0]);
  assert.equal(worth("roundTableVotedWithMajority") + worth("traitorsWrongAtRoundTable"), 0);
  for (const [, set] of S.chainsOf(own)) assert.ok(!set.has("roundTableVotedWithMajority"), "never priced inside another");
  // Where nobody is hidden, going against the vote is a small slip, as it was.
  const sv = S.reviewScores({ scores: {} }, survivor()).rows;
  assert.equal(sv.find((x) => x.id === "tribalCouncilVotedAgainstMajority").after, -1);
  assert.ok(!sv.some((x) => /WrongAt|TurnedAt/.test(x.id)));
});

test("how somebody left is worth what it was: beaten, their own doing, or neither", () => {
  const { standsOn } = require("../src/lib/game/formats/moment-worth.js");
  const rungOf = (way, kind = "competition") => standsOn({ id: "w", from: { wayOut: "w" } }, { kind, waysOut: [{ id: "w", means: "out", ...way }] }).rung;
  assert.equal(rungOf({ name: "Voted out", cause: { segment: "council" } }), "out");
  assert.equal(rungOf({ name: "Lost the final duel", cause: "removed" }), "out", "beaten, whatever cause an answer found for it");
  assert.deepEqual([rungOf({ name: "Disqualified", cause: "removed" }), rungOf({ name: "Quit", cause: "ownChoice" })], ["ownFault", "ownFault"]);
  assert.equal(rungOf({ name: "Dismissed", cause: "removed" }, "series"), "out", "being let go is how people leave a show nobody wins");
  assert.equal(rungOf({ name: "Medically removed", cause: "medical" }), "nothing");
});

test("what always comes together is worth the bigger one's rung: saved from a secret group's choice, and what a played advantage did", () => {
  const { alwaysBrings } = require("../src/lib/game/formats/moment-worth.js");
  const t = S.reviewScores({ scores: {} }, BUILT_IN_BLOCKS.traitors.blocks).rows;
  const saved = t.find((x) => x.id === "shieldsSavedBy");
  assert.deepEqual([saved.outcome, saved.includes], [6, ["murderTargetedSurvived"]]);
  assert.equal(saved.after + t.find((x) => x.id === "murderTargetedSurvived").after, 6);
  const adv = (does) => alwaysBrings({ twists: [{ id: "t", type: "advantage", does }] });
  assert.deepEqual([...adv(["extraVote"]).get("tPlayed")], ["tExtraVote"], "one that's only an extra vote can't be played without casting it");
  assert.deepEqual([...adv(["extraVote", "keepsSafe"]).get("tExtraVote")], ["tPlayed"], "one of several things: whatever it did, it was played");
});
