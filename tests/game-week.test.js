// This week on a game's own page (the design round's step 2: src/new/show/this-week.ts; docs/design-round/step2-game-page-spec.md,
// "This week, by situation"): the one block whose words change with the situation. Each case is a game-page situation
// (tools/gameplay-bench/explorer/situations.cjs) played by the runtime, read as the viewer's projection (the production game view),
// so the card is held to what each situation is. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const root = path.join(__dirname, "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src") } });
const { thisWeek, scoreWords } = jiti("../src/new/show/this-week.ts");
const { castName, faceLines } = jiti("../src/new/show/moves.ts");
const Sit = require(path.join(root, "tools/gameplay-bench/explorer/situations.cjs"));
const R = require(path.join(root, "tools/gameplay-bench/explorer/runtime.cjs"));

const WORDS = { episode: "Episode", ep: "Ep" };

/** A situation's game as its viewer reads it, and the card for it (`ctx` adds the show's side: a reveal waiting, the latest aired). */
function card(id, ctx = {}) {
  const x = Sit.build(id), s = R.open(x.input);
  try {
    for (const a of x.steps) assert.equal(s.apply(a).status, "accepted");
    const g = ctx.edit ? ctx.edit(s.project(ctx.gameId ?? x.gameId, x.viewerId).game) : s.project(ctx.gameId ?? x.gameId, x.viewerId).game;
    const move = g.lineup && !g.lineup.locked ? { kind: "lineup", due: !g.lineup.set } : null;
    return { g, w: thisWeek(g, { words: WORDS, next: null, move, seen: ctx.seen ?? g.through, locked: g.locked ?? null, reveal: ctx.reveal ?? null, aired: ctx.aired ?? g.through }) };
  } finally { s.dispose(); }
}

