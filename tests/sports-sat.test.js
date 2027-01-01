// A question about a player who never got into the game is called off for everyone (lane 6 part 63; decided 2026-12-22, as a sportsbook
// voids it): who got in, off ESPN's list of the game (espn.ts readPlayed, football) or its box score (TeamSport.playedIn); the rule itself
// (game-spec/answers.js standingIn); and the words, on the lists, in the bell and its fold. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("http");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const Spec = require("../src/lib/game/game-spec/index.js");
const listen = require("../scripts/dev-test/listen.js");
const { espn, readGameList, readPlayed } = jiti("../src/lib/server/sports/espn.ts");
const { renamed, shapeOf, storedFacts, storedGame } = jiti("../src/lib/sports/final.ts");
const { sportOf } = jiti("../src/lib/sports/index.ts");
const { satNames, satWords } = jiti("../src/lib/sports/play-name.ts");
const { callSaid, finalPush } = jiti("../src/lib/sports/game-push.ts");
const { foldNotes } = jiti("../src/lib/sports/bell-fold.ts");
const { sportGlance } = jiti("../src/lib/sports/game-glance.ts");

const fixture = (name) => {
  const f = require(`./fixtures/espn/${name}.json`);
  return f.summary ?? f;
};

// ---------- who got in ----------

const row = (id, o = {}) => ({ playerId: id, displayName: `Player ${id}`, starter: false, didNotPlay: false, valid: true, statistics: { $ref: "x" }, ...o });
const OUT = { valid: false, statistics: undefined };

test("football's list: whoever ESPN links numbers for got in; the inactive didn't, flagged or not", () => {
  const list = { entries: [row(1, { starter: true }), row(2), row(3, { ...OUT, didNotPlay: true }), row(4, OUT)] };
  assert.deepEqual(readPlayed(list), ["1", "2"]);
  assert.deepEqual(readGameList("football/nfl", list).map((p) => p.sat), [false, false, true, true]);
});

test("a list that can't say, doesn't: a college one (its starters alone valid), one with no numbers yet, none", () => {
  const college = { entries: [row(1), row(2, { valid: false }), row(3, OUT)] };
  assert.equal(readPlayed(college), null);
  // Only what it flags outright.
  assert.deepEqual(readGameList("football/college-football", college).map((p) => p.sat), [false, false, false]);
  assert.equal(readPlayed({ entries: [row(1, { statistics: undefined, valid: false })] }), null);
  assert.equal(readPlayed(null), null);
});

test("a box score that has everyone who played says so itself, whoever sat left out", () => {
  const nba = sportOf("basketball/nba");
  const s = fixture("nba-401909093");
  const rows = s.boxscore.players.flatMap((t) => t.statistics.flatMap((x) => x.athletes));
  const got = nba.playedIn(s);
  assert.equal(got.length, rows.filter((r) => !r.didNotPlay).length);
  for (const r of rows) assert.equal(got.includes(String(r.athlete.id)), !r.didNotPlay, r.athlete.displayName);
  assert.deepEqual(storedGame(nba, s).played, got);
  // Football's box can't: a receiver nobody threw to is in no table.
  assert.equal(sportOf("football/nfl").playedIn(fixture("nfl-401872958")), null);
});

test("football's final asks both teams' lists; with either missing, nothing is said of who played", async () => {
  const s = fixture("nfl-401872958");
  let lists = {};
  const server = http.createServer((req, res) => {
    const team = /competitors\/(\d+)\/roster/.exec(req.url)?.[1];
    const body = team ? lists[team] : /summary/.test(req.url) ? s : null;
    res.writeHead(body ? 200 : 404, { "content-type": "application/json" });
    res.end(JSON.stringify(body ?? {}));
  });
  await listen(server);
  try {
    const p = espn(`http://localhost:${server.address().port}`);
    const none = await p.game("football/nfl", "1");
    assert.equal(none.final, true);
    assert.equal(none.played, undefined);
    const [a, b] = none.sides.map((x) => x.id);
    lists = { [a]: { entries: [row(900001), row(900002, OUT)] }, [b]: { entries: [row(900003)] } };
    const g = await p.game("football/nfl", "1");
    assert.ok(["900001", "900003"].every((id) => g.played.includes(id)) && !g.played.includes("900002"));
    // Anyone with a line got in, whatever a list says.
    assert.ok(Object.keys(g.lines).every((id) => g.played.includes(id)));
    // Kept with the final, and said by the league's ids.
    assert.deepEqual(shapeOf(g).played, g.played);
    const named = renamed(g, (id) => (id === "900001" ? "cast-1" : `espn:${id}`));
    assert.ok(storedFacts(sportOf("football/nfl"), named, "final").played.includes("cast-1"));
    delete lists[b];
    assert.equal((await p.game("football/nfl", "1")).played, undefined);
  } finally {
    server.close();
  }
});

// ---------- the rule ----------

const game = (o = {}) => ({ status: "final", sides: [{ id: "2", score: 27 }, { id: "12", score: 24 }], teams: { a: "2", b: "12", c: "2" }, lines: { a: { PYDS: 187 }, b: { PYDS: 240 } }, played: ["a", "b", "c"], ...o });
const facts = (...games) => ({ from: 1, to: games.length, over: true, episodes: new Map(), games: new Map(games.map((g, i) => [i + 1, g])) });
const q = (settle, o = {}) => ({ id: "x", ask: "?", answer: "overUnder", line: 245.5, points: 1, asked: "each", settle: { by: "stat", stat: "PYDS", ...settle }, ...o });
const verdict = (question, ...games) => Spec.verdictOf(question, 1, facts(...games));

