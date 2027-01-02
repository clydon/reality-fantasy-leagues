// A sports game's glance words (src/lib/sports/game-glance.ts; lane 6 of the game-type plan, docs/PLAN-game-types.md): a Call it says
// your team, how it stands and Right or Wrong; a week's Pick'em says picked, right of settled, then a place in the composer's grammar;
// nothing says a result from a game the viewer holds (the spoiler shield); no codes ("T1"), "points" never "pts". Pure: no database.
// Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { sportGlance, shapeOf, matchupWords, listedAndRecord, callStanding, squaresFinal, tallyWords, calledSaid, endedLead, recapStanding } = jiti("../src/lib/sports/game-glance.ts");

test("a Prop sheet's calls as the answers glance says them: in, then right of settled once you've seen the final (lane 6 part 38)", () => {
  assert.equal(tallyWords({ asked: 3, answered: 3, settled: 0, right: 0 }, true), "Your 3 calls in");
  assert.equal(tallyWords({ asked: 3, answered: 2, settled: 0, right: 0 }, false), "2 of 3 calls in");
  assert.equal(tallyWords({ asked: 3, answered: 0, settled: 0, right: 0 }, true), "No calls");
  // Settled on the server, but your clock hasn't reached the final (or the score's held): still in, never a tally.
  assert.equal(tallyWords({ asked: 3, answered: 3, settled: 3, right: 2 }, false), "Your 3 calls in");
  assert.equal(tallyWords({ asked: 3, answered: 3, settled: 3, right: 2 }, true), "2 of 3 right");
  assert.equal(tallyWords({ asked: 3, answered: 3, settled: 2, right: 2 }, true), "2 of 2 right · 1 waiting");
  assert.equal(tallyWords({ asked: 3, answered: 2, settled: 2, right: 0 }, true), "0 of 2 right");
});

const BK = { id: "bk", final: false, sides: [{ id: "buf", short: "Bills", score: null }, { id: "kc", short: "Chiefs", score: null }] };
const finalBK = { ...BK, final: true, sides: [{ id: "buf", short: "Bills", score: 24, winner: false }, { id: "kc", short: "Chiefs", score: 27, winner: true }] };
const none = () => false;
const call = (game, pick, more = {}) => ({
  events: ["bk"], games: [game], picks: pick ? [{ answer: "side", event: "bk", mine: pick, outcome: more.outcome ?? "waiting" }] : [],
  asks: true, over: false, players: 4, you: { points: 0, place: null }, seats: [], winners: [], held: none, ...more,
});

test("a Call it: your team before kickoff, held while live, Right or Wrong at the final as seen", () => {
  assert.equal(shapeOf(call(BK, "kc")), "call");
  assert.equal(sportGlance(call(BK, null)), null, "no pick: the move says it");
  assert.equal(sportGlance(call(BK, "kc")).line, "Your pick: Chiefs");
  assert.equal(sportGlance(call(BK, "kc")).chip, "Chiefs");
  const live = { ...BK, live: true };
  assert.equal(sportGlance(call(live, "kc", { held: () => true })).line, "Your pick: Chiefs · game score hidden");
  assert.equal(sportGlance(call(live, "kc")).line, "Your pick: Chiefs · under way");
  const scored = { ...live, sides: [{ id: "buf", short: "Bills", score: 3 }, { id: "kc", short: "Chiefs", score: 10 }] };
  assert.equal(sportGlance(call(scored, "kc")).line, "You're winning · Chiefs up 7");
  assert.equal(sportGlance(call(scored, "kc")).chip, "Winning");
  assert.equal(sportGlance(call(scored, "buf")).line, "You're losing · Chiefs up 7");
  // Final: held says nothing of it; shown says Right or Wrong with the score, winner first.
  assert.equal(sportGlance(call(finalBK, "kc", { outcome: "right", held: () => true })).line, "Your pick: Chiefs · game score hidden");
  const right = sportGlance(call(finalBK, "kc", { outcome: "right" }));
  assert.deepEqual([right.line, right.chip, right.outcome], ["You were right · Chiefs won by 3", "Right", "right"]);
  const wrong = sportGlance(call(finalBK, "buf", { outcome: "wrong" }));
  assert.deepEqual([wrong.line, wrong.chip, wrong.outcome], ["You were wrong · Chiefs won by 3", "Wrong", "wrong"]);
});

const week = (games, picks, more = {}) => ({
  events: games.map((g) => g.id), games, picks: picks.map(([event, mine, outcome = "waiting"]) => ({ answer: "side", event, mine, outcome })),
  asks: true, over: false, players: 4, you: { points: 0, place: null }, seats: [], winners: [], held: none, ...more,
});
const G = (id, s = {}) => ({ id, final: false, sides: [{ id: `${id}a`, short: "Away", score: null }, { id: `${id}h`, short: "Home", score: null }], ...s });

test("a week's Pick'em: picked, then right of settled, then a place in words, then the end", () => {
  const before = week([G("a"), G("b"), G("c")], [["a", "aa"], ["b", "bh"]]);
  assert.equal(shapeOf(before), "week");
  assert.equal(sportGlance(before).line, "2 of 3 picked");
  assert.equal(sportGlance(week([G("a"), G("b")], [["a", "aa"], ["b", "bh"]])).line, "All 2 picked");
  // Two finals held: no place, no tally (nothing seen).
  const games = [G("a", { final: true }), G("b", { final: true }), G("c")];
  const picks = [["a", "aa", "right"], ["b", "bh", "wrong"], ["c", "ca"]];
  assert.equal(sportGlance(week(games, picks, { held: (e) => e !== "c" })).line, "2 results hidden");
  // One shown, one held: the tally of what's seen, and what's held; never a place.
  const one = sportGlance(week(games, picks, { held: (e) => e === "b", seats: [{ name: "Jordan", points: 2, place: 1, you: false }, { name: "Alex", points: 1, place: 2, you: true }] }));
  assert.equal(one.line, "1 result hidden", "no tally or place while one is hidden");
  // While they may all still be on, by the clock alone, there's no result yet (December 24: said before the ball was kicked).
  const on = (id, o = {}) => G(id, { live: true, mayBeOn: true, ...o });
  assert.equal(sportGlance(week([on("a"), G("b"), G("c")], picks, { held: (e) => e === "a" })).line, "1 score hidden");
  assert.equal(sportGlance(week([on("a"), on("b"), G("c")], picks, { held: (e) => e !== "c" })).line, "2 scores hidden");
  assert.equal(sportGlance(week([on("a", { final: true, live: false }), G("b"), G("c")], picks, { held: (e) => e === "a" })).line, "1 score hidden", "over already, and it doesn't say so: the clock alone");
  assert.equal(sportGlance(week([on("a"), G("b", { final: true }), G("c")], picks, { held: (e) => e !== "c" })).line, "2 results hidden", "one of them is surely over");
  // Nothing held: the place in the composer's grammar, the tally its fact.
  const seats = [{ name: "Jordan", points: 2, place: 1, you: false }, { name: "Alex", points: 1, place: 2, you: true }, { name: "Riley", points: 1, place: 2, you: false }];
  const shown = sportGlance(week(games, picks, { seats, you: { points: 1, place: 2 } }));
  assert.equal(shown.line, "Tied 2nd · 1 point behind Jordan");
  // Lane 6 part 35: a shared place's chip says so, and its fact names who without "tied" again.
  assert.equal(shown.chip, "Tied 2nd");
  // Lane 1 part 5 (decisions.md): a glance row's fact fits one line at 390, the gap first, then the tie.
  // Lane 7 part 6: beside a chip that says the shared place, one fact, the gap above (the tie is the chip's).
  assert.equal(shown.fact, "1 point behind Jordan", "beside the chip, the gap (one fact: lane 7 part 6)");
  assert.doesNotMatch(shown.line, /\bT\d|pts/);
});

test("a week's Pick'em at its end: the end grammar, winner or tie, your place in words", () => {
  const games = [G("a", { final: true }), G("b", { final: true })];
  const picks = [["a", "aa", "right"], ["b", "bh", "right"]];
  const won = sportGlance(week(games, picks, { over: true, winners: [{ name: "Alex", you: true }], seats: [{ name: "Alex", points: 2, place: 1, you: true }, { name: "Riley", points: 1, place: 2, you: false }], you: { points: 2, place: 1 } }));
  assert.equal(won.line, "You won · 2 of 2 right");
  assert.equal(won.chip, "Won");
  const tied = sportGlance(week(games, picks, { over: true, winners: [{ name: "Alex", you: true }, { name: "Riley Q", you: false }], seats: [{ name: "Alex", points: 2, place: 1, you: true }, { name: "Riley Q", points: 2, place: 1, you: false }], you: { points: 2, place: 1 } }));
  assert.equal(tied.line, "You and Riley tied for 1st");
  const lost = sportGlance(week(games, [["a", "aa", "wrong"], ["b", "bh", "right"]], { over: true, winners: [{ name: "Jordan", you: false }], seats: [{ name: "Jordan", points: 2, place: 1, you: false }, { name: "Alex", points: 1, place: 2, you: true }], you: { points: 1, place: 2 } }));
  assert.equal(lost.line, "Jordan won · you were 2nd");
  // Over but a final still held: nothing of who won.
  const held = sportGlance(week(games, picks, { over: true, held: (e) => e === "b", winners: [{ name: "Alex", you: true }] }));
  assert.equal(held.line, "Week over · 1 result hidden");
});

