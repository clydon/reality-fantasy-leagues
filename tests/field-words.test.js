// What's painted on the football field's grass, play by play (the user, December 31, 2026: every play paints its word): src/new/sports/field-motion.js says which and when, field-words.js how they take turns and
// where they stand, field-play.ts how a feed's words are read. Held against every play of the recorded games in tests/fixtures/espn, by what each play's own words say.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src") } });
const { compile } = jiti("../src/new/sports/field-motion.js");
const { fieldPlay } = jiti("../src/new/sports/field-play.ts");
const { wordAt, grassAt } = jiti("../src/new/sports/field-words.js");
const { football } = jiti("../src/play/sports.ts");
const { CollegeFootball } = jiti("../src/lib/sports/college-football.ts");
const { sidesOf } = jiti("../src/play/facts.ts");

const DIR = path.join(ROOT, "tests", "fixtures", "espn");
/** Every play of every recorded game, as the field takes it: { play, text (as ESPN has it, only the call that stood), ctx, end, words }. */
const PLAYS = fs.readdirSync(DIR).filter((f) => /^(nfl|college-football)-4\d+\.json$/.test(f)).flatMap((f) => {
  const summary = JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8"));
  const sides = sidesOf(summary), sport = /^college/.test(f) ? new CollegeFootball() : football;
  const plays = sport.timeline(summary).filter((p) => !p.final && p.spot?.sport === "football" && p.kind !== "replaced");
  return plays.map((play, i) => {
    const { p, game } = fieldPlay(play, plays[i - 1], sides);
    const c = compile(p, game);
    return { f, i, play, text: play.text.split("REVERSED.").pop().split("(Original Play:")[0], c, ctx: c.ctx, words: c.ctx.words, said: c.ctx.words.filter((w) => w.text).map((w) => w.text) };
  });
});
const which = (x) => `${x.f} #${x.i} ${x.play.kind}: "${x.play.text.slice(0, 200)}" says ${x.said.join(", ")}`;
const of = (re, not) => PLAYS.filter((x) => re.test(x.text) && !not?.test(x.text));

/** Everything the grass ever says. Plain words: "Catch", never "Reception". */
const WORDS = ["RUN", "CATCH", "INCOMPLETE", "SACK", "INTERCEPTION", "FUMBLE", "PUNT", "KICKOFF", "ONSIDE KICK", "RETURN", "FAIR CATCH", "TOUCHBACK", "OUT OF BOUNDS", "TOO SHORT", "BLOCKED", "FIELD GOAL", "NO GOOD",
  "KNEEL", "SPIKE", "FLAG", "FIRST DOWN", "TURNOVER", "TOUCHDOWN", "SAFETY", "TIMEOUT", "TWO MINUTE WARNING", "END OF QUARTER", "HALFTIME", "OVERTIME", "END OF OVERTIME", "FINAL", "EXTRA POINT", "TWO POINTS"];

test("every play of every recorded game paints a word, and one of these", () => {
  assert.ok(PLAYS.length > 1000, `${PLAYS.length} plays`);
  for (const x of PLAYS) {
    assert.ok(x.said.length, `nothing painted: ${which(x)}`);
    for (const w of x.said) assert.ok(WORDS.includes(w), which(x));
  }
});

test("the word's what the play was, by the play's own words", () => {
  const flagOnly = /No Play|NO PLAY/;
  const says = [
    [/ sacked /, flagOnly, "SACK"],
    [/INTERCEPTED|intercepted/, flagOnly, "INTERCEPTION"],
    [/pass incomplete/, /No Play|NO PLAY|[Ss]pike|INTERCEPTED/, "INCOMPLETE"],
    [/ spiked |[Ss]pike\b/, flagOnly, "SPIKE"],
    [/ kneels |Kneel down/, flagOnly, "KNEEL"],
    [/ punts? \d/, /No Play|NO PLAY|BLOCKED/, "PUNT"],
    [/ kicks \d| kickoff \d/, /No Play|NO PLAY|onside/, "KICKOFF"],
    [/ kicks onside/, flagOnly, "ONSIDE KICK"],
    [/field goal is GOOD|field goal attempt from \d+ yards? GOOD/, flagOnly, "FIELD GOAL"],
    [/field goal is No Good|field goal attempt from \d+ yards? NO GOOD/, /BLOCKED|No Play/, "NO GOOD"],
    [/fair catch/i, flagOnly, "FAIR CATCH"],
    [/TOUCHDOWN/, /NULLIFIED|No Play|NO PLAY/, "TOUCHDOWN"],
    [/No Play|NO PLAY/, null, "FLAG"],
  ];
  for (const [re, not, word] of says) {
    const all = of(re, not);
    for (const x of all) assert.ok(x.said.includes(word), `${word}: ${which(x)}`);
  }
  // A ball run or caught, and nothing else of it.
  for (const x of of(/ pass (short|deep) (left|middle|right) to /, /INTERCEPTED|No Play|sacked|incomplete/)) assert.equal(x.said[0], "CATCH", which(x));
  for (const x of of(/ (up the middle|(left|right) (end|guard|tackle)) (to|for|ob|pushed) /, /No Play|TWO-POINT|FUMBLES|Aborted/)) assert.equal(x.said[0], "RUN", which(x));
});

