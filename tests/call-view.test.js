// A mid-game call as its screens say it (src/lib/sports/call-view.ts): what's true now and the question, how it stands at a moment (known
// at the play that decides it, never before), what came of it, the same by the server's own window (window.ts), and the night's one
// count. On the recorded games tests/sports-call-prompt.test.js asks from, and small made-up plays.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const V = jiti("../src/lib/sports/call-view.ts");
const P = jiti("../src/lib/sports/call-prompt.ts");
const W = jiti("../src/lib/sports/window.ts");
const F = jiti("../src/lib/sports/final.ts");
const { makeWords } = jiti("../src/lib/sports/make-game.ts");
const { sportOf } = jiti("../src/lib/sports/index.ts");
const React = (globalThis.React = require("react"));
const { renderToStaticMarkup } = require("react-dom/server");
const { Climb } = require("jiti")(__filename, { interopDefault: true, jsx: true, alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } })("../src/new/sports/midgame/parts.tsx");

const sport = sportOf("football/nfl");
const games = ["nfl-401872958.json", "nfl-401873017.json", "nfl-401873105.json"].map((f) => {
  const s = structuredClone(require(`./fixtures/espn/${f}`));
  const plays = sport.timeline(s).filter((p) => !p.final);
  const people = Object.values(sport.readBox(s).people);
  const sides = s.header.competitions[0].competitors.map((c) => ({ id: String(c.team.id), short: c.team.displayName.split(" ").pop(), abbr: c.team.abbreviation })).reverse();
  const projections = people.map((p) => ({ name: p.name, side: p.team, position: null, PYDS: 230, RYDS: 55, RECYDS: 55 }));
  return { league: "football/nfl", plays, sides, total: 45.5, homeBy: 3, projections, people, injuries: [], calls: [] };
});

test("known at the play that decides it, never a play early, and as the server's own window has it", () => {
  let n = 0;
  for (const g of games)
    for (const x of P.promptsOf(g)) {
      const end = V.standingOf(x.make, g.plays, true);
      assert.ok(end.answer, x.text);
      const said = W.windowCall(F.keptPlays(g.plays), x.make.part, true);
      assert.equal(end.answer, said == null || said === "draw" ? "off" : said, x.text);
      // Play by play: nothing until it's known, then the same for good.
      let known = null;
      for (let i = g.plays.findIndex((p) => p.id === x.id); i < g.plays.length; i++) {
        const s = V.standingOf(x.make, g.plays.slice(0, i + 1), false);
        if (known) assert.equal(s.answer, known, `${x.text}: changed at play ${i}`);
        known ??= s.answer;
      }
      if (known) assert.equal(known, end.answer, x.text);
      n++;
    }
  assert.ok(n > 24, String(n));
});

test("what's true now and the question, in a dozen words, its answers two", () => {
  for (const g of games)
    for (const x of P.promptsOf(g)) {
      const people = Object.fromEntries(g.people.map((p) => [p.id, p]));
      const v = V.viewOf(x.make, x.at, g.plays, g.sides, people);
      assert.ok(v.lead && v.ask.endsWith("?") && v.ask.split(" ").length <= 13, `${v.lead}. ${v.ask}`);
      assert.equal(v.answers.length, 2);
      assert.deepEqual(v.answers.map((a) => a.value).sort(), Object.keys(x.odds).sort());
      if (v.track) {
        const i = g.plays.findIndex((p) => p.id === x.id);
        assert.equal(V.standingOf(x.make, g.plays.slice(0, i + 1), false).now, v.track.from, "the climb starts where the words say");
        assert.ok(v.track.to > v.track.from);
      }
      assert.ok(!/undefined|NaN/.test(JSON.stringify(v)), JSON.stringify(v));
      const r = V.resultOf(v, x.make, V.standingOf(x.make, g.plays, true), g.sides, v.answers[0].value);
      assert.ok(r.what && !/undefined|NaN/.test(r.what), r.what);
      assert.ok(V.callAbout(x.text).length < 40, V.callAbout(x.text));
    }
});

// ---- small made-up plays ----
const T = Date.parse("2026-12-20T20:00:00Z");
let n = 0;
const play = (o = {}) => ({ id: `p${n}`, at: new Date(T + n++ * 60_000).toISOString(), period: 1, half: null, clock: `${14 - (n % 14)}:00`, text: "", kind: "rush", team: "A", unit: "d1", people: [], score: { A: 0, B: 0 }, deltas: {}, ...o });
const sides = [{ id: "A", short: "Cowboys" }, { id: "B", short: "Rams" }];
const words = { label: "By halftime", in: "by halftime", the: "the half", closes: "at the next play" };
const make = (call, part, more = {}) => ({ kind: "call", stat: "", call, part, words, ...more });
const after = (p) => ({ kind: "moment", at: Date.parse(p.at) + 1 });

