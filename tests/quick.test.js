// The quick questions (src/lib/sports/quick.ts, and football's own, quick-football.ts; BACKLOG 1126): what came of each, on drives that end every way a drive can (a punt, a fumble, a safety, a
// half that cuts it short, a kick run all the way back, a flag), which play shuts one, what calls one off, and how each reads. Then every one that could have been asked at any break of five
// recorded games, held to a plain second reading of the same plays. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { standingOf, viewOf, resultOf, chipOf, viewable } = jiti("../src/lib/sports/call-view.ts");
const { changer, calledOff, peopleOf } = jiti("../src/lib/sports/call-fair.ts");
const { makeSpec, makeWords } = jiti("../src/lib/sports/make-game.ts");
const { quickOf } = jiti("../src/lib/sports/quick.ts");
const { quickOnes } = jiti("../src/lib/sports/ask-football.ts");
const { addLines, breakAt, breakOf, standAt } = jiti("../src/lib/sports/call-prompt.ts");
const { windowCall } = jiti("../src/lib/sports/window.ts");
const { soonestOf, waitWords } = jiti("../src/lib/sports/riding.ts");
const { lineOn } = jiti("../src/lib/sports/quick-football.ts");
const { factsOf, inputOf } = jiti("../src/play/facts.ts");

// The Jets are away and the Bills are home: a place on the field is counted from the Bills' own goal line, so the Jets are going down to 0.
const [JETS, BILLS] = ["20", "2"];
const SIDES = [{ id: JETS, short: "Jets", abbr: "NYJ" }, { id: BILLS, short: "Bills", abbr: "BUF" }];
const T0 = Date.parse("2026-12-27T18:00:00Z");
let n = 0;
/** A play: who ran it, where the ball is after, what's next. */
const play = (kind, o = {}) => {
  n++;
  const { team = JETS, ball = team, at = 75, down = 1, distance = 10, unit = "d2", period = 1, clock = "5:00", score = [0, 0], deltas = {}, text = "", ...more } = o;
  return { id: `4019${String(n).padStart(5, "0")}`, at: new Date(T0 + n * 40_000).toISOString(), kind, team, unit, period, clock, text, deltas, score: { [JETS]: score[0], [BILLS]: score[1] }, spot: ball == null ? null : { sport: "football", ball, yardLine: at, down, distance }, ...more };
};
/** A break, and the kick that begins the Jets' drive. */
const before = () => [play("rush", { team: BILLS, unit: "d1", at: 40 }), play("official-timeout", { team: null, ball: null, unit: "d1" })];
const kickoff = (o = {}) => play("kickoff", { team: BILLS, ball: JETS, at: 75, ...o });
const ask = (of, more = {}) => (plays) => ({ kind: "call", stat: "", call: "quick", part: { from: { kind: "moment", at: Date.parse(plays[1].at) + 1, after: plays[1].id }, to: { kind: of === "how" ? "score" : of === "before" || of === "ball" ? "period" : "unit", ...(of === "before" ? { period: 2 } : of === "ball" ? { period: 1 } : {}) }, asks: { kind: "quick", of: `football-${of}`, ...more } }, words: { label: "x", in: "x", the: "x", closes: "x" }, ofName: of === "catch" ? "Wilson" : "Jets" });
const LINE = ask("line", { team: JETS, home: BILLS, line: 50 });
const FIRST = ask("first", { team: JETS });
const CATCH = ask("catch", { team: JETS, who: "espn:11" });
const HOW = ask("how");
const came = (q, plays, over = false) => standingOf(q(plays), plays, over);
/** What's known, and at which play: nothing at any play before it. */
const known = (q, plays, answer, i, over = false) => {
  for (let k = 2; k < i; k++) assert.equal(came(q, plays.slice(0, k + 1)).answer, null, `nothing's known at ${k}`);
  const s = came(q, plays.slice(0, i + 1), over);
  assert.equal(s.answer, answer);
  assert.equal(s.at, Date.parse(plays[i].at));
  // And it stays so, whatever's played after.
  assert.deepEqual(came(q, plays, over), s);
};
const rush = (o) => play("rush", { deltas: { 7: { RATT: 1 } }, ...o });
const pass = (o) => play("catch", { deltas: { 8: { PATT: 1 }, 11: { REC: 1, TGT: 1 } }, ...o });
const miss = (o) => play("incomplete", { deltas: { 8: { PATT: 1 }, 11: { TGT: 1 } }, ...o });

