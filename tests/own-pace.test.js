// A game at your own pace (docs/PLAN-own-pace-games.md): a game on a season that's already aired, every seat a late joiner from
// the start (StateLogic.GhostLogic.paceAll), computer players catching up as people do (bot-logic.js catchUpTo: each week's pick
// on the copy a late joiner at that mark sees, never reading ahead), and the words that say where the others are
// (src/new/couch/pace.ts). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const S = require("../src/lib/game/state-logic.js");
const Bots = require("../src/lib/game/bot-logic.js");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { othersLine, aheadWords, allHere } = jiti("../src/new/couch/pace.ts");

const { GhostLogic, PickEmLogic, SpoilerLogic } = S;
const CTX = { moments: [], results: true, winner: true, roles: [], grouped: false, jury: false, phases: [] };

/** A Survival Pool on a season of `n` castaways, played out: one goes home in each of Episodes 1..`eps` (C0 in 1, C1 in 2, ...),
 *  so every episode has results and the season's over. Seats `people`, plus a computer player when `bot`. */
function finished({ n = 10, eps = 8, people = ["ann", "bo"], bot = true } = {}) {
  const s = S.defaultState();
  S.updateSettings(s, "showId", "survivor");
  S.updateSettings(s, "leagueTypeId", "pickem");
  for (let i = 0; i < n; i++) S.addCastaway(s, `C${i}`);
  s.players = people.map((id) => ({ id, name: id, color: "#000", active: true, disabled: false }));
  if (bot) s.players.push({ id: "bot", name: "Bot", color: "#00f", active: true, disabled: false, automated: true });
  S.updateSettings(s, "setupComplete", true);
  assert.deepEqual(S.setGame(s, { preset: "survival-pool", span: { from: 3, to: null } }, { ctx: CTX }), []);
  for (let k = 1; k <= eps; k++) {
    S.ensureEpisodeNumber(s, k, false);
    const ep = s.episodes.find((e) => e.number === k);
    S.addElimination(s, ep.id, s.castaways[k - 1].id, "Voted Out");
  }
  return s;
}
const ep = (s, k) => s.episodes.find((e) => e.number === k);

test("paceAll: every seat, a bot too, starts catching up at the start, its mark the episode before", () => {
  const s = finished();
  assert.equal(GhostLogic.ownPace(s), false);
  assert.equal(GhostLogic.anyCatchingUp(s), false);
  GhostLogic.paceAll(s, 3);
  assert.equal(GhostLogic.ownPace(s), true);
  assert.equal(GhostLogic.anyCatchingUp(s), true);
  for (const id of ["ann", "bo", "bot"]) {
    assert.deepEqual(GhostLogic.lateJoinOf(s, id), { startEpisode: 3, catchingUp: true, seenThrough: 2 });
    assert.equal(S.getPlayer(s, id).ghost, undefined, "on the couch in the open");
  }
  // Ann's copy ends at her week: Episode 3, open, with no results past 2.
  const view = GhostLogic.viewFor(s, "ann", 2);
  assert.equal(view.episodes.length, 3);
  assert.equal(SpoilerLogic.latestWithResults(view), 2);
  assert.equal(S.gameOver(view), false, "not over for her");
});

test("a catching-up bot makes no live move; catchUpTo plays each week on its own copy, never reading ahead", () => {
  const s = finished();
  GhostLogic.paceAll(s, 3);
  assert.equal(Bots.run(s), 0, "nothing live to play");
  assert.equal(Bots.hasWork(s), false);
  // Ann reveals Episode 3: the bot picks for 3 first, from who was still in before it (C0, C1 went home in 1 and 2).
  assert.equal(Bots.catchUpTo(s, 3), 1);
  const pick3 = PickEmLogic.pickFor(s, ep(s, 3).id, "bot");
  assert.ok(pick3, "a pick for Episode 3");
  assert.ok(!["C0", "C1"].includes(S.getCastaway(s, pick3.castawayId).name), "from who was still in");
  assert.equal(GhostLogic.lateJoinOf(s, "bot").seenThrough, 3);
  assert.equal(Bots.catchUpTo(s, 3), 0, "a second call changes nothing");
  // Someone reveals 6: the bot plays 4, 5 and 6, each from who was still in before that week.
  assert.equal(Bots.catchUpTo(s, 6), 3);
  for (const k of [4, 5, 6]) {
    const p = PickEmLogic.pickFor(s, ep(s, k).id, "bot");
    assert.ok(p, `a pick for Episode ${k}`);
    const gone = s.castaways.slice(0, k - 1).map((c) => c.id);
    assert.ok(!gone.includes(p.castawayId), `Episode ${k}'s pick wasn't already out`);
  }
  assert.equal(GhostLogic.lateJoinOf(s, "bot").seenThrough, 6);
  assert.equal(GhostLogic.isCatchingUp(s, "bot"), true);
  // Someone behind reveals 4: the bot's already past it.
  assert.equal(Bots.catchUpTo(s, 4), 0);
  // The season's last episode: caught up, nothing more to play.
  Bots.catchUpTo(s, 8);
  assert.equal(GhostLogic.isCatchingUp(s, "bot"), false);
  assert.equal(GhostLogic.anyCatchingUp(s), true, "ann and bo still are");
});

test("the bot's pick stays out of a copy behind it until that week", () => {
  const s = finished();
  GhostLogic.paceAll(s, 3);
  Bots.catchUpTo(s, 5);
  // Bo, still on Episode 3: his copy holds the bot's pick for 3 (his week) and nothing of 4 or 5.
  const view = GhostLogic.viewFor(s, "bo", 2);
  assert.equal(view.episodes.length, 3);
  assert.ok(PickEmLogic.pickFor(view, ep(view, 3).id, "bot"));
});

