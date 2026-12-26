// One name for each moment everywhere (BACKLOG 251, the user's pick 2026-11-22): a game shows a moment in the show's words, the
// rulebook's, as the castaway's sheet does; the game's format keeps its own labels underneath.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const S = require("../src/lib/game/state-logic.js");
const { momentName, momentNamer, nightSays } = jiti("../src/lib/game/moment-names.ts");
const { nightItems } = jiti("../src/lib/game/team-episode-breakdown.ts");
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

test("a lineup's lines leave out what another says already, unless it scored", () => {
  const says = (evs) => evs.map((e) => (e.type === "place" ? null : `said ${e.type}`));
  const worth = { place: 0, first: 2 };
  const item = (e) => ({ type: e.type, label: e.type, points: worth[e.type] });
  const night = [{ type: "place", units: 1 }, { type: "first" }];
  assert.deepEqual(nightItems(night, says, item), [{ type: "first", label: "said first", points: 2 }]);
  worth.place = 1;
  assert.deepEqual(nightItems(night, says, item).map((i) => [i.label, i.points]), [["place", 1], ["said first", 2]], "a line that scored always stands, so its lines add up");
});

test("a short name keeps the little word its whole one has, and only that", () => {
  const { withLittleWord } = require("../src/lib/game/formats/rulebook-moments.js");
  // "Met creature" on Harry Potter's Tonight read as somebody's name (the user, 2026-12-26).
  const said = {
    "Encountered a magical creature": ["Met creature", "Met a creature"], "Discovered a secret": ["Found secret", "Found a secret"], "Began a friendship": ["Made friend", "Made a friend"], "Found an idol": ["Got idol", "Got an idol"],
    "Lost their temper with another crew member": ["Lost temper", "Lost their temper"], "Quit the job": ["Quit job", "Quit the job"],
    // A phrase that starts sooner, runs on, or isn't there: as it was.
    "Got a guest complaint": ["Guest complaint", "Guest complaint"], "Served a cold dish": ["Served cold", "Served cold"], "Won the team challenge": ["Won team", "Won team"], "Did a costume reveal on the runway": ["Runway reveal", "Runway reveal"],
    "Contributed to money earned in a mission": ["Earned mission money", "Earned mission money"], "Was in danger and survived": ["Survived danger", "Survived danger"], "Got in a fight": ["Got in a fight", "Got in a fight"], "Used magic": ["Used magic", "Used magic"],
  };
  for (const [label, [short, to]] of Object.entries(said)) assert.equal(withLittleWord(short, label), to, label);
});

test("a season's one ending is something somebody did, in a game's words and in its points; a place is never worth any", () => {
  const { pointGroups } = require("../src/lib/game/formats/rulebook-describe.js");
  const blocks = {
    schema: 1, kind: "series", show: "Made up", tagline: "A made-up crew", premise: "A crew works a season.",
    cast: { singular: "crew member", plural: "crew", unit: "people", usualSize: 8, groups: null },
    season: { phases: [{ id: "all", name: "All of it", starts: { type: "episode", n: 1 }, changes: [], summary: "One long season." }], finale: { decidedBy: "nobody", summary: "It ends." } },
    segments: [{ id: "race", name: "Day One", decidedBy: "result", decides: "fullOrder", places: "place", takesPart: "everyone", onTheLine: "nothing", often: "everyEpisode", summary: "The order in." }],
    waysOut: [{ id: "out", name: "Dismissed", means: "out", cause: "story" }, { id: "ends", name: "Season Ends", means: "ending" }],
    twists: [], points: {}, leftOut: [], customMoments: [],
  };
  const { data } = compileRulebook(blocks);
  const state = S.defaultState();
  state.settings = { ...state.settings, showFormat: "made-up-crew", showFormatData: { ...data, id: "made-up-crew" } };
  const type = data.events.find((e) => e.label === "Season Ends").id;
  assert.equal(momentName(state, type), "Finished the season");
  assert.equal(data.events.some((e) => e.label === "Place in Day One"), true, "it's recorded");
  const said = pointGroups(blocks, { compiled: data, names: true }).flatMap((g) => g.items.map((i) => i.label));
  assert.equal(said.includes("Finished the season"), true);
  assert.equal(said.some((l) => /^Place in|Season Ends/.test(l)), false);
  assert.equal(said.includes("First in Day One"), true);
});
