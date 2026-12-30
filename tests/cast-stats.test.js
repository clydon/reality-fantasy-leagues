// The new design's cast stats (src/lib/game/cast-stats.ts, docs/PLAN-new-design.md step 3): a season's accepted
// results applied to an empty league (seasonFacts) count the same as the league they came from, a range counts only
// its episodes, nothing past where you are is counted, and a secret role stays secret on a show that keeps its viewers
// guessing: no groups named for it, no role and no result that gives one away for anyone still in. Where they know (the
// Traitors), what a role did is said like anything else. Runs on made-up seasons, so no
// database is needed. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { buildDemoState } = jiti("../src/lib/game/demo-season-builder.ts");
const { castawayEventStats } = jiti("../src/lib/game/active-roster-rows.ts");
const { castStats, seasonFacts, secretEvents, secretHolding } = jiti("../src/lib/game/cast-stats.ts");
const { rulebookFor } = require("../src/lib/game/formats/blocks/index.js");
const { formatFor, formatForRulebook } = require("../src/lib/game/formats/index.js");
const { compileRulebook } = jiti("../src/lib/game/formats/rulebook-compile.js");
const S = require("../src/lib/game/state-logic.js");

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

const EPISODES = 12;
const CURSOR = 5;
const TRIBES = ["Toka", "Savu", "Dina"];
const data = {
  id: "test", showId: "survivor", showName: "Test", seasonName: "Test", episodeCount: EPISODES,
  players: ["ann", "bo"].map((key) => ({ key, name: key, color: "#000" })),
  groups: TRIBES.map((name) => ({ key: name.toLowerCase(), name, color: "#123456" })),
  castaways: Array.from({ length: 18 }, (_, i) => ({
    key: `k${i}`, name: `Castaway ${i}`, placement: i + 1, groupKey: TRIBES[i % 3].toLowerCase(),
    exitEpisode: Math.min(i + 1, EPISODES), exitMethod: i === 17 ? "Sole Survivor" : "Voted Out",
  })),
};
const survivor = rulebookFor("survivor", formatFor("survivor").data);
let n = 0;
const row = (episode, kind, name, method = "", eventType = "") => ({
  id: `d${++n}`, episode_number: episode, post_merge: false, kind, castaway_name: name, method, event_type: eventType,
  jury_votes: null, units: null, applied: null, decided_at: new Date(0),
});

/** A Weekly Lineup league through episode 5, and the season's accepted results and cast as an admin would leave them. */
function season() {
  const league = S.migrateLeagueState(JSON.parse(JSON.stringify(buildDemoState(data, "active-roster", CURSOR))));
  const name = new Map(league.castaways.map((c) => [c.id, c.name]));
  const decisions = league.episodes.flatMap((ep) => [
    ...ep.events.map((e) => row(ep.number, "elimination", name.get(e.castawayId), e.method)),
    ...ep.scoringEvents.map((e) => row(ep.number, "event", name.get(e.castawayId), "", e.type)),
  ]);
  const cast = data.castaways.map((c, i) => ({ id: `sc${i}`, name: c.name, tribeName: TRIBES[i % 3], photoUrl: null }));
  return { league, decisions, cast };
}

test("a season's accepted results count as the league they came from: events, points, who's out", () => {
  const { league, decisions, cast } = season();
  const facts = seasonFacts({ settings: { eventPoints: league.settings.eventPoints, ownershipMode: league.settings.ownershipMode }, cast, withTribes: true, decisions, seen: CURSOR });
  const stats = castStats(facts, { seen: CURSOR, book: survivor });
  assert.equal(stats.through, CURSOR);
  assert.deepEqual([stats.from, stats.to], [1, CURSOR]);
  assert.equal(stats.stats[0].key, "points");
  assert.ok(stats.stats.some((s) => s.name === "Voted with the majority"), "named from the rulebook");
  // Asked as a number but scored once (2nd from a finishing place, votes cancelled by an idol): counted in times.
  const once = stats.stats.filter((s) => ["challengeRunnerUp", "challengeThird", "votesNegated"].includes(s.key));
  assert.ok(once.length, "the demo has some");
  for (const s of once) assert.equal(s.unit, "times", s.key);
  // The castaway sheet's bands (moment-bands.ts): each stat's rulebook points for one, and the rulebook's typical moment.
  assert.ok(stats.stats.filter((s) => s.key !== "points").every((s) => typeof s.points === "number"), "every stat has its points");
  assert.ok(stats.typical > 0, "the rulebook has a typical moment");
  assert.deepEqual(stats.groups.map((g) => g.name), TRIBES);
  for (const c of league.castaways) {
    const mine = stats.cast.find((x) => x.name === c.name);
    assert.equal(mine.points, castawayEventStats(league, c.id).total, `${c.name}'s points`);
    const exit = c.status === "eliminated" ? league.episodes.find((e) => e.id === c.exitEpisodeId).number : null;
    assert.equal(mine.out, exit, `${c.name} out`);
    const counted = {};
    for (const ep of league.episodes) for (const e of ep.scoringEvents) if (e.castawayId === c.id) counted[e.type] = (counted[e.type] || 0) + 1;
    assert.deepEqual(mine.counts, counted, `${c.name}'s counts`);
  }
});

