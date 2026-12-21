// One season game as the new design's show space reads it (src/lib/game/game-view.ts, docs/PLAN-new-design.md step
// 1): the viewer's moves, table, cast and who's set, from their own copy at their mark, so nothing past it is in it;
// and each game's rules in plain words (game-rules.ts). Runs on made-up demo seasons, so no database is needed.
// Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { buildDemoState } = jiti("../src/lib/game/demo-season-builder.ts");
const { gameView, weekProgress } = jiti("../src/lib/game/game-view.ts");
const { gameRules } = jiti("../src/lib/game/game-rules.ts");
const S = require("../src/lib/game/state-logic.js");

const EPISODES = 12;
const CURSOR = 5; // results through episode 5; episode 6 is this week
const data = {
  id: "test", showId: "survivor", showName: "Test", seasonName: "Test", episodeCount: EPISODES,
  players: ["ann", "bo", "cy"].map((key) => ({ key, name: key, color: "#000" })),
  castaways: Array.from({ length: 18 }, (_, i) => ({
    key: `k${i}`, name: `Castaway ${i}`, placement: i + 1,
    exitEpisode: Math.min(i + 1, EPISODES), exitMethod: i === 17 ? "Sole Survivor" : "Voted Out",
  })),
};
const league = (type) => S.migrateLeagueState(JSON.parse(JSON.stringify(buildDemoState(data, type, CURSOR))));
const ref = (type) => ({ leagueId: `l-${type}`, name: type, gameType: type, gameName: type, yourRole: "member" });
const userOf = (p) => `user-${p}`;
const ann = (state) => state.players.find((p) => p.name === "ann").id;

test("a viewer up to date sees the table through the latest results and this week's moves", () => {
  const state = league("active-roster");
  const g = gameView(ref("active-roster"), state, ann(state), CURSOR, userOf);
  assert.equal(g.through, CURSOR);
  assert.equal(g.revealFirst, null);
  assert.equal(g.lineup.episode, CURSOR + 1);
  assert.ok(g.lineup.slots > 0 && g.lineup.roster.length >= g.lineup.slots);
  assert.equal(g.table.length, 3);
  assert.equal(g.table.filter((r) => r.you).length, 1);
  assert.ok(g.table.every((r) => r.userId === userOf(r.playerId)));
  // Places share a tie and count on from it.
  for (let i = 1; i < g.table.length; i++) assert.ok(g.table[i].total <= g.table[i - 1].total);
});

test("a viewer behind sees nothing past their mark, and is asked to reveal first", () => {
  for (const type of ["classic-draft", "active-roster", "pickem"]) {
    const state = league(type);
    const g = gameView(ref(type), state, ann(state), 3, userOf);
    assert.equal(g.through, 3, type);
    assert.ok(g.cast.every((c) => !c.left || (c.out !== null && c.out <= 3)), `${type}: nobody out after episode 3`);
    assert.equal(g.cast.filter((c) => c.left).length, 3, `${type}: the three out by episode 3`);
    if (type !== "classic-draft") assert.equal(g.revealFirst, 4, type);
    // The table as it stood after episode 3: no pick decided past it.
    assert.ok(g.table.every((r) => r.picks.every((p) => p.episode <= 3 || r.you)), type);
  }
});

test("someone else's pick stays theirs until it's decided", () => {
  const state = league("pickem");
  const me = ann(state);
  const other = state.players.find((p) => p.name === "bo").id;
  const { ep } = { ep: S.pickEmUpcomingEpisode(state) };
  const free = S.pickEmEligibility(state, ep.id, other).available[0];
  S.setPickEmPick(state, ep.id, other, free);
  const g = gameView(ref("pickem"), state, me, CURSOR, userOf);
  const bo = g.table.find((r) => r.playerId === other);
  assert.ok(bo.picks.every((p) => p.correct !== null), "bo's pending pick isn't shown to ann");
  const mine = gameView(ref("pickem"), state, other, CURSOR, userOf).table.find((r) => r.you);
  assert.ok(mine.picks.some((p) => p.episode === ep.number && p.castawayId === free), "but bo sees their own");
  assert.equal(g.progress.label, "picked");
  assert.equal(g.progress.done, S.pickEmPickFor(state, ep.id, me) ? 2 : 1);
});

