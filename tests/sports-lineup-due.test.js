// The one due rule for a sport's lineup (lane 6 part 57; the main session, 2026-12-21: Home's hero said "All set for Wk 5" over a lineup
// with two empty slots): your moves (action-items.js: Home's hero, the strip, the league's rows) and the game's page (game-view.ts
// `lineupDue`) read what the reminder reads (src/lib/sports/lineup-due.js, tests/sports-lineup-remind.test.js), wherever the seat's mark
// is; a show's lineup stays as it was. Pure: no database. Run: node --test tests/sports-lineup-due.test.js
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const S = require("../src/lib/game/state-logic.js");
const { actionItems } = require("../src/lib/game/action-items.js");
const { lineupNeeds, dueNeeds } = require("../src/lib/sports/lineup-due.js");
const { defaultsFor, specContextOf, sportOf } = jiti("../src/lib/sports/index.ts");
const { lineupDueTitle, lineupDueLine } = jiti("../src/lib/sports/lineup-words.ts");

const H = 3_600_000;
const DAY = 24 * H;
const WK1 = Date.parse("2026-12-13T18:00:00Z");
const WK2 = WK1 + 7 * DAY;
const iso = (t) => new Date(t).toISOString();
const kinds = (needs) => needs.map((n) => n.kind);

/** Ann holds three and starts two; Week 1's game has been played with no results stored (how your moves read a state), Week 2's is to come. */
function league() {
  const s = S.defaultState();
  for (const name of ["Travis Kelce", "Jalen Hurts", "Josh Allen"]) S.addCastaway(s, name);
  s.players = [{ id: "ann", name: "Ann", color: "#000" }, { id: "bo", name: "Bo", color: "#111", automated: true }];
  S.updateSettings(s, "setupComplete", true);
  const spec = {
    spec: 1, span: { from: 1, to: null }, pool: { of: "cast", where: null }, get: { by: "draft", each: 3, order: "snake", own: "exclusive" },
    count: { start: 2 }, score: { by: "stats", points: defaultsFor("football").specs.season.spec.score.points }, rank: { by: "total" }, closes: "game",
  };
  assert.deepEqual(S.setGame(s, spec, { ctx: specContextOf(sportOf("football/nfl")) }), []);
  const ids = s.castaways.map((c) => c.id);
  s.castaways.forEach((c) => (c.ownerIds = ["ann"]));
  [WK1, WK2].forEach((at, i) => {
    S.ensureEpisodeNumber(s, i + 1, false);
    const e = s.episodes.find((x) => x.number === i + 1);
    e.airsAt = iso(at);
    e.gameStarts = { [`g${i + 1}`]: { at: iso(at), until: iso(at + 5 * H) } };
    e.holdingGames = Object.fromEntries(ids.map((id) => [id, [`g${i + 1}`]]));
  });
  const ep = (n) => s.episodes.find((x) => x.number === n);
  const set = (n, lineup, at) => assert.ok(S.ActiveRosterLogic.setLineup(s, ep(n).id, "ann", lineup, at));
  const [kelce, hurts, allen] = ids;
  set(1, [hurts, allen], WK1 - DAY);
  return { s, ep, set, kelce, hurts, allen };
}

test("a week past its games is over even with no results stored, and the open week is due", () => {
  const { s, set, hurts } = league();
  const now = WK2 - H;
  assert.equal(S.currentEpisode(s).number, 1, "the engine's current week waits for results this read hasn't got: what Home went by");
  assert.deepEqual(actionItems(s, "ann", 0, { now }), [], "a full lineup carried in from Week 1 is set");
  set(2, [hurts], now - DAY);
  const items = actionItems(s, "ann", 0, { now });
  assert.equal(items.length, 1);
  assert.equal(items[0].kind, "lineup");
  assert.equal(items[0].episode, 2);
  assert.equal(items[0].text, "Set your episode 2 lineup (1 empty slot)");
  assert.equal(items[0].deadline, iso(WK2));
  assert.deepEqual(items[0].needs, lineupNeeds(s, "ann", now).needs, "the reminder's own answer");
});