test("a line to get to: known as the ball's past it, never on it", () => {
  const plays = [...before(), kickoff(), rush({ at: 62 }), rush({ at: 50 }), rush({ at: 49 }), rush({ at: 30 })];
  known(LINE, plays, "yes", 5);
});
test("a drive that's punted away: no to the line and the catch, known at the punt", () => {
  const plays = [...before(), kickoff(), rush({ at: 70 }), miss({ at: 70, down: 3 }), miss({ at: 70, down: 4 }), play("punt", { ball: BILLS, at: 25 }), rush({ team: BILLS, unit: "d3", at: 30 })];
  known(LINE, plays, "no", 6);
  known(CATCH, plays, "no", 6);
  known(FIRST, plays, "run", 3);
});
test("a fumble: no, and the play that lost it says so", () => {
  const plays = [...before(), kickoff(), miss({ at: 75, down: 2 }), rush({ ball: BILLS, at: 60 }), rush({ team: BILLS, unit: "d3", at: 65 })];
  known(LINE, plays, "no", 4);
  known(FIRST, plays, "throw", 3);
});
test("a safety: no to the line, and the next score's neither a touchdown nor a field goal", () => {
  const plays = [...before(), kickoff({ at: 98 }), rush({ at: 99, down: 2 }), play("safety", { at: 99, score: [0, 2], deltas: { 7: { RATT: 1 } } }), kickoff({ team: JETS, ball: BILLS, unit: "d3", score: [0, 2] })];
  known(LINE, plays, "no", 4);
  known(HOW, plays, "off", 4);
});
test("a half that cuts it short: no to the line, and the first play's nobody's where there never was one", () => {
  const cut = [...before(), kickoff({ period: 2, clock: "0:20" }), rush({ at: 60, period: 2, clock: "0:08" }), play("end-of-half", { team: null, ball: null, period: 2, clock: "0:00" })];
  assert.equal(came(LINE, cut.slice(0, 4)).answer, null);
  assert.equal(came(LINE, cut).answer, "no");
  const none = [...before(), kickoff({ period: 2, clock: "0:03" }), play("end-of-half", { team: null, ball: null, unit: "d2", period: 2, clock: "0:00" }), kickoff({ team: JETS, ball: BILLS, unit: "d3", period: 3 }), rush({ team: BILLS, unit: "d3", period: 3 })];
  assert.equal(came(FIRST, none).answer, "off");
});
test("a kick run all the way back: it was never their drive", () => {
  const plays = [...before(), kickoff({ score: [7, 0] }), kickoff({ team: JETS, ball: BILLS, unit: "d3", score: [7, 0] }), rush({ team: BILLS, unit: "d3", at: 30, score: [7, 0] })];
  assert.equal(came(LINE, plays).answer, "off");
  assert.equal(came(FIRST, plays).answer, "off");
  known(HOW, plays, "td", 2);
});
test("a touchdown's a yes to the line and a no to the catch, unless he caught it; a field goal from past the line was a yes already", () => {
  const ran = [...before(), kickoff(), rush({ at: 0, score: [7, 0] })];
  known(LINE, ran, "yes", 3);
  known(CATCH, ran, "no", 3);
  const caught = [...before(), kickoff(), pass({ at: 0, score: [7, 0] })];
  known(CATCH, caught, "yes", 3);
  const kicked = [...before(), kickoff(), pass({ at: 35 }), play("field-goal", { at: 35, score: [3, 0] })];
  known(LINE, kicked, "yes", 3);
  known(HOW, kicked, "fg", 4);
});
test("the first play: a sack's a throw, a flag isn't a play, and a spike's a throw", () => {
  known(FIRST, [...before(), kickoff(), play("sack", { at: 80, deltas: { 8: { SACKED: 1 } } })], "throw", 3);
  known(FIRST, [...before(), kickoff(), play("no-play", { at: 80 }), rush({ at: 78 })], "run", 4);
});
test("the 1st down: the yards it needed, a new set, or not; at the goal it's the touchdown", () => {
  // A stop in the middle of their drive, 3rd and 4 at the 40.
  const here = () => [rush({ at: 40, down: 3, distance: 4 }), play("official-timeout", { team: null, ball: null })];
  const DOWN = ask("down", { team: JETS, home: BILLS });
  known(DOWN, [...here(), rush({ at: 36, down: 1, distance: 10 })], "yes", 2);
  known(DOWN, [...here(), miss({ at: 40, down: 4, distance: 4 }), play("punt", { ball: BILLS, at: 20 })], "no", 3);
  known(DOWN, [...here(), miss({ at: 40, down: 4, distance: 4 }), play("field-goal", { at: 40, score: [3, 0] })], "no", 3);
  const GOAL = ask("down", { team: JETS, home: BILLS, line: 0 });
  const close = () => [rush({ at: 4, down: 1, distance: 4 }), play("official-timeout", { team: null, ball: null })];
  known(GOAL, [...close(), rush({ at: 1, down: 2, distance: 1 }), rush({ at: 0, score: [7, 0] })], "yes", 3);
  known(GOAL, [...close(), rush({ at: 1, down: 4, distance: 1 }), play("field-goal", { at: 1, score: [3, 0] })], "no", 3);
});
test("points before halftime: at the score, or at the half", () => {
  const HALF = ask("before", { team: JETS });
  const end = play("end-of-half", { team: null, ball: null, period: 2, clock: "0:00" });
  const two = () => [rush({ at: 40, period: 2, clock: "2:00" }), play("two-minute-warning", { team: null, ball: null, period: 2, clock: "2:00" })];
  known(HALF, [...two(), rush({ at: 20, period: 2 }), play("field-goal", { period: 2, score: [3, 0] })], "yes", 3);
  known(HALF, [...two(), rush({ at: 20, period: 2 }), { ...end, at: new Date(T0 + ++n * 40_000).toISOString() }], "no", 3);
});
test("the ball as the quarter ends, and who's first on the board; neither counts where the game ends with nothing said", () => {
  const BALL = ask("ball");
  const plays = [...before(), kickoff(), rush({ at: 60 }), play("end-period", { team: null, ball: null, clock: "0:00" }), rush({ period: 2, at: 50 })];
  known(BALL, plays, JETS, 4);
  const OPENS = () => ({ kind: "call", stat: "", call: "quick", part: { from: { kind: "start" }, to: { kind: "score" }, asks: { kind: "quick", of: "football-opens" } }, words: { label: "x", in: "x", the: "x", closes: "x" } });
  const first = [kickoff(), rush({ at: 60 }), play("field-goal", { score: [3, 0] }), kickoff({ team: JETS, ball: BILLS, unit: "d3", score: [3, 0] }), rush({ team: BILLS, unit: "d3", score: [3, 7] })];
  known(OPENS, first, JETS, 2);
  assert.equal(standingOf(OPENS(), first.slice(0, 2), true).answer, "off", "nobody scored at all");
});

