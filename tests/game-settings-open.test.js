// What of a game can be changed as it stands (src/lib/server/game-board.ts openOf), and to what: nothing for somebody who doesn't run it, once it's over or while it's frozen; the lock on the
// one that's next for whoever helps; what the draft settled stays; and only episodes still to come. The page draws an arrow on exactly these (game-levers.ts canChange), and the server refuses
// anything else. And how a change is said in Recent changes (src/lib/game/settings-said.ts). Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, as node --test runs it */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const S = require("../src/lib/game/state-logic.js");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { openOf, stageSays } = jiti("../src/lib/server/game-board.ts");
const { spanOf, applyOut, applyPace, applyLock, applySettings, applyWaiver, lockOf } = jiti("../src/lib/server/game-set.ts");
const { settingsSaid } = jiti("../src/lib/game/settings-said.ts");
const { advancedOf, canChange, OPENS } = jiti("../src/lib/game/game-levers.ts");
const { WAYS, whyOf, whyPart } = jiti("../src/lib/game/game-why.ts");
const C = require("../src/lib/game/start-gallery/index.js");
const { cellsOf } = jiti("../src/lib/game/game-board.ts");
const { heldTo, isOpen, outWay } = jiti("../src/lib/game/game-taps.ts");

const WEEK = 7 * 864e5;
/** Thirteen episodes, `aired` of them out; the season's stages: the start, and the merge at 7. */
const schedule = (aired = 3) => ({ release: "weekly", dropAt: null, airTz: "America/New_York", episodeCount: 13, episodes: Array.from({ length: 13 }, (_, i) => ({ number: i + 1, title: null, airAt: new Date(Date.now() + (i + 1 - aired - 0.5) * WEEK).toISOString() })) });
const PHASES = [{ id: "tribes", name: "The tribes", summary: null, from: 1, first: true }, { id: "merged", name: "Merged", summary: null, from: 7, first: false }];

/** A lineup game, three of five play, drafted unless it says not: results in through `played`. */
function league({ played = 3, drafted = true, ...settings } = {}) {
  const mine = { ann: ["a", "b", "c", "d", "e"], bo: ["f", "g", "h", "i", "j"] };
  const s = S.migrateLeagueState({
    settings: { leagueTypeId: "active-roster", activeSlots: 3, benchSlots: 2, showFormat: "survivor", startEpisode: 1, ownershipMode: "shared", ...settings },
    players: ["ann", "bo"].map((id) => ({ id, name: id, color: "#111" })),
    castaways: [...mine.ann, ...mine.bo, "k", "l"].map((id) => ({ id, name: id.toUpperCase(), ownerIds: drafted ? Object.keys(mine).filter((p) => mine[p].includes(id)) : [], status: "active" })),
    draftLog: drafted ? Object.entries(mine).flatMap(([playerId, xs]) => xs.map((castawayId, i) => ({ n: i + 1, playerId, castawayId }))) : [],
    episodes: Array.from({ length: played + 1 }, (_, i) => ({ id: `ep${i + 1}`, number: i + 1, events: [], lineups: {}, scoringEvents: [], airsAt: new Date(Date.now() + (i + 1 - played - 0.5) * WEEK).toISOString() })),
  });
  // (A draft in turns has begun once somebody has picked; one in secret, once it’s been opened.)
  s.draftPicksMade = drafted ? 10 : 0;
  s.draftForceStarted = drafted;
  for (let k = 1; k <= played; k++) S.addElimination(s, `ep${k}`, ["l", "k", "j"][k - 1] ?? "i", "Voted Out");
  return s;
}
const openIt = (s, o = {}) => {
  const span = spanOf(s, o.schedule ?? schedule(), PHASES);
  return openOf(s, { you: "runs", sport: false, stage: false, span, phases: PHASES, gone: 3, ...o });
};

test("whoever runs a drafted game: how many play, off the team everybody has; when it's due, who can come in, how long and who's out", () => {
  const s = league();
  const open = openIt(s);
  assert.deepEqual(heldTo(open, "size.n"), { min: 1, max: 5, say: "Your whole team" });
  for (const k of ["size.each", "size.plays", "draft.own", "draft.order", "span.from", "asked", "win"]) assert.ok(!isOpen(open, k), `${k}: the draft settled it, or it's started`);
  for (const k of ["pace", "byhand", "hidden", "join.join", "out"]) assert.ok(isOpen(open, k), k);
  // Only what's still to come: this one, a later one, the merge, the end.
  assert.deepEqual(heldTo(open, "span.to").only, [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, { phase: "merged" }, null]);
  assert.deepEqual(heldTo(open, "out").only, ["always", "whenShort", "refill", "none"]);
  assert.deepEqual(heldTo(open, "join.join").only, ["open", "ask", "locked"]);
});