test("a seat held behind at its own pace is told the open week too (rule 2)", () => {
  const { s, set, hurts, allen } = league();
  const now = WK2 - H;
  s.settings.ownPace = true;
  s.players[0].lateJoin = { startEpisode: 1, catchingUp: true, seenThrough: 0 };
  assert.equal(S.GhostLogic.isCatchingUp(s, "ann"), true);
  assert.deepEqual(actionItems(s, "ann", 0, { now }), [], "a full lineup carried in: nothing");
  set(2, [hurts], now - DAY);
  const [short] = actionItems(s, "ann", 0, { now });
  assert.equal(short.episode, 2);
  assert.deepEqual(kinds(short.needs), ["empty"]);
  // Who's ruled out this week is roster news, never a result.
  set(2, [hurts, allen], now - DAY + H);
  s.castInjuries = { [allen]: { code: "O", status: "Out", date: null } };
  const [out] = actionItems(s, "ann", 0, { now });
  assert.equal(out.text, "Fix your episode 2 lineup (1 to fix)");
  assert.equal(lineupDueTitle(out.needs, "Week 2"), "Fix your Week 2 lineup");
});

test("a show's lineup at your own pace stays the week you're on, with no needs of a sport's", () => {
  const s = S.defaultState();
  for (const name of ["Ana", "Ben", "Cal", "Dee"]) S.addCastaway(s, name);
  s.players = [{ id: "ann", name: "Ann", color: "#000", lateJoin: { startEpisode: 1, catchingUp: true, seenThrough: 1 } }];
  S.updateSettings(s, "leagueTypeId", "active-roster");
  S.updateSettings(s, "setupComplete", true);
  s.settings.ownPace = true;
  s.castaways.forEach((c) => (c.ownerIds = ["ann"]));
  for (const n of [1, 2, 3, 4]) S.ensureEpisodeNumber(s, n, false);
  for (const e of s.episodes) e.airsAt = iso(WK1 + (e.number - 3) * 7 * DAY);
  s.episodes[0].scoringEvents = s.castaways.map((c) => ({ id: `s${c.id}`, type: "individualImmunity", castawayId: c.id }));
  const items = actionItems(s, "ann", 1, { now: WK1 - H });
  assert.equal(items.length, 1);
  assert.equal(items[0].episode, 2, "the week after her mark, though Episode 3 is next on the calendar");
  assert.equal(items[0].needs, undefined);
  assert.equal(items[0].deadline, null, "it waits for her");
});

test("empty slots only as many as the bench could still fill", () => {
  const { s, ep, set, kelce, hurts, allen } = league();
  set(2, [hurts], WK2 - DAY);
  s.castaways.forEach((c) => { if (c.id === kelce || c.id === allen) c.ownerIds = []; });
  assert.deepEqual(lineupNeeds(s, "ann", WK2 - H).needs, [], "nobody left to start isn't a move");
  // The bench's games are on already: none of them can go in.
  const x = league();
  x.ep(2).gameStarts.late = { at: iso(WK2 + 3 * H), until: iso(WK2 + 8 * H) };
  x.ep(2).holdingGames[x.hurts] = ["late"];
  x.set(2, [x.hurts], WK2 - DAY);
  assert.deepEqual(kinds(lineupNeeds(x.s, "ann", WK2 - H).needs), ["empty"]);
  assert.deepEqual(lineupNeeds(x.s, "ann", WK2 + H).needs, []);
  assert.ok(ep);
});

test("a player's roster news on the lineup sheet (lane 6 part 58): out as the page's words say it, may not play apart", () => {
  const { hurtWord } = jiti("../src/lib/sports/lineup-words.ts");
  for (const c of ["O", "IR", "PUP", "IL10"]) assert.deepEqual(hurtWord(c), { word: "Out", out: true }, c);
  assert.deepEqual(hurtWord("SUSP"), { word: "Suspended", out: true });
  assert.deepEqual([hurtWord("Q"), hurtWord("D").word, hurtWord("DTD").word], [{ word: "Questionable", out: false }, "Doubtful", "Day to day"]);
  assert.deepEqual([hurtWord(undefined), hurtWord("A")], [null, null]);
});

