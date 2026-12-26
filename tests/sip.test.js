// Take a sip's rules (src/lib/game/sip; docs/PLAN-show-calls.md, "Take a sip"): what a card may say, what's a show's own and never given away, a night that comes to ten sips at the most,
// who shares, somebody coming halfway, words somebody wrote, and two taps as one. No database. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the engine */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const D = jiti("../src/lib/game/sip/deal.ts");
const O = jiti("../src/lib/game/sip/own.ts");
const { LISTS, WITH } = jiti("../src/lib/game/sip/lists.ts");
const { BUILT_IN_BLOCKS } = require("../src/lib/game/formats/blocks/index.js");
const { libraryRulebook, LIBRARY } = require("../src/lib/game/formats/library/index.js");

const blocksOf = (b) => (b && b.blocks) || b;
const SURVIVOR = blocksOf(BUILT_IN_BLOCKS.survivor);
const TRAITORS = blocksOf(BUILT_IN_BLOCKS.traitors);
const CHALLENGE = blocksOf(BUILT_IN_BLOCKS.challenge);
const crew = (n) => Array.from({ length: n }, (_, i) => `p${i + 1}`);
const SEEDS = Array.from({ length: 120 }, (_, i) => `seed-${i}`);
const KINDS = Object.keys(LISTS);
const live = (cards) => cards.filter((c) => !c.off);

// ---------- the lists ----------

