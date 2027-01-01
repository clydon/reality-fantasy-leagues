/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the tests */
// Games that knock people out at your own pace, on a season that's already out (KnockoutLogic.waitsForAll): somebody's cut once everybody still in has
// watched that episode. So nobody hears of an episode they haven't watched, a cut anybody has seen never changes (a corrected result, somebody
// leaving, coming back or joining), and it ends as the same game played live would. The same for a race, for teams, for a game of questions' lives
// and cuts, and for the lives a couch shares. A game made before the rule, and one made before its season aired, are as they were. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const S = require("../src/lib/game/state-logic.js");
const Spec = require("../src/lib/game/game-spec/index.js");
const { steady } = require("./fixtures/steady-points.js");

const { KnockoutLogic: K, TeamLogic: T, GhostLogic: G, AnswerLogic: A } = S;
const CTX = {
  moments: [{ id: "individualImmunity", label: "Won immunity", defaultPoints: { exclusive: 3, shared: 4 }, answeredBy: "research" }, { id: "idolFound", label: "Found an idol", defaultPoints: 2, answeredBy: "research" }],
  results: true, winner: true, calls: "results", roles: [], grouped: true, jury: true, phases: [{ id: "premerge" }, { id: "merged" }],
};
const EPS = 10;
const NAMES = ["ann", "bo", "cy", "di", "eve", "fay"];
const NOW = Date.parse("2026-12-31T12:00:00Z");
const ep = (s, n) => s.episodes.find((e) => e.number === n);
/** A steady roll of numbers from a seed. */
const roll = (seed) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

/** Episode n's results: each of the six teams of three scores differently from the others, a different one lowest each time, and one of the twelve nobody
 *  holds goes home (the last episode: C0 wins it). */
function air(s, n) {
  S.ensureEpisodeNumber(s, n, false);
  for (let i = 0; i < 6; i++) {
    const level = (i * 5 + n) % 6;
    for (let k = 0; k < Math.min(level, 3); k++) S.addScoringEvent(s, ep(s, n).id, "idolFound", s.castaways[i * 3 + k].id);
    for (let k = 0; k < level - 3; k++) S.addScoringEvent(s, ep(s, n).id, "individualImmunity", s.castaways[i * 3 + k].id);
  }
  S.addElimination(s, ep(s, n).id, s.castaways[n === EPS ? 0 : 17 + n].id, n === EPS ? "Sole Survivor" : "Voted Out");
}
const hold = (s, id, i) => [0, 1, 2].forEach((k) => s.castaways[i * 3 + k].ownerIds.push(id));
const base = (people) => {
  const s = S.defaultState();
  S.updateSettings(s, "showId", "survivor");
  for (let i = 0; i < 30; i++) S.addCastaway(s, `C${i}`);
  s.players = NAMES.slice(0, people).map((id) => ({ id, name: id, color: "#000", active: true, disabled: false }));
  return s;
};
const cutting = (every = 1, out = 1) => ({ by: "standing", cut: [{ at: { every }, out }] });
function game(people, { rank = cutting(), aired = EPS, start = 1 } = {}) {
  const s = base(people);
  S.updateSettings(s, "setupComplete", true);
  assert.deepEqual(S.setGame(s, { preset: "weekly-lineup", get: { by: "draft", each: 3, own: "shared", order: "blind" }, count: { best: 3 }, score: { by: "moments", points: null }, rank, span: { from: start, to: null } }, { ctx: CTX }), []);
  s.players.forEach((p, i) => hold(s, p.id, i));
  s.seasonEpisodes = EPS;
  for (let n = 1; n <= aired; n++) air(s, n);
  return steady(s);
}
/** A write, as db.ts withLeagueLock settles it, before the change and after. */
const settle = (s) => (T.settle(s, NOW), K.settle(s), G.settlePace(s), T.settle(s, NOW), K.settle(s), s);
const write = (s, change) => (settle(s), change && change(s), settle(s));
function started(people, opts = {}) {
  const s = game(people, opts);
  G.paceAll(s, opts.start ?? 1);
  return settle(s);
}
const reveal = (s, id, n) => write(s, () => G.moveTo(s, id, n));
const mark = (s, id) => G.lateJoinOf(s, id).seenThrough;
const copy = (s, id, at = mark(s, id)) => G.viewFor(s, id, at);
const outs = (s, id, at) => Object.fromEntries(K.outs(copy(s, id, at)));
const all = (s, n) => s.players.forEach((p) => reveal(s, p.id, n));

