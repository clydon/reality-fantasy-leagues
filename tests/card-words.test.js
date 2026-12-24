// The Games tab's one card a game, in words and in order (src/new/show/card-words.ts; docs/design-round/tonight-a2/games-shape.md,
// PLAN-tonight-a2.md part 3): the total and its one gap, a finish, the last episode, a team's faces, a card's moves, an own-pace game's
// moment, the list's order and fold, and Tonight's one row for the swaps you can still make. Made-up games, no database. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const W = jiti("../src/new/show/card-words.ts");

test("the line: your total, then one gap with the unit said once", () => {
  assert.equal(W.totalAndGap(35, "1 point behind Riley"), "35 points · 1 behind Riley");
  assert.equal(W.totalAndGap(49, "2.5 points ahead of Jordan"), "49 points · 2.5 ahead of Jordan");
  assert.equal(W.totalAndGap(1, null), "1 point");
  assert.equal(W.totalAndGap(4, "2 lines behind Sam", "lines"), "4 lines · 2 behind Sam");
  assert.equal(W.totalAndGap(880, "380 ahead of Riley", "bank"), "Bank 880 · 380 ahead of Riley");
});

test("tied: the chip says it, so the line names who and never says tied (lane 7's tie rule)", () => {
  assert.equal(W.totalAndGap(35, "With Jordan"), "35 points · with Jordan");
  assert.doesNotMatch(W.totalAndGap(35, "With Jordan and 2 more"), /tied/i);
});

const seats = (rows) => rows.map(([name, place, total, more = {}]) => ({ name, place, total, you: name === "Alex", ...more }));

test("a finish: yours first, then who won it and with what", () => {
  assert.equal(W.finishFact(seats([["Riley", 1, 54], ["Alex", 2, 50], ["Sam", 3, 40]])), "50 points · Riley won with 54");
  assert.equal(W.finishFact(seats([["Alex", 1, 54], ["Riley", 2, 50]])), "54 points · 4 ahead of Riley");
  assert.equal(W.finishFact(seats([["Alex", 1, 54], ["Riley", 1, 54], ["Sam", 3, 40]])), "54 points · shared with Riley");
  assert.equal(W.finishFact(seats([["Ada", 1, 54, { bot: true }], ["Alex", 2, 50]])), "50 points · Ada, a bot, won with 54");
  assert.equal(W.finishFact(seats([["Alex", 1, 77.5]])), "77.5 points");
  // A pool's run in its own measure.
  assert.equal(W.finishFact(seats([["Riley", 1, 12], ["Sam", 2, 9], ["Alex", 3, 6]]), (n) => `${n} episodes survived`), "6 episodes survived · Riley won with 12");
});

const last = (over) => ({ ep: 8, words: "+5", tone: "up", moved: 0, unit: "pts", best: { name: "Riley", value: "+6" }, vs: null, score: null, pick: null, ...over });
const said = (n) => `${n.lead}${n.bold}${n.rest ? ` · ${n.rest}` : ""}`;

test("the last episode: whole words, never pts; the night's best, yours or level with it", () => {
  assert.equal(said(W.nightWords(last(), { kind: "points" })), "+5 points · best: Riley +6");
  assert.equal(said(W.nightWords(last({ words: "+1", unit: "pt" }), { kind: "points" })), "+1 point · best: Riley +6");
  assert.equal(said(W.nightWords(last({ best: { name: "You", value: "+5" } }), { kind: "points" })), "+5 points · the night's best");
  assert.equal(said(W.nightWords(last({ best: { name: "Alex", value: "+5" } }), { kind: "points" })), "+5 points · tied with Alex for best");
  assert.equal(said(W.nightWords(last({ words: "Won it", unit: "", best: { name: "You", value: "+5" } }), { kind: "week" })), "you won it");
  // Shared, it says so: nobody alone is the best of four level (lane 7 part 16's check).
  assert.equal(said(W.nightWords(last({ best: { name: "Riley", value: "+5", also: ["You"] } }), { kind: "points" })), "+5 points · tied with Riley for best");
  assert.equal(said(W.nightWords(last({ best: { name: "Riley", value: "+5", also: ["You", "Jordan", "Sam"], all: true } }), { kind: "points" })), "+5 points · same as everyone");
  assert.equal(said(W.nightWords(last({ best: { name: "Riley", value: "+6", also: ["Sam"] } }), { kind: "points" })), "+5 points · best: Riley and Sam +6");
  assert.equal(said(W.nightWords(last({ words: "Won it", unit: "", best: { name: "Riley", value: "+5", also: ["You"] } }), { kind: "week" })), "you and Riley won it");
  assert.equal(W.nightWords(last({ ep: 0 }), { kind: "points" }), null);
  assert.equal(W.nightWords(last({ moved: -1 }), { kind: "points" }).moved, -1);
});