test("a player's number: off when they never got in; it stands when they did, on no yards at all too", () => {
  const off = verdict(q({ take: "value", of: "maye" }), game());
  assert.deepEqual([off.state, off.sat], ["off", ["maye"]]);
  assert.deepEqual([verdict(q({ take: "value", of: "a" }), game()).state, verdict(q({ take: "value", of: "a" }), game()).value], ["known", 187]);
  // In the game, in no table: 0, so "or fewer" is right.
  const c = verdict(q({ take: "value", of: "c" }), game());
  assert.deepEqual([c.state, c.value], ["known", 0]);
});

test("nobody says who played: as before, a missing line is 0", () => {
  const v = verdict(q({ take: "value", of: "maye" }), game({ played: undefined }));
  assert.deepEqual([v.state, v.value], ["known", 0]);
});

test("named the provider's way, they're found by it", () => {
  const g = game({ aliases: { a: "espn:1", c: "espn:3" } });
  assert.equal(verdict(q({ take: "value", of: "espn:3" }), g).state, "known");
  assert.deepEqual(verdict(q({ take: "value", of: "espn:9" }), g).sat, ["espn:9"]);
});

test("between two named: off if either never got in, and it says which", () => {
  const two = (of) => q({ take: "most", of }, { answer: "person", line: undefined });
  assert.deepEqual(verdict(two(["a", "maye"]), game()).sat, ["maye"]);
  assert.deepEqual(verdict(two(["maye", "allen"]), game()).sat, ["maye", "allen"]);
  assert.deepEqual(verdict(two(["a", "b"]), game()).right, ["b"]);
});

test("the most of a side, or of the game: it stands, whoever sat", () => {
  assert.deepEqual(verdict(q({ take: "most", of: "2" }, { answer: "person", line: undefined }), game()).right, ["a"]);
  assert.deepEqual(verdict(q({ take: "most" }, { answer: "person", line: undefined }), game()).right, ["b"]);
  assert.equal(verdict(q({ take: "value", of: "2" }), game()).value, 187);
});

test("still on: never called off, whoever hasn't been in yet", () => {
  assert.equal(verdict(q({ take: "value", of: "maye" }), game({ status: "in" })).state, "waiting");
});

test("over several games: off only when they got into none, and only when every game says", () => {
  const once = q({ take: "value", of: "maye" }, { asked: "once" });
  assert.equal(verdict(once, game(), game()).state, "off");
  assert.equal(verdict(once, game(), game({ played: ["maye"], lines: { maye: { PYDS: 300 } } })).value, 300);
  assert.equal(verdict(once, game(), game({ played: undefined })).state, "known");
});

// ---------- the words ----------

test("who, by surname: off the question's own people, else the cast; nobody to name says so plainly", () => {
  const state = { settings: { askPeople: [{ id: "espn:9", castaway: "c9", name: "Maye" }] }, castaways: [{ id: "c4", name: "Josh Allen" }] };
  assert.equal(satWords(satNames(state, ["espn:9"])), "Maye didn't play");
  assert.equal(satWords(satNames(state, ["c9", "c4"])), "Maye and Allen didn't play");
  assert.equal(satWords(satNames(state, ["espn:77"])), "A player didn't play");
});

const SIDES = [{ id: "2", short: "Bills", score: 27, winner: true }, { id: "12", short: "Chiefs", score: 24, winner: false }];
const push = (which, pick) => finalPush({ shape: "call", which, game: { sides: SIDES }, seats: [], others: [], pick: { side: false, ...pick } });

test("the bell says it, and the matchup's one line counts it neither way", () => {
  const off = push("Maye 246+ passing yards", { mine: "under", words: "Maye for 245 or fewer", outcome: "off", sat: ["Maye"] });
  assert.deepEqual(off.result, { title: "Called off: Maye didn't play", body: "Maye 246+ passing yards · Bills at Chiefs · no points either way" });
  assert.match(off.held.body, /hidden/);
  assert.deepEqual(callSaid(off.result.title), { right: false, what: "Maye didn't play", off: true });
  const on = { event: "1", name: "Bills at Chiefs", link: "/g" };
  const note = (x) => ({ ...x.result, link: "/x", unread: true, on });
  const won = push("Most passing yards?", { mine: "m", words: "Mahomes #15", outcome: "right" });
  assert.deepEqual(foldNotes([note(won), note(off)]).map((n) => [n.title, n.body]), [["Bills at Chiefs: 1 of 1 right", "Right on Mahomes #15 · 1 called off: Maye didn't play"]]);
  assert.deepEqual(foldNotes([note(off), note(off)]).map((n) => [n.title, n.body]), [["Bills at Chiefs: called off", "Maye didn't play"]]);
});

test("a list says it too, and counts it neither way", () => {
  const g = sportGlance({
    events: ["1"],
    asks: true,
    over: true,
    picks: [{ q: "line.PYDS", answer: "overUnder", event: null, mine: "under", line: 245.5, asked: "reach", outcome: "off", sat: ["Maye"] }],
    games: [{ id: "1", final: true, live: false, sides: SIDES }],
    held: () => false,
    seats: [],
    you: { points: 0, place: null, rank: null },
  });
  assert.deepEqual([g.line, g.noContest, g.outcome], ["Called off · Maye didn't play", true, null]);
});