test("somebody's out once everybody still in has watched that episode, and whoever's ahead is told it waits", () => {
  const s = started(4);
  reveal(s, "ann", 3);
  assert.deepEqual(outs(s, "ann"), {});
  const stand = K.standing(copy(s, "ann"));
  assert.deepEqual(stand.waits, { after: 1, for: ["bo", "cy", "di"] });
  assert.deepEqual([stand.going, stand.level], [[], []]);
  for (const id of ["bo", "cy"]) reveal(s, id, 1);
  assert.deepEqual(outs(s, "ann"), {});
  assert.deepEqual(K.standing(copy(s, "ann")).waits, { after: 1, for: ["di"] });
  assert.equal(K.standing(copy(s, "bo")).waits.after, 1);
  assert.equal(K.standing(copy(s, "di")).waits, undefined, "nothing has happened yet for the one who's behind");
  reveal(s, "di", 1);
  const gone = Object.keys(outs(s, "ann"));
  assert.equal(gone.length, 1);
  assert.deepEqual(outs(s, "di"), outs(s, "ann"), "all of them told the same");
  // The one who's out is waited for no more.
  for (const id of NAMES.slice(0, 4).filter((x) => x !== gone[0])) if (mark(s, id) < 2) reveal(s, id, 2);
  assert.equal(Object.values(outs(s, "ann")).filter((n) => n === 2).length, 1);
});

test("watched in any order, by anybody: nothing anybody has seen changes, nobody hears of an episode they haven't watched, and it ends as it would live", () => {
  for (const rank of [cutting(1), cutting(2), cutting(1, 2), cutting(2, "half"), { by: "standing", cut: [{ at: { episode: 4 }, out: 2 }, { at: { episode: 7 }, out: 1 }] }, { ...cutting(3), oneLeft: "plays" }]) {
    for (const people of [3, 6]) {
      const live = game(people, { rank });
      for (let seed = 1; seed <= 2; seed++) {
        const next = roll(seed * 977 + people);
        const s = started(people, { rank });
        const seen = {};
        const turns = s.players.flatMap((p) => Array.from({ length: EPS }, () => p.id)).sort(() => next() - 0.5);
        for (const id of turns) {
          const before = Object.fromEntries(s.players.map((p) => [p.id, outs(s, p.id)]));
          reveal(s, id, mark(s, id) + 1);
          for (const p of s.players) {
            const now = outs(s, p.id);
            for (const [who, n] of Object.entries(before[p.id])) assert.equal(now[who], n, "never taken back, nor moved");
            for (const n of Object.values(now)) {
              assert.ok(n <= mark(s, p.id), "nothing past what they've watched");
              assert.ok(s.players.every((q) => mark(s, q.id) >= n || (now[q.id] ?? 99) < n), "everybody still in had watched it");
            }
            seen[p.id] = now;
          }
          const full = Object.fromEntries(K.outs(s));
          for (const p of s.players) for (const [who, n] of Object.entries(seen[p.id])) assert.equal(full[who], n);
        }
        assert.deepEqual(Object.fromEntries(K.outs(s)), Object.fromEntries(K.outs(live)));
        assert.equal(K.endsAt(s), K.endsAt(live));
        assert.deepEqual(S.computeScores(copy(s, "ann")).map((r) => [r.playerId, r.total, r.out]), S.computeScores(live).map((r) => [r.playerId, r.total, r.out]));
      }
    }
  }
});

test("a cut that has fallen stays as it fell: a corrected result, somebody leaving, coming back or joining", () => {
  const s = started(5);
  all(s, 2);
  reveal(s, "ann", 4);
  const was = outs(s, "ann");
  assert.equal(Object.keys(was).length, 2);
  const [first] = Object.keys(was);
  // The one who went first turns out to have scored the most.
  write(s, () => s.castaways.filter((c) => c.ownerIds.includes(first)).forEach((c) => [1, 2].forEach((n) => S.addScoringEvent(s, ep(s, n).id, "individualImmunity", c.id))));
  assert.deepEqual(outs(s, "ann"), was);
  // Somebody who's out leaves the game, then somebody who's in.
  const stays = NAMES.slice(1, 5).filter((id) => !(id in was));
  for (const id of [first, stays[0]]) {
    assert.equal(G.holdsSeat(s, id), true, "their seat stays");
    write(s, () => S.disablePlayer(s, id));
    assert.deepEqual(outs(s, "ann"), was);
  }
  // The ones left go on without them, and coming back changes nothing that fell meanwhile.
  reveal(s, stays[1], 3);
  const then = outs(s, "ann");
  assert.equal(Object.values(then).filter((n) => n === 3).length, 1);
  write(s, () => (s.players.find((p) => p.id === stays[0]).disabled = false));
  assert.deepEqual(outs(s, "ann"), then);
});

