// The gallery's cards on any season (BACKLOG 404; the user's direction of 2026-12-06: every card keeps what it means on Survivor,
// built and said in each show's own terms, and adapts rather than drops). A base names Survivor's stage (the merge), moments
// (immunity, idols) and card lists; on another season baseSpec takes the season's own: its next stage still to come, else the
// middle of the game when the season's length is known; its biggest moments (the ones its rulebook scores highest); its own moments
// to draw a card from. A card whose mechanism the show doesn't have (no groups, no jury, nobody voted out) stays off with its own
// reason. Survivor 51's games come out exactly as the bases write them. The pages: the blind bank's (scripts/engine-capabilities.js
// ctxOf), Big Brother's researched rulebook from the formats library (a show with stages of its own), and Survivor 51 as Start a
// game read it (./fixtures/game-words/small-ask.json). No server, no database.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the catalog */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const C = require("../src/lib/game/start-gallery/index.js");
const T = require("../scripts/engine-capabilities.js");
const { libraryRulebook } = require("../src/lib/game/formats/library/index.js");
const F = require("./fixtures/game-words/small-ask.json");
const { contextOf } = jiti("../src/lib/game/question-choices.ts");

const bankPage = (page) => C.pageFacts(T.ctxOf(page), { show: T.pageName(page) });
const S51 = bankPage({ show: "Survivor", season: 51, rulebook: "survivor" });
const S51_READ = C.pageFacts(F.pages.s51);
const DWTS = bankPage({ show: "Dancing with the Stars", season: 35, rulebook: "dancing" });
const TRAITORS = bankPage({ show: "The Traitors (US)", season: 5, rulebook: "traitors" });
const CHALLENGE = bankPage({ show: "The Challenge", season: 42, rulebook: "challenge" });
const SNL = bankPage({ show: "Saturday Night Live", season: 50, rulebook: "snl" });
const BB = C.pageFacts({ ...contextOf({ blocks: libraryRulebook("big-brother").blocks, aliases: null }), show: "Big Brother" }, { show: "Big Brother" });
/** A season whose length Start a game knows (its pack's episodes): The Challenge's, every one of its 14 aired, or 4 of 12. */
const lengthKnown = (episodes) => C.pageFacts({ ctx: T.ctxOf({ show: "The Challenge", season: 42, rulebook: "challenge" }), pack: { episodes } }, { show: "The Challenge 42" });
const CHALLENGE_14 = lengthKnown({ aired: 14, total: 14, next: null });
const CHALLENGE_5_OF_12 = lengthKnown({ aired: 4, total: 12, next: { number: 5 } });

const OTHERS = [["Dancing with the Stars", DWTS], ["The Traitors", TRAITORS], ["The Challenge", CHALLENGE], ["Big Brother", BB]];
const gameOf = (id, pg) => C.baseSpec(C.baseById(id), { from: pg.from, to: null }, pg);
const plays = (id, pg) => {
  const s = gameOf(id, pg);
  const v = C.check(s, pg);
  assert.ok(v.ok, `${id} on ${pg.show}: ${v.problems[0] || v.waits[0]}`);
  return s;
};
const verdict = (id, pg) => C.galleryFor(pg).find((v) => v.id === id);
/** The season's moments research answers, biggest first: its rulebook's points (an ownership pair's exclusive), its order among ties. */
const worth = (m) => (m.defaultPoints && typeof m.defaultPoints === "object" ? m.defaultPoints.exclusive : m.defaultPoints) || 0;
const biggest = (pg) => pg.moments.map((m, i) => ({ m, i })).sort((a, b) => worth(b.m) - worth(a.m) || a.i - b.i).map((x) => x.m);
const labelOf = (pg, id) => pg.moments.find((m) => m.id === id).label;