test("a game by place only: the standing through your mark, held or not; hidden only while nothing's scored through it", () => {
  const x = { events: ["a"], games: [G("a", { live: true })], picks: [], asks: false, over: false, players: 3, you: { points: 12, place: 1 }, seats: [{ name: "Alex", points: 12, place: 1, you: true }, { name: "Sam", points: 9, place: 2, you: false }], winners: [], held: () => true };
  assert.equal(shapeOf(x), "place");
  // The seats are read at your mark, so a held game's row says what its page says (the main session, 2026-12-20).
  assert.equal(sportGlance(x).line, "1st · 3 points ahead of Sam");
  assert.equal(sportGlance({ ...x, held: none }).line, "1st · 3 points ahead of Sam");
  assert.equal(sportGlance({ ...x, seats: [] }).line, "Score hidden", "a held game on, nothing scored through your mark");
  assert.equal(sportGlance({ ...x, seats: [], held: none }), null, "nothing scored, nothing held: the row's own words");
});

test("squares before a pay: your squares and the lock; none, the row's move; after a pay, the place grammar", () => {
  const x = { events: ["a"], games: [G("a")], picks: [], asks: false, over: false, players: 4, you: { points: 0, place: null }, seats: [], winners: [], held: none, squares: { mine: 6, drawn: false } };
  assert.equal(sportGlance({ ...x, start: "kickoff" }).line, "6 squares · digits at kickoff");
  // The sport's own start word (release 1.1, the NBA live test), and none borrowed when the caller has no sport.
  assert.equal(sportGlance({ ...x, start: "tip-off" }).line, "6 squares · digits at tip-off");
  assert.equal(sportGlance(x).line, "6 squares · digits at the start");
  assert.equal(sportGlance({ ...x, squares: { mine: 1, drawn: true } }).line, "1 square · digits drawn");
  assert.equal(sportGlance({ ...x, squares: { mine: 0, drawn: false } }), null, "none yet: the row's move says it");
  const paid = { ...x, games: [G("a", { live: true })], seats: [{ name: "Sam", points: 3, place: 1, you: false }, { name: "Alex", points: 1, place: 2, you: true }], you: { points: 1, place: 2 } };
  assert.equal(sportGlance(paid).line, "2nd · 2 points behind Sam");
});

test("a game's other questions say their own answer, never the game's winner as theirs", () => {
  const total = (outcome, more = {}) => ({ ...call(finalBK, null, more), picks: [{ q: "total", answer: "overUnder", event: "bk", mine: "over", line: 41.5, outcome }] });
  assert.equal(sportGlance(total("waiting", { games: [BK] })).line, "Your pick: Over 41.5");
  assert.equal(sportGlance(total("right")).line, "Right · you said Over 41.5");
  // Asked as "More than 41 points?" (part 59): said in the question's own numbers.
  const asked = total("wrong");
  asked.picks[0] = { ...asked.picks[0], asked: true };
  assert.equal(sportGlance(asked).line, "Wrong · you said More than 41");
  asked.picks[0] = { ...asked.picks[0], mine: "under", outcome: "right" };
  assert.equal(sportGlance(asked).line, "Right · you said 41 or fewer");
  assert.equal(sportGlance(total("right", { held: () => true })).line, "Your pick: Over 41.5 · game score hidden");
  const half = { ...call(finalBK, null), picks: [{ q: "part.half1", answer: "side", event: "bk", mine: "buf", outcome: "right" }] };
  assert.equal(sportGlance(half).line, "Right · you said Bills", "a half's winner isn't the game's");
  // Lane 6 part 41: a half that ends level has no winner (the verdict's "off"): said, and counted neither right nor to go.
  const level = sportGlance({ ...half, picks: [{ ...half.picks[0], outcome: "off" }] });
  assert.equal(level.line, "No winner · it doesn't count");
  assert.equal(level.noContest, true);
  const won = sportGlance(call(finalBK, "kc"));
  assert.equal(matchupWords([won, won, won, level], { final: true }), "3 of 3 right", "a tied half isn't to go, settling or wrong");
});

test("a matchup's several picks say one line: hidden, under way, or right of settled", () => {
  const w = (line, outcome) => ({ shape: "call", line, chip: "", watcher: line, fact: line, outcome });
  assert.equal(matchupWords([w("Your pick: Eagles")]), "Your pick: Eagles");
  assert.equal(matchupWords([w("You're winning · Eagles up 4"), w("Your pick: Over 41.5 · under way")]), "2 picks · Eagles lead by 4", "on and shown: the game as your pick reads it");
  assert.equal(matchupWords([w("Your pick: Over 41.5 · under way"), w("Your pick: Smith · under way")]), "2 picks · under way");
  assert.equal(matchupWords([w("Your pick: Eagles · game score hidden"), w("Your pick: Over 41.5 · game score hidden")]), "2 picks · game score hidden");
  assert.equal(matchupWords([w("Your pick: Chiefs · game score hidden"), w("Your pick: Under 44.5 · game score hidden")]), "2 picks · game score hidden");
  assert.equal(matchupWords([w("You were right · Chiefs won by 3", "right"), w("You were wrong · Over 44.5", "wrong"), w("Your pick: Smith · final")]), "1 of 2 right · 1 to go");
  assert.equal(matchupWords([w("Your pick: Eagles"), w("Your pick: Over 41.5")]), "2 picks in");
  // Lane 6 part 41: after the final, a pick still to settle (a half the plays haven't scored yet) is settling, never "to go", on every
  // caller (the Games sheet said "3 of 4 right · 1 to go" under FINAL; only Home's plate had the rule).
  const five = [w("You were right · Chiefs won by 7", "right"), w("You were right · Under 44.5", "right"), w("You were right · Mahomes", "right"), w("You were wrong · Shakir", "wrong"), w("Your pick: Chiefs · final")];
  assert.equal(matchupWords(five), "3 of 4 right · 1 to go", "still on: to go");
  assert.equal(matchupWords(five, { final: true }), "3 of 4 right · 1 settling");
  assert.equal(matchupWords([w("Your pick: Eagles"), w("Your pick: Over 41.5")], { final: true }), "2 picks · settling");
  assert.equal(matchupWords(five.slice(0, 4), { final: true }), "3 of 4 right", "all settled: nothing more");
  assert.equal(matchupWords([w("Your pick: Eagles · game score hidden"), w("Your pick: Over 41.5 · game score hidden")], { final: true }), "2 picks · game score hidden", "held: nothing said of the final");
});

test("a live total pick says its running points once shown, never while held (lane 6 part 6)", () => {
  const scored = { ...BK, live: true, sides: [{ id: "buf", short: "Bills", score: 13 }, { id: "kc", short: "Chiefs", score: 18 }] };
  const total = (more = {}) => ({ ...call(scored, null, more), picks: [{ answer: "overUnder", event: "bk", mine: "over", line: 41.5, q: "total", outcome: "waiting" }] });
  assert.equal(sportGlance(total()).line, "Your pick: Over 41.5 · 31 so far");
  assert.equal(sportGlance(total({ held: () => true })).line, "Your pick: Over 41.5 · game score hidden");
  const partPick = { ...call(scored, null), picks: [{ answer: "side", event: "bk", mine: "kc", q: "part.h1", outcome: "waiting" }] };
  assert.equal(sportGlance(partPick).line, "Your pick: Chiefs · under way", "a half's or a stat's standing isn't in the glance's score");
});

test("an archived game leaves the lists but stays in the record: 8 of 16 never becomes 3 of 8", () => {
  const pick = (outcome) => ({ outcome });
  const week = (id, outcomes, archived) => ({ r: { leagueId: id, picks: outcomes.map(pick), ...(archived ? { archived: true } : {}) } });
  // Week 11 archived (5 of 8 right), Week 12 still listed (3 of 8 right).
  const every = [week("wk11", ["right", "right", "right", "right", "right", "wrong", "wrong", "wrong"], true), week("wk12", ["right", "right", "right", "wrong", "wrong", "wrong", "wrong", "wrong"], false)];
  const { listed, record } = listedAndRecord(every);
  assert.deepEqual(listed.map((s) => s.r.leagueId), ["wk12"]);
  const picks = record.flatMap((s) => s.r.picks);
  assert.equal(picks.filter((p) => p.outcome === "right").length, 8);
  assert.equal(picks.length, 16);
});

