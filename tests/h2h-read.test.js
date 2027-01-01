/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the tests */
// Head to head worked out once (src/lib/game/h2h/read.ts, its words match.ts): every game, where everybody stands, and one game whole, from the copy of the league
// the person reading may see. What matters most first: who somebody starts never goes to another phone before it locks; a game's numbers are the engine's and add up;
// a game isn't a win until both have watched it. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const S = require("../src/lib/game/state-logic.js");
const { steady } = require("./fixtures/steady-points.js");
const { gameView } = jiti("../src/lib/game/game-view.ts");
const { revealIn } = jiti("../src/lib/game/episode-view.ts");
const H = jiti("../src/lib/game/h2h/match.ts");
const R = jiti("../src/lib/game/h2h/read.ts");

const { MatchupLogic: M, GhostLogic: G } = S;
const CTX = {
  moments: [{ id: "individualImmunity", label: "Won the Immunity challenge", defaultPoints: { exclusive: 3, shared: 4 }, answeredBy: "research" }, { id: "idolFound", label: "Found an idol", defaultPoints: 2, answeredBy: "research" }],
  results: true, winner: true, roles: [], grouped: true, jury: true, phases: [{ id: "premerge" }, { id: "merged" }],
};
const NAMES = ["ann", "bo", "cy", "di", "eve", "fay", "gus", "hal", "ida", "jen", "kit", "lou"];
const ref = { leagueId: "l", name: "L", gameType: "active-roster", gameName: "Fantasy league", yourRole: null };
const ep = (s, n) => s.episodes.find((e) => e.number === n);
const day = 86_400_000;

/** Episode n's results: three find an idol, two win immunity, and somebody nobody has goes home. */
function air(s, n) {
  const e = ep(s, n);
  for (const k of [3, 8, 13]) S.addScoringEvent(s, e.id, "idolFound", s.castaways[(n * 7 + k) % 16].id);
  for (const k of [1, 6]) S.addScoringEvent(s, e.id, "individualImmunity", s.castaways[(n * 5 + k) % 16].id);
  S.addElimination(s, e.id, s.castaways[16 + n].id, "Voted Out");
}
/** `people` in a league of five each (three start), anybody free to have anybody, its first `aired` episodes in and the next still to air. */
function league(people, { aired = 4, rank = {}, score = {}, own = false, span = { from: 1, to: 10 }, count = { start: 3 } } = {}) {
  const s = S.defaultState();
  S.updateSettings(s, "showId", "survivor");
  for (let i = 0; i < 40; i++) S.addCastaway(s, `C${i}`);
  s.players = NAMES.slice(0, people).map((id) => ({ id, name: id, color: "#000", active: true, disabled: false }));
  S.updateSettings(s, "setupComplete", true);
  assert.deepEqual(S.setGame(s, { preset: "weekly-lineup", get: { by: "draft", each: 5, own: "shared", order: "blind" }, count, score: { by: "moments", points: null, ...score }, rank: { by: "matchups", ...rank }, span }, { ctx: CTX }), []);
  s.settings.benchFill = 1;
  s.players.forEach((p, i) => [0, 1, 2, 3, 4].forEach((k) => s.castaways[(i * 3 + k * 2) % 16].ownerIds.push(p.id)));
  s.seasonEpisodes = 13;
  for (let n = 1; n <= 10; n++) {
    S.ensureEpisodeNumber(s, n, false);
    ep(s, n).airsAt = new Date(Date.now() + (n - aired - 1) * 7 * day + day).toISOString();
  }
  // (Everybody's in from the first episode: their first three, till they change them.)
  if (count.start) for (const p of s.players) starts(s, p.id, 1, [0, 1, 2]);
  for (let n = 1; n <= aired; n++) air(s, n);
  if (own) G.paceAll(s, 1);
  M.settle(s);
  return steady(s);
}
const team = (s, id) => s.castaways.filter((c) => c.ownerIds.includes(id)).map((c) => c.id);
/** Who somebody starts in Episode n, written as the lineup's own route does. */
const starts = (s, id, n, picks) => { const e = ep(s, n); e.lineups = { ...(e.lineups ?? {}), [id]: picks.map((i) => team(s, id)[i]) }; };
const view = (s, id, seen = null, o = {}) => gameView(ref, s, id, seen, () => null, undefined, { marks: o.marks ?? new Map(), now: o.now });
const against = (s, id) => view(s, id).h2h.next.b.id;

