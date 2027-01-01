// "Three people for $100. Change one each episode.": a budget that holds what was paid (the spec's get.budget.holds 'paid': state-logic.js PaidLogic over cap.js),
// played beside the page it was said yes to (src/new/dev/cap-play/rules.ts) over whole seasons: the same season and the same choices, and every price, offer, team, what each
// of them cost, whoever the app picks, the computers' teams and everybody's points have to come out the same, every episode, live and at your own pace. Then what the
// page hasn't got: nothing of anybody's reaches another phone before its episode starts there, an empty place is filled as it does, a game that starts partway, before
// the first episode or ends early, somebody who joins late, one tap twice and two phones at once, and that no other game's numbers move. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const S = require("../src/lib/game/state-logic.js");
const G = require("../src/lib/game/game-spec/index.js");
const Bots = require("../src/lib/game/bot-logic.js");
const R = jiti("../src/new/dev/cap-play/rules.ts");
const { capTurn } = jiti("../src/lib/game/cap-view.ts");
const KEPT = require("../src/new/dev/money-lab/season.json");
const { PaidLogic: P, AsYouGoLogic: A, GhostLogic: Gh } = S;

const BOTS = ["kim", "dev", "lou", "bea", "gus"];
const CTX = { moments: [], results: true, winner: true, roles: [], grouped: true, jury: true, phases: [{ id: "premerge" }, { id: "merged" }] };
const ZERO = Object.fromEntries(S.formatOf({ settings: { showFormat: "survivor" } }).events.map((e) => [e.id, 0]));
const SPEC = ({ each = 3, changes = 1, from = 2, to = null } = {}) => ({
  preset: "weekly-lineup",
  get: { by: "draft", each, order: "blind", own: "shared", budget: { total: 100, holds: "paid" } },
  count: { best: each },
  span: { from, to },
  ...(changes === 1 ? {} : { extras: { waivers: { ...G.paidWaivers(), windows: { schedule: "everyEpisode", every: 3, swaps: changes } } } }),
});
/** What makes up anybody's points in an episode: as few moments as come to them. */
const WORTH = [["idolFound", 8], ["rewardWin", 4], ["tribeImmunity", 2], ["individualImmunity", 1], ["satOut", -4], ["votedAgainstMajority", -2], ["lostVote", -1]];
const dice = (a) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
/** The kept season with its castaways renamed, so who did what is nobody's: ids in the cast's order, as the page has them (people level on points stay in it). */
const SEASON = { episodes: KEPT.episodes, cast: KEPT.cast.map((c, i) => ({ id: `c${String(i).padStart(2, "0")}`, name: `C${i}`, photo: null, out: c.out, points: c.points, why: [] })) };
/** A season nobody's seen: `n` people, `episodes`, and how many go home after each, never down to fewer than `left`. */
function madeUp(seed, { n = 16, episodes = 11, left = 3, home = (r) => (r() < 0.25 ? 2 : r() < 0.1 ? 3 : r() < 0.15 ? 0 : 1) } = {}) {
  const r = dice(seed);
  const good = Array.from({ length: n }, () => r() * 3);
  const cast = good.map((_, i) => ({ id: `c${String(i).padStart(2, "0")}`, name: `C${i}`, photo: null, out: null, points: [], why: [] }));
  for (let e = 1; e <= episodes; e++) {
    cast.forEach((c, i) => c.points.push(c.out !== null ? 0 : Math.round(good[i] + (r() - 0.4) * 5)));
    const isIn = cast.filter((c) => c.out === null);
    const go = e === episodes ? isIn.length - 1 : Math.min(home(r), isIn.length - left);
    for (let k = 0; k < go; k++) isIn.splice(Math.floor(r() * isIn.length), 1)[0].out = e;
  }
  return { episodes, cast };
}
/** The game on that season, with none of it played yet. */
function league(season, spec, { people = ["you"], bots = BOTS } = {}) {
  assert.deepEqual(G.specProblems(spec, CTX), []);
  return S.migrateLeagueState({
    settings: { ...G.settingsOf(spec), showFormat: "survivor", eventPoints: { ...ZERO, ...Object.fromEntries(WORTH) } },
    players: [...people, ...bots].map((id) => ({ id, name: id, color: "#000", active: true, ...(bots.includes(id) ? { automated: true } : {}) })),
    draftOrder: [...people, ...bots],
    tribes: [],
    castaways: season.cast.map((c) => ({ id: c.id, name: c.name, status: "active", tribeId: null, ownerIds: [], placementOrder: null, exitMethod: null, exitEpisodeId: null })),
    episodes: Array.from({ length: season.episodes }, (_, i) => ({ id: `ep${i + 1}`, number: i + 1, events: [], scoringEvents: [], bets: [], picks: [], lineups: {} })),
  });
}
/** Episode `n` has been on: everybody's points in it, and who went home. */
function air(s, season, n) {
  const ep = s.episodes.find((e) => e.number === n);
  for (const c of season.cast) {
    let left = c.points[n - 1];
    for (const [type, worth] of WORTH) while (left * worth > 0 && Math.abs(left) >= Math.abs(worth)) {
      ep.scoringEvents.push({ id: `${ep.id}-${c.id}-${ep.scoringEvents.length}`, type, castawayId: c.id });
      left -= worth;
    }
    assert.ok(!left);
  }
  // (Somebody has to win it, or the game's never over: whoever's last of the ones who got there, which says nothing of who did.)
  const went = season.cast.filter((c) => c.out === n), last = n === season.episodes ? season.cast.find((c) => c.out === null) ?? went.at(-1) : null;
  went.filter((c) => c !== last).forEach((c) => S.EpisodeLogic.addElimination(s, ep.id, c.id, "Voted out"));
  if (last) S.EpisodeLogic.addElimination(s, ep.id, last.id, "Sole Survivor");
  if (!ep.scoringEvents.length && !season.cast.some((c) => c.out === n)) ep.noExit = true;
}
const closed = (s, n) => (s.episodes.find((e) => e.number === n).lineupsLocked = true);
const team = (s, pid, after) => P.at(s, pid, after).team.map((h) => [h.id, h.paid]).sort();
const his = (l) => l.map((h) => [h.id, h.paid]).sort();
const totals = (s, view) => Object.fromEntries(S.ScoringLogic.compute(view ?? s).map((x) => [x.playerId, x.total]));
const shopOf = (s, pid, after) => { const now = P.shop(P.at(s, pid, after)); return { money: now.money, need: now.need, offer: [...now.offer].sort() }; };
const theirs = (shop) => ({ money: shop.money, need: shop.need, offer: [...shop.offer].sort() });
const act = (s, pid, after, move) => { const r = P.act(s, pid, after, move); assert.ok(!r.error, `${JSON.stringify(move)}: ${r.error}`); return r.seat; };

