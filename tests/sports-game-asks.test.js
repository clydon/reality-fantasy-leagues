// Questions on one game (src/lib/sports/game-asks.ts; docs/design-round/matchup-r2-spec.md): the offers a team sport's game makes
// before it starts (the total from its line, else the sport's points a game; its first part's winner; the most of each leaders'
// category both teams have; the 2nd half), each a valid one-game spec with its picks shown as made that's never read as a Call it; how
// each came out from the final the screen has; and a most's player as the game holds them (BACKLOG 543). Who a most is between is
// ask-people.ts's (tests/sports-ask-people.test.js). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { gameAsks, askSpec, askIdOf, askResult, partPoints, totalLine, moreThan, castawayFor, providerKey, PERSON_ID } = jiti("../src/lib/sports/game-asks.ts");
const { askPeople } = jiti("../src/lib/sports/ask-people.ts");
const { pickedKindOf } = jiti("../src/lib/sports/fan-call.ts");
const { sportOf, specContextOf } = jiti("../src/lib/sports/index.ts");
const Spec = require("../src/lib/game/game-spec/index.js");

const sides = [
  { id: "buf", name: "Bills" },
  { id: "kc", name: "Chiefs" },
];

/** The most questions from the season's leaders alone (nobody projected for the game). */
const mostOf = (leaders) => askPeople({ sides: ["buf", "kc"], leaders, players: [], rosters: [null, null], injuries: [] });
const passing = { stat: "PYDS", words: "passing yards", people: [{ id: "espn:1", name: "Allen", jersey: "17", photo: null, stat: "3,112 yds" }, { id: "espn:2", name: "Mahomes", jersey: "15", photo: "https://a.espncdn.com/h.png", stat: "2,980 yds" }] };

test("a football game's offers: the total from its line, the 1st half, the most with two leaders, the 2nd half", () => {
  const asks = gameAsks("football/nfl", { sides, total: 44.5, most: [passing] });
  assert.deepEqual(asks.map((a) => a.id), ["total", "part.h1", "most.PYDS", "part.h2"]);
  const [total, half, most] = asks;
  assert.equal(total.ask, "More than 44 points in all?");
  assert.deepEqual(total.answers.map((a) => [a.value, a.label]), [["over", "Yes"], ["under", "No"]]);
  assert.equal(total.line, 44.5);
  assert.equal(half.ask, "Who scores more in the 1st half?");
  assert.deepEqual(half.answers.map((a) => a.value), ["buf", "kc"]);
  assert.deepEqual(half.periods, [1, 2]);
  assert.equal(most.ask, "Most passing yards?");
  // A leader's plate: surname, number, headshot and the season's number that leads, by the provider's id.
  assert.deepEqual(most.answers[0], { value: "espn:1", label: "Allen", jersey: "17", photo: null, stat: "3,112 yds" });
  assert.deepEqual(asks.map((a) => a.folded), [false, false, true, true]);
  // A whole-number line becomes the half point over it, said as the number: nobody reads a half, nobody pushes.
  assert.equal(totalLine("football/nfl", 44), 44.5);
  assert.equal(moreThan(44.5), 44);
});

test("no line: the sport's points a game; other sports' words and parts; none for a race or a bout", () => {
  const nfl = gameAsks("football/nfl", { sides });
  assert.match(nfl[0].ask, /^More than \d+ points in all\?$/);
  const nhl = gameAsks("hockey/nhl", { sides, total: 6 });
  assert.equal(nhl[0].ask, "More than 6 goals in all?");
  assert.equal(nhl[1].ask, "Who scores more in the 1st period?");
  const mlb = gameAsks("baseball/mlb", { sides, total: 8.5 });
  assert.equal(mlb[0].ask, "More than 8 runs in all?");
  assert.equal(mlb[1].ask, "Who scores more in the first 5 innings?");
  // One leader isn't a choice: no most.
  assert.deepEqual(gameAsks("football/nfl", { sides, most: [{ ...passing, people: passing.people.slice(0, 1) }] }).map((a) => a.id), ["total", "part.h1", "part.h2"]);
  // No 2nd half where the sport doesn't play halves (hockey's periods, baseball's innings); basketball's and soccer's do.
  assert.ok(!nhl.some((a) => a.id === "part.h2") && !mlb.some((a) => a.id === "part.h2"));
  assert.equal(gameAsks("basketball/nba", { sides, total: 224.5 }).find((a) => a.id === "part.h2")?.ask, "Who scores more in the 2nd half?");
  const soccer = gameAsks("soccer/eng.1", { sides, total: 2.5 });
  assert.deepEqual(soccer.map((a) => a.id), ["total", "part.h1", "part.h2"]);
  assert.deepEqual(soccer.find((a) => a.id === "part.h2").periods, [2, 2]);
  assert.deepEqual(gameAsks("racing/f1", { sides }), []);
});

