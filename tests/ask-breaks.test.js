// Basketball's, hockey's and baseball's questions at a game's breaks: what holds for all three (src/lib/sports/ask-breaks.ts; docs/design-round/other-sports-questions-spec.md). On made-up games, whole ones,
// that end in regulation, in overtime or a shootout, or are stopped part of the way through. Each sport's own are in ask-basketball.test.js, ask-hockey.test.js and ask-baseball.test.js; over whole real
// seasons, scripts/dev-test/sports-questions.js --check. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const B = jiti("../src/lib/sports/ask-breaks.ts");
const { BASKETBALL } = jiti("../src/lib/sports/ask-basketball.ts");
const { HOCKEY } = jiti("../src/lib/sports/ask-hockey.ts");
const { BASEBALL } = jiti("../src/lib/sports/ask-baseball.ts");
const { asksOf, asksOnCouch } = jiti("../src/lib/sports/ask-pace.ts");
const { askNamed } = jiti("../src/lib/sports/ask-words.ts");
const { hoops, rink, diamond, PEOPLE, SIDES } = require("./fixtures/made-up-games");

const IDS = SIDES.map((s) => s.id);
const called = (id) => PEOPLE[id].called;
/** Every ending a game has, three games of each. */
const GAMES = [
  [BASKETBALL, hoops, ["regulation", "overtime", 2, 4]],
  [HOCKEY, rink, ["regulation", "overtime", "shootout", 2, 3]],
  [BASEBALL, diamond, ["regulation", "extras", 6, 9]],
].flatMap(([sport, make, ends]) => ends.flatMap((end) => [1, 2, 3].map((seed) => ({ sport, end, name: `${sport.name}, ${end}, ${seed}`, g: make({ seed, ends: end }).g }))));
const each = (f) => GAMES.forEach((x) => f(x, B.breakQuestions(x.sport, x.g)));
const short = (x) => typeof x.end === "number";

test("about as many a game as were said yes to, never two inside four minutes, nor two alike running", () => {
  each((x, qs) => {
    if (!short(x)) assert.ok(qs.length >= x.sport.words.all - 3 && qs.length <= x.sport.words.all + 2, `${x.name}: ${qs.length}`);
    assert.equal(qs[0].kind, "opens", x.name);
    assert.equal(new Set(qs.map((q) => q.id)).size, qs.length, x.name);
    qs.slice(1).forEach((q, n) => {
      assert.ok(q.at - qs[n].at >= B.GAP_MS, `${x.name}: ${q.kind}`);
      assert.notEqual(q.kind, qs[n].kind, `${x.name}: twice running`);
    });
  });
});

test("no two open at once that one play answers: who scores first is who scores next till somebody has", () => {
  let n = 0;
  each((x, qs) => {
    for (const [k, q] of qs.entries()) {
      const upTo = x.g.plays.slice(0, q.i + 1);
      for (const u of qs.slice(0, k).filter((y) => x.sport.came(y.ask, upTo, y.i, false).answer == null)) {
        const both = (x.sport.alike ?? []).some((a) => a.includes(u.kind) && a.includes(q.kind));
        n += Number(u.kind === "opens");
        assert.ok(!both || (q.people.length && !u.people.some((id) => q.people.includes(id))), `${x.name}: ${q.kind} while ${u.kind} was open`);
      }
    }
  });
  assert.ok(n > 10, `${n}`);
  assert.ok([HOCKEY, BASEBALL].every((s) => s.alike.some((a) => a.includes("opens") && a.includes("next"))));
});

test("the same questions on every phone: what's been asked stays as it was while the plays come, one at a time", () => {
  for (const x of GAMES.filter((_, n) => n % 3 === 0)) {
    const all = B.breakQuestions(x.sport, x.g);
    const last = x.g.plays.length - 1;
    for (let i = 0; i <= last; i += i < 40 ? 1 : 3) assert.deepEqual(B.breakQuestions(x.sport, { ...x.g, plays: x.g.plays.slice(0, i + 1) }), all.filter((q) => q.i <= i), `${x.name} at ${i}`);
  }
});

test("every one's answered or given back, known where it's known and not a play sooner, and never otherwise after", () => {
  each((x, qs) => {
    const { plays } = x.g;
    const last = plays.length - 1;
    for (const q of qs) {
      const c = x.sport.came(q.ask, plays, q.i, true);
      assert.ok(c.answer === "off" || c.answer in q.odds, `${x.name} ${q.kind}: ${c.answer}`);
      assert.ok(Number.isFinite(c.at) && c.i >= q.i, `${x.name} ${q.kind}`);
      for (const i of [q.i, c.i - 1].filter((n) => n >= q.i && n < c.i)) assert.equal(x.sport.came(q.ask, plays.slice(0, i + 1), q.i, false).answer, null, `${x.name} ${q.kind}, sooner`);
      if (c.i < last) for (const i of [c.i, last]) assert.deepEqual(x.sport.came(q.ask, plays.slice(0, i + 1), q.i, false), c, `${x.name} ${q.kind}, later`);
    }
  });
});

