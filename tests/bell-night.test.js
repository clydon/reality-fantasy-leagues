// A game's night in the bell (lane 7 part 14; docs/design-round/l7-p14-bell-shape.md): the news as the title, where it left you under it, for
// every kind of game (src/lib/game/bell-night.ts), what your bench cost you at the end, and the draft's last line (push-events.ts). Real
// engine states where the rule is the engine's; no server, no database. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const S = require("../src/lib/game/state-logic.js");
const { bellNight, benchHadIt, eveWords } = jiti("../src/lib/game/bell-night.ts");
const { extrasHeld } = jiti("../src/lib/game/slide-rows.ts");
const { revealIn } = jiti("../src/lib/game/episode-view.ts");
const { endNotice } = jiti("../src/lib/game/modules.ts");
const { draftOver, draftedLine, draftedWords } = jiti("../src/lib/server/push-events.ts");

const CTX = { moments: [{ id: "individualImmunity", label: "Won immunity", defaultPoints: 3, answeredBy: "research" }], results: true, winner: true, roles: [], grouped: true, jury: true, votes: true, phases: [{ id: "premerge" }, { id: "merged" }] };
const PLAYERS = ["ann", "bo", "cy"];
const REF = { leagueId: "L", name: "Game", gameType: "", gameName: "Game", yourRole: null, solo: null };

function league(spec, { held = true } = {}) {
  const s = S.defaultState();
  S.updateSettings(s, "showId", "survivor");
  for (let i = 0; i < 9; i++) S.addCastaway(s, `C${i}`);
  s.players = PLAYERS.map((id) => ({ id, name: id, color: "#000" }));
  S.updateSettings(s, "setupComplete", true);
  if (spec.preset === "survival-pool") S.updateSettings(s, "leagueTypeId", "pickem");
  assert.deepEqual(S.setGame(s, spec, { ctx: CTX }), []);
  if (held) s.castaways.forEach((c, i) => (c.ownerIds = [PLAYERS[Math.floor(i / 3)]]));
  for (let n = 1; n <= 5; n++) S.ensureEpisodeNumber(s, n, false);
  return s;
}
const ep = (s, n) => s.episodes.find((e) => e.number === n);
const cid = (s, i) => s.castaways[i].id;
const tribal = (s, n, gone) => S.addElimination(s, ep(s, n).id, cid(s, gone), "Voted Out");
const pick = (s, n, who, a, b) => (ep(s, n).picks = [...(ep(s, n).picks || []), { playerId: who, castawayId: cid(s, a), ...(b === undefined ? {} : { second: cid(s, b) }) }]);
const words = (s, who, n) => {
  const x = bellNight(revealIn(REF, s, who, n, () => null), S.GhostLogic.viewFor(s, who, n), who, n);
  return x && [x.head, x.body];
};

test("a pool on lives with two picks a night: names whoever went, and what can still save you", () => {
  const s = league({ preset: "survival-pool", get: { by: "pick", second: { fallback: "counts" } }, score: { by: "survive", lives: 2, mulligans: 1, buyback: { times: 1, before: { episode: 4 }, cost: 1 } }, rank: { by: "standing" } }, { held: false });
  for (const [n, gone, stays] of [[1, 8, 0], [2, 7, 1], [3, 6, 2]]) {
    pick(s, n, "ann", stays, gone);
    pick(s, n, "bo", stays + 1, stays);
    tribal(s, n, gone);
  }
  assert.deepEqual(words(s, "bo", 1), ["C1 and C0 stayed", "2 lives, a mulligan and a buyback left"]);
  // The second pick is the one who left: never "C0 went home" of someone who stayed.
  assert.deepEqual(words(s, "ann", 1), ["your mulligan saved you", "C8 went home · 2 lives and a buyback left"]);
  assert.deepEqual(words(s, "ann", 2), ["you lost a life", "C7 went home · 1 life and a buyback left"]);
  // Bought back in is how the night ended: "your lives ran out" said it was over (the check).
  assert.deepEqual(words(s, "ann", 3), ["you bought back in", "It cost 1 point · 1 life left"]);
  // A buyback past its deadline can't save anyone, so it isn't said.
  assert.equal(extrasHeld(s, "bo", 4, 2), "2 lives and a mulligan left");
});