test("the most of each leaders' category both teams have, in the fold's order, then the 2nd half", () => {
  const leader = (id, name, stat) => ({ id, name, jersey: "9", position: "QB", photo: null, stat, line: "", value: 1 });
  const rows = [
    { key: "receiving", label: "Receiving", sides: [leader("31", "Diggs", "1,020 yds"), leader("32", "Kelce", "880 yds")] },
    { key: "passing", label: "Passing", sides: [leader("11", "Allen", "3,112 yds"), leader("12", "Mahomes", "2,980 yds")] },
    { key: "rushing", label: "Rushing", sides: [leader("21", "Cook", "940 yds"), null] },
  ];
  const most = mostOf(rows);
  // Each category both sides have, passing, rushing, receiving (one side missing: no question), each away's leader then home's.
  assert.deepEqual(most.map((m) => m.stat), ["PYDS", "RECYDS"]);
  assert.deepEqual(most[0].people.map((p) => [p.id, p.name, p.stat]), [["espn:11", "Allen", "3,112 yds"], ["espn:12", "Mahomes", "2,980 yds"]]);
  const all = mostOf([...rows.slice(0, 2), { key: "rushing", label: "Rushing", sides: [leader("21", "Cook", "940 yds"), leader("22", "Pacheco", "610 yds")] }]);
  const asks = gameAsks("football/nfl", { sides, total: 47.5, most: all });
  assert.deepEqual(asks.map((a) => a.id), ["total", "part.h1", "most.PYDS", "most.RYDS", "most.RECYDS", "part.h2"]);
  assert.deepEqual(asks.map((a) => a.ask), ["More than 47 points in all?", "Who scores more in the 1st half?", "Most passing yards?", "Most rushing yards?", "Most receiving yards?", "Who scores more in the 2nd half?"]);
  // Never a bet's words.
  for (const a of asks) assert.doesNotMatch(`${a.ask} ${a.name}`, /\b(over|under|line|prop|odds|spread)\b/i);
  // The 2nd half: its kickoff to the end (overtime in it, as the engine's window counts it), its picks closing at kickoff with the rest.
  const h2 = asks.find((a) => a.id === "part.h2");
  assert.deepEqual(h2.periods, [3, 4]);
  assert.equal(h2.toEnd, true);
  assert.deepEqual(h2.make.part, { from: { kind: "period", period: 3 }, to: { kind: "end" } });
  assert.equal(askSpec("football/nfl", h2).ask[0].closes, "start");
  // The same leader both sides (a read's slip) is no choice.
  assert.deepEqual(mostOf([{ key: "passing", label: "Passing", sides: [leader("11", "Allen", ""), leader("11", "Allen", "")] }]), []);
});

