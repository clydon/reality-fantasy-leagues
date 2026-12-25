// What a show's own rules say its parts and its ways out are (src/lib/game/part-rules.ts), sent with an episode so its page never reads a win, a
// vote or an end off a label another show words another way. On the library's own rulebooks and two by hand. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { partRules, partsToCome, wayRules } = jiti("../src/lib/game/part-rules.ts");
const { LIBRARY } = require("../src/lib/game/formats/library/index.js");

const cast = { singular: "player", plural: "players", unit: "people", groups: null };
const blocks = (segments, waysOut = []) => ({ kind: "competition", cast, season: { episodeWord: "episode", phases: [], finale: { decidedBy: "lastStanding" } }, segments, waysOut, twists: [] });
const seg = (id, name, more) => ({ id, name, often: "everyEpisode", takesPart: "everyone", onTheLine: "nothing", ...more });

test("a part is won by whoever its rules say wins it: a contest's winner or first place, never somebody picked, voted for or scored", () => {
  const p = partRules(blocks([
    seg("race", "The Race", { decidedBy: "result", decides: "fullOrder" }),
    seg("game", "The Game", { decidedBy: "result", decides: "winner" }),
    seg("bake", "The Bake", { decidedBy: "judges", decides: "score" }),
    seg("noms", "Nominations", { decidedBy: "pick", picks: 2, onTheLine: "atRisk" }),
  ]));
  assert.deepEqual(p.race.won, ["raceFirst"]);
  assert.deepEqual(p.game.won, ["gameWon"]);
  assert.deepEqual([p.bake.won, p.noms.won], [[], []]);
  assert.equal(p.noms.puts, "nomsPicked", "and whom a pick put at risk is said by its own result");
});

test("a vote of the cast's sends somebody home, or only puts them up for it", () => {
  const p = partRules(blocks(
    [
      seg("council", "The Council", { decidedBy: "vote", voters: "cast", onTheLine: "goingHome" }),
      seg("secret", "The Secret Vote", { decidedBy: "vote", voters: "cast", onTheLine: "atRisk" }),
      seg("public", "The Public Vote", { decidedBy: "vote", voters: "viewers", onTheLine: "goingHome" }),
    ],
    [{ id: "out", name: "Voted out", means: "out", cause: { segment: "council" } }]
  ));
  assert.equal(p.council.vote, "out");
  assert.deepEqual([p.secret.vote, p.secret.puts], ["up", "secretAtRisk"]);
  assert.equal(p.public.vote, undefined, "a public vote is nobody's here");
});

test("a season's own names are the ones used", () => {
  const p = partRules(blocks([seg("game", "The Game", { decidedBy: "result", decides: "winner" })]), { events: { gameWon: "individualImmunity" } });
  assert.deepEqual(p.game.won, ["individualImmunity"]);
});

test("a way out says how somebody finished by what it means, whatever it's called", () => {
  const w = wayRules(blocks([], [
    { id: "crown", name: "America's Next Drag Superstar", means: "winner" },
    { id: "ran", name: "Finished the final", means: "finalist" },
    { id: "cut", name: "Won over by the bank", means: "out" },
  ]));
  assert.deepEqual(w["america's next drag superstar"], { word: "America's Next Drag Superstar", finish: "won" });
  assert.equal(w["finished the final"].finish, "final");
  assert.equal(w["won over by the bank"].finish, null, "a word that sounds like winning isn't");
});

test("a show with the one ending says it as a person's; one with several keeps each", () => {
  const crew = wayRules(LIBRARY["below-deck"].blocks);
  assert.deepEqual(crew["season ends"], { word: "Finished the season", finish: "end" });
  const two = wayRules(blocks([], [{ id: "a", name: "Stayed married", means: "ending" }, { id: "b", name: "Divorced", means: "ending" }]));
  assert.deepEqual([two["stayed married"].word, two.divorced.word], ["Stayed married", "Divorced"]);
});

test("a way out keeps the season's own name for it, beside the rulebook's", () => {
  const w = wayRules(blocks([], [{ id: "finalist", name: "Finalist", means: "finalist" }]), { exits: { finalist: "Lost Final Tribal (Jury Vote)" } });
  assert.deepEqual(w["lost final tribal (jury vote)"], { word: "Lost Final Tribal (Jury Vote)", finish: "final" });
  assert.equal(w.finalist.word, "Finalist");
});

test("a stage you haven't come to isn't told of: its parts, one that begins with it, and a way out through it", () => {
  const b = blocks(
    [
      seg("daily", "The Daily", { decidedBy: "result", decides: "winner", until: "final" }),
      seg("duel", "The Duel", { decidedBy: "headToHead", decides: "winner", onTheLine: "goingHome", from: "alone" }),
      seg("dayOne", "Day One", { decidedBy: "result", decides: "fullOrder", onTheLine: "goingHome", often: "onePhase", phase: "final" }),
      seg("lastLeg", "The Last Leg", { decidedBy: "result", decides: "fullOrder", often: "onePhase", phase: "finale" }),
    ],
    [{ id: "lostDuel", name: "Lost the duel", means: "out", cause: { segment: "duel" } }, { id: "cut", name: "Cut", means: "finalist", cause: { segment: "dayOne" } }, { id: "quit", name: "Quit", means: "out", cause: "ownChoice" }]
  );
  b.season.phases = [{ id: "teams", name: "Teams", starts: { type: "episode", n: 1 }, changes: [] }, { id: "alone", name: "Alone", starts: { type: "announced" }, changes: [] }, { id: "final", name: "The Final", starts: { type: "announced" }, changes: [] }];
  const froms = [{ segment: "daily" }, { segment: "duel" }, { wayOut: "lostDuel" }, { segment: "dayOne" }, { wayOut: "cut" }, { segment: "lastLeg" }, { wayOut: "quit" }, {}];
  const at = (starts, mark) => froms.map(partsToCome(b, starts, mark)).map(Number).join("");
  // Nobody knows when the later ones begin: none of them is told of, at any mark.
  assert.equal(at({}, 9), "01111100");
  assert.equal(at({ alone: 5, final: 9 }, 4), "01111100");
  assert.equal(at({ alone: 5, final: 9 }, 5), "00011100");
  assert.equal(at({ alone: 5, final: 9 }, 9), "00000100");
  // Before it's begun, what it begins with is all there is to tell.
  assert.equal(at({ alone: 5 }, 0), "01111100");
});
