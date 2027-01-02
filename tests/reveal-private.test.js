/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// The reveal tells you everybody's night, and nobody's who hasn't had it (docs/design-round/reveal-and-bets-spec.md, "Somebody who hasn't watched yet"): who they had, what they said and what
// they put on it never leave the server before they've watched that episode themselves. Somebody can copy an answer that's still open. Held for every kind of game Start a game has, by asking for
// the whole of ann's reveal of an episode twice over: once as it was, and once with the two who haven't watched having done something else that night. Not a word of it may be different.
// bo has watched it too (his night is there to see), cy is an episode behind, di three. A kind that's new to the gallery is in it by being there. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@db": path.join(__dirname, "..", "db"), "@": path.join(__dirname, "..", "src") } });
const C = require("../src/lib/game/start-gallery/index.js");
const { world, standIn, SEASON } = require("./fixtures/couch-night.js");
const { pool } = jiti("../src/lib/server/db.ts");
const { revealSeason } = jiti("../src/lib/server/season-episodes.ts");
const { contextOf } = jiti("../src/lib/game/question-choices.ts");
const { cardOf } = jiti("../src/lib/game/reveal-cards.ts");
const { BUILT_IN_BLOCKS } = require("../src/lib/game/formats/blocks/index.js");
const ctx = contextOf(BUILT_IN_BLOCKS.survivor);

/** The episode looked at, where a game's over sooner than the sixth. */
const NIGHT = { guillotine: 2, coop: 1, winners: 1, "films-hat": 1 };
const GAMES = C.BASES.filter((b) => b.spec);
const LATE = ["cy", "di"];
/** Where the night is everybody's: what somebody who hasn't watched did can be the heart it saved, or what most of you said. That much is told, and never whose it was or what. */
const EVERYBODYS = new Set(["coop", "majority"]);
/** Where a name may stand: whoever's in the game, with what they'd got to. */
const LISTED = /^(slides\.\d+\.table|table)\.rows\.\d+\.(playerId|userId|name)$|^cards\.\d+\.people\.\d+\.(id|face|name)$|\.duel\.(seats|match|week|rows)\./;
/** Every place somebody's named. */
const named = (v, who, at = "") =>
  typeof v === "string" ? (new RegExp(`(^|\\W)(u-)?${who}(\\W|$)`).test(v) ? [at.slice(1)] : []) : v && typeof v === "object" ? Object.entries(v).flatMap(([k, x]) => named(x, who, `${at}.${k}`)) : [];

/** ann's reveal of episode n: `other(seat, episode)` says whose moves are somebody else's that time. */
async function reveal(base, n, { other = () => false, marks = { ann: n, bo: n, cy: n - 1, di: Math.max(0, n - 3) } } = {}) {
  const w = world(base, { ctx, through: n, salt: (seat, e) => (other(seat, e) ? `another ${seat}${e}` : `${seat}${e}`) });
  standIn(pool, { ...w, marks });
  const r = await revealSeason({ id: "u-ann", name: "ann" }, SEASON, null, n, { replay: true });
  assert.ok(r.cards, `${base.id}: a card`);
  // (What each time it's asked for makes anew.)
  return { r, w: JSON.stringify([w.rows, w.calls, w.cards, w.state.episodes.map((e) => [e.lineups, e.picks])]), text: JSON.stringify(r, (k, v) => (k === "finalAt" || k === "airAt" ? undefined : v)).replace(/"[a-z]+_[a-z0-9]{6,8}"/g, '"id"') };
}

for (const base of GAMES) {
  const n = NIGHT[base.id] ?? 6;
  test(`${base.name}: nothing of anybody's night who hasn't watched it, and nothing of a later one`, async () => {
    const was = await reveal(base, n);
    // cy and di since where they've got to, and everybody on the next one.
    const now = await reveal(base, n, { other: (seat, e) => e > n || (seat === "cy" && e >= n) || (seat === "di" && e > Math.max(0, n - 3)) });
    if (!EVERYBODYS.has(base.id)) assert.equal(now.text, was.text, base.id);
    for (const l of LATE) assert.deepEqual(named(now.r, l).filter((at) => !LISTED.test(at)), [], `${base.id}: ${l} is in the list of who's in it, and nowhere else`);
    // (And it's theirs to hide: with everybody past it, the same change is there to see.)
    const all = Object.fromEntries(["ann", "bo", "cy", "di"].map((p) => [p, n])), changed = (seat, e) => seat !== "ann" && e === n;
    const [open, other] = [await reveal(base, n, { marks: all }), await reveal(base, n, { marks: all, other: changed })];
    if (open.w !== other.w) assert.notEqual(other.text, open.text, `${base.id}: nobody's night is in it at all`);
    for (const f of was.r.cards) {
      for (const p of f.people) {
        assert.equal(!!p.late, LATE.includes(p.name), `${base.id}: ${p.name}`);
        if (p.late) assert.deepEqual(Object.keys(p).filter((k) => !["id", "face", "name", "total", "before", "place", "was", "late", "said"].includes(k)), [], `${base.id}: ${p.name} has only where they've got to`);
      }
      const card = cardOf(f, { episode: `Episode ${n}` });
      // (Nobody guesses at what they're dealt.)
      if (base.id === "films-hat") assert.ok(!/right|guess/i.test([card.headline, card.line, ...card.cols.map((c) => c.says)].join()), `films-hat: ${card.headline}`);
      for (const c of card.cols) if (LATE.includes(c.who.name)) assert.deepEqual([c.slices, c.none, c.cells, c.bets, c.ranks, c.lines, c.top], [[], "Hasn’t watched yet", undefined, undefined, undefined, undefined, undefined], base.id);
    }
  });
}
