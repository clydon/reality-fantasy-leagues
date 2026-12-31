// The Scoring page's sums (src/lib/game/scoring-page.ts; docs/design-round/scoring-spec.md, "The receipt has to add up to the engine's
// number"): over every shape the engine plays scored by moments (tests/fixtures/scoring-shapes.js: a captain, a double night, both, best
// ball, group slots by the sum and the mean, a hit counted once, a multiplier on how somebody joined, the top scorer's twist), as each
// seat at every mark, a receipt's lines come to each person's number, the people's to the engine's episode, and each odd line says why.
// Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, as node --test runs it */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const F = require("./fixtures/scoring-shapes.js");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { receiptsOf, receiptOf, scoringPage } = jiti("../src/lib/game/scoring-page.ts");
const { ordered } = jiti("../src/lib/game/scoring-words.ts");
const { pointGroups } = jiti("../src/lib/game/formats/rulebook-describe.js");
const { rulebookFor } = jiti("../src/lib/game/formats/blocks/index.js");
const { weeksOf } = jiti("../src/lib/game/game-view.ts");
const { pts, whyWords, noteWords, moreWords, folded } = jiti("../src/lib/game/scoring-words.ts");
const { buildDemoState } = jiti("../src/lib/game/demo-season-builder.ts");
const { S, G, T } = F.engine();

const shapes = F.shapes(G).filter(([, spec]) => G.fullSpec(spec).score.by === "moments");
const leagueOf = (name) => {
  const [, spec, own, o] = shapes.find(([n]) => n === name);
  return F.league(S, G, T, spec, own, o);
};
const sum = (xs) => S.roundPoints(xs.reduce((t, x) => t + x, 0));
const bookOf = (s) => {
  const f = S.formatOf(s);
  return rulebookFor(f.id, f.data);
};
const pageOf = (view, seat) => {
  const f = S.formatOf(view);
  const book = bookOf(view);
  return scoringPage(view, seat, pointGroups(book.blocks, { compiled: f.data, aliases: book.aliases, points: view.settings.eventPoints, ownership: view.settings.ownershipMode, seen: Infinity }), book);
};
const all = (name) => {
  const s = leagueOf(name);
  return s.players.flatMap((p) => receiptsOf(s, p.id, bookOf(s)));
};
const bookMoments = (s) => S.formatOf(s).events.filter((e) => !e.implied).map((e) => e.id);
const linesIn = (rs) => rs.flatMap((r) => [...r.people, ...r.groups].flatMap((x) => x.lines));

test("there are shapes of every kind to add up", () => {
  const names = shapes.map(([n]) => n);
  for (const n of ["lineup", "captain", "times", "captain-times", "best-ball", "group-slots", "group-slots-sum", "t-lineup", "t-best-ball-shared"]) assert.ok(names.includes(n), n);
  assert.ok(names.length > 25, `${names.length}`);
});

for (const [name] of shapes) {
  test(`${name}: every receipt comes to the engine's number, at every mark`, () => {
    const s = leagueOf(name);
    const alone = [];
    let told = 0;
    for (const mark of [0, 1, 2, 3, 4, 5, 6, 7, null]) {
      for (const p of s.players) {
        const view = S.GhostLogic.viewFor(s, p.id, mark);
        for (const r of receiptsOf(view, p.id, bookOf(view))) {
          const at = `${name} ${p.id}@${mark} episode ${r.ep}`;
          assert.ok(mark === null || r.ep <= mark, at);
          const ep = view.episodes.find((e) => e.number === r.ep);
          const want = S.ActiveRosterLogic.episodeScore(view, ep, p.id);
          assert.equal(sum([...r.people.filter((x) => !x.out).map((x) => x.total), ...r.groups.map((g) => g.total)]), S.roundPoints(want.total), at);
          assert.equal(sum([want.total, ...r.extras.map((x) => x.points)]), r.total, at);
          assert.equal(r.people.length, want.lines.length, at);
          for (const x of [...r.people, ...r.groups]) {
            if (!x.lines.length) {
              // Told alone: nothing that scores, or a group's average.
              if (x.total !== 0 && !x.mean) alone.push(at);
              continue;
            }
            told++;
            assert.equal(sum(x.lines.map((l) => l.points)), x.total, `${at} ${JSON.stringify(x)}`);
            for (const l of x.lines) assert.ok(l.id || l.why || l.who, `${at}: a line with nothing to say for itself`);
          }
        }
      }
    }
    assert.ok(told > 0, `${name}: something was told`);
    assert.deepEqual(alone.slice(0, 5), [], `${name}: totals told alone`);
  });
}

