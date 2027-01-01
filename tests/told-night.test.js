/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// An episode told with what was said on it (docs/PLAN-talk.md slice 3; src/lib/game/told-night.ts): where each line goes on a page that keeps
// its own order, with four lines on it, with four hundred, and with no minute known. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(__dirname, "..", "src") } });
const { minuteOf, threads, momentAt, tell, twoOf, threeOf, bestOf, behindYou, giveAwayWords, gifGoes, whoHears, howMany, talkers, minutesIn } = jiti("../src/lib/game/told-night.ts");

const at = (m, s = 0) => (m * 60 + s) * 1000;
let k = 0;
const line = (userId, ms, text, o = {}) => ({ id: o.id ?? `l${++k}`, userId, at: ms, text, ...o });
const texts = (said) => said.map((s) => s.line.text);

// The page's own order: who left, who won, the rest. The minutes run another way.
const LEFT = { key: "left", at: at(81, 40) };
const WON = { key: "won", at: at(51, 5) };
const REWARD = { key: "reward", at: at(24, 30) };
const PAGE = [LEFT, WON, REWARD, { key: "idol", at: null }];

test("a line is about the last thing that happened in the three minutes before it", () => {
  assert.equal(momentAt(at(81, 49), PAGE), LEFT);
  assert.equal(momentAt(at(84, 39), PAGE), LEFT);
  assert.equal(momentAt(at(84, 40), PAGE), null, "three minutes on");
  assert.equal(momentAt(at(51, 0), PAGE), WON, "shouted before it was scored");
  assert.equal(momentAt(at(50, 34), PAGE), null, "too long before");
  assert.equal(momentAt(null, PAGE), null);
  const close = [{ key: "a", at: at(10) }, { key: "b", at: at(11) }];
  assert.equal(momentAt(at(11, 20), close).key, "b", "the later of two");
  assert.equal(momentAt(at(10, 40), close).key, "b", "which somebody's already shouting about");
  assert.equal(momentAt(at(10, 20), close).key, "a");
});

test("a moment holds what was said at it, what's away from any stands at its minute, and the rest is how it was", () => {
  const told = tell(PAGE, [
    line("riley", at(8, 41), "every year I say I won't cry"),
    line("alex", at(9, 3), "are you crying"),
    line("alex", at(25, 2), "how do you not pick Devin"),
    line("riley", at(81, 49), "no. no no no"),
    line("riley", at(51, 22), "MIKE??"),
    line("riley", null, "Best one since the merge"),
  ]);
  assert.deepEqual([...told.at.keys()].sort(), ["left", "reward", "won"]);
  assert.deepEqual(texts(told.at.get("reward")), ["how do you not pick Devin"], "by its minute, never by the name in it");
  assert.deepEqual(told.loose.map((b) => [b.at, texts(b.said)]), [[at(8, 41), ["every year I say I won't cry", "are you crying"]]]);
  assert.deepEqual(texts(told.after), ["Best one since the merge"]);
  assert.equal(howMany(told), 6);
});

test("no minute known: bursts of talk, each at its minute, in order", () => {
  const told = tell(PAGE.map((m) => ({ ...m, at: null })), [line("a", at(81, 49), "three"), line("a", at(8), "one"), line("b", at(9, 10), "still one"), line("b", at(25), "two")]);
  assert.equal(told.at.size, 0);
  assert.deepEqual(told.loose.map((b) => texts(b.said)), [["one", "still one"], ["two"], ["three"]]);
});

test("people who never stop talking are more than one burst", () => {
  const all = Array.from({ length: 40 }, (_, i) => line("a", at(20) + i * 30_000, `line ${i}`));
  const told = tell([], all);
  assert.ok(told.loose.length >= 4, `${told.loose.length}`);
  assert.equal(howMany(told), 40);
  for (const b of told.loose) assert.ok(b.said.at(-1).line.at - b.at < at(5));
});

test("an answer lives under the line it answers, whenever it was written and however long the chain", () => {
  const lines = [line("alex", at(81, 58), "on my team since September", { id: "sep" }), line("casey", at(81, 58), "me too", { id: "too", answers: "sep" }), line("alex", at(81, 58), "we did this", { answers: "too" })];
  const told = tell(PAGE, lines);
  assert.deepEqual(told.at.get("left").map((s) => [s.line.id, s.answers.map((a) => a.text)]), [["sep", ["me too", "we did this"]]]);
  assert.equal(howMany(told), 3);
});