test("side bets ended (BACKLOG 607): one still open on the next episode is no move, and its episode isn't history yet", () => {
  const state = league("classic-draft");
  const me = ann(state);
  const bet = S.addBetToUpcoming(state, "Will an idol be played?", 2, me);
  const ep = state.episodes.find((e) => (e.bets || []).some((b) => b.id === bet.id));
  S.addBetPrediction(state, ep.id, bet.id, me, "Yes");
  const g = gameView(ref("classic-draft"), state, me, CURSOR, userOf);
  assert.ok(!("predictions" in g), "nothing to call");
  assert.ok(!(g.bets?.episodes ?? []).some((e) => e.episode === ep.number), "an episode without results has paid nothing");
});

test("Weekly Lineup's weeks: every player's lineup, bench and points an episode, through your mark only", () => {
  const state = league("active-roster");
  const g = gameView(ref("active-roster"), state, ann(state), CURSOR, userOf);
  for (const r of g.table) {
    assert.deepEqual(r.weeks.map((w) => w.episode), [1, 2, 3, 4, 5], `${r.name}: one week per episode with results, oldest first`);
    // The latest week is the table's own "week", and the season is the weeks added up.
    assert.equal(r.weeks.at(-1).total, r.week, r.name);
    assert.equal(Math.round(r.weeks.reduce((t, w) => t + w.total, 0) * 10) / 10, r.total, `${r.name}: the weeks add up to the season`);
    assert.deepEqual(r.weeks.at(-1).started.map((s) => s.id).sort(), [...r.last].sort(), `${r.name}: the latest week's starters are the last lineup`);
    for (const w of r.weeks) {
      const ep = state.episodes.find((e) => e.number === w.episode);
      const lineup = S.activeRosterLineupFor(state, ep.id, r.playerId);
      assert.deepEqual(w.started.map((s) => s.id).sort(), [...lineup].sort(), `${r.name} ep ${w.episode}: who started`);
      assert.ok(w.bench.every((b) => !lineup.includes(b.id)), `${r.name} ep ${w.episode}: the bench didn't start`);
      for (let i = 1; i < w.started.length; i++) assert.ok(w.started[i].points <= w.started[i - 1].points, "starters biggest first");
      assert.ok(w.started.every((s) => s.points === 0 || s.why.length > 0), "a starter who scored says what scored");
      assert.equal(Math.round((w.started.reduce((t, s) => t + s.points, 0) + w.predictions) * 10) / 10, w.total, "the week is its starters plus predictions");
    }
  }
  // Behind: nobody's weeks past your mark (nor anything about the episodes you haven't revealed).
  const behind = gameView(ref("active-roster"), state, ann(state), 3, userOf);
  assert.ok(behind.table.every((r) => r.weeks.length === 3 && r.weeks.at(-1).episode === 3));
  // Other games have no weeks.
  for (const type of ["classic-draft", "pickem"]) {
    const s = league(type);
    assert.ok(gameView(ref(type), s, ann(s), CURSOR, userOf).table.every((r) => r.weeks.length === 0), type);
  }
});

test("who's set: lineups set over the league's own players", () => {
  const state = league("active-roster");
  const p = weekProgress(state, ann(state), userOf);
  assert.equal(p.label, "lineups set");
  assert.equal(p.of, 3);
  assert.equal(p.people.length, 3);
  assert.equal(p.done, p.people.filter((x) => x.done).length);
  assert.equal(weekProgress(league("classic-draft"), null, userOf), null, "Outlast has no weekly move");
});

test("each game's rules come from its own settings", () => {
  const lineup = league("active-roster");
  assert.ok(gameRules(lineup).some((r) => r.includes(`start ${["no", "one", "two", "three", "four", "five"][S.ActiveRosterLogic.activeSlots(lineup)]}`)));
  assert.ok(gameRules(lineup).some((r) => /Only starters score/.test(r)));
  assert.ok(gameRules(league("pickem")).some((r) => /streak/.test(r)));
  assert.ok(gameRules(league("classic-draft")).some((r) => /someone goes home before them/.test(r)));
  const off = league("classic-draft");
  off.settings.bonusEnabled = false;
  assert.ok(!gameRules(off).some((r) => /^Predictions/.test(r)), "no predictions line when they're off");
});