test("head to head's night: with whom and each score, never T +4.5 to +4.5", () => {
  const h = (words, score, vs = "Sam") => said(W.nightWords(last({ words, score, vs, best: null, unit: "" }), { kind: "result" }));
  assert.equal(h("T", "+4.5 to +4.5"), "tied Sam · 4.5 each");
  assert.equal(h("W", "+7 to +4.5"), "beat Sam · 7 to 4.5");
  assert.equal(h("L", "+3 to −1"), "lost to Sam · 3 to −1");
  assert.equal(h("–", null, null), "no matchup");
  const middle = { last: { result: "win", vs: null, by: 2 } };
  assert.equal(said(W.nightWords(last({ words: "W", score: null, vs: null, best: null }), { kind: "result", match: middle })), "beat the middle by 2");
});

test("a pool's night names the pick; lives and lines in words", () => {
  const n = (words, x) => said(W.nightWords(last({ words, best: null, unit: "" }), { kind: "night", ...x }));
  assert.equal(n("Stayed", { pick: "Jelly" }), "Jelly stayed");
  assert.equal(n("Went home", { pick: "Danny" }), "Danny went home");
  assert.equal(n("No pick", {}), "no pick");
  assert.equal(n("Out", { alive: true }), "out of lives");
  assert.equal(said(W.nightWords(last({ words: "−1 life", best: null, unit: "" }), { kind: "lives" })), "lost 1 life");
  assert.equal(said(W.nightWords(last({ words: "No lives lost", best: null, unit: "" }), { kind: "lives" })), "no lives lost");
  assert.equal(said(W.nightWords(last({ words: "+1 line", best: null, unit: "" }), { kind: "lines" })), "+1 line");
  // A bingo game's table carries no week: its square says the lines.
  assert.equal(said(W.nightWords(last({ words: "No lines", best: null, unit: "" }), { kind: "lines", lines: 6 })), "+6 lines");
  assert.equal(said(W.nightWords(last({ words: "No lines", best: null, unit: "" }), { kind: "lines", lines: 0 })), "no lines");
});

test("a market's night is money, and nothing moved is said", () => {
  assert.equal(said(W.nightWords(last({ words: "−4", unit: "", best: { name: "Riley", value: "+16" } }), { kind: "points", money: true })), "−$4 · best: Riley +$16");
  assert.equal(said(W.nightWords(last({ words: "0", unit: "", best: null }), { kind: "points" })), "no change");
});

const cast = ["Jelly", "Sharonda", "Danny", "Jenna", "Eric", "Mike", "Devin", "Thien"].map((name, i) => ({ id: `c${i}`, name, left: false, out: null }));
const gone = (id, out, more = {}) => cast.map((c) => (c.id === id ? { ...c, left: true, out, ...more } : c));

test("a team: still in first, who's gone last and marked only in the episode they left", () => {
  const two = gone("c2", 8).map((c) => (c.id === "c3" ? { ...c, left: true, out: 4 } : c));
  const t = W.teamFaces(two, ["c3", "c2", "c0", "c1"], 8, (c) => c.name);
  assert.deepEqual(t.shown.map((x) => [x.c.name, x.gone, x.just]), [["Jelly", false, false], ["Sharonda", false, false], ["Danny", true, true], ["Jenna", true, false]]);
  assert.equal(t.more, 0);
  assert.equal(t.label, "Your team, 2 of 4 still in: Jelly, Sharonda, Danny out Ep 8, Jenna out Ep 4");
  // The season's winner left on the finale and isn't gone.
  assert.equal(W.teamFaces(gone("c1", 13, { won: true }), ["c1"], -1, (c) => c.name).shown[0].gone, false);
});