test("a week's picks move is short enough for its lock: Pick 3 more, Make your 7 picks", () => {
  const { moveWords } = jiti("../src/lib/sports/game-glance.ts");
  assert.equal(moveWords("Finish your picks (3 to go)"), "Pick 3 more");
  assert.equal(moveWords("Make your picks (7 games)"), "Make your 7 picks");
  assert.equal(moveWords("Set your episode 1 lineup (10 empty slots)"), "Set your lineup");
  assert.equal(moveWords("Fix your episode 12 lineup (2 to fix)"), "Fix your lineup", "lane 6 part 58: never a sport's episode");
  assert.equal(moveWords("Make your picks (1 game)"), "Make your pick");
  assert.equal(moveWords("Fill in your sheet (4 questions)"), "Fill in your sheet · 4 questions");
});

// Lane 6 part 13 (S4): a categories game says categories, never points: head to head its place and your latest week, roto in roto points.
const cats = (more = {}, c = {}) => ({
  events: ["w1", "w2"], games: [{ id: "w1", final: true, sides: [] }, { id: "w2", final: true, sides: [] }], picks: [], asks: false, over: false, players: 3,
  you: { points: 0, place: 2 }, seats: [{ name: "Ann", points: 0, place: 1, you: false }, { name: "Bo", points: 0, place: 2, you: true }, { name: "Cy", points: 0, place: 3, you: false }],
  winners: [{ name: "Ann", you: false }], held: none,
  cats: { by: "categories", n: 9, week: { episode: 4, against: "Cy Chen", median: false, won: 8, lost: 1, tied: 0 }, records: [
    { name: "Ann", place: 1, wins: 21, losses: 15, ties: 0, you: false }, { name: "Bo", place: 2, wins: 20, losses: 15, ties: 1, you: true }, { name: "Cy", place: 3, wins: 16, losses: 18, ties: 2, you: false }], ...c },
  ...more,
});

test("a categories game: head to head's place and latest week in categories; roto in roto points; held says neither", () => {
  const w = sportGlance(cats());
  assert.deepEqual([w.line, w.chip, w.fact, w.watcher], ["2nd · beat Cy · took 8 of 9", "2nd", "Beat Cy · took 8 of 9", "Ann leads · 21 categories won, 15 lost"]);
  assert.equal(sportGlance(cats({}, { week: { episode: 4, against: "Cy", median: false, won: 2, lost: 7, tied: 0 } })).line, "2nd · lost to Cy · took 2 of 9");
  assert.equal(sportGlance(cats({}, { week: { episode: 4, against: "Cy", median: false, won: 4, lost: 4, tied: 1 } })).line, "2nd · tied Cy · took 4 of 9");
  assert.equal(sportGlance(cats({}, { week: { episode: 4, against: null, median: true, won: 7, lost: 2, tied: 0 } })).line, "2nd · beat the middle · took 7 of 9");
  assert.equal(sportGlance(cats({}, { week: null })), null, "before a week is scored: the row's own words");
  assert.doesNotMatch(JSON.stringify(w), /point/, "never points");
  for (const x of [w, sportGlance(cats({}, { week: { episode: 4, against: null, median: true, won: 2, lost: 7, tied: 0 } }))]) assert.ok(x.fact.length <= 38, `fits beside its chip at 390: ${x.fact}`);
  // A week by matchups: the record is weeks won.
  assert.equal(sportGlance(cats({}, { by: "matchups", records: [{ name: "Ann", place: 1, wins: 3, losses: 1, ties: 0, you: false }, { name: "Bo", place: 2, wins: 2, losses: 2, ties: 0, you: true }] })).watcher, "Ann leads · 3 wins, 1 loss");
  // Held: the standing through your mark, its week named, never that week's result beside a later week you hide (lane 6 part 19, part
  // 15's PFD finding 3: "1st · lost to the middle" under "Week 4's result is hidden" read as Week 4 leaking).
  const held = sportGlance(cats({ held: () => true }));
  assert.deepEqual([held.line, held.chip, held.fact], ["2nd through Week 4", "2nd", "Through Week 4"]);
  assert.equal(sportGlance(cats({ held: () => true }, { records: [{ name: "Ann", place: 2, wins: 20, losses: 15, ties: 1, you: false }, { name: "Bo", place: 2, wins: 20, losses: 15, ties: 1, you: true }] })).line, "Tied 2nd through Week 4");
  // Head to head by points says the same (its week from the read's `week`); a game without weeks (a draft by place) is unchanged.
  const pts = { ...cats({ held: () => true }), cats: undefined };
  assert.equal(sportGlance({ ...pts, week: 6 }).line, "2nd through Week 6");
  assert.equal(sportGlance(pts).line, sportGlance({ ...pts, held: none }).line);
  // Over: the end grammar, your record its fact beside an outright win.
  const won = sportGlance(cats({ over: true, winners: [{ name: "Bo", you: true }], seats: [{ name: "Bo", points: 0, place: 1, you: true }, { name: "Ann", points: 0, place: 2, you: false }] }));
  assert.equal(won.line, "You won · 20 categories won, 15 lost, 1 tied");
  assert.equal(sportGlance(cats({ over: true })).line, "Ann won · you were 2nd");
  // Roto: the composer's place and gap in roto points.
  const roto = sportGlance(cats({ you: { points: 17, place: 3 }, seats: [{ name: "Ann", points: 22, place: 1, you: false }, { name: "Cy", points: 21, place: 2, you: false }, { name: "Bo", points: 17, place: 3, you: true }] }, { by: "roto", n: 10, week: undefined, records: undefined }));
  assert.deepEqual([roto.line, roto.chip, roto.watcher], ["3rd · 4 roto points behind Cy in 2nd", "3rd", "Ann leads · 1 roto point ahead of Cy"]);
});

test("squares while the game's on and shown: the square the score is on, away first; held, never (lane 6 part 15)", () => {
  // Rows are the home side's (KC) digit, columns the away side's (BUF); away first on screen.
  const digits = { rows: [[0], [1], [2], [3], [4], [5], [6], [7], [8], [9]], cols: [[0], [1], [2], [3], [4], [5], [6], [7], [8], [9]] };
  const live = { id: "a", final: false, live: true, sides: [{ id: "buf", short: "Bills", score: 17 }, { id: "kc", short: "Chiefs", score: 13 }] };
  const x = { events: ["a"], games: [live], picks: [], asks: false, over: false, players: 4, you: { points: 0, place: null }, seats: [], winners: [], held: none, squares: { mine: 6, drawn: true, board: { rows: "kc", digits, holders: { 37: "you", 38: "Sam" } } } };
  assert.equal(sportGlance(x).line, "On your square · 7–3", "row 3 (KC 13), column 7 (BUF 17): square 37");
  assert.equal(sportGlance({ ...x, games: [{ ...live, sides: [{ ...live.sides[0], score: 18 }, live.sides[1]] }] }).line, "On Sam's square · 8–3");
  assert.equal(sportGlance({ ...x, games: [{ ...live, sides: [{ ...live.sides[0], score: 10 }, live.sides[1]] }] }).line, "On nobody's square · 0–3");
  assert.equal(sportGlance({ ...x, held: () => true }).line, "6 squares · score hidden", "held: the live square waits as the score does, in the shield's word (lane 6 part 37: a held final said \"digits drawn\")");
  // On a matchup's row its Squares isn't a pick.
  const call = { shape: "call", line: "You're winning · Bills up 4", chip: "Winning", watcher: "", fact: "", outcome: null };
  const sq = { shape: "place", line: "6 squares · digits drawn", chip: "", watcher: "", fact: "" };
  assert.equal(matchupWords([call, call, sq]), "2 picks · Bills lead by 4 · 6 squares");
  assert.equal(matchupWords([call, call, { ...sq, line: "On nobody's square · 7–3" }]), "2 picks · Bills lead by 4", "someone else's or an open square: whose is the page's");
  // Your count instead, where the glance carries it (part 15's check: "5 picks" while holding 22 said nothing of them).
  assert.equal(sportGlance({ ...x, games: [{ ...live, sides: [{ ...live.sides[0], score: 18 }, live.sides[1]] }] }).mine, "6 squares");
  assert.equal(matchupWords([call, call, { ...sq, line: "On Sam's square · 8–3", mine: "6 squares" }]), "2 picks · Bills lead by 4 · 6 squares");
  // Held: "game score hidden" stays last.
  const held = { shape: "call", line: "Your pick: Bills · game score hidden", chip: "Bills", watcher: "", fact: "", outcome: null };
  assert.equal(matchupWords([held, held, sq]), "2 picks · 6 squares · game score hidden");
  assert.equal(matchupWords([{ ...sq, line: "On Sam's square · 7–3" }]), "On Sam's square · 7–3", "alone: the whole line");
  assert.equal(matchupWords([call, { ...sq, line: "On your square · 7–3" }]), "You're winning · Bills up 4 · on your square");
});

