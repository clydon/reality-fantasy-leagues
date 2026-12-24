// A season that changes shape as it goes (rulebook-schema.js's header: a phase's own groups, a part that runs through some of the phases, teams
// drawn for one contest, how many it sends home, everybody's place, and somebody with each of them who isn't playing for themselves). The shapes
// are The Challenge's seasons as the survey has them (docs/SURVEY-challenge.md), with nobody and no result in them. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const { blocksProblems, dropMisfitRefinements, optionsFor } = require("../src/lib/game/formats/rulebook-schema.js");
const { momentsFor } = require("../src/lib/game/formats/rulebook-moments.js");
const { compileRulebook, groupsAt, groupsEndAt, phaseRanges, segmentRange } = require("../src/lib/game/formats/rulebook-compile.js");
const { entryShapes } = require("../src/lib/game/formats/rulebook-entry.js");
const { segmentLine, groupsLine, whoLine, howItWorks } = require("../src/lib/game/formats/rulebook-describe.js");
const { reviewRulebook } = require("../src/lib/game/formats/rulebook-research.js");

const TEAM = { type: "sides", singular: "team", change: "never" };
const PAIR = { type: "couples", singular: "pair", change: "never" };
const phase = (id, name, n, more = {}) => ({ id, name, starts: n ? { type: "episode", n } : { type: "announced" }, ...more });
const daily = (more = {}) => ({ id: "daily", name: "Daily Challenge", decidedBy: "result", decides: "winner", takesPart: "groups", onTheLine: "reward", often: "everyEpisode", ...more });
const arena = (more = {}) => ({ id: "arena", name: "Arena", decidedBy: "headToHead", decides: "winner", takesPart: "atRisk", onTheLine: "goingHome", often: "everyEpisode", ...more });
/** A season of it: what they start in, its phases, its parts. */
const season = (groups, phases, segments, more = {}) => ({
  schema: 1, kind: "competition",
  cast: { unit: "people", singular: "player", plural: "players", groups, ...more.cast },
  season: { phases, finale: { decidedBy: "firstToFinish" } },
  segments,
  waysOut: [{ id: "lost", name: "Lost in the Arena", means: "out", cause: { segment: "arena" } }, { id: "cut", name: "Cut from the final", means: "finalist" }, { id: "won", name: "Winner", means: "winner" }, ...(more.waysOut ?? [])],
  twists: [],
});
const good = (b) => {
  assert.deepEqual(blocksProblems(b), []);
  const c = compileRulebook(b, { id: "stages" });
  assert.deepEqual(c.problems, []);
  return c;
};
const inAt = (b, n) => ((g) => g && g.singular)(groupsAt(b, {}, n));

test("teams, then pairs, then each on their own, then a final over days (season 42's kind made up)", () => {
  const b = season(TEAM, [
    phase("teams", "Teams", 1),
    phase("pairs", "Pairs", 6, { groups: PAIR }),
    phase("alone", "On their own", 9, { groups: null }),
    phase("final", "The Final", 13),
  ], [
    daily(), arena({ until: "final" }),
    { id: "dayOne", name: "Day one", decidedBy: "result", decides: "fullOrder", takesPart: "everyone", onTheLine: "goingHome", often: "onePhase", phase: "final", cuts: 2, places: "place" },
  ]);
  good(b);
  assert.deepEqual([1, 5, 6, 8, 9, 13, 16].map((n) => inAt(b, n)), ["team", "team", "pair", "pair", null, null, null]);
  assert.deepEqual([5, 6, 9, 16].map((n) => groupsEndAt(b, {}, n)), [false, false, true, true]);
  assert.equal(groupsAt(b, {}, 7).from, 6);
  assert.equal(groupsLine(b), "In teams, then in pairs, then each on their own.");
  // How it works says what they're in once, and each stage with its own line.
  const how = howItWorks(b, { seen: 7, castCount: 24, episodeCount: 16 });
  assert.equal([how.who.line, how.who.groups].join(" "), "24 players. In teams, then in pairs, then each on their own.");
  assert.deepEqual(how.season.phases.slice(0, 3).map((p) => [p.name, p.started]), [["Teams", true], ["Pairs", true], ["On their own", false]]);
});