test("a range counts only its episodes, and is clamped to what's counted", () => {
  const { decisions, cast } = season();
  const facts = seasonFacts({ settings: {}, cast, withTribes: true, decisions, seen: CURSOR });
  const all = castStats(facts, { seen: CURSOR, book: survivor });
  const part = castStats(facts, { seen: CURSOR, book: survivor, from: "2", to: "3" });
  assert.deepEqual([part.from, part.to], [2, 3]);
  for (const c of part.cast) {
    assert.equal(c.perEp.length, 2);
    assert.ok(c.events.every(([ep]) => ep === 2 || ep === 3));
    const whole = all.cast.find((x) => x.name === c.name);
    assert.equal(c.points, S.roundPoints((whole.perEp[1] ?? 0) + (whole.perEp[2] ?? 0)));
  }
  assert.deepEqual([castStats(facts, { seen: CURSOR, book: survivor, from: 0, to: 99 }).from, castStats(facts, { seen: CURSOR, book: survivor, from: null, to: null }).to], [1, CURSOR]);
});

test("nothing past where you are: on 3 of 5, episodes 4 and 5 aren't counted; on 0, nothing is", () => {
  const { decisions, cast } = season();
  const three = castStats(seasonFacts({ settings: {}, cast, withTribes: true, decisions, seen: 3 }), { seen: 3, book: survivor, to: 5 });
  assert.equal(three.through, 3);
  assert.equal(three.to, 3);
  assert.ok(three.cast.every((c) => (c.out === null || c.out <= 3) && c.events.every(([ep]) => ep <= 3)));
  const none = castStats(seasonFacts({ settings: {}, cast, withTribes: true, decisions, seen: 0 }), { seen: 0, book: survivor });
  assert.equal(none.through, 0);
  assert.ok(none.cast.every((c) => !Object.keys(c.counts).length && c.out === null && c.perEp.length === 0));
});

test("a vote against one of your own side is as secret as one against the other's, on a rulebook nobody hand-wrote", () => {
  const { compileRulebook } = require("../src/lib/game/formats/rulebook-compile.js");
  const { formatForRulebook } = require("../src/lib/game/formats/index.js");
  const { BUILT_IN_BLOCKS } = require("../src/lib/game/formats/blocks/index.js");
  const blocks = JSON.parse(JSON.stringify(BUILT_IN_BLOCKS.traitors.blocks));
  for (const s of blocks.segments) delete s.momentsOff;
  assert.equal(secretEvents(formatForRulebook(compileRulebook(blocks).data), { blocks, aliases: null }).size, 0, "nothing, where viewers know who they are");
  blocks.twists.find((t) => t.type === "secretRole").viewersGuess = true;
  const { data } = compileRulebook(blocks);
  assert.equal(data.roles.viewersGuess, true);
  const secret = secretEvents(formatForRulebook(data), { blocks, aliases: null });
  for (const kind of ["Caught", "Spotted", "Fooled", "Wrong", "Turned"]) assert.ok(secret.has(`traitors${kind}AtRoundTable`), kind);
  // Who voted with whom is what everybody saw.
  for (const id of ["roundTableVotedWithMajority", "roundTableVotedAgainstMajority", "roundTableZeroVotes"]) assert.ok(!secret.has(id), id);
});