test("who somebody starts before it locks is never in what anybody else is sent: up to date, behind, or only watching", () => {
  for (const captain of [null, { times: 2 }, { times: 2, rest: true }]) {
    for (const own of [false, true]) {
      const s = league(6, { own, ...(captain ? { score: { captain } } : {}) });
      if (own) for (const p of s.players) { p.lateJoin.seenThrough = 4; p.lateJoin.catchingUp = false; }
      const them = against(s, "ann");
      const change = (picks) => { const x = structuredClone(s); starts(x, them, 5, picks); if (captain) ep(x, 5).captains = { [them]: team(x, them)[picks[2]] }; return x; };
      const [one, two] = [change([0, 1, 2]), change([2, 3, 4])];
      const marks = new Map(s.players.map((p) => [p.id, 4]));
      // Somebody ahead has watched it and locked theirs: still nothing to anybody who can set their own in it.
      const gone = new Map(s.players.map((p) => [p.id, p.id === them ? 5 : 4]));
      const late = Date.parse(ep(s, 5).airsAt) + 60_000;
      // Everybody else's phone, however far they've watched, and somebody who plays none of it: the same bytes whoever's starting.
      for (const reader of [...s.players.map((p) => p.id).filter((id) => id !== them), null]) {
        for (const seen of [4, 3, 2]) {
          const read = (x) => JSON.stringify(gameView(ref, x, reader, seen, () => null, undefined, { marks, watcher: reader === null }));
          assert.equal(read(one), read(two), `${reader ?? "a watcher"} at Episode ${seen}${own ? ", own pace" : ""}${captain ? ", a captain" : ""}`);
          if (reader !== null) {
            const behind = (x) => JSON.stringify(gameView(ref, x, reader, seen, () => null, undefined, { marks: gone, now: late }));
            assert.equal(behind(one), behind(two), `${reader} at Episode ${seen}, who they're playing at Episode 5`);
          }
          const o = { me: reader, castWeeks: null };
          const at = (x) => JSON.stringify(R.h2hAt(S.spanView(G.viewFor(x, reader, seen)), o, 5));
          assert.equal(at(one), at(two), "and the episode's own read");
        }
      }
      // Theirs: the whole team, in the cast's order, and a sum on paper that's their best.
      const m = view(one, "ann", 4, { marks }).h2h.next;
      assert.deepEqual([m.n, m.phase, m.b.id, m.b.starters, m.b.bench], [5, "before", them, null, []]);
      assert.equal(m.b.team.length, 5);
      assert.ok(!("captain" in m.b) && !("nightly" in m.b));
      // Yours is yours: who you start, on your own phone.
      assert.equal(view(one, them, 4, { marks }).h2h.next.a.starters.length, 3);
      assert.notDeepEqual(view(one, them, 4, { marks }).h2h.next.a.starters, view(two, them, 4, { marks }).h2h.next.a.starters);
    }
  }
});

test("the lock: both lineups show once it airs, nothing scored yet; at your own pace not till it's scored for you", () => {
  const s = league(6);
  const them = against(s, "ann");
  starts(s, them, 5, [0, 1, 2]);
  const after = Date.parse(ep(s, 5).airsAt) + 60_000;
  // Once it's aired somebody who hasn't watched it can still change theirs: nobody's shown it till both have, or the game locks for everybody as it airs.
  const at = (x, mine, theirs, strict = false) => view(strict ? Object.assign(structuredClone(x), { settings: { ...x.settings, lockAtAir: true } }) : x, "ann", mine, { now: after, marks: new Map(x.players.map((p) => [p.id, p.id === them ? theirs : mine])) }).h2h.next;
  for (const [mine, theirs, strict, phase] of [[4, 4, false, "before"], [5, 4, false, "before"], [5, 5, false, "locked"], [4, 4, true, "locked"]]) assert.equal(at(s, mine, theirs, strict).phase, phase, `${mine} and ${theirs}${strict ? ", locked as it airs" : ""}`);
  assert.equal(at(s, 5, 4).b.starters, null);
  const m = at(s, 5, 5);
  assert.equal(m.phase, "locked");
  assert.deepEqual(m.b.starters.map((l) => l.id).sort(), team(s, them).slice(0, 3).sort());
  assert.deepEqual([m.a.total, m.b.total, m.winner, m.pairs.length], [null, null, null, 0]);
  const o = league(6, { own: true });
  for (const p of o.players) { p.lateJoin.seenThrough = 4; p.lateJoin.catchingUp = false; }
  starts(o, them, 5, [0, 1, 2]);
  const n = at(o, 4, 4);
  assert.deepEqual([n.phase, n.b.starters], ["before", null]);
});