// One turn of somebody's, made the same way on the page and in the game: places filled and somebody changed in any order, taken back, done again, or left to the app.
function turn(season, g, s, after, r, why) {
  const same = () => {
    const seat = P.at(s, "you", after);
    assert.deepEqual(his(seat.team), his(g.teams.you), why);
    assert.deepEqual(shopOf(s, "you", after), theirs(R.shop(season, g)), why);
    assert.equal(P.backs(s, "you", seat).length, g.undo.length, why);
    for (const c of season.cast) {
      assert.equal(P.canBuy(seat, c.id), R.shop(season, g).can(c.id), `${why}: buy ${c.id}`);
      if (R.CHANGES === P.changes(s)) assert.equal(P.canTakeOut(seat, c.id), R.canTakeOut(season, g, c.id), `${why}: take out ${c.id}`);
    }
  };
  same();
  for (let k = 0; k < 2 + Math.floor(r() * 7); k++) {
    const shop = R.shop(season, g), can = [...shop.offer.keys()].filter(shop.can), out = g.teams.you.filter((h) => R.canTakeOut(season, g, h.id)), d = r();
    if (d < 0.55 && can.length) {
      const id = can[Math.floor(r() * can.length)];
      g = R.buy(season, g, id);
      act(s, "you", after, { buy: id });
    } else if (d < 0.75 && out.length) {
      const id = out[Math.floor(r() * out.length)].id;
      g = R.takeOut(season, g, id);
      act(s, "you", after, { out: id });
    } else if (d < 0.9) {
      const n = g.undo.length;
      g = R.back(g);
      act(s, "you", after, { back: n });
    } else if (shop.need) {
      g = R.fill(season, g);
      act(s, "you", after, { fill: true });
    }
    same();
  }
  // Left empty, one time in two: whoever the app picks is who the page's would.
  const leave = r() < 0.5;
  if (R.shop(season, g).need) {
    g = R.fill(season, g);
    if (!leave) act(s, "you", after, { fill: true });
  }
  return g;
}