test("a role viewers guess at: the faction is never a group, and nobody still in has a role or a result that gives one away; where they know, its results are said", () => {
  assert.equal(secretEvents(formatFor("traitors"), rulebookFor("traitors", formatFor("traitors").data)).size, 0);
  const traitors = guessed(formatFor("traitors"));
  const book = rulebookFor("traitors", traitors.data);
  const secret = secretEvents(traitors, book);
  for (const id of ["turnedOnTraitor", "votedOutTraitor", "recruited", "wonAsTraitor", "shieldSavedThem", "consideredForMurder", "banishedAsTraitor"]) assert.ok(secret.has(id), `${id} is secret`);
  for (const id of ["shieldWon", "zeroVotes", "survivedRoundTable", "missionStandout"]) assert.ok(!secret.has(id), `${id} isn't`);
  assert.equal(secretEvents(formatFor("survivor"), survivor).size, 0);

  const people = ["Ada Moss", "Bea Lund", "Hana Kim", "Ivo Petrov"];
  const cast = people.map((name, i) => ({ id: `t${i}`, name, tribeName: /Hana|Ivo/.test(name) ? "Traitor" : "Faithful", photoUrl: null }));
  const decisions = [
    row(1, "role", "Hana Kim", "Traitor"), row(1, "role", "Ivo Petrov", "Traitor"), row(1, "elimination", "Bea Lund", "Murdered"),
    row(1, "event", "Ada Moss", "", "zeroVotes"), row(2, "elimination", "Ivo Petrov", "Banished"), row(2, "event", "Hana Kim", "", "turnedOnTraitor"),
    row(2, "event", "Ivo Petrov", "", "turnedOnTraitor"),
  ];
  const read = () => castStats(seasonFacts({ settings: { showFormat: "traitors" }, cast, withTribes: true, decisions, seen: 2 }), { seen: 2, book });
  const said = read();
  assert.equal(said.cast.find((c) => c.name === "Hana Kim").counts.turnedOnTraitor, 1, "said at once, where viewers know");
  assert.deepEqual(said.groups, [], "still never a group");
  const stats = whileGuessed(read);
  const by = (name) => stats.cast.find((c) => c.name === name);
  assert.deepEqual(stats.groups, []);
  assert.ok(stats.roles);
  assert.ok(stats.cast.every((c) => c.group === null && c.start === null), "no faction as a group");
  assert.equal(by("Hana Kim").role, null);
  assert.deepEqual(by("Hana Kim").counts, {});
  assert.ok(!JSON.stringify(stats.cast.filter((c) => c.out === null)).includes("Traitor"));
  assert.equal(by("Ivo Petrov").role, "Traitor");
  assert.equal(by("Ivo Petrov").counts.turnedOnTraitor, 1, "told once they've left");
  assert.equal(by("Bea Lund").role, "Faithful");
  // How each went, for a question about it (its track record counts these: 1134), and nothing for whoever's in.
  assert.deepEqual(stats.cast.map((c) => (c.ways ?? []).map(([ep, how]) => `${ep} ${how}`)), [[], ["1 murdered"], [], ["2 banishedAsTraitor"]]);
  assert.ok(stats.stats.some((s) => s.key === "turnedOnTraitor"), "a stat once someone who's left has it");
});

