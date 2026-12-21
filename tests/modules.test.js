// The game-type plan's composer (src/lib/game/modules.ts; docs/PLAN-game-types.md): its modules are the catalog's
// (tools/game-types/catalog.cjs), each at four sizes; every main block's page gets a lead; and the words every glance view says a game
// in keep the catalog's rules (one grammar for a place, "Tied 2nd" never "T2", "points" never "pts", the watcher's line rings nobody,
// nothing spoils before your reveal). Pure: no database. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const M = jiti("../src/lib/game/modules.ts");
const catalog = require("../tools/game-types/catalog.cjs");

test("the composer's modules are the catalog's, each with its group and four sizes", () => {
  const ids = Object.keys(M.MODULES).sort();
  assert.deepEqual(ids, catalog.MODULES.map((m) => m.id).sort());
  for (const m of catalog.MODULES) {
    assert.equal(M.MODULES[m.id].group, m.group === "lead" ? "lead" : m.group, `${m.id}'s group`);
    assert.deepEqual(Object.keys(M.MODULES[m.id].sizes).sort(), ["C", "E", "F", "G"], `${m.id}'s sizes`);
  }
});

const page = (over) => ({ main: "team", rank: "total", get: "draft", places: [], questions: [], facts: { start: null, each: null, raceTo: null, bank: null, captainTimes: null, lives: null, perPick: null, buyback: null, mulligans: null, waysOut: null, overallBy: null, closes: "start", cut: null, teams: null, playoffs: null, times: null }, ...over, facts: { start: null, raceTo: null, bank: null, captainTimes: null, lives: null, buyback: null, mulligans: null, cut: null, teams: null, times: null, ...(over?.facts ?? {}) } });

test("the lead comes from how the game ranks", () => {
  assert.equal(M.leadOf(page({})), "points-race");
  assert.equal(M.leadOf(page({ rank: "streak", main: "ladder" })), "streak");
  assert.equal(M.leadOf(page({ rank: "standing", main: "ladder" })), "still-in");
  assert.equal(M.leadOf(page({ rank: "matchups", main: "matchup" })), "head-to-head");
  assert.equal(M.leadOf(page({ rank: "coop", main: "together" })), "co-op");
  assert.equal(M.leadOf(page({ main: "race", facts: { raceTo: 50 } })), "race");
  assert.equal(M.leadOf(page({ rank: "weeks", main: "week" })), "weeks-won");
});

test("a game's modules: a lineup's bench, a pool's pick, Outlast's team, and the lifecycle card by state", () => {
  const lineup = M.modulesOf(page({ facts: { start: 3 }, places: ["move:draft"] }), "mid");
  assert.deepEqual(lineup.yours.slice(0, 3), ["draft-board", "lineup", "bench-left"]);
  assert.equal(lineup.life, null);
  const pool = M.modulesOf(page({ main: "ladder", rank: "streak", get: "pick", places: ["badge:used"] }), "final");
  assert.equal(pool.lead, "streak");
  assert.ok(pool.yours.includes("pool-pick"));
  assert.ok(pool.marks.includes("used"));
  assert.equal(pool.life, "finale-card");
  const outlast = M.modulesOf(page({ facts: { scoreBy: "place" } }), "end");
  assert.ok(outlast.yours.includes("team-roster"));
  assert.equal(outlast.life, "end-card");
  assert.equal(M.modulesOf(page({}), "before").life, "before-start");
  assert.equal(M.modulesOf(page({}), "archived").life, "archived");
});

test("the lifecycle state, as the person looking has seen it", () => {
  assert.equal(M.lifeOf({ archived: true, over: true, through: 13, from: 1 }), "archived");
  assert.equal(M.lifeOf({ over: true, through: 13, from: 1 }), "end");
  assert.equal(M.lifeOf({ drafting: true, through: 0, from: 1 }), "draft");
  assert.equal(M.lifeOf({ through: 5, from: 6 }), "before");
  assert.equal(M.lifeOf({ through: 5, from: null }), "before");
  assert.equal(M.lifeOf({ through: 12, from: 1 }, 13), "final");
  assert.equal(M.lifeOf({ through: 5, from: 1 }, 13), "mid");
});

