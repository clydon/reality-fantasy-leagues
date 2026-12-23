// A sports game's push at its final (src/lib/sports/game-push.ts; lane 6, BACKLOG 590 (a); the table in
// docs/design-round/l6-glance-spec.md): one at a Call it's final, one at a week's last final; the result for someone who sees it, the
// held line (sports are held by default) for everyone else. Pure: no database. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { finalPush } = jiti("../src/lib/sports/game-push.ts");

const EJ = { sides: [{ id: "phi", short: "Eagles", score: 24, winner: true }, { id: "nyj", short: "Jets", score: 17, winner: false }] };
const seats4 = [
  { name: "You", place: 1, you: true },
  { name: "Jordan", place: 1, you: false },
  { name: "Riley", place: 3, you: false },
  { name: "Sam", place: 4, you: false },
];
const call = (mine, outcome, more = {}) => ({
  shape: "call",
  game: EJ,
  pick: { mine, words: mine === "phi" ? "Eagles" : "Jets", outcome, side: true },
  seats: [],
  others: [{ name: "Riley", mine: "nyj" }, { name: "Sam", mine: "nyj" }, { name: "Jordan", mine: "phi" }],
  ...more,
});

test("a Call it: held by default, then right or wrong with the score and who had the other side", () => {
  const right = finalPush(call("phi", "right"));
  assert.deepEqual(right.held, { title: "Eagles at Jets is over", body: "Your pick's result is hidden" });
  assert.deepEqual(right.result, { title: "You were right: Eagles won", body: "24 to 17 · Riley and Sam had the Jets" });
  const wrong = finalPush({ ...call("nyj", "wrong"), others: [{ name: "Alex", mine: "phi" }] });
  assert.deepEqual(wrong.result, { title: "You were wrong: Eagles won", body: "24 to 17 · Alex had the Eagles" });
  assert.equal(finalPush({ ...call("phi", "right"), others: [] }).result.body, "24 to 17", "nobody on the other side: the score alone");
});

test("a Call it: nothing before it's settled or without a pick; a tie and a called-off game say so", () => {
  assert.equal(finalPush(call("phi", "waiting")), null);
  assert.equal(finalPush({ ...call("phi", "right"), pick: null }), null);
  const level = { sides: [{ id: "phi", short: "Eagles", score: 20 }, { id: "nyj", short: "Jets", score: 20 }] };
  assert.deepEqual(finalPush({ ...call("phi", "off"), game: level }).result, { title: "Eagles at Jets ended in a tie", body: "20 to 20 · no winner, no points" });
  assert.deepEqual(finalPush({ ...call("phi", "off"), game: { sides: EJ.sides.map((s) => ({ ...s, score: null, winner: null })) } }).result, { title: "Eagles at Jets was called off", body: "Your pick doesn't count" });
});

test("a Call it on a line: what you said, then the game", () => {
  const over = finalPush({ ...call("over", "right"), pick: { mine: "over", words: "Over 41.5", outcome: "right", side: false } });
  assert.deepEqual(over.result, { title: "Right: you said Over 41.5", body: "Eagles at Jets, 24 to 17" });
});

test("two calls alike on one game: the line under each, held or said, names which of the couch's games it is", () => {
  const line = (which) => finalPush({ ...call("over", "wrong"), which, pick: { mine: "over", words: "Over 6.5", outcome: "wrong", side: false } });
  const [a, b] = [line("Over/under"), line("More than 6 goals?")];
  assert.equal(a.result.title, b.result.title);
  assert.equal(a.result.body, "Over/under · Eagles at Jets, 24 to 17");
  assert.equal(b.result.body, "More than 6 goals? · Eagles at Jets, 24 to 17");
  const half = finalPush({ ...call("nyj", "wrong"), which: "Who wins the 1st half?", pick: { mine: "nyj", words: "Jets", outcome: "wrong", side: false, part: true } });
  assert.equal(half.result.body, "Who wins the 1st half? · Eagles at Jets", "the game's final isn't the half's");
  assert.equal(finalPush({ ...call("under", "wrong"), which: "More than 44 points?", pick: { mine: "under", words: "44 or fewer", outcome: "wrong", side: false, total: true } }).result.body, "More than 44 points? · Eagles at Jets, 41 in all");
  assert.equal(b.held.body, "More than 6 goals? · your pick's result is hidden");
});