// Production's own Traitors rulebook (2026-12-21): a research-made one, whose moments name the deed and never the role.
test("a deed only the secret role does is as secret as its name: a murder, an offer to join, a secret mission", () => {
  const custom = (id, label, during) => ({ id, label, ...(during ? { during } : {}), counted: "yesNo", answeredBy: "research", reliability: "reliable" });
  const { blocks } = rulebookFor("traitors", formatFor("traitors").data);
  const made = {
    ...blocks,
    twists: [
      { id: "sides", type: "secretRole", name: "Traitors and Faithful", summary: "", roles: ["Traitor", "Faithful"], revealed: "whenTheyLeave", canSwitch: "recruited", viewersGuess: true },
      { id: "shields", type: "advantage", name: "Shields", summary: "", oneIsCalled: "a Shield", gotBy: "wonAt", wonAt: "mission", does: ["keepsSafe"], lasts: "oneEpisode" },
      { id: "offer", type: "advantage", name: "Recruitment", summary: "", oneIsCalled: "an offer", gotBy: "chosenByShow", does: ["hurtsSomeone"], lasts: "oneUse" },
    ],
    customMoments: [
      custom("inPlainSight", "Committed a murder in plain sight", { segment: "murder" }),
      custom("poisoned", "Poured the poison", { segment: "murder" }),
      custom("stopped", "Shield prevented a Murder", { twist: "shields" }),
      custom("undercover", "Undertook a secret mission"),
      custom("standout", "Credited with a standout contribution to a Mission", { segment: "mission" }),
      custom("accused", "Accused at the Round Table and survived", { segment: "roundTable" }),
    ],
    points: {}, momentNotes: {},
  };
  const { data } = compileRulebook(made, { reader: "research" });
  const format = formatForRulebook(data, "research");
  const book = { blocks: made, aliases: { events: {}, exits: {} } };
  const secret = secretEvents(format, book);
  for (const id of ["inPlainSight", "poisoned", "stopped", "undercover", "murderTargetedSurvived", "shieldsSavedBy", "offerGot", "offerPlayed", "offerUsedAgainst"]) assert.ok(secret.has(id), `${id} is secret`);
  for (const id of ["standout", "accused", "missionWon", "roundTableZeroVotes", "roundTableSurvivedVotes", "shieldsGot", "murdered", "leftTheGame", "winner"]) assert.ok(!secret.has(id), `${id} isn't`);
  // A game's own copy has the format and not the rulebook (episode-view.ts): the names alone still tell.
  const bare = secretEvents(format, null);
  for (const id of ["inPlainSight", "stopped", "undercover", "murderTargetedSurvived", "shieldsSavedBy"]) assert.ok(bare.has(id), `${id} is secret without the rulebook`);
  for (const id of ["standout", "accused", "roundTableZeroVotes", "shieldsGot", "murdered"]) assert.ok(!bare.has(id), `${id} isn't, without the rulebook`);

  // What was held says it too: the offer, never a shield.
  for (const b of [book, null]) {
    const tells = secretHolding(format, b);
    assert.ok(tells("offer:played:recruitment") && tells("recruitment:given:recruitment"));
    assert.ok(!tells("shields:won:shields"));
  }
  assert.ok(!secretHolding(formatFor("survivor"), survivor)("idol:found:hidden-immunity-idol"));

  // Somebody still in: counted nowhere, in no stat, no points. Once they've left: told.
  const cast = ["Ada Moss", "Bea Lund"].map((name, i) => ({ id: `t${i}`, name, tribeName: null, photoUrl: null }));
  const decisions = [row(1, "event", "Ada Moss", "", "inPlainSight"), row(1, "event", "Ada Moss", "", "standout"), row(1, "event", "Bea Lund", "", "undercover"), row(2, "elimination", "Bea Lund", "Banished")];
  const at = (seen) => castStats(seasonFacts({ settings: { rulebook: { data, reader: "research" } }, cast, withTribes: false, decisions, seen }), { seen, book });
  assert.deepEqual(at(1).stats.map((s) => s.key), ["points", "standout"]);
  const now = at(2);
  assert.deepEqual(now.cast.map((c) => c.counts), [{ standout: 1 }, { undercover: 1 }]);
  assert.ok(!JSON.stringify(now.cast[0]).includes("inPlainSight"));
});