const seats = (rows) => rows.map(([name, place, value, you, extra]) => ({ name, place, value, you: !!you, ...(extra ?? {}) }));

test("one grammar for a place: 'Tied 2nd · 1 point behind Jordan', never 'T2' or 'pts'", () => {
  const w = M.leadWords({ lead: "points-race", seats: seats([["Jordan Lee", 1, 22], ["Alex", 2, 21, true], ["Riley", 2, 21], ["Sam", 4, 12]]) });
  assert.equal(w.line, "Tied 2nd · 1 point behind Jordan");
  // Lane 6 part 35: a shared place's chip says it's shared, as its line does (it said "2nd" over a row naming who shares it).
  assert.equal(w.chip, "Tied 2nd");
  assert.equal(w.watcher, "Jordan leads · 1 point ahead of Alex");
  const top = M.leadWords({ lead: "points-race", seats: seats([["Alex", 1, 25, true], ["Riley", 2, 21.5]]) });
  assert.equal(top.line, "1st · 3.5 points ahead of Riley");
  const level = M.leadWords({ lead: "points-race", seats: seats([["Alex", 1, 25, true], ["Riley", 1, 25], ["Sam", 3, 20]]) });
  assert.equal(level.line, "Tied 1st with Riley");
  assert.equal(level.chip, "Tied 1st");
  assert.equal(level.watcher, "Alex and Riley lead on 25 points");
  for (const x of [w, top, level]) for (const s of [x.line, x.chip, x.watcher]) assert.doesNotMatch(s, /\bT\d|\bpts\b|\bVS\b/i);
});

test("each lead's chip form and watcher's form", () => {
  const streak = M.leadWords({ lead: "streak", seats: seats([["Riley", 1, 6], ["Alex", 2, 5, true]]) });
  assert.deepEqual(streak, { line: "2nd · 5 in a row", chip: "2nd", watcher: "Riley leads · 6 in a row", fact: "5 in a row" });
  const lives = M.leadWords({ lead: "still-in", seats: seats([["Riley", 1, 3, false, { lives: 3 }], ["Alex", 2, 2, true, { lives: 2 }], ["Sam", 3, 0, false, { lives: 0, out: true }]]) });
  // Lane 4, part 3: the place by lives and the gap in lives, as the plate says it, never "Still in" beside a lives chip.
  assert.equal(lives.line, "2nd · 1 life behind Riley");
  assert.equal(lives.fact, "2nd · 1 life behind Riley");
  const tied = M.leadWords({ lead: "still-in", seats: seats([["Alex", 1, 3, true, { lives: 3 }], ["Sam", 1, 3, false, { lives: 3 }], ["Riley", 3, 2, false, { lives: 2 }]]) });
  assert.equal(tied.line, "Tied 1st with Sam · 1 life ahead of Riley");
  const alone = M.leadWords({ lead: "still-in", seats: seats([["Alex", 1, 2, true, { lives: 2 }], ["Sam", 2, 0, false, { lives: 0, out: true }]]) });
  assert.equal(alone.line, "Still in · 2 lives left");
  assert.equal(lives.chip, "2 lives");
  assert.equal(lives.watcher, "Riley leads · 3 lives");
  const h2h = M.leadWords({ lead: "head-to-head", seats: seats([["Jordan", 1, 4, false, { record: { wins: 4, losses: 1, ties: 0 } }], ["Alex", 3, 3, true, { record: { wins: 3, losses: 2, ties: 0 } }]]), next: "Riley", live: { you: 12, them: 9 } });
  assert.equal(h2h.line, "Riley · up 3");
  assert.equal(h2h.chip, "Up 3");
  assert.equal(h2h.fact, "Playing Riley");
  assert.equal(h2h.watcher, "Jordan leads · 4 wins, 1 loss");
  const between = M.leadWords({ lead: "head-to-head", seats: seats([["Alex", 3, 3, true, { record: { wins: 3, losses: 2, ties: 0 } }]]), next: "Riley", result: "win" });
  assert.equal(between.line, "3rd · Riley next");
  assert.equal(between.chip, "Won");
  assert.equal(between.fact, "3rd · Riley next");
});

