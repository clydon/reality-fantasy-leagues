// Take a sip's rules (src/lib/game/sip; docs/design-round/take-a-sip-list-spec.md): what a line may say, what's a show's own and never given away, a hundred lists of every kind, a line swapped, and a
// night that was dealt before it was a list made one. No database. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the engine */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const L = jiti("../src/lib/game/sip/list.ts");
const O = jiti("../src/lib/game/sip/own.ts");
const { LISTS, WITH } = jiti("../src/lib/game/sip/lists.ts");
const { BUILT_IN_BLOCKS } = require("../src/lib/game/formats/blocks/index.js");
const { libraryRulebook, LIBRARY } = require("../src/lib/game/formats/library/index.js");

const blocksOf = (b) => (b && b.blocks) || b;
const SURVIVOR = blocksOf(BUILT_IN_BLOCKS.survivor);
const TRAITORS = blocksOf(BUILT_IN_BLOCKS.traitors);
const CHALLENGE = blocksOf(BUILT_IN_BLOCKS.challenge);
const KINDS = Object.keys(LISTS);

// ---------- the lists ----------

test("every kind has twenty or more, each once to eight times, short enough to read at a glance, and none twice", () => {
  for (const k of KINDS) {
    assert.ok(LISTS[k].length >= 20, `${k}: ${LISTS[k].length}`);
    assert.equal(new Set(LISTS[k].map(([w]) => w)).size, LISTS[k].length, k);
  }
  for (const [w, n] of [...Object.values(LISTS), ...Object.values(WITH)].flat()) {
    assert.ok(Number.isInteger(n) && n >= 1 && n <= 8, `${w}: ${n}`);
    assert.ok(w.length <= O.LONGEST, w);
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
test("every kind has enough that come and enough that hardly do, in few enough letters for a line", () => {
  const fit = (k) => LISTS[k].filter(([w]) => L.short(w).length <= L.LINE_MOST);
  for (const k of KINDS) {
    assert.ok(fit(k).filter(([, n]) => n >= 2).length >= 12, k);
    assert.ok(fit(k).some(([, n]) => n >= 4), k);
  }
  for (const k of ["football", "basketball"]) assert.ok(fit(k).filter(([w, n]) => n === 1 && !/“/.test(w)).length >= 6, `${k}: one to finish on, and five others for it`);
  for (const k of ["competition", "reality", "story", "talk"]) assert.ok(fit(k).filter(([w, n]) => n === 1 && !/“/.test(w)).length >= 5, `${k}: a new list has another to finish on`);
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
  assert.ok(own.every((c) => c.own && c.about === "advantages"), "never two about the same on one list");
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

// ---------- a list ----------

const NIGHTS = [
  ...KINDS.flatMap((kind) => (["competition", "reality", "story", "talk"].includes(kind) ? [22, 45, 60, 90, 120] : [null]).map((runtimeMin) => [`${kind} ${runtimeMin ?? ""}`, O.bankOf({ kind, runtimeMin })])),
  ["votes", O.bankOf({ kind: "competition", runtimeMin: 90, has: O.hasOf(SURVIVOR), own: O.ownCards(SURVIVOR, { episodes: 7, come: come({ advantagesGot: [7, 5], advantagesPlayed: [5, 4] }) }) })],
  ["secrets", O.bankOf({ kind: "competition", runtimeMin: 60, has: O.hasOf(TRAITORS) })],
  ["judges", O.bankOf({ kind: "competition", runtimeMin: 120, has: ["judges", "leaves"] })],
];
const each = (f) => {
  for (const [at, bank] of NIGHTS) for (let i = 0; i < 100; i++) f(bank, L.listOf(bank, { seed: `${i}` }), `${at} ${i}`, `${i}`);
};
const of = (bank, words) => bank.find((c) => L.short(c.words) === words);

test("a hundred lists of every kind: six and one to finish on, each on one line, nothing twice, never two about the same, two to listen for at most", () =>
  each((bank, l, at) => {
    assert.equal(l.length, L.USUAL + 1, at);
    assert.deepEqual(l.map((x) => !!x.rare), [false, false, false, false, false, false, true], at);
    assert.equal(new Set(l.map((x) => x.words.toLowerCase())).size, l.length, at);
    for (const x of l) assert.ok(x.words.length <= L.LINE_MOST, `${at} ${x.words}`);
    const about = l.map((x) => of(bank, x.words).about).filter(Boolean);
    assert.equal(new Set(about).size, about.length, `${at}: ${l.map((x) => x.words)}`);
    assert.ok(l.slice(0, 6).filter((x) => /“/.test(x.words)).length <= 2, at);
  }));
test("what comes the most is at the top, and the one at the foot comes the least", () =>
  each((bank, l, at) => {
    const n = l.map((x) => of(bank, x.words).n);
    for (let i = 1; i < n.length; i++) assert.ok(n[i - 1] >= n[i], `${at} ${n}`);
    assert.ok(n[5] > n[6], `${at} ${n}`);
  }));
test("nobody's named or pointed at, and no number's on it", () =>
  each((bank, l, at) => {
    for (const { words } of l) {
      assert.ok(!/\d/.test(words) && !O.NEVER.test(words), `${at} ${words}`);
      assert.ok(!/\b(your|him|her|he|she)\b/i.test(words.replace(/“[^”]*”/g, "")), `${at} ${words}`);
      // (A capital past the first letter is somebody's name, or something somebody says; not TV.)
      assert.ok(!/ [A-Z][a-z]/.test(words.replace(/“[^”]*”/g, "")), `${at} ${words}`);
    }
  }));
test("the same seed is the same list; another has little that was just there, where there's enough", () =>
  each((bank, l, at, seed) => {
    assert.deepEqual(L.listOf(bank, { seed }), l, at);
    const had = l.map((x) => x.words);
    const next = L.listOf(bank, { seed: `${seed}b`, not: had }).map((x) => x.words);
    assert.ok(next[6] !== had[6], `${at}: ${next[6]}`);
    // (A half hour's fewer things come more than once.)
    assert.ok(next.filter((w) => had.includes(w)).length <= (/ 22 /.test(at) ? 4 : 3), `${at}: ${had} / ${next}`);
  }));

// ---------- one line another ----------

test("what a line can be swapped for: five, none on the list already, the seldomest for the one to finish on, each on one line", () =>
  each((bank, l, at) => {
    for (const x of l) {
      const o = L.others(bank, l, x, "s");
      assert.equal(o.length, 5, `${at} ${x.words}: ${o}`);
      assert.ok(!o.some((w) => l.some((y) => y.words === w)) && new Set(o).size === o.length, at);
      assert.ok(o.every((w) => w.length <= L.LINE_MOST && !(x.rare && /“/.test(w))), `${at} ${x.words}: ${o}`);
    }
  }));
test("a line's another's in its place, and a rare one's still the one to finish on", () => {
  const l = L.listOf(O.bankOf({ kind: "football" }), { seed: "1" });
  const to = L.swapped(l, l[2].words, L.typedAs("  The   dog barks "));
  assert.deepEqual(to, l.map((x, i) => (i === 2 ? { words: "The dog barks" } : x)));
  assert.deepEqual(L.swapped(l, l[6].words, "It snows").at(-1), { words: "It snows", rare: true });
  assert.equal(L.swapped(l, "Not on it", "It snows"), null, "somebody changed it first");
  for (const no of ["", "x".repeat(27), l[0].words, l[0].words.toUpperCase()]) assert.equal(typeof L.swapped(l, l[2].words, no), "string", no);
});

// ---------- a night from before it was a list ----------

test("a night that was dealt is a list: what was out is on it, what somebody wrote is kept, and it's filled up to six and one", () => {
  const bank = O.bankOf({ kind: "football" });
  const cards = [
    { id: "1-1", words: "A flag", n: 8, who: ["a"] },
    { id: "1-2", words: "Dad yells at the TV", n: null, who: ["b"] },
    { id: "1-3", words: "A punt", n: 7, who: ["c"], off: true },
    { id: "1-4", words: "Somebody says “in this league”", n: 2, who: ["c"] },
    { id: "1-5", words: "A kick misses", n: 1, who: "all" },
  ];
  for (let i = 0; i < 100; i++) {
    const l = L.fromDeal(cards, bank, `${i}`);
    const words = l.map((x) => x.words);
    assert.equal(l.length, 7, `${words}`);
    assert.equal(new Set(words).size, 7);
    for (const w of ["A flag", "Dad yells at the TV", "“In this league”"]) assert.ok(words.includes(w), `${i}: ${w}: ${words}`);
    assert.deepEqual(l.at(-1), { words: "A kick misses", rare: true });
    assert.ok(!words.includes("A field goal"), "never two about the same");
  }
  assert.equal(L.fromDeal([], bank, "x").length, 7, "nothing out: a list all the same");
  // Words of somebody's own that were longer than a line is now: theirs all the same (the letters make room).
  const long = "Somebody says something about the weather";
  assert.ok(L.fromDeal([{ words: long, n: null, who: "all" }], bank, "x").some((x) => x.words === long));
});