test("every kind has twenty or more, each once to eight times, short enough to read at a glance, and none twice", () => {
  for (const k of KINDS) {
    assert.ok(LISTS[k].length >= 20, `${k}: ${LISTS[k].length}`);
    assert.equal(new Set(LISTS[k].map(([w]) => w)).size, LISTS[k].length, k);
  }
  for (const [w, n] of [...Object.values(LISTS), ...Object.values(WITH)].flat()) {
    assert.ok(Number.isInteger(n) && n >= 1 && n <= 8, `${w}: ${n}`);
    assert.ok(w.length <= D.WORDS_MOST, w);
    assert.ok(!/'|"/.test(w), `${w}: set as it's printed`);
  }
});
test("no card says anything about a glass, or a body, and none dares anybody", () => {
  const body = /\b(fat|thin|ugly|old|bald|weight|skin|teeth|accent|gay|black|white|asian|god)\b/i;
  for (const [w] of [...Object.values(LISTS), ...Object.values(WITH)].flat()) {
    assert.ok(!O.NEVER.test(w), w);
    assert.ok(!body.test(w), w);
  }
});
test("every kind can be dealt: some come often enough to have one of your own, some seldom enough for everybody", () => {
  for (const k of KINDS) {
    assert.ok(LISTS[k].filter(([, n]) => n >= 2 && n <= 7).length >= 12, k);
    assert.ok(LISTS[k].filter(([, n]) => n <= 3).length >= 8, k);
  }
});

// ---------- which list ----------

test("what kind of show it is comes from its own rulebook, then its listing, never from its name", () => {
  const of = (id) => blocksOf(libraryRulebook(id));
  assert.equal(O.kindOfShow({ kind: "competition", blocks: SURVIVOR }), "competition");
  assert.equal(O.kindOfShow({ kind: "competition", type: "Reality", blocks: of("below-deck") }), "reality", "its rulebook knows better than its listing");
  assert.equal(O.kindOfShow({ kind: "series", blocks: of("scrubs") }), "story");
  assert.equal(O.kindOfShow({ kind: "talk", blocks: of("saturday-night-live") }), "talk");
  assert.equal(O.kindOfShow({ kind: "series", type: "Scripted" }), "story", "no rulebook yet");
  assert.equal(O.kindOfShow({ kind: "series", type: "Documentary" }), "reality");
  assert.equal(O.sportOfLeague("football/nfl"), "football");
  assert.equal(O.sportOfLeague("football/college-football"), "football");
  assert.equal(O.sportOfLeague("lacrosse/pll"), "sport");
  assert.equal(O.sportOfLeague("talk/anything"), "sport", "a league's never a kind of show");
});
test("a competition's votes, secrets, judges and teams bring cards of their own, only where it has them", () => {
  assert.deepEqual(O.hasOf(SURVIVOR), ["vote", "teams", "leaves"]);
  assert.deepEqual(O.hasOf(TRAITORS), ["secret", "leaves"]);
  assert.deepEqual(O.hasOf(null), []);
  const words = (has) => O.bankOf({ kind: "competition", has }).map((c) => c.words);
  assert.ok(words(["vote"]).includes("Somebody says “blindside”"));
  assert.ok(!words(["secret"]).includes("Somebody says “blindside”"));
  assert.ok(!words([]).some((w) => /judge/i.test(w)));
});
test("a half hour has fewer of each, and nothing's ever said to come more than eight times", () => {
  const n = (min) => Object.fromEntries(O.bankOf({ kind: "story", runtimeMin: min }).map((c) => [c.words, c.n]));
  assert.equal(n(45)["Somebody says “what?”"], 6);
  assert.equal(n(22)["Somebody says “what?”"], 3);
  assert.ok(Object.values(n(120)).every((x) => x >= 1 && x <= 8));
  assert.equal(O.bankOf({ kind: "football", runtimeMin: 22 }).find((c) => c.words === "A flag").n, 8, "a game's a game");
});

// ---------- a show's own ----------

const come = (xs) => Object.fromEntries(Object.entries(xs).map(([k, [n, i]]) => [k, { n, in: i }]));
test("a show's own moments are said as somebody would, with how often they've really come", () => {
  const own = O.ownCards(SURVIVOR, { episodes: 5, come: come({ advantagesGot: [5, 4], advantagesPlayed: [4, 3], tribalCouncilVotedWithMajority: [30, 5], immunityChallengeWon: [5, 5] }) });
  assert.deepEqual(own.map((c) => [c.words, c.n]), [["An idol turns up", 1], ["Somebody plays an idol", 1]]);
  assert.ok(own.every((c) => c.own && c.about === "advantages"), "never two about the same in one deal");
});
test("nothing's a show's own till it's been: none in the episodes before tonight, none at all before the second", () => {
  const all = come({ advantagesGot: [5, 4], journeysWent: [0, 0] });
  assert.ok(!O.ownCards(SURVIVOR, { episodes: 5, come: all }).some((c) => /journey/i.test(c.words)));
  assert.deepEqual(O.ownCards(SURVIVOR, { episodes: 0, come: all }), []);
  // Seldom, or all in one night: not something to wait for.
  assert.deepEqual(O.ownCards(SURVIVOR, { episodes: 9, come: come({ advantagesGot: [3, 3] }) }), []);
  assert.deepEqual(O.ownCards(SURVIVOR, { episodes: 9, come: come({ advantagesGot: [9, 1] }) }), []);
});
test("a season's own names for its moments are followed", () => {
  const own = O.ownCards(SURVIVOR, { episodes: 2, aliases: { advantagesGot: "idolFound" }, come: come({ idolFound: [4, 2] }) });
  assert.deepEqual(own.map((c) => [c.words, c.n]), [["An idol turns up", 2]]);
});
test("no role, no secret, no way out, no result and nothing about a glass is ever a card, whatever it's called", () => {
  const w = (l, o) => O.momentWords(l, o);
  assert.equal(w("As a Traitor, voted out a Faithful"), null);
  assert.equal(w("Learned of an idol privately"), null);
  assert.equal(w("Had an idol used against them"), null);
  assert.equal(w("Played a Shot in the Dark"), null);
  assert.equal(w("Got a Shield", { twist: true }), "A Shield turns up");
  assert.equal(w("Made a service or operational mistake"), "Somebody makes a service mistake");
  assert.equal(w("Had food sent back as raw or undercooked"), "Somebody has food sent back as raw");
  assert.equal(w("Nominated for the Arena"), "Somebody’s nominated for the Arena");
  assert.equal(w("Received praise from a charter guest"), "Somebody gets praise from a charter guest");
  assert.equal(w("The charter gratuity amount is revealed"), null);
  for (const b of [SURVIVOR, TRAITORS, CHALLENGE, ...Object.keys(LIBRARY ?? {}).map((id) => blocksOf(libraryRulebook(id)))]) {
    const every = new Proxy({}, { get: () => ({ n: 12, in: 6 }) });
    for (const c of O.ownCards(b, { episodes: 6, come: every })) {
      assert.ok(c.words.length <= O.LONGEST && !O.NEVER.test(c.words), c.words);
      assert.ok(/^(Somebody|An? )/.test(c.words), c.words);
      assert.ok(!/voted out|eliminated|banished|murdered|winner/i.test(c.words), c.words);
    }
  }
});

// ---------- the deal ----------

test("a night comes to ten sips at the most for anybody, on every kind of show, with one of you or twelve", () => {
  for (const kind of KINDS) for (const n of [1, 2, 3, 5, 6, 12]) for (const seed of SEEDS.slice(0, 40)) {
    const bank = O.bankOf({ kind, has: kind === "competition" ? ["vote", "judges", "teams", "leaves"] : [] });
    const cards = D.deal({ bank, people: crew(n), seed });
    for (const p of crew(n)) {
      const s = D.sipsOf(cards, p);
      assert.ok(s >= 3 && s <= D.SIPS, `${kind} ${n} ${seed}: ${s}`);
      assert.ok(D.cardOf(cards, p), "nobody's left out");
    }
    assert.equal(new Set(cards.map((c) => c.words)).size, cards.length);
    const about = cards.flatMap((c) => c.about ?? []);
    assert.equal(new Set(about).size, about.length, `${kind}: two about the same`);
    assert.ok(cards.filter((c) => /“/.test(c.words)).length <= Math.ceil(cards.length / 2), `${kind}: ${cards.map((c) => c.words).join(" / ")}`);
  }
});
test("up to five have a card each; more share, as evenly as they can, and it's five cards still", () => {
  const sizes = (n) => D.shares(crew(n)).map((x) => x.length);
  assert.deepEqual(sizes(1), [1]);
  assert.deepEqual(sizes(5), [1, 1, 1, 1, 1]);
  assert.deepEqual(sizes(6), [2, 1, 1, 1, 1]);
  assert.deepEqual(sizes(12), [3, 3, 2, 2, 2]);
  const cards = D.deal({ bank: O.bankOf({ kind: "talk" }), people: crew(12), seed: "x" });
  assert.equal(cards.length, 6);
  assert.equal(D.allOf(cards).who, "all");
});
test("alone it's one card and the one for everybody", () => {
  const cards = D.deal({ bank: O.bankOf({ kind: "story" }), people: ["me"], seed: "x" });
  assert.deepEqual(cards.map((c) => c.who), [["me"], "all"]);
});
test("a show's own go first: the one for everybody, and some of yours but never all", () => {
  const own = [["An idol turns up", 1, "a"], ["Somebody goes on a journey", 2, "b"], ["Somebody gives an idol away", 2, "c"], ["Somebody’s chosen", 3, "d"]].map(([words, n, about]) => ({ words, n, about, own: true }));
  const bank = O.bankOf({ kind: "competition", own });
  for (const seed of SEEDS) {
    const cards = D.deal({ bank, people: crew(3), seed });
    assert.ok(D.allOf(cards).own, "everybody's");
    assert.ok(cards.filter((c) => c.who !== "all" && c.own).length <= 2);
  }
});
test("Deal again puts out nothing that was just there, and comes back round once it's all been", () => {
  const bank = O.bankOf({ kind: "hockey" });
  let not = [];
  for (let round = 1; round < 12; round++) {
    const cards = D.deal({ bank, people: crew(3), seed: "g", round, not });
    assert.equal(cards.length, 4);
    if (round < 5) assert.ok(!cards.some((c) => not.includes(c.words)), `round ${round}`);
    not = [...new Set([...not, ...cards.map((c) => c.words)])];
  }
});
test("the same seed is the same deal, and another one isn't", () => {
  const go = (seed) => D.deal({ bank: O.bankOf({ kind: "reality" }), people: crew(3), seed }).map((c) => c.words).join();
  assert.equal(go("a"), go("a"));
  assert.ok(new Set(SEEDS.map(go)).size > SEEDS.length * 0.95);
});

// ---------- coming, going, and your own words ----------

const bank = O.bankOf({ kind: "competition", has: ["vote"] });
const start = (n, seed = "s") => ({ round: 1, cards: D.deal({ bank, people: crew(n), seed }) });
test("somebody who comes halfway has a card of their own while there's room, else shares the one fewest have; nobody else's changes", () => {
  for (const seed of SEEDS) {
    const d = start(2, seed);
    const cards = D.dealIn(d, "late", bank, seed);
    assert.deepEqual(cards.filter((c) => !c.who.includes("late")), d.cards);
    assert.ok(D.sipsOf(cards, "late") <= D.SIPS);
    assert.equal(new Set(cards.map((c) => c.id)).size, cards.length);
    assert.equal(new Set(cards.map((c) => c.words)).size, cards.length);
    assert.equal(cards.at(-1).who, "all", "everybody's stays last");
    assert.equal(D.dealIn({ round: 1, cards }, "late", bank, seed), cards, "once");
  }
  const six = D.dealIn(start(5), "p6", bank, "s");
  assert.equal(live(six).length, 6);
  assert.equal(live(six).filter((c) => c.who !== "all" && c.who.length === 2).length, 1);
});
test("sitting it out takes your card with you, but never one you share; coming back is a new one", () => {
  const d = start(3);
  const cards = D.dealOut(d.cards, "p2");
  assert.equal(D.cardOf(cards, "p2"), null);
  assert.equal(live(cards).length, 3);
  assert.ok(D.cardOf(D.dealIn({ round: 1, cards }, "p2", bank, "s"), "p2"));
  const six = start(6).cards;
  const pair = six.find((c) => c.who.length === 2);
  assert.deepEqual(D.dealOut(six, pair.who[0]).find((c) => c.id === pair.id).who, [pair.who[1]]);
});
/** The table with one card's words changed, as a phone sends it. */
const laid = (d, words, who, o) => D.put(d, live(d.cards).map((c) => ({ words: c.who === who || c.who.includes?.(who) ? words : c.words, who: c.who })), { by: "p2", at: null, bank, ...o });
test("words somebody wrote in the middle wait for whoever isn't there yet: till then it's the card it took the place of", () => {
  const d = start(3);
  const his = D.cardOf(d.cards, "p1");
  const next = laid(d, "She finds the idol", "p1", { at: 600_000 });
  const see = (cards, me, at, seen) => D.onTable(cards, { me, at, seen }).find((c) => c.who.includes("p1")).words;
  assert.equal(see(next.cards, "p3", 300_000), his.words);
  assert.equal(see(next.cards, "p3", null), his.words);
  assert.equal(see(next.cards, "p3", 600_000), "She finds the idol");
  assert.equal(see(next.cards, "p2", 0), "She finds the idol", "their own");
  assert.equal(see(next.cards, "p3", null, true), "She finds the idol", "seen it all before");
  assert.ok(D.known(next.cards, his.id), "a tap on the old one still counts");
  assert.equal(D.onTable(next.cards, { me: "p3", at: 0 }).length, 4);
  // Written before anybody's started, it's everybody's at once.
  assert.equal(see(laid(d, "Ours", "p1", { at: null }).cards, "p3", null), "Ours");
  // Written over by somebody who's behind.
  const twice = laid(next, "Another", "p1", { by: "p3", at: 60_000 });
  assert.equal(live(twice.cards).length, 4);
  assert.equal(see(twice.cards, "p2", 0), his.words, "never the one that gives it away");
});
test("a new deal in the middle takes the old cards off and keeps their count; put back, they're the same cards", () => {
  const d = start(3);
  const again = D.deal({ bank, people: crew(3), seed: "s", round: 2, not: d.cards.map((c) => c.words) });
  const next = D.put(d, again.map(({ words, who }) => ({ words, who })), { by: "p1", at: 5, bank });
  assert.deepEqual(live(next.cards).map((c) => c.words), again.map((c) => c.words));
  assert.ok(live(next.cards).every((c) => c.n && !c.by), "the bank's own say how often");
  assert.equal(next.cards.filter((c) => c.off).length, 4);
  const back = D.put(next, d.cards.map(({ words, who }) => ({ words, who })), { by: "p1", at: 9, bank });
  assert.deepEqual(live(back.cards).map((c) => c.id), d.cards.map((c) => c.id));
  assert.equal(new Set(back.cards.map((c) => c.id)).size, back.cards.length);
});
test("what can't be laid: no card for somebody, two for one, the same twice, too long, or too many sips", () => {
  const b = [{ words: "A flag", n: 8 }, { words: "A touchdown", n: 4 }, { words: "A sack", n: 2 }];
  const no = (...xs) => D.wontDo(xs.map(([words, who]) => ({ words, who })), b);
  assert.equal(no(["A flag", ["a"]], ["A sack", "all"]), null);
  assert.match(no(["A flag", ["a"]], ["A touchdown", "all"]), /sips/);
  assert.match(no(["A flag", ["a"]], ["Ours", "all"]), /sips/, "one that's written counts for three");
  assert.match(no(["A flag", ["a"]]), /everybody/);
  assert.match(no(["A sack", "all"]), /everybody/);
  assert.match(no(["A flag", ["a"]], ["Ours", ["a"]], ["A sack", "all"]), /each/);
  assert.match(no(["ours", ["a"]], ["Ours", "all"]), /already/);
  assert.match(no(["x".repeat(43), ["a"]], ["A sack", "all"]), /letters/);
  for (const kind of KINDS) assert.equal(D.wontDo(D.deal({ bank: O.bankOf({ kind }), people: crew(7), seed: kind }), O.bankOf({ kind })), null, kind);
});

// ---------- taps ----------

const tap = (who, at, wall, card = "1-1", sip = `${who}${at}`) => ({ card, who, at, wall, sip });
test("two people who see the same thing are one sip; a real second one, or another card, isn't", () => {
  const a = tap("p1", 100_000, 1_000_000);
  assert.equal(D.sipOf([a], { card: "1-1", who: "p2", at: 105_000, wall: 1_005_000 }), a.sip);
  assert.equal(D.sipOf([a], { card: "1-1", who: "p2", at: 120_000, wall: 1_020_000 }), null);
  assert.equal(D.sipOf([a], { card: "1-2", who: "p2", at: 101_000, wall: 1_001_000 }), null);
  // Behind on their own clock: the same second of it, ten minutes later.
  assert.equal(D.sipOf([a], { card: "1-1", who: "p2", at: 101_000, wall: 1_600_000 }), a.sip);
  // Two televisions twenty seconds apart: at once by the wall.
  assert.equal(D.sipOf([a], { card: "1-1", who: "p2", at: 80_000, wall: 1_002_000 }), a.sip);
  // Somebody going back to the start: not at once with anything.
  assert.equal(D.sipOf([a], { card: "1-1", who: "p2", at: 5_000, wall: 1_002_000 }), null);
});
test("one thumb down twice is one tap; the same person seeing it again is another", () => {
  const a = tap("p1", 100_000, 1_000_000);
  assert.equal(D.sipOf([a], { card: "1-1", who: "p1", at: 100_600, wall: 1_000_600 }), a.sip);
  assert.equal(D.sipOf([a], { card: "1-1", who: "p1", at: 103_000, wall: 1_003_000 }), null);
  // It came twice in six seconds, and each of you tapped both.
  const b = tap("p1", 104_000, 1_004_000);
  const c = { ...tap("p2", 101_000, 1_001_000), sip: a.sip };
  assert.equal(D.sipOf([a, b, c], { card: "1-1", who: "p2", at: 105_000, wall: 1_005_000 }), b.sip);
});
test("a sip's whoever saw it first; with their tap taken back it's still the other one's", () => {
  const a = tap("p1", 100_000, 1_000_000, "1-1", "x");
  const b = tap("p2", 102_000, 1_002_000, "1-1", "x");
  assert.deepEqual(D.sipsIn([b, a]), [{ id: "x", card: "1-1", at: 100_000, who: "p1" }]);
  assert.deepEqual(D.sipsIn([b]).map((s) => s.who), ["p2"]);
  assert.deepEqual(D.sipsIn([]), []);
});
test("the end is what the show did: words and counts, the most first, and nobody in it", () => {
  const d = start(3);
  const [c1, c2] = d.cards;
  const cards = D.deal({ bank, people: crew(3), seed: "s", round: 2 });
  const sips = D.sipsIn([tap("p1", 1, 1, c1.id), tap("p1", 50_000, 50_000, c2.id), tap("p2", 90_000, 90_000, c2.id), tap("p2", 1, 1, "gone")]);
  const end = D.tallied([...cards, ...d.cards.map((c) => ({ ...c, off: true }))], sips);
  assert.deepEqual(end, [{ words: c2.words, n: 2 }, { words: c1.words, n: 1 }]);
  assert.ok(!/p\d/.test(JSON.stringify(end)));
});

// ---------- words ----------

test("whose sip it is, and who saw it, in as few words as it takes", () => {
  const name = (id) => ({ mo: "Mo", rose: "Rose", sam: "Sam", bea: "Bea" })[id];
  assert.equal(D.takeIt(["mo"], "you", name), "Mo, take a sip");
  assert.equal(D.takeIt(["you"], "you", name), "Take a sip");
  assert.equal(D.takeIt(["mo", "you"], "you", name), "You and Mo, take a sip");
  assert.equal(D.takeIt(["mo", "rose", "you"], "you", name), "You, Mo and Rose, take a sip");
  assert.equal(D.takeIt(["mo", "rose", "sam", "bea"], "you", name), "Mo, Rose and 2 more, take a sip");
  assert.equal(D.takeIt("all", "you", name), "Everybody, take a sip");
  assert.equal(D.sawIt("Somebody says “come on in”", "Rose"), "Rose heard “come on in”");
  assert.equal(D.sawIt("A flag", "You"), "You saw it: A flag");
  assert.equal(D.often(1), "Once or so");
  assert.equal(D.often(4), "About 4 times");
});