test("a pool on a streak: the run, and the run starting again", () => {
  const s = league({ preset: "survival-pool" }, { held: false });
  pick(s, 1, "ann", 0);
  pick(s, 2, "ann", 1);
  pick(s, 3, "ann", 6);
  for (const [n, gone] of [[1, 8], [2, 7], [3, 6]]) tribal(s, n, gone);
  assert.deepEqual(words(s, "ann", 2), ["C1 stayed", "Still 1st · 2 in a row"]);
  assert.deepEqual(words(s, "ann", 3), ["C6 went home", "Still 1st · your run starts again"]);
});

/** A slide's part by hand: your place before and after, and what the night says. */
const seat = (name, was, now, you = false) => ({ playerId: name, userId: null, name, you, before: { place: was[0], rank: "", total: was[1] }, after: { place: now[0], rank: "", total: now[1] } });
const part = (head, standing, o = {}) => ({ table: { leagueId: "L", gameName: "G", rows: [seat("ann", [1, 0], [1, 10], true), seat("bo", [2, 0], [2, 6])], ...(o.table ?? {}) }, match: null, game: null, lineup: null, night: { head, body: o.body ?? standing, standing, cost: false, bench: o.bench ?? null, claim: null }, ...(o.part ?? {}) });
const lineup = (...xs) => ({ lineup: { gameName: "G", starters: xs.map(([name, points]) => ({ name, points })), total: 0, soFar: false } });

test("alone in a game there's no place, and the line never begins with a dot", () => {
  const s = league({ preset: "outlast" });
  // (Its table keeps its nights in place of anybody to stand against: episode-view.ts.)
  const only = { table: { nights: [{ episode: 5, points: 17 }], rows: [seat("ann", [1, 0], [1, 17], true)] } };
  const night = bellNight(part("Carter went home", "17 points so far", only), s, "ann", 5);
  assert.deepEqual([night.head, night.body], ["Carter went home", "17 points so far"]);
});

test("a place that held is never the title: who scored most for you is", () => {
  const s = league({ preset: "outlast" });
  const at = (p, n = 5) => bellNight(p, s, "ann", n);
  assert.deepEqual(at(part("still 1st", "+10 points · 4 points ahead of bo", { part: lineup(["Maggie Day", 5], ["Brady Oz", 2.5]) })), { head: "Maggie scored 5", body: "Still 1st · 4 points ahead of bo", weight: 1, same: "Maggie scored 5", alt: { head: "+10 points", body: "Still 1st · 4 points ahead of bo" } });
  assert.equal(at(part("still 1st", "+5 points · 4 points ahead of bo", { part: lineup(["Maggie Day", 2.5], ["Brady Oz", 2.5]) })).head, "Maggie and Brady scored 2.5 each");
  // By what the show calls them, as every screen says it (cast-name.js).
  assert.equal(at(part("still 1st", "+5 points · 4 points ahead of bo", { part: { lineup: { gameName: "G", starters: [{ name: "Danny Kilby", goesBy: "Kilby", points: 5 }], total: 5, soFar: false } } })).head, "Kilby scored 5");
  // Nobody scored: the night's points.
  const none = at(part("still 1st", "No points · 4 points ahead of bo", { part: lineup(["Maggie Day", 0]) }));
  assert.equal(none.head, "no points");
  // Someone leaving is said once across the lineup games too; the others say what the night did there.
  const gone = at(part("Maggie went home", "Still 1st · 4 points ahead of bo", { part: lineup(["Maggie Day", -3], ["Brady Oz", 2.5]) }));
  assert.deepEqual([gone.head, gone.same, gone.alt.head], ["Maggie went home", "Maggie went home", "+10 points"]);
  // A place that moved is the news; a couch team's long gap drops the night's points, never a name.
  const up = at(part("up to 2nd", "+6 points · 4 points behind bo"));
  assert.deepEqual([up.head, up.body], ["up to 2nd", "+6 points · 4 points behind bo"]);
  assert.equal(at(part("your team's up to 1st", "+9.8 points · 0.3 points ahead of Jordan and Riley")).body, "0.3 points ahead of Jordan and Riley");
  // Under someone leaving, a couch team's place is its team's, not the seat's.
  assert.equal(at(part("Brady went home", "Your team's down to 2nd · 2.5 points behind Riley and Sam")).body, "Down to 2nd · 2.5 points behind Riley and Sam");
  // A whole team, where nobody scores: who of yours is left.
  assert.equal(at(part("still 1st", "+4 points · 3 points ahead of bo", { part: { game: { title: "2 of 3 still in", faces: [{}] } } })).head, "2 of your 3 still in");
});

