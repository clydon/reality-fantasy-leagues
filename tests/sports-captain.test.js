// BACKLOG 471 (13, the user's "let's make it", 2026-12-13): a captain in a sport's draft whose whole team counts (the Game-night
// draft: DraftKings' Showdown shape). Anyone on your team, their points times the game's score.captain; named until the game starts
// (its episode locks); nobody named, your first pick still on the team (draftLog's order), so everyone has one. On the recorded
// 76ers opener (tests/fixtures/espn/nba-401909093.json), as sports-hook.test.js reads it. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { sportOf, defaultsFor, specContextOf, storedGame } = jiti("../src/lib/sports/index.ts");
const { statLine, cents } = require("../src/lib/game/sequence/stats.js");
const S = require("../src/lib/game/state-logic.js");
const { twistsOf } = jiti("../src/lib/game/game-twists.ts");
const G = require("../src/lib/game/game-spec/index.js");

const SIXERS = require("./fixtures/espn/nba-401909093.json");
const nba = sportOf("basketball/nba");
const CTX = specContextOf(nba);
const POINTS = defaultsFor("basketball").specs.season.spec.score.points;
const kept = JSON.parse(JSON.stringify(storedGame(nba, SIXERS)));
const box = nba.readBox(SIXERS);
const phoneOf = (athlete) => statLine({ by: "stats", points: POINTS }, nba.full(kept.lines[athlete])).points;
const threeOf = (team) => Object.keys(kept.lines).filter((id) => kept.people[id]?.team === team).sort((a, b) => phoneOf(b) - phoneOf(a)).slice(0, 3).map((id) => box.people[id].name);
const SIXERS_THREE = threeOf("20");
const CAVS_THREE = threeOf("5");
const byName = new Map(Object.keys(kept.people).map((id) => [box.people[id]?.name, id]));
const phone = (name) => phoneOf(byName.get(name));

const spec = (score) => ({
  spec: 1, span: { from: 1, to: null }, pool: { of: "cast", where: null }, get: { by: "draft", each: 3, order: "snake", own: "exclusive" },
  count: { all: true }, score: { by: "stats", points: POINTS, ...score }, rank: { by: "total" }, closes: "start",
});
const CAPTAIN = spec({ captain: { times: 1.5 } });

/** A league of the six, ann drafting the 76ers' three in the order given (her first pick first), bo the Cavaliers'; Episode 1 airs
 *  `airs` (ISO), its results none. */
function league(s0, { order = SIXERS_THREE, airs = new Date(Date.now() + 3_600_000).toISOString() } = {}) {
  const s = S.defaultState();
  for (const name of [...SIXERS_THREE, ...CAVS_THREE]) S.addCastaway(s, name);
  s.players = ["ann", "bo"].map((id) => ({ id, name: id, color: "#000" }));
  S.updateSettings(s, "setupComplete", true);
  assert.deepEqual(S.setGame(s, s0, { ctx: CTX }), []);
  const id = (name) => s.castaways.find((c) => c.name === name).id;
  s.castaways.forEach((c, i) => { c.ownerIds = [i < 3 ? "ann" : "bo"]; });
  // The draft's log: ann's in `order`, bo's in theirs (snake: ann, bo, bo, ann, ann, bo).
  s.draftLog = [order[0], CAVS_THREE[0], CAVS_THREE[1], order[1], order[2], CAVS_THREE[2]].map((name, i) => ({ n: i + 1, playerId: i === 0 || i === 3 || i === 4 ? "ann" : "bo", castawayId: id(name) }));
  S.ensureEpisodeNumber(s, 1, false);
  s.episodes[0].airsAt = airs;
  return s;
}
const cid = (s, name) => s.castaways.find((c) => c.name === name).id;
const ep1 = (s) => s.episodes.find((e) => e.number === 1);
const linesIn = (s) => Object.fromEntries(Object.entries(kept.lines).map(([athlete, l]) => {
  const c = s.castaways.find((x) => x.name === box.people[athlete]?.name);
  return [c ? c.id : `espn:${athlete}`, nba.full(l)];
}));
const score = (s, who) => S.computeScores(s).find((r) => r.playerId === who).total;
const sum = (names) => names.map(phone).reduce((a, b) => a + b, 0);

test("a whole team that counts can have a captain, and best ball's can (1186)", () => {
  assert.deepEqual(G.specProblems(CAPTAIN, CTX), []);
  assert.deepEqual(G.specProblems({ ...CAPTAIN, count: { best: 2 } }, CTX), []);
  const s = league(CAPTAIN);
  assert.equal(S.ActiveRosterLogic.captainTimes(s), 1.5);
  assert.equal(S.ActiveRosterLogic.captainTimes(league(spec({}))), 0, "no captain unless the game has one");
  // Its words: the sentence and How it plays.
  const d = G.describeSpec(CAPTAIN, CTX);
  assert.match(d.sentence, /one of them a captain who scores 1½ times/);
  assert.ok(d.rules.includes("Your captain scores 1½ times as much. It's your first pick, until you choose somebody else."), d.rules.join(" | "));
});