test("the next snap shuts one, and never the kick that comes first", () => {
  const plays = [...before(), kickoff(), rush({ at: 62 }), rush({ at: 49 })];
  for (const q of [LINE, FIRST, CATCH, HOW]) assert.equal(changer({ id: plays[1].id, at: Date.parse(plays[1].at), make: q(plays) }, plays)?.id, plays[3].id);
  const back = [...before(), kickoff({ score: [7, 0] })];
  assert.equal(changer({ id: back[1].id, at: Date.parse(back[1].at), make: HOW(back) }, back)?.id, back[2].id, "unless it's run back");
});
test("called off where it was never their drive, or the man it's about is hurt; never for having no play of its own", () => {
  const isBreak = (plays, i) => breakAt(plays, i, SIDES) != null;
  const off = (q, plays, id = plays[1].id) => calledOff({ id, at: Date.parse(plays[1].at), make: q(plays), until: Date.parse(plays[1].at) + 90_000 }, plays, { sides: SIDES, people: [{ id: "11", name: "Garrett Wilson", team: JETS }], isBreak });
  const theirs = [...before(), kickoff({ team: BILLS, ball: BILLS }), rush({ team: BILLS, at: 50 })];
  for (const q of [LINE, FIRST, CATCH]) assert.equal(off(q, theirs)?.why, "none");
  assert.equal(off(HOW, theirs), null, "the next score's anybody's");
  const fine = [...before(), kickoff(), rush({ at: 62 })];
  for (const q of [LINE, FIRST, CATCH, HOW]) assert.equal(off(q, fine), null);
  assert.equal(off(LINE, fine, `${fine[1].id}.3`), null, "the 2nd half's own is called by the half's and a 3");
  assert.deepEqual(peopleOf(CATCH(fine)), ["11"]);
});

