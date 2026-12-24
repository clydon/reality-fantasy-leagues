// A stat's name in plain words (src/lib/stats/plain.ts): a rulebook's sentence as a person says it, by rules about English and never about a show.
// Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { plainStat, saysLess } = jiti("../src/lib/stats/plain.ts");

const same = (...xs) => xs.forEach((x) => assert.equal(plainStat(x), x));

test("a form's words become a person's", () => {
  assert.equal(plainStat("Received praise or recognition from the captain"), "Got praise from the captain");
  assert.equal(plainStat("Was late reporting for an assigned duty"), "Late for duty");
  assert.equal(plainStat("Was criticized by a department head about their work"), "Criticized by a department head");
  assert.equal(plainStat("Accompanied charter guests on an excursion"), "Went with charter guests on an excursion");
  assert.equal(plainStat("Contributed to money earned in a mission"), "Earned money in a mission");
  assert.equal(plainStat("Each point at the Judges' Total"), "Points at the Judges' Total");
  assert.equal(plainStat("Got into a confrontation with a charter guest"), "Argued with a charter guest");
});

test("a team's titles are said in the past, without the team", () => {
  assert.equal(plainStat("Team Gets Lost"), "Got lost");
  assert.equal(plainStat("Team Deliberately Misleads Another Team"), "Misled another team");
  assert.equal(plainStat("Team Completes a Task on the First Try"), "Completed a task on the first try");
  assert.equal(plainStat("Team Receives Help from Another Team"), "Got help from another team");
  assert.equal(plainStat("Leaves by Choice"), "Left by choice");
  // A team that won something is not somebody who did.
  same("Team won the Daily Challenge", "Tribe won Immunity");
});

test("the small print and the alternatives go only where a name is long", () => {
  assert.equal(plainStat("Got a perfect score, a 10 from every judge, for a dance of their own"), "Got a perfect score");
  assert.equal(plainStat("Had the highest judges' score of the night, alone or tied"), "Had the highest judges' score of the night");
  assert.equal(plainStat("Gave an idol or advantage to another player"), "Gave an idol to another player");
  same("Got an idol or advantage", "Played an idol or advantage", "Withdrew through injury or illness", "Finalist, missed the top two", "Stumbled, fell or forgot the steps during a dance");
});

test("what's plain already is left as it is", () => {
  same("Won Reward", "Votes survived", "Voted with the majority", "Went on a journey", "Played a Shot in the Dark", "Murdered", "Runner-up", "Won the Mission");
});

test("whether a name leaves something out worth saying where it's opened", () => {
  assert.equal(saysLess("Got praise from the captain", "Received praise or recognition from the captain"), true);
  assert.equal(saysLess("Won Reward", "Won the Reward challenge"), true);
  assert.equal(saysLess("Voted with the majority", "Voted with the majority"), false);
});
