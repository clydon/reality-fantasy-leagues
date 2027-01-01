// Lane 6 part 58: a week read at a viewer's moment behind live, once its games are over live. Before, only games being played were cut
// (live-lines.ts), so a game final live was told whole to someone still at its 2nd quarter, and so was one played after their moment.
// The rule (moment-read.ts toldAt), the read's games (live-lines.ts, score.ts gamesFrom) on the recorded Bills at Patriots served by a
// small stand-in, whose read the phone takes (readsAtMoment, viewAtMoment), and the matchup's words in the watched game's week
// (game-glance.ts matchHere). No database. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { toldAt, readsAtMoment, viewAtMoment } = jiti("../src/lib/sports/moment-read.ts");
const { matchHere } = jiti("../src/lib/sports/game-glance.ts");
const { sportOf, storedGame } = jiti("../src/lib/sports/index.ts");
const REC = require("./fixtures/espn/nfl-401873105.json");
const listen = require("../scripts/dev-test/listen.js");

const HOUR = 3_600_000;
const NFL = "football/nfl";
const sport = sportOf(NFL);
const plays = sport.timeline(REC).filter((p) => !p.final && p.at).map((p) => Date.parse(p.at));
const [first, last] = [plays[0], plays[plays.length - 1]];
const half = plays[Math.floor(plays.length / 2)];

test("a game at a moment: after it, still to play; over by then, whole; being played then, cut", () => {
  const at = Date.parse("2026-12-20T20:00:00Z");
  assert.equal(toldAt({ startsAt: at + HOUR, finalAt: at + 4 * HOUR }, at), "pre");
  assert.equal(toldAt({ startsAt: at - 5 * HOUR, finalAt: at - HOUR }, at), "whole");
  assert.equal(toldAt({ startsAt: at - 3 * HOUR, finalAt: at + HOUR }, at), "cut", "over live, not where you are");
  assert.equal(toldAt({ startsAt: at - 3 * HOUR, finalAt: null }, at), "cut");
  assert.equal(toldAt({ startsAt: at - 30 * HOUR, finalAt: at + HOUR }, at), "whole", "kept late, but no game runs that long");
  assert.equal(toldAt({ startsAt: at + 60_000, finalAt: null }, at), "cut", "a kickoff a minute ahead of its listing");
});

/** The season's rows as score.ts reads them: the recording (event 1, episode 2), a game after it (event 2), last week's (event 3). */
function season() {
  const kept = JSON.parse(JSON.stringify(storedGame(sport, REC)));
  const teams = kept.sides.map((s, i) => ({ id: s.id, name: `Team ${s.id}`, home: i === 0, score: s.score }));
  const row = (o) => ({ provider: "espn", league: NFL, title: null, linked: teams, note: null, best_of: null, state: "post", final: true, teams, lines: kept.lines, people: kept.people, shape: null, called: null, line: null, line_at: null, plays: null, ...o });
  return {
    kept,
    data: {
      cast: [],
      slated: [{ stage: "regular" }],
      rows: [
        row({ episode: 1, event_id: "3", starts_at: new Date(first - 7 * 24 * HOUR), final_at: new Date(first - 7 * 24 * HOUR + 4 * HOUR) }),
        row({ episode: 2, event_id: "1", starts_at: new Date(first), final_at: new Date(last + 60_000) }),
        row({ episode: 2, event_id: "2", starts_at: new Date(last + HOUR), final_at: new Date(last + 4 * HOUR) }),
      ],
    },
  };
}
const state = { castaways: [], players: [], settings: {}, episodes: [] };

test("a game over live, read at your moment on it: its plays up to you, the later game still to play, last week's whole", async () => {
  const { gamesFrom } = jiti("../src/lib/server/sports/score.ts");
  const { liveLines, setLiveBase, forgetLiveLines } = jiti("../src/lib/server/sports/live-lines.ts");
  const asked = [];
  const server = http.createServer((q, s) => {
    asked.push(new URL(q.url, "http://x").searchParams.get("event"));
    s.setHeader("content-type", "application/json");
    s.end(JSON.stringify(REC));
  });
  await listen(server);
  setLiveBase(`http://127.0.0.1:${server.address().port}`);
  try {
    const { data, kept } = season();
    const at = async (m) => {
      const live = await liveLines(data.rows, { at: m });
      return gamesFrom(state, data, { live: live?.games, at: m });
    };
    const g = await at(half);
    const status = (n, e) => g.slate.get(n).get(e).status;
    assert.deepEqual([status(1, "3"), status(2, "1"), status(2, "2")], ["final", "in", "pre"]);
    assert.ok(g.done.has(1) && !g.done.has(2), "the week isn't decided at your moment");
    const want = sport.stateAt(REC, half);
    assert.deepEqual(Object.fromEntries(g.slate.get(2).get("1").sides.map((s) => [s.id, s.score])), want.score, "the score you've reached");
    const yards = (lines) => Object.values(lines).reduce((n, l) => n + (l.RYDS ?? 0), 0);
    assert.equal(yards(g.lines.get(2)), yards(want.lines));
    assert.notEqual(yards(g.lines.get(2)), yards(kept.lines), "never the box score");
    // At its last play, the final itself; the later game is still to come, so the week isn't over.
    const end = await at(last);
    assert.equal(end.slate.get(2).get("1").status, "final");
    assert.equal(end.slate.get(2).get("2").status, "pre");
    assert.equal(yards(end.lines.get(2)), yards(kept.lines), "one game's, never both");
    assert.deepEqual([...new Set(asked)], ["1"], "only the game that was on is asked for");
    // A moment for each game (lane 6 part 64): the one you're behind on cut at yours, the others as they stand now.
    const each = { all: null, on: { 1: half } };
    const m = gamesFrom(state, data, { live: (await liveLines(data.rows, { at: each }))?.games, at: each });
    assert.deepEqual([m.slate.get(2).get("1").status, m.slate.get(2).get("2").status], ["in", "final"]);
    assert.deepEqual(Object.fromEntries(m.slate.get(2).get("1").sides.map((s) => [s.id, s.score])), want.score);
    // Watched as if live, no clock kept: still to play, whatever the server knows.
    const taped = gamesFrom(state, data, { at: { all: null, on: { 1: 0 } } });
    assert.equal(taped.slate.get(2).get("1").status, "pre");
    // Live (no moment): both, as ever.
    assert.ok(gamesFrom(state, data).done.has(2));
  } finally {
    setLiveBase(undefined);
    forgetLiveLines();
    server.close();
  }
});

