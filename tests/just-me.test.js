// Just me: a game or an episode watched with the couch's switch off, as this phone keeps it (src/new/just-me.ts), and what's said and answered on a game by
// yourself, which never leaves it (src/new/sports/alone.ts). No browser, no server; what the couch can and can't be told is scripts/dev-test/check-just-me.js's.
// Run with `npm test`.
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
globalThis.fetch = async (url) => {
  throw new Error(`nothing's sent: ${url}`);
};
const DAY = 86_400_000;
// One from a month and more ago, on the phone since before.
kept.set("gys-just-me:old", String(Date.now() - 31 * DAY));
kept.set("gys-just-me:game", String(Date.now() - DAY));
const { aloneAt, episodeOf, hearWord, isJustMe, lastWord, setJustMe } = jiti("../src/new/just-me.ts");
const { answerAlone, sayAlone, unsayAlone } = jiti("../src/new/sports/alone.ts");
const { botAnswer, botId, BOTS } = jiti("../src/lib/sports/call-bots.ts");

test("it's one game's, or one episode's, and there when the app's opened again", () => {
  assert.equal(isJustMe("game"), true, "from yesterday");
  assert.equal(isJustMe("old"), false);
  assert.equal(kept.has("gys-just-me:old"), false, "and gone from the phone");
  setJustMe(episodeOf("season", 4), true);
  assert.deepEqual([4, 5].map((n) => isJustMe(episodeOf("season", n))), [true, false], "the next one starts with the couch on");
  setJustMe("game", false);
  assert.equal(isJustMe("game"), false);
  assert.deepEqual([lastWord("new"), kept.has("gys-just-me:new")], [undefined, false]);
  setJustMe("new", false);
  assert.equal(lastWord("new"), undefined, "the couch on where it was never off is nothing to say");
});

test("another screen of yours: the last word on it holds, whichever it was said on", () => {
  setJustMe("tv", true);
  const chosen = lastWord("tv");
  hearWord("tv", -(chosen - 60_000));
  assert.equal(isJustMe("tv"), true, "the couch turned on before you chose doesn't undo it");
  hearWord("tv", -(chosen + 60_000));
  assert.deepEqual([isJustMe("tv"), kept.get("gys-just-me:tv")], [false, String(-(chosen + 60_000))], "turned on again there, it's on here");
  hearWord("tv", chosen);
  assert.equal(isJustMe("tv"), false, "and an old word come back again changes nothing");
  setJustMe("tv", true);
  assert.ok(isJustMe("tv") && lastWord("tv") > chosen + 60_000, "turned here, it's later than the last, whatever this phone's clock says");
  hearWord("never", chosen);
  assert.equal(isJustMe("never"), true, "and one this phone never turned");
});

test("what you're on by yourself, by the page's address: what the site's own list is told, and never which", () => {
  setJustMe("401", true);
  setJustMe(episodeOf("s51", 4), true);
  for (const [href, on] of [
    ["/home?page=live&league=football%2Fnfl&event=401", "game"],
    ["/league/football/nfl/game/401", "game"],
    ["/league/football/nfl/game/401?page=live&league=football%2Fnfl&event=402", null],
    ["/league/football/nfl/game/402", null],
    ["/league/football/nfl/schedule", null],
    ["/show/s51/tonight?page=watch&ep=4", "episode"],
    ["/show/s51/tonight?page=watch&ep=5", null],
    ["/show/s51/tonight?page=watch&ep=4&plan=p1", null],
    ["/show/s51/episodes?page=ep4", null],
    ["/home", null],
  ])
    assert.equal(aloneAt(`https://x${href}`), on, href);
});

const make = { kind: "call", stat: "", call: "more", ofName: "B. Purdy", part: { id: "drive", label: "Next drive", the: "the next drive", closes: "at its first play" }, words: { id: "drive", label: "Next drive", the: "the next drive", closes: "at its first play" }, odds: { over: 40, under: 60 } };
const alone = () => JSON.parse(kept.get("gys-alone:g1"));
const answer = (o) => answerAlone("football/nfl", "g1", "me", { play: "p1", at: 1000, make, answer: "over", bet: 20, t: 1500, answers: ["over", "under"], left: () => 200, ...o });

test("what's answered by yourself is beside the two computer players, as a couch with one of you there has it, and stays on the phone", () => {
  const c = answer();
  assert.deepEqual(c.answers.map((a) => [a.who, a.you, a.bot]), [["me", true, false], [botId("Ada"), false, true], [botId("Max"), false, true]]);
  for (const name of BOTS) assert.equal(c.answers.find((a) => a.name === name).answer, botAnswer(name, "g1|p1", ["over", "under"], make.odds), `${name} says what they'd say on the server`);
  const again = answer({ answer: "under", bet: 40, left: () => 0 });
  assert.deepEqual([again.mine, again.answers[0].bet], ["under", 40], "yours to change");
  assert.deepEqual(again.answers.slice(1), c.answers.slice(1), "and theirs don't, whatever you do");
  assert.equal(alone().calls.length, 1, "one a break");
  const broke = answer({ play: "p2", left: () => 0 });
  assert.deepEqual(broke.answers.slice(1).map((a) => a.bet), [0, 0], "nobody puts on more than they have");
  assert.deepEqual(answer({ play: "p3", make: { ...make, odds: undefined } }).answers.map((a) => a.bet), [null, null, null], "and no points where nothing says how likely");
});

test("what's said by yourself is there to be taken back", () => {
  sayAlone("g1", "third and long. again", null);
  sayAlone("g1", "told you", 1234);
  assert.deepEqual(alone().lines.map((x) => [x.text, x.moment]), [["third and long. again", null], ["told you", 1234]]);
  unsayAlone("g1", alone().lines[0].id);
  assert.deepEqual(alone().lines.map((x) => x.text), ["told you"]);
  assert.equal(alone().calls.length, 3, "nothing else goes with it");
});

test("the couch's switch: a name, which it is in plain words, and nothing at all with nobody to join you", () => {
  const { couchDoor } = jiti("../src/new/ui/couch-door.ts");
  const couch = { id: "c", name: "Tuesday people", members: [{ userId: "me", name: "Sam" }, { userId: "r", name: "Riley" }] };
  const door = (o) => couchDoor({ couch, many: false, me: "me", told: true, just: false, turn: () => {}, ...o });
  assert.deepEqual([door().name, door().on, door().line, door().who.map((w) => w.name)], ["The couch", true, "Friends can join you", ["Riley"]]);
  assert.equal(door({ many: true }).name, "Tuesday people", "on two of them, which");
  assert.deepEqual([door({ just: true }).on, door({ just: true }).line], [false, "Watching alone"]);
  assert.deepEqual([door({ kept: true }).on, door({ kept: true }).line], [false, "Watching alone"], "a show kept from them, or not on your shows: the switch is off, whatever this episode's own says");
  assert.equal(door({ told: false }).line, "Friends can join you, but aren’t told", "with Who sees what I watch off in Settings");
  for (const o of [{}, { told: false }, { just: true }]) assert.ok(door(o).line.split(" ").length <= 7, door(o).line);
  assert.deepEqual([door({ couch: null }), door({ couch: { ...couch, members: couch.members.slice(0, 1) } })], [null, null]);
});