test("a team of six is whole; past that five and how many more, never and 1 more", () => {
  const ids = cast.map((c) => c.id);
  assert.equal(W.teamFaces(cast, ids.slice(0, 6), 8, (c) => c.name).shown.length, 6);
  const seven = W.teamFaces(cast, ids.slice(0, 7), 8, (c) => c.name);
  assert.deepEqual([seven.shown.length, seven.more], [5, 2]);
});

const now = (over) => ({ ep: 9, state: "none", title: "", sub: "", editor: null, opponent: null, short: "", thin: null, locks: null, ...over });
const mv = (over) => ({ kind: "lineup", title: "Your Ep 9 lineup", line: "Change until Wed 8:00 PM", faces: ["c4", "c5", "c6"], out: [], empty: 0, action: "Edit", due: false, go: { tab: "lineup" }, ...over });
const nameOf = (id) => cast.find((c) => c.id === id).name;
const moves = (ms, n = now(), x = {}) => W.cardMoves(ms, n, { name: nameOf, ...x });

test("a set lineup says who starts; a due move uses the strip's words", () => {
  const [set] = moves([mv()], now({ state: "set", title: "Lineup set", editor: "lineup" }));
  assert.equal(set.title, "Eric, Mike and Devin start");
  assert.equal(set.set, true);
  assert.equal(moves([mv({ faces: cast.map((c) => c.id) })])[0].title, "8 starting");
  const [due] = moves([mv({ kind: "pick", title: "Pick a survivor for Ep 9", faces: [], due: true, action: "Pick", go: { tab: "pool" } })], now({ state: "due", title: "Pick who stays", editor: "pick" }));
  assert.equal(due.title, "Pick who stays");
  assert.deepEqual([due.due, due.set], [true, false]);
});

test("an auction's bids are due till they're in, then ticked as anything made is", () => {
  const bids = (o) => mv({ kind: "draft", faces: [], go: { href: "/d" }, ...o });
  const [due] = moves([bids({ title: "Place your bids", line: "$100 for a team of 4, in secret", action: "Bid", due: true })]);
  assert.deepEqual([due.title, due.action, due.due, due.set], ["Place your bids", "Bid", true, false]);
  const [made] = moves([bids({ title: "Your bids are in", line: "Waiting for Sam · change until everyone's in", action: "Change" })]);
  assert.deepEqual([made.action, made.due, made.set], ["Change", false, true]);
});

test("at your own pace a move waits until you start watching, never a clock; a lineup too few can fill says so", () => {
  const pick = mv({ kind: "pick", title: "Pick a survivor for Ep 9", line: "Locks Tue 3:34 PM", faces: [], due: true, action: "Pick", go: { tab: "pool" } });
  assert.equal(moves([pick], now({ state: "due", title: "Pick who stays" }), { own: true })[0].line, "Until you start watching");
  assert.equal(moves([pick], now({ state: "due", title: "Pick who stays" }))[0].line, "By Tue 3:34 PM");
  // A lineup with a gap is an action with what's missing beside it, never "Lineup 1 short" (the walk, 2026-12-23).
  const gap = mv({ title: "Set your Ep 9 lineup", line: "Locks Tue 3:34 PM", due: true, action: "Set" });
  const said = (x) => (({ title, line }) => [title, line])(moves([gap], now({ state: "due", title: "Lineup 1 short", editor: "lineup" }), x)[0]);
  assert.deepEqual(said(), ["Set your lineup", "1 place empty · by Tue 3:34 PM"]);
  assert.deepEqual(said({ own: true }), ["Set your lineup", "1 place empty · until you start watching"]);
  assert.equal(moves([mv()], now(), { own: true })[0].line, "Change it until you start watching");
  const [thin] = moves([mv({ faces: ["c4"] })], now({ state: "set", title: "1 of 3 starting", thin: { still: 1, of: 5 }, editor: "lineup" }));
  assert.deepEqual([thin.title, thin.line, thin.set], ["1 of 3 starting", "Only 1 of your 5 is still in", false]);
});