test("a Game-night draft's final: the matchup, the couch's game on it and how it ended; held, nothing of it", () => {
  const { gameEndPush } = jiti("../src/lib/sports/game-push.ts");
  assert.deepEqual(gameEndPush({ game: "Bills at Chiefs", which: "A draft", standing: "Sam won · you were 2nd" }), {
    result: { title: "Bills at Chiefs · Sam won · you were 2nd", body: "A draft" },
    held: { title: "Bills at Chiefs is over", body: "A draft · your result is hidden" },
  });
  assert.equal(gameEndPush({ game: "Bills at Chiefs", which: "A draft", standing: null }), null);
});

test("a week: held by default; won, tied and lost in the composer's words, the tally and who was next", () => {
  const week = (seats, right = 5) => finalPush({ shape: "week", week: "Week 12 picks", right, of: 7, seats });
  assert.deepEqual(week(seats4).held, { title: "Results ready: Week 12 picks", body: "Your result is hidden" });
  assert.deepEqual(week(seats4).result, { title: "You and Jordan tied for 1st", body: "Week 12 picks · 5 of 7 right" });
  const won = [{ name: "You", place: 1, you: true }, { name: "Jordan", place: 2, you: false }, { name: "Riley", place: 3, you: false }];
  assert.deepEqual(week(won).result, { title: "You won Week 12 picks", body: "5 of 7 right · Jordan 2nd" });
  const lost = [{ name: "Jordan", place: 1, you: false }, { name: "You", place: 2, you: true }, { name: "Riley", place: 3, you: false }];
  assert.deepEqual(week(lost, 4).result, { title: "Jordan won Week 12 picks", body: "You were 2nd · 4 of 7 right" });
  const tiedSecond = [{ name: "You", place: 1, you: true }, { name: "Jordan", place: 2, you: false }, { name: "Riley", place: 2, you: false }];
  assert.equal(week(tiedSecond).result.body, "5 of 7 right · Jordan and Riley tied 2nd");
  const all = [{ name: "You", place: 1, you: true }, { name: "Jordan", place: 1, you: false }];
  assert.deepEqual(week(all).result, { title: "Everyone tied Week 12 picks", body: "5 of 7 right" });
  const many = ["A", "B", "C", "D"].map((n) => ({ name: n, place: 1, you: false }));
  assert.equal(week([...many, { name: "You", place: 5, you: true }]).result.title, "A, B and 2 more tied for 1st");
});

test("no push words ever say a code or 'pts'", () => {
  const lines = [finalPush(call("phi", "right")), finalPush({ shape: "week", week: "Week 12 picks", right: 5, of: 7, seats: seats4 })].flatMap((x) => [x.result, x.held]);
  for (const l of lines) assert.doesNotMatch(`${l.title} ${l.body}`, /\bT\d|\bpts\b/);
});

// Before the locks (BACKLOG 590 (a)'s rest): the spec's three lines, in the reader's zone.
const { picksOpenPush, pickLeftPush, callDuePush, lockWords } = jiti("../src/lib/sports/game-push.ts");
const NOW = new Date("2026-11-24T15:00:00Z"); // Tue 10:00 AM in New York

test("a lock: its time the same day, else its weekday too", () => {
  assert.equal(lockWords(new Date("2026-11-25T01:20:00Z"), NOW), "8:20 PM", "Tue 8:20 PM in New York: the same day");
  assert.equal(lockWords(new Date("2026-11-27T01:15:00Z"), NOW), "Thu 8:15 PM");
  assert.equal(lockWords(new Date("2026-11-25T01:20:00Z"), NOW, "America/Los_Angeles"), "5:20 PM", "the reader's own zone");
});

