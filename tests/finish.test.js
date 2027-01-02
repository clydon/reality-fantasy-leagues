// Who finished (BACKLOG 96): a season's winner and finalists leave too, but reaching the end isn't going home. The engine's rule
// (src/lib/game/selectors.ts finishOf, from the format's end-of-game exits) and the faces' (src/new/show/finish.ts).
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { exitWord, finishOf, finishThatNight, isKnockedOut, placeOf, wentOutThatNight } = jiti("../src/lib/game/selectors.ts");
const { endsOf, finishedAs, whoWon } = jiti("../src/lib/game/finished.ts");
const { compileRulebook } = require("../src/lib/game/formats/rulebook-compile.js");
const { LIBRARY } = require("../src/lib/game/formats/library/index.js");
const { goneHome, finishWord } = jiti("../src/new/show/finish.ts");

const survivor = (exitMethod) => [{ settings: { showFormat: "survivor" }, castaways: [] }, { id: "c", name: "Savannah Louie", status: exitMethod ? "eliminated" : "active", exitMethod }];

test("The winner finished, a finalist finished, everyone else who left went home", () => {
  assert.equal(finishOf(...survivor("Sole Survivor")), "won");
  assert.equal(finishOf(...survivor("Lost Final Tribal (Jury Vote)")), "final");
  assert.equal(finishOf(...survivor("Lost Fire-Making")), null, "out at the final four");
  assert.equal(finishOf(...survivor("Voted Out")), null);
  assert.equal(finishOf(...survivor(undefined)), null, "still in");
  // The same rule as a game's own view: a finisher isn't knocked out.
  assert.equal(isKnockedOut(...survivor("Sole Survivor")), false);
  assert.equal(isKnockedOut(...survivor("Lost Fire-Making")), true);
  // Another format's words: The Traitors' Winner and Finalist.
  const traitors = { settings: { showFormat: "traitors" }, castaways: [] };
  assert.equal(finishOf(traitors, { id: "x", name: "X", status: "eliminated", exitMethod: "Winner" }), "won");
  assert.equal(finishOf(traitors, { id: "y", name: "Y", status: "eliminated", exitMethod: "Finalist" }), "final");
});

/** A season by its own compiled rules: who's in it, [name, the way they left, the episode they did], the first out first. */
function season(data, left, still = []) {
  const people = [...left.map(([name, exitMethod, ep], i) => ({ id: name, name, status: "eliminated", exitMethod, exitEpisodeId: `e${ep}`, placementOrder: i + 1 })), ...still.map((name) => ({ id: name, name, status: "active" }))];
  const s = { settings: { showFormat: data.id, leagueRulesetData: data }, castaways: people, episodes: [...new Set(left.map((x) => x[2]))].map((n) => ({ id: `e${n}`, number: n, scoringEvents: [], events: left.filter((x) => x[2] === n).map(([name, method]) => ({ castawayId: name, method })) })) };
  return { s, of: (name) => people.find((c) => c.name === name) };
}
const compiled = (id, blocks) => {
  const { data, problems } = compileRulebook(blocks, { id });
  assert.deepEqual(problems, []);
  return data;
};
/** A final that runs over nights, cutting people as it goes (The Challenge's), its ways out in words of their own. */
const FINAL = compiled("the-long-final", {
  kind: "competition", cast: { singular: "player", plural: "players", unit: "people", groups: null },
  season: { episodeWord: "episode", phases: [], finale: { decidedBy: "firstToFinish" } }, twists: [],
  segments: [{ id: "arena", name: "Arena", decidedBy: "headToHead", decides: "winner", takesPart: "everyone", onTheLine: "goingHome", often: "everyEpisode" }],
  waysOut: [
    { id: "lost", name: "Lost in the Arena", means: "out", cause: { segment: "arena" } },
    { id: "cut", name: "Cut on day one of the final", means: "finalist" },
    { id: "ran", name: "Finished the final", means: "finalist" },
    { id: "champ", name: "Took the money", means: "winner" },
  ],
});

