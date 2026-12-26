// "Will we see it?"'s rules (src/lib/game/story-rules.ts; docs/PLAN-story-games.md): what a question may say, and how the people who watched settle one. Made-up people.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the engine */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { settleOne, crowdSays, pastOf, askable, whoIn, anyFive } = jiti("../src/lib/game/story-rules.ts");

const say = (yes, no, unsure, left, others = { yes: 0, no: 0 }) => settleOne({ yes, no, unsure, left, others });
test("most of those who were sure, as soon as the rest can't change it", () => {
  assert.equal(say(1, 0, 0, 2), null, "one of three: the other two could both say no");
  assert.deepEqual(say(2, 0, 0, 1), { answer: "yes", how: "couch" }, "two of three is enough");
  assert.deepEqual(say(0, 2, 0, 1), { answer: "no", how: "couch" });
  assert.equal(say(1, 0, 0, 1), null, "of two, both");
  assert.deepEqual(say(1, 0, 0, 0), { answer: "yes", how: "couch" }, "on your own, it's your word");
  assert.deepEqual(say(1, 0, 1, 0), { answer: "yes", how: "couch" }, "not sure is for neither side");
  assert.equal(say(3, 2, 0, 1), null, "of six, the last could level it");
  assert.deepEqual(say(4, 2, 0, 1), { answer: "yes", how: "couch" });
});
test("a tie goes to everybody else who's seen it; with too few of them, or nobody sure, it's nobody's", () => {
  assert.deepEqual(say(1, 1, 1, 0, { yes: 41, no: 3 }), { answer: "yes", how: "everyone" });
  assert.deepEqual(say(1, 1, 0, 0, { yes: 1, no: 5 }), { answer: "no", how: "everyone" });
  assert.deepEqual(say(1, 1, 0, 0), { answer: "none", how: "couch" });
  assert.deepEqual(say(1, 1, 0, 0, { yes: 4, no: 0 }), { answer: "none", how: "couch" }, "four isn't a crowd");
  assert.deepEqual(say(1, 1, 0, 0, { yes: 3, no: 3 }), { answer: "none", how: "couch" }, "split too");
  assert.deepEqual(say(0, 0, 3, 0), { answer: "none", how: "couch" });
  assert.deepEqual(say(0, 0, 3, 0, { yes: 9, no: 1 }), { answer: "yes", how: "everyone" });
  assert.equal(say(0, 0, 0, 0), null, "nobody's said a thing");
  assert.equal(say(1, 1, 0, 1), null, "somebody's still to say");
});
test("a crowd is five who were sure, two thirds of them agreeing", () => {
  assert.deepEqual([crowdSays(5, 0), crowdSays(4, 0), crowdSays(4, 2), crowdSays(3, 2), crowdSays(2, 4)], ["yes", null, "yes", null, "no"]);
});
test("once it's been", () => {
  assert.equal(pastOf("Does Snape turn up?"), "Did Snape turn up?");
  assert.equal(pastOf("Do they lose a patient?"), "Did they lose a patient?");
});
test("a question we'd ask: one thing, that you could point at", () => {
  assert.equal(askable("does Dr. Cox call J.D. a girl's name"), "Does Dr. Cox call J.D. a girl's name?");
  assert.equal(askable("Does Dr. Kelso eat a muffin?"), "Does Dr. Kelso eat a muffin?");
  assert.equal(askable("Do Mike and his friends search for Will?"), "Do Mike and his friends search for Will?");
  for (const bad of ["Does Kelso do something kind?", "Will Harry win?", "Does Ron shout and then run away?", "Does he?", "Is Snape evil?", `Does ${"very ".repeat(14)}long`, "Does Hopper trust her?"]) assert.equal(askable(bad), null, bad);
});
test("whose picture it wears", () => {
  const cast = ["Dr. John \"J.D.\" Dorian", "Dr. Percival \"Perry\" Cox", "Dr. Bob Kelso", "Christopher Turk", "Carla Espinosa", "The Janitor"];
  assert.equal(whoIn("Does Dr. Cox call J.D. a girl's name?", cast), cast[1], "the first it names");
  assert.equal(whoIn("Does Turk ask for food?", cast), cast[3]);
  assert.equal(whoIn("Does the Janitor's mop turn up?", cast), cast[5]);
  assert.equal(whoIn("Do they lose a patient?", cast), null);
  assert.equal(whoIn("Does Weasley sneeze?", ["Ron Weasley", "Ginny Weasley"]), null, "two of them have it");
});
test("five from the list: three big, two small, about different people, the same every time it's asked", () => {
  const seeded = () => { let n = 7; return () => ((n = (n * 16807) % 2147483647), n / 2147483647); };
  const cast = ["Hal", "Ginny", "Dr. Gall", "The Porter", "Ron", "Dora"];
  const five = anyFive(cast, seeded());
  assert.equal(five.length, 5);
  assert.deepEqual(five.map((x) => x.small), [false, false, false, true, true]);
  const who = five.map((x) => x.who).filter(Boolean);
  assert.equal(new Set(who).size, who.length);
  assert.ok(five.every((x) => askable(x.question) === x.question), JSON.stringify(five));
  for (const x of five) if (x.who) assert.ok(x.question.includes(x.who.replace("The ", "the ")), `${x.question}: by what they go by`);
  assert.match(anyFive(["The Porter"], seeded()).map((x) => x.question).join(" "), /Does the Porter /);
  assert.deepEqual(anyFive(cast, seeded()), five);
  assert.equal(anyFive([], seeded()).length, 5, "nobody listed yet");
});
