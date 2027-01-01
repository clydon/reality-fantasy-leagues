// Results in stages (StateLogic.resultsStage) and the new design's episodes and reveal (src/lib/game/episode-view.ts,
// docs/PLAN-new-design.md step 2): what a viewer sees of each episode at their mark, and the reveal of one episode
// (the copy at n against the copy at n - 1). Runs on made-up demo seasons, so no database is needed. Run with
// `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { buildDemoState } = jiti("../src/lib/game/demo-season-builder.ts");
const { episodesSeen, revealAcross, revealIn } = jiti("../src/lib/game/episode-view.ts");
const S = require("../src/lib/game/state-logic.js");

const EPISODES = 12;
const CURSOR = 5; // results through episode 5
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
const ep = (state, n) => state.episodes.find((e) => e.number === n);

test("an episode's results stage: none, early while only who went home is in, then final", () => {
  const state = league("active-roster");
  assert.equal(S.resultsStage(ep(state, CURSOR + 1)), null, "nothing in yet");
  assert.equal(S.resultsStage(ep(state, CURSOR)), "final", "results from before stages are final");
  S.setResultsStage(state, ep(state, CURSOR).id, "early");
  assert.equal(S.resultsStage(ep(state, CURSOR)), "early");
  // A viewer who hasn't revealed it isn't told even that.
  assert.equal(ep(S.SpoilerLogic.viewThrough(state, CURSOR - 1), CURSOR).resultsStage, undefined);
  S.setResultsStage(state, ep(state, CURSOR).id, "final");
  assert.equal(ep(state, CURSOR).resultsStage, undefined, "final takes the mark off");
});

test("the episodes a viewer has seen stop at their mark, each with who went home", () => {
  const state = league("classic-draft");
  const seen = episodesSeen(ref("classic-draft"), state, ann(state), 3);
  assert.deepEqual(seen.map((e) => e.number), [3, 2, 1]);
  for (const e of seen) {
    assert.equal(e.out.length, 1, `episode ${e.number}: one out`);
    assert.equal(e.out[0].name, `Castaway ${e.number - 1}`);
    assert.equal(e.lines[0].gameName, "classic-draft");
  }
});

test("Weekly Lineup's line reads so far at the early stage", () => {
  const state = league("active-roster");
  S.setResultsStage(state, ep(state, CURSOR).id, "early");
  const five = episodesSeen(ref("active-roster"), state, ann(state), CURSOR).find((e) => e.number === CURSOR);
  assert.equal(five.stage, "early");
  assert.ok(five.lines[0].soFar && /so far$/.test(five.lines[0].big));
});

test("the reveal of episode n: who went home, and the table before and after it", () => {
  const state = league("active-roster");
  const r = revealIn(ref("active-roster"), state, ann(state), CURSOR, userOf);
  assert.equal(r.out.length, 1);
  assert.equal(r.out[0].name, `Castaway ${CURSOR - 1}`);
  assert.ok(r.lineup, "your lineup's part");
  const me = r.table.rows.find((x) => x.you);
  const all = (key) => r.table.rows.reduce((n, x) => n + x[key].total, 0);
  assert.ok(all("after") >= all("before"), "the table moves on from the episode before");
  assert.ok(me.before.place >= 1 && me.after.place >= 1);
  assert.equal(revealIn(ref("active-roster"), state, ann(state), CURSOR + 1, userOf), null, "nothing to reveal with no results");
});

test("the pool's reveal: your pick and the streak it leaves you on", () => {
  const state = league("pickem");
  const r = revealIn(ref("pickem"), state, ann(state), CURSOR, userOf);
  assert.ok(r.game, "the pool's part");
  assert.ok(r.game.streak && r.game.streak.to >= 0);
  assert.ok(/stayed|went home|No pick/.test(r.game.title), r.game.title);
});