test("head to head in names: a bye, the playoffs, out of them, and the last game said", () => {
  const you = seats([["Alex", 5, 0, true, { record: { wins: 0, losses: 2, ties: 2 } }]]);
  const names = { r: "Riley Stone", j: "Jordan", a: "Alex" };
  const nm = (id) => names[id] ?? null;
  const po = { rounds: 2, seeds: null, champion: null };
  // A bye next, after a loss: the chip says the loss, the line the place and the episode you sit out.
  const bye = M.matchOf({ next: { episode: 6, round: null, opponent: null, stand: "bye" }, last: { episode: 5, round: null, opponent: "r", points: 7, against: 9, result: "loss" }, playoffs: po }, "a", nm);
  assert.deepEqual([bye.bye, bye.next, bye.out], [6, null, false]);
  const w = M.leadWords({ lead: "head-to-head", seats: you, match: bye });
  assert.equal(w.line, "5th · you sit out Ep 6");
  // The chip column asks one question: the place; the fact says the news and what's next.
  assert.equal(w.chip, "5th");
  assert.equal(w.fact, "Riley won by 2 · you sit out Ep 6");
  assert.equal(M.matchLastWords(bye), "You lost to Riley by 2");
  // A median week is no bye.
  assert.equal(M.matchOf({ next: { episode: 6, round: null, opponent: null, stand: "median" }, last: null, playoffs: null }, "a", nm).bye, null);
  // The playoffs: the round leads in place of the place.
  const semi = M.matchOf({ next: { episode: 12, round: 1, opponent: "j", stand: null }, last: { episode: 11, round: null, opponent: "r", points: 10, against: 7, result: "win" }, playoffs: { rounds: 2, seeds: ["j", "a", "r", "x"], champion: null } }, "a", nm);
  assert.equal(M.leadWords({ lead: "head-to-head", seats: you, match: semi }).line, "Semifinal · Jordan next");
  assert.equal(M.leadWords({ lead: "head-to-head", seats: you, match: semi }).fact, "Semifinal · Jordan next");
  // A playoff tie goes to the better seed: said as the tiebreak, never "by 0".
  const seed = M.matchOf({ next: null, last: { episode: 12, round: 1, opponent: "j", points: 6, against: 6, result: "loss" }, playoffs: { rounds: 2, seeds: ["j", "a"], champion: null } }, "a", nm);
  assert.equal(M.matchLastWords(seed), "Semifinal · you lost to Jordan on the tiebreak");
  assert.equal(M.leadWords({ lead: "head-to-head", seats: you, match: seed }).fact, "Jordan won on the tiebreak"); // beside its "Out" chip, within the row's room
  assert.equal(M.matchLastWords(semi), "You beat Riley by 3");
  // Not seeded, or beaten in the bracket: out of the playoffs.
  const unseeded = M.matchOf({ next: null, last: { episode: 11, round: null, opponent: "r", points: 7, against: 7, result: "tie" }, playoffs: { rounds: 2, seeds: ["j", "r", "x", "y"], champion: null } }, "a", nm);
  assert.equal(unseeded.out, true);
  assert.equal(M.leadWords({ lead: "head-to-head", seats: you, match: unseeded }).line, "Out of the playoffs");
  assert.equal(M.leadWords({ lead: "head-to-head", seats: you, match: unseeded }).chip, "Out");
  assert.equal(M.matchLastWords(unseeded), "You and Riley tied");
  const beaten = M.matchOf({ next: null, last: { episode: 12, round: 1, opponent: "j", points: 4, against: 8, result: "loss" }, playoffs: { rounds: 2, seeds: ["j", "a", "r", "x"], champion: null } }, "a", nm);
  assert.equal(beaten.out, true);
  assert.equal(M.matchLastWords(beaten), "Semifinal · you lost to Jordan by 4");
  assert.equal(M.roundName(3, 3), "Final");
  assert.equal(M.roundName(1, 3), "Quarterfinal");
  assert.equal(M.leadWords({ lead: "co-op", seats: [], coop: { lives: 2 } }).line, "The couch has 2 lives left");
  // Lane 3 part 5: the chip the place, the line the distances (the Games row said "8 to go" over "8 points to the finish").
  assert.equal(M.leadWords({ lead: "race", seats: seats([["Alex", 3, 42, true]]), raceTo: 50 }).line, "8 points to the finish");
  assert.equal(M.leadWords({ lead: "race", seats: seats([["Alex", 3, 42, true]]), raceTo: 50 }).chip, "3rd");
});