test("what a rule did, who won the episode and the bench's pass outrank a place", () => {
  const s = league({ preset: "outlast" });
  const at = (p) => bellNight(p, s, "ann", 5);
  const bounty = at(part("up to 1st", "+10 points · 4 points ahead of bo", { part: { moved: [{ label: "Bounty on Kristin", points: 2 }] } }));
  assert.deepEqual([bounty.head, bounty.body, bounty.weight], ["Kristin's bounty won you 2", "Up to 1st · 4 points ahead of bo", 4]);
  // Over the leaving that paid it, which it names.
  assert.deepEqual([at(part("Kristin went home", "Still 1st · 1 point ahead of bo", { part: { moved: [{ label: "Bounty on your Kristin", points: -4 }] } }))].map((x) => [x.head, x.body])[0], ["Kristin's bounty cost you 4", "Still 1st · 1 point ahead of bo"]);
  // A market says what the team gained or lost.
  assert.deepEqual(at(part("still 1st", "Team worth $96 · $34 ahead of bo", { table: { unit: "worth", rows: [seat("ann", [1, 84], [1, 96], true), seat("bo", [2, 60], [2, 62])] } })), { head: "+$12", body: "Still 1st · worth $96 · $34 ahead of bo", weight: 1 });
  const weeks = (rows) => at(part("still 1st", "5 episodes won · bo has 4", { table: { unit: "episodes", rows } }));
  assert.deepEqual(weeks([seat("ann", [1, 4], [1, 5], true), seat("bo", [2, 4], [2, 4])]), { head: "you won Ep 5", body: "Still 1st · 5 episodes won", weight: 4 });
  assert.equal(weeks([seat("ann", [1, 4], [1, 5], true), seat("bo", [2, 4], [2, 5]), seat("cy", [3, 1], [3, 1])]).head, "you and bo won Ep 5");
  const passes = "Starting Ori would've put you 1st";
  const bench = at(part("still 2nd", "+4 points · 1 point behind bo", { body: passes, bench: { name: "Ori", passes }, part: lineup(["Maggie Day", 3]) }));
  assert.deepEqual([bench.head, bench.body, bench.last], ["Maggie scored 3", "Still 2nd · starting Ori would've put you 1st", "starting Ori would've put you 1st"]);
  // Out of it: told the night it happens, never again.
  assert.equal(at(part("you're out", "Cut after Ep 4")), null);
  assert.equal(at(part("you're below the cut", "4 points from safe · next cut after Ep 6")).weight, 6);
});

test("a question's news says who did it, and a ranking what the one who left earned you", () => {
  const s = league({ preset: "outlast" });
  const at = (head, answers) => bellNight(part(head, "Still 1st · 9 points ahead of bo", { part: { game: { title: "", answers } } }), s, "ann", 5).head;
  assert.equal(at("2 of 4 right"), "you got 2 of 4 right");
  assert.equal(at("3 of 5 goals"), "you hit 3 of 5 goals");
  assert.equal(at("+180"), "+180");
  assert.equal(at("your 1st went home", [{ plain: true, said: "Alexis", amount: "+34" }]), "+34 for calling Alexis");
  assert.equal(at("your 18th went home", [{ plain: true, said: "Alexis", amount: null }]), "no points for Alexis");
});

test("the finale's eve: the night's news, and where you stand going in", () => {
  const at = (night, stand) => {
    const w = eveWords("Game", night, stand);
    return [w.title, w.body, w.rest];
  };
  assert.deepEqual(at({ head: "Mike scored 5" }, "2nd · 4.5 points behind Jordan"), ["Game: Mike scored 5", "Finale next · 2nd · 4.5 points behind Jordan", "2nd · 4.5 points behind Jordan"]);
  // A place the title has said isn't said again; the bench's pass takes the gap's place.
  assert.equal(at({ head: "down to 2nd" }, "2nd · worth $57 · $12 behind Jordan")[2], "Worth $57 · $12 behind Jordan");
  assert.equal(at({ head: "Mike scored 5", last: "starting Ori would've put you 1st" }, "2nd · 1 point behind Jordan")[2], "2nd · starting Ori would've put you 1st");
  assert.equal(at({ head: "down to 2nd", last: "starting Ori would've kept you 1st" }, "2nd · 1 point behind Jordan")[2], "Starting Ori would've kept you 1st");
  // On lives, yours come first: the bell left out a last life Home had in red.
  assert.equal(at({ head: "Mike stayed", first: "your last life" }, "Tied 2nd with Sam · 2 lives behind Alex")[2], "Your last life · tied 2nd with Sam");
  // A teammate isn't a tie, and a matchup next is who you play.
  assert.equal(at({ head: "no points" }, "2nd with Riley · 13 points behind Jordan and Sam")[2], "2nd · 13 points behind Jordan and Sam");
  assert.equal(at({ head: "you and Riley tied" }, "3rd · Sam next")[2], "3rd · you play Sam in the finale");
  assert.deepEqual(at({ head: "semifinal · you beat Riley" }, "Final · Jordan next"), ["Game: you won the semifinal", "You play Jordan in the final", "You play Jordan in the final"]);
  assert.deepEqual(at(null, "Your pick to win: Mike · still in"), ["Finale next in Game", "Your pick to win: Mike · still in", "Your pick to win: Mike · still in"]);
});