// Production's couch on The Traitors (2026-12-21): the game's own views named what the stats held back.
test("a game's views name no moment that tells a still-in castaway's secret role, and count its points all the same", () => {
  const { gameView } = jiti("../src/lib/game/game-view.ts");
  const { factsOf } = jiti("../src/lib/game/waiver-view.ts");
  const { teamSeasonOf } = jiti("../src/lib/game/team-season.ts");
  const names = ["Ada Moss", "Bea Lund", "Cy Vale", "Dee Orr", "Eli Poe", "Fay Kim", "Gus Lee", "Hal Ito", "Ivy Fox", "Jo Day", "Kit Roe", "Lou Ash"];
  const traitors = {
    id: "t", showId: "traitors", showName: "Test", seasonName: "Test", episodeCount: EPISODES, scoringEvents: [],
    players: data.players, castaways: names.map((name, i) => ({ key: `c${i}`, name, placement: i + 1, exitEpisode: i + 1, exitMethod: "Banished" })),
  };
  const state = S.migrateLeagueState(JSON.parse(JSON.stringify(buildDemoState(traitors, "active-roster", 5))));
  const me = state.players[0].id;
  const ep = state.episodes.find((e) => e.number === 3);
  // Someone of yours who goes home in Ep 5: still in at 3, gone at 5.
  const eli = state.castaways.find((c) => c.name === "Eli Poe");
  ep.lineups[me] = [eli.id, ...(ep.lineups[me] ?? []).filter((id) => id !== eli.id)].slice(0, 3);
  for (const [i, type] of ["onMurderShortlist", "declinedRecruitment", "accusedAtRoundTable"].entries()) ep.scoringEvents.push({ id: `s${i}`, type, castawayId: eli.id });
  const game = { leagueId: "g", name: "g", gameType: "active-roster", gameName: "Weekly Lineup", yourRole: "member" };
  const secret = /murder|recruit|traitor/i;
  const read = (seen) => {
    const g = gameView(game, state, me, seen, () => null);
    const cw = g.castWeeks;
    const i = cw.episodes.indexOf(3);
    return {
      points: cw.points[eli.id][i],
      sum: (cw.moments.of[eli.id]?.[i] ?? []).reduce((t, m) => t + m[1], 0),
      moments: (cw.moments.of[eli.id]?.[i] ?? []).map(([l]) => cw.moments.keys[l]),
      labels: cw.moments.labels,
      line: g.table.find((r) => r.you).weeks.find((w) => w.episode === 3).started.find((s) => s.id === eli.id),
      season: teamSeasonOf(g.table, me).find((x) => x.id === eli.id),
      tag: factsOf(S.GhostLogic.viewFor(state, me, seen))("Eli Poe").tag,
    };
  };
  // Where viewers know who the Traitors are, the night says what it was for.
  const known = read(3);
  assert.deepEqual([...known.moments].sort(), ["accusedAtRoundTable", "declinedRecruitment", "onMurderShortlist"]);
  assert.ok(!known.line.why.includes("Told once they've left") && known.line.why.some((w) => secret.test(w)));
  const still = whileGuessed(() => read(3));
  // Its points as one line that names nothing, so the week adds up ("+6" beside "Nothing recorded" would be false).
  assert.deepEqual([...still.moments].sort(), ["accusedAtRoundTable", "toldLater"]);
  assert.ok(still.line.why.includes("Told once they've left"), still.line.why.join());
  assert.equal(still.sum, still.points, "the week's lines add up to its points");
  assert.ok(!still.labels.some((l) => secret.test(l)), still.labels.join());
  assert.equal(still.line.why.length, still.line.whyPts.length);
  for (const said of [...still.line.why, still.season.why?.label ?? "", still.tag ?? ""]) assert.ok(!secret.test(said), said);
  const gone = read(5);
  assert.deepEqual([...gone.moments].sort(), ["accusedAtRoundTable", "declinedRecruitment", "onMurderShortlist"]);
  assert.ok(gone.line.why.some((w) => secret.test(w)) && gone.line.why.length === gone.line.whyPts.length);
  assert.ok(secret.test(gone.tag), gone.tag);
  assert.equal(still.points, gone.points, "the points are the game's either way");
  assert.equal(still.line.points, gone.line.points);
});