test("how each reads: what's true now, the question, its two answers, and what came of it", () => {
  const plays = [...before(), kickoff(), pass({ at: 62 })];
  const read = (q) => viewOf(q(plays), Date.parse(plays[1].at), plays, SIDES);
  const line = read(LINE);
  assert.deepEqual([line.lead, line.ask, line.short], ["Jets ball", "Do the Jets get past midfield?", "Jets get past midfield?"]);
  assert.deepEqual(read(FIRST).answers.map((a) => a.label), ["Run", "Throw"]);
  assert.deepEqual(read(HOW).answers.map((a) => a.label), ["Touchdown", "Field goal"]);
  assert.equal(read(CATCH).lead, "Wilson has no catches yet");
  assert.equal(read(CATCH).person, "11");
  const s = (q, answer) => resultOf(read(q), q(plays), { answer, at: null, now: null, both: null }, SIDES, answer);
  assert.equal(s(LINE, "no").what, "The Jets didn\u2019t get past midfield");
  assert.equal(s(FIRST, "throw").what, "The Jets threw it first");
  assert.equal(s(HOW, "fg").what, "It was a field goal");
  assert.equal(s(HOW, "fg").right, true);
  assert.equal(s(LINE, "off").what, "It counts for nobody");
  for (const q of [LINE, FIRST, CATCH, HOW]) {
    assert.ok(viewable(q(plays)) && chipOf(q(plays), read(q), SIDES).length < 26);
    assert.ok("why" in makeSpec("football/nfl", q(plays)), "never a game by itself");
    assert.equal(windowCall(plays, q(plays).part, true), null);
  }
});

test("while you've something on one: the soonest known first, how near it is, and its line on the grass", () => {
  const plays = [...before(), kickoff(), rush({ at: 62 })];
  const [line, first, how] = [LINE(plays), FIRST(plays), HOW(plays)];
  const game = { kind: "call", stat: "", call: "total", part: null };
  assert.deepEqual(soonestOf([game, how, line, first], (m) => m), [first, line, how, game]);
  assert.deepEqual(soonestOf([{ n: 1 }, { n: 2 }], () => line).map((x) => x.n), [2, 1], "of two alike, the newer");
  // From the 25 to past midfield: nothing to count till there's been a snap, then every yard.
  assert.equal(waitWords(line, plays.slice(0, 3)), "We\u2019ll know on this drive");
  assert.equal(waitWords(line, plays), "13 yards to go");
  assert.equal(waitWords(line, [...plays, rush({ at: 50 })]), "1 yard to go");
  assert.equal(waitWords(how, plays), "We\u2019ll know at the next score");
  // Counted from the away side's end, whoever's it is.
  const theirs = (team, line) => ({ ...line, part: { ...line.part, asks: { kind: "quick", of: "football-line", team, home: BILLS, line: 20 } } });
  assert.deepEqual([lineOn(theirs(JETS, line), BILLS), lineOn(theirs(BILLS, line), BILLS), lineOn(how, BILLS), lineOn(game, BILLS)], [80, 20, null, null]);
});

