// What a game pays for, at a glance on its settings (src/lib/game/points-glance.ts, src/lib/sports/points-glance.ts; docs/design-round/game-board-shape.md): three things and the one that
// costs, each in a word or two as a fan says it, at this game's own numbers, for any show there's a rulebook for and any sport. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, as node --test runs it */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { glanceName, momentPoints } = jiti("../src/lib/game/points-glance.ts");
const { statPoints, statTable } = jiti("../src/lib/sports/points-glance.ts");
const { fewOf, mostOf } = jiti("../src/lib/game/game-board.ts");
const { pointGroups } = require("../src/lib/game/formats/rulebook-describe.js");
const { momentsFor } = require("../src/lib/game/formats/rulebook-moments.js");
const SP = require("../src/lib/game/start-gallery/sports.js");
const shows = require("./fixtures/rulebook-samples.js");

/** What it pays when nobody's touched it (a moment that pays by who has them, by its first). */
const usual = (blocks) => {
  const at = new Map(momentsFor(blocks).map((m) => [m.id, m.defaultPoints]));
  return (id) => { const p = at.get(id); return typeof p === "number" ? p : Number(Object.values(p ?? {}).find((x) => typeof x === "number") ?? 0); };
};

test("any show's: three that pay and one that costs, no two the same, none too long for two short lines", () => {
  let scored = 0;
  for (const [id, blocks] of Object.entries(shows)) {
    const p = momentPoints(pointGroups(blocks), blocks, usual(blocks));
    if (!p) continue;
    scored++;
    const [few, most] = [fewOf(p), mostOf(p)];
    assert.ok(few.length >= 1 && few.length <= 4 && most.length >= few.length && most.length <= 6, `${id}: ${few.length} and ${most.length}`);
    for (const rows of [few, most]) assert.equal(rows.findIndex((r) => r.v < 0) < 0 ? 0 : rows.length - rows.filter((r) => r.v < 0).length - rows.findIndex((r) => r.v < 0), 0, `${id}: what it costs is last`);
    assert.ok(few.filter((r) => r.v < 0).length <= 1 && few.every((r) => most.some((x) => x.id === r.id)), `${id}: the block's few are among its sheet's`);
    for (const rows of [few, most]) assert.equal(new Set(rows.map((r) => r.says)).size, rows.length, `${id}: ${rows.map((r) => r.says)}`);
    assert.equal(p.all, p.things.filter((x) => x.v).length, id);
    for (const r of p.things) {
      assert.ok(r.says.length > 1 && r.says.length <= 18, `${id}: "${r.says}"`);
      assert.doesNotMatch(r.says, /\b(as|for|your|of|the|and|or|in|at|to|with)$/i, `${id}: "${r.says}" leads nowhere`);
      assert.match(r.n, /^[+−][\d.,½¼¾⅓⅔]+$/, `${id}: ${r.n}`);
    }
  }
  assert.ok(scored > 2, `${scored} of them score anything`);
});

test("a moment's name leans on where it happened", () => {
  const blocks = { segments: [{ id: "imm", name: "Immunity challenge" }, { id: "veto", name: "Power of Veto competition" }], twists: [] };
  const say = (short, segment) => glanceName({ label: short, short, from: { segment } }, blocks);
  assert.equal(say("Won", "imm"), "Immunity win");
  assert.equal(say("2nd", "imm"), "2nd at immunity");
  assert.equal(say("Won", "veto"), "Power of Veto win");
  assert.equal(say("Team won", "imm"), "Team win");
});

test("one the show has cost, in a game that doesn't: still there, at nothing, so the show's own can be tried", () => {
  const blocks = shows.belowDeck;
  const show = usual(blocks);
  const none = (id) => Math.max(0, show(id));
  const p = momentPoints(pointGroups(blocks), blocks, none, show);
  assert.ok(p.things.some((x) => x.v === 0 && x.show < 0) && fewOf(p).every((x) => x.v > 0));
});

test("nothing scores: nothing to say", () => {
  assert.equal(momentPoints(pointGroups(shows.belowDeck), shows.belowDeck, () => 0), null);
});

test("every sport's own points, at its game's own numbers", () => {
  let scored = 0;
  for (const family of SP.SPORT_FAMILIES) {
    const league = typeof family.core === "string" ? family.core : null;
    if (!league) continue;
    for (const b of SP.SPORT_BASES) {
      if (b.coming || !b.sports.includes(family.id)) continue;
      let s = null;
      try {
        s = SP.sportSpec(SP.sportBase(b.id, league) ?? SP.sportBase(b.id), league);
      } catch {
        s = null;
      }
      const p = s && statPoints(league, s.score);
      if (!p) continue;
      scored++;
      assert.ok(fewOf(p).length >= 1 && fewOf(p).length <= 4 && mostOf(p).length <= 6, `${league} ${b.id}`);
      for (const r of p.things) assert.ok(r.says && !/undefined|NaN/.test(`${r.says}${r.n}`) && r.says.split(" ").length <= 3, `${league} ${b.id}: ${r.n} ${r.says}`);
      // And the whole of it, read: every one of them by name.
      const table = statTable(league, s.score);
      assert.ok(table.every((r) => r.says && r.n), `${league} ${b.id}`);
    }
  }
  assert.ok(scored > 8, `${scored}`);
  // At this game's numbers, not the sport's usual ones.
  assert.equal(statPoints("football/nfl", { by: "stats", points: { REC: 1, RTD: 6, INT: -2 } }).things.find((r) => r.says === "Catch").n, "+1");
  assert.equal(statPoints("football/nfl", { by: "stats", points: { REC: 0.5, RTD: 6, INT: -2 } }).things.find((r) => r.says === "Catch").n, "+0.5");
  assert.equal(statPoints("baseball/mlb", { by: "stats", categories: ["HR"] }), null, "categories are won, not added up");
});
