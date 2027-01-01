// Which leagues a room can be on (rooms/src/sports.ts): a short list and nothing else that arrives; a lobby's teams are real ones of their own league; one game's lobby is never another sport's, whoever says so;
// and a night of any of them is kept (rooms/src/night.ts). On the real worker's code (scripts/dev-test/lobby-stage.js).
/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const { stage, jiti } = require("../scripts/dev-test/lobby-stage");
const { KINDS, nightOf, QUICK, SAID } = jiti("../../rooms/src/night.ts");
const { tagsOf } = jiti("../../rooms/src/card.ts");
const SPORTS = [jiti("../../src/lib/sports/ask-basketball.ts").BASKETBALL, jiti("../../src/lib/sports/ask-hockey.ts").HOCKEY, jiti("../../src/lib/sports/ask-baseball.ts").BASEBALL];

const on = (name, vars, run) =>
  test(name, async () => {
    const c = stage({ LOBBIES: "yes", ...vars });
    try {
      await run(c);
    } finally {
      c.close();
    }
  });
const [E, NFL] = [401810788, 401873137];
const OF = { "football/nfl": ["Bills", "Jets"], "basketball/nba": ["Trail Blazers", "76ers"], "hockey/nhl": ["Maple Leafs", "Jets"], "baseball/mlb": ["Red Sox", "Giants"] };
const game = (c, league, teams = OF[league], event = E) => ({ ...c.game(event), league, teams: teams.map((t) => [t, ""]) });
const seat = (c, g, ip = "10.9.0.1", n = 1) => c.ask("/seat", { ip, body: { game: g, key: `who${n}`.padEnd(24, "y") } });

on("a room's league is one of four, and nothing else is taken, whatever it looks like", {}, async (c) => {
  for (const league of Object.keys(OF)) {
    const r = await c.ask("/open", { ip: `10.1.0.${Object.keys(OF).indexOf(league) + 1}`, body: { game: game(c, league), key: "k".repeat(24) } });
    assert.match(r.code ?? "", /^[A-Z]{4}$/, league);
    assert.equal((await c.ask(`/look/${r.code}`)).game.league, league);
  }
  for (const league of ["football/college-football", "basketball/wnba", "basketball/nba ", "Basketball/NBA", "basketball", "../nba", "", "toString", "__proto__", "constructor", null, 1, ["basketball/nba"], { a: 1 }, undefined]) {
    const g = { ...game(c, "basketball/nba"), league };
    assert.equal((await c.ask("/open", { body: { game: g, key: "k".repeat(24) } })).status, 400, JSON.stringify(league));
    assert.equal((await seat(c, g)).status, 400, JSON.stringify(league));
  }
});

on("a lobby's teams are two there are, in its own league", {}, async (c) => {
  let n = 0;
  for (const league of Object.keys(OF)) assert.ok((await seat(c, game(c, league, OF[league], E + n), `10.2.0.${++n}`, n)).id, league);
  for (const [league, teams] of [["basketball/nba", ["Bills", "Jets"]], ["football/nfl", ["Lakers", "Celtics"]], ["hockey/nhl", ["Giants", "Jets"]], ["baseball/mlb", ["Red Sox", "Cowbells"]], ["basketball/nba", ["Lakers", "Lakers"]]]) assert.equal((await seat(c, game(c, league, teams, E + 50))).status, 400, `${teams} of ${league}`);
});

on("somebody who says a football game's another sport's is put by himself, and the door goes on counting everybody else's", {}, async (c) => {
  const all = [];
  for (let i = 0; i < 4; i++) all.push(await c.phone().join(NFL));
  const [lobby] = all.map((p) => p.id);
  assert.ok(all.every((p) => p.id === lobby));
  const his = c.phone();
  await his.join(null, null, c.ask("/seat", { ip: his.ip, body: { game: game(c, "basketball/nba", ["Lakers", "Celtics"], NFL), key: his.key } }));
  assert.ok(his.id && his.id !== lobby, "his own");
  assert.equal((await c.phone().join(NFL)).id, lobby, "and nobody's put in with him");
  await c.on(61_000);
  const door = (await c.door()).games[NFL];
  assert.deepEqual([door.n, door.league], [5, undefined]);
  const two = c.phone();
  await two.join(null, null, c.ask("/seat", { ip: two.ip, body: { game: game(c, "basketball/nba", ["Lakers", "Celtics"]), key: two.key } }));
  await c.on(61_000);
  assert.deepEqual(((x) => [x.n, x.league])((await c.door()).games[E]), [1, "basketball/nba"], "and another sport's says whose it is");
});