test("picks open, one pick left, a Call it due: the spec's words", () => {
  assert.deepEqual(picksOpenPush({ week: "Week 12 picks", games: 7, firstLock: new Date("2026-11-27T01:15:00Z"), now: NOW }), { title: "Week 12 picks are open", body: "7 games, first locks Thu 8:15 PM" });
  const sun = new Date("2026-11-29T18:00:00Z");
  assert.deepEqual(pickLeftPush({ week: "Week 12 picks", left: 1, lock: sun, soonest: ["Steelers at Packers"], now: NOW }), { title: "1 pick left · locks Sun 1:00 PM", body: "Week 12 picks: Steelers at Packers" });
  assert.deepEqual(pickLeftPush({ week: "Week 12 picks", left: 3, lock: sun, soonest: ["Steelers at Packers", "Bears at Lions"], now: NOW }), { title: "3 picks left · first locks Sun 1:00 PM", body: "Week 12 picks: Steelers at Packers and Bears at Lions" });
  assert.deepEqual(pickLeftPush({ week: "Week 12 picks", left: 3, lock: sun, soonest: ["Cowboys at Giants", "Bears at Lions", "Rams at 49ers"], now: NOW }), { title: "3 picks left · locks Sun 1:00 PM", body: "Week 12 picks: Cowboys at Giants, Bears at Lions and 1 more" });
  assert.deepEqual(callDuePush({ ask: "Who wins?", game: "Eagles at Jets", picked: ["Riley", "Sam"], lock: new Date("2026-11-25T01:20:00Z"), now: NOW }), { title: "Who wins Eagles at Jets?", body: "Riley and Sam picked · locks 8:20 PM" });
  assert.equal(callDuePush({ ask: "Who wins?", game: "Eagles at Jets", picked: [], lock: new Date("2026-11-25T01:20:00Z"), now: NOW }).body, "locks 8:20 PM", "nobody's picked: the lock alone");
});

