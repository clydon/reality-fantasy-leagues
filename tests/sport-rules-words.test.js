// How it plays in a sport's words (lane 6 part 27): a tennis bracket's draw by its label or "the draw" (never its key, "the mS draw"),
// one tournament asked "before the tournament", its short line what you do ("Pick every round", never "1 question"), Pick a few's
// count said once ("Pick three: ..." never then "Name three: ..."), and an event's number said as its name ("US Open").
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const root = path.join(__dirname, "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src") } });
const { describeSpec } = require("../src/lib/game/game-spec/describe.js");
const { inShowWords, eventLabel } = jiti("../src/lib/game/show-words.ts");
const tennis = require("../src/lib/sports/defaults/tennis.json");
const football = require("../src/lib/sports/defaults/football.json");

const TOURNAMENT = { part: { singular: "tournament", plural: "tournaments" } };
const bracket = (span) => ({ ...structuredClone(tennis.specs.bracket.spec), span });
/** The rule it had till 2026-12-25: 3 points for whoever has the most (games already going finish on it). */
const pickAFew = () => { const s = structuredClone(football.specs.pickAFew.spec); return { ...s, ask: [{ ...s.ask[0], ask: "Pick three: who has the most receiving yards?", points: 3, settle: { by: "stat", stat: "RECYDS", take: "most" } }] }; };

test("a bracket's draw by its label, else the draw: never its key", () => {
  const without = describeSpec(bracket({ from: 1, to: null }), TOURNAMENT).rules.join(" ");
  assert.match(without, /every match of the draw, round by round/);
  assert.doesNotMatch(without, /\bmS\b|\bMS draw/);
  const withDraws = describeSpec(bracket({ from: 1, to: null }), { ...TOURNAMENT, draws: [{ key: "MS", label: "Men's singles" }] }).rules.join(" ");
  assert.match(withDraws, /every match of the men's singles draw/);
});

test("one tournament is asked before it, never before each; its line says what you do", () => {
  const d = describeSpec(bracket({ from: 1, to: 1 }), TOURNAMENT);
  assert.ok(d.rules.some((r) => r.startsWith("Before the tournament: ")), d.rules.join(" | "));
  assert.ok(!d.rules.some((r) => r.startsWith("Before each tournament")));
  assert.ok(d.rules.includes("Change an answer until the tournament starts. Nobody sees them until then."), d.rules.join(" | "));
  assert.equal(d.short.line, "Tournament 1 · Pick every round");
  assert.ok(d.rules.includes("No draft, no team. Fill in a bracket:"), d.rules[0]);
  // A season of them still asks before each.
  assert.ok(describeSpec(bracket({ from: 1, to: null }), { ...TOURNAMENT, total: 4 }).rules.some((r) => r.startsWith("Before each tournament: ")));
});

test("Pick a few says how many once", () => {
  const spec = pickAFew();
  assert.ok(spec, "football's Pick a few");
  const rules = describeSpec(spec, {}).rules.join(" ");
  assert.match(rules, /Before each episode, pick three: who has the most receiving yards\? 3 points for each one right\./);
  assert.doesNotMatch(rules, /: Pick three:/);
  assert.doesNotMatch(rules, /Name three/);
  assert.match(describeSpec(spec, {}).short.line, / · Pick 3$/);
  // A question that doesn't say how many still says it.
  const plain = { ...spec, ask: [{ ...spec.ask[0], ask: "Who has the most receiving yards?" }] };
  assert.match(describeSpec(plain, {}).rules.join(" "), /Name three: 3 points for each one right\./);
});

test("an event's number is its name; a team's game keeps its number", () => {
  const words = { episode: "Tournament", episodes: "Tournaments", names: { 1: eventLabel("US Open") } };
  assert.equal(inShowWords("Episode 1 · Pick every round", words), "US Open · Pick every round");
  assert.equal(inShowWords("It's one episode: Episode 1, then it's over.", words), "It's one tournament: US Open, then it's over.");
  assert.equal(inShowWords("Episode 2 to the finale", words), "Tournament 2 to the finale");
  const team = { episode: "Week", episodes: "Weeks", names: { 11: { long: "Week 11 at Bengals", short: "at Bengals", tag: "@CIN", sides: ["1", "2"] } } };
  assert.equal(inShowWords("From Episode 11", team), "From Week 11");
});

test("Pick a few's gallery words pay as its game does (release 1.1, the NBA live test): their fantasy points add up (2026-12-25)", () => {
  const { sportBase, sportSpec } = require("../src/lib/game/start-gallery/sports.js");
  for (const league of ["basketball/nba", "football/nfl", "hockey/nhl", "baseball/mlb"]) {
    const b = sportBase("sp-pick-a-few", league);
    assert.match(b.about, /Their fantasy points add up/, league);
    assert.doesNotMatch(b.about, /if one of them|for each one/i, league);
    const spec = sportSpec("sp-pick-a-few", league, { from: 1, to: 1 });
    assert.ok(spec, `${league}: a one-game spec, which This game's square and the team route set up`);
    assert.equal(spec.ask[0].settle.take, "sum", league);
    assert.match(describeSpec(spec, TOURNAMENT).rules.join(" "), /their fantasy points add up\. You can pick the same ones/, league);
    assert.doesNotMatch(describeSpec(spec, TOURNAMENT).rules.join(" "), /for each one right/, league);
  }
});