test("who can join is nobody's to change once the game takes nobody: somebody's out of it for good", () => {
  const cuts = (at) => { const s = league({ played: 3 }); const g = S.gameOf(s); assert.deepEqual(S.setGame(s, { ...g, rank: { by: "standing", cut: [{ at, out: 1, tie: "keep", quiet: "cut" }] } }, { ctx: { moments: [], results: true, winner: true, roles: [], grouped: true, jury: true, phases: [] } }), []); return s; };
  const late = cuts({ every: 6 });
  assert.equal(S.GhostLogic.someoneOut(late), false);
  assert.ok(isOpen(openIt(late), "join.join"), "nobody yet");
  const out = cuts({ every: 1 });
  out.episodes[0].scoringEvents.push({ id: "x", type: "individualImmunity", castawayId: "a" });
  out.episodes[0].lineups = { ann: ["a", "b", "c"], bo: ["f", "g", "h"] };
  if (S.GhostLogic.someoneOut(out)) assert.ok(!isOpen(openIt(out), "join.join"));
  else assert.fail("the test's own game never cut anybody");
});

test("head to head with playoffs: never an end that would have them begin in what's been played, and none once they've begun", () => {
  const duel = (rank, over = {}) => { const s = league(over); s.seasonEpisodes = 13; const g = S.gameOf(s); assert.deepEqual(S.setGame(s, { ...g, rank: { by: "matchups", ...rank } }, { ctx: { moments: [], results: true, winner: true, roles: [], grouped: true, jury: true, phases: [{ id: "merged" }] } }), []); return s; };
  const ends = (s, o) => heldTo(openIt(s, o), "span.to")?.only ?? null;
  assert.deepEqual(ends(duel({ playoffs: { teams: 2 } })).slice(0, 2), [4, 5], "a final alone can be the next one");
  assert.deepEqual(ends(duel({ playoffs: { teams: 4 } })), [5, 6, 7, 8, 9, 10, 11, 12, 13, null], "two rounds: the next and the one after, at the soonest; and never a stage, whose day can move");
  assert.deepEqual(ends(duel({})).slice(0, 2), [4, 5], "none, and it can end whenever");
  // Ended at each of them, nothing that's been played is one of theirs.
  for (const end of ends(duel({ playoffs: { teams: 4 } })).filter((n) => typeof n === "number")) { const s = duel({ playoffs: { teams: 4 } }, { endEpisode: end }); assert.ok(S.MatchupLogic.playoffsFrom(s) > 3, `to ${end}: from ${S.MatchupLogic.playoffsFrom(s)}`); }
  // They've begun: it's over when they are.
  assert.equal(ends(duel({ playoffs: { teams: 4 } }, { endEpisode: 4 }), { gone: 3 }), null);
});

test("before it's drafted, its size is the couch's to say, and where it starts is too till that's aired", () => {
  const open = openIt(league({ played: 0, drafted: false }), { schedule: schedule(0), gone: 0 });
  assert.equal(open["size.n"], true);
  assert.equal(open["size.each"], true);
  assert.deepEqual(heldTo(open, "span.from").only, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, { phase: "merged" }]);
  const late = openIt(league({ played: 0, drafted: false }), { schedule: schedule(1), gone: 1 });
  assert.ok(!isOpen(late, "span.from"), "its first has aired");
});

test("a team that's nobody else's: nobody walks in", () => {
  assert.deepEqual(heldTo(openIt(league({ ownershipMode: "exclusive" })), "join.join").only, ["ask", "locked"]);
});

test("nobody's page but whoever runs it changes, and whoever helps has the lock on the one that's next", () => {
  const s = league();
  assert.deepEqual(openIt(s, { you: null }), {});
  assert.deepEqual(openIt(s, { you: "helps" }), { byhand: true });
});