test("a one-game pick missed at kickoff is no pick (rule 2, lane 6 part 19): said once the game's begun, never 'Live now'", () => {
  const g = (more) => ({ id: "ej", final: false, live: true, sides: [{ id: "phi", short: "Eagles", score: 14 }, { id: "nyj", short: "Jets", score: 7 }], ...more });
  const x = (game, held = none) => ({ events: ["ej"], games: [game], picks: [], asks: true, over: false, players: 4, you: { points: 0, place: null }, winners: [], held });
  assert.equal(sportGlance(x(g({ live: false }))), null, "before kickoff: the move says it");
  const live = sportGlance(x(g()));
  assert.deepEqual([live.line, live.chip], ["No pick", "No pick"]);
  assert.equal(sportGlance(x(g(), () => true)).line, "No pick · game score hidden");
  assert.equal(sportGlance(x(g({ live: false, final: true }))).line, "No pick · Eagles won by 7");
  assert.equal(sportGlance(x(g({ live: false, final: true }), () => true)).line, "No pick · game score hidden", "held at the final too");
  // Folded with picks on the same matchup, it isn't counted as one.
  const call = { shape: "call", line: "You're winning · Eagles up 7", chip: "Winning", watcher: "", fact: "", outcome: null };
  assert.equal(matchupWords([call, call, live]), "2 picks · Eagles lead by 7");
  assert.equal(matchupWords([live]), "No pick");
  // Four games or more on one matchup: how many, and one fact (the live test of 12-22).
  const draft = { shape: "place", line: "1st · 9.1 points ahead of Sam", chip: "1st", watcher: "", fact: "" };
  const squares = (line) => ({ shape: "place", line, chip: "", watcher: "", fact: "", mine: "40 squares" });
  assert.equal(matchupWords([call, call, squares("On your square · 3–9"), draft]), "4 games · on your square");
  assert.equal(matchupWords([call, call, squares("On Sam's square · 3–9"), draft]), "4 games · Eagles lead by 7");
  assert.equal(matchupWords([call, call, squares("40 squares · digits drawn"), { ...draft, line: "Score hidden" }]), "4 games · game score hidden");
  // Over: the ones you won lead, never "0 of 2 right" over a draft and Squares you'd won.
  const wrong = { ...call, line: "You were wrong · Wizards won by 7", outcome: "wrong" };
  const won = { ...draft, line: "Won by 7.7 over Sam", chip: "Won" };
  assert.equal(matchupWords([wrong, wrong, won, won], { final: true }), "4 games · you won 2");
  assert.equal(matchupWords([wrong, { ...wrong, line: "You were right · Wizards won by 7", outcome: "right" }, won, draft], { final: true }), "4 games · you won 1 · 1 of 2 right");
  assert.equal(matchupWords([live, { shape: "place", line: "22 squares · digits drawn", chip: "", watcher: "", fact: "" }]), "No pick · 22 squares");
});

test("Pick a few (lane 6 part 23): your picks by surname, held, then how many were right and whom; a matchup counts each pick", () => {
  const few = (game, outcomes, more = {}) => ({
    events: ["bk"], games: [game], asks: true, over: false, players: 3, you: { points: 0, place: null }, seats: [], winners: [], held: none,
    picks: [["espn:1", "Travis Kelce"], ["espn:2", "James Cook III"], ["espn:3", "Khalil Shakir"]].map(([mine, name], i) => ({ q: "few", answer: "person", event: null, mine, name, outcome: outcomes[i] ?? "waiting" })),
    ...more,
  });
  assert.equal(sportGlance(few(BK, [])).line, "Your picks: Kelce, Cook III, Shakir", "before kickoff: the three, not one of them");
  assert.equal(sportGlance(few({ ...BK, live: true }, [], { held: () => true })).line, "3 picks · game score hidden");
  assert.equal(sportGlance(few({ ...BK, live: true }, [])).line, "3 picks · under way");
  const done = sportGlance(few(finalBK, ["right", "wrong", "wrong"]));
  assert.deepEqual([done.line, done.chip, done.outcome], ["1 of 3 right · Kelce", "1 of 3", "right"]);
  assert.equal(sportGlance(few(finalBK, ["right", "wrong", "wrong"], { held: () => true })).line, "3 picks · game score hidden", "held at the final: nothing of it");
  // Beside a Call it on the same matchup: each of the three counts as a pick, settled or not.
  const call = { shape: "call", line: "You were right · Chiefs won by 3", chip: "Right", watcher: "", fact: "", outcome: "right" };
  assert.equal(matchupWords([call, done]), "2 of 4 right");
  assert.equal(matchupWords([{ ...call, line: "Your pick: Chiefs · under way", outcome: null }, sportGlance(few({ ...BK, live: true }, []))]), "4 picks · under way");
});

test("the recap's game: no place and no top while a game its table counts is hidden (lane 6 part 31)", () => {
  const { recapStanding } = jiti("../src/lib/sports/game-glance.ts");
  const g = { table: [{ place: 1, name: "Riley Park", you: true }, { place: 1, name: "Alex Moss" }, { place: 3, name: "Sam Lee" }], you: { place: 1 }, players: 3 };
  assert.deepEqual(recapStanding(g, 0), { sub: "Top: you and Alex", badge: "Tied 1st", won: true });
  // Riley holds Bengals at Ravens, a game the week's table counts: "Tied 1st" would tell it.
  assert.deepEqual(recapStanding(g, 1), { sub: "1 result hidden", badge: null, won: false });
  // The live test of 12-22: a game on this one alone, over, before it's settled: nothing each isn't a tie for 1st.
  const none = { ...g, one: true, table: g.table.map((r) => ({ ...r, total: 0 })) };
  assert.deepEqual(recapStanding(none, 0), { sub: "Settling", badge: null, won: false });
  assert.deepEqual(recapStanding({ ...none, over: true }, 0), { sub: "Nobody scored", badge: null, won: false });
  assert.deepEqual(recapStanding(g, 2).sub, "2 results hidden");
  assert.deepEqual([recapStanding(g, 0, "Up 11.9").badge, recapStanding(g, 0, "Won").won, recapStanding(g, 0, "Lost").badge], [null, true, "Lost"], "a matchup's race, never the season's place");
  assert.equal(recapStanding(g, 0, "1st").badge, "Tied 1st", "a chip that's a place leaves it to the table");
  const second = { ...g, table: [{ place: 1, name: "Alex Moss" }, { place: 2, name: "Riley Park", you: true }], you: { place: 2 }, players: 2 };
  assert.deepEqual(recapStanding(second, 0), { sub: "Top: Alex Moss", badge: "You: 2nd of 2", won: false });
  assert.deepEqual(recapStanding({ ...second, over: true }, 0), { sub: "Alex won", badge: "You: 2nd of 2", won: false }, "over: who won, as the page says (lane 6 part 37)");
  // Everyone level: one fact, no badge (lane 6 part 32); three of four level, a list.
  const all = { ...g, table: g.table.map((r) => ({ ...r, place: 1 })) };
  assert.deepEqual(recapStanding(all, 0), { sub: "All 3 tied", badge: null, won: true });
  const three = { ...g, players: 4, table: [...g.table.map((r) => ({ ...r, place: 1 })), { place: 4, name: "Jo Day" }] };
  assert.deepEqual(recapStanding(three, 0), { sub: "Top: you, Alex and Sam", badge: "Tied 1st", won: true });
});

test("a one-game game's final: your picks first, then the lead, the tie said once (lane 6 part 32)", () => {
  const { oneGameFinal } = jiti("../src/lib/sports/game-glance.ts");
  const row = (place, name, total, you) => ({ place, name, total, ...(you ? { you: true } : {}) });
  const tied = { table: [row(1, "Sam Lee", 3, true), row(1, "Alex Moss", 3), row(3, "Riley Park", 0)], players: 3 };
  assert.equal(oneGameFinal(tied, "1 of 3 right"), "1 of 3 right · Tied 1st with Alex");
  const won = { table: [row(1, "Alex Moss", 24.8, true), row(2, "Riley Park", 18.64), row(3, "Sam Lee", 9)], players: 3 };
  assert.equal(oneGameFinal(won, "24.8 points"), "24.8 points · Won by 6.2 over Riley");
  const second = { table: [row(1, "Alex Moss", 24.8), row(2, "Riley Park", 18.6, true), row(3, "Sam Lee", 9)], players: 3 };
  assert.equal(oneGameFinal(second, "18.6 points"), "18.6 points · 2nd of 3 · 6.2 behind Alex");
  const twoTop = { table: [row(1, "Alex Moss", 6), row(1, "Jordan Ray", 6), row(3, "Riley Park", 0, true)], players: 3 };
  assert.equal(oneGameFinal(twoTop, "0 of 3 right"), "0 of 3 right · 3rd of 3 · 6 behind Alex and Jordan");
  // Alone: nobody to lead; no seat (a watcher): no outcome of yours either.
  assert.equal(oneGameFinal({ table: [row(1, "Sam Lee", 3, true)], players: 1 }, "1 of 3 right"), "1 of 3 right");
  assert.equal(oneGameFinal({ table: [row(1, "Alex Moss", 3)], players: 2 }, null), "Final");
});

