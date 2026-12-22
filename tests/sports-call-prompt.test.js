// Calls that come up by themselves during a game (src/lib/sports/call-prompt.ts) and whose drive comes next (make-game.ts nextDrive):
// when one's asked, its line, never the same kind or person twice running, the couch's own calls, and a clock behind live, on a
// recorded NFL game (tests/fixtures/espn/nfl-401872958.json, Cardinals at 49ers) and small made-up plays.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const P = jiti("../src/lib/sports/call-prompt.ts");
const M = jiti("../src/lib/sports/make-game.ts");
const O = jiti("../src/lib/sports/call-odds.ts");
const { sportOf, specContextOf } = jiti("../src/lib/sports/index.ts");
const Spec = require("../src/lib/game/game-spec/index.js");

const FILES = ["nfl-401872958.json", "nfl-401873017.json", "nfl-401873105.json"];
const load = (f) => {
  const s = structuredClone(require(`./fixtures/espn/${f}`));
  const sport = sportOf("football/nfl");
  const plays = sport.timeline(s);
  const people = Object.values(sport.readBox(s).people);
  const sides = s.header.competitions[0].competitors.map((c) => ({ id: String(c.team.id), short: c.team.displayName.split(" ").pop(), abbr: c.team.abbreviation }));
  // Whoever plays is projected what the usual game gives them (a recording's box score has no positions).
  const lines = sport.reduce(plays, Infinity, sides.map((x) => x.id)).lines;
  const projections = people.map((p) => {
    const l = lines[p.id] ?? {};
    return { name: p.name, side: p.team, position: null, PYDS: (l.PATT ?? 0) > 5 ? 230 : 0, RYDS: (l.RATT ?? 0) > 5 ? 60 : 0, RECYDS: (l.REC ?? 0) > 2 ? 55 : 0 };
  });
  return { league: "football/nfl", plays, sides, total: 45.5, homeBy: 3.5, projections, people, injuries: [], calls: [] };
};
const games = FILES.map(load);
const clock = (p) => {
  const [m, s] = (p.clock ?? "0:00").split(":").map(Number);
  return (p.period - 1) * 900 + 900 - (/^end/.test(p.kind) ? 0 : m * 60 + s);
};

test("only at a break, 2 minutes of game clock and 5 real ones apart, none in the last 2 of a half, and the half always asks", () => {
  for (const g of games) {
    const out = P.promptsOf(g);
    assert.ok(out.length >= 3 && out.length <= 17, `about a dozen in a whole game: ${out.length}`);
    const from = out.map((x) => g.plays.find((p) => p.id === x.id));
    for (let i = 1; i < from.length; i++) if (from[i].kind !== "end-of-half") {
      assert.ok(clock(from[i]) - clock(from[i - 1]) >= P.PROMPT_GAP_S, "2 minutes of game clock apart");
      assert.ok(Date.parse(from[i].at) - Date.parse(from[i - 1].at) >= P.PROMPT_GAP_MS, "5 real minutes apart");
    }
    for (const p of from) if (p.period % 2 === 0 && !/^end/.test(p.kind)) assert.ok(p.period * 900 - clock(p) >= P.PROMPT_GAP_S, "the half keeps its place; a game's end asks nothing");
  }
});

test("the half opens with who wins the 2nd", () => {
  for (const g of games) {
    const half = P.promptsOf(g).find((x) => g.plays.find((p) => p.id === x.id).kind === "end-of-half");
    assert.equal(half.kind, "winner");
    assert.equal(half.text, "Who wins the 2nd half?");
  }
});

test("never the same kind or the same person twice running", () => {
  for (const g of games) {
    const out = P.promptsOf(g);
    for (let i = 1; i < out.length; i++) assert.notEqual(out[i].kind, out[i - 1].kind);
    const people = out.flatMap((x) => (x.person ? [x.person] : []));
    for (let i = 1; i < people.length; i++) assert.notEqual(people[i], people[i - 1]);
  }
});