test("the words: where the others are, all here, and the gap in the reveal button", () => {
  const others = [
    { name: "riley", week: 2 },
    { name: "casey", week: 4 },
    { name: "sam", week: null },
  ];
  assert.equal(othersLine(3, others), "casey · Ep 4 · riley · Ep 2 · sam finished");
  assert.equal(othersLine(3, []), null);
  assert.equal(allHere(3, [{ name: "riley", week: 3 }]), true);
  assert.equal(allHere(3, others), false);
  assert.equal(allHere(3, [{ name: "sam", week: null }]), false, "finished isn't here");
  // Revealing Episode 3 puts you on 3; riley's on 2 (her mark 1): two ahead. Casey's ahead of you, sam's done: no words for them.
  assert.equal(aheadWords(3, others), "you'll be 2 ahead of riley");
  // Riley's on 3 too (her mark 2): revealing 3 puts you one ahead, which says nothing; 4 is two ahead.
  assert.equal(aheadWords(3, [{ name: "riley", week: 3 }]), null);
  assert.equal(aheadWords(4, [{ name: "riley", week: 3 }]), "you'll be 2 ahead of riley");
  assert.equal(aheadWords(5, [{ name: "riley", week: 3 }]), "you'll be 3 ahead of riley");
  // Two at the same gap, named together; the furthest behind decides the number.
  assert.equal(aheadWords(6, [{ name: "riley", week: 3 }, { name: "casey", week: 3 }, { name: "jo", week: 5 }]), "you'll be 4 ahead of riley and casey");
});

// ---- part 3a: shared teams (Outlast, Weekly Lineup) ----

/** A Weekly Lineup (shared, blind: a team of 5, 3 start) played out over `eps` episodes, made own-pace from `from`, as
 *  start-game.ts makes it: teams shared, no waivers, then paceAll and the bots' teams. */
function finishedLineup({ n = 12, eps = 8, people = ["ann", "bo"], bot = true, from = 3, preset = "weekly-lineup" } = {}) {
  const s = S.defaultState();
  S.updateSettings(s, "showId", "survivor");
  S.updateSettings(s, "leagueTypeId", preset === "outlast" ? "classic-draft" : "active-roster");
  for (let i = 0; i < n; i++) S.addCastaway(s, `C${i}`);
  s.players = people.map((id) => ({ id, name: id, color: "#000", active: true, disabled: false }));
  if (bot) s.players.push({ id: "bot", name: "Bot", color: "#00f", active: true, disabled: false, automated: true });
  S.updateSettings(s, "setupComplete", true);
  const spec = { preset, span: { from, to: null }, get: { by: "draft", each: preset === "outlast" ? 3 : 5, order: "blind", own: "shared" } };
  assert.deepEqual(S.setGame(s, spec, { ctx: CTX }), []);
  for (let k = 1; k <= eps; k++) {
    S.ensureEpisodeNumber(s, k, false);
    S.addElimination(s, s.episodes.find((e) => e.number === k).id, s.castaways[k - 1].id, "Voted Out");
  }
  GhostLogic.paceAll(s, from);
  return s;
}
const ownedBy = (s, pid) => s.castaways.filter((c) => (c.ownerIds || []).includes(pid)).map((c) => c.id);

test("3a: no draft is asked for, and the bot picks its team from who was in before the start", () => {
  const s = finishedLineup();
  assert.equal(S.BlindDraftLogic.isRevealed(s), true, "the blind draft reads as done");
  assert.equal(GhostLogic.needsTeam(s, "ann"), true);
  assert.equal(GhostLogic.needsTeam(s, "bot"), true);
  assert.equal(Bots.paceTeams(s), 1);
  const mine = ownedBy(s, "bot");
  assert.equal(mine.length, 5);
  const goneBefore3 = new Set([s.castaways[0].id, s.castaways[1].id]);
  assert.ok(mine.every((id) => !goneBefore3.has(id)), "nobody who'd already gone");
  assert.equal(GhostLogic.needsTeam(s, "bot"), false);
  assert.equal(Bots.paceTeams(s), 0, "once");
});

test("3a: pickTeam takes who was in before your start, the right number, once; shared, so two can have the same person", () => {
  const s = finishedLineup();
  const ids = (k) => k.map((i) => s.castaways[i].id);
  assert.equal(GhostLogic.pickTeam(s, "ann", ids([0, 2, 3, 4, 5])), "Pick from who was still in the game", "C0 went home in Episode 1");
  assert.equal(GhostLogic.pickTeam(s, "ann", ids([2, 3, 4])), "Pick 5");
  assert.equal(GhostLogic.pickTeam(s, "ann", ids([2, 3, 4, 5, 6])), null);
  assert.equal(GhostLogic.pickTeam(s, "ann", ids([7, 8, 9, 10, 11])), "You have a team");
  assert.equal(GhostLogic.pickTeam(s, "bo", ids([2, 3, 4, 5, 6])), null, "the same five, shared");
  assert.deepEqual(GhostLogic.lateJoinOf(s, "ann"), { startEpisode: 3, catchingUp: true, seenThrough: 2 }, "the start left as it was");
});

test("3a: a catching-up bot sets its lineup for each week it plays, on its own copy", () => {
  const s = finishedLineup();
  Bots.paceTeams(s);
  Bots.catchUpTo(s, 4);
  for (const k of [3, 4]) {
    const ep = s.episodes.find((e) => e.number === k);
    const lineup = S.activeRosterLineupFor(s, ep.id, "bot");
    assert.equal(lineup.length, 3, `three start in Episode ${k}`);
    const gone = s.castaways.slice(0, k - 1).map((c) => c.id);
    assert.ok(lineup.every((id) => !gone.includes(id)), `nobody out before Episode ${k} starts`);
  }
});

test("starting to watch your week locks it, and the bots set theirs then, marks unmoved; the reveal changes nothing (2026-12-02)", () => {
  const s = finishedLineup();
  Bots.paceTeams(s);
  assert.equal(GhostLogic.pickTeam(s, "ann", s.castaways.slice(2, 7).map((c) => c.id)), null);
  const ep3 = ep(s, 3);
  const set = (ids) => GhostLogic.applyAs(s, "ann", 2, ep3.id, (v) => S.ActiveRosterLogic.validateLineup(v, ep3.id, "ann", ids) ?? (S.setActiveRosterLineup(v, ep3.id, "ann", ids), null));
  const mine = s.castaways.slice(2, 5).map((c) => c.id);
  assert.equal(set(mine), null, "open before you start");
  assert.equal(S.activeRosterLineupFor(s, ep3.id, "bot").length, 0, "the bot hasn't set one yet");
  assert.deepEqual(GhostLogic.catchUpWeek(s, "ann", 2), { episode: 3, epId: ep3.id });
  assert.equal(GhostLogic.catchUpWeek(s, "ann", 1), null, "only the week you're on");
  assert.equal(GhostLogic.lockIn(s, "ann", 3, new Date().toISOString()), true);
  assert.equal(GhostLogic.catchUpWeek(s, "ann", 2), null, "locked in already");
  assert.match(set(s.castaways.slice(3, 6).map((c) => c.id)), /started watching/, "locked once you start");
  assert.equal(Bots.readyFor(s, 3), 1);
  assert.equal(S.activeRosterLineupFor(s, ep3.id, "bot").length, 3, "the bot's lineup is in");
  assert.equal(GhostLogic.lateJoinOf(s, "bot").seenThrough, 2, "its mark stays");
  assert.equal(Bots.readyFor(s, 3), 0, "once");
  assert.equal(Bots.readyFor(s, 4), 0, "never a week ahead of its mark");
  assert.equal(GhostLogic.viewFor(s, "ann", 2).episodes.find((e) => e.number === 3).lineups.bot.length, 3, "your copy shows it");
  const before = JSON.stringify(ep3.lineups);
  assert.equal(Bots.catchUpTo(s, 3), 0, "the reveal finds nothing to change");
  assert.equal(JSON.stringify(ep3.lineups), before);
});