test("a game that's stopped gives back whatever hadn't come: nobody's wrong about what there was no time for", () => {
  for (const x of GAMES.filter(short)) {
    const reg = { basketball: 4, hockey: 3, baseball: 9 }[x.sport.name];
    if (x.end >= reg) continue;
    const qs = B.breakQuestions(x.sport, x.g);
    const open = qs.filter((q) => x.sport.came(q.ask, x.g.plays, q.i, false).answer == null);
    assert.ok(open.length, x.name);
    for (const q of open) assert.equal(x.sport.came(q.ask, x.g.plays, q.i, true).answer, "off", `${x.name} ${q.kind}`);
    // And the same with the final's own line after it, as a game that's over has.
    const plays = [...x.g.plays, { ...x.g.plays.at(-1), id: "zt:final", kind: "final", final: true, deltas: {} }];
    for (const q of open) assert.equal(x.sport.came(q.ask, plays, q.i, true).answer, "off", `${x.name} ${q.kind}, with its final`);
  }
});

test("nothing that's asked or said tells anybody there's to be more of it, and nothing's asked once it's close to over", () => {
  each((x, qs) => {
    const reg = { basketball: 4, hockey: 3, baseball: 9 }[x.sport.name];
    for (const q of qs) {
      const seen = x.g.plays.slice(0, q.i + 1);
      const s = x.sport.says(q.ask, called, seen, SIDES);
      assert.deepEqual(s.answers.map((a) => a.value).sort(), Object.keys(q.odds).sort(), x.name);
      const words = [s.lead, s.ask, s.short, s.title, s.chip, x.sport.when(q.ask, seen), ...Object.keys(q.odds).map((a) => x.sport.result(q.ask, called, a, SIDES)), ...s.answers.map((a) => a.label)];
      for (const w of words) assert.ok(w && !/overtime|\bOT\b|shootout|extra|10th|undefined|NaN|\bnull\b|tonight/.test(w), `${x.name} ${q.kind}: ${w}`);
      assert.ok(s.chip.length <= 30 && s.short.length <= 48, `${x.name}: ${s.chip} / ${s.short}`);
      if (q.i >= 0) assert.ok(seen.at(-1).period < reg || (x.sport.name !== "baseball" && seen.at(-1).period === reg), x.name);
    }
  });
});

test("neither answer's likelier than two in three, and a quick one's nearer even than that", () => {
  each((x, qs) => {
    for (const q of qs) {
      const odds = Object.values(q.odds);
      assert.equal(odds[0] + odds[1], 100);
      assert.ok(B.oddsOf(q) <= (q.quick ? B.EVEN : B.FAIR) + 0.005, `${x.name} ${q.kind} ${odds}`);
      assert.equal(q.quick, x.sport.soon.has(q.kind));
    }
  });
});

test("one that comes from somebody else's phone is as this sport makes them, or it's refused", () => {
  const seen = new Set();
  each((x, qs) => {
    for (const q of qs) {
      const a = JSON.parse(JSON.stringify(q.ask));
      seen.add(a.of);
      assert.ok(x.sport.fine(a, IDS), `${x.name} ${JSON.stringify(a)}`);
      assert.ok(x.sport.of.includes(a.of.slice(x.sport.name.length + 1)));
      for (const bad of [{ team: "3" }, { who: "espn:x" }, { to: 7.5 }, { period: 0 }, { period: 5, half: "top", clock: -1 }, { words: "hello" }, { of: `${x.sport.name}-nothing` }]) assert.equal(x.sport.fine({ ...a, ...bad }, IDS), false, `${x.name} ${JSON.stringify({ ...a, ...bad })}`);
      for (const k of Object.keys(a)) if (k !== "of" && !["basketball-three", "baseball-first"].includes(a.of)) assert.equal(x.sport.fine({ ...a, [k]: undefined }, IDS), false, `${a.of} without its ${k}`);
    }
  });
  // (Every sport's name is in front: they're all kept in one place.)
  assert.ok([...seen].every((of) => /^(basketball|hockey|baseball)-[a-z]+$/.test(of)) && seen.size > 30, `${seen.size}`);
});