test("each odd line says why: a captain, a double night, both, the twist, how somebody joined, a hit counted once", () => {
  const has = (name, f) => assert.ok(linesIn(all(name)).some(f), name);
  has("captain", (l) => l.why?.k === "captain" && l.why.times === 2);
  has("times", (l) => l.why?.k === "night" && l.why.times === 1.5);
  has("captain-times", (l) => l.why?.k === "captain" && l.why.times === 3);
  has("captain-times", (l) => l.why?.k === "night" && l.why.times === 1.5);
  has("t-lineup", (l) => l.why?.k === "night" && l.why.name === "Double points");
  const joined = shapes.filter(([, spec]) => (G.multipliersOf(G.fullSpec(spec)) || []).some((f) => f.on === "joined")).map(([n]) => n);
  assert.ok(joined.length > 0);
  assert.ok(joined.some((n) => linesIn(all(n)).some((l) => l.why?.k === "joined")), joined.join(", "));
  const every = shapes.flatMap(([n]) => linesIn(all(n)));
  assert.ok(every.some((l) => l.note?.k === "twist"), "the twist on one moment");
  // A plain lineup's lines are its moments alone.
  assert.ok(linesIn(all("lineup")).every((l) => l.id && !l.why));
});

test("a hit counted once: for each of yours who did it, or once for you however many did", () => {
  const [, spec, own, o] = shapes.find(([n]) => n === "w-pick-hits");
  for (const hits of ["pick", "objective"]) {
    const s = F.league(S, G, T, { ...spec, score: { ...spec.score, hits } }, own, o);
    // One of a seat's picks does a thing that counts twice, and so does their other pick.
    const [p, ep, ids] = s.players.flatMap((x) => s.episodes.map((e) => [x, e, S.ActiveRosterLogic.episodeScore(s, e, x.id).lines.map((l) => l.castawayId)])).find(([, e, l]) => l.length > 1 && S.episodeHasResults(e));
    const type = bookMoments(s).find((id) => S.ActiveRosterLogic.pointsFor(s, id, ep.number) > 0);
    ep.scoringEvents = [ids[0], ids[0], ids[1]].map((castawayId, i) => ({ id: `twice${i}`, type, castawayId }));
    const r = receiptOf(s, ep, p.id, bookOf(s));
    assert.equal(sum(r.people.map((x) => x.total)), S.ActiveRosterLogic.episodeScore(s, ep, p.id).total);
    const line = (id) => r.people.find((x) => x.id === id).lines.find((l) => l.id === type);
    assert.deepEqual([line(ids[0]).points, line(ids[0]).n, line(ids[0]).note], [1, 2, { k: "once" }], hits);
    assert.deepEqual(line(ids[1]).note, hits === "pick" ? undefined : { k: "counted", by: ids[0] }, hits);
    assert.equal(line(ids[1]).points, hits === "pick" ? 1 : 0, hits);
  }
});

test("best ball: everyone's there, the ones who don't count said to be", () => {
  const rs = all("best-ball");
  assert.ok(rs.every((r) => r.best === 2 && r.people.filter((p) => !p.out).length <= 2));
  assert.ok(rs.some((r) => r.people.some((p) => p.out)));
});

test("a lineup's receipt is the number every other screen says, side bets and all", () => {
  for (const name of ["lineup", "captain", "best-ball", "times", "lineup-early"]) {
    const s = leagueOf(name);
    for (const p of s.players) {
      const said = new Map(weeksOf(s, p.id).map((w) => [w.episode, w.total]));
      for (const r of receiptsOf(s, p.id, bookOf(s))) if (said.has(r.ep)) assert.equal(r.total, said.get(r.ep), `${name} ${p.id} episode ${r.ep}`);
    }
  }
  assert.ok(all("lineup").some((r) => r.extras.some((x) => x.why.k === "bets")));
});

test("the page: what each is worth here, who's done it as far as you've seen, yours by episode", () => {
  const s = leagueOf("lineup");
  const at3 = pageOf(S.GhostLogic.viewFor(s, "ann", 3), "ann");
  assert.equal(at3.through, 3);
  assert.ok(at3.moments.some((m) => m.did.length));
  assert.ok(at3.moments.every((m) => m.did.every(([ep]) => ep <= 3)), "nothing past Episode 3");
  assert.deepEqual(at3.receipts.map((r) => r.ep), [1, 2, 3]);
  const whole = pageOf(S.GhostLogic.viewFor(s, "ann", null), "ann");
  assert.ok(whole.moments.some((m) => m.did.some(([ep]) => ep > 3)));
  for (const m of whole.moments) assert.equal(m.points, S.ActiveRosterLogic.pointsFor(s, m.id), m.id);
  // The last episode's own are apart: a finalist, the winner, a jury's vote.
  const ends = whole.moments.filter((m) => m.end).map((m) => m.id);
  assert.ok(ends.includes("finalist") && ends.includes("soleSurvivor") && ends.includes("juryVote"), ends.join(", "));
  assert.ok(!ends.includes("votedOut") && !ends.includes("individualImmunity"));
  // Somebody watching: the list, and nothing of anybody's.
  const watching = pageOf(S.GhostLogic.viewFor(s, null, 3), null);
  assert.deepEqual([watching.receipts, watching.yours], [[], {}]);
  assert.deepEqual(watching.moments.map((m) => m.id), at3.moments.map((m) => m.id));
});