test("frozen, or over: nothing changes, the lock with it", () => {
  const frozen = league();
  S.updateSettings(frozen, "lockedDown", true);
  assert.equal(S.GhostLogic.lockedDown(frozen), true);
  assert.deepEqual([openIt(frozen), openIt(frozen, { you: "helps" })], [{}, {}]);
  const over = league({ endEpisode: 3 });
  assert.equal(spanOf(over, schedule(), PHASES).over, true);
  assert.deepEqual(openIt(over), {});
});

test("a sport's: its waivers, never its pace; and nobody moves once theirs has begun", () => {
  const s = league();
  const open = openIt(s, { sport: true });
  assert.ok(!isOpen(open, "pace") && !isOpen(open, "out"));
  for (const k of ["waivers.order", "waivers.hours"]) assert.ok(isOpen(open, k), k);
  assert.ok(isOpen(open, "byhand") && !isOpen(open, "lock.closes"), "the one that's on, by hand; when each of a week's shuts was settled as it was made");
  s.episodes[3].airsAt = new Date(Date.now() - 36e5).toISOString();
  assert.equal(lockOf(s).aired, true);
  assert.ok(!isOpen(openIt(s, { sport: true }), "byhand"));
  assert.ok(isOpen(openIt(s), "byhand"), "a show's can be opened again for whoever sat down late");
});

test("a sport's season is never cut down to its first game: there'd be no way back from it", () => {
  const s = league({ startEpisode: 4 });
  assert.deepEqual(heldTo(openIt(s, { sport: true }), "span.to").only, [5, 6, 7, 8, 9, 10, 11, 12, 13, { phase: "merged" }, null]);
  assert.deepEqual(heldTo(openIt(s), "span.to").only.slice(0, 2), [4, 5], "a show's can be, and back");
  assert.ok(!isOpen(openIt(league({ startEpisode: 4, endEpisode: 4 }), { sport: true }), "span.to"), "made on one, it's that one");
  assert.ok(isOpen(openIt(league({ startEpisode: 4, endEpisode: 4 })), "span.to"));
});

test("a stage of a game: when it's due is that game's to say", () => {
  assert.ok(!isOpen(openIt(league(), { stage: true }), "pace"));
});

test("a part has its arrow for exactly what's open, and nothing's open that isn't in a part's sheet or a row of Advanced", () => {
  for (const s of [league(), league({ ownershipMode: "exclusive" })]) {
    const open = openIt(s);
    const spec = S.gameOf(s);
    const points = { things: [{ id: "imm", v: 4, n: "+4", says: "Immunity" }], all: 23, name: "Default", set: "show" };
    const cells = cellsOf(spec, { part: "episode", parts: "episodes", total: 13, next: 4, end: "finale" }, { points });
    const ids = [...cells.map((c) => c.id), "people"];
    assert.deepEqual(ids.filter((id) => canChange(id, open, spec)), ["team", "due", "season", "points", "out", "people"]);
    // Each thing that's open is on a part this game has, or in Advanced; and not in both.
    const rows = advancedOf(C, { spec, run: { pace: "live", lock: null, hidden: false }, open, pg: {}, cells, words: { part: "episode", parts: "episodes" } }).flatMap((g) => g.rows).filter((r) => r.can).map((r) => r.key);
    assert.deepEqual(rows, ["hidden"]);
    for (const k of Object.keys(open)) assert.equal(ids.some((id) => canChange(id, { [k]: open[k] }, spec)), !rows.includes(k), `${k} is open and nowhere on the page, or in two places`);
  }
  for (const id of Object.keys(OPENS)) assert.ok(!canChange(id, {}, {}), id);
});

// ---------- what each does ----------