test("a line is a half point above nothing, on a part not begun, and every prompt's a game our check takes", () => {
  for (const g of games)
    for (const x of P.promptsOf(g)) {
      if (x.make.kind === "ou") assert.ok(x.make.line > 5 && x.make.line % 1 === 0.5, `${x.text} ${x.make.line}`);
      const m = M.makeSpec("football/nfl", x.make);
      assert.ok(m.spec, m.why);
      assert.deepEqual(Spec.specProblems({ ...m.spec, span: { from: 1, to: 1 } }, specContextOf(sportOf("football/nfl"), "football/nfl")), []);
      assert.ok(!/possession|over or under|\.5/i.test(x.text), x.text);
      // It starts now: at the next snap, or at the break's own quarter or half.
      const from = g.plays.find((p) => p.id === x.id);
      const f = x.make.part.from;
      assert.ok(f.kind === "next-unit" || (/^end/.test(from.kind) && f.period === from.period + 1), "about what's next, not what's later");
      // The chat's card knows its answers from the question alone.
      const kind = M.callKindOf(x.text);
      assert.equal(kind, { drive: "drive", winner: "winner", player: "ou", points: "ou" }[x.kind]);
      if (kind === "ou") assert.deepEqual(M.callOptions(kind, g.sides, x.text).map((o) => o.label), [`${x.make.line + 0.5} or more`, `${x.make.line - 0.5} or fewer`]);
    }
});

test("the line: the projection's share, moved by the game so far", () => {
  assert.equal(P.expected(60, 0, 0), 60, "before anything, the projection");
  assert.ok(P.expected(60, 60, 0.5) > 60, "ahead of it at the half: more");
  assert.ok(P.expected(60, 10, 0.5) < 60, "behind it: less");
  assert.ok(P.expected(60, 60, 0.5) < 120, "never just the pace so far");
});

test("someone out, or hurt in the game, is never asked about", () => {
  const g = games.find((x) => P.promptsOf(x).some((y) => y.kind === "player"));
  assert.ok(g, "one of them has one about a player");
  const first = P.promptsOf(g).find((x) => x.kind === "player");
  const at = g.plays.findIndex((p) => p.id === first.id);
  const who = g.people.find((p) => p.id === first.person);
  const abbr = g.sides.find((s) => s.id === who.team).abbr;
  const words = who.name.split(" ");
  const plays = g.plays.map((p, i) => (i === at - 1 ? { ...p, text: `${p.text} ** Injury Update: ${abbr}-${words[0][0]}.${words.slice(1).join(" ")} has been ruled out.` } : p));
  assert.notEqual(P.promptsOf({ ...g, plays }).find((x) => x.id === first.id)?.person, first.person);
});

