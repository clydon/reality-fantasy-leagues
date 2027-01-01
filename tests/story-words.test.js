"use strict";
// "What happened in Episode 4"'s words (src/new/show/story/words.ts; docs/PLAN-story-games.md): what stands under a question, and who's next. Never what ChatGPT can or can't find.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { answerLine, waitingLine, namesOf, listOf, calledAs, saidAs, episodeWon } = jiti("../src/new/show/story/words.ts");

const accounts = { a: "Ada", r: "Rose", m: "Mo" };
const d = { accounts, got: true, items: [] };
const YES_NO = [{ key: "yes", label: "Yes" }, { key: "no", label: "No" }];
const PEOPLE = [{ key: "c1", label: "Kim", person: true }, { key: "c2", label: "Lou", person: true }];
const item = (o = {}) => ({ id: "x", choices: YES_NO, right: null, why: null, by: null, asking: false, asked: null, ...o });
const asked = (o = {}) => ({ by: "r", you: null, said: ["r"], left: ["m"], sides: null, others: null, ...o });

test("a question that's still open says so, and nothing of why", () => {
  assert.equal(answerLine(item(), d), "Still open");
  assert.equal(answerLine(item(), { ...d, got: false }), null, "nobody's asked yet: nothing to say");
  assert.equal(answerLine(item({ asking: true }), d), "Asking ChatGPT");
  assert.equal(answerLine(item({ asked: asked() }), d), "Rose is asking. Tap to say what you saw");
  assert.equal(answerLine(item({ asked: asked({ by: "a", you: "yes", said: ["a"], left: ["r", "m"] }) }), d), "You said yes. Rose or Mo next");
  assert.equal(answerLine(item({ asked: asked({ by: "a", you: "unsure", said: ["a"], left: [] }) }), d), "You weren’t sure. Waiting for the rest");
  // The user, 2026-12-26: "We dont want reveal that we can't get everything."
  for (const o of [{}, { asked: asked() }, { none: true, asked: asked({ sides: { yes: ["a"], no: ["r"], unsure: [] } }) }]) assert.doesNotMatch(answerLine(item(o), d), /couldn|can’t|can't|didn’t find|unknown/i);
});
test("an answer says why, else who settled it", () => {
  assert.equal(answerLine(item({ right: ["yes"], by: "gpt", why: "In the first flying lesson" }), d), "In the first flying lesson");
  assert.equal(answerLine(item({ right: ["yes"], by: "gpt" }), d), "From ChatGPT");
  const sides = { yes: ["a", "r"], no: ["m"], unsure: [] };
  assert.equal(answerLine(item({ right: ["yes"], by: "couch", asked: asked({ sides }) }), d), "Ada and Rose saw it");
  assert.equal(answerLine(item({ right: ["no"], by: "couch", asked: asked({ sides: { yes: [], no: ["m"], unsure: [] } }) }), d), "Mo didn’t see it");
  assert.equal(answerLine(item({ right: ["no"], by: "people", asked: asked({ others: { yes: 1, no: 9 } }) }), d), "Everybody else broke the tie");
  assert.equal(answerLine(item({ right: ["no"], by: "people" }), d), "Everybody who’s seen it says so");
  assert.equal(answerLine(item({ none: true, asked: asked({ sides: { yes: ["a"], no: ["r"], unsure: [] } }) }), d), "You didn’t agree, so it counts for nobody");
  assert.equal(answerLine(item({ none: true, asked: asked({ sides: { yes: [], no: [], unsure: ["a", "r"] } }) }), d), "Nobody was sure, so it counts for nobody");
});
test("who's waited for, and names said short", () => {
  assert.equal(waitingLine({ ...d, items: [item({ asked: asked({ left: ["r", "m"] }) }), item({ asked: asked({ left: ["r"] }) }), item({ right: ["yes"] })] }), "Waiting for Rose and Mo");
  assert.equal(namesOf(["Rose", "Mo", "Lee"]), "Rose, Mo and Lee");
  assert.equal(namesOf(["Rose", "Mo", "Lee", "Jo", "Al"]), "Rose, Mo and 3 more");
  assert.equal(listOf([{ name: "Mo", you: false }, { name: "Ada", you: true }]), "You and Mo");
  assert.equal(listOf([{ name: "Ada", you: true }]), "You");
});
test("the same where there are choices of its own", () => {
  const of = (o) => item({ choices: PEOPLE, ...o });
  assert.equal(answerLine(of({ asked: asked({ by: "a", you: "c1", said: ["a"], left: ["r"] }) }), d), "You said Kim. Rose next");
  assert.equal(answerLine(of({ asked: asked({ by: "a", you: "0", said: ["a"], left: [] }) }), d), "You said nobody. Waiting for the rest");
  assert.equal(answerLine(of({ right: ["c1", "c2"], by: "couch", asked: asked({ sides: { "c1+c2": ["a", "m"], c1: ["r"] } }) }), d), "Ada and Mo saw it");
  assert.equal(answerLine(of({ right: ["c1"], by: "results" }), d), null, "our own results: nothing to add");
  assert.equal(answerLine(of({ none: true, asked: asked({ sides: { c1: ["a"], c2: ["r"] } }) }), d), "You didn’t agree, so it counts for nobody");
  assert.equal(answerLine(of({ none: true, asked: asked({ sides: { unsure: ["a"] } }) }), d), "Nobody was sure, so it counts for nobody");
  assert.deepEqual([calledAs(of(), []), calledAs(of(), ["c1", "c2"]), saidAs(of(), "0"), saidAs(of(), "unsure"), saidAs(of(), "c2")], ["Nobody", "Kim and Lou", "Nobody", "Not sure", "Lou"]);
});
test("whose episode it was: won once it's all in and nobody can change theirs, ahead till then", () => {
  const of = (...xs) => xs.map(([name, n]) => ({ p: { name, you: name === "Ada" }, n }));
  assert.equal(episodeWon(of(["Ada", 2], ["Rose", 5], ["Mo", 1]), 4, true), "Rose won Episode 4");
  assert.equal(episodeWon(of(["Ada", 5], ["Mo", 5], ["Rose", 1]), 4, true), "You and Mo won Episode 4");
  assert.equal(episodeWon(of(["Ada", 2], ["Rose", 5]), 4, false), "Rose is ahead");
  assert.equal(episodeWon(of(["Ada", 5], ["Rose", 2]), 4, false), "You’re ahead");
  assert.equal(episodeWon(of(["Ada", 5], ["Rose", 5]), 4, true), "All level on Episode 4");
  assert.equal(episodeWon(of(["Ada", 0], ["Rose", 0]), 4, true), "Nobody won Episode 4");
  assert.equal(episodeWon(of(["Ada", 0], ["Rose", 0]), 4, false), null);
  assert.equal(episodeWon(of(["Ada", 5]), 4, true), null, "alone, there's nobody to beat");
});