test("a watcher (on the couch, no seat) reads what players read about the game, at their own mark, and no one's move", () => {
  const state = league("active-roster");
  const w = gameView(ref("active-roster"), state, null, CURSOR, userOf, undefined, { marks: new Map(), watcher: true });
  assert.equal(w.through, CURSOR);
  assert.ok(w.table.length === 3 && w.table.every((r) => !r.you), "nobody is the watcher");
  assert.equal(w.lineup, null);
  assert.ok(!("predictions" in w), "no move, and side bets ended (BACKLOG 607)");
  assert.ok(w.castWeeks && w.castWeeks.episodes.length > 0, "each castaway's weeks, as a seat reads them");
  assert.ok(w.was, "the places before the latest episode");
  // The desk's read-only look (no seat, not a watcher) stays as it was.
  const desk = gameView(ref("active-roster"), state, null, CURSOR, userOf);
  assert.equal(desk.castWeeks, null);
  assert.equal(desk.was, null);
  // Behind: nothing past their mark, in the weeks either.
  const behind = gameView(ref("active-roster"), state, null, 3, userOf, undefined, { marks: new Map(), watcher: true });
  assert.equal(behind.through, 3);
  assert.ok(behind.castWeeks.episodes.every((n) => n <= 3), `weeks past the mark: ${behind.castWeeks.episodes}`);
});

test("at its own pace a season waits for whoever is still to play, their weeks provisional (round e3f)", () => {
  const ended = () => {
    const st = S.migrateLeagueState(JSON.parse(JSON.stringify(buildDemoState(data, "active-roster", EPISODES))));
    st.settings = { ...(st.settings ?? {}), ownPace: true };
    // (The demo locks each played episode by hand: Backstage's lock ends the wait for everyone, so a pace season has none.)
    for (const e of st.episodes) delete e.lineupsLocked;
    return st;
  };
  const state = ended();
  const me = ann(state);
  const bo = state.players.find((p) => p.name === "bo").id;
  const cy = state.players.find((p) => p.name === "cy").id;
  const marks = new Map([[me, EPISODES], [bo, EPISODES - 2], [cy, EPISODES]]);
  const g = gameView(ref("active-roster"), state, me, EPISODES, userOf, undefined, { marks });
  assert.equal(g.over, false, "not over while bo still has two episodes to play");
  assert.deepEqual(g.waitingOn.seats, [{ name: "bo", from: EPISODES - 1, to: EPISODES }]);
  assert.ok(g.waitingOn.leaders.length >= 1);
  assert.deepEqual(g.table.find((r) => r.playerId === bo).toPlay, [EPISODES - 1, EPISODES]);
  const squares = g.plays.rows[bo];
  assert.ok(squares.filter((x) => x.episode >= EPISODES - 1).every((x) => x.provisional), "bo's last two squares provisional");
  assert.ok(squares.filter((x) => x.episode < EPISODES - 1).every((x) => !x.provisional));
  assert.ok(g.plays.rows[cy].every((x) => !x.provisional));
  // Everyone has played: decided.
  const all = gameView(ref("active-roster"), ended(), me, EPISODES, userOf, undefined, { marks: new Map([[me, EPISODES], [bo, EPISODES], [cy, EPISODES]]) });
  assert.equal(all.over, true);
  assert.equal(all.waitingOn, null);
  // Played together (no own pace): decided at once, whatever anyone's mark.
  const together = league("active-roster");
  const t = gameView(ref("active-roster"), S.migrateLeagueState(JSON.parse(JSON.stringify(buildDemoState(data, "active-roster", EPISODES)))), ann(together), EPISODES, userOf, undefined, { marks });
  assert.ok(!t.waitingOn);
});

test("the kept draft board is the viewer's: a pick let go in an episode they haven't seen isn't marked (release 1's review)", () => {
  // The demo Outlast: ann trades k0 away in Episode 4.
  const state = league("classic-draft");
  const dropped = (seen) => gameView(ref("classic-draft"), state, ann(state), seen, userOf).board.picks.filter((p) => p.dropped);
  assert.deepEqual(dropped(3), [], "at Episode 3 the trade hasn't happened for them");
  assert.deepEqual(dropped(5).map((p) => p.dropped), [4]);
});