test("a number: the whole game's, a yes the moment it's there, though a loss takes it back under", () => {
  n = 0;
  const run = (yds, o) => play({ deltas: { 7: { RYDS: yds } }, ...o });
  const plays = [run(20), run(25), run(10), run(8), run(-5), run(3, { period: 2 }), play({ kind: "end-of-half", period: 2, clock: "0:00", unit: null })];
  const m = make("yes", { from: after(plays[1]), to: { kind: "period", period: 2 }, asks: { kind: "total", of: "espn:7", stat: "RYDS", to: 60 } }, { ofName: "Williams" });
  assert.equal(makeWords("football/nfl", m).sentence, "Williams gets to 60 rushing yards by halftime?");
  const v = V.viewOf(m, Date.parse(plays[1].at), plays, sides, { 7: { team: "A" } });
  assert.deepEqual([v.lead, v.ask, v.title, v.team, v.person], ["Williams has 45 rushing yards", "Gets to 60 by halftime?", "Williams, rushing yards", "A", "7"]);
  assert.deepEqual(v.track, { from: 45, to: 60, unit: "rushing yards" });
  assert.equal(V.standingOf(m, plays.slice(0, 3), false).now, 55);
  const got = V.standingOf(m, plays.slice(0, 5), false);
  assert.deepEqual([got.answer, got.now, got.at], ["yes", 63, Date.parse(plays[3].at)], "63 when it got there, though he's lost 5 since");
  assert.equal(V.resultOf(v, m, got, sides, "yes").what, "Williams got to 63, past 60");
  assert.deepEqual(V.resultOf(v, m, got, sides, "no"), { what: "Williams got to 63, past 60", how: "Not this time. You said No", right: false });
  const short = { ...m, part: { ...m.part, asks: { ...m.part.asks, to: 80 } } };
  const end = V.standingOf(short, plays, false);
  assert.equal(end.answer, "no", "the half's own end settles it, not the 3rd quarter's kickoff");
  assert.equal(V.resultOf(V.viewOf(short, Date.parse(plays[1].at), plays, sides), short, end, sides, "yes").what, "Williams got to 61, 19 short");
});

test("a play taken back since it was asked: the words and the climb say what's left of it", () => {
  n = 0;
  const run = (yds) => play({ deltas: { 7: { RYDS: yds } } });
  const plays = [run(3), run(5), run(0)];
  const m = make("yes", { from: after(plays[1]), to: { kind: "period", period: 2 }, asks: { kind: "total", of: "espn:7", stat: "RYDS", to: 20 } }, { ofName: "Williams" });
  assert.equal(V.viewOf(m, Date.parse(plays[1].at), plays, sides).lead, "Williams has 8 rushing yards");
  // The league looks again: the second run never counted.
  const since = plays.map((p, i) => (i === 1 ? { ...p, deltas: {} } : p));
  const v = V.viewOf(m, Date.parse(plays[1].at), since, sides);
  assert.deepEqual([v.lead, v.track.from, V.standingOf(m, since, false).now], ["Williams has 3 rushing yards", 3, 3]);
  // A phone that has kept the words from when it asked: the bar's quiet part (what was there then) stops at where it stands now.
  const old = V.viewOf(m, Date.parse(plays[1].at), plays, sides);
  const bar = renderToStaticMarkup(React.createElement(Climb, { v: old, s: V.standingOf(m, since, false), league: "football/nfl" }));
  assert.match(bar, /scaleX\(0\.15\)/);
  assert.match(bar, /width:15%/);
  assert.doesNotMatch(bar, /width:40%/);
  // As it was before anything was taken back: 8 of 20, then 11 of 20 with the quiet part still 8.
  const on = renderToStaticMarkup(React.createElement(Climb, { v: old, s: V.standingOf(m, [...plays, run(3)], false), league: "football/nfl" }));
  assert.match(on, /scaleX\(0\.55\)/);
  assert.match(on, /width:40%/);
});

test("a drive: scored, or over at the punt; the other side scoring on it is a no", () => {
  n = 0;
  const kick = play({ unit: "d0", team: "B" });
  const m = make("yes", { from: { kind: "next-unit", after: kick.id }, to: { kind: "unit" }, asks: { kind: "scores", team: "A" } }, { ofName: "Cowboys", words: { ...words, the: "the Cowboys' next drive" } });
  assert.equal(makeWords("football/nfl", m).sentence, "Do the Cowboys score on their next drive?");
  const a = [play(), play()];
  assert.equal(V.standingOf(m, [kick, ...a], false).answer, null);
  assert.equal(V.standingOf(m, [kick, ...a, play({ kind: "punt", spot: { sport: "football", ball: "B" }, deltas: { p: { PUNT: 1 } } })], false).answer, "no");
  assert.equal(V.standingOf(m, [kick, ...a, play({ score: { A: 3, B: 0 } })], false).answer, "yes");
  assert.equal(V.standingOf(m, [kick, ...a, play({ kind: "interception", spot: { sport: "football", ball: "B" }, score: { A: 0, B: 6 } })], false).answer, "no");
});