test("due: who you play this week and their record, your lineup not set, last week in a line", () => {
  const { g, w } = card("show-due");
  assert.equal(w.kind, "matchup");
  assert.equal(w.them.playerId, g.matchups.next.opponent);
  assert.match(w.them.record, /^Won \d+ · Lost \d+( · Tied \d+)?$/);
  assert.equal(w.tone, "due");
  assert.match(w.state, /isn't set/);
  // Who they start is theirs till it locks, on a show (docs/design-round/h2h-spec.md: somebody ahead could copy a lineup and be safe).
  assert.ok(g.locked?.open, "before the lock");
  assert.equal(g.locked.theirs, null, "who they start isn't sent before the lock");
  assert.ok(!Array.isArray(w.theirs), "and the card has none of them");
  assert.equal(w.last.episode, 3);
  assert.match(w.last.line, /^Ep 3 · (Beat|Lost to|Tied) /);
});

test("set: you're set, theirs as they stand, nothing yellow to do", () => {
  const { g, w } = card("show-set");
  assert.equal(w.tone, "set");
  assert.match(w.state, /^You're set/);
  assert.deepEqual(w.theirs, g.locked.theirs);
});

test("locked (live only): both lineups shown, results to come", () => {
  const { g, w } = card("show-locked");
  assert.ok(g.locked, "the view carries both sides once locked");
  assert.equal(w.tone, "locked");
  assert.ok(Array.isArray(w.theirs) && w.theirs.length > 0, "their starters, once locked");
  assert.ok(Array.isArray(w.mine) && w.mine.length > 0);
});

test("a quiet night is said as such, records unchanged", () => {
  const { w } = card("show-quiet");
  assert.equal(w.last.result, "quiet");
  assert.match(w.last.line, /Counted for nobody/);
});

test("the playoffs: out of them is said as such, never OUT; you lead, the final in a line", () => {
  const { w } = card("show-playoffs");
  assert.equal(w.tone, "out");
  assert.equal(w.you.name, "You");
  // Lane 7 part 12: how far they went, in the ladder's words, then the record in words (lane 2, l2-shape.md §D).
  assert.match(w.state, /^(Missed the playoffs|Out in the \w+) · .* · Won \d+ · Lost \d+/);
  assert.doesNotMatch(w.state, /\bOUT\b/);
  assert.match(w.label, /The final/);
  assert.match(w.last.line, /The final · \w+ \(1\) vs \w+ \(2\)/);
  assert.ok(w.last.playerId, "the final's line opens its matchup");
});

test("the season over: the champion named, your finish", () => {
  const { g, w } = card("show-champion");
  assert.equal(w.tone, "over");
  assert.equal(w.champion.playerId, g.matchups.playoffs.champion);
  assert.match(w.state, /You (finished|won)/);
});

test("the season over without a champion: your place, never a match against a bye", () => {
  const { w } = card("show-champion", { edit: (g) => ({ ...g, table: g.table.map((r) => ({ ...r, record: r.record && { ...r.record, champion: false } })) }) });
  assert.equal(w.champion, null);
  assert.equal(w.kind, "standing", "nobody to face: the card isn't a matchup (it drew 'A bye')");
  assert.match(w.state, /^You finished/);
});

test("a sport's season over leads with who won it, and you beside them (lane 6 part 65)", () => {
  const { g } = card("show-champion");
  const at = (g) => thisWeek(g, { words: WORDS, sport: true, next: null, move: null, seen: g.through, locked: null, reveal: null, aired: g.through });
  const champ = g.table.find((r) => r.record?.champion);
  const mine = { ...g, table: g.table.map((r) => ({ ...r, record: { ...r.record, champion: r.playerId === (g.table.find((x) => !x.you)).playerId } })) };
  const them = at(mine);
  assert.deepEqual([them.ended.winners.length, them.ended.title, them.state], [1, true, ""]);
  assert.notEqual(them.ended.winners[0].name, "You");
  assert.match(them.ended.you.place, /^(Tied )?\d+(st|nd|rd|th)$/);
  // Won: you alone, large, nobody beside.
  const won = at({ ...g, you: g.you, table: g.table.map((r) => ({ ...r, record: { ...r.record, champion: !!r.you } })) });
  assert.deepEqual([won.ended.winners.map((x) => x.name), won.ended.you], [["You"], null]);
  // Everyone level, or a show's: the card as it was.
  const level = at({ ...g, matchups: null, table: g.table.map((r) => ({ ...r, place: 1, record: null })) });
  assert.equal(level.ended ?? null, null);
  assert.equal(card("show-champion").w.ended, undefined);
  assert.ok(champ);
});

test("a one-game game: the result leads, never a season's words (real people showed it, Designs needed 42)", () => {
  const { w } = card("show-results", {
    edit: (g) => {
      const opp = g.table.find((r) => !r.you);
      return { ...g, from: 1, to: 1, over: true, matchups: { ...g.matchups, next: null, playoffs: null, last: { episode: 1, round: null, opponent: opp.playerId, stand: null, points: 81.08, against: 82.76, result: "loss" } } };
    },
  });
  assert.equal(w.kind, "matchup");
  assert.equal(w.label, "Ep 1 · Final");
  assert.ok(w.them, "who you played, not a bye");
  assert.deepEqual(w.score, { you: "81.1", them: "82.8", early: false });
  assert.match(w.state, /^\w+ won by 1\.7$/);
  assert.equal(w.you.record, null, "a record of one game says nothing the score doesn't");
  assert.equal(w.them.record, null);
  assert.equal(w.last, null, "the card is the result: no line repeating it");
  assert.doesNotMatch(JSON.stringify(w), /Season over|finished|bye/);
});

test("a first week carries nothing in: no 'last week's stands in' (the merged stage's first matchup)", () => {
  const first = card("staged-merged", { gameId: "h2h~merged" });
  assert.equal(first.g.lineup.carried, false);
  assert.doesNotMatch(first.w.state, /stands in/);
  const later = card("show-due");
  assert.equal(later.g.lineup.carried, true, "a later week's unset lineup still has last week's standing in");
  assert.match(later.w.state, /stands in/);
});

test("names where room is short: a show's cast by first name, an athlete by surname, a defense by its nickname", () => {
  assert.equal(castName({ name: "Kristin Flickinger" }), "Kristin");
  assert.equal(castName({ name: "Jordan Love", role: "QB" }), "Love");
  assert.equal(castName({ name: "Amon-Ra St. Brown", role: "WR" }), "St. Brown");
  assert.equal(castName({ name: "Marvin Harrison Jr.", role: "WR" }), "Harrison Jr.");
  assert.equal(castName({ name: "J. Michael Sturdivant", role: "WR" }), "Sturdivant");
  // The roster's last name where it gives one (lane 6 part 53): a two-word first name never leads the surname.
  assert.equal(castName({ name: "John Michael Gyllenborg", role: "TE", last: "Gyllenborg" }), "Gyllenborg");
  assert.equal(castName({ name: "Yanic Konan Niederhauser", role: "C", last: "Niederhauser" }), "Niederhauser");
  assert.equal(castName({ name: "John Michael Schmitz Jr.", role: "C", last: "Schmitz" }), "Schmitz Jr.");
  assert.equal(castName({ name: "John Michael Gyllenborg", role: "TE" }), "Michael Gyllenborg", "no last name: as before");
  assert.equal(castName({ name: "New England Patriots D/ST", role: "DEF" }), "Patriots D/ST");
  assert.equal(castName({ name: "Green Bay Packers D/ST" }), "Packers D/ST", "known by its name alone");
  // Two who'd read the same in one game get an initial; the rest stay short.
  const g = { cast: [{ name: "A.J. Brown", role: "WR" }, { name: "Sincere Brown", role: "WR" }, { name: "Jordan Love", role: "QB" }, { name: "Mike Pinsky" }, { name: "Mike White" }] };
  assert.equal(castName(g.cast[0], g), "A.J. Brown");
  assert.equal(castName(g.cast[1], g), "S. Brown");
  assert.equal(castName(g.cast[2], g), "Love");
  assert.equal(castName(g.cast[3], g), "Mike P.");
});

test("behind (own pace): your mark, what's waiting, no result past it", () => {
  const { w } = card("show-behind", { seen: 3, aired: 5, reveal: { episode: 4, stage: "final" } });
  assert.equal(w.tone, "behind");
  assert.match(w.state, /You're up to Ep 3\. Ep 4 and 5 are waiting/);
  assert.equal(w.last, null, "no last week shown while results wait");
  const early = card("show-early", { seen: 3, aired: 4, reveal: { episode: 4, stage: "early" } }).w;
  assert.equal(early.tone, "early");
  assert.match(early.state, /early results are waiting/);
});

test("solo: your own season, no opponent and no place", () => {
  const { w } = card("show-solo");
  assert.notEqual(w.kind, "matchup");
  assert.equal(w.them, null);
  assert.doesNotMatch(w.state, /of 1\b/);
});

test("a week's questions on a slate (BACKLOG 382): the week the game plays in the slate's word, under way, never the show's next", () => {
  const { g } = card("show-solo");
  const asks = { ...g, matchups: null, lineup: null, pick: null, sheet: { episode: 9, of: 1, answered: 0, closesAt: null, behind: null, finale: false } };
  const at = (underWay) => thisWeek(asks, { words: { episode: "Week", ep: "Wk" }, next: { number: 10, when: "Thu 8:15 PM" }, move: null, seen: g.through, locked: null, reveal: null, aired: g.through, underWay }).label;
  assert.equal(at("Under way · last game starts Mon 8:15 PM"), "Wk 9 · Under way · last game starts Mon 8:15 PM");
  assert.equal(at("First game Thu 8:15 PM"), "Wk 9 · First game Thu 8:15 PM");
  assert.equal(at(null), "Wk 9", "never the next week's air time");
});

test("held a week behind while the next is still being played: only the week with results waits, the other is on now (lane 6 part 59)", () => {
  const { g } = card("show-due");
  const w = 11;
  const at = (latest, on) => thisWeek({ ...g, catchUp: { week: w, latest }, revealFirst: null }, { words: { episode: "Week", ep: "Wk" }, sport: true, next: null, move: null, seen: w - 1, locked: null, reveal: null, aired: latest, on }).state;
  assert.equal(at(12, 12), "You're up to Wk 10. Wk 11's results are waiting for you. Wk 12 is on now.");
  assert.equal(at(12, null), "You're up to Wk 10. Wk 11 and 12 are waiting for you.");
  assert.equal(at(13, 13), "You're up to Wk 10. Wk 11 and 12 are waiting for you. Wk 13 is on now.");
  assert.equal(at(11, 11), "You're up to Wk 10. Wk 11's results are waiting for you.");
});

test("a matchup's plate says its own week's time, never the next week's open picks' (lane 6 part 55)", () => {
  // Held at Week 11 after Week 12's finals, a head-to-head pick'em's plate (Week 12's matchup) said "First game Mon, Dec 28": Week 13's.
  const { g } = card("show-due");
  const n = g.matchups.next.episode;
  const at = (sheetEp) => thisWeek({ ...g, lineup: null, pick: null, sheet: { episode: sheetEp, of: 1, answered: 0, closesAt: null, behind: null, finale: false } }, { words: { episode: "Week", ep: "Wk" }, next: null, move: null, seen: g.through, locked: null, reveal: null, aired: g.through, underWay: "First game Mon 4:25 PM" }).label;
  assert.equal(at(n + 1), `Wk ${n}`, "another week's first game never sits beside this one");
  assert.equal(at(n), `Wk ${n} · First game Mon 4:25 PM`, "its own week's, as before");
});

test("a face's name in a small cell (the reveal's starters, lane 6 part 55): an athlete's surname over his number, never a first name", () => {
  assert.deepEqual(faceLines({ name: "Devon Diallo", role: "RB", number: "26" }), { name: "Diallo", long: false, second: "#26" });
  assert.deepEqual(faceLines({ name: "Yanic Konan Niederhauser", role: "C", number: "3", last: "Niederhauser" }), { name: "Niederhauser", long: true, second: "#3" }, "the roster's last name, a size down, never cut");
  assert.deepEqual(faceLines({ name: "Avery Alvarez", role: "QB" }), { name: "Alvarez", long: false, second: null }, "no number on the roster: the surname alone");
  assert.equal(faceLines({ name: "Buffalo Bills D/ST", role: "DEF" }).name, "Bills D/ST");
  assert.deepEqual(faceLines({ name: "Kristin Flickinger" }), { name: "Kristin", long: false, second: null }, "a show's castaway by first name, as before");
  assert.equal(faceLines({ name: "Danny Kilby", goesBy: "Kilby" }).name, "Kilby", "or by what the season says they go by (cast-name.js)");
  const cast = [{ name: "Wes Brooks", role: "RB" }, { name: "Blake Brooks", role: "WR" }];
  assert.equal(faceLines(cast[0], { cast }).name, "W. Brooks", "two who'd read the same in one cell row get an initial");
});

test("a score with a negative reads with 'to'", () => {
  assert.equal(scoreWords(6, 2), "6–2");
  assert.equal(scoreWords(-3, 0), "−3 to 0");
});

test("the league's week: every seat paired once, yours the card's, others' lineups only once locked", () => {
  const { g } = card("show-due");
  assert.ok(g.games, "head to head carries the league's week");
  assert.equal(g.games.episode, g.matchups.next.episode);
  const seats = g.games.games.flatMap((x) => [x.a, x.b].filter(Boolean));
  assert.equal(new Set(seats).size, seats.length, "nobody plays twice");
  assert.equal(seats.length, g.table.length, "everyone plays");
  const mine = g.games.games.find((x) => x.a === g.playerId || x.b === g.playerId);
  assert.equal(mine.a === g.playerId ? mine.b : mine.a, g.matchups.next.opponent, "yours is the card's");
  assert.ok(g.games.games.every((x) => x.locked === null), "nothing locked before airtime");
  const locked = card("show-locked").g;
  assert.ok(locked.games.games.every((x) => Array.isArray(x.locked?.a)), "every side's starters once locked");
});

test("2c: every player's points each week at the game's scoring, matching each lineup's lines", () => {
  const { g } = card("show-results");
  const cw = g.castWeeks;
  assert.ok(cw && cw.episodes.length >= 4, "a column per scored episode");
  for (const r of g.table) for (const w of r.weeks) {
    const i = cw.episodes.indexOf(w.episode);
    for (const s of [...w.started, ...w.bench]) assert.equal(cw.points[s.id][i], s.points, `${s.id} in ep ${w.episode}`);
  }
});

test("BACKLOG 251: each castaway's moments that week add up to their points then, each named as the lineup's reasons name it", () => {
  const { g } = card("show-results");
  const cw = g.castWeeks;
  assert.ok(cw.moments && cw.moments.labels.length > 0, "a show's weeks carry their moments");
  let checked = 0;
  for (const [id, row] of Object.entries(cw.points)) {
    row.forEach((pts, i) => {
      const ms = cw.moments.of[id]?.[i] ?? [];
      const sum = Math.round(ms.reduce((t, m) => t + m[1], 0) * 100) / 100;
      assert.equal(sum, pts, `${id} in ep ${cw.episodes[i]}: moments ${sum} vs points ${pts}`);
      if (ms.length) checked++;
    });
  }
  assert.ok(checked > 5, "some weeks had moments to add up");
  // The Started card's reason is one of the moments the sheet lists (the same words on both).
  for (const r of g.table) for (const w of r.weeks) for (const s of w.started) {
    const i = cw.episodes.indexOf(w.episode);
    const names = (cw.moments.of[s.id]?.[i] ?? []).map((m) => cw.moments.labels[m[0]]);
    for (const why of s.why) assert.ok(names.includes(why), `${s.id} ep ${w.episode}: "${why}" among ${names.join(", ")}`);
  }
});

test("2c: a sport's weeks come from its stat lines (BACKLOG 74), and a week's lines add up to its result", () => {
  const { g } = card("nfl-real-pool-due");
  const me = g.table.find((r) => r.you);
  assert.ok(me.weeks.length >= 2, "a sport's weeks are no longer empty");
  for (const w of me.weeks) {
    assert.ok(w.started.length > 0 && w.started.length <= 9, "starters with lines");
    const sq = g.plays.rows[me.playerId].find((s) => s.episode === w.episode);
    if (sq?.result) assert.ok(Math.abs(sq.result.us - w.total) < 0.06, `ep ${w.episode}: lines ${w.total} vs result ${sq.result.us}`);
  }
  assert.ok(g.castWeeks && Object.keys(g.castWeeks.points).length > 100, "the whole pool, held or not");
});

test("a draft under way (lane 6 part 21): your picks so far as named faces (no words line repeating them), never a bare You; none yet, where your team comes from", () => {
  const { g } = card("show-solo");
  const me = g.you;
  const [a, b] = g.cast;
  const at = (team) => thisWeek({ ...g, drafting: true, you: { ...me, team } }, { words: WORDS, next: null, move: null, seen: g.through, locked: null, reveal: null, aired: g.through });
  const none = at([]);
  assert.equal(none.label, "The draft");
  assert.equal(none.state, "Your team comes from the draft");
  assert.equal(none.mine, null);
  const one = at([a.id]);
  // The faces carry the names: no words line repeating them (the NBA live test's review).
  assert.equal(one.state, "");
  assert.deepEqual(one.mine, [a.id]);
  assert.equal(at([a.id, b.id]).state, "");
  assert.deepEqual(at([a.id, b.id]).mine, [a.id, b.id]);
});

test("a week's games still to start, counted whole (release 1.1: the setup said all 15 of the NBA's 53)", () => {
  const { toStartBy, weekCount } = require("jiti")(__filename, { alias: { "@": require("path").join(__dirname, "..", "src") } })("../src/lib/sports/week-count.ts");
  const all = [{ episode: 9, started: true }, { episode: 9, started: false }, ...Array.from({ length: 53 }, () => ({ episode: 10, started: false })), { episode: 11, started: false }];
  const by = toStartBy(all);
  assert.deepEqual(by, { 9: 1, 10: 53, 11: 1 });
  assert.equal(weekCount(by, { from: 10, to: 10 }), 53);
  assert.equal(weekCount(by, { from: 10, to: null }), 54);
  assert.equal(weekCount(by, {}), 55);
});

test("a held week's one Show (lane 6 part 48): the page's reveal while it waits behind your mark, the card's own only where there's none", () => {
  const { weekShowOf } = jiti("../src/new/show/this-week.ts");
  // Ann's championship page: Wk 4 begun and held, behind her mark: the yellow reveal alone, never "Show Wk 4" beside it.
  assert.equal(weekShowOf("behind", { revealEp: 4, begunHeld: true }), "reveal");
  assert.equal(weekShowOf("early", { revealEp: 4, begunHeld: true }), "reveal");
  // A week under way, held, with nothing behind your mark: the card's own Show.
  assert.equal(weekShowOf("live", { revealEp: null, begunHeld: true }), "week");
  assert.equal(weekShowOf("locked", { revealEp: null, begunHeld: true }), "week");
  // A sport's one game held live shows on its own card: no reveal beside it.
  assert.equal(weekShowOf("behind", { revealEp: 1, begunHeld: false, oneGameHeld: true }), null);
  assert.equal(weekShowOf("set", { revealEp: null, begunHeld: false }), null);
});
