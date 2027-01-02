// How long each episode was on for, from a listing that gives the show's own length for some of them (src/lib/game/airing-length.ts).
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { airingLengths, showAlone } = jiti("../src/lib/game/airing-length.ts");
const { broadcastAt } = jiti("../src/lib/game/watch-along.ts");
const all = (n, m) => Array.from({ length: n }, () => m);

test("a season of ninety-minute nights with some listed without their ads: every one of them was on for ninety", () => {
  assert.deepEqual(airingLengths([90, 70, 90, 67, 90, 90, 67, 67, 68, 90, 90, 68], "Network 10"), all(12, 90));
});
test("an hour's nights the same", () => {
  assert.deepEqual(airingLengths([60, 48, 47, 48, 47, 60, 60, 60, 51, 60, 60, 48, 60, 46], "MTV"), all(14, 60));
  assert.deepEqual(airingLengths([60, 42, 60, 60], "NBC"), all(4, 60));
});
test("nights that ran over, longer ones and a minute's rounding are left as they are", () => {
  for (const as of [[62, 62, 62, 60, 60, 60], [180, 90, 90, 120, 90, 181], [119, 90, 60, 60, 60, 180], [59, 60, 59, 60], [55, 64, 60, 60], [94, 60, 60, 93]]) assert.deepEqual(airingLengths(as, "CBS"), as);
});
test("a shorter night that could be one is left alone, unless the season's own say it isn't", () => {
  assert.deepEqual(airingLengths([90, 90, 70, 90], "Network 10"), [90, 90, 70, 90]);
  assert.deepEqual(airingLengths([60, 60, 45, 60], "Bravo"), [60, 60, 45, 60]);
  assert.deepEqual(airingLengths([90, 90, 60, 90, 67, 68], "Network 10"), [90, 90, 60, 90, 90, 90]);
});
test("nothing's guessed where there are no ads, where the channel isn't known, or with no usual night to go by", () => {
  for (const on of ["HBO", "BBC One", "Paramount+", null, ""]) assert.deepEqual(airingLengths([60, 47, 60, 46], on), [60, 47, 60, 46]);
  for (const as of [[68], [43, 44, 42, 46], [null, null], [], [90, 68]]) assert.deepEqual(airingLengths(as, "FOX"), as);
  assert.deepEqual(airingLengths([60, null, 48, 60], "FOX"), [60, null, 60, 60]);
});
test("what it was for: fifty-four minutes into a copy without the ads, an airing listed at 68 puts you at its 54th minute, and its own ninety at its 64th", () => {
  const [min, copy] = [60_000, 69 * 60_000];
  const at = (slot) => Math.round(broadcastAt(54 * min, slot * min, copy) / min);
  assert.equal(at(68), 54);
  assert.equal(at(airingLengths([90, 68, 90, 90], "Network 10")[1]), 64);
});
test("how long the show is by itself: the listing's own word for it, or a channel that's measured; else nobody's said", () => {
  assert.equal(showAlone(68, 90, "Network 10"), 68);
  assert.deepEqual([60, 90, 120].map((m) => showAlone(m, m, "CBS")), [43, 64, 86]);
  for (const [m, on] of [[90, "NBC"], [90, null], [65, "Network 10"], [null, "CBS"], [62, "CBS"], [14, "CBS"]]) assert.equal(showAlone(m, m, on), null);
});
