// What a sport's games say is due (docs/PLAN-games-due.md): the league's one move, the one push over several games of picks, and a pick that can't be
// made yet. The whole of it, on a season, is scripts/dev-test/due-check-sports.js. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { leagueMove } = jiti("../src/lib/sports/league-move.ts");
const { picksWaitPush } = jiti("../src/lib/sports/game-push.ts");
const { summaryOf } = jiti("../src/lib/server/answers.ts");
const { lockTime } = jiti("../src/new/clock.ts");

test("the league's move is the soonest to lock, and says when; a draft waiting on you is before any clock", () => {
  const mon = "2026-11-10T01:15:00Z", sun = "2026-11-08T14:30:00Z";
  const pick = { kind: "questions", text: "Finish your picks (1 to go)", leagueName: "Pick'em · Week 9", deadline: mon };
  const total = { kind: "questions", text: "Make your picks (14 games)", leagueName: "Over/under · Week 9", deadline: sun };
  const draft = { kind: "draftTurn", text: "It's your turn to draft", leagueName: "Draft night" };
  assert.equal(leagueMove([]), null);
  const said = (...a) => (({ title, line }) => [title, line])(leagueMove(...a));
  assert.deepEqual(said([pick, total]), ["Make your 14 picks", `Over/under · Week 9 · by ${lockTime(Date.parse(sun))} · then 1 more`]);
  assert.deepEqual(said([pick, total, draft]), ["Make your draft pick", "Draft night · then 2 more"]);
  // A turn in a draft has no time of its own: its game's, and its game as the page names it.
  assert.deepEqual(said([pick, draft], { next: (m) => (m === draft ? sun : null), name: (m) => (m === draft ? "A draft · Texans at Eagles" : m.leagueName) }), ["Make your draft pick", `A draft · Texans at Eagles · by ${lockTime(Date.parse(sun))} · then 1 more`]);
  // One question is what you do about it, never the question and a bare number (answers.ts writes what it's worth after it).
  assert.equal(leagueMove([{ text: "Who wins? · +1", leagueName: "Pick'em", deadline: sun }]).title, "Pick who wins");
  // A lineup is said without the episode a show would name; any other count goes under the move.
  assert.equal(leagueMove([{ text: "Fix your episode 10 lineup (2 to fix)", leagueName: "Season league", deadline: sun }]).title, "Fix your lineup");
  assert.deepEqual(said([{ text: "Fill in your sheet (1 question)", leagueName: "Props" }]), ["Fill in your sheet", "Props · 1 question"]);
});

test("picks waiting in several games are one push", () => {
  const x = { lock: new Date("2026-11-06T01:15:00Z"), now: new Date("2026-11-06T00:15:00Z"), tz: "America/New_York" };
  assert.deepEqual(picksWaitPush({ ...x, left: 30, games: ["Pick'em · Week 9", "Season Pick'em"] }), { title: "30 picks left in 2 games · first locks 8:15 PM", body: "Pick'em · Week 9 and Season Pick'em" });
  assert.equal(picksWaitPush({ ...x, left: 45, games: ["A", "B", "C", "D"] }).body, "A, B and 2 more");
});

test("a pick on a game's own line isn't asked for before there's a line", () => {
  const game = (id, o = {}) => ({ id, started: false, called: null, startsAt: "2026-11-10T00:00:00Z", line: 210.5, ...o });
  const sheet = (games, mine = null) => ({ episode: 3, out: null, done: null, bank: null, cast: [], questions: [{ id: "total", ask: "Over or under?", status: "open", each: "game", closesAt: "2026-11-10T00:00:00Z", points: 1, asked: "each", answer: "overUnder", mine, games }] });
  assert.equal(summaryOf(sheet([game("a", { line: null, waits: true }), game("b", { line: null, waits: true })]), false), null, "nothing to pick, and nothing picked");
  assert.deepEqual(summaryOf(sheet([game("a"), game("b", { line: null, waits: true })]), false).picks, { of: 1, picked: 0 });
  assert.equal(summaryOf(sheet([game("a"), game("b", { line: null, waits: true })], { a: "over" }), false).answered, 1, "the one there was is in");
  assert.equal(summaryOf(sheet([game("a", { started: true }), game("b", { line: null, waits: true })], { a: "over" }), false).answered, 1);
});