test("somebody joins before anybody's out: nothing looked at already is looked at again, and the next cut waits for them", () => {
  const s = started(3, { rank: cutting(3) });
  all(s, 2);
  reveal(s, "ann", 5);
  for (const id of ["bo", "cy"]) assert.equal(mark(s, id), 2);
  write(s, () => {
    s.players.push({ id: "new", name: "new", color: "#000", active: true, disabled: false, lateJoin: { startEpisode: 1, catchingUp: true, seenThrough: 0 } });
    hold(s, "new", 3);
  });
  for (const id of ["bo", "cy"]) reveal(s, id, 5);
  assert.deepEqual(outs(s, "ann"), {});
  assert.deepEqual(K.standing(copy(s, "ann")).waits, { after: 3, for: ["new"] });
  reveal(s, "new", 3);
  assert.equal(Object.values(outs(s, "ann")).join(), "3");
  assert.equal(G.someoneOut(s), true, "nobody new joins once someone's out");
});

test("a copy says nothing of who went out after an episode its viewer hasn't watched", () => {
  const s = started(4);
  all(s, 1);
  const [out] = Object.keys(outs(s, "ann"));
  for (const p of s.players) if (p.id !== out) reveal(s, p.id, 2);
  assert.equal(s.knockedOut.through, 2);
  assert.deepEqual(copy(s, out).knockedOut, { through: 1, out: { [out]: 1 }, ends: null });
  assert.deepEqual(copy(s, "ann", 0).knockedOut, { through: 0, out: {}, ends: null });
});

test("you against bots, who watch as you do: it never waits", () => {
  const s = started(4);
  for (let n = 1; n <= EPS; n++) {
    write(s, () => s.players.forEach((p) => G.moveTo(s, p.id, n)));
    assert.equal(Object.keys(outs(s, "ann")).length, Math.min(n, 3));
    assert.equal(K.standing(copy(s, "ann")).waits, undefined);
  }
  assert.equal(S.gameOver(copy(s, "ann")), true);
});

test("a race is won once everybody has watched the episode it was won in", () => {
  const rank = { by: "total", race: { to: 40 } };
  const live = K.endsAt(game(3, { rank }));
  assert.ok(live && live < EPS);
  const s = started(3, { rank });
  reveal(s, "ann", EPS);
  assert.equal(K.endsAt(copy(s, "ann")), null);
  for (const id of ["bo", "cy"]) reveal(s, id, live);
  assert.equal(K.endsAt(copy(s, "ann")), live);
  assert.equal(K.endsAt(copy(s, "bo", live - 1)), null);
});

test("teams knocked out: a team goes once everybody on a team still in has watched, and everybody on it with it", () => {
  const rank = { ...cutting(2), teams: { of: 3 } };
  const s = started(6, { rank });
  assert.equal(S.gameOver(copy(s, "ann")), false, "it doesn't end before it begins");
  reveal(s, "ann", 4);
  assert.deepEqual(outs(s, "ann"), {});
  assert.deepEqual(K.standing(copy(s, "ann")).waits, { after: 2, for: NAMES.slice(1) });
  for (const id of NAMES.slice(1, 5)) reveal(s, id, 2);
  assert.deepEqual(outs(s, "ann"), {});
  reveal(s, "fay", 2);
  const gone = Object.keys(outs(s, "ann"));
  assert.equal(gone.length, 2);
  assert.equal(new Set(gone.map((id) => T.teamAt(s, id, 2))).size, 1);
  all(s, 4);
  assert.equal(K.endsAt(copy(s, "ann")), 4);
});