// The reveal's plates (the user, 2026-11-19: "Missing some name plates"): everyone it names comes with a face and the tribe they were
// in for the episode, the merge's colour once merged; a tribe that won as one brings who won it; the pool's pick and Outlast's team
// come as plates with their fate.
test("the reveal's plates: faces and the tribe each was in for the episode, the merge's colour once merged", () => {
  const tribal = { ...data, groups: [{ key: "a", name: "Toka", color: "#e0b23a" }, { key: "b", name: "Savu", color: "#9b6bd0" }], castaways: data.castaways.map((c, i) => ({ ...c, groupKey: i % 2 ? "b" : "a" })) };
  const build = (type) => S.migrateLeagueState(JSON.parse(JSON.stringify(buildDemoState(tribal, type, CURSOR))));
  const merged = (state) => state.tribes.find((t) => t.name === "Merged Tribe");
  const still = (state, n) => state.castaways.filter((c) => c.status !== "eliminated" || ep(state, n).number < (state.episodes.find((e) => e.id === c.exitEpisodeId)?.number ?? 99));
  const win = (state, n, type, cs) => cs.forEach((c) => ep(state, n).scoringEvents.push({ id: `t_${type}_${c.id}`, type, castawayId: c.id }));

  // Episode 5 is the demo's merge: two on the Reward and one on Immunity, every plate the merge's colour.
  const after = build("classic-draft");
  const [a, b, c] = still(after, CURSOR);
  win(after, CURSOR, "rewardWin", [a, b]);
  win(after, CURSOR, "individualImmunity", [c]);
  const r = revealIn(ref("classic-draft"), after, ann(after), CURSOR, userOf);
  const reward = r.happened.find((h) => h.label === "Reward");
  assert.deepEqual(reward.winners.map((w) => w.face?.id), [a.id, b.id].sort((x, y) => after.castaways.findIndex((q) => q.id === x) - after.castaways.findIndex((q) => q.id === y)));
  assert.ok(r.happened.flatMap((h) => h.winners).every((w) => w.face && w.face.tribe?.colour === merged(after).color), "the merge's colour on every plate");
  assert.equal(reward.winners[0].colour, null, "someone on their own keeps no colour of their own (the old plate's fill)");
  assert.ok(r.out.every((o) => o.tribe), "who went home carries their tribe too");

  // Outlast: everyone you've had, who went tonight first, then who's in, then who went before (dim, with the episode).
  const team = r.game.faces;
  assert.ok(team.length > 0 && team.every((f) => ["in", "out", "gone"].includes(f.fate)));
  const order = team.map((f) => ["out", "in", "gone"].indexOf(f.fate));
  assert.deepEqual(order, [...order].sort((x, y) => x - y), "tonight's first, then still in, then gone");
  assert.ok(team.filter((f) => f.fate === "gone").every((f) => f.outEp < CURSOR && f.tribe), "someone gone before keeps the tribe they left from");

  // Before the merge, a tribe that won as one comes as its tribe, with who won it.
  const before = build("classic-draft");
  const n = CURSOR - 1;
  const toka = still(before, n).filter((x) => x.tribeId === before.tribes.find((t) => t.name === "Toka").id || x.startTribeId === before.tribes.find((t) => t.name === "Toka").id);
  win(before, n, "tribeImmunity", toka);
  const r4 = revealIn(ref("classic-draft"), before, ann(before), n, userOf);
  const imm = r4.happened.find((h) => h.label === "Immunity").winners;
  assert.equal(imm.length, 1);
  assert.equal(imm[0].name, "Toka");
  assert.equal(imm[0].colour, "#e0b23a");
  assert.equal(imm[0].members.length, toka.length);

  // The pool: the pick as a plate, its fate the night's.
  const pool = build("pickem");
  const p = revealIn(ref("pickem"), pool, ann(pool), CURSOR, userOf).game;
  if (p.faces) {
    assert.equal(p.faces.length, 1);
    assert.equal(p.faces[0].fate, /stayed/.test(p.title) ? "in" : "out");
  } else assert.equal(p.title, "No pick");
});

/** The same show if its viewers had to guess who has the role too (a rulebook's viewersGuess): the only kind whose roles are kept from them. */
const guessed = (format) => Object.assign(Object.create(format), { roles: { ...format.roles, viewersGuess: true } });
/** `run` with every format that has roles read that way. */
const whileGuessed = (run) => {
  const engine = jiti("../src/lib/game/state-logic.js"); // (the TypeScript's own copy of it)
  const was = engine.formatOf;
  engine.formatOf = (state) => ((f) => (f.roles ? guessed(f) : f))(was(state));
  try {
    return run();
  } finally {
    engine.formatOf = was;
  }
};