test("whatever can be changed says what it does, for every way it can be put: a sentence or two, in plain words", () => {
  const words = { part: "episode", parts: "episodes", group: "tribe" };
  const WAYS_OF = { pace: ["live", "strict"], byhand: ["auto", "locked", "open"], points: ["show", "nominus", "saved", "own"] };
  const seen = new Set();
  for (const [s, o] of [[league(), {}], [league({ ownershipMode: "exclusive" }), {}], [league(), { sport: true }], [league({ played: 0, drafted: false }), { schedule: schedule(0), gone: 0 }]])
    for (const [key, held] of Object.entries(openIt(s, o))) {
      seen.add(key);
      const [change, control] = key.split(".");
      const listed = control ? (C.changeById(change)?.controls ?? []).find((c) => c.id === control)?.options?.map(([v]) => v) : null;
      for (const v of WAYS_OF[key] ?? (key === "out" ? held.only : (listed ?? [null]))) {
        const said = whyOf(key, v, words);
        assert.ok(said, `${key} = ${v}: nobody's said what it does`);
        assert.ok(/^[A-Z].*[.]$/.test(said) && !/[{}]|\bundefined\b/.test(said) && said.split(/(?<=[.?!])\s/).length <= 3 && said.length <= 170, `${key} = ${v}: "${said}"`);
      }
    }
  for (const k of ["size.n", "size.each", "pace", "byhand", "hidden", "join.join", "span.to", "span.from", "out", "points", "waivers.order", "waivers.hours"]) assert.ok(seen.has(k), `${k} isn't tried here`);
  // And a sheet that's pictures says what the one it's on does.
  const spec = S.gameOf(league());
  const run = { pace: "live", lock: null, hidden: false };
  const part = (id, facts = {}, over = {}) => whyPart(id, { spec: { ...spec, ...over }, run, facts, words });
  assert.match(part("due"), /till you watch it/);
  assert.match(part("season"), /^The last episode that counts/);
  assert.match(part("points", { points: { set: "nominus" } }), /nothing takes points away\. Change them, and every episode so far is counted again\.$/);
  assert.equal(whyOf("matchups.odd", "bye", { part: "week", parts: "weeks" }), "With an odd number of you, one of you has the week off.");
});

test("each way there is to win says what it is", () => {
  const { winOf } = jiti("../src/lib/game/game-board.ts");
  for (const b of C.BASES) if (b.spec) assert.ok(WAYS[winOf(b.spec).draw.way], `${b.id}: ${winOf(b.spec).draw.way}`);
  for (const text of Object.values(WAYS)) assert.ok(/^[A-Z].*[.]$/.test(text) && text.length <= 170, text);
});

// ---------- done, and said ----------

const o = { seasonId: "00000000-0000-4000-8000-000000000000", schedule: schedule(), phases: PHASES };
const said = async (s, change) => {
  const before = { ...s.settings };
  await change(s);
  const fields = Object.fromEntries([...new Set([...Object.keys(before), ...Object.keys(s.settings)])].filter((k) => JSON.stringify(before[k]) !== JSON.stringify(s.settings[k]) && k !== "game").map((k) => [k, s.settings[k] ?? null]));
  return settingsSaid(fields, Object.fromEntries(Object.keys(fields).map((k) => [k, before[k] ?? null])), S.gameOf(s), { part: "episode", sport: false, phase: (id) => stageSays(PHASES.find((p) => p.id === id).name) });
};

test("each way somebody's out is what it says, there and back", () => {
  const s = league();
  for (const way of ["always", "refill", "whenShort", "none", "refill", "always", "none"]) {
    applyOut(s, way, "merged", PHASES, schedule());
    assert.equal(outWay(S.gameOf(s)), way);
  }
  assert.throws(() => applyOut(s, "refill", null, PHASES, schedule()), /no later stage/);
  // A season with no stage to wait for: halfway, after an episode; and back to a stage's again.
  applyOut(s, "refill", { episode: 7 }, [], schedule());
  assert.deepEqual([outWay(S.gameOf(s)), S.gameOf(s).extras.waivers.from], ["refill", { episode: 7 }]);
  applyOut(s, "refill", "merged", PHASES, schedule());
  assert.deepEqual(S.gameOf(s).extras.waivers.from, { phase: "merged" });
});

