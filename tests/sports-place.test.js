// Where you are in a game, as the phone keeps it and tells your account (src/new/sports/place.ts writeLeft; the live test of 2026-12-22): putting
// your clock behind holds the game's score again and says so once, keeps how far live had told you, and is never undone by the older of two
// places arriving last. No browser, no server.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });

const kept = new Map();
globalThis.window = globalThis;
globalThis.localStorage = {
  get length() {
    return kept.size;
  },
  key: (i) => [...kept.keys()][i] ?? null,
  getItem: (k) => kept.get(k) ?? null,
  setItem: (k, v) => void kept.set(k, String(v)),
  removeItem: (k) => void kept.delete(k),
};
let sent = [];
let answer = {};
let signal = true;
globalThis.fetch = async (url, o) => {
  sent.push(JSON.parse(o.body));
  if (!signal) throw new TypeError("Failed to fetch");
  return { ok: true, json: async () => answer };
};

const { writeLeft, readLeft, placeFirst, sayPlace, onBehind, setPlaceMoved } = jiti("../src/new/sports/place.ts");
const { isJustMe, lastWord, setJustMe } = jiti("../src/new/just-me.ts");
let held = [];
let moves = [];
onBehind((event) => held.push(event));
setPlaceMoved((behind) => moves.push(behind));
const settle = () => new Promise((r) => setTimeout(r, 5));

const L = "football/nfl";
const PLAY = Date.parse("2026-12-24T20:15:00-05:00");
const at = (o) => ({ wall: Date.now(), moment: PLAY, words: "Q2 6:10", mode: "live", running: true, ...o });
/** A fresh game, and nothing sent or told yet. */
let n = 0;
function game() {
  sent = [];
  held = [];
  moves = [];
  answer = {};
  return `game-${++n}`;
}

test("live, then behind: its score waits here at once, and the account's told once, with how far live had told you", async () => {
  const g = game();
  writeLeft(g, at({}), { league: L });
  assert.deepEqual(held, [], "watching it live holds nothing");
  assert.equal(sent[0].behind, undefined);
  writeLeft(g, at({ mode: "synced", moment: PLAY - 20 * 60_000, words: "Q1 4:03" }), { league: L });
  assert.deepEqual(held, [g]);
  assert.equal(sent.length, 2);
  assert.equal(sent[1].behind, "live");
  assert.equal(sent[1].place.seen, PLAY, "the last play live had shown");
  await settle();
  assert.deepEqual(moves, [false, true].slice(-moves.length), "what was read live is read again");
  assert.equal(moves.at(-1), true);
  // The clock running on behind, and moved again: behind already, so nothing's taken back a second time.
  writeLeft(g, at({ mode: "synced", moment: PLAY - 10 * 60_000, words: "Q1 1:00" }), { league: L });
  assert.deepEqual(held, [g]);
  assert.equal(sent[2].behind, undefined);
  assert.equal(readLeft(g).seen, PLAY, "and how far live had told you stays with it");
});

test("where you were and where you are, in the same moment: the second is always the newer, so the first arriving last is told apart", () => {
  const g = game();
  const wall = Date.now();
  writeLeft(g, at({ wall }), { league: L, flush: true });
  writeLeft(g, at({ wall, mode: "synced", moment: PLAY - 60_000, words: "Q2 7:10" }), { league: L, flush: true });
  assert.ok(sent[1].place.wall > sent[0].place.wall, `${sent[0].place.wall} then ${sent[1].place.wall}`);
  assert.equal(readLeft(g).wall, sent[1].place.wall);
});

test("a score you'd asked for and not watched had told you all of it: the account says until when, and the phone keeps that", async () => {
  const g = game();
  answer = { seen: PLAY + 90 * 60_000 };
  writeLeft(g, at({ mode: "synced", moment: PLAY - 60_000 }), { league: L });
  assert.deepEqual(held, [g], "never live here: a score asked for waits all the same");
  assert.equal(sent[0].behind, "back");
  await settle();
  assert.equal(readLeft(g).seen, PLAY + 90 * 60_000);
});