test("the game and the page it was said yes to, side by side, live: every price, offer, team and point of whole seasons", () => {
  let played = 0, two = 0, few = 0, filled = 0;
  for (const [k, season] of [SEASON, ...Array.from({ length: 24 }, (_, i) => madeUp(i + 1, i % 3 === 2 ? { n: 9, left: 1 } : { home: (r) => (r() < 0.5 ? 3 : 2), n: 24 }))].entries()) {
    const r = dice(900 + k), s = league(season, SPEC());
    let g = R.begin(0, BOTS);
    air(s, season, 1);
    for (let n = R.START; n <= season.episodes; n++) {
      const after = n - 1, why = `season ${k}, Episode ${n}`;
      assert.equal(A.window(s, "you", null)?.after, after, why);
      Bots.run(s);
      g = turn(season, g, s, after, r, why);
      const short = P.at(s, "you", after).team.length < R.places(season, after);
      closed(s, n);
      assert.equal(A.window(s, "you", null), null, `${why}: closed`);
      assert.equal(A.unfilled(s).length, short ? 1 : 0, why);
      filled += short ? 1 : 0;
      A.fill(s);
      g = R.play(season, g);
      assert.equal(g.next, n + 1);
      const night = g.nights.at(-1);
      for (const who of ["you", ...BOTS]) assert.deepEqual(team(s, who, after), his(night.of[who]), `${why}: ${who}'s`);
      air(s, season, n);
      const t = totals(s);
      for (const who of ["you", ...BOTS]) assert.equal(t[who], R.total(g, who), `${why}: ${who}'s points`);
      two += R.goneHome(season, g).length > 1 ? 1 : 0;
      few += R.places(season, n) < 3 ? 1 : 0;
      played++;
    }
  }
  assert.ok(played > 200 && two > 10 && few > 15 && filled > 50, `${played} episodes, ${two} with two or more of yours home, ${few} with fewer than three left, ${filled} filled by the app`);
});

test("the same at your own pace, over a season that's been: each seat's on its own copy, and the computers catch up as somebody reveals", () => {
  for (const [k, season] of [SEASON, ...Array.from({ length: 8 }, (_, i) => madeUp(i + 101, i % 2 ? { n: 10, left: 2 } : {}))].entries()) {
    const r = dice(7000 + k), s = league(season, SPEC());
    for (let n = 1; n <= season.episodes; n++) air(s, season, n);
    Gh.paceAll(s, R.START);
    Bots.paceTeams(s);
    let g = R.begin(0, BOTS);
    for (let n = R.START; n <= season.episodes; n++) {
      const after = n - 1, why = `season ${k}, Episode ${n}, own pace`;
      assert.deepEqual(A.window(s, "you", after), { after, until: null, watch: true }, why);
      g = turn(season, g, s, after, r, why);
      // (Revealed: the computers' places first, then yours, as the reveal has it.)
      Bots.catchUpTo(s, n);
      Gh.moveTo(s, "you", n);
      g = R.play(season, g);
      for (const who of ["you", ...BOTS]) assert.deepEqual(team(s, who, after), his(g.nights.at(-1).of[who]), `${why}: ${who}'s`);
      const t = totals(s, Gh.viewFor(s, "you", n));
      for (const who of ["you", ...BOTS]) assert.equal(t[who], R.total(g, who), `${why}: ${who}'s points`);
    }
    assert.equal(A.window(s, "you", season.episodes), null);
  }
});