test("the lifecycle's words, and nothing spoils before your reveal", () => {
  assert.equal(M.lifeWords({ life: "before", game: "Lineup League", starts: 6, playing: 4 }).line, "Starts Ep 6 · 4 playing");
  assert.equal(M.lifeWords({ life: "draft", game: "Couch Cup", draft: { yours: true } }).line, "Your turn in the draft");
  assert.equal(M.lifeWords({ life: "final", game: "Couch Cup", winIf: "Jenna wins" }).line, "Finale · you win if Jenna wins");
  assert.equal(M.lifeWords({ life: "end", game: "x", winners: ["Alex"], you: { place: 1, tied: false, won: true } }).line, "You won");
  assert.equal(M.lifeWords({ life: "end", game: "x", winners: ["Alex", "Riley"], you: { place: 1, tied: true, won: true } }).line, "You and Riley tied for 1st");
  assert.equal(M.lifeWords({ life: "end", game: "x", winners: ["Riley"], you: { place: 2, tied: false, won: false } }).line, "Riley won · you were 2nd");
  assert.equal(M.lifeWords({ life: "archived", game: "x", winners: ["Riley"], you: { place: 2, tied: false, won: false }, ended: 13 }).line, "Ended Ep 13 · Riley won · you were 2nd");
  assert.equal(M.endWithGame("Lineup League", "You won"), "You won Lineup League");
  assert.equal(M.heldWords(6, 3), "Ep 6 results are ready · 3 games");
  assert.doesNotMatch(M.heldWords(6, 3), /won|place|1st|2nd/i);
});

test("the fact beside a chip says the place once: the tie with whom, then the gap", () => {
  const w = M.leadWords({ lead: "points-race", seats: seats([["Jordan", 1, 22], ["Alex", 2, 21, true], ["Riley", 2, 21]]) });
  // Lane 6 part 35: the chip beside it says "Tied 2nd", so the fact names who, never "tied" twice ("Tied 1st · Tied with Alex").
  assert.equal(w.fact, "1 point behind Jordan · with Riley");
  assert.equal(M.leadWords({ lead: "points-race", seats: seats([["Alex", 1, 25, true], ["Jordan", 2, 23]]) }).fact, "2 points ahead of Jordan");
  assert.equal(M.leadWords({ lead: "streak", seats: seats([["Alex", 1, 5, true], ["Riley", 1, 5], ["Sam", 1, 5]]) }).fact, "5 in a row · with Riley and Sam");
  const level = M.leadWords({ lead: "points-race", seats: seats([["Alex", 1, 9, true], ["Riley", 1, 9]]) });
  assert.equal(level.chip, "Tied 1st");
  assert.equal(level.fact, "With Riley");
  // One line of both (a hub row, a card's spoken label): the names run on from the chip, any other fact after a dot.
  assert.equal(M.chipAndFact(level.chip, level.fact), "Tied 1st with Riley");
  assert.equal(M.chipAndFact("2nd", "1 point behind Jordan"), "2nd · 1 point behind Jordan");
  assert.equal(M.chipAndFact(null, "Safe"), "Safe");
  assert.equal(M.leadWords({ lead: "race", seats: seats([["Alex", 3, 42, true]]), raceTo: 50 }).fact, "8 points to the finish");
  assert.equal(M.leadWords({ lead: "co-op", seats: [], coop: { lives: 2 } }).fact, "The couch has 2 lives left");
});