/** Who does a moment, as it's asked: a label that says what somebody did reads as that. */
/** A moment that happens, as it's asked: never "Does it happen: " before it. */
const happens = (label) => C.askWords({ answer: "yesNo", asked: "each", settle: { by: "moment", take: "happened", moment: "m" } }, { moments: [{ id: "m", label }] });
const whoAsks = (label) => (/^(was|won|lost|got|had|made|found|gave|took|went|left|led|held|told|sent|said|broke|did|ran|became|[a-z]{2,}ed)\b/i.test(label) ? `Who ${label[0].toLowerCase()}${label.slice(1)}?` : `Who does it: ${label}?`);
test("Survivor 51: every base's game is exactly the base's own, nothing taken from the season (the fit names nothing it lacks)", () => {
  for (const b of [...C.BASES, ...C.SPORT].filter((x) => x.spec)) {
    for (const span of [{ from: 1, to: null }, { from: 1, to: 1 }, { from: 3, to: 8 }]) {
      const s = C.baseSpec(b, span, S51);
      // With no page at all the catalog takes nothing from a season: the base as written, on the span (and the moment a base leaves
      // open, the season's first, as baseSpec gives it).
      const own = C.baseSpec(b, span, null, b.moment ? S51.moments[0].id : undefined);
      // (All together's lives go by how long it is, and Outlast is back up to three at the merge: tests/plays-build.test.js.)
      // (And as many to pick an episode as the show's seasons say, two with none to go by: the same file.)
      if (b.few) own.get.each = s.get.each;
      if (b.together) own.score.lives = s.score.lives;
      if (b.refill && span.to === null) own.extras.waivers = s.extras.waivers;
      // (A question somebody can't win alone yet says what it asks of the teams, and a bet says what usually happens: tests/plays-build.test.js.)
      for (const q of own.ask || []) { const on = s.ask.find((x) => x.id === q.id); if (b.teams && on.teams) q.teams = on.teams; if (on.usual !== undefined) q.usual = on.usual; }
      // (Who does it most asks about that one, in the season's words for it.)
      if (b.id === "most") own.ask[0].ask = `Who does it most: ${S51.moments[0].label.replace(/^W/, "w")}?`;
      assert.deepEqual(JSON.parse(JSON.stringify(s)), JSON.parse(JSON.stringify(own)), `${b.id} ${JSON.stringify(span)}`);
      assert.equal(s.__unfit, undefined, b.id);
    }
  }
  assert.deepEqual(C.galleryFor(S51).filter((v) => v.state === "off" && !C.baseById(v.id).noScreen).map((v) => v.id), [], "every base plays on Survivor 51");
});

test("a team you play from each week starts with replacements on, whatever decides it: Head to head, Team battle, Race and Twist as Fantasy has them", () => {
  // (A replayed season, 2026-12-22: with them off, one of three people had nobody left to play by Episode 8 in each of the four.)
  const on = C.baseById("fantasy").spec.extras.waivers;
  assert.equal(on.replace, "always");
  for (const id of ["h2h", "teams", "race", "twist"]) {
    assert.deepEqual(C.baseById(id).spec.extras?.waivers, on, id);
    // On every show, and still a kind it can start.
    for (const [show, pg] of [["Survivor", S51], ...OTHERS]) assert.equal(plays(id, pg).extras.waivers.replace, "always", `${id} on ${show}`);
  }
});

test("Survivor 51 as Start a game read it: the merge, immunity, idols and the bases' own card lists, never the season's stand-ins", () => {
  for (const b of C.BASES.filter((x) => x.spec)) {
    const s = C.baseSpec(b, { from: S51_READ.from, to: null }, S51_READ);
    const own = C.expand(b.spec);
    assert.equal(s.__unfit, undefined, b.id);
    // Each question the base's own: its words and its moment (a base that leaves its moment open picks it on its screen).
    if (!b.moment) for (const q of s.ask || []) assert.deepEqual([q.ask, q.settle && q.settle.moment], [own.ask.find((x) => x.id === q.id).ask, own.ask.find((x) => x.id === q.id).settle.moment], `${b.id} ${q.id}`);
    // A card draws from the base's own list, held to the moments this season's research answers.
    if (s.card) assert.ok(s.card.of.every((id) => own.card.of.includes(id)) && s.card.each === own.card.each, b.id);
    if (Array.isArray(s.stages)) assert.deepEqual(s.stages.map((x) => x.name), own.stages.map((x) => x.name), b.id);
  }
  assert.deepEqual(gameOf("lives", S51_READ).score.buyback.before, { phase: "merged" });
  assert.deepEqual(gameOf("halves", S51_READ).stages[1].game.span.from, { phase: "merged" });
  assert.deepEqual(gameOf("parlay", S51_READ).ask.map((q) => q.ask), ["Who goes home?", "Who wins immunity?"]);
});