test("any size of team, and any number of changes: the money always adds up, there's always somebody for every place, and no more are changed than the game says", () => {
  for (const [each, changes] of [[2, 1], [3, 0], [3, 2], [4, 1], [5, 3], [3, 3], [5, 5]])
    for (const seed of [1, 2, 3]) {
      const season = madeUp(seed * 31 + each, { n: 15, left: seed }), s = league(season, SPEC({ each, changes }), { bots: ["kim", "dev"] }), r = dice(seed);
      air(s, season, 1);
      for (let n = 2; n <= season.episodes; n++) {
        const after = n - 1, why = `${each} people, ${changes} changes, season ${seed}, Episode ${n}`;
        Bots.run(s);
        const since = P.at(s, "you", after).since;
        for (let k = 0; k < 14; k++) {
          const seat = P.at(s, "you", after), now = P.shop(seat), can = [...now.offer.keys()].filter((id) => P.canBuy(seat, id));
          assert.equal(seat.places, Math.min(each, seat.prices.size), why);
          if (now.need) assert.ok(can.length, `${why}: nobody to pick with $${now.money}`);
          const out = since.filter((h) => !seat.team.some((x) => x.id === h.id)).length;
          assert.ok(n === 2 || out <= changes, why);
          const d = r(), l = seat.team.filter((h) => P.canTakeOut(seat, h.id));
          if (n > 2 && out === changes) assert.ok(l.every((h) => h.fresh), why);
          if (can.length && d < 0.6) act(s, "you", after, { buy: can[Math.floor(r() * can.length)] });
          else if (l.length) act(s, "you", after, { out: l[Math.floor(r() * l.length)].id });
        }
        closed(s, n);
        A.fill(s);
        for (const who of ["you", "kim", "dev"]) {
          const seat = P.at(s, who, after), now = P.shop(seat);
          assert.ok(now.need === 0 && now.money >= 0 && seat.team.length === seat.places, `${why}: ${who}`);
          assert.equal(seat.team.reduce((a, h) => a + h.paid, 0) + now.money, 100, why);
          assert.ok(seat.team.every((h) => season.cast.some((c) => c.id === h.id && (c.out === null || c.out > after))), why);
          assert.ok(n === 2 || seat.since.filter((h) => !seat.team.some((x) => x.id === h.id)).length <= changes, `${why}: ${who} changed too many`);
        }
        air(s, season, n);
      }
    }
});

const DAY = 86400000;
const ago = (days) => new Date(Date.now() - days * DAY).toISOString();
const ids = (s, pid) => s.castaways.filter((c) => c.ownerIds.includes(pid)).map((c) => c.id).sort();
/** Everything in a copy that says anything of a seat's team or moves. */
const said = (view, pid) => JSON.stringify([view.players.find((p) => p.id === pid), view.castaways.map((c) => [c.ownerIds.includes(pid), c.formerOwnerId === pid]), (view.midSeason?.log ?? []).filter((tx) => tx.playerId === pid), view.midSeason?.backs?.[pid], view.midSeason?.thought?.[pid]]);
/** You and Ann in a season from its first episode, Ep 1 on `air1`. */
function fresh(seed = 5, opts = {}) {
  const season = madeUp(seed, { n: 14 }), s = league(season, SPEC({ from: 1, ...opts }), { people: ["you", "ann"], bots: ["kim"] });
  return { season, s };
}