test("a game made before the rule, and one made before its season aired, are as they were", () => {
  const old = game(4);
  G.paceAll(old, 1);
  delete old.settings.cutsWait;
  settle(old);
  all(old, 4);
  for (const p of old.players) assert.deepEqual(outs(old, p.id), {});
  assert.equal(old.knockedOut, undefined);
  assert.equal(K.standing(copy(old, "ann")).waits, undefined);
  const live = game(4, { aired: 0 });
  G.paceTogether(live);
  for (let n = 1; n <= 3; n++) write(live, () => air(live, n));
  assert.equal(K.waitsForAll(live), false);
  for (const p of live.players) reveal(live, p.id, 3);
  assert.equal(Object.keys(outs(live, "ann")).length, 3);
  assert.equal(live.knockedOut, undefined);
});

// ---- Games of questions: the walk over the answers (AnswerLogic.walk), kept as knocked-out.ts keeps it ----
const BOOT = { id: "boot", ask: "Who goes home?", answer: "person", points: 1, asked: "each", settle: { by: "results", take: "out" } };
function asking(people, score, rank) {
  const s = base(people);
  S.updateSettings(s, "leagueTypeId", "questions");
  S.updateSettings(s, "setupComplete", true);
  assert.deepEqual(S.setGame(s, { spec: 1, span: { from: 1, to: null }, get: { by: "none" }, score: { by: "answers", ...score }, ask: [BOOT], rank }, { ctx: CTX }), []);
  s.seasonEpisodes = EPS;
  for (let n = 1; n <= EPS; n++) air(s, n);
  G.paceAll(s, 1);
  return s;
}
/** Everybody's answers: right at the episodes named for them, wrong at the rest. */
const answers = (s, right) => s.players.flatMap((p) => Array.from({ length: EPS }, (_, i) => ({ playerId: p.id, question: "boot", episode: i + 1, answer: s.castaways[(right[p.id] ?? []).includes(i + 1) ? (i + 1 === EPS ? 0 : 18 + i) : 5].id })));
const walk = (s, rows) => A.walk(s, rows, A.facts(s));
const told = (s, rows, id, at = mark(s, id)) => {
  const c = copy(s, id, at);
  return walk(c, rows.filter((r) => r.episode <= at));
};
const keep = (s, rows, change) => {
  K.settle(s, A.withWalk(s, walk(s, rows)));
  if (change) change(s);
  G.settlePace(s);
  K.settle(s, A.withWalk(s, walk(s, rows)));
};

test("a game of questions that cuts waits the same; a life is your own, gone as soon as you've watched", () => {
  const s = asking(3, {}, cutting(2));
  const rows = answers(s, { ann: [1, 2, 3, 4], bo: [1], cy: [] });
  keep(s, rows, () => G.moveTo(s, "ann", 4));
  assert.deepEqual(told(s, rows, "ann").out, {});
  assert.deepEqual(told(s, rows, "ann").held, { k: 2, ids: ["bo", "cy"] });
  keep(s, rows, () => ["bo", "cy"].forEach((id) => G.moveTo(s, id, 2)));
  assert.deepEqual(told(s, rows, "ann").out, { cy: 2 });
  const flipped = answers(s, { ann: [1, 2, 3, 4], bo: [], cy: [1, 2] });
  assert.deepEqual(told(s, flipped, "ann").out, { cy: 2 }, "as it fell");
  const l = asking(3, { lives: 2 }, { by: "standing" });
  const given = answers(l, { ann: [1, 3], bo: [1, 2, 3, 4, 5], cy: [1, 2, 3] });
  keep(l, given, () => G.moveTo(l, "ann", 5));
  const w = told(l, given, "ann");
  assert.deepEqual([w.out, w.lives.ann, w.lives.bo, w.ends], [{ ann: 4 }, 0, 2, null], "hers, and nobody else's");
  keep(l, given, () => ["bo", "cy"].forEach((id) => G.moveTo(l, id, 5)));
  assert.deepEqual(told(l, given, "ann").out, { ann: 4, cy: 5 });
  assert.equal(told(l, given, "ann").ends, 5);
});