test("Over / under: the season's biggest moment, counted over the game, in the moment's own words", () => {
  for (const [name, pg] of OTHERS) {
    const s = plays("overunder", pg);
    const [q] = s.ask;
    const m = biggest(pg)[0];
    assert.equal(q.settle.moment, m.id, name);
    assert.equal(q.ask, `${m.label}: over or under 6.5 times?`, name);
    assert.deepEqual([q.answer, q.line, q.settle.take, q.points], ["overUnder", 6.5, "count", 2], `${name}: the base's own question, on the season's moment`);
  }
  // What it chose: a perfect judges' score, an advantage at the Mission, the Elimination, Head of Household.
  assert.deepEqual(OTHERS.map(([, pg]) => gameOf("overunder", pg).ask[0].settle.moment), ["perfectScore", "wonPower", "eliminationWin", "headOfHouseholdCompetitionWon"]);
});

test("Parlay keeps both legs: who goes home, and who does the season's biggest moment, triple when both are right", () => {
  for (const [name, pg] of OTHERS) {
    const s = plays("parlay", pg);
    assert.deepEqual(s.score.parlays, [{ of: ["out", "imm"], times: 3 }], name);
    const imm = s.ask.find((q) => q.id === "imm");
    assert.equal(imm.settle.moment, biggest(pg)[0].id, name);
    assert.equal(imm.ask, whoAsks(labelOf(pg, imm.settle.moment)), name);
    assert.deepEqual([imm.answer, imm.settle.take, imm.asked], ["person", "who", "each"], name);
  }
  // On Survivor this rule is the base's own choice: its biggest moment is Individual Immunity.
  assert.equal(biggest(S51)[0].id, "individualImmunity");
});

test("The Prediction sheet and the Betting pool still ask three things each episode, a ticket of all three: who wins what's on every episode, then whether the season's biggest of the rest happens, never one twice", () => {
  for (const [name, pg] of OTHERS) {
    const every = new Set(pg.ctx.moments.filter((m) => m.each).map((m) => m.id));
    const first = biggest(pg).find((m) => every.has(m.id) && /^(won|first|earned the highest)\b/i.test(m.label)) ?? biggest(pg)[0];
    const second = biggest(pg).find((m) => m.id !== first.id && !every.has(m.id)) ?? biggest(pg).find((m) => m.id !== first.id);
    const sheet = plays("sheet", pg);
    // A show with two ways to send someone home asks them apart (docs/PLAN-at-risk.md), and its last moment makes room.
    if (pg.ways.length) {
      assert.deepEqual(sheet.ask.map((q) => q.ask), ["Who's murdered?", "Who's banished?", whoAsks(first.label)], name);
    } else {
      assert.deepEqual(sheet.ask.map((q) => q.id), ["boot", "imm", "idol"], name);
      assert.deepEqual(sheet.ask.slice(1).map((q) => [q.settle.moment, q.ask]), [[first.id, whoAsks(first.label)], [second.id, happens(second.label)]], name);
    }
    const bank = plays("bank", pg);
    assert.deepEqual(bank.ask.map((q) => q.id), ["boot", "imm", "idol", "ticket"], name);
    assert.deepEqual(bank.ask.find((q) => q.id === "ticket").settle.of, ["boot", "imm", "idol"], `${name}: the ticket's three legs`);
  }
  // Tied on points, the rulebook's order: The Traitors' advantage at the Mission (4) before being saved by a shield (4).
  assert.deepEqual(gameOf("bank", TRAITORS).ask.slice(1, 3).map((q) => q.settle.moment), ["wonPower", "shieldSavedThem"]);
});

