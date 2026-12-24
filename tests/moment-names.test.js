// One name for each moment everywhere (BACKLOG 251, the user's pick 2026-11-22): a game shows a moment in the show's words, the
// rulebook's, as the castaway's sheet does; the game's format keeps its own labels underneath.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const S = require("../src/lib/game/state-logic.js");
const { momentName, momentNamer, nightSays } = jiti("../src/lib/game/moment-names.ts");
const { compileRulebook } = require("../src/lib/game/formats/rulebook-compile.js");

const survivor = () => {
  const state = S.defaultState();
  state.settings = { ...state.settings, showFormat: "survivor" };
  return state;
};

test("a Survivor game names its moments as the show's rulebook does", () => {
  const state = survivor();
  assert.equal(S.formatOf(state).events.find((e) => e.id === "individualImmunity").label, "Individual immunity win", "the format keeps its label");
  assert.equal(momentName(state, "individualImmunity"), "Won the Immunity challenge");
  assert.equal(momentName(state, "challengeRunnerUp"), "2nd in the Immunity challenge");
  assert.equal(momentName(state, "learnedOfAdvantage"), "Learned of an idol or advantage privately");
});

test("a moment the rulebook doesn't name keeps the game's own word; an unknown type is itself", () => {
  const state = survivor();
  const name = momentNamer(state);
  for (const e of S.formatOf(state).events) assert.ok(name(e.id).length > 0, e.id);
  assert.equal(name("aCouchsOwnMoment"), "aCouchsOwnMoment");
});

test("somebody's night says what they scored and where they came, once, and the rest in plain words", () => {
  const seg = (id, name, more) => ({ id, name, decidedBy: "judges", takesPart: "everyone", onTheLine: "nothing", often: "everyEpisode", ...more });
  const blocks = {
    schema: 1, kind: "competition", show: "Made up", tagline: "A made-up contest", premise: "People are scored and raced until one is left.",
    cast: { singular: "dancer", plural: "dancers", unit: "people", usualSize: 8, groups: null },
    season: { phases: [{ id: "all", name: "All of it", starts: { type: "episode", n: 1 }, changes: [], summary: "One long contest." }], finale: { decidedBy: "judges", finalists: 2, summary: "The judges pick one." } },
    segments: [seg("judges", "Judges' Total", { decides: "score", onTheLine: "points", summary: "A score each." }), seg("race", "Pit Stop", { decidedBy: "result", decides: "fullOrder", places: "place", summary: "The order in." })],
    waysOut: [{ id: "out", name: "Eliminated", means: "out", cause: "story" }, { id: "won", name: "Winner", means: "winner" }],
    twists: [], points: {}, leftOut: [],
    customMoments: [{ id: "lost", label: "Team Gets Lost", counted: "yesNo", answeredBy: "research", reliability: "usually" }],
  };
  const { data, problems } = compileRulebook(blocks);
  assert.deepEqual(problems, []);
  const state = S.defaultState();
  state.settings = { ...state.settings, showFormat: "made-up-es", showFormatData: { ...data, id: "made-up-es" } };
  const says = nightSays(state);
  const night = [{ type: "judgesPerPoint", units: 27.5 }, { type: "racePlace", units: 4 }, { type: "lost" }];
  assert.deepEqual(says(night), ["Scored 27.5", "4th in the Pit Stop", "Got lost"]);
  // First is where they came: said once, by the result that scores.
  assert.deepEqual(says([{ type: "racePlace", units: 1 }, { type: "raceFirst" }]), [null, "First in the Pit Stop"]);
});