test("each offer's spec passes our check, shows picks as made, is found again by its id, and is never a Call it", () => {
  const most = ["PYDS", "RYDS", "RECYDS"].map((stat) => ({ ...passing, stat, words: stat }));
  const asks = gameAsks("football/nfl", { sides, total: 44.5, most });
  assert.equal(asks.length, 6);
  for (const a of asks) {
    const spec = { ...askSpec("football/nfl", a), span: { from: 3, to: 3 } };
    const problems = Spec.specProblems(spec, specContextOf(sportOf("football/nfl"), "football/nfl"));
    assert.deepEqual(problems, [], `${a.id}: ${JSON.stringify(problems)}`);
    assert.equal(spec.ask.length, 1);
    assert.equal(spec.ask[0].shown, "picked");
    assert.equal(spec.ask[0].ask, a.ask);
    assert.equal(askIdOf(spec), a.id);
    assert.equal(pickedKindOf(spec), null, `${a.id} isn't a call`);
  }
  // Over more than one game, or a Pick'em's winner: not a question on one game.
  assert.equal(askIdOf({ ...askSpec("football/nfl", asks[0]), span: { from: 3, to: 5 } }), null);
  assert.equal(askIdOf({ ask: [{ id: "winner", answer: "side", shown: "picked" }], span: { from: 1, to: 1 } }), null);
});

test("how each came out, from the final the screen has", () => {
  const [total, half] = gameAsks("football/nfl", { sides, total: 44.5 });
  const final = [
    { id: "buf", score: 27, lines: [7, 10, 3, 7] },
    { id: "kc", score: 24, lines: [3, 15, 0, 6] },
  ];
  assert.equal(askResult(total, final), "over");
  assert.equal(askResult(total, [{ ...final[0], score: 20 }, final[1]]), "under");
  assert.equal(askResult(half, final), "kc");
  assert.equal(askResult(half, [{ ...final[0], lines: [7, 10, 3, 7] }, { ...final[1], lines: [10, 7, 0, 7] }]), "none");
  assert.equal(askResult(half, [{ ...final[0], lines: [7] }, { ...final[1], lines: [3] }]), null);
  // The 2nd half: the 3rd and 4th quarters, and overtime's when it went on.
  const h2 = gameAsks("football/nfl", { sides }).find((a) => a.id === "part.h2");
  assert.equal(askResult(h2, final), "buf");
  assert.deepEqual(partPoints(h2, final), [10, 6]);
  const ot = [{ ...final[0], score: 30, lines: [7, 10, 3, 7, 3] }, { ...final[1], score: 33, lines: [3, 15, 3, 6, 6] }];
  assert.equal(askResult(h2, ot), "kc");
  assert.deepEqual(partPoints(h2, ot), [13, 15]);
  // A most's result isn't the line score's: it's the engine's verdict (asks.ts), so none here.
  assert.equal(askResult({ id: "most.PYDS", line: null, periods: null, shape: "person" }, final), null);
});

test("a most's leader as the game holds them: the castaway linked to their row, else of their name; and back to the provider's id", () => {
  const cast = [
    { id: "c1", name: "Marcus Hale", seasonCastId: "row-1" },
    { id: "c2", name: "Dez Okoro" },
    { id: "c3", name: "Theo Strand", seasonCastId: "row-9" },
  ];
  assert.equal(castawayFor(cast, { id: "row-1", name: "Someone Else" })?.id, "c1");
  // Never linked: by name, whatever its case.
  assert.equal(castawayFor(cast, { id: "row-2", name: "dez okoro" })?.id, "c2");
  // A linked castaway isn't taken by name for another row.
  assert.equal(castawayFor(cast, { id: "row-3", name: "Theo Strand" }), null);
  assert.equal(providerKey({ espn: "930291" }), "espn:930291");
  assert.equal(providerKey({ sleeper: "4034" }), "sleeper:4034");
  assert.equal(providerKey(null), null);
  assert.ok(PERSON_ID.test("espn:930291") && !PERSON_ID.test("c1") && !PERSON_ID.test("espn:"));
});

test("the total waits for the line's read (lineComing): never the sport's points a game a quick tap could start the couch's game on", () => {
  const sides = [{ id: "11", name: "Pacers" }, { id: "12", name: "Clippers" }];
  assert.equal(gameAsks("basketball/nba", { sides, total: null, lineComing: true }).some((a) => a.id === "total"), false);
  assert.equal(gameAsks("basketball/nba", { sides, total: 225.5 }).find((a) => a.id === "total").line, 225.5);
  assert.ok(gameAsks("basketball/nba", { sides, total: null }).find((a) => a.id === "total").line > 0);
});
