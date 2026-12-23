/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// Who may read what somebody typed (docs/PLAN-talk.md, "The one guard"; src/lib/game/said.ts): every kind of line, against somebody who's
// there, somebody behind, and somebody watching it right now; and what a night that waits may say of itself. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(__dirname, "..", "src") } });
const { mayRead, heardBy, heldNights, placeOfAnswer, markOn, lookAgain, FOR_EVERYBODY } = jiti("../src/lib/game/said.ts");
const { foldFor } = jiti("../src/lib/game/chat-fold.ts");

// A weekly season: an episode every Wednesday, twelve of them out.
const AIR = (n) => new Date(Date.UTC(2026, 8, 24) + (n - 1) * 7 * 864e5).toISOString();
const EPISODES = Array.from({ length: 13 }, (_, i) => ({ number: i + 1, airAt: AIR(i + 1) }));
const NOW = Date.parse(AIR(12)) + 864e5;
const min = (m) => m * 60_000;

const reader = (o = {}) => {
  const mark = o.mark ?? 11;
  return { me: "casey", here: true, mark, fold: foldFor(EPISODES, mark, null, NOW), watching: null, shares: () => true, ...o };
};
const line = (o = {}) => ({ user_id: "riley", type: "message", created_at: new Date(NOW - 36e5).toISOString(), author_seen: 12, couch_id: "c", episode: 12, at_ms: min(81), said_in: "watch", ...o });

test("a line on an episode: once you've seen it, and not before, wherever it was typed", () => {
  for (const said_in of ["watch", "note", "episode", "show", "couch"]) {
    assert.equal(mayRead(line({ said_in }), reader({ mark: 11 })), false, said_in);
    assert.equal(mayRead(line({ said_in }), reader({ mark: 12 })), true, said_in);
    assert.equal(mayRead(line({ said_in }), reader({ mark: Infinity })), true, said_in);
  }
});

test("a mark moved back closes it again", () => {
  assert.deepEqual([12, 11, 12].map((mark) => mayRead(line(), reader({ mark }))), [true, false, true]);
});

test("watching it now: half a minute after its minute on your own clock, never a second sooner", () => {
  const at = (ms, o) => mayRead(line(o), reader({ watching: { episode: 12, ms } }));
  assert.equal(at(min(81)), false);
  assert.equal(at(min(81) + 29_999), false);
  assert.equal(at(min(81) + 30_000), true);
  assert.equal(at(min(89), { at_ms: null, said_in: "episode" }), false, "said once it was over: not till you've seen it");
  assert.equal(at(min(89), { episode: 13 }), false, "the clock is on 12, not 13");
});

test("in one session on one clock there's no wait, for the people in it", () => {
  const watching = { episode: 12, ms: min(81), together: new Set(["riley"]) };
  assert.equal(mayRead(line(), reader({ watching })), true);
  assert.equal(mayRead(line({ user_id: "alex" }), reader({ watching })), false);
  assert.equal(heardBy(line({ at_ms: min(81) + 1 }), reader({ watching })), false);
});

test("somebody who keeps their watch along lines to themselves is heard by nobody but those in it with them", () => {
  const shares = (id) => id !== "riley";
  for (const said_in of ["watch", "note"]) assert.equal(mayRead(line({ said_in }), reader({ mark: 12, shares })), false);
  assert.equal(mayRead(line({ said_in: "episode" }), reader({ mark: 12, shares })), true, "said on the episode's page, it's said to the couch");
  assert.equal(mayRead(line(), reader({ shares, watching: { episode: 12, ms: min(82), together: new Set(["riley"]) } })), true);
  assert.deepEqual(heldNights([line()], reader({ shares }), ["riley", "casey"]), []);
});

test("an answer lives where the line it answers does", () => {
  // Alex, who's seen 12, answers what Casey said on 11: Casey reads it now.
  const answer = line({ user_id: "alex", said_in: "episode", author_seen: 12, ...placeOfAnswer(line({ user_id: "casey", episode: 11, at_ms: min(80) })) });
  assert.deepEqual([answer.episode, answer.at_ms], [11, min(80)]);
  assert.equal(mayRead(answer, reader({ mark: 11 })), true);
  assert.equal(mayRead(answer, reader({ mark: 10 })), false);
});

test("to everybody: held where it's been given an episode, and open where they said to show it now", () => {
  assert.equal(mayRead(line({ said_in: "couch", at_ms: null }), reader()), false);
  assert.equal(mayRead(line({ said_in: "couch", at_ms: null, episode: FOR_EVERYBODY }), reader({ mark: 0 })), true);
  assert.equal(mayRead(line({ said_in: "couch", at_ms: null, episode: null }), reader({ mark: 12 })), false, "one we forgot to place is closed, never open");
});