test("every one that could be asked at any break of five games: fine, worded, and known as a second reading of the same plays has it", () => {
  const counts = {};
  const yards = (p, side, home) => (p.spot?.ball !== side || p.spot.yardLine == null ? null : side === home ? 100 - p.spot.yardLine : p.spot.yardLine);
  for (const id of ["401872958", "401872999", "401873017", "401873031", "401873105"]) {
    const facts = factsOf(id, JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/espn", `nfl-${id}.json`), "utf8")));
    const made = (p, k) => facts.plays.reduce((m, x) => m + (x.deltas?.[p.id]?.[k] ?? 0), 0);
    const averages = Object.values(facts.people).map((p) => ({ id: p.id, name: p.name, side: p.team, position: null, PYDS: made(p, "PYDS"), RYDS: made(p, "RYDS"), RECYDS: made(p, "RECYDS") }));
    const o = inputOf(facts, facts.plays, averages, []);
    const plays = facts.plays;
    const home = facts.sides[1].id;
    const lines = {};
    plays.forEach((p, i) => {
      addLines(lines, p);
      const b = breakOf(plays, i, o.sides);
      if (!b) return;
      for (const q of quickOnes(o, standAt(plays, i, b, lines), 1)) {
        const text = makeWords("football/nfl", q.make).sentence;
        assert.ok(text.length > 12 && !/undefined|null/.test(text), text);
        if (q.kind === "drive") continue;
        const a = quickOf(q.make.part.asks);
        assert.ok(a.sport.fine(a.a, facts.sides.map((s) => s.id)), text);
        const s = standingOf(q.make, plays, true);
        assert.ok(s.answer === "off" || s.answer in q.odds, `${text} ${s.answer}`);
        counts[q.kind] = (counts[q.kind] ?? 0) + 1;
        if (s.answer === "off") continue;
        // The second reading: the drive's snaps, as they're written, and what's in them.
        const from = plays.findIndex((x, k) => k > i && x.team && x.spot && !/kickoff|timeout|warning|^end/.test(x.kind) && !/\bkicks /.test(x.text));
        const drive = plays.slice(from).filter((x) => x.unit === plays[from].unit && !/kickoff|timeout|warning|^end/.test(x.kind) && x.team === q.team);
        // (A punt that's dropped and got back is where the next drive starts.)
        if (q.kind === "football-line") assert.equal(s.answer, drive.some((x) => x.kind !== "punt" && yards(x, q.team, home) != null && yards(x, q.team, home) < a.a.line) || drive.some((x) => x.score[q.team] - p.score[q.team] >= 6) ? "yes" : "no", `${id} ${p.period} ${p.clock} ${text}`);
        if (q.kind === "football-catch") assert.equal(s.answer, drive.some((x) => x.deltas?.[q.people[0]]?.REC) ? "yes" : "no", `${id} ${p.period} ${p.clock} ${text}`);
        if (q.kind === "football-how") {
          const k = plays.findIndex((x, j) => j > i && Object.keys(x.score).some((t) => x.score[t] > plays[j - 1].score[t]));
          const more = Object.keys(plays[k].score).map((t) => plays[k].score[t] - plays[k - 1].score[t]).find((m) => m > 0);
          assert.equal(s.answer, more === 3 ? "fg" : "td");
        }
      }
    });
  }
  for (const k of ["line", "first", "catch", "how", "ball", "before", "down"]) assert.ok(counts[`football-${k}`] > 0, `${k}: ${counts[k]}`);
});