test("an answer to a line that isn't here stands as its own, and two that answer each other can't hang it", () => {
  assert.deepEqual(threads([line("casey", at(3), "me too", { answers: "gone" })]).length, 1);
  const loop = threads([line("a", at(1), "x", { id: "x", answers: "y" }), line("a", at(1), "y", { id: "y", answers: "x" })]);
  assert.ok(Array.isArray(loop));
});

test("when something happened: the first time anybody scored it, for whoever's in it", () => {
  const known = [
    { kind: "event", type: "immunity", people: ["Mike"], at: at(51, 30) },
    { kind: "event", type: "immunity", people: ["Mike"], at: at(51, 5) },
    { kind: "event", type: "reward", people: ["Jelly"], at: at(24) },
    { kind: "elimination", type: "", people: ["Thien An"], at: at(81) },
  ];
  const mo = (kind, type, ...people) => ({ kind, type, units: [{ people }] });
  assert.equal(minuteOf(mo("event", "immunity", "Mike"), known), at(51, 5));
  assert.equal(minuteOf(mo("event", "immunity", "Sharonda"), known), null, "somebody else's, scored wrong and put right since");
  assert.equal(minuteOf(mo("event", "reward", "Mike", "Jelly"), known), at(24), "one of the people in it");
  assert.equal(minuteOf(mo("elimination", "out:Voted out", "Thien An"), known), at(81), "however the way out is called");
  assert.equal(minuteOf(mo("group", "group:Hina", "Mike"), known), null);
});

test("a moment's three stand for the rest, in the order they were said, and an answer to you is never folded", () => {
  const said = threads([
    line("sam", at(80), "DEVIN"),
    line("alex", at(80, 1), "ok", { id: "mine" }),
    line("riley", at(80, 2), "!!!!"),
    line("casey", at(80, 3), "He made up with her this morning and then burned her torch", { taps: 6 }),
    line("nell", at(80, 4), "omg"),
    line("theo", at(80, 5), "YES", { taps: 1 }),
    line("sam", at(80, 1), "that's all?", { answers: "mine" }),
  ]);
  assert.deepEqual(texts(threeOf(said, "alex")), ["ok", "He made up with her this morning and then burned her torch", "YES"]);
  assert.equal(threeOf(said, "nobody").length, 3);
  assert.equal(threeOf(said.slice(0, 4), "alex").length, 4, "never one more");
});

test("a night's two: not both about one thing, two people where two spoke, never a picture alone, yours last", () => {
  const told = tell(PAGE, [
    line("riley", at(81, 49), "no. no no no, not her, anybody else"),
    line("riley", at(81, 55), "I can't believe they did that to her"),
    line("alex", at(51, 20), "mine, and nobody answered it, long as it is"),
    line("casey", at(9), "crying already"),
    line("casey", null, "", { gif: {} }),
  ]);
  const two = twoOf(told, "alex");
  assert.deepEqual(two.map((x) => [x.said.line.userId, x.moment]), [["casey", null], ["riley", "left"]]);
  assert.deepEqual(twoOf(tell(PAGE, [line("alex", at(9), "only me")]), "alex").map((x) => x.said.line.text), ["only me"]);
  assert.deepEqual(twoOf(tell(PAGE, [line("casey", null, "", { gif: {} })]), "alex"), []);
});

test("a busy night: the few that stand for the rest, still in the night's order", () => {
  const g = (key, text, taps = 0) => ({ key, said: threads([line("a", at(1), text, { taps })]) });
  const all = [g("one", "x"), g("two", "a much longer thing somebody said"), g("three", "y", 3), g("four", "z"), g("five", "w", 1)];
  assert.deepEqual(bestOf(all, 3).map((x) => x.key), ["two", "three", "five"]);
  assert.equal(bestOf(all.slice(0, 4), 3).length, 4, "never one more");
});

test("who you could give something away to: somebody who'll read it and hasn't seen what you have", () => {
  const couch = [{ name: "Casey", seen: 11 }, { name: "Riley", seen: 12 }, { name: "Sam", seen: 9 }];
  assert.deepEqual(behindYou(couch, 9, 12), { episode: 10, names: ["Sam"], others: false }, "the furthest back of them");
  assert.deepEqual(behindYou(couch.slice(0, 2), 11, 12), { episode: 12, names: ["Casey"], others: false });
  assert.equal(behindYou(couch, 12, 12), null, "the latest: whoever hasn't seen it doesn't read it");
  assert.equal(behindYou(couch, 11, 11), null);
  assert.deepEqual(behindYou([{ name: "Riley", seen: 12 }], 12, Infinity), { episode: 13, names: ["Riley"], others: false });
});

