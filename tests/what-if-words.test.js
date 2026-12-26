/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// How it would be going, on a kind's picture on the Games page (src/lib/game/what-if-words.ts): what's so by the reader's own episode, one sentence a kind, whoever it's about.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "../src") } });
const { factAt, wouldAt, wouldOf, wouldWords } = jiti("../src/lib/game/what-if-words.ts");
const { WALL_KINDS } = jiti("../src/lib/game/wall-kinds.ts");

const seat = (n, place, total, o = {}) => ({ playerId: `seat-${n}`, name: `Seat${n}`, place, total, outAt: null, ...o });
const bot = (name, place, total, o = {}) => ({ playerId: `bot-${name.toLowerCase()}`, name, bot: true, place, total, outAt: null, ...o });
const week = (table, o = {}) => ({ table, ...o });
const say = (kind, w, names = { 1: "you", 2: "Rose", 3: "Mo" }) => {
  const f = factAt(kind, w);
  const n = f && /^seat-(\d)$/.exec(f.seat)?.[1];
  return f && wouldWords({ ...f, name: n ? names[n] : f.name, ...(n === "1" ? { you: true } : {}) })[0];
};

test("a sentence for every kind the wall plays, about whoever's in front or about you", () => {
  const ahead = week([seat(2, 1, 71.5), seat(1, 2, 63), seat(3, 3, 62)]);
  assert.equal(say("fantasy", ahead), "Rose’d be winning");
  assert.equal(say("outlast", ahead), "Rose’d be winning");
  assert.equal(say("hat", week([seat(1, 1, 9), seat(2, 2, 6)])), "You’d be winning");
  assert.equal(say("picks", ahead), "Rose’d be winning");
  assert.equal(say("market", ahead), "Rose’d be richest");
  assert.equal(say("majority", ahead), "Rose’d read you best");
  assert.equal(say("majority", week([seat(1, 1, 9), seat(2, 2, 6)])), "You’d be winning");
  assert.equal(say("bank", week([seat(2, 1, 1605), seat(1, 2, 740.4)])), "You’d have 740");
  assert.equal(say("bank", week([seat(1, 1, 1605)])), "You’d have 1,605");
  assert.equal(say("h2h", week([seat(2, 1, 20), seat(1, 2, 16, { record: { wins: 4, losses: 2, ties: 0 } })])), "You’d be 4 and 2");
  assert.equal(say("h2h", week([seat(1, 1, 16, { record: { wins: 2, losses: 1, ties: 1 } }), seat(2, 2, 9)])), "You’d be 2-1-1");
  assert.equal(say("pool", week([seat(2, 1, 12), seat(1, 2, 10)])), "Rose’d get 12 in a row");
  assert.equal(say("coop", week([seat(1, 1, 2), seat(2, 1, 2)], { coop: { lives: 1, of: 3, result: null } })), "You’d have 1 life left");
  assert.equal(say("coop", week([seat(1, 1, 0), seat(2, 1, 0)], { coop: { lives: 0, of: 3, result: "lost" } })), "The show would’ve won");
  assert.equal(say("coop", week([seat(1, 1, 0), seat(2, 1, 0)], { coop: { lives: 2, of: 3, result: "won" } })), "You’d all have won");
  for (const k of WALL_KINDS) assert.doesNotThrow(() => factAt(k, ahead), k);
});

test("a guillotine: who'd have gone first, the only one left, and never a bot's going as the news", () => {
  assert.equal(say("guillotine", week([seat(1, 1, 30), seat(2, 2, 20), seat(3, 3, 4, { outAt: 1 })])), "Mo’d be out first");
  assert.equal(say("guillotine", week([seat(2, 1, 30), seat(1, 2, 20, { outAt: 2 }), seat(3, 3, 4, { outAt: 1 })])), "Only Rose’d be left");
  assert.equal(say("guillotine", week([bot("Ada", 1, 34), seat(1, 2, 27), bot("Zoe", 3, 1, { outAt: 3 })])), "You’d still be in");
  assert.equal(say("guillotine", week([bot("Ada", 1, 34), bot("Max", 2, 30), seat(1, 3, 27, { outAt: 4 }), bot("Zoe", 4, 1, { outAt: 3 })])), "You’d be out already");
  assert.equal(say("guillotine", week([seat(1, 1, 3), seat(2, 2, 1)])), null, "nobody's gone yet");
});