test("how a call stands live, one way on the glance, the game's page and the matchup's hero (lane 6 part 37)", () => {
  const sides = (a, b) => [{ id: "phi", short: "Eagles", score: a }, { id: "nyj", short: "Jets", score: b }];
  assert.equal(callStanding({ answer: "side", mine: "nyj", label: "Jets", sides: sides(7, 3) }), "You're losing · Eagles up 4", "the other side's lead, in its name");
  assert.equal(callStanding({ answer: "side", mine: "phi", label: "Eagles", sides: sides(7, 3) }), "You're winning · Eagles up 4");
  assert.equal(callStanding({ answer: "side", mine: "phi", label: "Eagles", sides: sides(3, 3) }), "Tied at 3");
  assert.equal(callStanding({ answer: "overUnder", mine: "over", label: "Over 41.5", sides: sides(7, 3) }), "Your pick: Over 41.5 · 10 so far");
  assert.equal(callStanding({ answer: "side", mine: "phi", label: "Eagles", sides: sides(null, 3) }), null, "no score read: nothing, never a 0");
  assert.equal(sportGlance(call({ ...BK, live: true, sides: [{ id: "buf", short: "Bills", score: 10 }, { id: "kc", short: "Chiefs", score: 3 }] }, "kc")).line, "You're losing · Bills up 7", "the glance reads the same words");
});

// (Lane 6 part 65: somebody who won more than you leads the line.)
test("squares at a final you've seen say the board's lead, never a points race (lane 6 part 37)", () => {
  const { payNames } = jiti("../src/lib/sports/squares-view.ts");
  const names = payNames("football/nfl");
  const paid = [{ at: 1, points: 1, who: "Sam", digits: "7–3" }, { at: "half", points: 1, who: "you", digits: "7–0" }, { at: 3, points: 1, who: "Sam", digits: "4–7" }, { at: "final", points: 1, who: null, digits: "7–4" }];
  assert.equal(squaresFinal(paid, names), "Sam won with 2 points · you had 1");
  assert.equal(squaresFinal(paid.map((p) => (p.at === 3 ? { ...p, who: "you" } : p)), names), "You won 2 points · Half, Q3");
  assert.equal(squaresFinal(paid.map((p) => (p.who === "you" ? { ...p, who: "Alex" } : p)), names), "Sam won 2 points · none for you");
  assert.equal(squaresFinal([{ at: 1, points: 1, who: "Alex", digits: "" }, { at: 2, points: 1, who: "Sam", digits: "" }], names), "Alex and Sam won 1 point each · none for you");
  assert.equal(squaresFinal([{ at: 1, points: 1, who: null, digits: "" }], names), null, "nobody paid: the place says it");
  const sq = { events: ["bk"], games: [{ ...finalBK }], picks: [], asks: false, over: true, players: 4, you: { points: 1, place: 3 }, winners: [{ name: "Sam", you: false }],
    seats: [{ name: "Sam", points: 2, place: 1, you: false }, { name: "Alex", points: 1, place: 2, you: false }, { name: "Riley", points: 1, place: 2, you: true }],
    held: none, squares: { mine: 22, drawn: true, paid }, league: "football/nfl" };
  assert.equal(sportGlance(sq).line, "Sam won with 2 points · you had 1");
  assert.notEqual(sportGlance({ ...sq, held: () => true }).line, "Sam won with 2 points · you had 1", "held: nothing of the pays");
  // Beside picks on the matchup (lane 6 part 38: Bills at Chiefs' row ran to two lines), only who won; alone, all of it.
  const place = (line) => ({ shape: "place", line, chip: "", watcher: line, fact: line, mine: "22 squares" });
  const pick = (line, outcome) => ({ shape: "call", line, chip: "", watcher: line, fact: line, outcome });
  assert.equal(matchupWords([pick("Wrong · Bills won by 3", "wrong"), pick("Your pick: Under 47.5", null), place("You won the half · 1 point")]), "0 of 1 right · 1 to go · You won the half");
  assert.equal(matchupWords([pick("Wrong · Bills won by 3", "wrong"), place("Sam won 2 points · none for you")]), "Wrong · Bills won by 3 · Sam won 2 points");
  assert.equal(matchupWords([place("You won the half · 1 point")]), "You won the half · 1 point");
});

const { weekEndFact, resultsHidden } = jiti("../src/lib/sports/game-glance.ts");

test("a week's row at its end says who won beside your place (lane 6 part 44: the watch along's Pick'em)", () => {
  const t = (places) => places.map(([name, place, you]) => ({ name, place, you }));
  assert.equal(weekEndFact(t([["Jordan Lee", 1], ["Alex", 2, true], ["Riley", 3]])), "Jordan won");
  assert.equal(weekEndFact(t([["Alex", 1, true], ["Jordan", 2]])), "You won the week");
  assert.equal(weekEndFact(t([["Alex", 1], ["Jordan", 1], ["Riley", 3, true]])), "Alex and Jordan tied for 1st");
  // Sharing 1st: the chip says "Tied 1st" and the row names who as before.
  assert.equal(weekEndFact(t([["Alex", 1, true], ["Jordan", 1]])), null);
});

test("results hidden, the shield's count", () => {
  assert.equal(resultsHidden(1), "1 result hidden");
  assert.equal(resultsHidden(2), "2 results hidden");
  assert.equal(resultsHidden(1, true), "1 score hidden");
});

test("head to head by points (lane 6 part 47): the matchup, never a points race; the chip your place, a tie the seeds broke not a tie", () => {
  const rec = (wins, losses) => ({ wins, losses, ties: 0 });
  const seats = [{ name: "Ann", place: 1, you: false, record: rec(2, 1) }, { name: "Bo", place: 2, you: true, record: rec(2, 1) }, { name: "Cy", place: 3, you: false, record: rec(0, 3) }];
  const title = { next: "Ann Avery", bye: null, round: "Final", out: false, last: { result: "win", vs: "Cy", by: 12.3, episode: 3, round: null } };
  const live = cats({ games: [{ id: "w1", final: true, sides: [] }, { id: "w2", final: false, live: true, sides: [] }], cats: undefined, match: { match: title, live: { you: 55.1, them: 53.2 }, result: "win", seats } });
  const w = sportGlance(live);
  assert.deepEqual([w.chip, w.line, w.fact], ["2nd", "The championship · up 1.9 on Ann", "The championship · up 1.9 on Ann"], "Seed 2 on the same record: 2nd, never Tied 2nd");
  assert.doesNotMatch(w.line, /points behind/);
  assert.equal(sportGlance({ ...live, match: { ...live.match, live: { you: 40, them: 52.5 } } }).line, "The championship · down 12.5 to Ann");
  assert.equal(sportGlance({ ...live, match: { ...live.match, live: null } }).line, "The championship · Ann next", "before it's played");
  const out = sportGlance({ ...live, match: { match: { ...title, next: null, round: null, out: true }, live: null, result: "loss", seats: seats.map((s) => ({ ...s, you: s.name === "Cy" })) } });
  assert.equal(out.chip, "Out");
  assert.match(out.line, /^Out of the playoffs/);
  // A regular week as it's played names no round.
  assert.equal(sportGlance({ ...live, match: { ...live.match, match: { ...title, round: null } } }).line, "Up 1.9 on Ann");
  // Held here (the shield): the standing through the week you've seen, never the live matchup.
  assert.doesNotMatch(sportGlance({ ...live, held: (e) => e === "w2" }).line, /up 1\.9/);
  // Over: who won the season, as before.
  assert.doesNotMatch(sportGlance({ ...live, over: true }).line, /up 1\.9/);
});

