// The clock's own look-ups of an episode's results (src/lib/server/watched-results.ts): what's due, in what order, and when the bot is told
// to come back, from a season's episodes, what there is about each, the runs so far and where people are. The clock is given, and there's no
// database (what each is read from is scripts/dev-test/check-watched-results.js's). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { planLookUps, lookUpDue, nextLookUp, morningAfter, AGAIN_MS, HOLE_MS, A_DAY, MORNING_MS } = jiti("../src/lib/server/watched-results.ts");
const { RUNNING_STALE_MS } = require("../db/bot-research.js");
const Air = require("../src/lib/game/air-schedule.js");

const HOUR = 3600_000;
const DAY = 24 * HOUR;
const ET = "America/New_York";
const T = (iso) => Date.parse(iso);
const iso = (ms) => (ms == null ? null : new Date(ms).toISOString().replace(":00.000Z", "Z"));
const IN = { any: true, full: { first: 0, newest: 0 }, exits: true, moments: true };
const nobodyLeft = (first, newest = first) => ({ any: true, full: { first, newest }, exits: false, moments: false });
const fail = (at, own = true) => ({ own, at, ok: false });

/** A weekly season, an hour an episode, from its first airing on (`first`, 8 PM Eastern on that date): somebody watches it, on `marks`. */
function season(o = {}) {
  const air = { premiereDate: o.first ?? "2026-10-12", airTime: "20:00", airTz: ET };
  const episodes = Array.from({ length: o.count ?? 16 }, (_, i) => {
    const airs = Air.episodeAirTime(air, i + 1, o.dates ?? {}).getTime();
    return { n: i + 1, airs, ends: airs + HOUR };
  });
  const has = new Map((o.in ?? []).map((n) => [n, IN]));
  for (const [n, h] of Object.entries(o.has ?? {})) has.set(Number(n), h);
  return { id: o.id ?? "a", played: false, tz: ET, more: true, marks: [0], until: Infinity, runs: new Map(), theirs: new Set(), past: new Set(), ...o, episodes, has };
}
const none = { started: [], going: null };
const plan = (seasons, now, own = none) => planLookUps([].concat(seasons), own, now);
const names = (p, now) => p.lookUps.filter((l) => l.at <= now).map((l) => `${l.seasonId}${l.episode}`).join(" ");
const NOTHING = { lookUps: [], next: null, left: [] };

/** The bot's own clock run through from `from` for `days`: called when it's told to be, each look-up answered by `found(lookUp, k)` (its k-th): true
 *  (everything), "nobody" (only that nobody left) or false (not found), two and a half minutes each. Says when each was asked, and fails if it's
 *  ever told to come back for nothing. */
function through(seasons, from, days, found = () => true) {
  const list = [].concat(seasons);
  const asked = [];
  const started = [];
  const times = {};
  let now = from;
  for (let calls = 0; calls < 500; calls++) {
    const p = planLookUps(list, { started, going: null }, now);
    if (p.next !== null) assert.ok(p.next >= now, "never told a time that's gone");
    const l = p.lookUps.find((x) => x.at <= now);
    if (l) {
      const s = list.find((x) => x.id === l.seasonId);
      const key = `${l.seasonId}${l.episode}`;
      times[key] = (times[key] ?? 0) + 1;
      asked.push(`${key} ${iso(now)}`);
      started.push(now);
      const got = found(l, times[key]);
      s.runs.set(l.episode, [...(s.runs.get(l.episode) ?? []), { own: true, at: now, ok: !!got }]);
      now += 150_000;
      if (got === "nobody") s.has.set(l.episode, nobodyLeft(s.has.get(l.episode)?.full?.first ?? now, now));
      else if (got) s.has.set(l.episode, { any: true, full: { first: now, newest: now }, exits: true, moments: true });
      continue;
    }
    assert.ok(p.next === null || p.next > now, "nothing was due, so it's told a time to come");
    if (p.next === null || p.next > from + days * DAY) return { asked, next: p.next, left: p.left };
    now = p.next;
  }
  throw new Error("the clock never settled");
}