test("3a: someone who started after your week holds nobody in your copy", () => {
  const s = finishedLineup({ preset: "outlast" });
  Bots.paceTeams(s);
  // A later joiner, from Episode 6, with a team from who was in then.
  const p = S.addPlayer(s, "cy");
  assert.equal(GhostLogic.begin(s, p.id, 6, s.castaways.slice(5, 8).map((c) => c.id)), null);
  GhostLogic.convert(s, p.id);
  const view = GhostLogic.viewFor(s, "ann", 2);
  assert.equal(view.castaways.filter((c) => (c.ownerIds || []).includes(p.id)).length, 0, "ann (on 3) doesn't see cy's team");
  assert.equal(view.castaways.filter((c) => (c.ownerIds || []).includes("bot")).length, 3, "the bot started with ann: its team shows");
});

// ---- exclusive teams: two sync points (docs/PLAN-own-pace-games.md) ----

const G2 = require("../src/lib/game/game-spec/index.js");
const Waivers = require("../src/lib/server/waivers.js");

/** An exclusive Outlast (snake, 2 each) made own-pace from `from` on a played-out season, waivers on when `waivers`; `get`: teams that come another way. */
function exclusiveOutlast({ from = 3, waivers = false, n = 12, eps = 8, get = null } = {}) {
  const s = S.defaultState();
  S.updateSettings(s, "showId", "survivor");
  S.updateSettings(s, "leagueTypeId", "classic-draft");
  for (let i = 0; i < n; i++) S.addCastaway(s, `C${i}`);
  s.players = [
    { id: "ann", name: "ann", color: "#000", active: true, disabled: false },
    { id: "bot", name: "Bot", color: "#00f", active: true, disabled: false, automated: true },
  ];
  S.updateSettings(s, "setupComplete", true);
  const spec = { preset: "outlast", span: { from, to: null }, get: get ?? { by: "draft", each: 2, order: "snake", own: "exclusive" } };
  if (waivers) spec.extras = { waivers: { ...G2.NO_WAIVERS, replace: "always" } };
  assert.deepEqual(S.setGame(s, spec, { ctx: CTX }), []);
  for (let k = 1; k <= eps; k++) {
    S.ensureEpisodeNumber(s, k, false);
    S.addElimination(s, s.episodes.find((e) => e.number === k).id, s.castaways[k - 1].id, "Voted Out");
  }
  GhostLogic.paceAll(s, from);
  return s;
}

test("sync point 1: exclusive teams draft together, the bot drafting from the cast as it stood before the start", () => {
  const s = exclusiveOutlast();
  assert.equal(GhostLogic.draftsTogether(s), true);
  assert.equal(GhostLogic.needsTeam(s, "ann"), false, "no team of your own to pick: it's the draft's");
  assert.equal(GhostLogic.pickTeam(s, "ann", []), "Teams here come from the draft");
  assert.equal(GhostLogic.draftDone(s), false);
  s.draftOrder = ["bot", "ann"];
  s.draftForceStarted = true;
  assert.equal(Bots.run(s), 1, "the bot's first pick");
  const first = ownedBy(s, "bot")[0];
  assert.ok(first, "it picked someone");
  assert.ok(![s.castaways[0].id, s.castaways[1].id].includes(first), "not anyone who'd gone before Episode 3");
  const free = () => s.castaways.slice(2).find((c) => !(c.ownerIds || []).length).id;
  S.draftToCurrentTurn(s, free());
  S.draftToCurrentTurn(s, free());
  Bots.run(s);
  assert.equal(GhostLogic.draftDone(s), true, "two each, done");
  assert.equal(ownedBy(s, "ann").length, 2);
  assert.equal(ownedBy(s, "bot").length, 2);
});

test("sync point 1, out of a hat: dealt from the cast as it stood before the start, on a season with nobody left in it (BACKLOG 482)", () => {
  const all = { n: 8, eps: 8, get: { by: "draft", each: 2, order: "draw", own: "exclusive" } };
  const s = exclusiveOutlast({ ...all, from: 3 });
  assert.equal(s.castaways.filter((c) => c.status === "active").length, 0, "everybody's gone by the end");
  assert.equal(GhostLogic.draftDone(s), false);
  S.forceStartDraft(s);
  assert.equal(GhostLogic.draftDone(s), true, "drawn as it's asked");
  const dealt = [...ownedBy(s, "ann"), ...ownedBy(s, "bot")];
  assert.deepEqual([ownedBy(s, "ann").length, ownedBy(s, "bot").length], [2, 2]);
  assert.ok(!dealt.includes(s.castaways[0].id) && !dealt.includes(s.castaways[1].id), "nobody who'd gone before Episode 3");
  // One nobody's asked to draw is never drawn by a write or a look.
  const waits = exclusiveOutlast(all);
  assert.equal(S.DrawLogic.settle(waits), false);
  assert.equal(S.DrawLogic.drawn(waits), false);
});