test("one game whole: the engine's points, reasons that add up to each of them, pairs that add up to the difference", () => {
  for (const score of [{}, { captain: { times: 2 } }, { captain: { times: 1.5, rest: true } }, { times: [{ episode: 4, times: 2 }] }]) {
    const s = league(6, { score });
    const v = view(s, "ann", 4);
    const w = M.run(s);
    for (let n = 1; n <= 4; n++) {
      const games = R.h2hAt(s, { me: "ann", castWeeks: v.castWeeks }, n);
      assert.equal(games.length, 3);
      assert.ok([games[0].a.id].includes("ann"), "yours first, and you on the left");
      for (const g of games) {
        const e = w.weeks.find((x) => x.number === n).games.find((x) => [x.a, x.b].includes(g.a.id));
        const pts = (id) => (e.a === id ? e.aPoints : e.bPoints);
        for (const side of [g.a, g.b]) {
          assert.equal(side.total, pts(side.id));
          assert.equal(H.sum(side.starters) + (side.beside ?? 0), side.total);
          for (const l of [...side.starters, ...side.bench]) assert.equal(H.sum((l.why ?? []).map((x) => ({ points: x.p }))), l.points, `${l.id} in ${n}`);
        }
        assert.equal(H.sum(g.pairs.map((p) => ({ points: p.gap }))), g.a.total - g.b.total);
        assert.equal(g.winner, e.result === "tie" || e.result === null ? e.result : (e.result === "a") === (e.a === g.a.id) ? "a" : "b");
        const both = g.a.starters.filter((l) => g.b.starters.some((x) => x.id === l.id)).map((l) => l.id);
        for (const id of both) assert.ok(g.pairs.some((p) => p.a === id && p.b === id), "somebody you both started beside themselves");
      }
    }
  }
  // No captain, no ×2 anywhere: only a league that has one is ever sent one.
  assert.doesNotMatch(JSON.stringify(view(league(6), "ann", 4).h2h), /times|captain|Counts/);
  assert.match(JSON.stringify(view(league(6, { score: { captain: { times: 2 } } }), "ann", 4).h2h.next), /nightly/);
});

test("a league with a captain: one number with the ×2 in it, whose they are once who starts shows, and on paper yours as you've set it and theirs the best who can be", () => {
  const A = S.ActiveRosterLogic;
  for (const rest of [false, true]) {
    const s = league(6, { score: { captain: { times: 2, ...(rest ? { rest } : {}) } } });
    const them = against(s, "ann");
    starts(s, them, 5, [0, 1, 2]);
    const v = view(s, "ann", 4).h2h.next;
    const mine = A.captainFor(s, ep(s, 5).id, "ann");
    assert.deepEqual([v.a.captain, v.a.starters.filter((l) => l.times).map((l) => [l.id, l.times])], [mine, [[mine, 2]]]);
    assert.equal(v.a.paper, H.paperOf(v.a.nightly, v.a.starters.map((l) => l.id), mine, 2));
    const { nightly } = view(s, them, 4).h2h.next.a;
    const last = rest ? A.captainFor(s, ep(s, 4).id, them) : null;
    assert.equal(v.b.paper, H.bestPaper(nightly, 3, 2, last));
    // Played: the engine's own captain on each side, their points already twice, the last of their reasons saying so.
    for (const side of Object.values(R.h2hAt(s, { me: "ann", castWeeks: null }, 4)[0]).filter((x) => x?.starters)) {
      const c = A.captainFor(s, ep(s, 4).id, side.id);
      const worn = side.starters.filter((l) => l.times);
      assert.deepEqual(worn.map((l) => [l.id, l.times]), [[c, 2]]);
      const plain = S.ActiveRosterLogic.episodeScore(s, ep(s, 4), side.id).lines.find((l) => l.castawayId === c).points;
      assert.equal(worn[0].points, plain);
      if (plain) assert.deepEqual(worn[0].why.at(-1), { label: "Counts twice", p: plain / 2 });
    }
  }
  assert.deepEqual([H.countsTimes(2), H.countsTimes(1.5), H.countsTimes(3)], ["Counts twice", "Counts 1½ times", "Counts 3 times"]);
  assert.equal(H.bestPaper({ a: 6, b: 4, c: 1 }, 2, 2, "a"), 14);
  assert.equal(H.bestPaper({ a: 6, b: 4, c: 1 }, 2, 2), 16);
  // Who on a bench would have won it: said of a place that wasn't the captain's, for somebody else would be captain then.
  const p = (id, points, times = null) => ({ id, points, times });
  const game = (starters, bench) => { const a = { starters, bench, total: starters.reduce((t, x) => t + x.points, 0) }; return [{ a, b: { total: 9 }, winner: "b" }, a]; };
  assert.equal(H.missed(...game([p("x", -8, 2), p("y", 4)], [p("z", 6)])), null, "in place of the captain it would be 10 to 9, if z were it");
  assert.equal(H.missed(...game([p("x", 6, 2), p("y", -2)], [p("z", 4)])), "z");
});