test("a role viewers guess at (BACKLOG 118): nothing that tells a still-in player's, in the episode's scorers or the reveal's why; where they know, it's said", () => {
  const traitors = { ...data, showId: "traitors" };
  const state = S.migrateLeagueState(JSON.parse(JSON.stringify(buildDemoState(traitors, "active-roster", CURSOR))));
  const me = ann(state);
  const five = ep(state, CURSOR);
  // One of ann's starters on Episode 5, still in, voted out a fellow Traitor (which says they're one) and stood out on the mission.
  const stillIn = S.activeRosterLineupFor(state, five.id, me).map((id) => S.getCastaway(state, id)).find((c) => c.status !== "eliminated");
  assert.ok(stillIn, "a starter still in");
  S.ActiveRosterLogic.addEvent(state, five.id, "turnedOnTraitor", stillIn.id);
  S.ActiveRosterLogic.addEvent(state, five.id, "missionStandout", stillIn.id);
  const label = (id) => S.formatOf(state).events.find((e) => e.id === id).label;
  assert.match(revealIn(ref("active-roster"), state, me, CURSOR, userOf).lineup.starters.find((s) => s.name === stillIn.name).why, /voted out another Traitor/, "the Traitors: viewers know who they are");
  const r = whileGuessed(() => revealIn(ref("active-roster"), state, me, CURSOR, userOf));
  const mine = r.lineup.starters.find((s) => s.name === stillIn.name);
  assert.ok(!/voted out (a fellow|another) Traitor/.test(mine.why), `the why never says it: ${mine.why}`);
  assert.ok(mine.why.includes(label("missionStandout")), "what isn't secret is still said");
  // The episode's top scorers count them without it.
  const scorer = whileGuessed(() => episodesSeen(ref("active-roster"), state, me, CURSOR)).find((e) => e.number === CURSOR).scorers.find((s) => s.name === stillIn.name);
  const all = mine.points;
  assert.equal(scorer.points, S.roundPoints(all - S.ActiveRosterLogic.pointsFor(state, "turnedOnTraitor")), "a scorer's points leave the secret one out");
  // Once they've left, it's told.
  stillIn.status = "eliminated";
  stillIn.exitEpisodeId = five.id;
  const told = whileGuessed(() => revealIn(ref("active-roster"), state, me, CURSOR, userOf)).lineup.starters.find((s) => s.name === stillIn.name);
  // (In the rulebook's words for it, where the show's own list says "a fellow Traitor".)
  assert.match(told.why, /As a Traitor, voted out another Traitor at Round Table/, "told once they've left");
});

// 1153: their card said only "On your team", from the bench too, where it had cost nothing.
test("somebody of yours who went home: started or on your bench, and in which of your games", () => {
  const { onTeamWords } = jiti("../src/lib/game/out-words.ts");
  const night = (name, starts, since) => {
    const state = league("active-roster");
    const gone = state.castaways.find((c) => c.name === `Castaway ${CURSOR - 1}`);
    // (Whoever has them: what the show pays decides who the made-up season's people pick up.)
    const me = state.players.find((p) => gone.ownerIds.includes(p.id)).id;
    const was = ep(state, CURSOR).lineups[me].filter((id) => id !== gone.id);
    ep(state, CURSOR).lineups[me] = starts ? [gone.id, ...was].slice(0, 2) : was;
    if (since) since(gone);
    return revealIn({ ...ref("active-roster"), leagueId: name, name }, state, me, CURSOR, userOf);
  };
  const [bench, started] = [night("A", false), night("B", true)];
  assert.deepEqual(bench.out.map((o) => o.on), [[{ game: "A", bench: true }]]);
  assert.deepEqual(started.out.map((o) => o.on), [[{ game: "B" }]]);
  const both = revealAcross([bench, started]).out[0];
  assert.deepEqual(both.on, [{ game: "A", bench: true }, { game: "B" }]);
  // Off the team by the time it's read (a lineup picked afresh each episode, a place filled since): yours that night all the same.
  assert.deepEqual(night("C", true, (c) => (c.ownerIds = [])).out.map((o) => o.on), [[{ game: "C" }]]);
  // Each game has its own id for the same person, so a game is matched by their name: whichever game comes first.
  const own = { ...started, out: started.out.map((o) => ({ ...o, id: `b-${o.id}` })) };
  assert.deepEqual(revealAcross([{ ...own, out: own.out.map(({ mine, on, ...o }) => o) }, bench, own]).out[0].on, both.on);
  assert.deepEqual(onTeamWords(bench.out[0].on, false), ["On your bench, so it cost you nothing"]);
  assert.deepEqual(onTeamWords(both.on, true), ["On your team in B", "On your bench in A, so it cost you nothing there"]);
  assert.deepEqual(onTeamWords(undefined, true), ["On your team"], "a reveal kept from before it said");
  assert.deepEqual(onTeamWords(["A", "B", "C", "D"].map((game) => ({ game })), true), ["On your team in 4 of your games"]);
});