test("Patriots at Chiefs, 2026-12-21: Maye's ruled out, so nothing's ever asked about him; the passing is DeVito's", () => {
  // The game's own report (ESPN 401873139) and Sleeper's Week 15 projections, before the kickoff; the plays are made up.
  const injuries = [
    { id: "4431452", name: "Drake Maye", team: "17", position: "QB", status: "Out", why: null },
    { id: "3055899", name: "Harrison Butker", team: "12", position: "PK", status: "Out", why: null },
  ];
  const people = [
    { id: "4431452", name: "Drake Maye", team: "17", position: "QB" },
    { id: "3912092", name: "Tommy DeVito", team: "17", position: "QB" },
  ];
  const projections = [{ name: "Tommy DeVito", side: "17", position: "QB", PYDS: 156, RYDS: 14, RECYDS: 0 }];
  const sides = [{ id: "17", short: "Patriots", abbr: "NE" }, { id: "12", short: "Chiefs", abbr: "KC" }];
  const T = Date.parse("2026-12-22T01:16:00Z");
  let n = 0;
  const pl = (o) => ({ id: `4018731390000${10 + n}`, at: new Date(T + n++ * 40_000).toISOString(), period: 1, half: null, clock: `${14 - Math.floor(n / 2)}:00`, text: "", kind: "catch", team: "17", unit: "d1", people: [], score: { 17: 0, 12: 0 }, deltas: {}, spot: { sport: "football", ball: "17" }, ...o });
  const throws = (who) => Array.from({ length: 6 }, () => pl({ deltas: { [who]: { PATT: 1, PYDS: 7 } } }));
  const kick = pl({ kind: "kickoff", team: "12" });
  const run = (who, more = {}) => P.promptsOf({ league: "football/nfl", plays: [kick, ...throws(who), pl({ kind: "end-period", clock: "0:00" })], sides, total: null, projections, people, injuries, calls: [], ...more });
  const asked = run("3912092");
  assert.equal(asked.length, 1);
  assert.match(asked[0].text, /^DeVito gets \d+ or more passing yards in the 2nd quarter\?$/);
  assert.match(asked[0].note, /^Projected 82 by the half · 42 so far$/);
  assert.deepEqual(run("4431452"), [], "even with throws and nobody else to ask about");
  assert.deepEqual(run("4431452", { projections: [{ ...projections[0], name: "Drake Maye" }] }), [], "...and a projection from before he was ruled out");
});

test("a call said short, beside your answer", () => {
  assert.equal(P.callAbout("How does the 49ers' next drive end?"), "49ers' next drive");
  assert.equal(P.callAbout("Purdy gets 79 or more passing yards in the 2nd quarter?"), "Purdy, passing yards");
  assert.equal(P.callAbout("16 or more points in the rest of the game?"), "Points, rest of the game");
  assert.equal(P.callAbout("Who wins the 2nd half?"), "2nd half");
});

test("a call a person made has 10 minutes to itself; one made from a prompt is the prompt's", () => {
  const g = games[0];
  const out = P.promptsOf(g);
  const second = out[1];
  const theirs = P.promptsOf({ ...g, calls: [{ at: second.at - 60_000, text: "Who scores next?" }] });
  assert.ok(!theirs.some((x) => x.id === second.id), "one made a minute before: nothing asked");
  const own = P.promptsOf({ ...g, calls: out.map((x) => ({ at: x.at + 5000, text: x.text })) });
  assert.deepEqual(own.map((x) => x.id), out.map((x) => x.id), "the prompts' own calls change nothing");
  assert.equal(P.callOfPrompt(second, [{ at: second.at + 5000, text: second.text, id: "x" }]).id, "x", "someone else's answer to it is the call to join");
  assert.equal(P.callOfPrompt(second, [{ at: second.at - 600_000, text: second.text }]), null, "an older one's another drive's");
});

test("shown at your moment for a little while, gone once it's scored on or under way", () => {
  const g = games[0];
  const upTo = (t) => ({ ...g, plays: g.plays.filter((p) => !p.final && Date.parse(p.at) <= t) });
  const all = P.promptsOf(g);
  for (const x of all) {
    const now = P.promptNow(upTo(x.at + 1000), x.at + 1000);
    assert.equal(now?.id, x.id, "someone behind live is asked what live was, at their own moment");
    assert.equal(now.text, x.text);
    assert.equal(P.promptNow(upTo(x.until + 1), x.until + 1), null, "never late");
    assert.equal(P.promptNow(upTo(x.at - 1000), x.at - 1000)?.id === x.id, false, "never early");
  }
  // Scored since: gone at once.
  const x = all[0];
  const seen = upTo(x.at).plays;
  const last = seen[seen.length - 1];
  const more = { ...last, id: `${last.id}9`, deltas: {}, score: { ...last.score, [g.sides[0].id]: (last.score[g.sides[0].id] ?? 0) + 7 } };
  assert.equal(P.promptNow({ ...g, plays: [...seen, more] }, x.at + 1000), null);
});