test("somebody cut on one night of a final that goes on is out of it, and a finalist once it's been won", () => {
  // As far as the first night: two cut, three still running.
  const then = season(FINAL, [["Ann", "Lost in the Arena", 12], ["Bo", "Cut on day one of the final", 13], ["Cy", "Cut on day one of the final", 13]], ["Di", "Ed", "Flo"]);
  assert.deepEqual(["Ann", "Bo", "Cy"].map((n) => finishOf(then.s, then.of(n))), [null, null, null]);
  assert.equal(isKnockedOut(then.s, then.of("Bo")), true);
  // Told while that night is still coming in, a finalist is one: the winner may be the next result.
  then.s.episodes.find((e) => e.number === 13).resultsStage = "early";
  assert.equal(finishOf(then.s, then.of("Bo")), "final");
  // The whole of it: what they did that night hasn't changed, and they were finalists.
  const now = season(FINAL, [["Ann", "Lost in the Arena", 12], ["Bo", "Cut on day one of the final", 13], ["Cy", "Cut on day one of the final", 13], ["Di", "Finished the final", 16], ["Ed", "Finished the final", 16], ["Flo", "Took the money", 16]]);
  assert.deepEqual(["Ann", "Bo", "Di", "Flo"].map((n) => finishOf(now.s, now.of(n))), [null, "final", "final", "won"]);
  assert.deepEqual(["Bo", "Di", "Flo"].map((n) => finishThatNight(now.s, now.of(n))), [null, "final", "won"]);
  assert.deepEqual(["Bo", "Di"].map((n) => wentOutThatNight(now.s, now.of(n))), [true, false]);
  assert.deepEqual(["Flo", "Ed", "Bo"].map((n) => placeOf(now.s, now.of(n))), [1, 2, 5]);
});

test("two who share it are both 1st, and whoever's next is 3rd", () => {
  const { s, of } = season(FINAL, [["Ann", "Finished the final", 9], ["Bo", "Took the money", 9], ["Cy", "Took the money", 9]]);
  assert.deepEqual(["Ann", "Bo", "Cy"].map((n) => placeOf(s, of(n))), [3, 1, 1]);
  assert.deepEqual(whoWon([{ knocked: false, place: 1, finish: "won" }, { knocked: false, place: 1, finish: "won" }, { knocked: false, place: 3, finish: "final" }]).length, 2);
});

test("a list's \"Other\" is nobody's way of leaving: no screen says it", () => {
  const { s, of } = season(FINAL, [["Ann", "Other", 9], ["Bo", "Lost in the Arena", 9]]);
  assert.deepEqual([exitWord(s, of("Ann")), exitWord(s, of("Bo"))], [null, "Lost in the Arena"]);
});

test("nobody wins a season that just ends: whoever was there finished it, with no place and never a finalist", () => {
  const boat = compiled("below-deck", LIBRARY["below-deck"].blocks);
  const { s, of } = season(boat, [["Gus", "Leaves by Choice", 6], ["Ann", "Season Ends", 17], ["Bo", "Season Ends", 17]]);
  assert.deepEqual(["Gus", "Ann", "Bo"].map((n) => finishOf(s, of(n))), [null, "end", "end"]);
  assert.equal(isKnockedOut(s, of("Ann")), false);
  assert.deepEqual(["Gus", "Ann", "Bo"].map((n) => placeOf(s, of(n))), [null, null, null]);
  assert.deepEqual([exitWord(s, of("Gus")), exitWord(s, of("Bo"))], ["Leaves by Choice", "Finished the season"]);
  // Several ways it can end: each is theirs.
  const pairs = compiled("vows", { ...LIBRARY["below-deck"].blocks, waysOut: [{ id: "stayed", name: "Stayed married", means: "ending" }, { id: "split", name: "Divorced", means: "ending" }] });
  const v = season(pairs, [["Ann", "Stayed married", 9], ["Bo", "Divorced", 9]]);
  assert.deepEqual([exitWord(v.s, v.of("Ann")), exitWord(v.s, v.of("Bo"))], ["Stayed married", "Divorced"]);
  const face = (method) => ({ knocked: false, place: null, finish: "end", method });
  assert.deepEqual(endsOf([face("Stayed married"), face("Divorced"), face("Stayed married")]).map((x) => x.said), ["2 stayed married", "1 divorced"]);
  assert.deepEqual(endsOf([face("Finished the season"), { knocked: true, place: null, finish: null, method: "Fired" }]).map((x) => x.said), ["1 finished the season"]);
});

test("a face made before it carried how they finished goes by its place", () => {
  assert.deepEqual([{ knocked: true, place: 4 }, { knocked: false, place: 1 }, { knocked: false, place: 2 }].map((c) => finishedAs(c)), [null, "won", "final"]);
});

test("Faces: only someone who went home greys, and a finisher's words are the show's", () => {
  assert.equal(goneHome({ out: 13, finish: "won" }), false);
  assert.equal(goneHome({ out: 13, finish: "final" }), false);
  assert.equal(goneHome({ out: 6 }), true);
  assert.equal(goneHome({ out: null }), false);
  assert.equal(finishWord({ finish: "won", how: "Sole Survivor" }), "Sole Survivor");
  assert.equal(finishWord({ finish: "won", how: null }), "Winner");
  assert.equal(finishWord({ finish: "final", how: "Lost Final Tribal (Jury Vote)" }), "Finalist");
  assert.equal(goneHome({ out: 17, finish: "end" }), false);
  assert.equal(finishWord({ finish: "end", how: "Finished the season" }), "Finished the season");
  assert.equal(finishWord({ how: "Voted Out" }), null);
});
