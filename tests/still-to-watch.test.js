// Whether a game that's over for you is decided (src/lib/game/still-to-watch.ts, lane 7 part 18): the one rule its page, the reveal, Home, the
// Games row and the bell wait by (the main session, 2026-12-22: a bingo season's end said "You won" on three of them and "You lead · Sam
// still has to watch" on the other two).
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const S = require("../src/lib/game/state-logic.js");
const { buildDemoState } = jiti("../src/lib/game/demo-season-builder.ts");
const { openSeats, waitsOnWords, waitsOnLine } = jiti("../src/lib/game/still-to-watch.ts");
const { gameView } = jiti("../src/lib/game/game-view.ts");
const { revealIn } = jiti("../src/lib/game/episode-view.ts");

const END = 6;
const data = {
  id: "test", showId: "survivor", showName: "Test", seasonName: "Test", episodeCount: END,
  players: ["ann", "bo", "cy"].map((key) => ({ key, name: key, color: "#000" })),
  castaways: Array.from({ length: 12 }, (_, i) => ({ key: `k${i}`, name: `Castaway ${i}`, placement: i + 1, exitEpisode: Math.min(i + 1, END), exitMethod: i === 11 ? "Sole Survivor" : "Voted Out" })),
};
const made = (type, settings = {}) => {
  const s = S.migrateLeagueState(JSON.parse(JSON.stringify(buildDemoState(data, type, END))));
  s.settings = { ...s.settings, ...settings };
  // (The demo locks each played episode by hand, which ends the wait for everyone.)
  for (const e of s.episodes) delete e.lineupsLocked;
  return s;
};
const id = (s, name) => s.players.find((p) => p.name === name).id;
const ref = (type) => ({ leagueId: "l", name: "G", gameType: type, gameName: type, yourRole: "member" });
const open = (s) => Object.fromEntries([...openSeats(s, S.spanView(s), END)].map(([p, x]) => [s.players.find((q) => q.id === p).name, x]));

test("only a game played as each of you watches waits: at your own pace, a late joiner catching up, Bingo", () => {
  assert.deepEqual(open(made("active-roster")), {}, "at live pace each episode locks for everyone");
  assert.deepEqual(open(made("active-roster", { ownPace: true })).bo, { episodes: [1, 2, 3, 4, 5, 6], at: null });
  const bot = made("active-roster", { ownPace: true });
  bot.players.find((p) => p.name === "bo").automated = true;
  assert.deepEqual(Object.keys(open(bot)), ["ann", "cy"], "a computer player watches nothing");
  const locked = made("active-roster", { ownPace: true });
  locked.episodes.find((e) => e.number === END).lineupsLocked = true;
  assert.deepEqual(open(locked).bo.episodes, [1, 2, 3, 4, 5], "an episode locked by hand is everyone's");
  const late = made("active-roster");
  Object.assign(late.players.find((p) => p.name === "cy"), { lateJoin: { startEpisode: 3, seenThrough: 4, catchingUp: true } });
  if (S.GhostLogic.isCatchingUp(late, id(late, "cy"))) assert.deepEqual(open(late), { cy: { episodes: [3, 4, 5, 6], at: 4 } });
});

/** A bingo season over for ann, who leads; `waiting`, as the server reads it (bingo.ts leagueBingo). */
const bingo = (waiting) => {
  const s = made("classic-draft");
  S.setGame(s, { preset: "weekly-bingo" }, {});
  const lines = { ann: 20, bo: 11, cy: 4 };
  const calls = (n) => ({ right: (p) => (n >= END ? lines[s.players.find((x) => x.id === p).name] : 1), move: null, through: n, ended: n >= END, ...(n >= END ? { waiting } : {}) });
  return { s, calls };
};

test("bingo's end: nobody has won it while someone still has a card to tick", () => {
  const sam = [{ name: "cy", from: 5, to: 6 }];
  const { s, calls } = bingo(sam);
  const view = (w) => gameView(ref("weekly-bingo"), s, id(s, "ann"), END, () => null, { ...calls(END), waiting: w });
  const on = view(sam);
  assert.deepEqual([on.over, on.waitingOn], [false, { leaders: ["ann"], seats: sam }]);
  const done = view([]);
  assert.deepEqual([done.over, done.waitingOn], [true, null]);
});

test("the reveal's last night: where it left you while it waits, how you finished once it's decided", () => {
  const s = made("active-roster", { ownPace: true });
  const head = (waits) => revealIn(ref("active-roster"), s, id(s, "ann"), END, () => null, undefined, waits).night.head;
  assert.match(head(false), /^you (won|finished )/);
  assert.doesNotMatch(head(true), /won|finished/);
});

test("whom it waits on, in words: a row's and the page's", () => {
  assert.equal(waitsOnWords(["Sam Lee"]), "Sam still has to watch");
  assert.equal(waitsOnWords(["Riley", "Sam"]), "Riley and Sam still have to watch");
  assert.equal(waitsOnWords(["Riley", "Sam", "Jo"]), "Riley and 2 more still have to watch");
  assert.equal(waitsOnWords(["", ""]), "still waiting on 2 more");
  const ep = (n) => `Ep ${n}`;
  const seat = (name, from, to) => ({ name, from, to });
  assert.equal(waitsOnLine([seat("Sam", 12, 13)], ep), "Sam still has to watch Ep 12 and 13");
  assert.equal(waitsOnLine([seat("Riley", 13, 13), seat("Sam", 5, 13)], ep), "still to watch: Riley Ep 13, Sam Ep 5 to 13");
  assert.equal(waitsOnLine([seat("Alex", 13, 13)], ep, "Alex"), "you still have to watch Ep 13");
  assert.equal(waitsOnLine(["Al", "Bo", "Cy", "Di", "Ed"].map((n) => seat(n, 13, 13)), ep), "Al and 4 more still have to watch", "twelve people: counted");
  assert.equal(waitsOnLine([seat("", 13, 13)], ep), "still waiting on 1 more", "never named, nor how far they are");
});