test("before the first episode everybody's $33 and any three go; nobody has to lock anything in, and a first team can be changed till it starts", () => {
  const { season, s } = fresh();
  Bots.run(s);
  assert.deepEqual(A.window(s, "you", null), { after: 0, until: null, watch: false });
  assert.equal(S.DraftLogic.isStarted(s), true);
  assert.equal(S.BlindDraftLogic.isRevealed(s), false);
  assert.equal(Gh.isUnderway(s), false);
  let seat = P.at(s, "you", 0);
  assert.deepEqual([...new Set(seat.prices.values())], [33]);
  for (const id of ["c03", "c07", "c11"]) seat = act(s, "you", 0, { buy: id });
  assert.deepEqual([seat.team.map((h) => h.paid), P.shop(seat).money, P.shop(seat).need], [[33, 33, 33], 1, 0]);
  // Anybody again, as often as they like: nothing of it's a change, and nothing's logged.
  for (const [out, into] of [["c03", "c04"], ["c04", "c03"], ["c07", "c00"], ["c00", "c07"]]) seat = act(s, "you", 0, { swap: [out, into] });
  assert.deepEqual(ids(s, "you"), ["c03", "c07", "c11"]);
  assert.equal((s.midSeason.log || []).length, 0);
  // It starts: that's the team, and the one who never looked has three too. Nobody who leaves it to the app gets the same three as the next one who does.
  closed(s, 1);
  assert.ok(S.BlindDraftLogic.dueAtClose(s));
  S.BlindDraftLogic.reveal(s, {});
  assert.ok(S.BlindDraftLogic.isRevealed(s) && !S.BlindDraftLogic.dueAtClose(s));
  assert.equal(S.WaiverLogic.due(s, Date.now()), "fill");
  A.fill(s);
  assert.equal(S.WaiverLogic.due(s, Date.now()), null);
  assert.deepEqual(s.players.map((p) => ids(s, p.id).length), [3, 3, 3]);
  assert.deepEqual(s.players.find((p) => p.id === "ann").paidAuto.length, 3);
  assert.ok(!s.players.find((p) => p.id === "you").paidAuto);
  const left = new Set(Array.from({ length: 12 }, (_, i) => P.fill(P.at(league(season, SPEC({ from: 1 }), { people: [`zt${i}`], bots: [] }), `zt${i}`, 0)).team.map((h) => h.id).sort().join()));
  assert.ok(left.size > 8, `${left.size} different teams of twelve`);
  air(s, season, 1);
  assert.equal(totals(s).you, ["c03", "c07", "c11"].reduce((a, id) => a + season.cast.find((c) => c.id === id).points[0], 0));
  assert.equal(P.at(s, "you", 1).changes, 1);
});

test("nothing of anybody's reaches another phone before its episode starts there: a first team, somebody taken out, somebody new, what could be taken back", () => {
  const { season, s } = fresh(8);
  s.episodes.forEach((e) => (e.airsAt = new Date(Date.now() + e.number * 7 * DAY).toISOString()));
  const nobody = said(Gh.viewFor(s, "ann", null), "you");
  ["c03", "c07", "c11"].forEach((id) => act(s, "you", 0, { buy: id }));
  Bots.run(s);
  assert.ok(ids(s, "kim").length === 3 && s.midSeason.thought.kim !== undefined);
  for (const [who, mark] of [["ann", null], ["ann", 0], [null, null], [null, 0]]) {
    const view = Gh.viewFor(s, who, mark);
    assert.equal(said(view, "you"), nobody, `${who} at ${mark}`);
    assert.equal(ids(view, "kim").length, 0);
    assert.ok(!JSON.stringify(view.midSeason.thought ?? {}).includes("kim"));
  }
  assert.deepEqual(ids(Gh.viewFor(s, "you", null), "you"), ["c03", "c07", "c11"]);
  assert.equal(P.backs(Gh.viewFor(s, "you", null), "you", P.at(s, "you", 0)).length, 3);
  assert.equal(ids(s, "you").length, 3, "the league itself is never touched");
  // On: for whoever's watching as it airs, everybody's. For Ann, who hasn't watched it and can still change hers, not till she says she's watching.
  s.episodes[0].airsAt = ago(0.01);
  A.fill(s);
  assert.equal(ids(Gh.viewFor(s, null, null), "you").length, 3);
  assert.equal(A.window(s, "ann", 0)?.after, 0);
  assert.equal(said(Gh.viewFor(s, "ann", 0), "you"), nobody);
  Gh.lockIn(s, "ann", 1, new Date().toISOString());
  assert.equal(A.window(s, "ann", 0), null);
  assert.equal(ids(Gh.viewFor(s, "ann", 0), "you").length, 3);
  // The next one, with a change: the same again, and the one before it still there to see.
  season.cast.forEach((c) => (c.out = ["c03", "c07", "c11"].includes(c.id) ? null : c.out));
  air(s, season, 1);
  const team1 = ids(s, "you"), then = said(Gh.viewFor(s, "ann", 1), "you");
  act(s, "you", 1, { out: "c07" });
  assert.equal(said(Gh.viewFor(s, "ann", 1), "you"), then, "taken out, and nobody in yet");
  const into = [...P.shop(P.at(s, "you", 1)).offer.keys()].at(-1);
  act(s, "you", 1, { buy: into });
  for (const mark of [null, 1]) assert.deepEqual(ids(Gh.viewFor(s, "ann", mark), "you"), team1);
  assert.equal(said(Gh.viewFor(s, "ann", 1), "you"), then);
  s.episodes[1].airsAt = ago(0.01);
  assert.equal(said(Gh.viewFor(s, "ann", 1), "you"), then, "on, and Ann hasn't watched");
  assert.ok(ids(Gh.viewFor(s, "ann", 2), "you").includes(into));
  air(s, season, 2);
  // (What her reveal reads, with that one's results in it, has who you had for it.)
  assert.ok(ids(Gh.viewFor(s, "ann", 1, { full: true }), "you").includes(into));
  assert.ok(!ids(Gh.viewFor(s, "ann", 1), "you").includes(into));
});