test("a season somebody watches and nobody plays: each episode the morning after, twelve hours after it ends", () => {
  // Below Deck 13: Mondays at 8 PM Eastern; Episode 11 aired December 21.
  const s = season({ in: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], marks: [10] });
  assert.equal(iso(s.episodes[10].ends), "2026-12-22T02:00Z");
  const night = T("2026-12-22T03:00:00Z");
  assert.equal(names(plan(s, night), night), "", "the night it airs: nothing yet");
  assert.equal(iso(plan(s, night).next), "2026-12-22T14:00Z", "the bot's told the morning");
  const { asked, next } = through(s, night, 8);
  assert.deepEqual(asked, ["a11 2026-12-22T14:00Z", "a12 2026-12-29T14:00Z"], "once each, a week apart");
  assert.equal(iso(next), "2027-01-05T14:00Z", "then the next one's morning");
});

test("the ones behind it with nothing: where somebody is first, the two after, then the rest, oldest first; one season's own order kept", () => {
  const now = T("2026-12-23T02:00:00Z");
  // The user's, on the evening of December 22: Below Deck 13 on Episode 4; The Traitors 5 seen to its end, its last two one night; The
  // Traitors 3 on 7.
  const bd = season({ id: "bd", in: [1, 2, 3, 4, 5], has: { 6: nobodyLeft(T("2026-11-17T02:31:00Z")) }, marks: [4] });
  const t5 = season({ id: "t5", first: "2026-09-10", count: 12, dates: { 11: "2026-11-20T01:00:00Z", 12: "2026-11-20T02:00:00Z" }, in: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], marks: [12] });
  const t3 = season({ id: "t3", first: "2026-08-04", count: 12, in: [1, 2, 3, 4, 5, 6, 7, 8, 11, 12], marks: [7], played: true, runs: new Map([9, 10].map((n) => [n, [fail(T("2026-12-15T03:50:00Z"), false), fail(T("2026-12-15T03:53:00Z"), false)]])) });
  assert.equal(names(plan([bd, t5, t3], now), now), "t511 t512 t39 bd6 t310 bd7 bd8 bd9 bd10 bd11");
  assert.equal(plan([bd, t5, t3], now).next, now, "due now: come back at once");
  // Moved on to Episode 7, 6 and 7 are blank pages too, before the older show's next two.
  assert.equal(names(plan([{ ...bd, marks: [7] }, t5, t3], now), now), "bd6 t511 t512 bd7 t39 bd8 bd9 t310 bd10 bd11");
  // Two people on it, one far behind: each one's own.
  assert.equal(names(plan(season({ in: [5], marks: [1, 6], count: 10, first: "2026-08-01" }), now), now), "a1 a2 a3 a4 a6 a7 a8 a9 a10");
});

test("what wants a look-up: nothing, only who went home, or answers that only found nobody left where there's more to find", () => {
  const ends = T("2026-11-17T02:00:00Z");
  const morning = ends + MORNING_MS;
  const watched = { played: false, tz: ET, more: true };
  const answered = (o) => ({ any: true, full: { first: ends + HOUR, newest: ends + HOUR }, exits: false, moments: false, ...o });
  assert.equal(lookUpDue(watched, ends, undefined), morning);
  assert.equal(lookUpDue(watched, ends, { any: false, full: null, exits: false, moments: false }), morning, "an answer that couldn't tell anything isn't one");
  assert.equal(lookUpDue(watched, ends, answered({ full: null, exits: true })), morning, "a quick look, a tap: who went home alone");
  assert.equal(lookUpDue(watched, ends, answered({ exits: true })), null, "someone left: that's not nothing");
  assert.equal(lookUpDue(watched, ends, answered({ moments: true })), null);
  assert.equal(lookUpDue(watched, ends, answered({ full: null, moments: true })), null, "filled in by hand");
  // Nobody left, and nothing else: once more the next morning, whatever day it aired, unless an answer has come in since then.
  assert.equal(lookUpDue(watched, ends, nobodyLeft(ends + HOUR / 2)), morning, "asked half an hour after it");
  assert.equal(iso(lookUpDue(watched, ends, nobodyLeft(T("2026-12-23T01:59:00Z")))), "2026-12-23T14:00Z", "asked five weeks on, at 8:59 PM: 9 AM the next day");
  assert.equal(lookUpDue(watched, ends, nobodyLeft(ends + HOUR / 2, morning)), null, "asked twice, and nobody left both times: that's its answer");
  assert.equal(lookUpDue({ ...watched, more: false }, ends, nobodyLeft(ends + HOUR / 2)), null, "a show with nothing else to find: that's all there is");
  // A season somebody plays: only nothing at all, two days on.
  const played = { ...watched, played: true };
  assert.equal(lookUpDue(played, ends, undefined), ends + HOLE_MS);
  for (const h of [answered({ full: null, exits: true }), nobodyLeft(ends + HOUR), answered({ full: null })]) assert.equal(lookUpDue(played, ends, h), null, "anything at all is its games'");
});