test("nobody named: your first pick is captain, their points 1½×", () => {
  // Ann's first pick is her third-best scorer, so the default isn't simply the best.
  const order = [SIXERS_THREE[2], SIXERS_THREE[0], SIXERS_THREE[1]];
  const s = league(CAPTAIN, { order });
  assert.equal(S.ActiveRosterLogic.captainFor(s, ep1(s).id, "ann"), cid(s, order[0]));
  assert.equal(S.ActiveRosterLogic.captainFor(s, ep1(s).id, "bo"), cid(s, CAVS_THREE[0]));
  S.StatsLogic.stamp(s, { lines: { 1: linesIn(s) } });
  assert.equal(score(s, "ann"), cents(sum(SIXERS_THREE) + phone(order[0]) * 0.5));
  assert.equal(score(s, "bo"), cents(sum(CAVS_THREE) + phone(CAVS_THREE[0]) * 0.5));
  const lines = S.ActiveRosterLogic.episodeScore(s, ep1(s), "ann").lines;
  assert.equal(lines.filter((l) => l.captain).length, 1);
});

test("a captain named before the game starts; refused once it has, or for someone not on your team", () => {
  const s = league(CAPTAIN);
  const e = ep1(s).id;
  assert.equal(S.ActiveRosterLogic.validateCaptain(s, e, "ann", cid(s, CAVS_THREE[0])), "Your captain is one of your team");
  assert.equal(S.setActiveRosterCaptain(s, e, "ann", cid(s, SIXERS_THREE[1])), true);
  assert.equal(S.ActiveRosterLogic.captainFor(s, e, "ann"), cid(s, SIXERS_THREE[1]));
  S.StatsLogic.stamp(s, { lines: { 1: linesIn(s) } });
  assert.equal(score(s, "ann"), cents(sum(SIXERS_THREE) + phone(SIXERS_THREE[1]) * 0.5));
  // Begun: locked.
  const late = league(CAPTAIN, { airs: new Date(Date.now() - 60_000).toISOString() });
  assert.match(S.ActiveRosterLogic.validateCaptain(late, ep1(late).id, "ann", cid(late, SIXERS_THREE[1])), /started/);
  assert.equal(S.setActiveRosterCaptain(late, ep1(late).id, "ann", cid(late, SIXERS_THREE[1])), false);
});

test("over two weeks with two captains, each player's number is what he brought you: doubled the week he was captain, and no other", () => {
  const s = league(CAPTAIN, { airs: new Date(Date.now() + 3_600_000).toISOString() });
  S.ensureEpisodeNumber(s, 2, false);
  s.episodes.find((e) => e.number === 2).airsAt = new Date(Date.now() + 7 * 864e5).toISOString();
  const [a, b, c] = SIXERS_THREE;
  S.setActiveRosterCaptain(s, ep1(s).id, "ann", cid(s, b));
  S.setActiveRosterCaptain(s, s.episodes.find((e) => e.number === 2).id, "ann", cid(s, c));
  S.StatsLogic.stamp(s, { lines: { 1: linesIn(s), 2: linesIn(s) } });
  const { made, castawayId } = twistsOf(s, "ann", 3, new Map()).captain;
  assert.equal(castawayId, cid(s, c));
  assert.deepEqual(made, { [cid(s, a)]: cents(phone(a) * 2), [cid(s, b)]: cents(cents(phone(b) * 1.5) + phone(b)), [cid(s, c)]: cents(cents(phone(c) * 1.5) + phone(c)) });
  assert.equal(cents(Object.values(made).reduce((x, y) => x + y, 0)), score(s, "ann"), "and they add up to the total");
});

test("a named captain no longer on the team: the first pick still on it", () => {
  const s = league(CAPTAIN);
  const e = ep1(s).id;
  S.setActiveRosterCaptain(s, e, "ann", cid(s, SIXERS_THREE[1]));
  s.castaways.find((c) => c.name === SIXERS_THREE[1]).ownerIds = [];
  assert.equal(S.ActiveRosterLogic.captainFor(s, e, "ann"), cid(s, SIXERS_THREE[0]));
});

test("a lineup's captain is one of its starters: nobody set, nobody is", () => {
  const lineup = { ...CAPTAIN, count: { start: 2 }, score: { by: "stats", points: POINTS, captain: { times: 2 } } };
  const s = league(lineup);
  assert.equal(S.ActiveRosterLogic.captainFor(s, ep1(s).id, "ann"), null);
});