test("the lives a couch shares wait for all of you: an episode nobody saw coming costs one, once everybody has watched it", () => {
  const s = asking(3, { lives: 3 }, { by: "coop" });
  const rows = answers(s, { ann: [1], bo: [2], cy: [] });
  keep(s, rows, () => G.moveTo(s, "ann", 5));
  assert.deepEqual([told(s, rows, "ann").coop.lives, told(s, rows, "ann").coop.nights.length], [3, 0]);
  keep(s, rows, () => ["bo", "cy"].forEach((id) => G.moveTo(s, id, 3)));
  const c = told(s, rows, "ann").coop;
  assert.deepEqual([c.lives, c.lost.map((x) => x.episode), c.result], [2, [3], null]);
  assert.equal(told(s, rows, "bo", 2).coop.lives, 3);
  keep(s, rows, () => S.disablePlayer(s, "ann"));
  assert.deepEqual(told(s, rows, "bo").coop.lost.map((x) => x.episode), [3], "what it cost stays as it was");
  keep(s, rows, () => ["bo", "cy"].forEach((id) => G.moveTo(s, id, EPS)));
  assert.equal(told(s, rows, "bo").coop.result, "lost");
  assert.equal(told(s, rows, "bo").ends, 5);
});

test("a pool with lives: yours go as you watch; the end, and everybody going out the same night, wait for everybody", () => {
  const pool = (rank) => {
    const s = base(3);
    S.updateSettings(s, "setupComplete", true);
    assert.deepEqual(S.setGame(s, { preset: "survival-pool", get: { by: "pick", each: 1, repeat: "any" }, count: { pick: true }, score: { by: "survive", lives: 2 }, rank: { by: "standing", ...rank }, span: { from: 1, to: null } }, { ctx: CTX }), []);
    s.seasonEpisodes = EPS;
    for (let n = 1; n <= EPS; n++) air(s, n);
    G.paceAll(s, 1);
    return s;
  };
  const picks = (s, wrong) => s.players.forEach((p) => {
    for (let n = 1; n <= EPS; n++) (ep(s, n).picks ??= []).push({ playerId: p.id, castawayId: s.castaways[wrong[p.id].includes(n) ? 17 + n : 0].id });
  });
  const gone = (s, id) => Object.fromEntries([...S.PickEmLogic.histories(copy(s, id))].filter(([, h]) => h.out !== null).map(([who, h]) => [who, h.out]));
  const s = pool({ oneLeft: "ends" });
  picks(s, { ann: [1, 2], bo: [3, 4], cy: [] });
  reveal(s, "ann", 5);
  assert.equal(gone(s, "ann").ann, 2, "her own, at once");
  assert.equal(K.endsAt(copy(s, "ann")), null);
  for (const id of ["bo", "cy"]) reveal(s, id, 4);
  assert.deepEqual([K.endsAt(copy(s, "ann")), gone(s, "ann")], [4, { ann: 2, bo: 4 }], "over once it's one left and they've all watched it");
  const b = pool({ allOut: "back" });
  picks(b, { ann: [2, 4], bo: [3, 4], cy: [1, 4] });
  reveal(b, "ann", 5);
  assert.equal(gone(b, "ann").ann, undefined, "nobody's told they're out on a night that may bring everybody back");
  for (const id of ["bo", "cy"]) reveal(b, id, 4);
  assert.deepEqual(gone(b, "ann"), {});
  const c = pool({ allOut: "back" });
  picks(c, { ann: [2, 4], bo: [3, 4], cy: [1] });
  reveal(c, "ann", 5);
  for (const id of ["bo", "cy"]) reveal(c, id, 4);
  assert.deepEqual(gone(c, "ann"), { ann: 4, bo: 4 });
  write(c, () => S.disablePlayer(c, "cy"));
  assert.deepEqual(gone(c, "ann"), { ann: 4, bo: 4 }, "and stays so when the last one leaves");
});

test("the words: the rule in one sentence, and the line while it waits", async () => {
  const { cutSide, cutFact } = await jiti.import("../src/lib/game/cut-stand.ts");
  const { gameRules } = await jiti.import("../src/lib/game/game-rules.ts");
  const s = started(4);
  reveal(s, "ann", 3);
  assert.equal(cutFact(cutSide(K.standing(copy(s, "ann")), "ann"), String), "cut after Ep 1 waits for 3 more to watch");
  const line = "You each watch when you like, so nobody's cut until everyone still in has watched that episode.";
  assert.ok(gameRules(s).includes(line));
  const spec = S.gameOf(s);
  assert.ok(Spec.describeSpec(spec, { ownPace: true, cutsWait: true }).rules.includes(line));
  assert.ok(!Spec.describeSpec(spec, { ownPace: true }).rules.includes(line));
  delete s.settings.cutsWait;
  assert.ok(!gameRules(s).includes(line));
});