test("an answer that only found nobody left: once more the next morning, whatever day it aired, then it's left at that", () => {
  // Below Deck 13 on the night of December 22: asked for on the page at 8:59 PM, 9 (aired December 7) and 11 (the 21st) came back with nobody
  // leaving and nothing else, 10 with everything.
  const at = T("2026-12-23T02:00:00Z");
  const bd = () => season({ in: [1, 2, 3, 4, 5, 6, 7, 8, 10], count: 11, has: { 9: nobodyLeft(at), 11: nobodyLeft(at + 5 * 60_000) }, runs: new Map([9, 10, 11].map((n) => [n, [{ own: false, at: at - 150_000, ok: true }]])) });
  assert.equal(iso(plan(bd(), at + HOUR).next), "2026-12-23T14:00Z", "nothing before the morning");
  // It says the same again: that's the answer, and nothing's put on the desk.
  assert.deepEqual(through(bd(), at + HOUR, 60, () => "nobody"), { asked: ["a9 2026-12-23T14:00Z", "a11 2026-12-23T14:02:30.000Z"], next: null, left: [] });
  // Not found that time (it couldn't tell, or never answered): again as any other, and left with the answer it has.
  const s = bd();
  s.has.set(11, IN);
  assert.deepEqual(through(s, at + HOUR, 60, () => false), { asked: ["a9 2026-12-23T14:00Z", "a9 2026-12-23T20:00Z", "a9 2026-12-24T20:00Z", "a9 2026-12-27T20:00Z"], next: null, left: [] });
  // The night it airs: the same morning as one never asked about.
  const soon = season({ in: [1, 2, 3, 4, 5], count: 6, has: { 6: nobodyLeft(T("2026-11-17T02:31:00Z")) } });
  assert.deepEqual(through(soon, T("2026-11-17T03:00:00Z"), 60).asked, ["a6 2026-11-17T14:00Z"]);
});

test("the next morning: 9 AM where it airs, a few hours on at least, the clocks changing or not", () => {
  const at = (t, tz = ET) => iso(morningAfter(T(t), tz));
  assert.equal(at("2026-12-23T01:59:00Z"), "2026-12-23T14:00Z", "8:59 PM: the next day's");
  assert.equal(at("2026-12-23T07:30:00Z"), "2026-12-23T14:00Z", "2:30 AM: the same day's");
  assert.equal(at("2026-12-23T11:00:00Z"), "2026-12-24T14:00Z", "6 AM: too soon after, so the day after's");
  assert.equal(at("2026-12-23T20:00:00Z"), "2026-12-24T14:00Z", "3 PM");
  assert.equal(at("2026-12-23T01:59:00Z", "Australia/Sydney"), "2026-12-23T22:00Z", "in its own zone");
  // The clocks go back at 2 AM on November 1, and forward at 2 AM on March 14: 9 AM by the clock each time.
  assert.equal(at("2026-10-31T02:00:00Z"), "2026-10-31T13:00Z");
  assert.equal(at("2026-11-01T02:00:00Z"), "2026-11-01T14:00Z");
  assert.equal(at("2027-03-13T03:00:00Z"), "2027-03-13T14:00Z");
  assert.equal(at("2027-03-14T03:00:00Z"), "2027-03-14T13:00Z");
});

test("a season somebody plays live: its games' own; nothing to come back for but an episode aired with nothing, two days on", () => {
  // Tonight's episode of a live game: early results at its end, the full ones after, by whoever or whatever its couch uses.
  const s = season({ played: true, in: [1, 2, 3, 4], count: 12 });
  const before = T("2026-11-09T20:00:00Z");
  assert.deepEqual(plan(s, before), NOTHING, "before Episode 5 airs, nothing's planned");
  const night = s.episodes[4].ends + 5 * 60_000;
  assert.equal(plan(s, night).next, s.episodes[4].ends + HOLE_MS, "aired with nothing yet: two days on, if it's still so");
  s.has.set(5, { any: true, full: null, exits: true, moments: false });
  assert.deepEqual(plan(s, night + DAY), NOTHING, "who went home is in: left to its games, however little there is");
});