test("what's due leads, then an add/drop window beside the week's own move; a window for later is never on it", () => {
  const swap = mv({ kind: "swaps", title: "Optional add/drops open", action: "Add/drop", faces: ["c0"], go: { href: "/w" } });
  const later = mv({ kind: "swaps", title: "Add/drops open after Ep 10", action: "How", faces: ["c0"], go: { href: "/w" } });
  const claim = mv({ kind: "waivers", title: "Replace Danny", action: "Claim", due: true, faces: ["c2", "c0"], out: ["c2"], go: { href: "/w" } });
  assert.deepEqual(moves([swap, mv()]).map((m) => m.title), ["Eric, Mike and Devin start", "You can still swap a player"]);
  assert.deepEqual(moves([swap, mv()]).map((m) => m.optional), [false, true]);
  assert.equal(moves([mv({ ...swap, line: "Until Wed 6:29 PM · swap up to 1" })])[0].line, "Until Wed 6:29 PM · 1 swap");
  assert.deepEqual(moves([claim, mv(), swap]).map((m) => m.title), ["Replace Danny", "You can still swap a player"]);
  assert.deepEqual(moves([mv(), later]).map((m) => m.title), ["Eric, Mike and Devin start"]);
  assert.deepEqual(moves([later]), []);
  // Said once over the games ("If you like"), it's off the card.
  assert.deepEqual(moves([claim, swap], now(), { liked: true }).map((m) => m.title), ["Replace Danny"]);
  assert.deepEqual(moves([]), []);
});

test("results to reveal first are said once for the list, never on a card", () => {
  const first = mv({ title: "Reveal Ep 7 first", line: "Who went home decides who you can start", action: "Open", faces: [] });
  assert.deepEqual(moves([first]), []);
  assert.deepEqual(moves([first], now({ state: "locked", title: "Lineup locked", editor: "lineup" })), []);
});

test("a sheet of questions and a card come from the glance; one answer is named", () => {
  const [due] = moves([], now({ state: "due", title: "Answer 4 questions", editor: "answers" }), { until: "Locks Wed 8 PM" });
  assert.deepEqual([due.title, due.line, due.action, due.due], ["Answer 4 questions", "Locks Wed 8 PM", "Answer", true]);
  const [set] = moves([], now({ state: "set", title: "Answered", editor: "answers" }), { said: "Danny Kilby" });
  assert.deepEqual([set.title, set.action, set.set], ["Your answer: Danny", "Change", true]);
  assert.equal(moves([], now({ state: "due", title: "Tick your card", editor: "tick" }))[0].action, "Open");
  // A card is ticked as it airs: its airtime is no lock.
  assert.equal(moves([], now({ state: "due", title: "Tick your card", sub: "Tick a square when it happens", editor: "tick" }), { until: "Locks Wed 8 PM" })[0].line, "Tick a square when it happens");
});

const pace = (p, over = {}) => ({ archived: false, yourRole: "player", catchUp: { week: 4, latest: 8 }, pace: { others: [], last: 13, team: null, draft: null, gather: null, ...p }, ...over });
const paced = (g) => W.paceMove(g, (n) => `Episode ${n}`, { draftHref: "/draft", waiversHref: "/waivers" });

test("an own-pace game's moment is its card's move: draft, team, waivers together", () => {
  assert.equal(paced(pace({})), null);
  assert.deepEqual([paced(pace({ draft: "waiting" })).due, paced(pace({ draft: "waiting" })).action], [false, "Draft room"]);
  const runs = paced(pace({ draft: "waiting" }, { yourRole: "commissioner" }));
  assert.deepEqual([runs.due, runs.action, runs.go], [true, "Start the draft", { start: "draft" }]);
  assert.equal(paced(pace({ draft: "live" })).title, "The draft's on");
  assert.match(paced(pace({ team: { need: 3, pool: [] } })).line, /^3 from who was still in before Episode 4/);
  const wait = paced(pace({ gather: { episode: 4, lost: [{ name: "Jenna Roe", team: "Sam", yours: false }], waiting: ["Riley", "Jordan"], open: false } }));
  assert.equal(wait.line, "Jenna went home from Sam's team. Wait for Riley and Jordan before you watch on, so it's fair");
  assert.equal(wait.title, "Replacements after Episode 4");
  assert.deepEqual([wait.due, wait.action], [false, null]);
  const open = paced(pace({ gather: { episode: 4, lost: [{ name: "Jenna Roe", team: "You", yours: true }], waiting: [], open: true } }));
  assert.deepEqual([open.due, open.title, open.action], [true, "Everyone's here: choose who comes in", "Choose"]);
  // Everyone's there and nobody of yours left: theirs to choose, nothing due of you.
  const theirs = paced(pace({ gather: { episode: 4, lost: [{ name: "Jenna Roe", team: "Sam", yours: false }], waiting: [], open: true } }));
  assert.deepEqual([theirs.due, theirs.title, theirs.action], [false, "Replacements after Episode 4", "See"]);
  assert.equal(paced(pace({ draft: "live" }, { archived: true })), null);
  // And it stands alone on the card: nothing else can be set until it's done.
  assert.equal(moves([mv()], now(), { pace: runs }).length, 1);
});