test("a card and a row say a game one way: the chip and the fact by its life (l1-views-shape.md §1, §3)", () => {
  const lead = { chip: "2nd", fact: "1 point behind Jordan · tied with Riley" };
  assert.deepEqual(M.cardWords(lead, { life: "mid", line: "" }, { place: 2 }), { chip: "2nd", fact: "1 point behind Jordan · tied with Riley", won: false });
  assert.deepEqual(M.cardWords(lead, { life: "before", line: "Starts Ep 6 · 4 playing" }, { place: 1 }), { chip: null, fact: "Starts Ep 6 · 4 playing", won: false });
  assert.equal(M.cardWords(lead, { life: "final", line: "Finale next" }, { place: 2 }).fact, "Finale next · 1 point behind Jordan");
  assert.equal(M.cardWords({ chip: "1st", fact: "" }, { life: "final", line: "Finale next" }, { place: 1 }).fact, "Finale next");
  assert.deepEqual(M.cardWords(lead, { life: "end", line: "You won" }, { place: 1 }), { chip: "1st", fact: "You won", won: true });
  assert.deepEqual(M.cardWords(lead, { life: "end", line: "Riley won · you were 2nd" }, { place: 2 }), { chip: "2nd", fact: "Riley won", won: false });
  // A watcher: no chip, who won.
  assert.deepEqual(M.cardWords({ chip: "", fact: "Riley leads" }, { life: "archived", line: "Ended Ep 13 · Riley won" }, null), { chip: null, fact: "Riley won", won: false });
});

test("a game's end leads its push with the news, the game named once (l1-views-shape.md §5)", () => {
  assert.deepEqual(M.endNotice("Lineup League", ["You"], { place: 1, tied: false, won: true }), { title: "You won Lineup League", body: "Final results" });
  assert.deepEqual(M.endNotice("Pool Party", ["You", "Riley"], { place: 1, tied: true, won: true }), { title: "You and Riley tied", body: "for 1st in Pool Party · final results" });
  assert.deepEqual(M.endNotice("Lineup League", ["Riley Chen"], { place: 2, tied: false, won: false }), { title: "Riley won Lineup League", body: "You were 2nd · final results" });
  assert.deepEqual(M.endNotice("Couch Cup", ["Riley", "Sam"], { place: 3, tied: true, won: false }), { title: "Riley and Sam tied in Couch Cup", body: "You were tied 3rd · final results" });
  assert.equal(M.leadOfFlags({ matchups: true }), "head-to-head");
  assert.equal(M.leadOfFlags({ pool: true }), "streak");
  assert.equal(M.leadOfFlags({}), "points-race");
});

test("couch teams speak of your team, never a teammate as the one to beat; the finale's notice leads with it (lane 2 part 3)", () => {
  const side = (id, points) => ({ id, points });
  const seats = [
    { name: "Jordan", place: 1, value: 29.5, you: false, side: side("a", 58) },
    { name: "Alex", place: 1, value: 28.5, you: true, side: side("a", 58) },
    { name: "Riley", place: 3, value: 28.5, you: false, side: side("b", 57) },
    { name: "Sam", place: 3, value: 28.5, you: false, side: side("b", 57) },
  ];
  const w = M.leadWords({ lead: "teams", seats });
  assert.equal(w.line, "1st with Jordan · 1 point ahead of Riley and Sam");
  assert.equal(w.chip, "1st");
  assert.equal(w.fact, "1 point ahead of Riley and Sam");
  const them = M.leadWords({ lead: "teams", seats: seats.map((s) => ({ ...s, you: s.name === "Sam" })) });
  assert.equal(them.line, "3rd with Riley · 1 point behind Jordan and Alex");
  // A read without the teams: the people's own race, as before.
  assert.equal(M.leadWords({ lead: "teams", seats: seats.map(({ side, ...s }) => s) }).line, "Tied 1st · 1 point behind Jordan");
  assert.deepEqual(M.finaleNotice("Lineup League", "2nd · 2 points behind Jordan"), { title: "Finale next in Lineup League", body: "2nd · 2 points behind Jordan" });
});