test("level: yours to share, everybody level says nothing, and somebody alone is said by their number", () => {
  assert.equal(say("fantasy", week([seat(2, 1, 9), seat(1, 1, 9), seat(3, 3, 1)])), "You’d share the lead");
  assert.equal(say("fantasy", week([seat(2, 1, 9), seat(3, 1, 9), seat(1, 3, 1)])), "Rose’d share the lead");
  assert.equal(say("outlast", week([seat(1, 1, 3), seat(2, 1, 3)])), null);
  assert.equal(say("pool", week([seat(1, 1, 4), seat(2, 1, 4)])), "You’d get 4 in a row");
  assert.equal(say("fantasy", week([seat(1, 1, 62.25)])), "You’d have 62.3");
  assert.equal(say("fantasy", week([seat(1, 1, 0)])), null);
});

test("only what's so by the week it's asked for", () => {
  const run = [week([seat(1, 1, 5), seat(2, 2, 1)]), week([seat(1, 1, 9), seat(2, 2, 3)]), week([seat(2, 1, 50), seat(1, 2, 9)])];
  assert.equal(say("fantasy", run[1]), "You’d be winning");
  assert.equal(say("fantasy", run[2]), "Rose’d be winning");
});

test("a season played back in a shape this doesn't know says nothing", () => {
  for (const w of [null, {}, week([]), week([{ playerId: "seat-1", name: "Seat1", total: "9", place: 1 }]), week([{ id: "seat-1" }]), week([seat(2, 1, 4)])]) assert.equal(factAt("fantasy", w), null);
  assert.equal(factAt("coop", week([seat(1, 1, 0)])), null);
  assert.equal(factAt("nothing-we-have", week([seat(1, 1, 9), seat(2, 2, 1)])), null);
});

test("anybody's name: one ending in an s, a d or a t is said whole, a long one steps down, and the last way names nobody", () => {
  assert.deepEqual(["You", "Mo", "James", "Matt", "David", "Alexandria"].map(wouldOf), ["You’d", "Mo’d", "James would", "Matt would", "David would", "Alexandria’d"]);
  assert.deepEqual(wouldWords({ say: "winning", name: "Christopher Lee" }), ["Christopher’d be winning", "Christopher’d lead", "Would be winning", "Would lead"]);
  for (const s of ["winning", "richest", "reads", "level", "only", "first", "in", "out", "row", "has", "record", "lives"]) {
    const all = wouldWords({ say: s, name: "Bartholomew", num: 12 });
    assert.ok(all.at(-1).length <= 18 && !all.at(-1).includes("Bartholomew"), `${s}: ${all.at(-1)}`);
  }
});

test("a reader's own mark is where it's said: never what a later episode changed, and as far as it's been played where that's behind them", () => {
  const seats = [{ id: "me", name: "Ann" }, { id: "u2", name: "Rose" }];
  const ahead = (n) => factAt("fantasy", week([seat(n, 1, 9), seat(n === 1 ? 2 : 1, 2, 3)]));
  // From Episode 3: before it, after 3, 4, 5.
  const said = { made: 1, from: 3, facts: [null, ahead(1), ahead(1), ahead(2)] };
  const who = (mark, s = said) => wouldAt(s, mark, seats)?.id ?? null;
  assert.deepEqual([2, 3, 4, 5, 9].map((m) => who(m)), [null, "me", "me", "u2", "u2"]);
  assert.deepEqual([3, 4].map((m) => who(m)), [3, 4].map((m) => who(m, { ...said, facts: said.facts.slice(0, 3) })), "the same as if Episode 5 had never been played");
  assert.deepEqual(wouldAt(said, 4, seats), { say: "winning", name: "Ann", id: "me", you: true });
  assert.equal(wouldAt({ made: 1, from: 1, facts: [null, factAt("fantasy", week([seat(3, 1, 9), seat(1, 2, 3)]))] }, 1, seats), null, "nobody in that seat here");
});