test("a receipt by hand: the captain's own line, then what being captain added", () => {
  const s = leagueOf("captain");
  const p = s.players.find((x) => receiptsOf(s, x.id, bookOf(s)).some((r) => r.people.some((y) => y.lines.some((l) => l.why?.k === "captain"))));
  const r = receiptsOf(s, p.id, bookOf(s)).find((x) => x.people.some((y) => y.lines.some((l) => l.why?.k === "captain")));
  const again = receiptOf(s, s.episodes.find((e) => e.number === r.ep), p.id, bookOf(s));
  const cap = again.people.find((y) => y.lines.some((l) => l.why?.k === "captain"));
  const own = sum(cap.lines.filter((l) => l.id).map((l) => l.points));
  assert.equal(cap.lines.at(-1).why.k, "captain");
  assert.equal(cap.lines.at(-1).points, own);
  assert.equal(cap.total, own * 2);
});

test("a secret role viewers guess at: who did what would tell it isn't said while they're in, and its points are, under no name", () => {
  const D = require("../src/lib/game/state-logic.js");
  const data = {
    id: "test", showId: "traitors", showName: "Test", seasonName: "Test", episodeCount: 12, players: ["ann", "bo"].map((key) => ({ key, name: key, color: "#000" })),
    castaways: Array.from({ length: 16 }, (_, i) => ({ key: `k${i}`, name: `Player ${i}`, placement: 16 - i, exitEpisode: Math.min(i + 1, 12), exitMethod: i === 15 ? "Winner" : "Banished" })),
  };
  const s = D.migrateLeagueState(JSON.parse(JSON.stringify(buildDemoState(data, "active-roster", 5))));
  const ann = s.players[0].id;
  const five = s.episodes.find((e) => e.number === 5);
  const who = D.activeRosterLineupFor(s, five.id, ann).map((id) => D.getCastaway(s, id)).find((c) => c.status !== "eliminated");
  D.ActiveRosterLogic.addEvent(s, five.id, "turnedOnTraitor", who.id);
  D.ActiveRosterLogic.addEvent(s, five.id, "missionStandout", who.id);
  assert.notEqual(D.ActiveRosterLogic.pointsFor(s, "turnedOnTraitor"), 0);
  const look = (state) => {
    const f = D.formatOf(state);
    const book = rulebookFor(f.id, f.data);
    const page = scoringPage(state, ann, pointGroups(book.blocks, { compiled: f.data, aliases: book.aliases, points: state.settings.eventPoints, ownership: state.settings.ownershipMode, seen: Infinity }), book);
    return { did: (id) => page.moments.find((m) => m.id === id).did.some(([, ids]) => ids.includes(who.id)), mine: page.receipts.find((r) => r.ep === 5).people.find((p) => p.id === who.id) };
  };
  const engines = [D, jiti("../src/lib/game/state-logic.js")].filter((e, i, all) => all.indexOf(e) === i);
  assert.equal(look(s).did("turnedOnTraitor"), true, "the Traitors: viewers know who they are, so it's said");
  const { whileGuessed } = require("./fixtures/viewers-guess.js");
  const held = whileGuessed(engines, () => look(s));
  assert.equal(held.did("turnedOnTraitor"), false, "not in who's done it");
  assert.equal(held.did("missionStandout"), true, "what isn't secret is");
  assert.ok(!held.mine.lines.some((l) => l.id === "turnedOnTraitor"));
  assert.ok(held.mine.lines.some((l) => l.why?.k === "later" && l.points !== 0));
  assert.equal(sum(held.mine.lines.map((l) => l.points)), held.mine.total, "and the lines still come to the number");
  who.status = "eliminated";
  who.exitEpisodeId = five.id;
  const told = whileGuessed(engines, () => look(s));
  assert.ok(told.did("turnedOnTraitor") && told.mine.lines.some((l) => l.id === "turnedOnTraitor"), "told once they've left");
});