test("one tap twice, and two phones at once: each thing happens once", () => {
  const { season, s } = fresh(9);
  act(s, "you", 0, { buy: "c02" });
  const was = JSON.stringify(s);
  act(s, "you", 0, { buy: "c02" });
  act(s, "you", 0, { out: "c09" });
  assert.equal(JSON.stringify(s), was);
  act(s, "you", 0, { buy: "c05" });
  // Back, twice from the same look at it: one thing's taken back.
  act(s, "you", 0, { back: 2 });
  act(s, "you", 0, { back: 2 });
  assert.deepEqual(ids(s, "you"), ["c02"]);
  act(s, "you", 0, { fill: true });
  act(s, "you", 0, { fill: true });
  const three = ids(s, "you");
  assert.equal(three.length, 3);
  // A phone that hasn't heard: its place is filled already.
  const late = P.act(s, "you", 0, { buy: season.cast.find((c) => !three.includes(c.id)).id });
  assert.match(late.error, /full/);
  assert.deepEqual(ids(s, "you"), three);
  act(s, "you", 0, { back: 2 });
  assert.deepEqual(ids(s, "you"), ["c02"], "Pick for me is one thing to take back");
});

test("somebody who joins late: a whole turn before their first episode, at that episode's prices; a game that starts partway and one that ends early", () => {
  const season = madeUp(12, { n: 18 }), s = league(season, SPEC({ from: 4, to: 8 }), { people: ["you"], bots: ["kim"] });
  // Nobody can pick before it's known what anybody costs: the one before it has to have been on.
  for (let n = 1; n <= 3; n++) {
    assert.equal(A.window(s, "you", null), null);
    assert.match(S.DraftLogic.waits(s), /Episode 3/);
    air(s, season, n);
  }
  assert.equal(S.DraftLogic.waits(s), null);
  assert.equal(A.window(s, "you", null).after, 3);
  assert.ok(new Set(P.at(s, "you", 3).prices.values()).size > 5);
  act(s, "you", 3, { fill: true });
  for (let n = 4; n <= 5; n++) {
    Bots.run(s);
    closed(s, n);
    if (n === 4) S.BlindDraftLogic.reveal(s, {});
    A.fill(s);
    air(s, season, n);
  }
  // Lou comes in after Episode 5, with nobody yet.
  const lou = S.RosterLogic.addPlayer(s, "lou");
  assert.equal(Gh.begin(s, lou.id, 6, []), null);
  Gh.convert(s, lou.id);
  assert.equal(A.window(s, lou.id, null).after, 5);
  const seat = P.at(s, lou.id, 5);
  assert.deepEqual([seat.first, seat.team.length, P.shop(seat).money], [true, 0, 100]);
  assert.deepEqual([...seat.prices], [...P.at(s, "you", 5).prices]);
  act(s, lou.id, 5, { buy: [...P.shop(seat).offer.keys()][0] });
  for (let n = 6; n <= 8; n++) {
    Bots.run(s);
    closed(s, n);
    A.fill(s);
    assert.equal(P.at(s, lou.id, n - 1).team.length, P.at(s, lou.id, n - 1).places);
    air(s, season, n);
  }
  // Over at Episode 8, with everybody else still on the show: nothing's open, and nothing since counts.
  assert.ok(S.gameOver(s));
  for (const who of ["you", "kim", lou.id]) assert.equal(A.window(s, who, null), null);
  const t = totals(s);
  air(s, season, 9);
  assert.deepEqual(totals(s), t);
});