// Lane 6 part 51: the gallery's Head-to-head pick'em (every game picked each week, the most right wins the week against one of the
// couch): a week's picks with a matchup, never a points race ("4th · 1 point behind Jordan" with everyone 0-0).
test("head to head on a week's picks: the picks before, the race once a pick settles, held the count, no place before a record", () => {
  const seats0 = [["Alex", true], ["Sam", false], ["Riley", false], ["Jordan", false]].map(([name, you]) => ({ name, place: 1, you, record: { wins: 0, losses: 0, ties: 0 } }));
  const match = (live, seats = seats0) => ({ match: { next: "Sam", round: null, out: false, bye: null, last: null }, live, result: null, seats });
  const games = [G("a", { final: true }), G("b", { final: true }), G("c", { live: true }), G("d")];
  const picks = [["a", "aa", "right"], ["b", "bh", "wrong"], ["c", "ca"], ["d", "dh"]];
  // Before the week: your picks are the move, then whom you play.
  const before = sportGlance(week([G("a"), G("b")], [["a", "aa"]], { match: match(null) }));
  assert.equal(before.line, "1 of 2 picked · against Sam");
  // A pick settled, nothing held: the race, and no place before anyone has a record (its chip the race).
  const on = sportGlance(week(games, picks, { match: match({ you: 1, them: 1 }), seats: [{ name: "Jordan", points: 2, place: 1, you: false }, { name: "Alex", points: 1, place: 4, you: true }] }));
  assert.equal(on.line, "Level with Sam");
  assert.equal(on.chip, "Level");
  assert.doesNotMatch(on.line, /point|4th/);
  assert.equal(sportGlance(week(games, picks, { match: match({ you: 2, them: 1 }) })).chip, "Up 1");
  // A record: the chip keeps the place by it.
  const rec = seats0.map((r) => ({ ...r, place: r.you ? 2 : 1, record: r.you ? { wins: 1, losses: 1, ties: 0 } : { wins: 2, losses: 0, ties: 0 } }));
  assert.equal(sportGlance(week(games, picks, { match: match({ you: 0, them: 1 }, rec) })).chip, "2nd");
  assert.equal(sportGlance(week(games, picks, { match: match({ you: 0, them: 1 }, rec) })).line, "Down 1 to Sam");
  // Begun, none settled: whom you're playing.
  assert.equal(sportGlance(week([G("c", { live: true }), G("d")], [["c", "ca"]], { match: match(null) })).line, "Playing Sam · under way");
  // Between weeks (lane 6 part 52): last week's finals aren't this week under way. The glance reads the next week's own games: "2nd ·
  // Sam next" (it said "Playing Sam · under way"), and the last week's news by its week and count, never "by 2" read as points (the
  // shared module's grammar since lane 7 part 13: "1st · Beat Riley" read as the place).
  const last = { result: "win", vs: "Riley", by: 2, episode: 12, round: null, points: 6, theirs: 4 };
  const between = { match: { next: "Sam", round: null, out: false, bye: null, last, right: true }, live: null, result: "win", seats: rec, episode: 13, games: ["c", "d"] };
  const done = sportGlance(week([G("a", { final: true }), G("b", { final: true }), G("c"), G("d")], [["a", "aa", "right"], ["b", "bh", "wrong"]], { match: between }));
  assert.deepEqual([done.chip, done.line, done.fact], ["2nd", "2nd · Sam next", "Beat Riley in Wk 12 · 6 right to 4"]);
  // Without the week's games (an older read), as before.
  assert.equal(sportGlance(week([G("a", { final: true }), G("c")], [["a", "aa", "right"]], { match: { ...between, games: undefined } })).line, "Playing Sam · under way");
  // A begun game held here: only how many wait.
  assert.equal(sportGlance(week(games, picks, { match: match({ you: 1, them: 1 }), held: (e) => e === "b" })).line, "1 result hidden");
  // No week decided and no race read (the watch along's view): "–", never a place; whom you play.
  const { matchLead } = jiti("../src/lib/sports/game-glance.ts");
  assert.deepEqual([matchLead(match(null)).chip, matchLead(match(null)).line], ["–", "Sam next"]);
  assert.equal(matchLead(match(null), { on: true }).fact, "Playing Sam");
  // The watch along at your moment: the race, else whom you play; the week's end against your opponent.
  const { raceAt, raceEnd } = jiti("../src/lib/sports/game-glance.ts");
  assert.deepEqual(raceAt(0, 2, "Sam", true), { line: "Down 2 to Sam", chip: "Down 2", fact: "Down 2 to Sam" });
  assert.deepEqual([raceAt(0, 0, "Sam", false).line, raceAt(0, 0, "Sam", false).chip], ["Playing Sam", "–"]);
  assert.equal(raceAt(1, 1, "Sam", true).chip, "Level");
  assert.deepEqual([raceEnd(3, 2, "Sam").line, raceEnd(3, 2, "Sam").chip], ["You beat Sam · 3 right to 2", "Won"]);
  assert.equal(raceEnd(1, 4, "Sam").line, "Sam beat you · 1 right to 4");
});

test("a head-to-head pick'em's door (lane 6 part 54): a settled game says what it did to the race; before any week is decided, when the record starts", () => {
  const { swingWords, recordStarts } = jiti("../src/lib/sports/game-glance.ts");
  assert.deepEqual([swingWords(true, false, "Sam"), swingWords(false, true, "Sam"), swingWords(true, true, "Sam"), swingWords(false, false, "Sam")], ["You +1", "Sam +1", "Both +1", "Neither"]);
  // Never "Wrong" or "Right": neither says who it cost.
  assert.ok(![true, false].flatMap((a) => [true, false].map((b) => swingWords(a, b, "Sam"))).some((w) => /Right|Wrong/.test(w)));
  assert.equal(recordStarts("Week 12", "Mon"), "Your record starts when Week 12 ends, Mon");
  assert.equal(recordStarts("Week 12", "Today"), "Your record starts when Week 12 ends today");
  assert.equal(recordStarts("Week 12", "Tomorrow"), "Your record starts when Week 12 ends tomorrow");
  assert.equal(recordStarts("Week 12", "Mon, Dec 28"), "Your record starts when Week 12 ends, Mon, Dec 28");
  assert.equal(recordStarts("Week 12", null), "Your record starts when Week 12 ends");
  // Its games over but none decided at your mark (held): never a day gone by.
  assert.equal(recordStarts("Week 12", "Yesterday", true), "Your record starts with Week 12's results");
});

test("head to head on the watch along races the watched game's own week (lane 6 part 54: Week 12's game said \"Down 1 to Jordan\", Week 13's opponent)", () => {
  const { weekOpponent } = jiti("../src/lib/sports/game-glance.ts");
  const m = { next: { episode: 13, opponent: "jordan" }, schedule: [{ episode: 12, opponent: "sam" }, { episode: 13, opponent: "jordan" }, { episode: 14, opponent: null }] };
  assert.equal(weekOpponent(m, 12), "sam");
  assert.equal(weekOpponent(m, 13), "jordan");
  assert.equal(weekOpponent(m, 14), null); // a bye
  // A week not on the schedule (the playoffs) or no week known: the next matchup's.
  assert.equal(weekOpponent(m, 17), "jordan");
  assert.equal(weekOpponent(m, null), "jordan");
  assert.equal(weekOpponent(null, 12), null);
});

test("the reveal's night slide (lane 6 part 54): one game alone says its own outcome by name, never \"No wins for you in 1\"", () => {
  const { nightsHead } = jiti("../src/lib/game/night-words.ts");
  const g = (place, winners = 1, o = {}) => ({ kind: "Pick'em", you: { place, rank: o.rank ?? String(place) }, winners: Array(winners).fill("x"), ...o });
  assert.equal(nightsHead([g(2)]), "2nd in the Pick'em");
  assert.equal(nightsHead([g(2, 1, { rank: "T2" })]), "T2 in the Pick'em");
  assert.equal(nightsHead([g(1)]), "You won the Pick'em");
  assert.equal(nightsHead([g(1, 2)]), "You shared the Pick'em");
  assert.equal(nightsHead([{ ...g(1), kind: "Out of a hat" }]), "You won Out of a hat");
  assert.equal(nightsHead([g(1, 1, { nobody: true })]), "Nobody won outright");
  // Several: as before.
  assert.equal(nightsHead([g(2), g(3)]), "No wins for you in 2");
  assert.equal(nightsHead([g(1), g(3), g(1, 2)]), "You won 1 of 3, and shared 1");
});