test("what's been changed, in the few words its page has for it", async () => {
  assert.equal(await said(league(), (s) => applySettings(s, { activeSlots: 4 }, o)), "4 play each episode");
  assert.equal(await said(league(), (s) => applySettings(s, { activeSlots: 1 }, o)), "1 plays each episode");
  assert.equal(await said(league({ drafted: false }), (s) => applySettings(s, { activeSlots: 3, benchSlots: 1 }, o)), "4 on each team");
  assert.equal(await said(league({ drafted: false }), (s) => applySettings(s, { activeSlots: 2, benchSlots: 1 }, o)), "2 play each episode, 3 on each team");
  assert.equal(await said(league(), (s) => applyPace(s, "strict")), "Due when it airs");
  assert.equal(await said(league(), (s) => applySettings(s, { joinMode: "locked" }, o)), "Nobody new");
  assert.equal(await said(league(), (s) => applySettings(s, { hideStartersUntilLock: true }, o)), "Lineups hidden till they’re due");
  assert.equal(await said(league(), (s) => applySettings(s, { endEpisode: 9 }, o)), "Runs to episode 9");
  assert.equal(await said(league(), (s) => applySettings(s, { endPhase: "merged" }, o)), "Runs to the merge");
  const always = league();
  applyOut(always, "always", null, PHASES, schedule());
  assert.equal(await said(always, (s) => applyOut(s, "none", null, PHASES, schedule())), "Somebody’s out: out is out");
  assert.equal(await said(league(), (s) => applyOut(s, "refill", "merged", PHASES, schedule())), "Somebody’s out: everybody fills up at the merge");
  assert.equal(await said(league(), (s) => applyOut(s, "refill", { episode: 7 }, [], schedule())), "Somebody’s out: everybody fills up after episode 7");
  assert.equal(await said(league(), async (s) => (await applySettings(s, { activeSlots: 4 }, o), applyPace(s, "strict"))), "4 play each episode, due when it airs");
});

test("a show's somebody's out: how many swaps and how often, and who chooses first where a person is one team's", async () => {
  const s = league();
  applyOut(s, "always", null, PHASES, schedule());
  const has = (g) => { const x = openIt(g); return [x["waivers.swaps"], x["waivers.often"], x["replacements.first"], x["refill.first"]]; };
  assert.deepEqual(has(s), [{ min: 0, max: 3 }, undefined, undefined, undefined], "no swaps yet, and anybody can have anybody");
  assert.deepEqual([[1, 1], [1, 0]].map(([activeSlots, benchSlots]) => has(league({ activeSlots, benchSlots }))[0].max), [2, 1], "never more than there are on a team");
  assert.equal(await said(s, (g) => applyWaiver(g, "swaps", 1)), "1 swap every 3 episodes");
  assert.deepEqual(has(s).slice(0, 2), [{ min: 0, max: 3 }, true]);
  assert.equal(await said(s, (g) => applyWaiver(g, "swaps", 2)), "2 swaps every 3 episodes");
  assert.equal(await said(s, (g) => applyWaiver(g, "often", "everyEpisode")), "2 swaps each episode");
  assert.equal(await said(s, (g) => applyOut(g, "none", null, PHASES, schedule())), "Somebody’s out: out is out, no swaps");
  assert.equal(await said(s, (g) => applyWaiver(g, "swaps", 1)), "1 swap each episode", "a swap's still theirs to have, with nobody replaced");
  assert.equal(outWay(S.gameOf(s)), "none");
  assert.equal(await said(s, (g) => applyWaiver(g, "swaps", 0)), "No swaps");
  const own = league({ ownershipMode: "exclusive" });
  applyOut(own, "always", null, PHASES, schedule());
  assert.deepEqual(has(own).slice(2), [true, undefined]);
  assert.equal(await said(own, (g) => applyWaiver(g, "first", "rolling")), "You take turns choosing first");
  assert.equal(await said(own, (g) => applyWaiver(g, "first", "leastPoints")), "Whoever’s behind chooses first");
  applyOut(own, "refill", "merged", PHASES, schedule());
  assert.deepEqual(has(own).slice(2), [undefined, true], "everybody fills up at once: who goes first then");
});

test("the lock by hand: shut early, open to everybody only once it's aired, and what puts it back", () => {
  const s = league();
  const shut = applyLock(s, "locked");
  assert.deepEqual([shut.before, shut.after, lockOf(s).state], [{ lineupsLocked: false, openPastAir: false }, { lineupsLocked: true, openPastAir: false }, "locked"]);
  assert.equal(applyLock(s, "locked"), null, "it was so already");
  applyLock(s, "auto");
  applyLock(s, "open");
  assert.equal(lockOf(s).state, "auto", "it hasn't aired: there's nothing to open again");
});

test("fewer play: a lineup already in for the next one keeps its first", async () => {
  const s = league();
  s.episodes[3].lineups.ann = ["a", "b", "c"];
  await applySettings(s, { activeSlots: 2 }, o);
  assert.deepEqual(s.episodes[3].lineups.ann, ["a", "b"]);
  await assert.rejects(applySettings(s, { activeSlots: 6 }, o), /whole team/);
  await assert.rejects(applySettings(s, { benchSlots: 4 }, o), /set at the draft/);
});