test("no other sport asks yet, and nothing before the start", () => {
  assert.deepEqual(P.promptsOf({ ...games[0], league: "basketball/nba" }), []);
  assert.deepEqual(P.promptsOf({ ...games[0], plays: [] }), []);
});

// ---- the game button's ----

/** Every moment of every game someone could open it at: 10 s after each play. */
const moments = (g) => g.plays.flatMap((p, i) => (p.final || !p.at ? [] : [{ i, at: Date.parse(p.at) + 10_000, o: { ...g, plays: g.plays.slice(0, i + 1) } }]));

test("the button: each deal a different kind or person, never one asked, none about something begun; what it makes is a game our check takes", () => {
  let dealt = 0;
  for (const g of games)
    for (const { i, at, o } of moments(g).filter((_, n) => n % 4 === 0)) {
      const best = P.bestCalls(o, at, []);
      dealt += best.length;
      assert.ok(best.length <= P.BEST);
      assert.equal(new Set(best.map((x) => x.person ?? x.kind)).size, best.length, best.map((x) => x.text).join(" | "));
      for (const x of best) {
        assert.ok(M.makeSpec("football/nfl", x.make).spec);
        assert.equal(P.promptNow(o, at)?.id === x.id && x.until < at, false);
        if (x.make.part.from.kind === "period") assert.ok(x.make.part.from.period > g.plays[i].period, x.text);
      }
      if (!best.length) continue;
      // Asked: gone, at whatever line; the rest as they were.
      const rest = P.bestCalls(o, at, [{ at: at - 1000, text: best[0].text.replace(/\d+ or more/, "9 or more") }]);
      assert.ok(!rest.some((x) => P.askKey(x.text) === P.askKey(best[0].text)), best[0].text);
      assert.deepEqual(P.bestCalls(o, at, best.map((x) => ({ at, text: x.text }))).filter((x) => best.some((y) => y.text === x.text)), []);
    }
  assert.ok(dealt > 300);
});

test("the button's first is the popup's while it's due; asked, it's the next best", () => {
  for (const g of games)
    for (const x of P.promptsOf(g)) {
      const o = { ...g, plays: g.plays.filter((p) => !p.final && Date.parse(p.at) <= x.at + 1000) };
      assert.equal(P.bestCalls(o, x.at + 1000, [])[0].text, x.text);
      assert.notEqual(P.bestCalls(o, x.at + 1000, [{ at: x.at, text: x.text }])[0]?.text, x.text);
    }
});

test("the same drive's asked about once; the side's next one after it is another", () => {
  const g = games[0];
  const all = moments(g).flatMap(({ at, o }) => P.bestCalls(o, at, []).filter((x) => x.kind === "drive").map((x) => ({ at, o, x })));
  const first = all[0];
  const later = all.find((y) => y.x.text === first.x.text && y.at - first.at > 15 * 60_000);
  assert.ok(later);
  const asked = [{ at: first.at, text: first.x.text }];
  assert.ok(!P.bestCalls(first.o, first.at + 1000, asked).some((x) => x.kind === "drive"));
  assert.ok(P.bestCalls(later.o, later.at, asked).some((x) => x.text === first.x.text));
});

test("nothing good left: no card", () => {
  const g = games[0];
  const last = g.plays.findIndex((p) => p.period === 4 && /^0:/.test(p.clock ?? ""));
  const o = { ...g, plays: g.plays.slice(0, last + 1) };
  assert.deepEqual(P.bestCalls(o, Date.parse(g.plays[last].at) + 5000, []), [], "the last minute");
  assert.deepEqual(P.bestCalls({ ...g, plays: [] }, Date.now(), []), [], "before the start");
  assert.deepEqual(P.bestCalls({ ...g, league: "basketball/nba" }, Date.now(), []), []);
  // A drive about to begin isn't asked about: a minute and a half and more after a score, its kickoff's due.
  const i = g.plays.findIndex((p, n) => n && p.period === 1 && g.sides.some((s) => p.score[s.id] !== g.plays[n - 1].score[s.id]));
  const t = Date.parse(g.plays[i].at);
  const at = (ms) => P.bestCalls({ ...g, plays: g.plays.slice(0, i + 1) }, t + ms, []);
  assert.ok(at(20_000).some((x) => x.kind === "drive"));
  assert.ok(!at(100_000).some((x) => x.make.part.from.kind === "next-unit"));
});