test("results put right after somebody's picked: nothing's owed, and a Back that no longer means anything is gone", () => {
  const { season, s } = fresh(21);
  ["c01", "c02", "c03"].forEach((id) => act(s, "you", 0, { buy: id }));
  season.cast.forEach((c) => (c.out = null));
  air(s, { ...season, cast: season.cast.map((c) => ({ ...c, out: c.id === "c02" ? 1 : null })) }, 1);
  assert.deepEqual(P.at(s, "you", 1).gone, [{ id: "c02", paid: 33, in: null }]);
  act(s, "you", 1, { fill: true });
  // It was c04 who went: c02's back, and whoever came in for them is somebody they have as well, or not, but never four.
  const ep = s.episodes[0];
  S.EpisodeLogic.removeElimination(s, ep.id, "c02");
  S.EpisodeLogic.addElimination(s, ep.id, "c04", "Voted out");
  assert.equal(P.mend(s), true);
  assert.equal(P.mend(s), false);
  let seat = P.at(s, "you", 1);
  assert.deepEqual([seat.team.map((h) => [h.id, h.paid]), P.shop(seat).money, seat.changes, P.backs(s, "you", seat)], [[["c01", 33], ["c02", 33], ["c03", 33]], 1, 1, []]);
  // And the other way: whoever's theirs went after all, and once the next one's on it stands as it was played.
  S.EpisodeLogic.removeElimination(s, ep.id, "c04");
  S.EpisodeLogic.addElimination(s, ep.id, "c01", "Voted out");
  seat = act(s, "you", 1, { fill: true });
  const played = ids(s, "you");
  closed(s, 2);
  S.EpisodeLogic.removeElimination(s, ep.id, "c01");
  assert.equal(P.mend(s), false);
  assert.deepEqual(ids(s, "you"), played);
});

test("the other kinds of budget are as they were: a cap at today's prices, and buying and selling", () => {
  const cap = { preset: "weekly-lineup", get: { by: "draft", each: 3, order: "blind", own: "shared", budget: { total: 100 } }, count: { start: 3 } };
  for (const spec of [cap, { ...cap, get: { ...cap.get, budget: { total: 100, holds: "now" } } }, { ...cap, get: { ...cap.get, budget: { total: 100, trade: {} } }, rank: { by: "worth" } }]) {
    assert.equal(G.paidOf(spec), false);
    const s = { settings: G.settingsOf(spec) };
    assert.equal(P.on(s), false);
    assert.equal(S.BlindDraftLogic.revealsAtClose(s), false);
  }
  assert.deepEqual(G.fullSpec(cap).extras.waivers, G.NO_WAIVERS);
});

test("what it goes with: a shared team of two to five picked in private, whoever goes home replaced, never a sport's stats or a budget that trades", () => {
  const at = (spec) => G.specProblems(spec, CTX).map((p) => p.at);
  assert.deepEqual(at(SPEC()), []);
  assert.ok(at(SPEC({ each: 6 })).includes("get.budget.holds"));
  for (const get of [{ own: "exclusive", order: "snake" }, { budget: { total: 100, holds: "paid", trade: {} } }, { budget: { total: 100, holds: "then" } }]) assert.ok(at({ ...SPEC(), get: { ...SPEC().get, ...get } }).includes("get.budget.holds"), JSON.stringify(get));
  assert.ok(at({ ...SPEC(), extras: { waivers: { ...G.paidWaivers(), replace: "never" } } }).includes("get.budget.holds"));
  for (const changes of [0, 2, 3]) {
    const spec = SPEC({ changes }), back = G.gameOf(G.settingsOf(spec));
    assert.deepEqual([back.get.budget.holds, back.extras.waivers.windows.swaps, back.extras.waivers.replace], ["paid", changes, "always"]);
  }
});