test("head to head held (lane 6 part 48): the matchup and season through your mark stand, the week's points so far never show", () => {
  const { matchNow, matchLead } = jiti("../src/lib/sports/game-glance.ts");
  const table = [
    { playerId: "ann", name: "Ann", place: 1, record: { wins: 2, losses: 1, ties: 0 } },
    { playerId: "bo", name: "Bo", place: 2, record: { wins: 2, losses: 1, ties: 0 } },
    { playerId: "cy", name: "Cy", place: 3, record: { wins: 0, losses: 3, ties: 0 }, you: true },
  ];
  const po = { rounds: 1, seeds: ["ann", "bo"], champion: null };
  // Cy, out of the title game, holding the week: out of the playoffs is his (settled by weeks he's seen).
  const cy = { playerId: "cy", matchups: { playoffs: po, next: null, last: { result: "loss", opponent: "bo", points: 90, against: 101, episode: 3, round: null } }, weekLive: null };
  // (How far he went, the ladder's own words since lane 7 part 12: he was never seeded.)
  assert.equal(matchLead(matchNow(cy, table, true)).fact, "Missed the playoffs");
  // Bo, in it and holding: the championship and Ann, never "up 1.9 on Ann".
  const bo = { playerId: "bo", matchups: { playoffs: po, next: { episode: 4, opponent: "ann", round: 1 }, last: null }, weekLive: { episode: 4, you: 52.4, them: 50.5 } };
  const t = table.map((r) => ({ ...r, you: r.playerId === "bo" }));
  assert.equal(matchNow(bo, t, true).live, null);
  assert.doesNotMatch(matchLead(matchNow(bo, t, true)).fact, /up|down|level/);
  // Shown, the week as it's played.
  assert.match(matchLead(matchNow(bo, t)).fact, /up 1\.9 on Ann/);
});

// Lane 6 part 50: a season won by weeks won (the gallery's Weekly high score) says weeks, never a points race: Home's row and the
// league's Games tab "2nd · 1 week won · Ann has 3" (it said "2nd · 92.8 points behind Ann"); the watch along while a week is counted,
// this week's race ("1st" · "Up 1.9 on Ann this week"), else the season in weeks (it said "536.9 episodes won", the points as weeks).
test("a season won by weeks won says weeks: the row, this week's race on the watch along, the season between weeks", () => {
  const { weekRace, weeksLead, weeksSeason } = jiti("../src/lib/sports/game-glance.ts");
  const base = { events: ["e1"], games: [{ id: "e1", final: true }], picks: [], asks: false, over: false, players: 3, you: { points: 536.9, place: 2 }, winners: [], held: () => false };
  const seats = [{ name: "Ann", points: 629.7, place: 1, you: false, weeks: 3 }, { name: "Bo", points: 536.9, place: 2, you: true, weeks: 1 }, { name: "Cy", points: 529, place: 3, you: false, weeks: 0 }];
  const row = sportGlance({ ...base, seats });
  assert.equal(row.line, "2nd · 1 week won · Ann has 3");
  assert.equal(row.chip, "2nd");
  // An outright winner at the end: their weeks beside it.
  const end = sportGlance({ ...base, over: true, you: { points: 629.7, place: 1 }, winners: [{ name: "Ann", you: true }], seats: seats.map((s) => ({ ...s, you: s.name === "Ann" })) });
  assert.equal(end.line, "You won · 3 weeks won");
  // A points season keeps points.
  assert.equal(sportGlance({ ...base, seats: seats.map(({ weeks, ...s }) => s) }).line, "2nd · 92.8 points behind Ann");

  // The view: Ann's plays scored 629.68 through Week 4, Bo's 536.88; their totals take in Week 5 so far.
  const t = (playerId, name, total, you) => ({ playerId, userId: `u-${playerId}`, name, total, place: 0, you });
  const sq = (total) => [{ episode: 4, points: 0, total, won: false }];
  const g = (totals, you = "bo") => ({
    weeksWon: { ann: 3, bo: 1, cy: 0 },
    table: [t("ann", "Ann", totals[0], you === "ann"), t("bo", "Bo", totals[1], you === "bo"), t("cy", "Cy", totals[2], you === "cy")].map((r, i) => ({ ...r, place: i + 1 })),
    plays: { rows: { ann: sq(629.68), bo: sq(536.88), cy: sq(529.04) } },
  });
  const live = g([682.92, 592.02, 544.04]);
  assert.deepEqual(weekRace(live).map((r) => [r.name, r.total, r.place, r.rank]), [["Bo", 55.14, 1, "1"], ["Ann", 53.24, 2, "2"], ["Cy", 15, 3, "3"]]);
  assert.deepEqual(weeksLead(live), { line: "1st this week · up 1.9 on Ann", chip: "1st", fact: "Up 1.9 on Ann this week", week: true });
  assert.equal(weeksLead(g([682.92, 592.02, 544.04], "cy")).fact, "38.2 behind Ann this week", "the gap is to the next one up");
  assert.equal(weeksLead(g([600, 600, 529.04], "bo")).chip, "1st", "level season totals: this week (Bo 63.1, Ann -29.7) decides");
  assert.equal(weeksLead(g([629.68 + 10, 536.88 + 10, 529.04])).fact, "Level with Ann this week");
  // Nothing of this week counted yet (or behind live, held): the season in weeks.
  const between = g([629.68, 536.88, 529.04]);
  assert.equal(weekRace(between), null);
  assert.deepEqual(weeksLead(between), { line: "2nd · 1 week won · Ann has 3", chip: "2nd", fact: "1 week won · Ann has 3", week: false });
  assert.equal(weeksLead(live, true).week, false, "behind live the read is live's: no week race");
  assert.equal(weeksSeason(live).fact, "1 week won · Ann has 3");
  // Any other game: nothing here.
  assert.equal(weeksLead({ ...live, weeksWon: null }), null);
});

test("a player's chip never cuts a surname: line 1 the surname alone, the number leading line 2, the position first to go, never the team (the main session, 2026-12-21)", () => {
  const { chipLines } = jiti("../src/lib/sports/game-glance.ts");
  // The NHL test's three-across: "Huts… #44" read as a cut name. Past line 2's room the position goes, the team stays.
  assert.deepEqual(chipLines("Hutson", "44", "D · WSH"), { name: "Hutson", long: false, second: "#44 · WSH" });
  assert.equal(chipLines("Brown", "6", "WR · PHI").second, "#6 · PHI");
  assert.equal(chipLines("Robinson", "26", "RB · PHI").second, "#26 · PHI");
  // Room to spare (a wider row, or hockey's one letter): both stay.
  assert.equal(chipLines("Hutson", "44", "D · WSH", 16).second, "#44 · D · WSH");
  assert.equal(chipLines("Matthews", "9", "C · TOR").second, "#9 · C · TOR");
  assert.deepEqual(chipLines("Stromgren", "17", "LW · TOR", 12), { name: "Stromgren", long: true, second: "#17 · TOR" });
  assert.equal(chipLines("Alonso", "20", "1B · NYM").second, "#20 · NYM");
  // A stat line keeps the number first ("#17 · 88 yds · 1st"); a pick with no number reads as before.
  assert.equal(chipLines("Brown", "14", "88 yds · 1st").second, "#14 · 88 yds · 1st");
  assert.equal(chipLines("Kelce", null, "TE · KC").second, "TE · KC");
  // Long surnames of the big 4 step a size down and are never shortened.
  for (const n of ["Antetokounmpo", "Ekman-Larsson", "Smith-Njigba", "Valdes-Scantling", "Kuroda-Grauer"]) {
    const c = chipLines(n, "7", null);
    assert.equal(c.name, n);
    assert.equal(c.long, true);
    assert.equal(c.second, "#7");
  }
  assert.equal(chipLines("Allen", "17", null).long, false);
});

test("a call settled before the final is said settled, never past a held score (lane 6 part 60)", () => {
  // Bills 7-3 up after the 1st, Chiefs 10-7 at the half, Bills 14-10 in the 3rd.
  const third = { ...BK, live: true, sides: [{ id: "buf", short: "Bills", score: 14 }, { id: "kc", short: "Chiefs", score: 10 }], ends: [{ buf: 7, kc: 3 }, { buf: 7, kc: 10 }] };
  const half = (mine, game = third, more = {}) => sportGlance({ ...call(game, null, { league: "football/nfl", ...more }), picks: [{ answer: "side", event: "bk", mine, q: "part.h1", outcome: "waiting" }] });
  assert.equal(half("kc").line, "Right · you said Chiefs");
  assert.equal(half("kc").outcome, "right");
  assert.equal(half("buf").line, "Wrong · you said Bills", "the half's, though the Bills lead now");
  assert.equal(half("kc", third, { held: () => true }).line, "Your pick: Chiefs · game score hidden");
  assert.equal(half("kc", { ...third, ends: third.ends.slice(0, 1) }).line, "Your pick: Chiefs · under way", "the half still on");
  assert.equal(half("kc", { ...third, ends: undefined }).line, "Your pick: Chiefs · under way", "no line score read");
  const tied = half("kc", { ...third, ends: [{ buf: 7, kc: 3 }, { buf: 10, kc: 10 }] });
  assert.equal(tied.line, "No winner · it doesn't count");
  assert.equal(tied.noContest, true);
  const total = (mine, line, more = {}) => sportGlance({ ...call(third, null, { league: "football/nfl", ...more }), picks: [{ answer: "overUnder", event: "bk", mine, line, q: "total", outcome: "waiting" }] });
  assert.equal(total("over", 20.5).line, "Right · you said Over 20.5");
  assert.equal(total("under", 20.5).line, "Wrong · you said Under 20.5");
  assert.equal(total("over", 41.5).line, "Your pick: Over 41.5 · 24 so far");
  assert.equal(total("over", 20.5, { held: () => true }).line, "Your pick: Over 20.5 · game score hidden");
  assert.equal(matchupWords([half("kc"), total("over", 41.5)]), "1 of 1 right · 1 to go");
  assert.equal(matchupWords([half("kc"), total("over", 41.5), sportGlance(call(third, "buf"))]), "1 of 1 right · Bills lead by 4", "the game's score stays beside what's settled");
});