test("a live game's due move comes before an own-pace game's step on the strip; one that waits, or can't be said, doesn't", () => {
  const due = { late: false, waits: false };
  assert.equal(W.liveMoveDue(null, false, [due]), true);
  assert.equal(W.liveMoveDue(null, false, []), false, "nothing live due: your own pace leads");
  assert.equal(W.liveMoveDue(null, false, [{ late: false, waits: true }]), false, "after a reveal: not due yet");
  assert.equal(W.liveMoveDue(null, true, [due]), false, "the strip only says Locked for Ep 9");
  assert.equal(W.liveMoveDue("due", false, []), true);
  assert.equal(W.liveMoveDue("set", false, [due]), false);
  assert.equal(W.liveMoveDue("locked", false, [due]), false);
});

test("a cut or the playoffs is a line between two standings rows; a race's finish isn't", () => {
  const ids = ["a", "b", "c", "d", "e"];
  assert.deepEqual(W.lineMarks(ids, ids, [{ kind: "playoffs", label: "Top 4 make the playoffs", after: 4 }]), [{ under: "d", kind: "playoffs", label: "Top 4 make the playoffs" }]);
  assert.deepEqual(W.lineMarks(ids, ids, [{ kind: "cut", label: "Cut after Ep 9", going: ["d", "e"], after: 3 }])[0].under, "c");
  // The ones going aren't the bottom of the table (it goes by the season, the cut by the points since the last one): no line, each row says it.
  assert.deepEqual(W.lineMarks(ids, ids, [{ kind: "cut", label: "x", going: ["a"] }]), []);
  // Rows left out: under the last one shown above it.
  assert.equal(W.lineMarks(ids, ["a", "b", "e"], [{ kind: "cut", label: "x", going: ["d", "e"], after: 3 }])[0].under, "b");
  assert.deepEqual(W.lineMarks(ids, ids, [{ kind: "finish", label: "First to 50", at: 50 }]), []);
});

const o = (id, over = {}) => ({ id, archived: false, over: false, quick: false, waits: false, started: true, from: 1, end: 13, ...over });

test("the order: one episode, a draft or team waiting, just ended, playing (soonest to end), later, ended before, archived", () => {
  const list = [o("season"), o("archived", { archived: true }), o("later", { started: false, from: 11 }), o("sooner", { end: 10 }), o("old", { over: true, end: 5 }), o("quick", { quick: true, end: 9 }), o("just", { over: true, end: 8 }), o("draft", { waits: true })];
  assert.deepEqual(W.orderGames(list, 8).map((g) => g.id), ["quick", "draft", "just", "sooner", "season", "later", "old", "archived"]);
  // The season over for everyone: as they came.
  assert.deepEqual(W.orderGames([o("a", { over: true }), o("b", { over: true })], 13).map((g) => g.id), ["a", "b"]);
});

test("five games, or four and a fold; a due one never folds, and one left over is shown", () => {
  const n = (k) => Array.from({ length: k }, (_, i) => i);
  assert.equal(W.foldGames(n(5), () => false).folded.length, 0);
  assert.deepEqual(W.foldGames(n(8), (g) => g === 6).shown, [0, 1, 2, 3, 6]);
  assert.equal(W.foldGames(n(6), (g) => g === 5).folded.length, 0);
  assert.equal(W.foldGames(n(8), () => false, true).folded.length, 0);
});