test("Objectives, Prop bets and Rotating host draw their cards from the season's own moments, as many as the base names", () => {
  for (const [name, pg] of OTHERS) {
    const ids = pg.moments.map((m) => m.id);
    // Objectives: goals worth points, never a penalty (the engine's own rule for an objective); five a week, or all there are.
    const goals = plays("objectives", pg).card;
    const scoring = pg.moments.filter((m) => worth(m) > 0).map((m) => m.id);
    assert.deepEqual(goals.of, scoring.slice(0, 10), name);
    assert.equal(goals.each, Math.min(5, goals.of.length), name);
    for (const [id, named, each] of [["props", 8, 4], ["host", 9, 3]]) {
      // (Rotating host's own is fitted the same; it isn't offered until its host has a screen: no-screen.js.)
      const card = (id === "host" ? gameOf(id, pg) : plays(id, pg)).card;
      assert.deepEqual(card.of, ids.slice(0, named), `${id} on ${name}: the rulebook's order`);
      assert.equal(card.each, Math.min(each, card.of.length), `${id} on ${name}`);
    }
  }
  assert.deepEqual(gameOf("objectives", DWTS).card, { from: "moments", each: 4, of: ["judgesScoringPerPoint", "perfectScore", "highestScore", "viewersVotingSaved"] }, "four goals worth points on Dancing with the Stars: all four each week");
});

test("Last one standing's buyback ends at the season's own stage, else at the game's middle, else any time (the engine's default)", () => {
  assert.deepEqual(plays("lives", BB).score.buyback, { times: 1, before: { phase: "juryPhase" } }, "Big Brother: before its jury phase");
  assert.deepEqual(plays("lives", CHALLENGE_14).score.buyback, { times: 1, before: { episode: 8 } }, "14 episodes: out in Episodes 1 to 7");
  assert.deepEqual(plays("lives", CHALLENGE_5_OF_12).score.buyback, { times: 1, before: { episode: 9 } }, "Episodes 5 to 12: out in 5 to 8");
  for (const [name, pg] of OTHERS.slice(0, 3)) {
    assert.deepEqual(plays("lives", pg).score.buyback, { times: 1, before: null }, `${name}: no stage to come, its length unknown`);
    assert.match(C.check(gameOf("lives", pg), pg).sentence, /One buyback\. /, name);
  }
  assert.match(C.check(gameOf("lives", CHALLENGE_14), CHALLENGE_14).sentence, /One buyback before Episode 8\./);
});

test("Two halves split at the season's own stage, or at the middle when its length is known; else it stays off and says why", () => {
  const bb = plays("halves", BB);
  assert.deepEqual(bb.stages.map((x) => [x.name, x.game.span.from]), [["Before Jury Phase", 1], ["Jury Phase", { phase: "juryPhase" }]]);
  assert.deepEqual(bb.overall, { by: "wins" }, "most halves won still wins");
  const halves = plays("halves", CHALLENGE_14);
  assert.deepEqual(halves.stages.map((x) => [x.name, x.game.span.from]), [["First half", 1], ["Second half", 8]]);
  assert.match(C.check(halves, CHALLENGE_14).sentence, /First half, an Outlast: everyone drafts 3, Episodes 1–7\..*then Second half, an Outlast: everyone drafts 3, Episode 8 to the finale/);
  assert.deepEqual(plays("halves", CHALLENGE_5_OF_12).stages.map((x) => x.game.span.from), [5, 9]);
  for (const [name, pg] of OTHERS.slice(0, 3)) {
    const v = verdict("halves", pg);
    assert.deepEqual([v.state, v.why], ["off", "This season has no stage still to come, and its length isn't known yet, so there's nowhere to split it"], name);
  }
});

test("A card whose mechanism the show doesn't have stays off with its own reason", () => {
  const off = (id, pg, why) => assert.deepEqual([verdict(id, pg).state, verdict(id, pg).why], ["off", why], `${id} on ${pg.show}`);
  for (const pg of [DWTS, TRAITORS]) off("spread", pg, "Nobody on the show is in a group (a tribe, a team): there's nothing to spread across");
  for (const pg of [DWTS, TRAITORS, CHALLENGE]) off("split", pg, "A jury vote split needs a finale a jury decides");
  for (const pg of [DWTS, CHALLENGE]) {
    off("bounty", pg, "Nobody on this show is voted out by the others, so there's no vote for a bounty");
  }
  // Big Brother has a jury and votes: those cards play there.
  for (const id of ["split", "bounty"]) plays(id, BB);
  // A talk show nobody leaves: the reason is that, not the moment its questions lack.
  for (const id of ["sheet", "bank", "props", "parlay"]) off(id, SNL, "The show's results don't say who goes home or wins");
});

