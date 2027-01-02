// What's tapped in a public lobby's watch along (src/lib/game/lobby-cheers.ts): which emoji there are, and how everybody's are gathered into lines.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { CHEERS, FIVE, isCheer, cheerLines, SLOT_MS } = jiti("../src/lib/game/lobby-cheers.ts");
const { joinAt, latestOf, placeFor } = jiti("../src/lib/game/two-copies.ts");

test("five at the foot, all of them among the rest, and none that says who wins", () => {
  assert.equal(FIVE.length, 5);
  assert.ok(FIVE.every((x) => x && CHEERS.includes(x)));
  assert.ok(CHEERS.length >= 21 && !CHEERS.some(([e]) => e === "🏆" || e === "💀"));
  for (const no of ["🏆", "💀", "A", "", null, 3, "😂😂"]) assert.equal(isCheer(no), false, String(no));
  assert.ok(isCheer("😱"));
});

test("a line every twenty seconds, at its end, the most tapped first and four at the most", () => {
  const all = [
    { slot: 4, emoji: "😱", n: 3 }, { slot: 4, emoji: "😂", n: 14 }, { slot: 2, emoji: "🔥", n: 1 },
    { slot: 4, emoji: "👏", n: 3 }, { slot: 4, emoji: "🔥", n: 2 }, { slot: 4, emoji: "😭", n: 1 }, { slot: 5, emoji: "😂", n: 0 },
  ];
  const lines = cheerLines(all);
  assert.deepEqual(lines.map((l) => l.at), [3 * SLOT_MS, 5 * SLOT_MS]);
  assert.deepEqual(lines[1].said.map((x) => x.emoji), ["😂", "👏", "😱", "🔥"]);
});

test("one tapped by somebody without the ads never reaches anybody, on any copy, before they're there", () => {
  const slot = 90 * 60_000;
  const copies = [slot, 66 * 60_000, 60 * 60_000];
  // Something on the airing at 50:00, the ads before it spread as evenly as they're taken to be at their worst (none of them yet, or all of them).
  for (const his of copies)
    for (const mine of copies)
      for (const aired of [10, 31, 50, 77].map((m) => m * 60_000)) {
        const at = (copy, ads) => Math.max(0, aired - Math.min(aired, (slot - copy) * ads));
        for (const share of [0.15, 0.5, 0.85]) {
          // (Evenly: as far through the ads as through the airing, give or take what they can be out by.)
          const ads = (copy) => Math.min(1, (aired / slot) * (copy === slot ? 0 : 1) * (0.9 + share * 0.2));
          const tapped = latestOf({ at: at(his, ads(his)), copy: his }, slot);
          const line = (Math.floor(tapped / SLOT_MS) + 1) * SLOT_MS;
          const comes = placeFor({ at: line, aired: line }, { at: 0, slot, copy: mine });
          assert.ok(comes >= at(mine, ads(mine)), `${his / 60_000} to ${mine / 60_000} at ${aired / 60_000}: ${comes / 60_000} before ${at(mine, ads(mine)) / 60_000}`);
        }
      }
});

test("your own, kept as far on as you could have been, is back at the minute you tapped it", () => {
  const slot = 90 * 60_000;
  for (const copy of [null, slot, 66 * 60_000, 60 * 60_000])
    for (const at of [0, 90_000, 20 * 60_000, 41 * 60_000, 58 * 60_000]) {
      const kept = latestOf({ at, copy }, slot);
      const back = joinAt({ at: kept, aired: kept }, { at, slot, copy });
      assert.ok(Math.abs(back - at) < 2000 || kept >= slot, `${copy / 60_000} at ${at / 60_000}: ${back / 60_000}`);
      assert.ok(back <= at + 1, "never later than it was, so it's there");
    }
});
