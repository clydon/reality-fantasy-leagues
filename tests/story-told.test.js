// What a story's write-ups say of each of its people (src/lib/game/story-told.ts). Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like every test here */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { everyNamed, toldOf } = jiti("../src/lib/game/story-told.ts");

const CAST = [{ name: 'Dr. Jon "J.B." Dolan', goesBy: "J.B." }, { name: "Dr. Perry Cobb", goesBy: "Dr. Cobb" }, { name: "Ellie Rudd" }, { name: "Turner Case" }, { name: "Vera Holt" }, { name: "Paul Holt" }, { name: "The Porter" }];
const who = (line) => everyNamed(line, CAST).map((i) => CAST[i].name.split(" ").pop());

test("everybody a line names, by what the show calls them or a name only one of them has", () => {
  assert.deepEqual(who("Ellie finds J.B. on the roof, and Dr. Cobb finds them both."), ["Rudd", "Dolan", "Cobb"]);
  assert.deepEqual(who("Rudd’s patient asks for Turner."), ["Rudd", "Case"]);
  assert.deepEqual(who("The Porter locks the door."), ["Porter"]);
});

test("a name two of them share is nobody’s, whoever’s named after it still is, and a family is all of it", () => {
  assert.deepEqual(who("Holt walks out on Turner."), ["Case"]);
  assert.deepEqual(who("Vera Holt walks out."), ["Holt"]);
  assert.deepEqual(who("Ellie moves in with the Holts."), ["Rudd", "Holt", "Holt"]);
  assert.deepEqual(who("The roof leaks all day."), []);
  assert.deepEqual(everyNamed("Mrs. Lane waits.", [{ name: "Mrs. Dell" }]), [], "one Mrs. isn't another");
});

test("each piece by its episode, a sentence that leans on the one before it kept with it", () => {
  const told = toldOf([{ ep: 2, words: "Turner quits. He tells Ellie first. The roof leaks." }, { ep: 1, words: "Dr. Cobb hires Ellie." }], CAST);
  assert.deepEqual(told.map((t) => [t.ep, t.words, t.who.length]), [[1, "Dr. Cobb hires Ellie.", 2], [2, "Turner quits. He tells Ellie first.", 2]]);
});