test("A moment someone chose is never swapped: one the season doesn't track stays, for our check to refuse and Describe to offer adding", () => {
  const cried = C.baseSpec(C.baseById("most"), { from: 1, to: null }, DWTS, "cried");
  assert.deepEqual([cried.ask[0].ask, cried.ask[0].settle.moment], ["Who cries the most?", "cried"]);
  assert.deepEqual(C.check(cried, DWTS).problems[0], '"cried" isn\'t one of the show\'s moments');
  const chosen = C.baseSpec(C.baseById("most"), { from: 1, to: null }, DWTS, "highestScore");
  assert.equal(chosen.ask[0].settle.moment, "highestScore");
  assert.match(chosen.ask[0].ask, /^Who does it most: .+\?$/, "asked about what settles it, never about crying");
  assert.ok(C.check(chosen, DWTS).ok);
});

test("A moment only the couch can say is left out of a team game's points, never the reason there's no team game (The Traitors 5)", () => {
  const couch = [{ id: "pickedFirst", label: "Picked first for a Mission team", defaultPoints: 1, answeredBy: "league" }, { id: "pickedLast", label: "Picked last for a Mission team", defaultPoints: { exclusive: -0.5, shared: -0.5 }, answeredBy: "league" }];
  const ctx = T.ctxOf({ show: "The Traitors (US)", season: 5, rulebook: "traitors" });
  const pg = C.pageFacts({ ...ctx, moments: [...ctx.moments, ...couch] }, { show: "The Traitors" });
  for (const id of ["fantasy", "h2h", "bestball", "cap", "market", "guillotine", "picks", "race", "twist"]) {
    // (Not an auction: none is offered until there's a room to bid in, auction-off.test.js.)
    const s = plays(id, pg);
    assert.deepEqual([s.score.points.pickedFirst, s.score.points.pickedLast], [0, 0], id);
    assert.deepEqual(C.leftOut(s, pg).map((m) => m.label), couch.map((m) => m.label), id);
    assert.equal(verdict(id, pg).state, verdict(id, TRAITORS).state, id);
  }
  // The rest of the show's points are untouched, and a game that scores by lasting leaves nothing out.
  assert.deepEqual(gameOf("fantasy", pg).score.points, { ...(gameOf("fantasy", TRAITORS).score.points ?? {}), pickedFirst: 0, pickedLast: 0 });
  assert.deepEqual(C.leftOut(plays("outlast", pg), pg), []);
  // Changing how it scores and back, or what's shared, leaves them out again.
  const there = C.setControl(C.setControl(gameOf("fantasy", pg), "what", "by", "place", pg), "what", "by", "moments", pg);
  assert.deepEqual([there.score.points.pickedFirst, C.check(there, pg).ok], [0, true]);
  // Nothing on Survivor or a show with no such moment: the game is the base's own.
  assert.deepEqual(C.leftOut(gameOf("fantasy", TRAITORS), TRAITORS), []);
  // Every moment the couch's word: there'd be nothing to play for, so it stays off and says why.
  const none = C.pageFacts({ ...ctx, moments: couch }, { show: "The Traitors" });
  assert.deepEqual([verdict("fantasy", none).state, /couch's word/.test(verdict("fantasy", none).why)], ["off", true]);
});

test("A season whose research answers no moment: the cards that need one say so in its terms", () => {
  assert.equal(SNL.moments.length, 0);
  assert.deepEqual([verdict("overunder", SNL).state, verdict("overunder", SNL).why], ["off", "This season's research answers no moment to ask it about"]);
  for (const id of ["objectives"]) assert.deepEqual([verdict(id, SNL).state, verdict(id, SNL).why], ["off", "A card needs two or more moments this season's research answers to draw from"], id);
});