test("the odds: whole percents adding to 100, each 3 to 95, on every card; a player's line is even; none for another league", () => {
  let n = 0;
  for (const g of games)
    for (const { at, o } of moments(g).filter((_, k) => k % 3 === 0))
      for (const x of P.bestCalls(o, at, [])) {
        assert.ok(x.odds, x.text);
        if (x.kind === "player") assert.deepEqual(x.odds, { over: 50, under: 50 });
        n++;
        const v = Object.values(x.odds);
        assert.deepEqual(Object.keys(x.odds).sort(), M.callOptions(M.callKindOf(x.text), g.sides, x.text).map((y) => y.value).sort(), "one an answer");
        assert.equal(v.reduce((a, b) => a + b, 0), 100);
        assert.ok(v.every((y) => Number.isInteger(y) && y >= 3 && y <= 95), v.join());
      }
  assert.ok(n > 100);
  assert.deepEqual(O.percents([1, 0, 0, 0]), [91, 3, 3, 3]);
  assert.deepEqual(O.percents([0.999, 0.001]), [95, 5]);
  assert.deepEqual(O.percents([1, 1, 1]), [34, 33, 33]);
  const college = P.bestCalls({ ...games[0], league: "football/college-football", plays: games[0].plays.slice(0, 30) }, Date.parse(games[0].plays[29].at) + 5000, []);
  assert.ok(college.length && college.every((x) => x.odds === null));
});

test("during a drive, a number's about a whole part still to come, or says it starts with the next drive; the half says how it stands", () => {
  let n = 0;
  for (const g of games)
    for (const { i, at, o } of moments(g)) {
      const p = g.plays[i];
      const best = P.bestCalls(o, at, []);
      for (const x of best) {
        const f = x.make.part.from;
        const drive = p.spot?.down === 2 && g.plays[i - 1]?.unit === p.unit && !/^end|timeout|warning/.test(p.kind);
        if (x.make.kind === "ou" && drive && f.kind === "next-unit") assert.match(x.text, /from the .+ next drive on\?$/, "never 'the rest of' with this drive left out");
        if (x.kind === "winner") {
          n++;
          assert.match(x.note, /^(Level at \d+|.+ up \d+-\d+) (at the half|now) · a tie counts for nobody$/);
        }
      }
    }
  assert.ok(n > 20);
  assert.equal(P.askKey("12 or more points from the Rams' next drive on?"), P.askKey("Over or under 9.5 points in the rest of the game?"));
});

test("the odds lean as the game does: nearer the end zone more touchdowns, the favourite's half likelier", () => {
  const play = (yardLine) => [{ kind: "interception", period: 1, clock: "8:00", score: { A: 0, B: 0 }, spot: { sport: "football", ball: "B", yardLine } }];
  const line = { homeBy: 3, total: 45 };
  const [near, far] = [O.driveOdds(play(80), "B", "B", line), O.driveOdds(play(10), "B", "B", line)];
  assert.ok(near.Touchdown > far.Touchdown + 15 && near.Punt < far.Punt - 20, JSON.stringify([near, far]));
  assert.ok(O.halfOdds("A", "B", { homeBy: 7, total: null }).B > 60 && O.halfOdds("A", "B", { homeBy: -7, total: null }).B < 40);
  assert.equal(O.halfOdds("A", "B", { homeBy: null, total: 45 }), null, "no line, no number");
});

// ---- whose drive comes next ----