test("where everybody stands is the engine's table, and every record through an episode is as it stood then", () => {
  for (const people of [2, 3, 6, 7, 12]) {
    for (const tie of ["half", "season"]) {
      const s = league(people, { rank: { tie, playoffs: { teams: 2 } }, aired: 5 });
      const v = view(s, "ann", 5);
      const table = new Map(v.table.map((r) => [r.playerId, r]));
      for (const r of v.h2h.rows) {
        const t = table.get(r.id);
        assert.deepEqual([r.rec.won, r.rec.lost, r.rec.tied, r.points, r.place], [t.record.wins, t.record.losses, t.record.ties, t.record.for, t.place], `${people} of you, ${tie}: ${r.id}`);
      }
      assert.deepEqual(v.h2h.rows.map((r) => r.id), v.table.map((r) => r.playerId));
      // Everybody's in every episode once, whether they've somebody to play or not.
      for (const w of v.h2h.weeks.filter((x) => !x.round)) assert.deepEqual(w.games.flatMap((g) => [g.a, g.b]).filter(Boolean).sort(), NAMES.slice(0, people).sort());
      // A game an odd number leaves one of you plays the middle score; the record's as it stood.
      const then = view(s, "ann", 3).h2h;
      const [old] = R.h2hAt(s, { me: "ann", castWeeks: v.castWeeks }, 3);
      assert.deepEqual(old.a.rec, then.rows.find((r) => r.id === "ann").rec);
    }
  }
});

test("a game isn't a win until both have watched it: on nobody's record, said as a lead, and the order's what the records come to", () => {
  const s = league(6, { own: true });
  for (const p of s.players) { p.lateJoin.seenThrough = 4; p.lateJoin.catchingUp = false; }
  const all = view(s, "ann", 4, { marks: new Map(s.players.map((p) => [p.id, 4])) });
  const them = all.h2h.last.b.id;
  assert.ok(["a", "b", "tie"].includes(all.h2h.last.winner));
  const late = structuredClone(s);
  Object.assign(late.players.find((p) => p.id === them).lateJoin, { seenThrough: 3, catchingUp: true });
  const v = view(late, "ann", 4, { marks: new Map(s.players.map((p) => [p.id, p.id === them ? 3 : 4])) });
  const m = v.h2h.last;
  assert.deepEqual([m.n, m.soFar, m.winner, m.b.waiting], [4, true, null, true]);
  const games = (x) => x.h2h.rows.find((r) => r.id === "ann").rec;
  const count = (r) => r.won + r.lost + r.tied;
  assert.equal(count(games(v)), count(games(all)) - 1);
  assert.equal(v.h2h.rows.reduce((t, r) => t + count(r.rec), 0), all.h2h.rows.reduce((t, r) => t + count(r.rec), 0) - 2);
  // Everywhere else that says a record says the same one.
  const you = v.table.find((r) => r.you);
  assert.equal(you.record.wins + you.record.losses + you.record.ties, count(games(v)));
  assert.deepEqual(v.table.map((r) => r.playerId), v.h2h.rows.map((r) => r.id));
  assert.equal(v.matchups.record.wins, games(v).won);
  const who = people(v);
  assert.match(H.said(H.dress(m, who)), /so far$/);
});

