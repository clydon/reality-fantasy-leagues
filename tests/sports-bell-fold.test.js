// The bell's lines about one matchup's end, folded into one (src/lib/sports/bell-fold.ts; lane 6 part 61), on the words the finals'
// push itself writes (game-push.ts finalPush), so a change of those words that the fold can't read fails here. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { foldNotes, foldPushes, matchupOver } = jiti("../src/lib/sports/bell-fold.ts");
const { bankPush, callSaid, finalPush, gameEndPush, waitedLine } = jiti("../src/lib/sports/game-push.ts");

const game = { sides: [{ id: "2", short: "Bills", score: 27, winner: true }, { id: "12", short: "Chiefs", score: 24, winner: false }] };
const ON = { event: "96281", name: "Bills at Chiefs", link: "/league/football/nfl/game/96281" };
/** One pick's notice, as the push writes it: seen, or held. */
const call = (which, pick, held = false, o = {}) => {
  const said = finalPush({ shape: "call", which, game, seats: [], others: [], pick: { side: false, ...pick } });
  return { ...(held ? said.held : said.result), link: `/game/${which}`, unread: true, on: ON, ...(held ? { held: true } : {}), ...o };
};
const PICKS = [
  ["Who wins the 1st half?", { mine: "12", words: "Chiefs", outcome: "wrong", part: true }],
  ["Most passing yards?", { mine: "m", words: "Mahomes #15", outcome: "right" }],
  ["More than 44 points?", { mine: "under", words: "44 or fewer", outcome: "wrong", total: true }],
  ["Call it", { mine: "2", words: "Bills", outcome: "right", side: true }],
];

test("a final's words say whether you were right, and on what", () => {
  const said = PICKS.map(([w, p]) => callSaid(call(w, p).title));
  assert.deepEqual(said, [{ right: false, what: "Chiefs" }, { right: true, what: "Mahomes #15" }, { right: false, what: "44 or fewer" }, { right: true, what: "Bills to win" }]);
  // Held says nothing of how it went; neither does a draft's end or a week's.
  assert.equal(callSaid(call(...PICKS[0], true).title), null);
  assert.equal(callSaid(gameEndPush({ game: "Bills at Chiefs", which: "A draft", standing: "You won" }).result.title), null);
});

test("held: every notice about one matchup is one row, opening the matchup", () => {
  const held = PICKS.map(([w, p]) => call(w, p, true));
  const draft = { ...gameEndPush({ game: "Bills at Chiefs", which: "A draft", standing: "You won" }).held, link: "/d", unread: false, on: ON, held: true };
  const other = { title: "New league members", body: "Sam joined", link: "/x", unread: false };
  const rows = foldNotes([held[0], other, ...held.slice(1), draft]);
  assert.deepEqual(rows.map((r) => [r.title, r.body, r.link, r.folded]), [["Bills at Chiefs is over", "Your 5 results stay hidden till you look", ON.link, 5], ["New league members", "Sam joined", "/x", undefined]]);
  assert.equal(rows[0].unread, true);
});

test("seen: your picks are one row by how many were right and on what; a draft keeps its own", () => {
  const seen = PICKS.map(([w, p]) => call(w, p));
  const draft = { ...gameEndPush({ game: "Bills at Chiefs", which: "A draft", standing: "You won" }).result, link: "/d", unread: true, on: ON };
  const rows = foldNotes([...seen, draft]);
  assert.deepEqual(rows.map((r) => r.title), ["Bills at Chiefs: 2 of 4 right", draft.title]);
  assert.equal(rows[0].body, "Right on Mahomes #15 and Bills to win");
  assert.equal(foldNotes([seen[0], seen[2]])[0].body, "None of your picks came in");
  // Two games that asked the same thing: both counted, said once.
  const twice = foldNotes([seen[3], call("Prop sheet", PICKS[3][1])])[0];
  assert.deepEqual([twice.title, twice.body], ["Bills at Chiefs: 2 of 2 right", "Right on Bills to win"]);
});

test("the phone buzzes once for a matchup's finals: the first in the folded words, the rest the bell's alone", () => {
  const msg = (which, pick, sees) => {
    const said = finalPush({ shape: "call", which, game, seats: [], others: [], pick: { side: false, ...pick } });
    return { ...said.result, next: `/game/${which}`, safe: { ...said.held, events: ["96281"] }, pushSafe: !sees };
  };
  const seer = PICKS.map(([w, p]) => msg(w, p, true));
  foldPushes(seer, "football/nfl");
  assert.deepEqual(seer.map((m) => [m.push ?? null, !!m.bellOnly]), [[{ title: "Bills at Chiefs: 2 of 4 right", body: "Right on Mahomes #15 and Bills to win", next: ON.link }, false], [null, true], [null, true], [null, true]]);
  const holder = PICKS.map(([w, p]) => msg(w, p, false));
  foldPushes(holder, "football/nfl");
  assert.deepEqual(holder[0].push, { title: "Bills at Chiefs is over", body: "Your 4 results stay hidden till you look", next: ON.link });
  // One alone is pushed as it was, and a week of several games is never a matchup's.
  const one = [msg(...PICKS[0], true)];
  foldPushes(one, "football/nfl");
  assert.equal(one[0].push, undefined);
  assert.equal(matchupOver({ title: "Bills at Chiefs is over", events: ["1", "2"] }, "football/nfl"), null);
});

test("one alone keeps its words; two matchups never mix; a notice about no matchup is left", () => {
  const one = call(...PICKS[1]);
  assert.deepEqual(foldNotes([one]), [one]);
  const there = call(...PICKS[0], false, { on: { ...ON, event: "7", name: "Eagles at Jets" } });
  assert.deepEqual(foldNotes([one, there]), [one, there]);
  const week = { title: "Week 4's result is ready", body: "", link: "/w", unread: true, held: true };
  assert.deepEqual(foldNotes([week, week]).length, 2);
});

test("the morning after, to someone who never came back: one line, there to see, never how it went (lane 6 part 65)", () => {
  const morning = PICKS.map(([w, p]) => ({ ...call(w, p, true), ...waitedLine(call(w, p, true)), waited: true }));
  assert.deepEqual([morning[3].title, morning[3].body], ["Bills at Chiefs is over", "Call it · your pick is in"]);
  assert.deepEqual(foldNotes(morning).map((r) => [r.title, r.body]), [["Bills at Chiefs is over", "Your picks are in"]]);
  const draft = { ...waitedLine(gameEndPush({ game: "Bills at Chiefs", which: "A draft", standing: "You won" }).held), link: "/d", unread: true, on: ON, held: true, waited: true };
  assert.equal(foldNotes([...morning, draft])[0].body, "5 results are in");
});

test("a Betting pool's held line is its matchup's too", () => {
  const { held } = bankPush({ game: "the Betting pool on Bills at Chiefs", start: 500, seats: [] });
  assert.deepEqual(matchupOver({ ...held, events: ["96281"] }, "football/nfl"), ON);
  assert.deepEqual(matchupOver({ ...held, wait: { events: ["96281"], morning: 1 } }, "football/nfl"), ON);
  assert.equal(matchupOver({ title: "Results ready: Week 12 picks", events: ["1"] }, "football/nfl"), null);
  assert.equal(waitedLine(held).body, "Your bets are in");
});
