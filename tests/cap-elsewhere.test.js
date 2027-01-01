// "Three people for $100. Change one each episode." everywhere but its own page: what it says is due (an empty place and nothing else), what Tonight draws of it, what its reveal says
// came back, and that nothing of a draft is ever said of it. Made-up seasons (tests/fixtures/cap-season.js). Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
globalThis.React = require("react");
const jiti = require("jiti")(__filename, { interopDefault: true, jsx: true, alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const S = require("../src/lib/game/state-logic.js");
const Bots = require("../src/lib/game/bot-logic.js");
const A = require("../src/lib/game/action-items.js");
const { openedMessages } = require("../src/lib/server/draft-pushes.js");
const { remindMessage } = require("../src/lib/server/remind-moves.js");
const { SPEC, madeUp, league, air } = require("./fixtures/cap-season.js");
const { gameView } = jiti("../src/lib/game/game-view.ts");
const { revealIn } = jiti("../src/lib/game/episode-view.ts");
const { factsIn } = jiti("../src/lib/game/reveal-facts.ts"), { cardOf } = jiti("../src/lib/game/reveal-cards.ts");
const { draftSoonOf } = jiti("../src/lib/game/draft-soon.ts");
const { nightGroups } = jiti("../src/new/show/strip-night.ts");
const { showWords } = jiti("../src/lib/game/show-words.ts");
const { asksWords } = jiti("../src/lib/game/first-night.ts");
const { PaidLogic: P, GhostLogic: Gh } = S;

const REF = { leagueId: "l", name: "Salary cap", gameType: "active-roster", gameName: "Salary cap", yourRole: "player" };
const view = (s, seen) => gameView(REF, s, "you", seen, (id) => id, undefined, { marks: new Map([["you", seen]]), watcher: false });
const due = (s, seen) => A.actionItems(s, "you", seen).map((m) => [m.kind, m.text]);
const act = (s, after, move) => { const r = P.act(s, "you", after, move); assert.ok(!r.error, r.error); return r.seat; };
/** One that's been, at your own pace, with Episode 1 watched and nobody picked. */
function begun(season, spec = SPEC()) {
  const s = league(season, spec, { people: ["you"] });
  for (let n = 1; n <= season.episodes; n++) air(s, season, n);
  Gh.paceAll(s, 1);
  Bots.paceTeams(s);
  Gh.moveTo(s, "you", 1);
  return s;
}
const watch = (s, n) => (Bots.catchUpTo(s, n), Gh.moveTo(s, "you", n));
/** Nobody home till `n`, when whoever's on your team goes, as many as `k`. */
function home(season, team, n, k) {
  for (const c of season.cast) c.out = null;
  for (const id of team.slice(0, k)) season.cast.find((c) => c.id === id).out = n;
  return season;
}

test("an empty place is due and nothing else is: a first team by how many are left to pick, whoever's gone by name, and never the change", () => {
  for (const k of [1, 2, 3]) {
    // (Who's on the team first, off a season where nobody goes; then the same team in one where they do.)
    const quiet = home(madeUp(4, { n: 14, episodes: 6 }), [], 3, 0), first = begun(quiet);
    const team = act(first, 1, { fill: true }).team.map((h) => h.id);
    const s = begun(home(madeUp(4, { n: 14, episodes: 6 }), team, 3, k));
    assert.deepEqual(due(s, 1), [["pickup", "Pick your three"]]);
    assert.equal(asksWords(s), "3 people for $100", "what it is, before anybody's scored: never a best three counting");
    act(s, 1, { buy: team[0] });
    assert.deepEqual(due(s, 1), [["pickup", "Pick 2 more"]]);
    act(s, 1, { buy: team[1] });
    act(s, 1, { buy: team[2] });
    assert.deepEqual(due(s, 1), []);
    watch(s, 2);
    assert.deepEqual(due(s, 2), [], "the change is an offer");
    // Halfway through one, and the phone's put away: they stay, so there's nothing to do.
    act(s, 2, { out: team[0] });
    assert.deepEqual(due(s, 2), []);
    act(s, 2, { back: 1 });
    watch(s, 3);
    const names = S.AsYouGoLogic.open(Gh.viewFor(s, "you", 3), "you", 3).lossIds.map((id) => s.castaways.find((c) => c.id === id).name);
    assert.equal(names.length, k);
    assert.deepEqual(due(s, 3), [["pickup", k === 3 ? "Fill your team up" : `Replace ${names.join(" and ")}`]]);
    // On Tonight: whoever's left on the team, and an empty place for each to pick.
    const [m] = A.actionItems(s, "you", 3);
    const rows = nightGroups({ play: [view(s, 3)], header: { show: { kind: "competition" } }, words: showWords(null, null) }, 4, new Set(), [{ leagueId: "l", ...m }]);
    assert.deepEqual(rows.map((g) => [g.kind, g.faces.length, g.open]), [["replace", 3 - k, k]]);
    // What its reveal says came back is what was paid for them, and for nobody else.
    const paid = new Map(P.at(s, "you", 3).gone.map((h) => [h.id, h.paid]));
    const r = revealIn(REF, s, "you", 3, () => null);
    const back = r.lineup.starters.filter((x) => x.back !== undefined);
    assert.deepEqual(back.map((x) => x.back).sort(), [...paid.values()].sort());
    assert.equal(r.lineup.all, true, "everybody counts, so nobody's only started");
    // And its card says so, once, under what the night came to; each of them when your column's opened.
    const sum = [...paid.values()].reduce((t, x) => t + x, 0), told = cardOf(factsIn({ full: s, me: "you", n: 3, part: r, late: new Map(), tells: () => true }), { episode: "Episode 3" });
    assert.ok(told.secret.endsWith(` went home: $${sum} back to you.`), told.secret);
    assert.deepEqual(told.cols[0].lines.flatMap((x) => x.why.match(/ · \$(\d+) back$/)?.[1] ?? []).map(Number).sort(), [...paid.values()].sort());
    act(s, 3, { fill: true });
    assert.deepEqual(due(s, 3), []);
  }
});

test("a first team on Tonight is its empty places, and a reminder says what to do and by when", () => {
  const s = begun(madeUp(7));
  const [m] = A.actionItems(s, "you", 1);
  const show = { play: [view(s, 1)], header: { show: { kind: "competition" } }, words: showWords(null, null) };
  assert.deepEqual(nightGroups(show, 2, new Set(), [{ leagueId: "l", ...m }]).map((g) => [g.faces.length, g.open, g.first, g.left]), [[0, 3, true, undefined]]);
  const at = new Date("2027-01-06T20:00:00-05:00"), now = new Date("2027-01-06T15:00:00-05:00");
  const said = remindMessage([{ ...m, leagueId: "l", leagueName: "Salary cap" }], { id: "s", label: "The show", tz: "America/New_York" }, { number: 2, airAt: at }, null, now);
  assert.equal(said.title, "Pick your three by 8 PM tonight");
  assert.match(said.next, /moves=replace&game=l/);
});

test("played live, there's no draft to lock in, start, wait for or be told of", () => {
  for (const from of [1, 2]) {
    const season = madeUp(11), s = league(season, SPEC({ from }), { people: ["you", "rose"] }), day = 864e5, now = Date.now();
    s.episodes.forEach((e, i) => (e.airsAt = new Date(now + (i * 7 + 2) * day).toISOString()));
    const says = (t) => A.actionItems(s, "you", null, { now: t }).map((x) => x.text);
    const quiet = () => assert.deepEqual([A.draftKindOf(s), draftSoonOf(s, ["you"]), A.runnerItems(s), openedMessages(s, { id: "l", name: "Salary cap", seasonId: "s" })], [null, null, [], []]);
    quiet();
    assert.deepEqual(says(now), from === 1 ? ["Pick your three"] : []);
    air(s, season, 1);
    quiet();
    // (Nobody picked, and it's begun: the app has.)
    assert.deepEqual(says(now + 4 * day), from === 1 ? [] : ["Pick your three"]);
  }
});