test("one-episode games with nothing to do are one row", () => {
  assert.deepEqual(W.waitingWords([18, 18, 19, 20], 19, "Ep"), { title: "4 one-episode games", line: "Results when you reveal Eps 18 and 19 · 1 opens after" });
  assert.deepEqual(W.waitingWords([18], 19, "Ep"), { title: "1 one-episode game", line: "Results when you reveal Ep 18" });
  assert.deepEqual(W.waitingWords([20, 20], 19, "Ep"), { title: "2 one-episode games", line: "Open once you've revealed the one before" });
});

test("Tonight's one row for the replacements due before you've caught up, however many games", () => {
  const ahead = W.waiversAheadWords([{ name: "Couch Cup", soFar: 1, window: null, revealFirst: 7 }, { name: "Rivals", soFar: 1, window: 2, revealFirst: 7 }], "Tue 8 PM", (k) => `Ep ${k}`);
  assert.deepEqual(ahead, { title: "Choose replacements by Tue 8 PM · 2 games", line: "2 spots to fill so far · you can swap up to 2 too · watch Ep 7 first" });
  // Nothing owed yet as far as you've seen: never a word that someone of yours has gone.
  assert.deepEqual(W.waiversAheadWords([{ name: "Couch Cup", soFar: 0, window: 2, revealFirst: 7 }], "Tue 8 PM", (k) => `Ep ${k}`), { title: "Any replacements by Tue 8 PM · Couch Cup", line: "you can swap up to 2 too · watch Ep 7 first" });
});

test("a finish says how it was won where it wasn't by a margin", () => {
  const seat = (name, place, total, you = false) => ({ name, you, place, total });
  const race = [seat("Riley Ross", 1, 51), seat("Alex", 2, 46, true)];
  assert.equal(W.finishFact(race, undefined, "reached 50 first"), "46 points · Riley reached 50 first");
  assert.equal(W.finishFact(race.map((s) => ({ ...s, you: !s.you })), undefined, "reached 50 first"), "51 points · reached 50 first");
  assert.equal(W.finishFact(race, undefined, "won · last one standing"), "46 points · Riley was the last one standing");
  assert.equal(W.finishFact(race.map((s) => ({ ...s, you: !s.you })), undefined, "won · last one standing"), "51 points · last one standing");
  // By a margin: the card's own words, with whom.
  assert.equal(W.finishFact(race, undefined, "won by 5 points"), "46 points · Riley won with 51");
  assert.equal(W.finishFact(race.map((s) => ({ ...s, you: !s.you })), undefined, "won by 5 points"), "51 points · 5 ahead of Alex");
  // Money keeps its sign, however it's compared.
  const market = [seat("Riley", 1, 56), seat("Alex", 2, 8, true)];
  assert.equal(W.finishFact(market, (n) => `$${n}`), "$8 · Riley won with $56");
  assert.equal(W.finishFact(market.map((s) => ({ ...s, you: !s.you })), (n) => `$${n}`), "$56 · $48 ahead of Alex");
  // Tied at the top, nobody reached it first.
  assert.equal(W.finishFact([seat("Riley", 1, 51), seat("Alex", 1, 51, true)], undefined, "reached 50 first"), "51 points · shared with Riley");
});

test("what waits on a reveal is one line however many games: the time, how many, one game's spots so far", () => {
  const g = (name, over = {}) => ({ name, closes: "2026-11-18T01:00:00Z", soFar: 0, swaps: 0, ...over });
  const said = (s) => s && `${s.lead}T${s.rest}`;
  assert.equal(W.seenStakes([]), null);
  assert.equal(said(W.seenStakes([g("Couch Cup", { soFar: 1 })])), "Couch Cup · choose replacements by T · 1 spot to fill so far");
  assert.equal(said(W.seenStakes([g("Couch Cup", { swaps: 2 })])), "Couch Cup · choose any replacements by T · you can swap up to 2 too");
  assert.equal(said(W.seenStakes([g("Couch Cup", { soFar: 1 }), g("Rivals"), g("Best Ball")])), "Choose replacements by T · 3 games");
  const two = W.seenStakes([g("Rivals"), g("Couch Cup", { closes: "2026-11-17T01:00:00Z" })]);
  assert.equal(two.at, "2026-11-17T01:00:00Z");
  assert.equal(said(two), "Choose any replacements by T · the first of 2 games");
});
