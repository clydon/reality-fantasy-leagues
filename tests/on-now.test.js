// Up next's episode (src/lib/server/schedule.ts onNow: Home's hero, the show's header): a sport's week with a game under way is the
// one on now, never the week after. A week of several games takes its first game's start as its air time (sports/slate.ts), so its
// window ends while its later games are on; the hero said "All set for Wk 4" with the week's game live on the strip under it (the
// sports lane, part 48; .session-loop/notes.md 2026-12-21 10:20 AM). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { onNow, upNext } = jiti("../src/lib/server/schedule.ts");

const NOW = new Date("2026-12-20T18:30:00Z"); // a Sunday afternoon
const at = (h) => new Date(NOW.getTime() + h * 3_600_000).toISOString();
// Week 3 began Thursday night (its first game, 3 hours long, long over); week 4 starts next Thursday.
const weeks = (underway) => ({
  release: "weekly",
  dropAt: null,
  airTz: "America/New_York",
  episodeCount: 6,
  episodes: [
    { number: 2, airAt: at(-24 * 10), runtimeMin: 180, title: "Week 2", note: null },
    { number: 3, airAt: at(-24 * 3), runtimeMin: 180, title: "Week 3", note: null },
    { number: 4, airAt: at(24 * 4), runtimeMin: 180, title: "Week 4", note: null },
  ],
  underway,
});

test("a week with a game under way is on now, never the week after", () => {
  assert.equal(upNext(weeks([3]), NOW).number, 4, "the schedule's window alone passes to the next week");
  const on = onNow(weeks([3]), NOW);
  assert.equal(on.number, 3);
  assert.equal(on.live, true);
});

test("nothing under way: Up next as the schedule says", () => {
  for (const s of [weeks([]), weeks(undefined)]) {
    const on = onNow(s, NOW);
    assert.equal(on.number, 4);
    assert.equal(on.live, false);
  }
});

test("two weeks' games on at once (a postponed game): the earlier week", () => {
  assert.equal(onNow(weeks([3, 4]), NOW).number, 3);
});

test("a week under way that the schedule doesn't list: Up next as the schedule says", () => {
  assert.equal(onNow(weeks([9]), NOW).number, 4);
  assert.equal(onNow(undefined, NOW), null);
});