test("a season played at its player's own pace, with a hole: asked ahead of them; their own schedule's, a person's ask, or one its games are past, never", () => {
  const now = T("2026-12-23T02:00:00Z");
  const t3 = (o = {}) => season({ first: "2026-08-04", count: 12, in: [1, 2, 3, 4, 5, 6, 7, 8, 11, 12], marks: [7], played: true, ...o });
  assert.equal(names(plan(t3(), now), now), "a9 a10");
  assert.equal(names(plan(t3({ theirs: new Set([9]) }), now), now), "a10", "someone's asking, or its schedule will");
  const p = plan(t3({ past: new Set([9]) }), now);
  assert.equal(names(p, now), "a10");
  assert.deepEqual(p.left, [{ seasonId: "a", episode: 9, why: "past" }], "left to the desk");
  assert.deepEqual(through(t3(), now, 3).asked, ["a9 2026-12-23T02:00Z", "a10 2026-12-23T02:02:30.000Z"]);
});

test("one that isn't found: again after 6 hours, a day and three days, then it's the desk's and the page's own", () => {
  const s = season({ in: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], count: 11 });
  const first = T("2026-12-22T14:00:00Z");
  const { asked, next, left } = through(s, first - HOUR, 30, () => false);
  assert.deepEqual(asked, ["a11 2026-12-22T14:00Z", "a11 2026-12-22T20:00Z", "a11 2026-12-23T20:00Z", "a11 2026-12-26T20:00Z"]);
  assert.equal(next, null, "nothing to come back for");
  assert.deepEqual(left, [{ seasonId: "a", episode: 11, why: "not-found" }]);
  // Found on the third.
  const again = season({ in: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], count: 11 });
  assert.deepEqual(through(again, first - HOUR, 30, (_, k) => k === 3).asked.length, 3);
});

test("a person's ask that failed is the first look-up, and starts the count over", () => {
  const due = T("2026-12-01T14:00:00Z");
  const at = (h) => due + h * HOUR;
  // The Traitors 3's Episode 9: two tries two minutes apart, and given up.
  assert.deepEqual(nextLookUp(due, [fail(at(1), false), fail(at(1.05), false)], at(100)), { at: at(1.05) + AGAIN_MS[0] });
  assert.deepEqual(nextLookUp(due, [fail(at(1), false), fail(at(8))], at(100)), { at: at(8) + AGAIN_MS[1] });
  assert.deepEqual(nextLookUp(due, [fail(at(1), false), fail(at(8)), fail(at(32))], at(100)), { at: at(32) + AGAIN_MS[2] });
  assert.deepEqual(nextLookUp(due, [fail(at(1), false), fail(at(8)), fail(at(32)), fail(at(104))], at(200)), { left: at(104) });
  // Someone tried it once more from the page, and that failed too.
  assert.deepEqual(nextLookUp(due, [fail(at(1), false), fail(at(8)), fail(at(32)), fail(at(104)), fail(at(150), false)], at(200)), { at: at(150) + AGAIN_MS[0] });
  // One asked the night it aired waits for the morning even so.
  assert.deepEqual(nextLookUp(due, [fail(due - 11 * HOUR, false)], due - 10 * HOUR), { at: due });
  // One going now holds it until it would count as cut off; cut off, it failed.
  assert.deepEqual(nextLookUp(due, [{ own: false, at: at(1), ok: null }], at(1.05)), { at: at(1) + RUNNING_STALE_MS });
  assert.deepEqual(nextLookUp(due, [{ own: true, at: at(1), ok: null }], at(2)), { at: at(1) + AGAIN_MS[0] });
  // One that worked before the morning isn't the morning's; one that worked since, and it's still wanted: someone took what it found out.
  assert.deepEqual(nextLookUp(due, [fail(due - 11 * HOUR, false), { own: false, at: due - 10 * HOUR, ok: true }], at(1)), { at: due });
  assert.equal(nextLookUp(due, [{ own: true, at: at(1), ok: true }], at(2)), null);
});