test("in pairs, who's with whom is recorded as a group's moves are; never where the rules don't say pairs", () => {
  const { movesFromState } = require("../src/lib/game/formats/format-state.js");
  const b = season(TEAM, [phase("teams", "Teams", 1), phase("pairs", "Pairs", 6, { groups: PAIR }), phase("late", "Two weeks in", 7), phase("alone", "On their own", 9, { groups: null })], [daily(), arena()]);
  assert.deepEqual(good(b).data.research.pairs, [{ fromEpisode: 6, untilEpisode: 8 }]);
  assert.equal(good(season(PAIR, [phase("a", "All", 1)], [daily(), arena()])).data.research.pairs, undefined, "a season that starts in pairs is as it was");
  const state = { groups: [{ members: ["Bo Lund", "Ann Moss"] }, { members: ["Cy Kim", "Di Vale"] }, { name: "The Twins", members: ["Ann Reed", "Ed Reed"] }] };
  const team = { "Ann Moss": "Red", "Bo Lund": "Gold", "Cy Kim": "Red", "Di Vale": "Red", "Ann Reed": "Gold", "Ed Reed": "Gold" };
  assert.equal(movesFromState(state, team).size, 0);
  const moves = movesFromState(state, team, { pairs: true });
  assert.deepEqual([moves.get("Ann Moss"), moves.get("Cy Kim"), moves.get("Ed Reed")], ["Ann Moss & Bo", "Cy & Di", "The Twins"], "both first names, a shared one whole, and a name of its own");
  assert.equal(movesFromState(state, { ...team, "Cy Kim": "Cy & Di", "Di Vale": "Cy & Di" }, { pairs: true }).get("Cy Kim"), null, "and the same pair next week is no move");
});

test("season 29's: teams, two sides, then each on their own", () => {
  const b = season(TEAM, [phase("one", "One team", 1), phase("two", "Champions arrive", null, { groups: { type: "sides", singular: "side", change: "never" }, changes: ["arrivals"] }), phase("alone", "On their own", null, { groups: null })], [daily(), arena()]);
  good(b);
  // Nobody has confirmed when: nothing's told of it, and research is asked.
  assert.equal(inAt(b, 8), "team");
  assert.deepEqual([3, 5, 9].map((n) => ((g) => g && g.singular)(groupsAt(b, { two: 4, alone: 8 }, n))), ["team", "side", null]);
  const { data } = compileRulebook(b, { id: "stages" });
  const asked = data.research.episodeFields.find((f) => f.key === "phaseStarted");
  assert.deepEqual(asked.values, ["two", "alone"]);
});

test("season 38's: pairs, two teams, then pairs again", () => {
  const b = season(PAIR, [phase("pairs", "Ride or dies", 1), phase("teams", "Two teams", 8, { groups: TEAM }), phase("again", "Pairs again", 12, { groups: PAIR })], [daily(), arena()]);
  good(b);
  assert.deepEqual([1, 8, 12].map((n) => inAt(b, n)), ["pair", "team", "pair"]);
  assert.equal(groupsEndAt(b, {}, 12), false);
});

test("season 39's: teams, pairs and each on their own by turns, and teams again after", () => {
  const b = season(TEAM, [phase("a", "Teams", 1), phase("b", "Alone", 5, { groups: null }), phase("c", "Pairs", 8, { groups: PAIR }), phase("d", "Alone again", 11, { groups: null }), phase("e", "Teams again", 14, { groups: TEAM })], [daily(), arena()]);
  good(b);
  assert.deepEqual([4, 5, 8, 11, 14].map((n) => inAt(b, n)), ["team", null, "pair", null, "team"]);
  assert.deepEqual([5, 8, 11, 14].map((n) => groupsEndAt(b, {}, n)), [true, false, true, false]);
});

test("seasons drawn afresh each week: teams made for the daily alone, everyone in the winning one won it", () => {
  const b = season(null, [phase("all", "The game", 1)], [daily({ takesPart: "drawn" }), arena()]);
  good(b);
  const won = momentsFor(b).filter((m) => m.from.segment === "daily").map((m) => m.id);
  assert.deepEqual(won, ["dailyWon", "dailySharedReward"], "nobody's group won it: there's no group past the night");
  assert.match(momentsFor(b)[0].ask.question, /won the Daily Challenge, or was in the team drawn for it that won\?/);
  assert.equal(entryShapes(b).segments[0].entries[0].type, "any");
  assert.equal(segmentLine(b.segments[0], b), "Every episode · won in a challenge · in teams drawn for it · for a reward");
  assert.match(blocksProblems(season(null, [phase("all", "All", 1)], [{ ...arena(), id: "vote", decidedBy: "vote", decides: undefined, voters: "cast", takesPart: "drawn" }, arena()])).map((x) => x.message).join(), /teams drawn for it only go with a contest/);
});