on("a lobby from before there was more than one sport is football's", {}, async (c) => {
  const p = await c.phone().join(NFL);
  c.sleep();
  const kept = [...c.env.HALL.all.values()][0].store.get("all");
  assert.ok(kept.length === 1 && !("league" in kept[0]), "football's is written as it always was");
  assert.equal((await c.phone().join(NFL)).id, p.id);
});

test("a link's words say any sport's game, and only football's has a picture: the Giants are two teams", () => {
  const words = tagsOf("KQRM", { league: "basketball/nba", teams: [["Trail Blazers", ""], ["76ers", ""]] }, true);
  assert.match(words, /og:title" content="Trail Blazers at 76ers: call what happens next"/);
  assert.ok(!/image/.test(words));
  assert.match(tagsOf("KQRM", { league: "football/nfl", teams: [["Giants", ""], ["Jets", ""]] }, true), /og:image" content="[^"]+Giants-Jets\.png/);
  assert.ok(!/image/.test(tagsOf("KQRM", { league: "baseball/mlb", teams: [["Giants", ""], ["Cubs", ""]] }, true)));
  assert.equal(tagsOf("KQRM", { league: "basketball/nba", teams: [["Giants", ""], ["Jets", ""]] }, true), "");
});

test("every question the three sports have is one a night can be kept with, and so is what it's answered with", () => {
  const ours = SPORTS.flatMap((s) => s.of.map((k) => `${s.name}-${k}`));
  assert.deepEqual([...QUICK].filter((k) => !k.startsWith("football-")).sort(), ours.sort());
  assert.ok(ours.every((k) => KINDS.includes(k)));
  const meta = (league) => ({ started: 1_000, public: true, game: { event: "401810788", league, mode: "live", starts: 1_000, teams: [] } });
  const kept = (league, kind, ask, odds, more = {}) => {
    const body = { id: "4018107881234", kind, odds, make: { kind: "call", call: "quick", part: { from: { kind: "moment", at: 1 }, to: { kind: "score" }, asks: { kind: "quick", of: kind, ...ask } } } };
    const n = nightOf({ meta: meta(league), people: [{ id: "a", came: 1_000, line: "here", since: 0 }], calls: [{ id: body.id, body, t: 2_000, ans: { a: { a: Object.keys(odds)[0], b: 10, t: 5_000 } }, ...more }], quiz: null, picks: {}, emoji: [] }, () => 0);
    return n && [n.league, n.asked[0].about, n.asked[0].choices, n.asked[0].by];
  };
  assert.deepEqual(kept("basketball/nba", "basketball-man", { team: "25", who: "espn:4278073", by: "stop" }, { yes: 52, no: 48 }), ["basketball/nba", { kind: "basketball-man", call: "quick", from: ["moment"], to: ["score"], asks: "quick", side: "25", by: "stop", of: ["4278073"] }, ["yes", "no"], "0"]);
  assert.deepEqual(kept("hockey/nhl", "hockey-race", { who: "espn:3895074", and: "espn:4233563" }, { "espn:3895074": 52, "espn:4233563": 48 })[2], ["3895074", "4233563"]);
  assert.deepEqual(kept("hockey/nhl", "hockey-five", { to: 5, period: 2, clock: 660 }, { yes: 52, no: 48 })[1], { kind: "hockey-five", call: "quick", from: ["moment"], to: ["score"], asks: "quick", reach: 5, period: 2, clock: 660 });
  assert.deepEqual(kept("baseball/mlb", "baseball-first", { period: 4, half: "top", who: "espn:33192" }, { strike: 62, ball: 38 })[2], ["strike", "ball"]);
  assert.deepEqual(SAID.basketball, ["two", "three"]);
  // Anything that isn't as the app makes them isn't kept.
  for (const [kind, ask, odds] of [["basketball-man", { team: "25", who: "Vic", by: "stop" }, { yes: 52, no: 48 }], ["basketball-man", { team: "25", who: "espn:1", by: "never" }, { yes: 52, no: 48 }], ["basketball-first", {}, { two: 50, four: 50 }], ["baseball-first", { half: "middle" }, { strike: 62, ball: 38 }]]) assert.equal(kept("basketball/nba", kind, ask, odds), null, `${kind} ${JSON.stringify(ask)} ${JSON.stringify(odds)}`);
});