test("chips are double in the last part, a call somebody makes has its break to itself, and one's found again by its id", () => {
  each((x, qs) => {
    if (!short(x)) assert.ok(qs.at(-1).late && !qs[0].late, x.name);
    for (const q of qs) assert.equal(B.breakAt(q.id, x.g.plays), q.i);
    const q = qs[3];
    const theirs = B.breakQuestions(x.sport, { ...x.g, calls: [{ at: q.at - 60_000 }] });
    assert.ok(!theirs.some((y) => y.id === q.id), x.name);
    assert.deepEqual(theirs.slice(0, 3), qs.slice(0, 3));
  });
  assert.equal(B.breakAt("zt7.w", [{ id: "zt7" }]), 0);
  assert.equal(B.breakAt("gone", [{ id: "zt7" }]), null);
});

test("somebody who comes in while they're playing has one at once, near even: but in baseball, where the next break's minutes off, and not when it's nearly over", () => {
  for (const x of GAMES.filter((y) => y.end === "regulation")) {
    const early = Math.floor(x.g.plays.length / 3);
    const at = Date.parse(x.g.plays[early].at);
    const q = B.breakFirst(x.sport, { ...x.g, plays: x.g.plays.slice(0, early + 1) }, at);
    if (x.sport.name === "baseball") {
      assert.equal(q, null);
      continue;
    }
    assert.ok(q && B.oddsOf(q) <= B.FAIR && !q.quick, x.name);
    assert.equal(B.breakAt(q.id, x.g.plays), early);
    assert.equal(B.breakFirst(x.sport, x.g, at), null, "it's over");
  }
});

test("basketball's and hockey's are a room's to ask for; on a couch they're football's only, and nothing's looked for before ours goes up", () => {
  for (const league of ["basketball/nba", "hockey/nhl"]) assert.ok(asksOf(league) && !asksOnCouch(league), league);
  assert.ok(asksOnCouch("football/nfl"));
});

test("with who asked over it, a question says who it's about by itself", () => {
  const had = new Set();
  each((x, qs) => {
    // (Baseball's to do with its rooms: "Is he back out?" and a batter's first pitch name nobody either.)
    for (const q of qs.filter((y) => x.sport !== BASEBALL && y.ask.who)) {
      const s = x.sport.says(q.ask, called, x.g.plays.slice(0, q.i + 1), SIDES);
      const said = [askNamed(s.ask, [q.ask.who, q.ask.and].filter(Boolean).map((id) => called(id.replace(/^.*:/, ""))).join(" and ")), ...s.answers.map((a) => a.label)].join(" ");
      for (const id of [q.ask.who, q.ask.and].filter(Boolean)) assert.ok(said.includes(called(id.replace(/^.*:/, ""))), `${x.name} ${q.kind}: ${said}`);
      had.add(`${x.sport.name}-${q.kind}`);
    }
  });
  for (const k of ["basketball-man", "hockey-man", "hockey-two"]) assert.ok(had.has(k), `${k}: ${[...had]}`);
  assert.equal(askNamed("Does either get a shot on goal in the next 5 minutes?", "MacKinnon and Nelson"), "Does MacKinnon or Nelson get a shot on goal in the next 5 minutes?");
  assert.equal(askNamed("Who scores next?", "Capitals"), "Who scores next?");
});

test("everything somebody could ask at a break: ours is among them", () => {
  each((x, qs) => {
    for (const s of x.sport.stops(x.g.plays, null)) {
      const q = qs.find((y) => y.i === s.i && y.brk === s.brk);
      if (q) assert.ok(B.breakAsks(x.sport, x.g, s).some((y) => JSON.stringify(y.ask) === JSON.stringify(q.ask)), `${x.name} ${q.kind}`);
    }
  });
});

test("before it begins there's one by when it really will, which isn't when it's listed for; with no clock at all there's none", () => {
  for (const sport of [BASKETBALL, HOCKEY, BASEBALL]) {
    const g = { sides: SIDES, plays: [], people: PEOPLE, total: null, homeBy: null, edge: null, avg: {} };
    assert.deepEqual(B.breakQuestions(sport, g), []);
    const starts = Date.parse("2027-01-02T00:00:00Z");
    const [q] = B.breakQuestions(sport, { ...g, starts });
    assert.deepEqual([q.kind, q.id, q.at], ["opens", "opens", starts + (sport.begins ?? 0) - B.OPENS_MS]);
    // Somebody who sits down minutes after that is still asked, if it hasn't begun; once it has, it's three minutes before the first play and shut at it.
    assert.ok(q.until >= q.at + 8 * 60_000);
  }
  // An NBA game that's listed for 7:30 tips at 7:40 or later: asked at 7:27, nearly everybody'd be too late for it.
  assert.deepEqual([BASKETBALL, HOCKEY, BASEBALL].map((s) => (s.begins ?? 0) / 60_000), [10, 8, 0]);
  {
  }
});