/** Who a view is about, as the page reads it. */
const people = (v) => ({
  me: v.playerId || null,
  seat: (id) => { const r = v.table.find((x) => x.playerId === id); return { name: r.name, face: r.userId ?? r.playerId, bot: r.bot }; },
  cast: (id) => ({ name: id, photo: null, nights: v.castWeeks.episodes.map((n, i) => ({ n, p: v.castWeeks.points[id]?.[i] ?? 0 })) }),
});

test("the reveal's card is the page's own game: the same points and people, where it left you, and only so far while they've still to watch", () => {
  const s = league(6, { own: true });
  for (const p of s.players) { p.lateJoin.seenThrough = 4; p.lateJoin.catchingUp = false; }
  const all = new Map(s.players.map((p) => [p.id, 4]));
  for (const n of [1, 2, 3, 4]) {
    const part = revealIn(ref, s, "ann", n, () => null, undefined, false, all);
    const at = view(s, "ann", n, { marks: all }).h2h;
    assert.deepEqual(part.duel.match, at.last, `Episode ${n}: the page's own`);
    assert.deepEqual([part.duel.rows, part.duel.week], [at.rows, at.weeks.find((w) => w.n === n)]);
    assert.deepEqual(part.duel.place, { was: n === 1 ? null : view(s, "ann", n - 1, { marks: all }).h2h.rows.find((r) => r.id === "ann").place, is: at.rows.find((r) => r.id === "ann").place, of: 6 });
    // Everybody in it by name, without the game's own page having loaded.
    const named = new Set(part.duel.cast.map((c) => c.id));
    assert.ok([...part.duel.match.a.starters, ...part.duel.match.b.starters].every((l) => named.has(l.id)));
  }
  const them = view(s, "ann", 4, { marks: all }).h2h.last.b.id;
  const part = revealIn(ref, s, "ann", 4, () => null, undefined, false, new Map([...all, [them, 3]]));
  assert.ok(part.duel.match.soFar, "they can still change who they start");
  assert.equal(part.duel.match.winner, null);
  // (A best few has one as well.)
  assert.ok(revealIn(ref, league(4, { count: { best: 3 } }), "ann", 2, () => null).duel);
});

test("on paper: yours by who you're starting, theirs by their best, the same sum as you swap", () => {
  const s = league(6);
  starts(s, "ann", 5, [0, 1, 2]);
  const v = view(s, "ann", 4);
  const m = v.h2h.next;
  const each = (id) => v.castWeeks.points[id].reduce((t, x) => t + x, 0) / 4;
  const ids = m.a.starters.map((l) => l.id);
  assert.equal(m.a.paper, ids.reduce((t, id) => t + each(id), 0));
  assert.equal(m.b.paper, m.b.team.map(each).sort((x, y) => y - x).slice(0, 3).reduce((t, x) => t + x, 0));
  // Changed on the phone before it's sent: what the server would say once it is.
  const other = [team(s, "ann")[2], team(s, "ann")[3], team(s, "ann")[4]];
  const moved = structuredClone(s);
  starts(moved, "ann", 5, [2, 3, 4]);
  assert.equal(H.paperOf(m.a.nightly, other), view(moved, "ann", 4).h2h.next.a.paper);
  const side = (name, you, paper) => ({ name, you, paper });
  assert.equal(H.onPaper({ a: side("Ann", true, 12.2), b: side("Bo", false, 14.6) }), "On paper: Bo by 2");
  assert.equal(H.onPaper({ a: side("Ann", true, 14.6), b: side("Bo", false, 12.2) }), "On paper: you by 2");
  assert.equal(H.onPaper({ a: side("Ann", true, 14.2), b: side("Bo", false, 14) }), "On paper: even");
  // Nothing to go by yet.
  assert.equal(view(league(6, { aired: 1 }), "ann", 1).h2h.next.a.paper, null);
  assert.equal(view(league(6, { aired: 0 }), "ann", 0).h2h.next.a.place, null, "nobody's first of nobody");
});