test("nobody seen lately: nothing due, and nothing to come back for", () => {
  // Nobody at all: the season isn't read (watched-results.ts load). The last of them seen on December 10: until the end of the 24th.
  const now = T("2026-12-23T02:00:00Z");
  assert.deepEqual(plan([], now), NOTHING);
  const s = season({ in: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], until: T("2026-12-25T05:00:00Z") });
  assert.equal(names(plan(s, now), now), "a11");
  s.has.set(11, IN);
  assert.equal(plan(s, now).next, null, "Episode 12's morning is the 29th, past it: nothing to come back for");
  assert.deepEqual(plan({ ...s, has: new Map([...s.has].filter(([n]) => n !== 11)) }, T("2026-12-25T05:00:00Z")).lookUps, [], "and once it's past, what's left waits");
});

test("a season just ended: its finale the morning after, then nothing to come back for", () => {
  const s = season({ first: "2026-09-10", count: 12, dates: { 11: "2026-11-20T01:00:00Z", 12: "2026-11-20T02:00:00Z" }, in: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], marks: [10] });
  const { asked, next } = through(s, T("2026-11-20T04:00:00Z"), 60);
  assert.deepEqual(asked, ["a11 2026-11-20T14:00Z", "a12 2026-11-20T15:00Z"], "a double finale: each from its own end");
  assert.equal(next, null);
});

test("a daylight-saving night: twelve hours after it ends, whatever the clocks say, and never a time that's gone", () => {
  // Saturday October 31, 2026, 8 to 9 PM Eastern daylight time; the clocks go back at 2 AM. Twelve hours on is 8 AM standard time.
  const fall = season({ first: "2026-10-31", count: 2 });
  assert.equal(iso(fall.episodes[0].ends), "2026-11-01T01:00Z");
  assert.deepEqual(through(fall, fall.episodes[0].airs, 9).asked, ["a1 2026-11-01T13:00Z", "a2 2026-11-08T14:00Z"], "the week after, by the clock again: 9 AM both times is a UTC hour on");
  // Saturday March 13, 2027; the clocks go forward at 2 AM.
  const spring = season({ first: "2027-03-13", count: 2 });
  assert.deepEqual(through(spring, spring.episodes[0].airs, 9).asked, ["a1 2027-03-14T14:00Z", "a2 2027-03-21T13:00Z"]);
  // An hour missed or counted twice moves no retry: they're counted in hours, not by the clock.
  const again = season({ first: "2026-10-31", count: 1 });
  assert.deepEqual(through(again, again.episodes[0].airs, 9, () => false).asked, ["a1 2026-11-01T13:00Z", "a1 2026-11-01T19:00Z", "a1 2026-11-02T19:00Z", "a1 2026-11-05T19:00Z"]);
});

test("one at a time, and so many a day: the next after the day's last waits for the first to be a day old", () => {
  const now = T("2026-12-23T02:00:00Z");
  const s = season({ first: "2020-01-01", count: 100, marks: [100] });
  const going = plan(s, now, { started: [now - 60_000], going: now - 60_000 });
  assert.equal(names(going, now), "", "nothing starts beside one that's going");
  assert.equal(going.next, now - 60_000 + RUNNING_STALE_MS, "come back when it would count as cut off");
  const { asked } = through(s, now, 3);
  const on = (d) => asked.filter((a) => a.includes(d)).length;
  assert.equal(asked.length, 100);
  assert.equal(asked.filter((a) => T(a.split(" ")[1]) < now + DAY).length, A_DAY);
  assert.equal(on("2026-12-23") + on("2026-12-24") + on("2026-12-25"), 100);
});

test("a season where everybody plays by themselves has its results the morning after, as one nobody plays; with a couch in it, its people have two days", () => {
  const ends = T("2026-10-13T01:00:00Z");
  assert.equal(lookUpDue({ played: true, alone: true, tz: ET, more: true }, ends, undefined), ends + MORNING_MS);
  assert.equal(lookUpDue({ played: true, alone: false, tz: ET, more: true }, ends, undefined), ends + HOLE_MS);
  // Nobody leaving is still never looked at again, once there's anything: that's a game's.
  assert.equal(lookUpDue({ played: true, alone: true, tz: ET, more: true }, ends, nobodyLeft(ends)), null);
});