test("a part that runs through some of the phases scores only while it's on", () => {
  const phases = [phase("a", "Teams", 1), phase("b", "Pairs", 6), phase("c", "The Final", 13)];
  const b = season(TEAM, phases, [daily({ from: "b", until: "c" }), arena({ until: "c" })]);
  const { data } = good(b);
  const rule = (award) => data.rules.research.find((r) => r.award === award);
  assert.deepEqual([rule("dailyGroupWon").fromEpisode, rule("dailyGroupWon").untilEpisode], [6, 12]);
  assert.deepEqual([rule("arenaWon").fromEpisode, rule("arenaWon").untilEpisode], [undefined, 12]);
  const ranges = phaseRanges(b, {});
  assert.deepEqual([segmentRange(b.segments[0], ranges), segmentRange(b.segments[1], ranges)], [{ from: 6, until: 12 }, { from: 1, until: 12 }]);
  assert.equal(segmentLine(b.segments[0], b), "From Pairs until The Final · won in a challenge · for a reward");
  // The phase it starts with not known yet: nothing in it scores; the one it's over by not known: it goes on, and both are asked about.
  const later = season(TEAM, [phase("a", "Teams", 1), phase("b", "Pairs", null), phase("c", "The Final", null)], [daily({ from: "b" }), arena({ until: "c" })]);
  const waits = good(later).data;
  assert.equal(waits.rules.research.some((r) => r.award === "dailyGroupWon"), false);
  assert.equal(waits.rules.research.find((r) => r.award === "arenaWon").untilEpisode, undefined);
  assert.deepEqual(waits.research.episodeFields.find((f) => f.key === "phaseStarted").values, ["b", "c"]);
  // Its choices are the phases after the first, in their order.
  assert.deepEqual(optionsFor("until", b).map(([id]) => id), ["b", "c"]);
  const said = (more) => blocksProblems(season(TEAM, phases, [daily(more), arena()])).map((x) => x.message).join();
  assert.match(said({ from: "a" }), /should be one of the season's, after its first/);
  assert.match(said({ from: "c", until: "b" }), /over before it starts/);
  assert.match(said({ often: "onePhase", phase: "b", until: "c" }), /doesn't go with "only in one phase"/);
  assert.deepEqual(blocksProblems((({ dropped, ...r }) => r)({ ...season(TEAM, phases, [daily({ from: "nowhere" }), arena()]) })).length, 1);
  const tidied = season(TEAM, phases, [daily({ from: "nowhere" }), arena()]);
  assert.equal(dropMisfitRefinements(tidied).problems.length, 0, "and one that doesn't fit is left off its part, which stays");
});

test("how many it sends home is said, checked against, and only where it sends somebody", () => {
  const b = season(TEAM, [phase("a", "Teams", 1)], [daily(), arena({ cuts: 2 })]);
  const { data } = good(b);
  assert.equal(segmentLine(b.segments[1], b), "Every episode · head to head · sends 2 home");
  assert.match(data.research.checks.find((c) => c.id === "arenaTooManyCut").say, /sends home 2/);
  assert.match(blocksProblems(season(TEAM, [phase("a", "Teams", 1)], [daily({ cuts: 2 }), arena()])).map((x) => x.message).join(), /only goes with something that sends someone home/);
});

test("everybody's place is asked and recorded, and is worth nothing of its own", () => {
  const race = (more) => ({ id: "leg", name: "Pit Stop", decidedBy: "result", decides: "fullOrder", takesPart: "everyone", onTheLine: "nothing", often: "everyEpisode", ...more });
  const b = season(null, [phase("a", "The race", 1)], [race({ places: "place" }), arena()]);
  const { data } = good(b);
  // It's a result to record and to draw, never one offered for points, a call or a goal, whatever its rules say it's worth.
  assert.ok(!momentsFor(b).some((m) => m.id === "legPlace"));
  assert.equal(momentsFor({ ...b, points: { ...b.points, legPlace: 3 } }, { places: true }).find((m) => m.id === "legPlace").defaultPoints, 0);
  const place = momentsFor(b, { places: true }).find((m) => m.id === "legPlace");
  assert.deepEqual([place.place, place.defaultPoints, place.ask.type, place.short], [true, 0, "integer", "Place"]);
  assert.deepEqual(data.rules.research.find((r) => r.award === "legPlace").per, "legPlace", "so the result says where they came");
  // Without it, first and last as ever.
  const plain = season(null, [phase("a", "The race", 1)], [race(), arena()]);
  assert.deepEqual(momentsFor(plain).filter((m) => m.from.segment === "leg").map((m) => m.id), ["legFirst", "legLast"]);
  assert.match(blocksProblems(season(null, [phase("a", "The race", 1)], [race({ places: "each" }), arena()])).map((x) => x.message).join(), /everybody's place is asked or it isn't/);
});

test("somebody with each of them who isn't playing for themselves", () => {
  const b = season(null, [phase("a", "The season", 1)], [daily({ takesPart: "everyone" }), arena()], { cast: { singular: "celebrity", plural: "celebrities", usualSize: 14, partner: { singular: "pro" } } });
  good(b);
  assert.equal(whoLine(b), "14 celebrities, each with a pro.");
  assert.match(blocksProblems({ ...b, cast: { ...b.cast, unit: "pairs" } }).map((x) => x.message).join(), /doesn't go with two people who play as one/);
});

test("an answer from our bot is tidied: a phase or a part named by its words, no groups said as none", () => {
  const b = season(TEAM, [phase("teams", "Teams", 1), phase("onTheirOwn", "On their own", null, { groups: { type: "none" } }), phase("theFinal", "The Final", null)], [daily({ until: "The Final" }), arena({ from: "On their own" })]);
  const r = reviewRulebook({ ...b, cast: { ...b.cast, partner: null } });
  assert.deepEqual(r.problems, []);
  assert.equal(r.blocks.season.phases[1].groups, null);
  assert.deepEqual([r.blocks.segments[0].until, r.blocks.segments[1].from], ["theFinal", "onTheirOwn"]);
  assert.equal("partner" in r.blocks.cast, false);
});