const A = { id: "A", short: "Chiefs" };
const B = { id: "B", short: "Patriots" };
const play = (o) => ({ kind: "rush", team: "A", unit: "d1", period: 1, clock: "10:00", score: { A: 0, B: 0 }, spot: { sport: "football", ball: "A" }, ...o });
const next = (...ps) => M.nextDrive(ps, [B, A])?.id ?? null;
const opener = play({ kind: "kickoff", team: "B", spot: { sport: "football", ball: "A" } });

test("whose drive is next: during a drive the other side's, after a score whoever receives, after a punt or a turnover the side with it", () => {
  assert.equal(next(), null, "before the first play");
  assert.equal(next(opener), "B", "the Chiefs received: the Patriots' is next");
  assert.equal(next(opener, play({})), "B", "mid-drive");
  assert.equal(next(opener, play({}), play({ kind: "official-timeout" })), "B", "a stoppage changes nothing");
  assert.equal(next(opener, play({ score: { A: 7, B: 0 } })), "B", "scored on: they receive");
  assert.equal(next(opener, play({ kind: "interception", score: { A: 0, B: 7 }, spot: { sport: "football", ball: "B" } })), "A", "returned for a touchdown: the Chiefs receive");
  assert.equal(next(opener, play({ kind: "safety", score: { A: 0, B: 2 } })), "B", "a safety: the side that got it receives");
  assert.equal(next(opener, play({ kind: "punt", spot: { sport: "football", ball: "B" } })), "B");
  assert.equal(next(opener, play({ kind: "interception", spot: { sport: "football", ball: "B" } })), "B");
});

test("whose drive is next: at the half the side that kicked off, and not known where nobody can say", () => {
  const half = play({ kind: "end-of-half", period: 2, clock: "0:00" });
  assert.equal(next(opener, play({}), half), "B", "the Patriots kicked off to start: they receive");
  assert.equal(next(opener, play({ period: 2, clock: "0:00", score: { A: 3, B: 0 }, kind: "field-goal" })), "B", "scored as the half ran out: the half's rule, not the score's");
  assert.equal(next(opener, play({ period: 2, clock: "1:30" })), null, "the half can end first");
  assert.equal(next(opener, play({ period: 3, clock: "1:30" })), "B", "a 3rd quarter runs on");
  assert.equal(next(opener, play({ period: 4, clock: "0:00", kind: "end-of-regulation" })), null, "overtime's kickoff");
});

test("the next drive named, in Make a game too; either team only when it isn't known", () => {
  const at = { status: "in", period: 1, half: null, left: 0.5, lastPlay: "p1", moment: 1 };
  const [c] = M.callChoices("football/nfl", { ...at, next: A }, [B, A]);
  assert.equal(c.title, "Chiefs' next drive");
  assert.equal(c.ask, "How does the Chiefs' next drive end?");
  const ask = { kind: "call", stat: "", call: "drive", part: c.part, words: c.words, ofName: c.ofName };
  assert.equal(M.makeWords("football/nfl", ask).name, "Call · Chiefs' next drive");
  assert.equal(M.makeSpec("football/nfl", ask).spec.ask[0].ask, c.ask, "the game asks it as the sheet did");
  assert.equal(M.callKindOf(c.ask), "drive");
  const [u] = M.callChoices("football/nfl", { ...at, next: null }, [B, A]);
  assert.equal(u.ask, "How does the next drive end, either team?");
  assert.equal(M.callKindOf(u.ask), "drive");
  assert.equal(M.callKindOf("How does the next drive end?"), "drive", "a call made before this");
  const rest = M.partChoices("football/nfl", { ...at, period: 4, next: A }).choices.find((x) => x.id === "rest");
  assert.equal(rest.in, "from the Chiefs' next drive on");
  assert.ok(M.makeSpec("football/nfl", { kind: "ou", stat: "score", line: 9.5, part: rest.part, words: rest }).spec, "its words pass");
});