test("a game over live that can't be cut (no plays to be had): on, with nothing of it told, never its box score", async () => {
  const { gamesFrom } = jiti("../src/lib/server/sports/score.ts");
  const { data } = season();
  const g = gamesFrom(state, data, { at: half });
  const game = g.slate.get(2).get("1");
  assert.equal(game.status, "in");
  assert.ok(game.sides.every((s) => s.score === 0));
  assert.equal(g.lines.get(2), undefined);
});

test("whose games are read there: team games and categories; a read that isn't of the week you're watching still waits", () => {
  const lineup = { you: { team: ["a"], weeks: [{ episode: 4 }] }, early: 5, matchups: { last: { episode: 4 } } };
  assert.ok(readsAtMoment(lineup) && readsAtMoment({ categories: {}, you: null }));
  assert.ok(!readsAtMoment({ you: { team: [], weeks: [] } }), "picks read their moment on the phone");
  assert.equal(viewAtMoment(lineup, 5), lineup, "the week as it stands");
  assert.equal(viewAtMoment({ ...lineup, early: null }, 5), null, "read at an earlier mark: it waits");
  const decided = { ...lineup, early: null, matchups: { last: { episode: 5 } } };
  assert.equal(viewAtMoment(decided, 5), decided, "decided at the week's last final");
  assert.equal(viewAtMoment(undefined, 5), null);
});

test("the matchup in the watched game's week: the race while it's played, its result once decided, never next week's opponent", () => {
  const rec = (wins, losses) => ({ wins, losses, ties: 0 });
  const table = [["ann", "Ann Avery", true, 1], ["bo", "Bo Best", false, 2], ["cy", "Cy Cole", false, 3]].map(([playerId, name, you, place]) => ({ playerId, name, you, place, total: 0, record: rec(2, 1) }));
  const last = { episode: 4, round: null, opponent: "bo", stand: null, points: 76.58, against: 64.7, result: "win" };
  const g = { playerId: "ann", matchups: { side: null, last: { ...last, episode: 3, opponent: "cy" }, next: { episode: 4, round: null, opponent: "bo", stand: null }, playoffs: null, schedule: [] }, weekLive: { episode: 4, you: 53.2, them: 55.1, players: {} } };
  assert.deepEqual([matchHere(g, table, 4).fact, matchHere(g, table, 4).chip], ["Down 1.9 to Bo", "1st"]);
  const title = { ...g, matchups: { ...g.matchups, playoffs: { from: 4, rounds: 1, teams: 2, seeds: ["ann", "bo"], bracket: [], champion: null }, next: { ...g.matchups.next, round: 1 } } };
  assert.deepEqual([matchHere(title, table, 4).fact, matchHere(title, table, 4).chip], ["The championship · down 1.9 to Bo", "Down 1.9"], "a title game's chip is the title game");
  // At a game's final, nobody of either side playing: who can still change it, each side's starters to come (part 59).
  const P = (state) => ({ state, at: null, points: null });
  const left = (players, more = {}) => ({ ...title, lineup: { episode: 4, starters: ["a", "b", "c"] }, weekLive: { episode: 4, you: 76.6, them: 64.7, players, ...more } });
  assert.equal(matchHere(left({ a: P("final"), b: P("pre"), c: P("pre"), x: P("pre"), y: P("final") }), table, 4).fact, "The championship · you have 2 players left, Bo 1");
  assert.equal(matchHere(left({ a: P("final"), b: P("pre"), c: P("final"), x: P("final") }), table, 4).fact, "The championship · you have 1 player left");
  assert.equal(matchHere(left({ a: P("final"), b: P("final"), x: P("final") }, { theirsHidden: 2 }), table, 4).fact, "The championship · Bo has 2 players left");
  const one = matchHere(left({ a: P("final"), b: P("pre"), x: P("pre") }), table, 4);
  assert.deepEqual([one.chip, one.fact, one.line], ["Up 11.9", "The championship · 1 player left each", "The championship · up 11.9 on Bo · 1 player left each"]);
  const season = matchHere({ ...left({ a: P("final"), b: P("pre"), x: P("final") }), matchups: g.matchups }, table, 4);
  assert.deepEqual([season.chip, season.fact], ["1st", "Up 11.9 on Bo · you have 1 player left"], "a week's chip is the place, so its line keeps the race");
  assert.equal(matchHere(left({ a: P("live"), b: P("pre"), x: P("pre") }), table, 4).fact, "The championship · up 11.9 on Bo", "while someone's playing, the race alone");
  const over = { ...g, weekLive: null, matchups: { ...g.matchups, last, next: { episode: 5, round: null, opponent: "cy", stand: null } } };
  assert.deepEqual([matchHere(over, table, 4).fact, matchHere(over, table, 4).chip], ["You beat Bo · 76.6 to 64.7", "Won"]);
  assert.match(matchHere(over, table, 5).fact, /Cy/, "the next week's own game says its own opponent");
});