test("sync point 1, an auction: open till everybody's bids are in, on the cast as it stood before the start, and never a word of who leaves later (BACKLOG 482)", () => {
  const s = exclusiveOutlast({ n: 8, eps: 8, get: { by: "draft", each: 2, order: "auction", own: "exclusive", budget: { total: 20 } } });
  const A = S.AuctionLogic;
  const sheet = (...is) => is.map((i) => ({ castawayId: s.castaways[i].id, bid: 5 }));
  assert.match(A.validateBids(s, "ann", sheet(4)), /hasn't opened/);
  S.forceStartDraft(s);
  assert.equal(A.due(s, Date.now()), false, "its first episode aired long ago, and that closes nothing");
  assert.equal(A.validateBids(s, "ann", sheet(4, 5)), null, "two who go home in Episodes 5 and 6 are there to be bid on");
  assert.equal(A.validateBids(s, "ann", sheet(1)), "C1 is already out", "one who'd gone before Episode 3 isn't");
  const bot = Bots.auctionBids(s);
  assert.equal(bot.length, 1, "the computer player bids too");
  assert.ok(bot[0].bids.every((x) => ![s.castaways[0].id, s.castaways[1].id].includes(x.castawayId)));
  assert.equal(A.settle(s, { ann: sheet(4, 5), bot: bot[0].bids }), true);
  assert.equal(GhostLogic.draftDone(s), true);
  assert.deepEqual([ownedBy(s, "ann").length, ownedBy(s, "bot").length], [2, 2], "and everybody has a team");
});

test("asking whether the draft's done writes nothing: whoever joined before it is put in its order on a copy (a page's reads share the state)", () => {
  const s = exclusiveOutlast();
  s.draftOrder = ["ann", "bot"];
  s.players.push({ id: "cy", name: "cy", color: "#0f0", active: true, disabled: false });
  assert.equal(GhostLogic.paceSeat(s, "cy"), null);
  const freeze = (x) => {
    if (x && typeof x === "object" && !Object.isFrozen(x)) Object.values(Object.freeze(x)).forEach(freeze);
    return x;
  };
  assert.equal(GhostLogic.draftDone(freeze(s)), false);
  assert.deepEqual(s.draftOrder, ["ann", "bot"]);
});

/** Ann with C3 (who goes home in Episode 4) and somebody who lasts, and the computer player's two; both of them on Episode 4. */
function lostOneIn4() {
  const s = exclusiveOutlast({ waivers: true });
  s.draftOrder = ["ann", "bot"];
  s.draftForceStarted = true;
  S.draftToCurrentTurn(s, s.castaways[3].id);
  Bots.run(s);
  S.draftToCurrentTurn(s, s.castaways.slice(8).find((c) => !(c.ownerIds || []).length).id);
  Bots.run(s);
  assert.equal(GhostLogic.draftDone(s), true);
  return s;
}
const on4 = (s) => ((GhostLogic.lateJoinOf(s, "ann").seenThrough = 4), Bots.catchUpTo(s, 4));

test("one-of-a-kind teams: nobody waits for anybody; a place is theirs to fill as they get to the episode that emptied it, on the cast as it stood then", async () => {
  const A = S.AsYouGoLogic, s = lostOneIn4();
  const client = { query: async () => ({ rows: [] }) };
  assert.deepEqual(await Waivers.syncWaivers(client, "L", s, Date.now()), []);
  on4(s);
  assert.deepEqual(await Waivers.syncWaivers(client, "L", s, Date.now()), [], "no week, whatever the season has played");
  assert.equal(S.WaiverLogic.current(s), null);
  assert.deepEqual(A.open(s, "ann", 4).lossIds, [s.castaways[3].id]);
  // Moving on without picking: filled from who was still in then.
  assert.equal(A.moveOn(s, "ann", 4, 5).length, 1);
  const mine = ownedBy(s, "ann"), goneBy4 = s.castaways.slice(0, 4).map((c) => c.id);
  assert.equal(mine.length, 2, "two again");
  assert.ok(mine.every((id) => !goneBy4.includes(id)), "somebody who was still in, as far as she'd seen");
});

test("teams out of a hat, or by bids: nothing's asked till there's a team; then somebody new is theirs as they get there, never one the other drafted and still has", async () => {
  const A = S.AsYouGoLogic, client = { query: async () => ({ rows: [] }) };
  for (const order of ["draw", "auction"]) {
    const s = exclusiveOutlast({ n: 12, eps: 12, waivers: true, get: { by: "draft", each: 2, order, own: "exclusive", ...(order === "auction" ? { budget: { total: 20 } } : {}) } });
    const at = (n) => ((GhostLogic.lateJoinOf(s, "ann").seenThrough = n), Bots.catchUpTo(s, n));
    assert.equal(A.on(s), true, order);
    assert.equal(A.window(s, "ann", null, Date.now()), null, `${order}: before there's a team`);
    assert.equal(A.open(s, "ann", 2).count, 0);
    assert.deepEqual(await Waivers.syncWaivers(client, "L", s, Date.now()), []);
    // The computer player with C10 and C11, who last longest; Ann with C3 and C4, who go in Episodes 4 and 5.
    S.forceStartDraft(s);
    if (order === "draw") {
      assert.equal(GhostLogic.draftDone(s), true);
      const give = { ann: [3, 4], bot: [10, 11] };
      for (const c of s.castaways) c.ownerIds = [];
      for (const [who, is] of Object.entries(give)) for (const i of is) s.castaways[i].ownerIds = [who];
      s.draftLog = Object.entries(give).flatMap(([playerId, is]) => is.map((i) => ({ playerId, castawayId: s.castaways[i].id, drawn: true }))).map((x, i) => ({ n: i + 1, at: "2026-12-25T00:00:00Z", ...x }));
    } else assert.equal(S.AuctionLogic.settle(s, { ann: [3, 4].map((i) => ({ castawayId: s.castaways[i].id, bid: 5 })), bot: [10, 11].map((i) => ({ castawayId: s.castaways[i].id, bid: 5 })) }), true);
    const id = (i) => s.castaways[i].id;
    assert.deepEqual([ownedBy(s, "ann").sort(), ownedBy(s, "bot").sort()], [[id(3), id(4)].sort(), [id(10), id(11)].sort()], order);
    at(3);
    assert.equal(A.open(s, "ann", 3).count, 0, `${order}: nobody of hers has gone yet, whatever the season has played`);
    at(4);
    assert.deepEqual(A.open(s, "ann", 4).lossIds, [id(3)], order);
    const free = S.MidSeasonLogic.availableFor(A.copyAt(s, "ann", 4), "ann", "replace").map((c) => c.id);
    assert.ok(!free.includes(id(10)) && !free.includes(id(11)), `${order}: nobody the computer player drafted and still has`);
    assert.equal(A.take(s, "ann", 4, id(3), id(10)).error, "Bot has C10");
    const got = A.take(s, "ann", 4, id(3), id(7));
    assert.equal(got.error, undefined, got.error);
    assert.deepEqual(ownedBy(s, "ann").sort(), [id(4), id(7)].sort(), order);
    // On she goes, and forgets: the best one free as each of hers goes, from who was still in then.
    at(5);
    assert.equal(A.moveOn(s, "ann", 5, 6).length, 1, order);
    assert.equal(ownedBy(s, "ann").length, 2);
  }
});

test("a week that was open as it went over to that: what somebody had claimed in it is their pick now, theirs to change, and it's the last", async () => {
  const A = S.AsYouGoLogic, kind = A.kind, s = lostOneIn4();
  on4(s);
  // As its weeks used to run: one opens at the episode they've both reached, and Ann claims somebody.
  let claims = [];
  const client = { query: async (sql) => ({ rows: /^SELECT \*/.test(sql) ? claims : [] }) };
  A.kind = () => false;
  try {
    assert.deepEqual((await Waivers.syncWaivers(client, "L", s, Date.now())).map((e) => [e.type, e.episode]), [["opened", 4]]);
  } finally {
    A.kind = kind;
  }
  const free = s.castaways.slice(8).find((c) => !(c.ownerIds || []).length).id;
  claims = [{ player_id: "ann", pairs: [{ addId: free, dropId: s.castaways[3].id }] }];
  await Waivers.syncWaivers(client, "L", s, Date.now());
  assert.ok(ownedBy(s, "ann").includes(free), "who she'd claimed");
  assert.deepEqual(A.made(s, "ann", 4).map((tx) => [tx.addedCastawayId, tx.via, tx.waited]), [[free, "pick", true]]);
  assert.equal(S.WaiverLogic.current(s), null);
  claims = [];
  assert.deepEqual(await Waivers.syncWaivers(client, "L", s, Date.now()), [], "and no more of them");
  assert.equal(S.WaiverLogic.periods(s).length, 0, "nothing of it is left but her pick");
});

// ---- One person at their own pace on a live game (the user, 2026-11-09): Backstage's "Plays at their own pace" ----

const HOUR = 3600 * 1000;
const NOW = Date.parse("2026-11-12T03:00:00Z");
const at = (h) => new Date(NOW + h * HOUR).toISOString();

/** A live Weekly Lineup (shared teams, three start), ann and bo each holding C2..C7 and a computer player: Episodes 1 and 2 played,
 *  Episode 3 aired two hours ago (`results3`: someone went home and C2 scored in it), Episode 4 airs in a week. */
function liveLineup({ results3 = false, preset = "weekly-lineup" } = {}) {
  const s = S.defaultState();
  S.updateSettings(s, "showId", "survivor");
  S.updateSettings(s, "leagueTypeId", preset === "survival-pool" ? "pickem" : "active-roster");
  for (let i = 0; i < 10; i++) S.addCastaway(s, `C${i}`);
  s.players = ["ann", "bo"].map((id) => ({ id, name: id, color: "#000", active: true, disabled: false }));
  s.players.push({ id: "bot", name: "Bot", color: "#00f", active: true, disabled: false, automated: true });
  S.updateSettings(s, "setupComplete", true);
  const spec = preset === "survival-pool" ? { preset } : { preset, get: { by: "draft", each: 6, order: "blind", own: "shared" } };
  assert.deepEqual(S.setGame(s, spec, { ctx: CTX }), []);
  if (preset !== "survival-pool") for (const c of s.castaways.slice(2, 8)) c.ownerIds = ["ann", "bo"];
  s.draftPicksMade = 6;
  for (let k = 1; k <= 4; k++) {
    S.ensureEpisodeNumber(s, k, false);
    ep(s, k).airsAt = at(k === 4 ? 24 * 7 - 2 : -2 - 24 * 7 * (3 - k));
  }
  for (const k of [1, 2]) S.addElimination(s, ep(s, k).id, s.castaways[k - 1].id, "Voted Out");
  if (results3) {
    S.addElimination(s, ep(s, 3).id, s.castaways[8].id, "Voted Out");
    if (preset !== "survival-pool") S.addScoringEvent(s, ep(s, 3).id, "individualImmunity", s.castaways[2].id);
  }
  return s;
}
const ids = (s, k) => k.map((i) => s.castaways[i].id);

test("who wins each award: shut as the show starts, whatever the setting says; at their own pace, it's theirs", () => {
  const s = liveLineup();
  s.settings.game = { ...S.gameOf(s), ask: [{ id: "see", asked: "episode", answer: "see", awards: true }] };
  assert.equal(GhostLogic.pace(s), "strict");
  assert.equal(GhostLogic.lateWindow(s, "ann", 2, NOW), null, "nobody picks once it's started, however far behind they are");
  s.settings.ownPace = true;
  assert.equal(GhostLogic.pace(s), "own");
});

test("the game's pace: live by default, the aired episode stays open for everyone until they've watched it or the next airs; strict locks at airtime", () => {
  const s = liveLineup();
  assert.equal(GhostLogic.pace(s), "live", "nothing stored: every live game made before the setting plays this way");
  assert.equal(GhostLogic.setPace(s, "strict"), null);
  assert.equal(GhostLogic.pace(s), "strict");
  assert.equal(s.settings.lockAtAir, true);
  assert.equal(GhostLogic.playsOwnPace(s, "ann"), false);
  assert.equal(GhostLogic.lateWindow(s, "ann", 2, NOW), null, "strict: nothing open late");
  // A seat still carrying the old per-person switch is cleared by the write (the game's setting is the one rule).
  S.getPlayer(s, "bo").ownPace = true;
  assert.equal(GhostLogic.setPace(s, "live"), null);
  assert.equal("lockAtAir" in s.settings, false, "live stores nothing");
  assert.equal(S.getPlayer(s, "bo").ownPace, undefined);
  assert.equal(GhostLogic.setPace(s, "own"), "A game is set at your own pace when it starts");
  assert.equal(GhostLogic.setPace(s, "whenever"), "Choose live or strict");
  assert.equal(GhostLogic.playsOwnPace(s, "bot"), false, "computer players keep up by themselves");
  assert.equal(GhostLogic.playsOwnPace(s, "ann"), true);
  assert.deepEqual(GhostLogic.lateWindow(s, "ann", 2, NOW), { episode: 3, epId: ep(s, 3).id, until: ep(s, 4).airsAt });
  assert.equal(GhostLogic.lateWindow(s, "ann", 3, NOW), null, "watched it: closed");
  assert.equal(GhostLogic.lateWindow(s, "ann", Number.POSITIVE_INFINITY, NOW), null, "sees results as they come: never behind");
  assert.equal(GhostLogic.lateWindow(s, "ann", 2, Date.parse(ep(s, 4).airsAt) + 1000)?.episode, 4, "the next one aired: 3 closed, 4 is the one open");
  assert.equal(GhostLogic.lateWindow(s, "ann", 2, Date.parse(ep(s, 3).airsAt) - 1000), null, "before airtime it's an ordinary move");
  assert.deepEqual(GhostLogic.lateWindow(s, "bo", 2, NOW), { episode: 3, epId: ep(s, 3).id, until: ep(s, 4).airsAt }, "everyone in the game, not one seat");
  assert.equal(GhostLogic.lateWindow(s, "bot", 2, NOW), null);
  // Whoever runs the game locking the episode by hand is the one exception: locked for everyone, watched or not.
  ep(s, 3).lineupsLocked = true;
  assert.equal(GhostLogic.lateWindow(s, "ann", 2, NOW), null, "locked by hand: no late window");
  delete ep(s, 3).lineupsLocked;
  assert.equal(GhostLogic.lateWindow(s, "ann", 2, NOW)?.episode, 3);
  assert.equal(GhostLogic.setPace(s, "strict"), null);
  assert.equal(GhostLogic.lateWindow(s, "ann", 2, NOW), null, "strict again");
  // A game at your own pace has no live or strict to choose: it waits for each of you already.
  const paced = liveLineup();
  GhostLogic.paceAll(paced, 1);
  assert.equal(GhostLogic.pace(paced), "own");
  assert.match(GhostLogic.setPace(paced, "strict"), /at their own pace/);
});

test("lock in (the episode-night strip): saying you've started watching closes your own window, through a save; undo for a moment only", () => {
  const s = liveLineup({ results3: true });
  GhostLogic.setPace(s, "live");
  const e3 = ep(s, 3);
  const at = new Date(NOW).toISOString();
  assert.equal(GhostLogic.lateWindow(s, "ann", 2, NOW)?.episode, 3, "open before");
  assert.equal(GhostLogic.lockIn(s, "ann", 3, at), true);
  assert.equal(GhostLogic.lockIn(s, "ann", 3, at), false, "once");
  assert.equal(GhostLogic.lockIn(s, "nobody", 3, at), false, "no such seat");
  assert.equal(GhostLogic.lockIn(s, "ann", 99, at), false, "no such episode");
  assert.equal(GhostLogic.lateWindow(s, "ann", 2, NOW), null, "her window closed, as watching closes it");
  assert.equal(GhostLogic.lateWindow(s, "bo", 2, NOW)?.episode, 3, "bo's stays open: hers alone");
  assert.equal(GhostLogic.lockedInFor(s, "ann", 2), 3, "the strip's Locked in");
  assert.equal(GhostLogic.lockedInFor(s, "bo", 2), null);
  assert.equal(GhostLogic.lockedInFor(s, "ann", 3), null, "watched it since: past");
  // With no window the move goes the ordinary way, which is closed after airtime (the move routes: own-pace-seats.ts lateMark).
  assert.ok(S.ActiveRosterLogic.validateLineup(s, e3.id, "ann", ids(s, [2, 3, 4])), "a lineup change is refused");
  // A save keeps it.
  const saved = JSON.parse(JSON.stringify(s));
  S.migrateLeagueState(saved);
  assert.equal(GhostLogic.lateWindow(saved, "ann", 2, NOW), null, "kept through a save");
  // Undo: in the moment, open again; after it, no.
  assert.equal(GhostLogic.unlockIn(s, "ann", 3, NOW + 120000, 60000), false, "too late to undo");
  assert.equal(GhostLogic.unlockIn(s, "ann", 3, NOW + 5000, 60000), true);
  assert.equal(GhostLogic.lateWindow(s, "ann", 2, NOW)?.episode, 3, "open again");
  assert.equal(e3.lockedIn, undefined, "nothing left behind");
  assert.equal(GhostLogic.unlockIn(s, "ann", 3, NOW, 60000), false, "nothing to undo");
  // As the game view says it (the strip's Locked in reads it): no window, the episode you're watching, its lineup shown locked.
  const { gameView } = jiti("../src/lib/game/game-view.ts");
  const ref = { leagueId: "L", name: "Lineup", gameType: "active-roster", gameName: "Weekly Lineup", yourRole: "member" };
  const own = { marks: new Map([["ann", 2]]), now: NOW };
  assert.equal(gameView(ref, s, "ann", 2, () => null, undefined, own).watching, null, "not locked in");
  GhostLogic.lockIn(s, "ann", 3, at);
  const g = gameView(ref, s, "ann", 2, () => null, undefined, own);
  assert.equal(g.late, null);
  assert.equal(g.watching, 3);
  assert.equal(g.lineup.episode, 3, "the episode you're watching, not the next");
  assert.equal(g.lineup.locked, true);
  assert.equal(gameView(ref, s, "bo", 2, () => null, undefined, own).watching, null, "hers alone");
});

test("in the window only what's missing is due (the user, 2026-11-19): a full lineup carried in is set; a starter gone from it is due", () => {
  const { actionItems } = require("../src/lib/game/action-items.js");
  const s = liveLineup();
  GhostLogic.setPace(s, "live");
  // Her Episode 2 lineup, saved before it aired (setting it now would be refused: it's locked).
  ep(s, 2).lineups.ann = ids(s, [2, 3, 4]);
  // As the server's due moves and the after-airtime reminder read it (due-moves.ts, db/reminders.js): the copy at airtime.
  const due = (st) => actionItems(GhostLogic.lateCopy(st, 3), "ann", 2).filter((it) => it.kind === "lineup" && it.episode === 3);
  assert.deepEqual(due(s), [], "her Episode 2 lineup carries in full: nothing due");
  assert.equal(GhostLogic.movedFor(s, "ann", ep(s, 3).id), false, "carried, not set for 3 (the couch's Waiting on still says so)");
  // C2, one of her three, went home in Episode 2 too: the lineup carried in is a starter short.
  S.addElimination(s, ep(s, 2).id, s.castaways[2].id, "Voted Out");
  assert.equal(due(s).length, 1, "a starter short: due");
});

test("live at your own pace: a late lineup runs on the copy where the episode's open, is marked, and scores as if on time", () => {
  const s = liveLineup({ results3: true });
  GhostLogic.setPace(s, "live");
  const e3 = ep(s, 3);
  assert.ok(S.ActiveRosterLogic.validateLineup(s, e3.id, "ann", ids(s, [2, 3, 4])), "locked for everyone the ordinary way");
  const set = (v) => S.ActiveRosterLogic.validateLineup(v, e3.id, "ann", ids(s, [2, 3, 4])) ?? (S.setActiveRosterLineup(v, e3.id, "ann", ids(s, [2, 3, 4])), null);
  assert.equal(GhostLogic.applyAs(s, "ann", 2, e3.id, set, { late: true }), null);
  assert.deepEqual(S.activeRosterLineupFor(s, e3.id, "ann"), ids(s, [2, 3, 4]));
  assert.deepEqual(e3.lateSet, { ann: true }, "the couch's quiet marker");
  assert.equal(S.ActiveRosterLogic.episodeScore(s, e3, "ann").total > 0, true, "C2's immunity counts, as if set at airtime");
  // Nobody outside the roster, as at airtime; the episode before is closed.
  const bad = (v) => S.ActiveRosterLogic.validateLineup(v, e3.id, "ann", ids(s, [2, 3, 9]));
  assert.match(GhostLogic.applyAs(s, "ann", 2, e3.id, bad, { late: true }), /isn't on your roster/);
  assert.equal(GhostLogic.applyAs(s, "ann", 2, ep(s, 2).id, set, { late: true }), "Only this week’s episode is open");
  assert.equal(GhostLogic.movedFor(s, "bo", e3.id), false, "bo's untouched");
});

test("live at your own pace: a late pick in a Survival Pool, from who was in at airtime, counted as made on time", () => {
  const s = liveLineup({ results3: true, preset: "survival-pool" });
  GhostLogic.setPace(s, "live");
  const e3 = ep(s, 3);
  const c8 = s.castaways[8].id;
  S.setPickEmPick(s, e3.id, "ann", c8);
  assert.ok(!PickEmLogic.pickFor(s, e3.id, "ann"), "closed the ordinary way");
  assert.equal(GhostLogic.applyAs(s, "ann", 2, e3.id, (v) => S.setPickEmPick(v, e3.id, "ann", c8), { late: true }), null);
  assert.equal(PickEmLogic.pickFor(s, e3.id, "ann").castawayId, c8, "C8 was still in at airtime");
  assert.equal(e3.lateSet.ann, true);
  assert.equal(S.pickEmHistory(s, "ann").rows.find((r) => r.episode === 3)?.correct, false, "and went home in it: scored as it fell");
});

test("live at your own pace: the couch waits on them until it's set; a carried lineup doesn't count as set", () => {
  const s = liveLineup();
  GhostLogic.setPace(s, "live");
  S.setActiveRosterLineup(s, ep(s, 2).id, "ann", ids(s, [2, 3, 4]));
  const marks = new Map([["ann", 2]]);
  assert.deepEqual(GhostLogic.lateWaiting(s, marks, NOW), [{ playerId: "ann", episode: 3 }], "her Episode 2 lineup carries, but she hasn't set 3");
  assert.deepEqual(GhostLogic.lateWaiting(s, new Map([["ann", 3]]), NOW), [], "watched it: nobody waits");
  GhostLogic.applyAs(s, "ann", 2, ep(s, 3).id, (v) => S.setActiveRosterLineup(v, ep(s, 3).id, "ann", ids(s, [5, 6, 7])), { late: true });
  assert.deepEqual(GhostLogic.lateWaiting(s, marks, NOW), []);
});

test("live at your own pace: the game view opens the aired episode in your copy, says why it's due, and the couch waits", () => {
  const { gameView } = jiti("../src/lib/game/game-view.ts");
  const { yourMove } = jiti("../src/new/show/your-move.ts");
  const s = liveLineup({ results3: true });
  GhostLogic.setPace(s, "live");
  S.setActiveRosterLineup(s, ep(s, 2).id, "ann", ids(s, [2, 3, 4]));
  const ref = { leagueId: "L", name: "Lineup", gameType: "active-roster", gameName: "Weekly Lineup", yourRole: "member" };
  const own = { marks: new Map([["ann", 2]]), now: NOW };
  const g = gameView(ref, s, "ann", 2, () => null, undefined, own);
  assert.deepEqual(g.late, { episode: 3, until: ep(s, 4).airsAt });
  assert.equal(g.revealFirst, null, "Episode 3's results don't stand in the way of its own lineup");
  assert.equal(g.lineup.episode, 3);
  assert.equal(g.lineup.locked, false, "open in her copy");
  const move = yourMove(g, { seasonId: "S", episode: "Episode", when: (iso) => iso });
  assert.equal(move.due, true, "nothing set for it (Episode 2's, set after it aired, was refused), so still the yellow");
  assert.equal(move.title, "Set your Episode 3 lineup");
  assert.equal(move.line, "Before you start watching", "named by the moment you start watching (the episode-night strip)");
  // Bo, live, sees Episode 3 with its results (he's watched it), and the couch waiting on ann.
  const bo = gameView(ref, s, "bo", 3, () => null, undefined, own);
  assert.equal(bo.late, null);
  assert.deepEqual(bo.waiting, [{ playerId: "ann", name: "ann", episode: 3 }]);
  // In a strict game, ann's Episode 3 is locked like anyone's, and she's told to reveal it.
  GhostLogic.setPace(s, "strict");
  const off = gameView(ref, s, "ann", 2, () => null, undefined, own);
  assert.equal(off.late, null);
  assert.equal(off.revealFirst, 3);
  // Set late: no longer due, the square marked, the couch no longer waiting.
  GhostLogic.setPace(s, "live");
  GhostLogic.applyAs(s, "ann", 2, ep(s, 3).id, (v) => S.setActiveRosterLineup(v, ep(s, 3).id, "ann", ids(s, [2, 3, 5])), { late: true });
  const after = gameView(ref, s, "ann", 2, () => null, undefined, own);
  assert.equal(yourMove(after, { seasonId: "S", episode: "Episode", when: (iso) => iso }).line, "Locks when you start watching");
  const seen = gameView(ref, s, "bo", 3, () => null, undefined, own);
  assert.deepEqual(seen.waiting, []);
  assert.equal(seen.plays.rows.ann.find((q) => q.episode === 3)?.late, true, "the quiet marker on her square");
  assert.equal(seen.plays.rows.bo.find((q) => q.episode === 3)?.late, undefined);
});

// ---- Pace is the game's setting, step 2 (the user, 2026-11-13): own pace from an episode still to air, waiting all season ----

test("at your own pace from an episode still to air: made and drafted as a live game, its seats late joiners from its first results", () => {
  // Episodes 1 and 2 are history; the game plays from 3, which aired two hours ago with nothing in yet.
  const s = liveLineup();
  assert.deepEqual(S.setGame(s, { ...S.gameOf(s), span: { from: 3, to: null } }, { ctx: CTX }), []);
  GhostLogic.paceTogether(s);
  assert.equal(GhostLogic.pace(s), "own");
  assert.equal(s.settings.startedTogether, true);
  assert.equal(GhostLogic.ownTeams(s), false, "its draft is a live game's: it keeps its draft room");
  assert.ok(s.players.every((p) => !p.lateJoin), "nothing on its seats until its first results");
  assert.equal(GhostLogic.settlePace(s), false, "no results of its own yet: nothing to settle");
  assert.equal(GhostLogic.anyCatchingUp(s), false);
  // Between airtime and the results a seat is open late, with no end to it: the game waits.
  assert.equal(GhostLogic.playsOwnPace(s, "ann"), true);
  assert.deepEqual(GhostLogic.lateWindow(s, "ann", 2, NOW), { episode: 3, epId: ep(s, 3).id, until: null });
  assert.equal(GhostLogic.lateWindow(s, "ann", 2, Date.parse(ep(s, 4).airsAt) + 1000)?.episode, 4, "the latest aired is the one open");
  assert.equal(GhostLogic.lateWindow(s, "ann", 3, NOW), null, "watched it: nothing late");
  // Episode 3's results land: everyone, a bot too, is catching up from it.
  S.addElimination(s, ep(s, 3).id, s.castaways[8].id, "Voted Out");
  assert.equal(GhostLogic.settlePace(s), true);
  for (const id of ["ann", "bo", "bot"]) assert.deepEqual(S.getPlayer(s, id).lateJoin, { startEpisode: 3, catchingUp: true, seenThrough: 2 }, id);
  assert.equal(GhostLogic.settlePace(s), false, "a second settle changes nothing");
  assert.equal(GhostLogic.playsOwnPace(s, "ann"), false, "catching up: their own copy is where they move now");
  assert.equal(GhostLogic.needsTeam(s, "ann"), false, "their team came from the draft");
  // ann reveals Episode 3 (reveal.ts: her mark, then markCaughtUp); bo doesn't.
  S.getPlayer(s, "ann").lateJoin.seenThrough = 3;
  GhostLogic.markCaughtUp(s, "ann", 3);
  assert.equal(GhostLogic.isCatchingUp(s, "ann"), false);
  assert.equal(GhostLogic.isCatchingUp(s, "bo"), true);
  assert.equal(GhostLogic.settlePace(s), false, "nothing new: ann stays caught up");
  // Episode 4 airs, then its results land: ann is behind again, and the game waits for her again.
  ep(s, 4).airsAt = at(-1);
  assert.deepEqual(GhostLogic.lateWindow(s, "ann", 3, NOW), { episode: 4, epId: ep(s, 4).id, until: null }, "caught up: open late until its results");
  S.addElimination(s, ep(s, 4).id, s.castaways[9].id, "Voted Out");
  assert.equal(GhostLogic.settlePace(s), true);
  assert.equal(GhostLogic.isCatchingUp(s, "ann"), true, "it keeps waiting all season");
  assert.equal(S.getPlayer(s, "ann").lateJoin.seenThrough, 3);
  assert.equal(S.getPlayer(s, "bo").lateJoin.seenThrough, 2, "bo is where he was");
  // Her copy ends at Episode 4, open as if it airs tonight, whatever the calendar says.
  const view = GhostLogic.viewFor(s, "ann", 3);
  assert.equal(Math.max(...view.episodes.map((e) => e.number)), 4);
  assert.equal(S.ActiveRosterLogic.isLineupLocked(view, ep(view, 4).id), false);
});

test("settlePace: only a game at its own pace, never past the game's last episode, nor a seat that's left or hasn't chosen a start", () => {
  const live = liveLineup({ results3: true });
  assert.equal(GhostLogic.settlePace(live), false, "a live game is left alone");
  assert.ok(live.players.every((p) => !p.lateJoin));
  const s = liveLineup();
  assert.deepEqual(S.setGame(s, { ...S.gameOf(s), span: { from: 3, to: 3 } }, { ctx: CTX }), []);
  GhostLogic.paceTogether(s);
  S.getPlayer(s, "bo").disabled = true;
  s.players.push({ id: "cy", name: "cy", color: "#000", active: true, disabled: false, ghost: true, lateJoin: { startEpisode: null, catchingUp: true } });
  S.addElimination(s, ep(s, 3).id, s.castaways[8].id, "Voted Out");
  assert.equal(GhostLogic.settlePace(s), true);
  assert.equal(S.getPlayer(s, "bo").lateJoin, undefined, "a seat that left");
  assert.deepEqual(S.getPlayer(s, "cy").lateJoin, { startEpisode: null, catchingUp: true }, "still choosing where to start");
  S.getPlayer(s, "ann").lateJoin.seenThrough = 3;
  GhostLogic.markCaughtUp(s, "ann", 3);
  // Episode 4 is past the game's span: its results leave nobody behind in this game.
  S.addElimination(s, ep(s, 4).id, s.castaways[9].id, "Voted Out");
  assert.equal(GhostLogic.settlePace(s), false);
  assert.equal(GhostLogic.isCatchingUp(s, "ann"), false);
});

test("a private draft still to be revealed is nobody's cue to pick their own team; a game made on an aired episode has no draft room", () => {
  const s = liveLineup();
  for (const c of s.castaways) c.ownerIds = [];
  s.draftPicksMade = 0;
  delete s.blindDraft;
  assert.deepEqual(S.setGame(s, { ...S.gameOf(s), span: { from: 3, to: null } }, { ctx: CTX }), []);
  GhostLogic.paceTogether(s);
  S.addElimination(s, ep(s, 3).id, s.castaways[8].id, "Voted Out");
  GhostLogic.settlePace(s);
  assert.equal(S.BlindDraftLogic.isRevealed(s), false);
  assert.equal(GhostLogic.needsTeam(s, "ann"), false, "the draft is still on: teams come from it");
  // The same game made on an episode that had aired: each seat picks its own, and there's no draft room.
  const aired = liveLineup({ results3: true });
  for (const c of aired.castaways) c.ownerIds = [];
  GhostLogic.paceAll(aired, 1);
  assert.equal(GhostLogic.ownTeams(aired), true);
  assert.equal(GhostLogic.needsTeam(aired, "ann"), true);
});