test("a line from before keeps its old lock as well as its episode's: the stricter of the two", () => {
  const old = (o) => line({ said_in: null, at_ms: null, author_seen: null, ...o });
  // Typed after 12 aired, worked out as 12's.
  assert.equal(mayRead(old({}), reader({ mark: 11 })), false);
  assert.equal(mayRead(old({}), reader({ mark: 12 })), true);
  // Worked out as 11's, but typed after 12 aired: closed to somebody on 11, as it was.
  assert.equal(mayRead(old({ episode: 11 }), reader({ mark: 11 })), false);
  // Open by the old rule, worked out as 12's: closed.
  assert.equal(mayRead(old({ created_at: AIR(11) }), reader({ mark: 11 })), false);
  assert.equal(mayRead(old({ episode: null, created_at: AIR(11) }), reader({ mark: 11 })), true, "one no episode could be worked out for goes by the old rule alone");
  // On a season at its own pace it goes by how far its writer was.
  assert.equal(mayRead(old({ episode: null, author_seen: 12, created_at: AIR(2) }), reader({ mark: 11 })), false);
});

test("yours always; nobody else's off the couch, or from somebody who watched alone", () => {
  assert.equal(mayRead(line({ user_id: "casey", episode: 13 }), reader({ mark: 0, here: false })), true);
  assert.equal(mayRead(line(), reader({ mark: 12, here: false })), false);
  assert.equal(mayRead(line({ couch_id: null }), reader({ mark: 12 })), false);
  assert.equal(mayRead(line({ type: "system" }), reader({ mark: 12 })), false);
});

test("a sport's line goes by the game, and is closed where nothing says", () => {
  const l = line({ sports_league: "football/nfl", sports_event: "401", episode: null, said_in: null });
  assert.equal(mayRead(l, reader({ mark: Infinity })), false);
  assert.equal(mayRead(l, reader({ game: () => false })), false);
  assert.equal(mayRead(l, reader({ game: (x) => x.sports_event === "401" })), true);
});

test("a night that waits says who, and the same thing whatever's been said on it", () => {
  const order = ["alex", "riley", "casey"];
  const one = heldNights([line()], reader(), order);
  assert.deepEqual(one, [{ episode: 12, who: ["riley"], others: false, couch: false }]);
  const fifty = Array.from({ length: 50 }, (_, i) => line({ at_ms: min(i), said_in: i % 2 ? "episode" : "watch", created_at: new Date(NOW + i * 1000).toISOString() }));
  assert.deepEqual(heldNights(fifty, reader(), order), one);
  // Whoever spoke first isn't told: the couch's own order.
  assert.deepEqual(heldNights([line(), line({ user_id: "alex", at_ms: min(2) })], reader(), order)[0].who, ["alex", "riley"]);
});

test("it never carries a word, a count, a minute or a time", () => {
  const got = JSON.stringify(heldNights([line({ text: "zqx", gif: { url: "zqx" } }), line({ user_id: "alex", text: "zqx" })], reader(), ["alex", "riley", "casey"]));
  assert.equal(/zqx|4860000|2026|"n"/.test(got), false, got);
  assert.deepEqual(Object.keys(heldNights([line()], reader(), ["riley"])[0]).sort(), ["couch", "episode", "others", "who"]);
});

test("two are named at the most, and on a big couch nobody", () => {
  const said = ["alex", "riley", "jordan"].map((user_id) => line({ user_id }));
  assert.deepEqual(heldNights(said, reader(), ["alex", "riley", "jordan", "casey"])[0], { episode: 12, who: ["alex", "riley"], others: true, couch: false });
  assert.deepEqual(heldNights([said[0]], reader(), ["alex", "riley", "jordan", "sam", "nell", "casey"])[0], { episode: 12, who: [], others: false, couch: true });
});

test("a night you've reached doesn't wait, and an old line with no episode waits at the first you haven't seen", () => {
  assert.deepEqual(heldNights([line()], reader({ mark: 12 }), ["riley"]), []);
  const old = line({ said_in: null, episode: null, at_ms: null, author_seen: null });
  assert.deepEqual(heldNights([old], reader({ mark: 10 }), ["riley"]).map((h) => h.episode), [11]);
  assert.deepEqual(heldNights([line({ user_id: "gone" })], reader(), ["riley"]), [], "somebody who's left the couch isn't named");
});

test("the mark kept on a line is at least its own episode, so the old readers never open it early", () => {
  assert.deepEqual([markOn(12, null), markOn(12, 9), markOn(9, 12), markOn(null, 4), markOn(FOR_EVERYBODY, null)], [12, 12, 12, 4, null]);
});

test("a phone's told when to look again only once it's near", () => {
  assert.equal(lookAgain(min(40) + 75_000, min(40)), min(40) + 75_000);
  assert.equal(lookAgain(min(40) + 75_001, min(40)), null);
  assert.equal(lookAgain(null, 0), null);
});