test("a best few counts itself: nobody's starters to hide, before or after", () => {
  const s = league(4, { count: { best: 3 } });
  const v = view(s, "ann", 4);
  assert.equal(v.h2h.best, true);
  assert.deepEqual([v.h2h.next.a.starters, v.h2h.next.b.starters, v.h2h.next.a.notSet], [null, null, undefined]);
  assert.equal(v.h2h.last.a.starters.length, 3);
});

test("the playoffs: each round by name, who's through, and a level one by the league's own rule", () => {
  for (const tie of ["half", "season"]) {
    const s = league(6, { span: { from: 1, to: 6 }, rank: { tie, playoffs: { teams: 4 } }, aired: 4 });
    const before = view(s, "ann", 4).h2h;
    const five = before.weeks.find((w) => w.n === 5);
    assert.deepEqual([five.round, five.games.length, five.phase], ["Semifinal", 2, "before"]);
    const [semi] = R.h2hAt(s, { me: null, castWeeks: null }, 5);
    const pts = (id) => before.rows.find((r) => r.id === id).points;
    const [x, y] = [semi.a.id, semi.b.id];
    if (tie === "half") assert.equal(semi.by, "seed");
    else assert.equal(semi[semi.tieTo].id, pts(x) === pts(y) ? semi[semi.tieTo].id : pts(x) > pts(y) ? x : y);
    for (const n of [5, 6]) air(s, n);
    const done = view(s, "ann", 6).h2h;
    assert.equal(done.weeks.at(-1).round, "Final");
    assert.equal(done.rows.filter((r) => r.champion).length, 1);
    assert.equal(done.rows[0].champion, true);
    assert.equal(done.next, null);
  }
});

test("the nights somebody wasn't in it aren't noughts: the episodes each missed", () => {
  const s = league(6);
  const h = view(s, "ann", 4).h2h;
  // Out in Episode 1 (air's 17th): there that night, and none after.
  assert.deepEqual(h.missed[s.castaways[17].id], [2, 3, 4]);
  assert.ok(!(s.castaways[0].id in h.missed), "in every one");
});

test("the words: one way of saying each, a bot or a friend, a hundred points, below nothing", () => {
  const side = (o) => ({ id: "x", name: "Bo", you: false, bot: false, rec: { won: 3, lost: 1, tied: 6 }, place: 1, team: [], starters: [], bench: [], total: 0, beside: 0, paper: null, notSet: false, waiting: false, ...o });
  const m = (a, b, o = {}) => ({ n: 4, phase: "after", round: null, a: side({ name: "Ann", you: true, ...a }), b: b && side(b), middle: null, winner: "a", level: null, tieTo: null, by: null, soFar: false, void: false, pairs: [], ...o });
  assert.equal(H.said(m({ total: 112.5 }, { total: 98 })), "You beat Bo by 14.5");
  assert.equal(H.said(m({ total: -3 }, { total: 2 }, { winner: "b" })), "Bo beat you by 5");
  assert.equal(H.said(m({ total: 8 }, { total: 8 }, { winner: "tie" })), "You and Bo tied");
  assert.equal(H.said(m({ total: 8 }, { total: 8 }, { level: "a" })), "You win the tie");
  assert.equal(H.said(m({ total: 8 }, { total: 8 }, { winner: "b", level: "b" })), "Bo wins the tie");
  assert.equal(H.said(m({ total: 8 }, { total: 3 }, { winner: null, soFar: true })), "You lead by 5 so far");
  assert.equal(H.said(m({ total: 8 }, null, { middle: { total: 6 } })), "You beat the middle score by 2");
  assert.equal(H.said(m({ total: 8 }, null, { winner: null })), "You scored 8");
  assert.equal(H.said(m({ total: 0 }, { total: 0 }, { winner: null, void: true })), "Nobody scored, so it doesn’t count");
  assert.equal(H.recordSaid({ won: 3, lost: 1, tied: 6 }), "Won 3 · Lost 1 · Tied 6");
  assert.equal(H.recordSaid({ won: 3, lost: 1, tied: 0 }), "Won 3 · Lost 1");
  assert.deepEqual(["Won the Immunity challenge", "Tribe won the Reward challenge", "Voted with the majority", "Each jury vote received", "Won the season"].map(H.brief), ["Won Immunity", "Tribe won Reward", "With the majority", "Jury votes", "Won the season"]);
});
