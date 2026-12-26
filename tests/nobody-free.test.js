// Nothing's owed while nobody is free to come in (StateLogic.WaiverLogic.replacementsOwed): late in an exclusive game every
// castaway still in can be on someone's team, and the app asked for a replacement nobody could make. (The season-forward
// rehearsal's item 3 pointed here: "Replace Jelly" at Episode 12 of Survivor 51 with all five left drafted. The couch's
// Weekly Lineup is shared, though, where anyone still in who isn't yours can come in, so that ask was right, and still is.)
// Now replacementsOwed counts none and says why (nobodyFree), and so does a turn to pick someone new (AsYouGoLogic.open), so
// Tonight's moves (action-items.js), the pick itself and a claim all agree; once someone is free, it's owed again. Pure, no
// database. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const S = require("../src/lib/game/state-logic.js");
const { actionItems } = require("../src/lib/game/action-items.js");
const { withWeeks } = require("./helpers/keeps-weeks");
const W = S.WaiverLogic;

const T0 = Date.parse("2026-12-03T14:00:00Z"); // the day after Episode 11
const AIRS = Date.parse("2026-12-10T01:00:00Z"); // Episode 12, Wednesday 8 PM EST

// Three teams; everyone else in the cast went home in Episodes 1 to 10.
const TEAMS = { kim: ["mike", "k2"], sam: ["jelly", "kilby"], dee: ["d1", "d2"] };
const GONE = ["x1", "x2", "x3", "x4", "x5", "x6", "x7", "x8", "x9", "x10"];

/** A league after Episode 11 (Jelly, Sam's, out), and its week open where it keeps them; `free`: castaways still in on nobody's team. */
function league({ type = "active-roster", shared = false, free = [], rule = "always" } = {}) {
  const owned = Object.entries(TEAMS).flatMap(([p, ids]) => ids.map((id) => [id, p]));
  const ids = [...owned.map(([id]) => id), ...GONE, ...free];
  const s = S.migrateLeagueState({
    settings: {
      leagueTypeId: type, showFormat: "survivor", ownershipMode: shared ? "shared" : "exclusive",
      replenishEnabled: true, tradeEnabled: true, swapEvery: 3, startEpisode: 1, replenishOrderBy: "rolling", replaceRule: rule,
      ...(type === "active-roster" ? { activeSlots: 1, benchSlots: 1 } : { teamSize: 2 }),
    },
    players: Object.keys(TEAMS).map((id) => ({ id, name: id, color: "#000", active: true })),
    draftOrder: ["dee", "sam", "kim"],
    castaways: ids.map((id) => ({
      id, name: id, status: "active", placementOrder: null, exitMethod: null, exitEpisodeId: null,
      ownerIds: owned.filter(([c]) => c === id).map(([, p]) => p),
    })),
    episodes: Array.from({ length: 13 }, (_, i) => ({
      id: `ep${i + 1}`, number: i + 1, events: [], scoringEvents: [], bets: [], picks: [], lineups: {},
      ...(i === 11 ? { airsAt: new Date(AIRS).toISOString() } : {}),
    })),
  });
  GONE.forEach((id, i) => S.addElimination(s, `ep${i + 1}`, id, "Voted Out"));
  S.addElimination(s, "ep11", "jelly", "Voted Out");
  W.open(s, T0);
  return s;
}
/** A show's game: Tonight's moves, as it stands the day after. */
const asked = (s, who) => actionItems(s, who, null, { now: T0 }).filter((i) => i.kind === "pickup").map((i) => i.text);
/** The same with a week of claims, as a sport's game keeps. */
const weeks = (name, fn) => test(name, () => withWeeks(fn));

test("a show's game: nothing asks for somebody new while nobody's free, and it does the moment somebody is", () => {
  for (const type of ["active-roster", "classic-draft"]) {
    assert.deepEqual(asked(league({ type }), "sam"), [], type);
    const s = league({ type, free: ["rob"] });
    assert.deepEqual(asked(s, "sam"), ["Replace jelly"], type);
    assert.deepEqual(asked(s, "kim"), [], type);
    // Rob goes home before anybody picks: nobody's free again, and nothing's asked.
    S.addElimination(s, "ep11", "rob", "Voted Out");
    assert.deepEqual(asked(s, "sam"), [], type);
  }
  assert.deepEqual(asked(league({ shared: true }), "sam"), ["Replace jelly"], "a shared game: anyone still in who isn't yours can come in");
});

weeks("everyone still in is on a team: no replacement is owed", () => {
  for (const type of ["active-roster", "classic-draft"]) {
    const s = league({ type });
    const p = W.current(s);
    assert.equal(p.phase, "open", type);
    assert.deepEqual(W.replacementsOwed(s, "sam", p), { count: 0, lossIds: [], outIds: [], nobodyFree: true }, type);
    assert.deepEqual(W.pickupsOwed(s, "sam"), { count: 0, lossIds: [], outIds: [], nobodyFree: true }, type);
    // A claim for Jelly's spot is refused, as before (there's nobody to add).
    assert.ok(W.checkClaim(s, p, "sam", { pairs: [{ addId: "k2", dropId: "jelly" }] }).error, type);
  }
});

weeks("only when short: short, with nobody free, is owed nothing either", () => {
  const s = league({ rule: "whenShort" });
  S.addElimination(s, "ep11", "kilby", "Voted Out");
  assert.deepEqual(W.replacementsOwed(s, "sam", W.current(s)), { count: 0, lossIds: [], outIds: [], nobodyFree: true });
  const free = league({ rule: "whenShort", free: ["rob"] });
  S.addElimination(free, "ep11", "kilby", "Voted Out");
  assert.equal(W.replacementsOwed(free, "sam", W.current(free)).count, 1);
});

weeks("someone free to come in: the replacement is owed, as it always was", () => {
  for (const type of ["active-roster", "classic-draft"]) {
    const s = league({ type, free: ["rob"] });
    const p = W.current(s);
    assert.deepEqual(W.replacementsOwed(s, "sam", p), { count: 1, lossIds: ["jelly"], outIds: ["jelly"] }, type);
    assert.deepEqual(W.checkClaim(s, p, "sam", { pairs: [{ addId: "rob", dropId: "jelly" }] }).claim.pairs, [{ addId: "rob", dropId: "jelly" }], type);
    // Rob goes home before the week runs: nobody's free again, and nothing's owed.
    S.addElimination(s, "ep11", "rob", "Voted Out");
    assert.deepEqual(W.replacementsOwed(s, "sam", p), { count: 0, lossIds: [], outIds: [], nobodyFree: true }, type);
  }
});

weeks("a shared game: anyone still in who isn't yours can come in, so the replacement is owed", () => {
  const s = league({ type: "active-roster", shared: true });
  assert.deepEqual(W.replacementsOwed(s, "sam", W.current(s)), { count: 1, lossIds: ["jelly"], outIds: ["jelly"] });
});