test("a game nobody has picked in yet can still be made into another; from the first pick it's under way, and a computer's first team can be taken back", () => {
  const season = madeUp(61), s = league(season, SPEC({ from: 1 }), { bots: ["kim"] });
  assert.equal(S.seasonUnderway(s), false);
  Bots.run(s);
  assert.equal(P.picked(s), true);
  assert.equal(P.picked(s, new Set(["kim"])), false);
  P.unpick(s, ["kim"]);
  assert.equal(P.picked(s), false);
  assert.ok(s.castaways.every((c) => !c.ownerIds.length && !c.acquiredVia));
  Bots.run(s);
  assert.equal(P.at(s, "kim", 0).team.length, 3);
  act(s, "you", 0, { buy: "c00" });
  assert.equal(P.picked(s, new Set(["kim"])), true);
  assert.equal(S.seasonUnderway(s), true);
});

test("at your own pace nobody's held up for want of a team: whoever watches without one is given it, and it plays", () => {
  const season = madeUp(71), s = league(season, SPEC(), { people: ["you", "idle"], bots: [] });
  for (let n = 1; n <= season.episodes; n++) air(s, season, n);
  Gh.paceAll(s, 2);
  assert.equal(Gh.needsTeam(s, "idle"), false);
  for (let n = 2; n <= 5; n++) Gh.moveTo(s, "idle", n);
  const first = s.players.find((p) => p.id === "idle");
  assert.equal(Object.keys(first.paidFor).length, 3);
  assert.equal(first.paidAuto.length, 3);
  assert.ok(totals(s, Gh.viewFor(s, "idle", 5)).idle > 0);
  assert.equal(P.at(s, "you", 1).team.length, 0);
});

test("what a phone's sent of a turn: the engine's own sums, as of the last episode that seat's watched, and nothing of anybody else's", () => {
  const season = madeUp(81), s = league(season, SPEC(), { people: ["you", "rose"] });
  for (let n = 1; n <= season.episodes; n++) air(s, season, n);
  Gh.paceAll(s, 2);
  const look = () => capTurn(s, "you", A.window(s, "you", null));
  let t = look();
  assert.deepEqual([t.after, t.from, t.first, t.places, t.money, t.need, t.team, t.changes, t.canChange, t.watch], [1, 2, true, 3, 100, 3, [], 0, false, true]);
  assert.deepEqual(t.market.map((m) => m.cost), [...t.market.map((m) => m.cost)].sort((a, b) => b - a), "the dearest first");
  for (const m of t.market) assert.equal(m.points, season.cast.find((c) => c.id === m.id).points[0], "their points so far, and no more");
  const was = JSON.stringify(t);
  P.fillSeat(s, "rose", 1);
  Gh.moveTo(s, "rose", 2);
  act(s, "rose", 2, { fill: true });
  assert.equal(JSON.stringify(look()), was, "whatever Rose does is nothing to do with it");
  act(s, "you", 1, { buy: t.market.find((m) => m.can).id });
  t = look();
  assert.equal(t.money + t.team[0].cost, 100);
  assert.equal(t.backs, 1);
  assert.equal(t.market.find((m) => m.id === t.team[0].id).cost, t.team[0].cost, "in the list still, at what they cost");
  act(s, "you", 1, { fill: true });
  let had = null;
  for (let n = 2; n < season.episodes && !(had = look())?.gone.length; n++) Gh.moveTo(s, "you", n);
  assert.ok(had.gone.length, "somebody of theirs went");
  for (const g of had.gone) assert.ok(g.cost > 0);
  assert.equal(had.money + had.team.reduce((a, h) => a + h.cost, 0), 100, "and what they cost is back");
  assert.equal(capTurn(s, "you", null), null);
});