test("a first down and a turnover are said when they are, and never when they aren't", () => {
  for (const x of PLAYS.filter((p) => p.said.includes("FIRST DOWN"))) {
    assert.match(x.ctx.after.dd, /^1st/, which(x));
    assert.equal(x.ctx.after.team, x.ctx.before.team, `the same side's: ${which(x)}`);
  }
  for (const x of PLAYS.filter((p) => p.said.includes("TURNOVER"))) {
    assert.match(x.ctx.before.dd, /^4th/, which(x));
    assert.notEqual(x.ctx.after.team, x.ctx.before.team, which(x));
  }
  // Every run or catch that's the same side's 1st down after a 2nd, 3rd or 4th.
  const moved = PLAYS.filter((x) => /^(rush|catch)$/.test(x.play.kind) && /^(2nd|3rd|4th)/.test(x.ctx.before.dd ?? "") && /^1st/.test(x.ctx.after.dd ?? "") && x.ctx.after.team === x.ctx.before.team && !/FUMBLES|PENALTY|Penalty/.test(x.text));
  assert.ok(moved.length > 100, `${moved.length}`);
  for (const x of moved) assert.equal(x.said.at(-1), "FIRST DOWN", which(x));
});

test("one at a time, in the order they happened, each with its moment on the grass", () => {
  for (const x of PLAYS) {
    const painted = x.words.filter((w) => w.text);
    for (let i = 1; i < x.words.length; i++) assert.ok(x.words[i].t > x.words[i - 1].t, which(x));
    for (let i = 1; i < painted.length; i++) assert.ok(painted[i].t - painted[i - 1].t >= 250, `${painted[i - 1].text} had no time: ${which(x)}`);
    for (let i = 1; i < painted.length; i++) assert.notEqual(painted[i].text, painted[i - 1].text, which(x));
    // What's on it as the play ends is there to read: all the way on before the field settles, and there when it's drawn settled.
    assert.ok(painted.at(-1).t + 380 <= x.c.dur, which(x));
    assert.equal(wordAt(x.words, x.c.dur), painted.at(-1).text, which(x));
  }
});

test("while the ball's going the word's the faint one; it's strong only once nothing's moving", () => {
  const plain = ["RUN", "CATCH", "PUNT", "KICKOFF", "RETURN", "KNEEL", "SPIKE", "FAIR CATCH", "TOUCHBACK"];
  for (const x of PLAYS) for (const w of x.words.filter((y) => plain.includes(y.text))) assert.equal(w.tier, "play", which(x));
  for (const w of PLAYS.filter((x) => /timeout|^end|two-minute/.test(x.play.kind)).flatMap((x) => x.words)) assert.equal(w.tier, "stop");
});

test("a word stands inside the yard lines, whole, whichever side of the field is busy", () => {
  const shapes = new Map();
  for (const x of PLAYS) for (const w of x.words.filter((y) => y.text)) for (const busy of [null, [20, 90], [150, 200], [240, 330], x.ctx.busy]) shapes.set(`${w.text}${busy}`, [w, busy]);
  for (const [w, busy] of shapes.values()) {
    const svg = grassAt([{ ...w, t: 0 }], 9_000, { dir: 1, busy, was: null, still: true });
    const [, left, top, k] = /translate\(([\d.]+) ([\d.]+)\) scale\(([\d.]+)\)/.exec(svg).map(Number);
    assert.ok(left >= 30 && top >= 30 && top + k * 1000 <= 78, `${w.text}: ${svg.slice(0, 200)}`);
  }
});

test("the line over the field and the yards by the ball are always words, and a return of nothing is never one", () => {
  for (const x of PLAYS) {
    const yards = x.c.ev.filter((e) => e.type === "yards").map((e) => e.text);
    for (const t of [...x.ctx.line, ...yards, x.ctx.result?.l1 ?? "", x.ctx.result?.l2 ?? ""]) {
      assert.doesNotMatch(String(t), /undefined|null|NaN/, which(x));
      assert.doesNotMatch(String(t), /\b0-yd return|\b0-yard return/, which(x));
    }
    assert.ok(x.ctx.line[0] || !/[A-Z][a-z]*\. ?[A-Z]/.test(x.text), `somebody did it and nobody's named: ${which(x)}`);
    assert.ok(x.ctx.line[1].length <= 62, `"${x.ctx.line[1]}"`);
  }
  // What's on the grass isn't said again beside the ball.
  for (const x of PLAYS.filter((p) => p.said.at(-1) === "RETURN")) for (const e of x.c.ev.filter((v) => v.type === "yards")) assert.match(e.text, /^−?\d+ yards?$/, which(x));
  // A kick nobody ran back says where it ended.
  for (const x of of(/ punts? .*, downed by/, /PENALTY|No Play|MUFFS|FUMBLES/)) assert.ok(x.c.ev.some((e) => e.type === "yards" && /^Down at [A-Z]+ \d+$|^Down at 50$/.test(e.text)), which(x));
  for (const x of of(/ punts? .*out of bounds/, /PENALTY|No Play|MUFFS|FUMBLES| for \d+ yards?| to [A-Z]+ \d+ for /)) assert.ok(x.c.ev.some((e) => e.type === "yards" && /^Out at /.test(e.text)), which(x));
});

test("the down by the clock is one of the few it can be, or there's none", () => {
  const downs = new Set(PLAYS.flatMap((x) => [x.ctx.before, x.ctx.after]).filter((s) => !s.none).map((s) => s.dd));
  for (const d of downs) assert.match(String(d), /^(1st|2nd|3rd|4th) & (\d\d?|Goal)$|^Kickoff$/);
  for (const x of PLAYS.filter((p) => /end-of-half|end-of-game/.test(p.play.kind))) assert.ok(x.ctx.after.none, which(x));
});