test("a season-long game's week (lane 6 part 15): by categories, by points, roto, the end, held", () => {
  const { weekResultPush } = jiti("../src/lib/sports/game-push.ts");
  const base = { week: "Week 4", name: "Couch Cup", over: false, place: 2, tied: false, standing: "2nd · 4 behind Ann" };
  const cats = (won, lost, more = {}) => weekResultPush({ ...base, cats: { against: "Cy Young", median: false, won, lost, n: 9, ...more } });
  assert.deepEqual(cats(8, 1).result, { title: "Week 4 · You beat Cy", body: "Couch Cup · you took 8 of 9 categories · you're 2nd" });
  assert.deepEqual(cats(3, 6).result.title, "Week 4 · You lost to Cy");
  assert.deepEqual(cats(4, 4).result.title, "Week 4 · You tied Cy");
  // Against the middle, as the glances say it (lane 6 part 47: it said "Top half").
  assert.deepEqual(cats(7, 2, { against: null, median: true }).result.title, "Week 4 · You beat the middle");
  assert.deepEqual(cats(8, 1).held, { title: "Week 4's result is ready", body: "Couch Cup · your result is hidden" });
  const h2h = (more) => weekResultPush({ ...base, h2h: { against: "Cy", median: false, round: null, result: "win", points: 112.4, theirs: 98.2, ...more } });
  assert.deepEqual(h2h({}).result, { title: "Week 4 · You beat Cy", body: "Couch Cup · 112.4 to 98.2 · you're 2nd" });
  assert.equal(h2h({ result: "loss", points: 98, theirs: 112 }).result.body, "Couch Cup · 98 to 112 · you're 2nd", "whole points whole");
  // The playoffs as the page names them (lane 6 part 16): a round's number, never the seed's place; the championship's result the title.
  assert.equal(h2h({ round: 1 }).result.body, "Couch Cup · playoffs round 1 · 112.4 to 98.2");
  assert.deepEqual(h2h({ round: 2, final: true }).result, { title: "Week 4 · You won the championship", body: "Couch Cup · beat Cy · 112.4 to 98.2" });
  assert.deepEqual(h2h({ round: 2, final: true, result: "loss", points: 98.2, theirs: 112.4 }).result, { title: "Week 4 · You lost the championship", body: "Couch Cup · lost to Cy · 98.2 to 112.4" });
  assert.equal(h2h({ result: null }), null, "a week not scored (or a bye) says nothing");
  // The season's end by its championship (lane 6 part 47), to the two in it; anyone else the standing.
  const ended = (more) => weekResultPush({ ...base, over: true, standing: "Ann won · you were 2nd", h2h: { against: "Ann Avery", median: false, round: 1, final: true, result: "loss", points: 142.9, theirs: 151.8, ...more } }).result;
  assert.deepEqual(ended({}), { title: "Couch Cup is over", body: "Ann won the championship · beat you 151.8 to 142.9" });
  assert.equal(ended({ against: "Bo", result: "win", points: 151.8, theirs: 142.9 }).body, "You won the championship · beat Bo 151.8 to 142.9");
  assert.equal(ended({ final: false }).body, "Ann won · you were 2nd");
  // The week that seeds the playoffs (lane 6 part 47): what's next, never the seed ("you're 2nd" the week Bo made the championship).
  const seeded = (next) => weekResultPush({ ...base, next, h2h: { against: "Ann Avery", median: false, round: null, result: "win", points: 152.3, theirs: 148.9 } }).result.body;
  assert.equal(seeded({ round: "Final", vs: "Ann Avery", out: false }), "Couch Cup · 152.3 to 148.9 · you play Ann for the title");
  assert.equal(seeded({ round: "Semifinal", vs: "Cy", out: false }), "Couch Cup · 152.3 to 148.9 · Semifinal against Cy next");
  assert.equal(seeded({ round: null, vs: null, out: true }), "Couch Cup · 152.3 to 148.9 · out of the playoffs");
  assert.equal(seeded({ round: null, vs: "Cy", out: false }), "Couch Cup · 152.3 to 148.9 · you're 2nd", "a regular week: the place");
  assert.equal(weekResultPush({ ...base, h2h: { against: null, median: true, round: null, result: "loss", points: 146.7, theirs: 150.6 } }).result.title, "Week 4 · You lost to the middle");
  assert.equal(weekResultPush({ ...base, tied: true, h2h: { against: "Cy", median: false, round: null, result: "tie", points: 100, theirs: 100 } }).result.body, "Couch Cup · 100 to 100 · you're tied 2nd");
  assert.deepEqual(weekResultPush({ ...base, standing: "3rd · 4 roto points behind Cy" }).result, { title: "Week 4 · You're 3rd", body: "Couch Cup · 4 roto points behind Cy" });
  // Best ball's week (lane 6 S6): what counted before the gap; a whole team "your team".
  assert.deepEqual(weekResultPush({ ...base, standing: "1st · 126.9 points ahead of Bo", points: { points: 192.2, best: 9 } }).result, { title: "Week 4 · You're 1st", body: "Couch Cup · your best 9 scored 192.2 · 126.9 points ahead of Bo" });
  assert.equal(weekResultPush({ ...base, standing: "2nd · 4 points behind Cy", points: { points: 31, best: null } }).result.body, "Couch Cup · your team scored 31 · 4 points behind Cy");
  const end = weekResultPush({ ...base, over: true, standing: "You won · 20 categories won, 15 lost, 1 tied" });
  assert.deepEqual(end, { result: { title: "Couch Cup is over", body: "You won · 20 categories won, 15 lost, 1 tied" }, held: { title: "Couch Cup's result is ready", body: "Your result is hidden" } });
});