test("the finale card keeps head to head's own next ('Final · Jordan next'), never 'Finale next · Final' (lane 2 part 3)", () => {
  assert.equal(M.cardWords({ chip: "2nd", fact: "Final · Jordan next" }, { life: "final", line: "Finale next" }, { place: 2 }).fact, "Final · Jordan next");
  assert.equal(M.cardWords({ chip: "Out", fact: "Out of the playoffs" }, { life: "final", line: "Finale next" }, { place: 5 }).fact, "Out of the playoffs");
  assert.equal(M.cardWords({ chip: "2nd", fact: "2 points behind Jordan" }, { life: "final", line: "Finale next" }, { place: 2 }).fact, "Finale next · 2 points behind Jordan");
});

test("a roto game's lead says roto points wherever it's read (glanceLead: the watch along, Tonight, the Games tab; lane 6 part 41)", () => {
  // The watch along said "1 point ahead of Cy" for a roto game, where game-glance says "1 roto point ahead of Cy".
  const field = [
    { playerId: "a", name: "Ann", place: 1, value: 22, you: true, out: false },
    { playerId: "c", name: "Cy", place: 2, value: 21, you: false, out: false },
    { playerId: "b", name: "Bo", place: 3, value: 17, you: false, out: false },
  ];
  const g = (rank) => ({ page: { rank, main: "categories", facts: {} }, matchups: null, coop: null, table: field.map((p) => ({ playerId: p.playerId, name: p.name, you: p.you })) });
  const gl = { field, design: { value: "points" }, now: { opponent: null } };
  const roto = M.glanceLead(gl, g("roto"));
  assert.match(roto.line, /1 roto point ahead of Cy/);
  assert.doesNotMatch(`${roto.line} ${roto.fact ?? ""} ${roto.watcher}`, /\b1 point\b/);
  assert.match(M.glanceLead(gl, g("points")).line, /1 point ahead of Cy/, "a points race keeps points");
});

// Lane 6 part 50: a game won by weeks won on the reveal's game slide says who won the episode, then the season in its weeks, never
// "Still 1st" over a points gap ("92.8 points ahead of Bo").
test("the reveal of a weeks-won game: who won the week, the season in weeks", () => {
  const { weeksRevealWords } = jiti("../src/lib/game/modules.ts");
  const row = (playerId, name, place, weeks, you = false) => ({ playerId, name, you, after: { place }, weeks: { before: 0, after: weeks } });
  const rows = (you) => [row("a", "Ann Lee", 1, 3, you === "a"), row("b", "Bo", 2, 1, you === "b"), row("c", "Cy", 3, 0, you === "c")];
  const week = ["week", "weeks"];
  assert.deepEqual(weeksRevealWords({ rows: rows("a"), won: ["a"] }, week), { big: "You won the week", fact: "1st · 3 weeks won" });
  assert.deepEqual(weeksRevealWords({ rows: rows("b"), won: ["a"] }, week), { big: "Ann won the week", fact: "2nd · 1 week won · 2 behind Ann" });
  assert.equal(weeksRevealWords({ rows: rows("b"), won: ["a", "b"] }, week).big, "You and Ann tied for the week");
  assert.equal(weeksRevealWords({ rows: rows("c"), won: ["a", "b"] }, week).big, "Ann and Bo tied for the week");
  // A show's word by default; a watcher's fact is who leads.
  assert.deepEqual(weeksRevealWords({ rows: rows(null), won: ["a"] }), { big: "Ann won the episode", fact: "Ann leads · 3 episodes won" });
  assert.equal(weeksRevealWords({ rows: rows("a"), won: [] }, week), null);
});

test("someone joining a game, as the bell says it: first names, no full stop (release 1's review of the NFL live test)", () => {
  assert.deepEqual(M.joinedNotice(["Sam"], "Week 15 picks"), { title: "New league member", body: "Sam joined Week 15 picks" });
  assert.deepEqual(M.joinedNotice(["Riley", "Sam", "Jordan"], "Build a team · Lions at Vikings"), { title: "New league members", body: "Riley, Sam and Jordan joined Build a team · Lions at Vikings" });
  assert.deepEqual(M.joinedNotice(["Sam"], "Lineup League", true), { title: "Welcome back", body: "Sam rejoined Lineup League" });
  for (const n of [M.joinedNotice(["Sam"], "X"), M.joinedNotice(["A", "B"], "X"), M.joinedNotice(["Sam"], "X", true)]) assert.ok(!/\.$/.test(n.body));
});
