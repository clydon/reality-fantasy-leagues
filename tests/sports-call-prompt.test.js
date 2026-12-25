// Calls that come up by themselves during a game (src/lib/sports/call-prompt.ts) and whose drive comes next (make-game.ts nextDrive):
// when one's asked, its two answers and how likely each is, never the same kind or person twice running, the couch's own calls, and a
// clock behind live, on three recorded NFL games (tests/fixtures/espn) and small made-up plays. How one reads and stands: call-view.test.js.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const P = jiti("../src/lib/sports/call-prompt.ts");
const M = jiti("../src/lib/sports/make-game.ts");
const O = jiti("../src/lib/sports/call-odds.ts");
const W = jiti("../src/lib/sports/window.ts");
const V = jiti("../src/lib/sports/call-view.ts");
const { keptPlays } = jiti("../src/lib/sports/final.ts");
const { sportOf, specContextOf } = jiti("../src/lib/sports/index.ts");
const Spec = require("../src/lib/game/game-spec/index.js");

const FILES = ["nfl-401872958.json", "nfl-401873017.json", "nfl-401873105.json"];
const load = (f) => {
  const s = structuredClone(require(`./fixtures/espn/${f}`));
  const sport = sportOf("football/nfl");
  const plays = sport.timeline(s);
  const people = Object.values(sport.readBox(s).people);
  const sides = [...s.header.competitions[0].competitors].sort((a, b) => Number(a.homeAway === "home") - Number(b.homeAway === "home")).map((c) => ({ id: String(c.team.id), short: c.team.displayName.split(" ").pop(), abbr: c.team.abbreviation }));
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

const all = games.map((g) => P.promptsOf(g));
const each = (f) => games.forEach((g, i) => all[i].forEach((x, n) => f(x, g, all[i], n)));
const from = (g, x) => g.plays.find((p) => p.id === x.id);

test("only at a break, 2 minutes of game clock and 5 real ones apart, about a dozen a game, and always one at half-time", () => {
  games.forEach((g, k) => {
    const out = all[k];
    assert.ok(out.length >= 8 && out.length <= 18, `${out.length}`);
    assert.ok(out.some((x) => from(g, x).kind === "end-of-half"), "one at half-time, whatever the odds of the 2nd half");
    for (let i = 1; i < out.length; i++) {
      if (out[i].kind !== "half") assert.ok(clock(from(g, out[i])) - clock(from(g, out[i - 1])) >= P.PROMPT_GAP_S);
      assert.ok(out[i].at - out[i - 1].at >= P.PROMPT_GAP_MS, "never two within 5 real minutes, the half's too");
    }
  });
  each((x, g) => {
    const p = from(g, x);
    assert.ok(P.breakAt(g.plays, g.plays.indexOf(p), g.sides));
    if (p.period === 4) assert.ok(3600 - clock(p) >= 150, "a game's end asks nothing");
  });
});

test("the same live and behind: asked from the plays up to each moment alone", () => {
  games.forEach((g, k) => {
    for (const n of [40, 80, 120, 160]) {
      const plays = g.plays.slice(0, n);
      const ids = new Set(plays.map((p) => p.id));
      assert.deepEqual(P.promptsOf({ ...g, plays }), all[k].filter((x) => ids.has(x.id)), `after ${n} plays`);
    }
  });
});

test("two answers, neither likelier than two in three, and every one a game our check takes, known from its question alone", () => {
  const kinds = new Set();
  each((x, g) => {
    kinds.add(x.kind);
    const pc = Object.values(x.odds);
    assert.equal(pc.length, 2);
    assert.equal(pc[0] + pc[1], 100);
    assert.ok(Math.max(...pc) <= 67, `${x.text} ${pc}`);
    const m = M.makeSpec("football/nfl", x.make);
    assert.ok(m.spec, m.why);
    assert.equal(m.spec.ask[0].ask, x.text);
    assert.deepEqual(Spec.specProblems({ ...m.spec, span: { from: 1, to: 1 } }, specContextOf(sportOf("football/nfl"), "football/nfl")), [], x.text);
    assert.deepEqual(M.callOptions(M.callKindOf(x.text), g.sides, x.text).map((o) => o.value).sort(), Object.keys(x.odds).sort(), x.text);
    assert.ok(!P.opened(g.plays.slice(0, g.plays.indexOf(from(g, x)) + 1), x.make.part), "about what's next");
    assert.ok(!/over or under|\.5/i.test(x.text));
  });
  for (const k of ["drive", "player", "pair", "points", "half", "next"]) assert.ok(kinds.has(k), `${k} is asked: ${[...kinds]}`);
});

test("never the same kind or the same person twice running", () => {
  each((x, g, out, n) => {
    if (n) assert.notEqual(x.kind, out[n - 1].kind);
    const before = out.slice(0, n).filter((y) => y.people.length).at(-1);
    for (const id of x.people) assert.ok(!before?.people.includes(id), x.text);
  });
});

test("never one still open from the last time it was asked, at its number or another; once it's settled it can be asked again", () => {
  // (At 64 yards "Bigsby gets to 80 by the end of the game?", and the same at 66: Texans at Eagles, 2026-12-24. Lines of several sizes, so the three games ask
  // more than their own dozen.)
  let anew = 0;
  for (const g of games)
    for (const total of [33, 39, 45.5, 52, 59])
      for (const homeBy of [-6, 0, 3.5]) {
        const out = P.promptsOf({ ...g, total, homeBy });
        for (const [n, x] of out.entries()) {
          const plays = g.plays.slice(0, g.plays.indexOf(from(g, x)) + 1);
          for (const u of out.slice(0, n).filter((y) => P.askKey(y.text) === P.askKey(x.text))) {
            assert.ok(V.standingOf(u.make, plays, false).answer, `${u.text} And again: ${x.text}`);
            anew++;
          }
        }
      }
  assert.ok(anew > 0, "who scores next, once somebody has");
});

test("nor one somebody on the couch has asked already", () => {
  let n = 0;
  games.forEach((g, k) => {
    for (const x of all[k].filter((y) => ["player", "pair", "points"].includes(y.kind))) {
      const out = P.promptsOf({ ...g, calls: [{ at: x.at - 11 * 60_000, text: x.text }] });
      assert.ok(!out.some((y) => y.at >= x.at - 11 * 60_000 && P.askKey(y.text) === P.askKey(x.text)), x.text);
      n++;
    }
  });
  assert.ok(n > 9, String(n));
});

test("a total to reach: a round number past what's there, the one nearest even", () => {
  each((x, g) => {
    const a = x.make.part.asks;
    if (x.kind === "points") {
      const now = g.sides.reduce((n, s) => n + from(g, x).score[s.id], 0);
      assert.ok(P.SCORES.includes(a.to - now), `${a.to} from ${now}`);
    }
    if (x.kind === "player") {
      const now = W.statBy(g.plays.slice(0, g.plays.indexOf(from(g, x)) + 1), a.of, a.stat);
      assert.ok(a.to % (a.stat === "PYDS" ? 25 : 10) === 0 && a.to - now >= 9, `${x.text} from ${now}`);
    }
  });
});

test("one side's player against the other's: one from each, both in the game, never someone out", () => {
  let n = 0;
  games.forEach((g, k) => {
    for (const x of all[k].filter((y) => y.kind === "pair")) {
      n++;
      const teams = x.people.map((id) => g.people.find((p) => p.id === id).team);
      assert.deepEqual(teams, g.sides.map((s) => s.id), "away's, then home's");
      const out = { id: x.people[0], name: "x", team: teams[0], position: null, status: "Out", why: null };
      assert.ok(!P.promptsOf({ ...g, injuries: [out] }).some((y) => y.people.includes(x.people[0])), "ruled out: never asked about");
    }
  });
  assert.ok(n >= 2, `${n} pairs`);
});

test("a pair too far apart asks about closer ones, or nobody", () => {
  const g = games[0];
  const one = all[0].find((y) => y.kind === "pair");
  // One side's man projected far past anyone on the other: him against nobody.
  const far = { ...g, projections: g.projections.map((p) => ({ ...p, RECYDS: p.side === g.sides[0].id && p.RECYDS ? 400 : p.RECYDS, RYDS: p.side === g.sides[0].id && p.RYDS ? 400 : p.RYDS, PYDS: p.side === g.sides[0].id && p.PYDS ? 900 : p.PYDS })) };
  assert.ok(one);
  for (const x of P.promptsOf(far).filter((y) => y.kind === "pair")) assert.ok(Math.max(...Object.values(x.odds)) <= 67, x.text);
});

test("someone hurt in the game isn't asked about", () => {
  const g = games.find((x, k) => all[k].some((y) => y.kind === "player"));
  const first = P.promptsOf(g).find((x) => x.kind === "player");
  const at = g.plays.findIndex((p) => p.id === first.id);
  const who = g.people.find((p) => p.id === first.people[0]);
  const abbr = g.sides.find((s) => s.id === who.team).abbr;
  const words = who.name.split(" ");
  const plays = g.plays.map((p, i) => (i === at - 1 ? { ...p, text: `${p.text} ** Injury Update: ${abbr}-${words[0][0]}.${words.slice(1).join(" ")} has been ruled out.` } : p));
  assert.ok(!P.promptsOf({ ...g, plays }).find((x) => x.id === first.id)?.people.includes(first.people[0]));
});

test("Patriots at Chiefs, 2026-12-21: Maye's ruled out, so nothing's ever asked about him; the passing is DeVito's", () => {
  // The game's own report (ESPN 401873139) and Sleeper's Week 15 projections, before the kickoff; the plays are made up.
  const injuries = [{ id: "4431452", name: "Drake Maye", team: "17", position: "QB", status: "Out", why: null }];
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
  assert.match(asked[0].text, /^DeVito gets to \d+ passing yards by halftime\?$/);
  assert.deepEqual(run("4431452"), [], "even with throws and nobody else to ask about");
  assert.deepEqual(run("4431452", { projections: [{ ...projections[0], name: "Drake Maye" }] }), [], "...and a projection from before he was ruled out");
});

test("a surname's said whole, as every other screen says it, and never with a suffix", () => {
  const g = games[0];
  const x = all[0].find((q) => q.kind === "player");
  const who = g.people.find((p) => x.text.includes(p.name.split(" ").slice(1).join(" ")));
  assert.ok(who, x.text);
  for (const [full, said] of [["Andrew Van Ginkel", "Van Ginkel"], ["Amon-Ra St. Brown", "St. Brown"], ["Kenneth Walker III", "Walker"]]) {
    const named = (p) => (p.name === who.name ? { ...p, name: full } : p);
    const y = P.promptsOf({ ...g, people: g.people.map(named), projections: g.projections.map(named) }).find((q) => q.id === x.id);
    assert.equal(y.text, x.text.replace(who.name.split(" ").slice(1).join(" "), said));
  }
});

test("a call a person made has 10 minutes to itself", () => {
  const second = all[0][1];
  const theirs = P.promptsOf({ ...games[0], calls: [{ at: second.at - 60_000, text: "Who scores next?" }] });
  assert.ok(!theirs.some((x) => x.at >= second.at - 60_000 && x.at < second.at - 60_000 + P.AFTER_CALL_MS));
});

test("brought up 8 seconds after its play, never late, gone once someone scores or the next play starts", () => {
  const g = games[0];
  const upTo = (t) => ({ ...g, plays: g.plays.filter((p) => !p.final && Date.parse(p.at) <= t) });
  for (const x of all[0]) {
    assert.equal(P.promptNow(upTo(x.at + 3000), x.at + 3000), null, "what happened is seen first");
    const t = x.at + P.SETTLE_MS;
    assert.deepEqual(P.promptNow(upTo(t), t), x, "someone behind live is asked what live was, at their own moment");
    assert.equal(P.promptNow({ ...g, plays: upTo(x.at).plays }, x.until + 1), null);
    const opens = W.windowOpenedAt(keptPlays(g.plays), x.make.part);
    assert.ok(opens - x.at > 30_000, `${x.text}: ${opens - x.at}`);
    assert.equal(P.openPrompt(upTo(opens))?.id === x.id, false, "its window's opened: nobody can answer it any more");
    assert.equal(P.openPrompt(upTo(opens - 1))?.id, x.id, "still there in the Calls till then");
  }
  const x = all[0].find((y) => y.kind === "drive");
  const seen = upTo(x.at).plays;
  const last = seen[seen.length - 1];
  const more = { ...last, id: `${last.id}9`, deltas: {}, score: { ...last.score, [g.sides[0].id]: last.score[g.sides[0].id] + 7 } };
  assert.equal(P.promptNow({ ...g, plays: [...seen, more] }, x.at + 9000), null);
});

test("one call a break, though ESPN writes a touchdown again under another id", () => {
  const x = all[0][0];
  assert.equal(P.callAtBreak(x, [{ at: x.at + 40_000, id: "theirs" }]).id, "theirs");
  assert.equal(P.callAtBreak(x, [{ at: x.at - P.PROMPT_GAP_MS }]), null, "the last break's is another");
});

test("no other sport asks yet, and nothing before the start", () => {
  assert.deepEqual(P.promptsOf({ ...games[0], league: "basketball/nba" }), []);
  assert.deepEqual(P.promptsOf({ ...games[0], plays: [] }), []);
});

// ---- the game button's ----

/** Moments of every game someone could open it at: 10 s after a play, one play in `n`. */
const moments = (g, n = 6) => g.plays.flatMap((p, i) => (p.final || !p.at || i % n ? [] : [{ i, at: Date.parse(p.at) + 10_000, o: { ...g, plays: g.plays.slice(0, i + 1) } }]));

test("the button: each deal a different one, the drive's four endings among them, never one asked, open long enough to get in", () => {
  let [dealt, ends] = [0, 0];
  for (const g of games)
    for (const { at, o } of moments(g)) {
      const best = P.bestCalls(o, at, []);
      dealt += best.length;
      assert.ok(best.length <= P.BEST);
      assert.equal(new Set(best.map((x) => x.text)).size, best.length);
      for (const x of best) {
        assert.ok(M.makeSpec("football/nfl", x.make).spec);
        const v = Object.values(x.odds);
        assert.equal(v.reduce((a, b) => a + b, 0), 100);
        assert.deepEqual(Object.keys(x.odds).sort(), M.callOptions(M.callKindOf(x.text), g.sides, x.text).map((y) => y.value).sort(), "one an answer");
        if (x.kind === "ends") ends++;
        else assert.equal(v.length, 2);
        const f = x.make.part.from;
        if (f.kind === "moment") assert.ok(f.at - at >= 2 * 60_000 - 1, "two minutes to answer it");
      }
      if (!best.length) continue;
      const rest = P.bestCalls(o, at, [{ at: at - 1000, text: best[0].text.replace(/gets to \d+/, "gets to 5") }]);
      assert.ok(!rest.some((x) => P.askKey(x.text) === P.askKey(best[0].text)), "asked: gone, at whatever number");
    }
  assert.ok(dealt > 150 && ends > 30, `${dealt}, ${ends}`);
});

test("the same drive's asked about once; the side's next one after it is another", () => {
  const g = games[0];
  const some = moments(g, 3).flatMap(({ at, o }) => P.bestCalls(o, at, []).filter((x) => x.kind === "ends").map((x) => ({ at, o, x })));
  const first = some[0];
  const later = some.find((y) => y.x.text === first.x.text && y.at - first.at > 15 * 60_000);
  const before = [{ at: first.at, text: first.x.text }];
  assert.ok(!P.bestCalls(first.o, first.at + 1000, before).some((x) => x.kind === "ends"));
  assert.ok(P.bestCalls(later.o, later.at, before).some((x) => x.text === first.x.text));
});

test("nothing good left: no card", () => {
  const g = games[0];
  const last = g.plays.findIndex((p) => p.period === 4 && /^0:/.test(p.clock ?? ""));
  assert.deepEqual(P.bestCalls({ ...g, plays: g.plays.slice(0, last + 1) }, Date.parse(g.plays[last].at) + 5000, []), [], "the last minute");
  assert.deepEqual(P.bestCalls({ ...g, plays: [] }, Date.now(), []), [], "before the start");
  assert.deepEqual(P.bestCalls({ ...g, league: "basketball/nba" }, Date.now(), []), []);
  // A drive about to begin isn't asked about: a minute and a half and more after a score, its kickoff's due.
  const i = g.plays.findIndex((p, n) => n && p.period === 1 && g.sides.some((s) => p.score[s.id] !== g.plays[n - 1].score[s.id]));
  const at = (ms) => P.bestCalls({ ...g, plays: g.plays.slice(0, i + 1) }, Date.parse(g.plays[i].at) + ms, []);
  assert.ok(at(20_000).some((x) => x.kind === "ends"));
  assert.ok(!at(100_000).some((x) => x.kind === "ends"));
});

// ---- the odds ----

test("the odds: whole percents adding to 100, each 3 to 95; none for another league, which is still asked", () => {
  assert.deepEqual(O.percents([1, 0, 0, 0]), [91, 3, 3, 3]);
  assert.deepEqual(O.percents([0.999, 0.001]), [95, 5]);
  assert.deepEqual(O.percents([1, 1, 1]), [34, 33, 33]);
  const college = P.promptsOf({ ...games[0], league: "football/college-football", projections: [] });
  assert.ok(college.length && college.every((x) => x.odds === null && x.make.odds === undefined));
});

test("the odds lean as the game does", () => {
  const play = (yardLine) => [{ kind: "interception", period: 1, clock: "8:00", score: { A: 0, B: 0 }, spot: { sport: "football", ball: "B", yardLine } }];
  const line = { homeBy: 3, total: 45 };
  const [near, far] = [O.driveOdds(play(80), "B", "B", line), O.driveOdds(play(10), "B", "B", line)];
  assert.ok(near.Touchdown > far.Touchdown + 15 && near.Punt < far.Punt - 20, JSON.stringify([near, far]));
  assert.ok(O.scoreChance(play(80), "B", "B", line) > O.scoreChance(play(10), "B", "B", line) + 0.2);
  assert.ok(O.halfChance({ homeBy: 7, total: null }) > 0.6 && O.halfChance({ homeBy: -7, total: null }) < 0.4);
  assert.equal(O.halfChance({ homeBy: null, total: 45 }), 0.5, "no line: even");
  assert.ok(O.reachChance("RYDS", 10, 40) > O.reachChance("RYDS", 40, 40), "further is less likely");
  assert.ok(O.touchdownChance(5) > 0.6 && O.touchdownChance(80) < 0.35, "a side at the goal line with two minutes left");
  assert.ok(O.againChance(true) > O.againChance(false), "the side behind has the ball");
  assert.ok(O.nextChance(7) > O.nextChance(0) && O.nextChance(0) > 0.6 && O.nextChance(-7) < 0.55, "who's favoured, and who gets the kick");
  const one = (has, toCome) => ({ has, toCome });
  assert.ok(Math.abs(O.moreChance("RECYDS", one(40, 30), one(40, 30)) - 0.5) < 0.01, "alike: even");
  assert.ok(O.moreChance("RECYDS", one(80, 30), one(20, 30)) > 0.8);
  assert.ok(O.moreChance("RECYDS", one(80, 30), one(20, 30)) + O.moreChance("RECYDS", one(20, 30), one(80, 30)) > 0.999, "the other's is what's left");
});

test("a quarter's points as the season had them: a 1st quarter's and a 3rd's far fewer than a 2nd's and a 4th's", () => {
  // Each 2025 game's line, its score at each quarter's end and how far the side with the ball had to go then (scripts/dev-test/call-odds.js
  // --fit writes it). An even share of the clock said 58 in 100 for 13 points in a 1st quarter; it came in 31.
  const { games: season } = require("./fixtures/nfl-2025-quarters.json");
  assert.equal(season.length, 272);
  const at = (g, q) => (q ? { points: g.score[q - 1][0] + g.score[q - 1][1], apart: Math.abs(g.score[q - 1][0] - g.score[q - 1][1]) } : { points: 0, apart: 0 });
  const chance = {};
  for (const [q, name] of ["1st", "2nd", "3rd", "4th"].entries())
    for (const more of [7, 10, 13, 17]) {
      const said = season.map((g) => O.pointsChance(more, O.pointsToCome(g.total, q * 900, (q + 1) * 900, at(g, q).apart, { team: null, toGo: g.toGo[q] })));
      const mean = said.reduce((a, b) => a + b, 0) / season.length;
      const came = season.filter((g) => at(g, q + 1).points - at(g, q).points >= more).length / season.length;
      assert.ok(Math.abs(mean - came) < 0.05, `${more} in the ${name} quarter: said ${mean.toFixed(2)}, came ${came.toFixed(2)}`);
      chance[`${name} ${more}`] = mean;
    }
  assert.ok(chance["1st 13"] < 0.35 && chance["2nd 13"] > 0.5, JSON.stringify(chance));
});

test("what's to come: by the clock, the score and the ball", () => {
  for (const stat of ["score", "PYDS", "RECYDS", "RYDS"]) {
    assert.equal(O.shareBy(stat, 0), 0);
    assert.equal(O.shareBy(stat, 3600), 1);
    for (let t = 60; t <= 3600; t += 60) assert.ok(O.shareBy(stat, t) >= O.shareBy(stat, t - 60), `${stat} at ${t}`);
  }
  const of = (a, b) => O.shareBy("score", b) - O.shareBy("score", a);
  assert.ok(of(900, 1800) > 1.3 * of(0, 900), "a 2nd quarter's richer than a 1st");
  assert.ok(of(1680, 1800) > 3 * of(1200, 1320), "a half's last two minutes");
  const mid = { team: "A", toGo: 60 };
  const points = (o = {}, from = 2700) => O.pointsToCome(45, from, 3600, o.apart ?? 0, { ...mid, ...o });
  assert.ok(points({ toGo: 5 }) > points() + 3, "about to score");
  assert.ok(points({ apart: 28 }) < 0.7 * points(), "a game that's gone");
  const first = (from) => O.pointsToCome(45, from, from + 900, 0, { team: "A", toGo: 75 });
  assert.ok(Math.abs(first(0) - 9) < 0.5 && Math.abs(first(1800) - 9.3) < 0.5, "a half's first quarter from its kickoff: what the season had");
  const yards = (stat, cell, ball = mid) => O.yardsToCome(stat, stat === "RYDS" ? 70 : 240, 2700, 3600, cell, "A", ball);
  assert.ok(yards("PYDS", "trail") > yards("PYDS", "close") && yards("PYDS", "close") > yards("PYDS", "ahead"), "a side behind throws");
  assert.ok(yards("RYDS", "ahead") > yards("RYDS", "trail"), "a side ahead runs");
  assert.ok(yards("PYDS", "close", { team: "A", toGo: 75 }) > yards("PYDS", "close", { team: "B", toGo: 75 }) + 5, "his side gets the kick");
});

test("a number's chance: less the further it is, more the more's to come, and a quarter's less sure than a half's", () => {
  for (let m = 4; m <= 30; m += 0.5) {
    const all = P.SCORES.map((k) => O.pointsChance(k, m));
    for (let i = 1; i < all.length; i++) assert.ok(all[i] <= all[i - 1], `${P.SCORES[i]} at ${m}: ${all}`);
    assert.ok(O.pointsChance(13, m + 1) >= O.pointsChance(13, m));
  }
  for (const stat of ["PYDS", "RYDS", "RECYDS"]) {
    assert.ok(Math.abs(O.reachChance(stat, 40, 40) - 0.5) < 1e-9, "what's to come is the middle of it");
    assert.ok(O.reachChance(stat, 20, 40) > O.reachChance(stat, 10, 20), "half of what's to come: surer of more");
    assert.ok(O.reachChance(stat, 80, 40) < O.reachChance(stat, 40, 20));
  }
});

test("where the ball is: a side's as its last snap left it, whoever gets the kick after a score, through any stoppage", () => {
  const p = (o) => ({ kind: "rush", period: 2, clock: "8:00", score: { A: 0, B: 0 }, spot: { sport: "football", ball: "A", yardLine: 30 }, ...o });
  assert.deepEqual(O.ballAt([p({}), p({})], "B", "B"), { team: "A", toGo: 30 }, "the away side goes for the home side's end");
  assert.deepEqual(O.ballAt([p({}), p({ spot: { sport: "football", ball: "B", yardLine: 30 } })], "B", "A"), { team: "B", toGo: 70 });
  // After a score the spot's the kick's own: the scoring side's, at its 35.
  const scored = p({ score: { A: 7, B: 0 }, spot: { sport: "football", ball: "A", yardLine: 65 } });
  for (const plays of [[p({}), scored], [p({}), scored, { ...scored, kind: "official-timeout" }], [p({}), scored, { ...scored, kind: "end-period" }]]) assert.deepEqual(O.ballAt(plays, "B", "B"), { team: "B", toGo: 75 });
  assert.deepEqual(O.ballAt([p({}), p({ kind: "end-of-half", clock: "0:00" })], "B", "A"), { team: "A", toGo: 75 });
});

test("the line: the projection's share, moved by the game so far", () => {
  assert.equal(P.expected(60, 0, 0), 60, "before anything, the projection");
  assert.ok(P.expected(60, 60, 0.5) > 60, "ahead of it at the half: more");
  assert.ok(P.expected(60, 10, 0.5) < 60, "behind it: less");
  assert.ok(P.expected(60, 60, 0.5) < 120, "never just the pace so far");
  assert.ok(P.expected(60, 60, 0.5, 5) < P.expected(60, 60, 0.5, 1.5), "the more games his projection counts as, the less one says");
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

test("a touchdown with a flag on it: its time moves once the next play's in, and it's never inside the call that came up after it", () => {
  const s = structuredClone(require("./fixtures/espn/nfl-401872958.json"));
  const id = "4018729584232"; // Brissett's, 27-29, a flag declined
  const asked = all[0].find((x) => x.id === id);
  assert.equal(asked.kind, "again");
  // The phone at the break: nothing after it yet.
  const cut = structuredClone(s);
  const drives = cut.drives.previous;
  const d = drives.findIndex((x) => x.plays.some((p) => String(p.id) === id));
  cut.drives.previous = drives.slice(0, d + 1);
  cut.drives.previous[d].plays = drives[d].plays.slice(0, drives[d].plays.findIndex((p) => String(p.id) === id) + 1);
  cut.header.competitions[0].status.type = { state: "in", completed: false };
  const then = P.promptsOf({ ...games[0], plays: sportOf("football/nfl").timeline(cut) }).at(-1);
  assert.equal(then.id, id);
  assert.equal(then.text, asked.text);
  assert.ok(from(games[0], asked).at > new Date(then.at).toISOString(), "the play's time has moved on since");
  const next = games[0].plays[games[0].plays.indexOf(from(games[0], asked)) + 1];
  for (const plays of [games[0].plays, keptPlays(games[0].plays)]) assert.equal(W.windowOpenedAt(plays, then.make.part), Date.parse(next.at), "open till the kickoff");
  assert.equal(W.windowCall(games[0].plays, then.make.part, true), "yes");
  assert.equal(games[0].plays.find((p) => Date.parse(p.at) === W.windowDecidedAt(games[0].plays, then.make.part, true)).kind, "field-goal", "yes at the field goal, never at the touchdown itself");
  // Its play written again under another id, at the same time: still not inside.
  const again = games[0].plays.map((p) => (p.id === id ? { ...p, id: "4018729584233", at: new Date(then.at).toISOString() } : p));
  assert.equal(W.windowOpenedAt(again, then.make.part), Date.parse(next.at));
});