test("left live a while ago, then behind: back, not live till now", () => {
  const g = game();
  writeLeft(g, at({ wall: Date.now() - 20 * 60_000 }), { league: L });
  writeLeft(g, at({ mode: "synced", moment: PLAY - 60_000, words: "Q2 7:10" }), { league: L });
  assert.equal(sent[1].behind, "back");
});

test("back to a moment of a game you've seen to its end hides nothing, and nothing of it opens to you again", () => {
  const g = game();
  writeLeft(g, at({}), { league: L });
  const before = Date.now();
  writeLeft(g, at({ mode: "synced", moment: PLAY - 60_000, words: "Q2 7:10" }), { league: L, again: true });
  assert.deepEqual(held, []);
  assert.equal(sent[1].behind, undefined);
  assert.ok(sent[1].place.seen >= before, "all of it told");
});

test("the 15 seconds' own writes tell the account nothing new; leaving the page does", () => {
  const g = game();
  writeLeft(g, at({ mode: "synced", moment: PLAY }), { league: L });
  writeLeft(g, at({ mode: "synced", moment: PLAY + 1000 }), { league: L });
  assert.equal(sent.length, 1);
  assert.equal(readLeft(g).moment, PLAY + 1000, "kept on the phone all the same");
  writeLeft(g, at({ mode: "synced", moment: PLAY + 2000 }), { league: L, flush: true });
  assert.equal(sent.length, 2);
  writeLeft(g, null, { league: L });
  assert.equal(sent[2].place, null);
  assert.equal(readLeft(g), null);
});

test("one that didn't get through goes again with the next write, and ahead of an answer given behind live", async () => {
  const g = game();
  signal = false;
  writeLeft(g, at({ mode: "synced", moment: PLAY }), { league: L });
  await settle();
  const [first] = placeFirst(g);
  assert.equal(first.url, "/api/sports/places");
  assert.equal(first.body.game, g);
  assert.equal(first.body.place.moment, PLAY);
  signal = true;
  writeLeft(g, at({ mode: "synced", moment: PLAY + 15_000 }), { league: L });
  assert.equal(sent.length, 2);
  assert.equal(sent[1].place.moment, PLAY + 15_000);
  await settle();
  assert.deepEqual(placeFirst(g), [], "it's in: nothing to say first");
  writeLeft(g, at({ mode: "synced", moment: PLAY + 30_000 }), { league: L });
  assert.equal(sent.length, 2);
});

test("just me: the word on it goes with every place, and turning it says so at once, newer than one still on its way", async () => {
  const g = game();
  writeLeft(g, at({}), { league: L });
  assert.equal(sent[0].place.just, undefined, "never turned, there's nothing to say of it");
  setJustMe(g, true);
  const word = lastWord(g);
  sayPlace(g, L);
  assert.equal(sent.length, 2, "now, not when your place next moves");
  assert.deepEqual([sent[1].place.just, sent[1].place.wall > sent[0].place.wall, sent[1].place.words], [word, true, sent[0].place.words]);
  writeLeft(g, at({}), { league: L, flush: true });
  assert.equal(sent[2].place.just, word, "as the page goes, too");
  await settle();
  signal = false;
  writeLeft(g, at({ mode: "synced", moment: PLAY }), { league: L });
  await settle();
  assert.equal(placeFirst(g)[0].body.place.just, word, "and ahead of an answer");
  signal = true;
  assert.equal(readLeft(g).just, undefined, "it's the game's, kept once (just-me.ts), never the place's");
  setJustMe(g, false);
  sayPlace(g, L);
  assert.ok(sent.at(-1).place.just < -word, "the couch back on, and it's the later word");
  // Another screen of yours turned it since: your account says so as it's next told where you are.
  answer = { just: Date.now() + 60_000 };
  writeLeft(g, at({}), { league: L, flush: true });
  await settle();
  assert.equal(isJustMe(g), true, "just you there is just you here");
  const none = game();
  sayPlace(none, L);
  assert.equal(sent.length, 0, "with no place on a game yet there's nothing to say");
});