test("the words: halves as a person writes them, and why a line's there", () => {
  assert.deepEqual([3.5, -0.5, 0, 0.5, 2, -3, 2.6, 1.75].map((n) => pts(n)), ["+3½", "−½", "0", "+½", "+2", "−3", "+2.6", "+1.75"]);
  assert.deepEqual([5.5, 0, -1].map((n) => pts(n, false)), ["5½", "0", "−1"]);
  assert.equal(whyWords({ k: "captain", times: 2 }, "Episode"), "Captain, ×2");
  assert.equal(whyWords({ k: "night", times: 2 }, "Week"), "Double points this week");
  assert.equal(whyWords({ k: "night", times: 1.5 }, "Episode"), "Points ×1½ this episode");
  assert.equal(whyWords({ k: "night", times: 2, name: "Double points" }, "Episode"), "Double points this episode");
  assert.equal(whyWords({ k: "night", times: 2, name: "Idol frenzy" }, "Episode"), "Idol frenzy, ×2");
  assert.equal(whyWords({ k: "joined", times: 0.5, how: "replacement" }, "Episode"), "Picked up later, ×½");
  assert.equal(noteWords({ k: "counted", by: "c1" }, () => "Danny"), "Already counted for Danny");
  assert.equal(moreWords([0.5, 0.5, 0.5, 0.5]), "4 more, +½ each");
  assert.equal(moreWords([-0.5, -0.5]), "2 more, −½ each");
  assert.equal(moreWords([0.5, 0.25]), "2 more, less than 1 each");
});

test("the folds: everything worth 1 or more shows, the smallest wait together, a short list whole", () => {
  const of = (...ns) => ns.map((points) => ({ points }));
  const long = folded(of(4, 3, 2, 1, 1, 1, 1, 0.5, 0.5));
  assert.deepEqual([long.shown.length, long.small.length], [7, 2]);
  assert.deepEqual(folded(of(3, 1, 0.5, 0.5)).small, []);
  assert.deepEqual(folded(of(4, 3, 2, 1, 1, 1, 1, 0.5)).small, [], "never one alone");
  assert.equal(folded(of(-3, -2, -1, -0.5, -0.5, -0.5), 5).small.length, 3);
  assert.deepEqual(folded(of(0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5)).small, [], "nor everything there is");
});

test("the order: what pays most first, and within one worth what's happened most", () => {
  const m = (id, points, n) => ({ id, points, did: n ? [[1, Array.from({ length: n }, (_, i) => `c${i}`)]] : [] });
  assert.deepEqual(ordered([m("a", 1, 0), m("b", -2, 1), m("c", 1, 3), m("d", 4, 0), m("e", 1, 0)]).map((x) => x.id), ["d", "c", "a", "e", "b"]);
});

test("a moment recaps often leave out is marked, by its rulebook and nothing else", () => {
  const { blocks, aliases } = jiti("../src/lib/game/formats/blocks/survivor.blocks.js");
  const { compileRulebook } = jiti("../src/lib/game/formats/rulebook-compile.js");
  const own = structuredClone(blocks);
  own.customMoments.push({ id: "wentThroughABag", label: "Went through a bag", counted: "yesNo", answeredBy: "research", reliability: "patchy" });
  // One the couch answers has nothing to do with recaps; one of the couch's own that our AI looks for says so its own way.
  own.customMoments.push({ id: "criedAtCamp", label: "Cried at camp", counted: "yesNo", answeredBy: "league", reliability: "patchy" });
  const rareIn = (groups) => groups.flatMap((g) => g.items).filter((i) => i.rare).map((i) => i.id).sort();
  const compiled = compileRulebook(own, { aliases, id: "t" }).data;
  assert.deepEqual(rareIn(pointGroups(own, { compiled, aliases, seen: Infinity })), ["learnedOfAdvantage", "searchedAnotherPlayersBag", "wentThroughABag"]);
  assert.deepEqual(rareIn(pointGroups(own, { seen: Infinity })), ["learnedOfAdvantage", "searchedAnotherPlayersBag", "wentThroughABag"]);
  // It reaches the page beside the moment.
  const s = leagueOf("lineup");
  const page = pageOf(s, s.players[0].id);
  const rare = new Set(pointGroups(bookOf(s).blocks, { compiled: S.formatOf(s).data, aliases: bookOf(s).aliases, seen: Infinity }).flatMap((g) => g.items).filter((i) => i.rare).map((i) => i.id));
  assert.deepEqual(page.moments.filter((m) => m.rare).map((m) => m.id).sort(), [...rare].sort());
});