test("squares: a pay to its winner, the final to everyone (lane 6 part 15)", () => {
  const { payWords, squaresPayPush, squaresEndPush } = jiti("../src/lib/sports/game-push.ts");
  assert.equal(payWords(1, "quarter"), "the 1st quarter");
  assert.equal(payWords(2, "quarter"), "the half", "football's 2nd quarter ends the half");
  assert.equal(payWords("half", "quarter"), "the half");
  assert.equal(payWords(3, "quarter"), "the 3rd quarter");
  assert.equal(payWords("final"), "the final score");
  assert.deepEqual(squaresPayPush({ game: "Bills at Chiefs", at: "the half", digits: "7–3", points: 1 }), { title: "Bills at Chiefs · Your square won the half", body: "Squares · 7–3 · 1 point" });
  const end = (won, leader) => squaresEndPush({ game: "Bills at Chiefs", name: "Squares", won, leader });
  assert.deepEqual(end([{ at: "the half", points: 1 }, { at: "the final", points: 2 }], null).result, { title: "Bills at Chiefs · You won 3 points", body: "Squares · the half and the final" });
  assert.deepEqual(end([], { name: "Sam", points: 3 }).result, { title: "Bills at Chiefs · Sam won 3 points", body: "Squares · none for you" });
  assert.deepEqual(end([{ at: "the half", points: 1 }], { name: "Sam and Jo", points: 2, each: true }).result, { title: "Bills at Chiefs · Sam and Jo won with 2 points each", body: "Squares · you had 1" });
  assert.deepEqual(end([], null).result, { title: "Bills at Chiefs is over", body: "Squares · no square won" });
  assert.deepEqual(end([], null).held, { title: "Bills at Chiefs is over", body: "Squares · your result is hidden" });
});

// Lane 6 part 50: a season won by weeks won tells who won the week, the season after (it said "Week 4 · You're 2nd", the season's place
// as the week's news).
test("a weekly high score's week: who won it, your score against the top, the season in weeks", () => {
  const { weekResultPush } = jiti("../src/lib/sports/game-push.ts");
  const base = { week: "Week 4", name: "Weekly high score", over: false, place: 2, tied: false, standing: "2nd · 1 week won · Ann has 3" };
  const at = (top, points = 142.9, standing = base.standing) => weekResultPush({ ...base, standing, points: { points, best: null, top } }).result;
  assert.deepEqual(at({ names: ["Ann Lee"], you: false, points: 151.82 }), { title: "Week 4 · Ann won the week", body: "Weekly high score · you scored 142.9 to Ann's 151.8 · 1 week won · Ann has 3" });
  assert.deepEqual(at({ names: [], you: true, points: 151.82 }, 151.82, "1st · 3 weeks won"), { title: "Week 4 · You won the week", body: "Weekly high score · 151.8, the top score · 3 weeks won" });
  assert.deepEqual(at({ names: ["Ann"], you: true, points: 150 }, 150, "Tied 1st · 2 weeks won"), { title: "Week 4 · You and Ann tied for the week", body: "Weekly high score · 150 each · 2 weeks won" });
  assert.equal(at({ names: ["Ann", "Cy"], you: false, points: 150 }).title, "Week 4 · Ann and Cy tied for the week");
  // Held: as every week.
  assert.deepEqual(weekResultPush({ ...base, points: { points: 142.9, best: null, top: { names: ["Ann"], you: false, points: 151.8 } } }).held, { title: "Week 4's result is ready", body: "Weekly high score · your result is hidden" });
  // Best ball (no `top`): its week as before.
  assert.equal(weekResultPush({ ...base, points: { points: 192.2, best: 9 } }).result.title, "Week 4 · You're 2nd");
});

test("several picks on one question, none right: nobody has a place, so how yours did", () => {
  const none = finalPush({ shape: "week", week: "Pick a few on Raptors at Wizards", right: 0, of: 3, seats: [] });
  assert.deepEqual(none.result, { title: "Pick a few on Raptors at Wizards: 0 of 3 right", body: "None of your picks came in" });
});