test("2nd by less than the bench had: said at the end, in the margin's place", () => {
  const s = league({ get: { by: "draft", each: 3, order: "snake" }, count: { start: 1 }, score: { by: "moments", points: { individualImmunity: 3 } }, rank: { by: "total" } });
  const score = (n, i, k = 0) => (ep(s, n).scoringEvents = [...(ep(s, n).scoringEvents ?? []), { id: `e${n}-${i}-${k}`, castawayId: cid(s, i), type: "individualImmunity" }]);
  for (const n of [1, 2]) ep(s, n).lineups = { ann: [cid(s, 0)], bo: [cid(s, 3)], cy: [cid(s, 6)] };
  tribal(s, 1, 8);
  score(1, 1);
  score(1, 1, 1);
  score(1, 3);
  assert.equal(benchHadIt(s, "bo"), false, "they lead");
  assert.equal(benchHadIt(s, "ann"), false, "level with someone else: no 2nd to have turned");
  tribal(s, 2, 7);
  score(2, 0);
  score(2, 3);
  assert.equal(benchHadIt(s, "ann"), true, "3 behind, 6 left on the bench");
  const end = { winners: ["Bo"], you: { place: 2, tied: false, won: false }, how: "won by 3 points" };
  assert.deepEqual(endNotice("Lineup League", { ...end, bench: true }), { title: "Bo won Lineup League", body: "You were 2nd · your bench would've won it" });
  assert.equal(endNotice("Lineup League", end).body, "By 3 points · you were 2nd");
});

test("the draft's over: who you came out of it with, in the order picked", () => {
  const s = league({ preset: "outlast" });
  s.draftLog = [2, 0, 1].map((i, k) => ({ castawayId: cid(s, i), playerId: "ann", n: k + 1 }));
  assert.equal(draftedLine(s, "ann"), "You have C2, C0 and C1");
  s.castaways[2].goesBy = "Kilby";
  assert.equal(draftedLine(s, "ann"), "You have Kilby, C0 and C1");
  delete s.castaways[2].goesBy;
  assert.equal(draftedLine(s, "nobody"), null);
  for (const i of [3, 4]) s.castaways[i].ownerIds = ["ann"];
  assert.equal(draftedLine(s, "ann"), "You have C2, C0, C1 and 2 more");
  assert.equal(draftOver(league({ preset: "outlast" }, { held: false })), false);
});

test("a sport's draft is over: each athlete by the roster's last name, a defense by its team's", () => {
  const s = league({ preset: "outlast" });
  s.draftLog = [2, 0, 1].map((i, k) => ({ castawayId: cid(s, i), playerId: "ann", n: k + 1 }));
  [s.castaways[2].name, s.castaways[0].name, s.castaways[1].name] = ["John Michael Gyllenborg", "New England Patriots D/ST", "Amon-Ra St. Brown"];
  s.castLast = { [cid(s, 2)]: "Gyllenborg" };
  assert.equal(draftedLine(s, "ann", true), "You have Gyllenborg, Patriots D/ST and St. Brown");
  // For one game it's named by its matchup, so the notice says what its room does; a season's has a name of its own, as a show's games do.
  const say = (name, sport = true) => Object.values(draftedWords(name, "You have Brown, Huff and Jackson", sport)).join(" / ");
  assert.equal(say("A draft · Pacers at Lakers, Mon, Dec 21"), "The draft is set / Pacers at Lakers · you have Brown, Huff and Jackson");
  assert.equal(say("Jordan's draft · Cowboys at Giants, Week 12"), "Jordan's draft is set / Cowboys at Giants · you have Brown, Huff and Jackson");
  assert.equal(say("Season league"), "Season league is drafted / You have Brown, Huff and Jackson");
  assert.equal(say("Cut & Redraft · New draft", false), "Cut & Redraft · New draft is drafted / You have Brown, Huff and Jackson");
});