test("somebody further back reads it as they get here, and somebody who hides where they are may be anywhere: both counted, neither named", () => {
  const casey = { name: "Casey", seen: 11 };
  assert.deepEqual(behindYou([{ name: "Sam", seen: 3 }], 9, 11), { episode: 10, names: [], others: true }, "Sam on 3 gets to 9 and reads what you say there");
  assert.deepEqual(behindYou([{ name: "Alex", seen: null }], 9, 11), { episode: 10, names: [], others: true }, "Alex, hiding, may be on 9 now");
  assert.deepEqual(behindYou([{ name: "Sam", seen: 3 }], 9, 11), behindYou([{ name: "Alex", seen: null }], 9, 11), "and the two say the same, so neither says which");
  assert.deepEqual(behindYou([casey, { name: "Alex", seen: null }], 10, 12), { episode: 12, names: ["Casey"], others: true });
  assert.equal(behindYou([{ name: "Riley", seen: 12 }], 9, 12), null, "everybody's as far as you");
  assert.equal(behindYou([{ name: "Alex", seen: null }], 12, 12), null, "the latest gives nothing away");
});

test("who hears it, where that isn't the couch as it stands", () => {
  const on = (o) => whoHears({ couch: { id: "c" }, solo: false, following: true, watchingPrivately: false, ...o });
  assert.equal(on({}), null);
  const said = [on({ watchingPrivately: true }), on({ following: false }), on({ following: false, watchingPrivately: true, solo: true }), on({ solo: true }), on({ couch: null, solo: true })];
  assert.deepEqual(said.map((x) => x.split(":")[0]), ["Watching privately", "Not on your shows", "Not on your shows", "Just you on this couch so far", "Just you here"]);
  // In the watch along either is the switch off, in its own words ("Watching alone": src/new/ui/couch-door.ts), and what you say goes to nobody.
  const along = require("node:fs").readFileSync(path.join(__dirname, "..", "src", "new", "show", "watch-along.tsx"), "utf8");
  for (const x of ["kept: show.watchingPrivately || !show.following", "toYourself = !couchId || show.watchingPrivately || !show.following"]) assert.ok(along.includes(x), x);
});

test("who spoke, in the order they did; and a minute that can't be read as the time", () => {
  assert.deepEqual(talkers([line("b", 1, "x"), line("a", 2, "y"), line("b", 3, "z"), line(null, 4, "gone")]), ["b", "a"]);
  assert.deepEqual([at(0, 5), at(1), at(12), at(60), at(75), at(119, 40)].map(minutesIn), ["1 minute in", "1 minute in", "12 minutes in", "1 hr in", "1 hr 15 min in", "2 hr in"]);
});

test("the warning over a box, in words", () => {
  const words = (b, names) => giveAwayWords(b, names).join(" ");
  assert.equal(words({ episode: 11, names: ["Sam"], others: false }, "Sam"), "Don’t give away Episode 11. Sam hasn’t seen it");
  assert.equal(words({ episode: 11, names: ["Sam", "Casey"], others: false }, "Sam and Casey"), "Don’t give away Episode 11. Sam and Casey haven’t seen it");
  assert.equal(words({ episode: 11, names: ["Sam"], others: true }, "Sam"), "Don’t give away what comes next. Sam hasn’t seen Episode 11, and others may be further back");
  assert.equal(words({ episode: 11, names: [], others: true }, ""), "Don’t give away what comes next. Some of you may not have seen it");
});

test("where a GIF goes, said as the box says it of words", () => {
  const goes = (o) => gifGoes({ couch: { id: "c" }, solo: false, following: true, watchingPrivately: false, ...o });
  assert.equal(goes({}), "the couch sees it once they’ve watched");
  assert.equal(goes({ watchingPrivately: true }), "only you see it while you watch privately");
  assert.equal(goes({ following: false }), "only you see it while this isn’t on your shows");
  assert.equal(goes({ solo: true }), "it waits for whoever joins your couch");
  assert.equal(goes({ couch: null, solo: true }), "just for you");
  // It says the couch does wherever whoHears says nothing, and nowhere else.
  for (const couch of [null, { id: "c" }]) for (const following of [true, false]) for (const watchingPrivately of [true, false]) for (const solo of couch ? [true, false] : [true]) {
    const o = { couch, following, watchingPrivately, solo };
    assert.equal(gifGoes(o).startsWith("the couch"), whoHears(o) === null, JSON.stringify(o));
  }
});