test("one player against another: whoever has more at the end, level for nobody", () => {
  n = 0;
  const plays = [play({ deltas: { 1: { RECYDS: 20 }, 2: { RECYDS: 20 } } }), play({ deltas: { 2: { RECYDS: 9 } } }), play({ kind: "end-period", unit: null, clock: "0:00" })];
  const m = make("more", { from: after(plays[0]), to: { kind: "period", period: 1 }, asks: { kind: "more", stat: "RECYDS", of: [{ id: "espn:1", name: "Lamb" }, { id: "espn:2", name: "Nacua" }] } });
  const v = V.viewOf(m, Date.parse(plays[0].at), plays, sides);
  assert.equal(v.lead, "Lamb has 20, Nacua 20");
  assert.deepEqual(v.answers.map((x) => [x.value, x.person]), [["Lamb", "1"], ["Nacua", "2"]]);
  assert.equal(V.standingOf(m, plays.slice(0, 2), false).answer, null);
  const s = V.standingOf(m, plays, false);
  assert.deepEqual([s.answer, s.both], ["Nacua", [20, 29]]);
  assert.equal(V.resultOf(v, m, s, sides, "Lamb").what, "Nacua had more, 29 to 20");
  assert.equal(V.standingOf(m, [plays[0], plays[2]], false).answer, "off");
});

test("a side again, a touchdown before the half, the 2nd half and the next score", () => {
  n = 0;
  const p = [play({ period: 2, score: { A: 7, B: 10 } }), play({ period: 2, score: { A: 10, B: 10 } }), play({ kind: "end-of-half", period: 2, clock: "0:00", unit: null, score: { A: 10, B: 10 } }), play({ period: 3, score: { A: 10, B: 17 } }), play({ period: 4, score: { A: 10, B: 17 } })];
  const again = make("yes", { from: after(p[0]), to: { kind: "end" }, asks: { kind: "scores", team: "A" } }, { ofName: "Cowboys" });
  assert.equal(V.standingOf(again, p.slice(0, 2), false).answer, "yes");
  assert.equal(V.viewOf(again, Date.parse(p[0].at), p, sides).lead, "Cowboys are down 3");
  const td = make("yes", { from: after(p[0]), to: { kind: "period", period: 2 }, asks: { kind: "scores", least: 6 } });
  assert.equal(makeWords("football/nfl", td).sentence, "A touchdown before halftime?");
  assert.equal(V.standingOf(td, p.slice(0, 3), false).answer, "no", "a field goal isn't one");
  const half = make("outscores", { from: { kind: "period", period: 3 }, to: { kind: "end" }, asks: { kind: "outscores" } });
  assert.equal(V.standingOf(half, p, false).answer, null);
  assert.equal(V.standingOf(half, p, true).answer, "B");
  const next = make("next", { from: after(p[2]), to: { kind: "score" } }, { ofName: "Cowboys or Rams" });
  assert.equal(makeWords("football/nfl", next).sentence, "Who scores next, Cowboys or Rams?");
  assert.equal(V.standingOf(next, p.slice(0, 4), false).answer, "B");
  assert.equal(V.standingOf(next, p.slice(0, 3), true).answer, "off", "nobody scored again: it counts for nobody");
});

test("the night's count: once for the chip and once for the tally, never a zero for someone who answered none", () => {
  const a = (who, answer, you = false) => ({ who, name: who, you, answer });
  const calls = [
    { right: ["yes"], answers: [a("me", "yes", true), a("sam", "no")] },
    { right: ["Lamb"], answers: [a("me", "Nacua", true), a("sam", "Lamb")] },
    { right: ["off"], off: true, answers: [a("me", "yes", true), a("casey", "no")] },
    { right: null, answers: [a("me", "yes", true), a("casey", "no")] },
    { right: [], answers: [a("me", "x", true)] },
    { right: ["no"], answers: [a("sam", "no")] },
  ];
  const c = V.countOf(calls);
  assert.deepEqual([c.right, c.decided], [1, 3], "one no answer of yours was right in still counts as decided");
  assert.deepEqual(c.rows.map((r) => [r.name, r.points, r.of]), [["sam", 2, 3], ["me", 1, 3]]);
  assert.equal(c.rows.find((r) => r.you).points, c.right, "the chip and the tally say the same");
  assert.deepEqual(V.countOf([]), { right: 0, decided: 0, rows: [] });
});

test("a call said short, beside your answer", () => {
  for (const [text, short] of [
    ["How does the 49ers' next drive end?", "49ers' next drive"],
    ["Do the Rams score on their next drive?", "Rams score, next drive"],
    ["J. Williams gets to 60 rushing yards by the end of the game?", "J. Williams, 60 rushing yards"],
    ["Do the two teams get to 40 points between them by halftime?", "40 points between them"],
    ["Who has more rushing yards by halftime, Lamb or Nacua?", "More rushing yards"],
    ["Who scores more in the 2nd half?", "2nd half"],
    ["Purdy gets 79 or more passing yards in the 2nd quarter?", "Purdy, passing yards"],
    ["Who wins the 2nd half?", "2nd half"],
  ]) assert.equal(V.callAbout(text), short);
});