test("what somebody was is told from the night they left, as it was known that night, and never before", () => {
  const { outsOf } = jiti("../src/lib/game/episode-view.ts");
  const { wasA } = jiti("../src/lib/game/finished.ts");
  const book = rulebookFor("traitors", formatFor("traitors").data);
  const names = ["Ann", "Bo", "Cy", "Di", "Ed"];
  const cast = names.map((name, i) => ({ id: `c${i}`, name, tribeName: null, photoUrl: null }));
  const decisions = [
    row(1, "role", "Bo", "Traitor"),
    row(2, "elimination", "Ann", "Murdered"),
    row(4, "elimination", "Bo", "Banished at the Round Table"),
    // Recruited on the night somebody else went, and out two weeks on.
    row(4, "role", "Cy", "Recruited Traitor"),
    row(6, "elimination", "Cy", "Banished at the Round Table"),
    // Said of somebody long gone, afterwards.
    row(7, "role", "Ann", "Traitor"),
    row(7, "elimination", "Di", "Murdered"),
  ];
  const at = (seen) => {
    const state = seasonFacts({ settings: { showFormat: "traitors" }, cast, withTribes: false, decisions, seen });
    const stats = castStats(state, { seen, book });
    const page = (n) => { const ep = state.episodes.find((e) => e.number === n); return ep ? outsOf(state, ep).map((c) => [c.name, c.role]) : []; };
    return { was: Object.fromEntries(stats.cast.map((c) => [c.name, c.role])), page };
  };
  // Seen as far as 3: Ann has left, and what she was is told; Bo, a Traitor since the first night, is still in it and nothing's said.
  assert.deepEqual(at(3).was, { Ann: "Faithful", Bo: null, Cy: null, Di: null, Ed: null });
  // As far as 4: Bo's is told. Cy was made one that night, and isn't given away.
  assert.deepEqual(at(4).was, { Ann: "Faithful", Bo: "Traitor", Cy: null, Di: null, Ed: null });
  // As far as 7: each as they left. What was said of Ann three weeks later doesn't change the night she went.
  assert.deepEqual(at(7).was, { Ann: "Faithful", Bo: "Traitor", Cy: "Traitor", Di: "Faithful", Ed: null });
  assert.deepEqual([at(7).page(2), at(7).page(4)], [[["Ann", "Faithful"]], [["Bo", "Traitor"]]]);
  assert.deepEqual(at(2).page(2), [["Ann", "Faithful"]], "an episode reads the same however far you've watched");
  // Beside how they left, once: "Banished as a Faithful" has said it.
  assert.deepEqual([wasA("Traitor", "Banished at the Round Table"), wasA("Faithful", "Banished as a Faithful"), wasA("Innocent", "Murdered"), wasA(null, "Murdered")], ["a Traitor", null, "an Innocent", null]);
  // No role recorded by then: nothing's known, so nobody's called a Faithful.
  const blank = seasonFacts({ settings: { showFormat: "traitors" }, cast, withTribes: false, decisions: decisions.filter((d) => d.kind !== "role"), seen: 4 });
  assert.deepEqual(castStats(blank, { seen: 4, book }).cast.map((c) => c.role), [null, null, null, null, null]);
});

test("a show that tells nobody's role till its finale keeps it till somebody's won", () => {
  const blocks = {
    schema: 1, kind: "competition", cast: { unit: "people", singular: "player", plural: "players", groups: null },
    season: { phases: [{ id: "all", name: "The game", starts: { type: "episode", n: 1 } }], finale: { decidedBy: "lastStanding" } },
    segments: [{ id: "quiz", name: "The Quiz", decidedBy: "result", decides: "winner", takesPart: "everyone", onTheLine: "goingHome", often: "everyEpisode" }],
    waysOut: [{ id: "executed", name: "Executed", means: "out", cause: { segment: "quiz" } }, { id: "runnerUp", name: "Runner-up", means: "finalist" }, { id: "won", name: "Won the pot", means: "winner" }],
    twists: [{ id: "mole", type: "secretRole", name: "The Mole", roles: ["Mole", "Innocent"], revealed: "atFinale", canSwitch: "never" }],
  };
  const { data: mole, problems } = compileRulebook(blocks, { id: "the-mole" });
  assert.deepEqual(problems, []);
  const cast = ["Ann", "Bo", "Cy"].map((name, i) => ({ id: `m${i}`, name, tribeName: null, photoUrl: null }));
  const decisions = [row(1, "role", "Bo", "Mole"), row(3, "elimination", "Ann", "Executed"), row(8, "elimination", "Bo", "Runner-up"), row(8, "elimination", "Cy", "Won the pot")];
  const was = (seen) => castStats(seasonFacts({ settings: { showFormat: "the-mole", leagueRulesetData: mole }, cast, withTribes: false, decisions, seen }), { seen, book: { blocks, aliases: null } }).cast.map((c) => c.role);
  assert.deepEqual(was(3), [null, null, null]);
  assert.deepEqual(was(8), ["Innocent", "Mole", "Innocent"]);
});