test("a week whose games aren't listed yet: due with no lock to say, and no reminder", () => {
  const { s } = league();
  for (const e of s.episodes) for (const k of ["gameStarts", "holdingGames", "airsAt", "lineups", "lineupsAt"]) delete e[k];
  const now = WK1 - 20 * DAY;
  const { needs } = lineupNeeds(s, "ann", now);
  assert.deepEqual(needs, [{ kind: "unset", id: "unset", lock: null }]);
  assert.deepEqual(dueNeeds(needs, now, 90 * 60_000), []);
  assert.equal(lineupDueLine(needs, String), "Nobody in it yet");
  const [it] = actionItems(s, "ann", null, { now });
  assert.equal(it.deadline, null);
  assert.equal(it.text, "Set your episode 1 lineup (2 empty slots)");
});

test("no team yet (before the draft): no lineup to set", () => {
  const { s } = league();
  s.castaways.forEach((c) => (c.ownerIds = []));
  assert.equal(lineupNeeds(s, "ann", WK2 - H), null);
});

test("the words: what to do, then why and its lock", () => {
  const when = (ms) => (ms === WK1 ? "Sun 1:00 PM" : "Sun 4:25 PM");
  const slot = (i, label = null) => ({ kind: "empty", id: `empty-${i}`, slot: label, lock: WK1 });
  const kelce = { kind: "bye", id: "bye-k", castawayId: "k", name: "Travis Kelce", last: "Kelce", lock: WK1 };
  const allen = { kind: "out", id: "out-a", castawayId: "a", name: "Josh Allen", last: null, code: "O", lock: WK1 + 3 * H };
  assert.equal(lineupDueTitle([slot(1), slot(2)], "Week 5"), "Set your Week 5 lineup");
  assert.equal(lineupDueLine([slot(1), slot(2)], when), "2 empty slots · locks Sun 1:00 PM");
  assert.equal(lineupDueLine([slot(1, "RB")], when), "1 empty RB slot · locks Sun 1:00 PM");
  assert.equal(lineupDueTitle([kelce], "Week 5"), "Fix your Week 5 lineup");
  assert.equal(lineupDueLine([kelce, allen], when), "Kelce on a bye, Allen out · first locks Sun 1:00 PM");
  assert.equal(lineupDueLine([kelce, allen, slot(1), slot(2)], when), "4 slots need you · first locks Sun 1:00 PM");
});

test("the game's page: a seat held behind has the open week's needs, and that week's lineup to set", () => {
  const { gameView } = jiti("../src/lib/game/game-view.ts");
  const { yourMove } = jiti("../src/new/show/your-move.ts");
  const { s, ep, set, hurts } = league();
  s.settings.lockAtAir = true;
  ep(1).statLines = { [hurts]: { passingYards: 250 } };
  set(2, [hurts], WK2 - DAY);
  const realNow = Date.now;
  Date.now = () => WK2 - H;
  try {
    const ref = { leagueId: "L", name: "Season league", gameType: "active-roster" };
    const g = gameView(ref, s, "ann", 0, () => null);
    assert.equal(g.lineup.episode, 1, "her page is the week she's on");
    assert.equal(g.lineup.locked, true);
    assert.equal(g.ahead.episode, 2);
    assert.equal(g.lineupDue.episode, 2);
    const m = yourMove(g, { seasonId: "x", episode: "Week", sport: "football/nfl", when: () => "Sun 1:00 PM" });
    assert.equal(m.due, true);
    assert.equal(`${m.title} / ${m.line}`, "Set your Week 2 lineup / 1 empty slot · locks Sun 1:00 PM");
    const ahead = gameView(ref, s, "ann", 0, () => null, undefined, { marks: new Map(), watcher: false, aheadBlind: true });
    assert.equal(ahead.lineup.episode, 2);
    assert.deepEqual(ahead.lineup.starters, [hurts]);
    assert.ok(!ahead.lineup.blind, "a sport's is the lineup as it stands");
    assert.equal(ahead.cast.find((c) => c.id === hurts).points, 0, "her points stay at her mark: Week 1's aren't shown");
  } finally {
    Date.now = realNow;
  }
});
