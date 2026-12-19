// Tonight's first view and its Reveal, the pure halves (the code review of 2026-12-18 of the Tonight first-view round): where an
// Episodes tab hidden row's Reveal goes (always through an ask, never straight to the reveal); the next airing's day under its chip;
// the ruler's chips standing clear of each other on a 30-episode season at 390. Run with `npm test`.
process.env.TZ = "America/New_York";
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { rowReveal } = jiti("../src/new/show/reveal-route.ts");
const { chipWidth, dayWord, keptRoom, placeChips } = jiti("../src/new/show/ruler-chips.ts");
const { failedWords } = jiti("../src/new/show/reveal-failed.ts");

test("a hidden row's Reveal always asks: the episode due, an own-pace game's, or its own", () => {
  assert.deepEqual(rowReveal(4, null, 6), { ask: 4 }, "the episode waiting on you comes first");
  assert.deepEqual(rowReveal(4, 4, 6), { ask: 4 });
  assert.deepEqual(rowReveal(null, 4, 4), { pace: true }, "your own-pace games' ask");
  assert.deepEqual(rowReveal(null, 4, 7), { pace: true });
  // Before the fix: a row with nothing due and no own-pace game on it opened the reveal unasked (episodes.tsx openReveal(n)).
  assert.deepEqual(rowReveal(null, null, 6), { ask: 6 });
  assert.deepEqual(rowReveal(null, 5, 3), { ask: 3 });
});

test("the next airing's day: Today, a weekday in the coming six days, else its date", () => {
  const wedNight = Date.parse("2026-12-16T23:30:00-05:00"); // a Wednesday, 11:30 pm
  const at = (iso) => dayWord(Date.parse(iso), wedNight);
  assert.equal(at("2026-12-16T20:00:00-05:00"), "Today");
  assert.equal(at("2026-12-17T20:00:00-05:00"), "Thu");
  assert.equal(at("2026-12-22T20:00:00-05:00"), "Tue");
  // Before the fix: next week's Wednesday, under 7.5 days off, read "Wed" on a Wednesday night.
  assert.equal(at("2026-12-23T20:00:00-05:00"), "Dec 23");
  assert.equal(at("2027-01-06T20:00:00-05:00"), "Jan 6");
  // Across the clocks going forward (2027-03-14): a 23-hour day is still a day, Saturday night to next Saturday is a date.
  const satNight = Date.parse("2027-03-13T23:00:00-05:00");
  assert.equal(dayWord(Date.parse("2027-03-14T20:00:00-04:00"), satNight), "Sun");
  assert.equal(dayWord(Date.parse("2027-03-19T20:00:00-04:00"), satNight), "Fri");
  assert.equal(dayWord(Date.parse("2027-03-20T20:00:00-04:00"), satNight), "Mar 20");
});

test("the ruler's chips never overlap at 390 with 30 episodes, and the early ones never move for the card's", () => {
  const W = 358; // 390 less the 16 px gutters
  const x = (n) => (n / 30) * W;
  const chip = (n, early) => ({ n, x: x(n), w: chipWidth(n), early });
  const clear = (chips, { at, hidden }) => {
    const shown = chips.filter((c) => !hidden.has(c.n)).map((c) => ({ l: at.get(c.n) - c.w / 2, r: at.get(c.n) + c.w / 2 })).sort((a, b) => a.l - b.l);
    shown.forEach((s, i) => {
      assert.ok(s.l >= 0 && s.r <= W, `inside the ruler: ${JSON.stringify(s)}`);
      if (i) assert.ok(s.l >= shown[i - 1].r, `apart: ${JSON.stringify([shown[i - 1], s])}`);
    });
  };
  for (const [you, card, next] of [[4, 5, 6], [12, 13, 13], [28, 29, 30], [1, 2, 3], [9, 10, 12], [29, 30, 30]]) {
    const early = [...new Set([you, next, keptRoom(you, next, 30)].filter((n) => n != null))].map((n) => chip(n, true));
    const before = placeChips(early, W);
    clear(early, before);
    const all = [...early, ...(early.some((c) => c.n === card) ? [] : [chip(card, false)])];
    const after = placeChips(all, W);
    clear(all, after);
    for (const c of early) assert.equal(after.at.get(c.n), before.at.get(c.n), `Ep ${c.n} stays put when the card's chip comes (${you}/${card}/${next})`);
    assert.ok(!after.hidden.has(you) && !after.hidden.has(next), "yours and the next airing's always carry their numbers");
  }
  // BACKLOG 529, the user's call (2026-12-18: side by side): through Ep 5, the card on 6, 7 next, at 390: all three carry their numbers,
  // in order, the card's in the place kept for it before it came.
  {
    const kept = keptRoom(5, 7, 30);
    assert.equal(kept, 6);
    const three = [5, 6, 7].map((n) => chip(n, true));
    const p = placeChips(three, W);
    clear(three, p);
    assert.equal(p.hidden.size, 0);
    assert.ok(p.at.get(5) < p.at.get(6) && p.at.get(6) < p.at.get(7), "in order");
    assert.equal(keptRoom(9, 10, 30), null, "the next airing's is a chip already");
    assert.equal(keptRoom(30, null, 30), null, "past the season's end");
  }
  // Room beside: the card's chip moves aside rather than losing its number.
  const r = placeChips([chip(4, true), chip(5, false), chip(20, true)], W);
  assert.ok(!r.hidden.has(5) && Math.abs(r.at.get(5) - x(5)) <= chipWidth(5));
  // Not measured yet: every chip on its tick.
  assert.equal(placeChips([chip(4, true), chip(5, false)], 0).at.get(5), x(5));
});

// The branch review (2026-12-18), finding 4: the own-pace Reveal's note for the games it didn't move said "didn't reveal in 2 games" with
// the first game's reason alone, and its Try again retried only some of them without saying so.
test("the own-pace Reveal's note names each game it didn't move with its reason, and says what Try again retries", () => {
  const broke = (name) => ({ name, error: "Couldn't reveal it", retry: true });
  const team = (name) => ({ name, error: "Waiting for the other person on your team", retry: false });
  assert.deepEqual(failedWords("Ep 4", [broke("Pool 6")]), { text: "Ep 4 didn't reveal in Pool 6 · Couldn't reveal it", again: "Try again" });
  assert.deepEqual(failedWords("Ep 4", [broke("Pool 6"), broke("Pool 7")]), { text: "Ep 4 didn't reveal in Pool 6 and Pool 7 · Couldn't reveal it", again: "Try again" });
  assert.deepEqual(failedWords("Ep 4", [team("Pool 8")]), { text: "Ep 4 didn't reveal in Pool 8 · Waiting for the other person on your team", again: null });
  // Reasons that differ: each said, the ones a retry can fix last (beside Try again), and Try again names how many it retries.
  assert.deepEqual(failedWords("Ep 4", [broke("Pool 6"), team("Pool 8"), broke("Pool 7")]), {
    text: "Ep 4 didn't reveal in 3 games · Pool 8: Waiting for the other person on your team · Pool 6 and Pool 7: Couldn't reveal it",
    again: "Try those 2 again",
  });
  assert.equal(failedWords("Ep 4", [team("Pool 8"), broke("Pool 6")]).again, "Try that one again");
  // Many games: three names at most a reason.
  assert.equal(failedWords("Ep 4", ["A", "B", "C", "D", "E"].map(broke)).text, "Ep 4 didn't reveal in A, B and 3 more · Couldn't reveal it");
  assert.equal(failedWords("Ep 4", ["A", "B", "C"].map(broke)).text, "Ep 4 didn't reveal in A, B and C · Couldn't reveal it");
});