test("a call on a player's number says it so far (lane 6 part 62): the one you named, or a star by his id; never held, 0 before he's in the box, nothing before the box is", () => {
  const live = { ...BK, live: true, sides: [{ id: "buf", short: "Bills", score: 14 }, { id: "kc", short: "Chiefs", score: 17 }], yards: { passing: { 4040715: 58, "jalen hurts": 58 }, receiving: {} } };
  const star = { answer: "overUnder", event: "bk", mine: "over", outcome: "waiting", q: "line.PYDS", line: 213.5, asked: "reach", stat: "PYDS", of: "espn:4040715" };
  const most = { answer: "person", event: "bk", mine: "c_1", name: "Jalen Hurts", number: "1", outcome: "waiting", q: "most.PYDS", stat: "PYDS", of: "Jalen Hurts" };
  const say = (pick, game, more = {}) => sportGlance(call(game, null, { picks: [pick], ...more })).line;
  assert.equal(say(star, live), "Your pick: 214 or more · 58 yds so far");
  assert.equal(say(most, live), "Your pick: Hurts #1 · 58 yds so far");
  assert.equal(say({ ...most, of: "Josh Allen", name: "Josh Allen", number: "17" }, live), "Your pick: Allen #17 · 0 yds so far");
  assert.equal(say(star, { ...live, yards: undefined }), "Your pick: 214 or more · under way");
  assert.equal(say(star, live, { held: () => true }), "Your pick: 214 or more · game score hidden");
});

test("a pick that counted in some of your games says how many (lane 6 part 62)", () => {
  assert.equal(calledSaid(["kc"], "kc"), "");
  assert.equal(calledSaid(["kc", "kc"], "kc"), " in each game");
  assert.equal(calledSaid(["kc", "buf", "kc"], "kc"), " in 2 of your 3 games");
  assert.equal(calledSaid(["kc", null], "kc"), " in 1 of your 2 games");
});

test("a sport's last week on the reveal says the week, its end slide who won (lane 6 part 62)", () => {
  const { lastWeekWords } = jiti("../src/lib/game/modules.ts");
  const row = (name, before, after, you = false) => ({ name, you, before: { total: before }, after: { total: after } });
  const rows = (b) => [row("Ann", 1024, 1239.26, true), row("Bo Hill", 878.5, 1069.5), row("Cy", 841.9, b)];
  assert.deepEqual(lastWeekWords(rows(1040.9)), { big: "215.3 points", fact: "The most this week" });
  assert.deepEqual(lastWeekWords(rows(1080)), { big: "215.3 points", fact: "Cy had the most this week, 238.1" });
  assert.equal(lastWeekWords([row("Ann", 0, 10, true), row("Bo Hill", 0, 10), row("Cy", 0, 10)]).fact, "Level with Bo and Cy for the most this week");
  assert.equal(lastWeekWords([row("Bo", 0, 10), row("Cy", 0, 9)]), null, "a watcher");
});

test("a drafted team where everyone scores is said as a lineup is, each one's points (lane 6 part 62)", () => {
  const { wholeTeamScores } = jiti("../src/lib/game/team-episode-breakdown.ts");
  assert.equal(wholeTeamScores({ hasRoster: true, counts: "all", scores: "stats" }), true);
  assert.equal(wholeTeamScores({ hasRoster: true, counts: "all", scores: "lasting" }), false, "a show's whole team tells who went home");
  assert.equal(wholeTeamScores({ hasRoster: true, counts: "best", scores: "stats" }), false);
});

test("a game over at your moment says who won on the watch along, never still a race (lane 6 part 62)", () => {
  const page = (rank) => ({ rank, facts: {}, get: "draft", main: "table", questions: [] });
  const row = (name, place, total, you = false) => ({ name, place, total, you });
  const v = (rows, rank = "total") => ({ over: true, table: rows, page: page(rank) });
  const roto = [row("Cy", 1, 23), row("Ann", 2, 20, true), row("Bo", 3, 17)];
  assert.deepEqual(endedLead(v(roto, "roto")), { line: "Cy won · 3 roto points ahead of you", fact: "Cy won · 3 roto points ahead of you", chip: "2nd" });
  assert.equal(endedLead(v([row("Cy", 1, 23, true), row("Ann", 2, 20)], "roto")).line, "You won by 3 roto points over Ann");
  const won = endedLead(v([row("Ann", 1, 1193.4, true), row("Cy", 2, 1006.7), row("Bo", 3, 1000)]));
  assert.deepEqual([won.chip, won.line], ["Won", "You won by 186.7 over Cy"]);
  const level = endedLead(v([row("Ann", 1, 10, true), row("Bo", 1, 10)]));
  assert.deepEqual([level.chip, level.line], ["Tied 1st", "You and Bo tied for 1st"]);
  // Beside the chip's place, what decided it, never the place again (lane 6 part 64).
  const rec = (r, wins, losses, ties = 0) => ({ ...r, record: { wins, losses, ties } });
  const cats = [rec(row("Bo", 1, 0), 33, 20, 1), rec(row("Cy", 2, 0), 32, 20, 2), rec(row("Ann", 3, 0, true), 22, 31, 1)];
  const lost = endedLead({ ...v(cats, "categories"), categories: { by: "categories" } });
  assert.deepEqual([lost.chip, lost.fact, lost.line], ["3rd", "Bo won · 33.5 categories to your 22.5", "Bo won · you were 3rd"]);
  assert.equal(endedLead(v(cats, "matchups")).fact, "Bo won · you won 22, lost 31, tied 1");
  const top = [rec(row("Ann", 1, 0, true), 33, 21), rec(row("Bo", 2, 0), 25, 29)];
  assert.equal(endedLead({ ...v(top, "categories"), categories: { by: "categories" } }).fact, "You won · 33 categories to Bo's 25");
  assert.equal(endedLead({ ...v(roto, "roto"), over: false }), null, "still on");
  assert.equal(endedLead(v([row("Cy", 1, 23), row("Bo", 2, 17)])), null, "a watcher");
  assert.equal(recapStanding({ table: [row("Ann", 1, 10, true), row("Bo", 2, 8)], you: { place: 1 }, players: 2, over: true }, 0).badge, "Won");
});

test("the recap's card says what yours did in it: who counts, best first; a week by categories against whom (lane 6 part 63)", () => {
  const { recapYours } = jiti("../src/lib/sports/game-glance.ts");
  const h = (name, points, bench = false) => ({ name, points, bench });
  assert.equal(recapYours({ team: [h("Brooks", 17.5), h("Alvarez", 22.7), h("Chen", 2.5), h("Diallo", 13.3)] }), "Alvarez 22.7, Brooks 17.5 and 2 more");
  assert.equal(recapYours({ team: [h("Brooks", 17.5), h("Alvarez", 22.7), h("Khan", 30, true)] }), "Alvarez 22.7 and Brooks 17.5", "the bench's points are nobody's");
  assert.equal(recapYours({ team: [h("Brooks", null)] }), null);
  assert.equal(recapYours({ team: [], n: 9, week: { episode: 6, against: "Bo Reed", median: false, won: 1, lost: 7, tied: 1 } }), "Took 1 of 9 against Bo");
});

test("a lineup against the others' middle leads nobody till the week is in (lane 6 part 63: \"You lead by 72.6\")", () => {
  const { liveWords } = jiti("../src/new/show/this-week.ts");
  const g = { lineup: { episode: 4, starters: ["a", "b"] }, cast: [{ id: "b", name: "Hector Garcia" }] };
  const live = { episode: 4, you: 72.6, them: null, players: { a: { state: "final", at: null, points: 72.6 }, b: { state: "pre", at: null, points: null } } };
  assert.equal(liveWords(g, live, null), "72.6 so far · Garcia to come");
  assert.match(liveWords(g, { ...live, them: 70 }, "Bo"), /^You lead by 2[.]6/);
});
