// Playing alone at gameyourshow.com/play (src/play; docs/PLAN-guests.md, slice 1), its pure half: what the door offers and that it never tells
// a score, what a team's players make a game, the computers, a whole game played back and one joined live, looking away, and what two tabs
// keep. The built page is scripts/dev-test/check-play-alone.js's.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { onNow, nextOn, playable, playedBack, soonOf, tonightOf, weeksOf, gameDay, startWords } = jiti("../src/play/board.ts");
const { averagesOf, linesOf } = jiti("../src/play/espn.ts");
const { COMPUTERS, answerOf } = jiti("../src/play/computers.ts");
const { Alone, fresh, placed, wonWords, YOU } = jiti("../src/play/alone.ts");
const { factsOf, inputOf } = jiti("../src/play/facts.ts");
const { merge } = jiti("../src/play/keep.ts");
const { askedAt, questionsOf } = jiti("../src/lib/sports/ask-pace.ts");
const { standingOf } = jiti("../src/lib/sports/call-view.ts");
const { START } = jiti("../src/lib/sports/call-points.ts");

const NOW = Date.parse("2026-12-22T20:00:00Z");
const HOUR = 3_600_000;
const event = (id, o) => ({
  id,
  date: new Date(o.at).toISOString(),
  competitions: [
    {
      status: { period: o.period ?? 0, clock: o.clock ?? 900, type: { name: o.name ?? "STATUS_IN_PROGRESS", state: o.state, completed: o.state === "post" && !/POSTPONED/.test(o.name ?? "") } },
      broadcasts: [{ names: [o.on ?? "CBS"] }],
      competitors: ["away", "home"].map((k, i) => ({ homeAway: k, score: String(o.score?.[i] ?? 0), linescores: (o.by?.[i] ?? []).map((value) => ({ value })), team: { name: `${k}${id}`, color: "aabbcc" } })),
    },
  ],
});

test("the door: what's on, the easiest to be watching first, never one with nothing left to ask to play alone, and every one of them for a room", () => {
  const b = {
    events: [
      event("1", { at: NOW - HOUR, state: "in", period: 2, on: "NFL Net", score: [21, 3] }),
      event("2", { at: NOW - HOUR, state: "in", period: 3, on: "FOX", score: [17, 16] }),
      event("3", { at: NOW - 3 * HOUR, state: "in", period: 4, clock: 100, score: [20, 20] }),
      event("4", { at: NOW - 3 * HOUR, state: "in", period: 5 }),
      event("5", { at: NOW - HOUR, state: "in", period: 1, name: "STATUS_DELAYED" }),
      event("6", { at: NOW - HOUR, state: "in", period: 2, name: "STATUS_HALFTIME" }),
    ],
  };
  const cards = playable(onNow(b));
  assert.deepEqual(cards.map((c) => c.event), ["6", "2", "1"]);
  assert.deepEqual(cards.map((c) => c.when), ["Halftime on CBS", "3rd quarter on FOX", "2nd quarter on NFL Net"]);
  assert.deepEqual(Object.keys(cards[0]).sort(), ["event", "mode", "starts", "teams", "when"], "no score leaves with a card");
  // Level with a minute and a half left, and one in overtime: both are on to whoever's come for a room, last of them, and nothing says it's gone to overtime.
  const all = onNow(b);
  assert.deepEqual(all.map((c) => c.event), ["6", "2", "1", "3", "4"]);
  assert.deepEqual(all.slice(3).map((c) => [c.when, c.late]), [["4th quarter on CBS", true], ["On CBS", true]]);
  assert.deepEqual(tonightOf({ live: all, next: [] }, null, NOW).map((c) => c.event), ["6", "2", "1", "3", "4"]);
});

test("the door: a finished game's worth playing back when it was close, newest first; with none, the closest", () => {
  const over = (id, days, score, by) => event(id, { at: NOW - days * 24 * HOUR, state: "post", name: "STATUS_FINAL", score, by });
  const close = over("1", 2, [31, 30], [[3, 14, 7], [3, 17, 7]]);
  const late = over("2", 1, [20, 23], [[7, 6, 0], [7, 7, 6]]);
  const rout = over("3", 1, [45, 20], [[14, 17, 7], [7, 6, 0]]);
  const garbage = over("4", 1, [28, 35], [[0, 0, 7], [14, 14, 7]]);
  assert.deepEqual(playedBack({ events: [close, rout, garbage, late] }, NOW).map((c) => c.event), ["2", "1"]);
  assert.deepEqual(playedBack({ events: [rout] }, NOW).map((c) => c.event), ["3"]);
  assert.deepEqual(playedBack({ events: [event("5", { at: NOW - HOUR, state: "post", name: "STATUS_POSTPONED" })] }, NOW), []);
});

test("the door: days as people say them", () => {
  assert.equal(gameDay(Date.parse("2026-12-22T01:15:00Z"), NOW), "Monday’s game"); // Monday evening in the East
  assert.equal(gameDay(Date.parse("2026-11-01T18:00:00Z"), NOW), "Nov 1’s game");
  assert.match(startWords(NOW + 48 * HOUR, NOW), /^Thursday, /);
  assert.deepEqual(nextOn({ events: [event("1", { at: NOW + 48 * HOUR, state: "pre", name: "STATUS_SCHEDULED" }), event("2", { at: NOW + HOUR, state: "pre", name: "STATUS_POSTPONED" })] }, NOW).map((c) => c.event), ["1"]);
});

test("the door: with nothing on, the one about to start is what somebody's come for", () => {
  const at = (id, min, state = "pre") => event(id, { at: NOW + min * 60_000, state, name: "STATUS_SCHEDULED" });
  const soon = (...events) => soonOf(nextOn({ events }, NOW), NOW)?.event ?? null;
  assert.equal(soon(at("1", 10), at("2", 200)), "1");
  assert.equal(soon(at("1", 29)), "1");
  assert.equal(soon(at("1", 45)), null, "not an hour of waiting");
  assert.equal(soon(at("1", -2)), "1", "the scoreboard's a minute or two behind the kickoff"); // start-word: football
  assert.equal(soon(), null);
});

test("the door: which weeks the finished games come from, by the clock and by what the scoreboard's showing", () => {
  const week = (value, from) => ({ value, startDate: from });
  const calendar = [
    { value: "1", entries: [week("4", "2026-08-27T07:00Z")] },
    { value: "2", entries: [week("14", "2026-12-09T08:00Z"), week("15", "2026-12-16T08:00Z"), week("16", "2026-12-23T08:00Z"), week("17", "2026-12-30T08:00Z")] },
    { value: "3", entries: [week("1", "2027-01-13T08:00Z"), week("2", "2027-01-20T08:00Z"), week("3", "2027-01-27T08:00Z"), week("4", "2027-02-03T08:00Z")] },
    { value: "4" },
  ];
  const board = (type, number, year = 2026) => ({ season: { type, year }, week: { number }, leagues: [{ season: { year }, calendar }] });
  const q = (type, n, year = 2026) => `?seasontype=${type}&week=${n}&dates=${year}`;
  const at = (b, iso) => weeksOf(b, Date.parse(iso));
  // Tuesday: the board still shows the week that's just finished, so its own games are there and the week before fills in.
  assert.deepEqual(at(board(2, 15), "2026-12-22T17:00:00Z"), { back: [q(2, 14)], next: q(2, 16) });
  // Wednesday, 12:30 AM in the East: the board has moved on and the calendar hasn't. Last weekend's, not the one before it.
  assert.deepEqual(at(board(2, 16), "2026-12-23T05:30:00Z"), { back: [q(2, 15), q(2, 14)], next: q(2, 17) });
  // Thursday afternoon, before the night's game.
  assert.deepEqual(at(board(2, 16), "2026-12-24T20:00:00Z"), { back: [q(2, 15), q(2, 14)], next: q(2, 17) });
  // The offseason: the board has no week of its own, and the season's end comes first.
  assert.deepEqual(at({ leagues: [{ season: { year: 2026 }, calendar }] }, "2027-04-10T16:00:00Z").back.slice(0, 2), [q(3, 4), q(3, 3)]);
  // Then the calendar's a season nobody has played: the last one's final.
  assert.equal(at(board(1, 1), "2026-08-07T16:00:00Z").back[0], q(3, 5, 2025));
  assert.deepEqual(weeksOf({}, NOW), { back: [], next: null });
  // An all-star night isn't two teams.
  const stars = event("9", { at: NOW - 24 * HOUR, state: "post", name: "STATUS_FINAL", score: [21, 20] });
  stars.competitions[0].competitors.forEach((c, i) => (c.team.name = ["NFC", "AFC"][i]));
  assert.deepEqual(playedBack({ events: [stars] }, NOW), []);
});

test("what players make a game: over their own games, a finished game's own numbers taken off, nobody new", () => {
  const row = (id, value, games) => ({ value, athlete: { id, displayName: `P ${id}`, position: { abbreviation: "RB" } }, statistics: [{ name: "general", stats: [{ name: "gamesPlayed", value: games }] }] });
  const page = { results: [{ name: "rushing", leaders: [row("1", 1100, 11), row("2", 90, 3)] }, { name: "receiving", leaders: [row("1", 220, 11)] }] };
  assert.deepEqual(averagesOf(page, "14", null).map((p) => [p.id, p.RYDS, p.RECYDS]), [["1", 100, 20], ["2", 30, 0]]);
  assert.deepEqual(averagesOf(page, "14", { 1: { RYDS: 200, RECYDS: 0 }, 2: { RYDS: 40 } }).map((p) => [p.id, p.RYDS, p.RECYDS]), [["1", 90, 22]]);
});

// ---- a recorded game ----

const EVENT = "401872958";
const facts = factsOf(EVENT, require(`./fixtures/espn/nfl-${EVENT}.json`));
const lines = linesOf(facts);
/** A middling player's average for whoever touched it: enough for questions about people. */
const averages = facts.sides.flatMap((s) =>
  Object.values(facts.people)
    .filter((p) => p.team === s.id && lines[p.id])
    .map((p) => ({ id: p.id, name: p.name, side: s.id, position: null, PYDS: (lines[p.id].PATT ?? 0) > 5 ? 230 : 0, RYDS: (lines[p.id].RATT ?? 0) > 3 ? 55 : 0, RECYDS: (lines[p.id].TGT ?? 0) > 1 ? 50 : 0 }))
    .filter((p) => p.PYDS + p.RYDS + p.RECYDS)
);
const begin = (mode, now, f = facts) => new Alone({ facts: f, averages, saved: fresh(EVENT, mode, now), now });

/** Plays it through: `each` at every step, an answer to two questions of three. */
function through(g, { each = () => {}, answer = true } = {}) {
  let [now, n, last] = [0, 0, null];
  for (let i = 0; i < 80_000 && !g.finished; i++) {
    now += 200;
    g.tick(now);
    if (g.up?.phase === "ask" && g.up.key !== last) {
      last = g.up.key;
      if (answer && ++n % 3) g.choose(Object.keys(g.current.q.odds)[n % 2], now);
    }
    each(now);
  }
  return now;
}

test("a game played back: the app's questions at the app's plays, settled as the app settles them, in about 20 minutes", () => {
  const g = begin("back", 0);
  const told = [];
  const end = through(g, {
    each: () => {
      if (g.up?.phase !== "result" || told.includes(g.up.key)) return;
      // (Two that one play settled are told together.)
      for (const id of [g.up.key, ...(g.up.also ?? [])]) {
        told.push(id);
        assert.ok(standingOf(g.saved.asked.find((a) => a.q.id === id).q.make, g.plays, g.ended).answer, "told only once it's known, from the plays reached");
      }
    },
  });
  assert.ok(g.finished);
  assert.ok(end / 60_000 > 14 && end / 60_000 < 25, `${(end / 60_000).toFixed(1)} minutes`);
  for (const a of g.saved.asked) {
    // (The one from before the kickoff comes up with the first play: there's no kickoff to be before till then.)
    const upTo = facts.plays.slice(0, Math.max(0, askedAt(a.q, facts.plays)) + 1);
    assert.deepEqual(questionsOf(inputOf(facts, upTo, averages, [])).find((q) => q.id === a.q.id), a.q);
  }
  assert.ok(g.saved.asked.length >= 15 && g.saved.asked.length <= 21, `${g.saved.asked.length} asked`);
  assert.equal(told.length, g.saved.asked.filter((a) => a.mine).length);
  const table = g.table(end);
  assert.equal(new Set(table.map((r) => r.who)).size, COMPUTERS.length + 1);
});

test("played back, a kickoff that's run all the way back: nobody's asked who scores first, having just watched them", () => {
  const [kick, ...rest] = facts.plays;
  const asked = (plays) => {
    const g = begin("back", 0, { ...facts, plays });
    for (let now = 200; now < 60_000 && !g.up; now += 200) g.tick(now);
    return g.current?.q.text;
  };
  assert.equal(asked(facts.plays), "Who scores first?");
  const six = (p) => ({ ...p, score: { ...p.score, [facts.sides[0].id]: 6 + (p.score[facts.sides[0].id] ?? 0) } });
  const then = asked([{ ...six(kick), kind: "touchdown" }, ...rest.map(six)]);
  assert.ok(then && then !== "Who scores first?", then);
});

test("it waits while you look away, and a reload is where you were", () => {
  const g = begin("back", 0);
  let was = 0;
  let t = 0;
  // Till a play's just come up, a minute in: the next is a couple of seconds off.
  for (; t < 60_000 || g.saved.upTo === was; t += 200) {
    was = g.saved.upTo;
    g.tick(t);
    if (g.up?.phase === "ask" && t > 5_000) g.choose(Object.keys(g.current.q.odds)[0], t);
  }
  const at = g.saved.upTo;
  const mine = g.saved.asked.filter((a) => a.mine).length;
  assert.ok(at > 3 && mine > 0);
  g.hide(t);
  for (; t < 4_000_000; t += 5_000) g.tick(t);
  g.show(4_000_000);
  g.tick(4_000_200);
  assert.equal(g.saved.upTo, at);
  const again = new Alone({ facts, averages, saved: JSON.parse(JSON.stringify(g.save(4_000_200))), now: 5_000_000 });
  assert.equal(again.plays.length, at);
  assert.equal(again.saved.asked.filter((a) => a.mine).length, mine);
});

test("nobody answers: 200, in the table, and nothing's lost", () => {
  const g = begin("back", 0);
  const end = through(g, { answer: false });
  assert.equal(g.table(end).find((r) => r.who === YOU).bank, START);
});

test("live: what went by while you were away costs nothing, and is said", () => {
  const { plays } = facts;
  const ms = (p) => Date.parse(p.at);
  const upTo = (t) => ({ ...facts, plays: plays.filter((p) => ms(p) <= t) });
  const from = ms(plays.find((p) => p.period === 2));
  const g = begin("live", from, upTo(from));
  for (let t = from; t < from + 60_000; t += 1000) t % 10_000 < 1000 ? g.take(upTo(t), { over: false, off: false, now: t }) : g.tick(t);
  assert.equal(g.saved.asked.filter((a) => a.seen).length, 1, "a question's up as you walk in");
  g.hide(from + 60_000);
  const back = ms(plays.find((p) => p.period === 4));
  g.show(back);
  g.tick(back + 100);
  assert.equal(g.up, null, "nothing's said till the game as it is now is in");
  g.take(upTo(back), { over: false, off: false, now: back });
  assert.ok(g.back.missed > 0);
  assert.equal(g.save(back).bank, START);
  assert.ok(g.table(back).some((r) => r.who !== YOU && r.of > 0), "the computers went on");
  const end = ms(plays.at(-1)) + 60_000;
  g.take(upTo(Infinity), { over: true, off: false, now: end });
  for (let i = 0; i < 200; i++) g.tick(end + i * 1000);
  assert.ok(g.finished);
});

test("live: a question's gone at its next play, and can't be answered after", () => {
  const { plays } = facts;
  const ms = (p) => Date.parse(p.at);
  const upTo = (t) => ({ ...facts, plays: plays.filter((p) => ms(p) <= t) });
  const q = questionsOf(inputOf(facts, plays, averages, [])).find((x) => plays.find((p) => p.id === x.id)?.period === 3);
  const from = q.at + 9_000;
  const g = begin("live", from, upTo(from));
  g.tick(from + 100);
  assert.equal(g.current.q.id, q.id);
  const next = plays[plays.findIndex((p) => p.id === q.id) + 1];
  const later = Math.max(ms(next), from) + 200_000;
  g.take(upTo(later), { over: false, off: false, now: later });
  g.choose(Object.keys(q.odds)[0], later + 1);
  assert.equal(g.saved.asked[0].mine, null);
});

test("chips add up: two 20s are 40 and that's the most, one comes back with a tap, and it's yours to change for its whole minute", () => {
  const { plays } = facts;
  const ms = (p) => Date.parse(p.at);
  const upTo = (t) => ({ ...facts, plays: plays.filter((p) => ms(p) <= t) });
  const q = questionsOf(inputOf(facts, plays, averages, [])).find((x) => plays.find((p) => p.id === x.id)?.period === 2);
  const from = q.at + 9_000;
  const g = begin("live", from, upTo(from));
  g.tick(from + 100);
  const [one, other] = Object.keys(q.odds);
  // In your hand till there's an answer for them.
  g.chip(20, from + 200);
  g.chip(20, from + 400);
  assert.deepEqual([g.pile, g.current.mine], [[20, 20], null]);
  g.choose(one, from + 1_000);
  assert.deepEqual([g.current.mine.answer, g.current.mine.bet], [one, 40]);
  g.chip(20, from + 1_500);
  assert.equal(g.current.mine.bet, 40, "that's the most");
  g.less(from + 2_000);
  assert.equal(g.current.mine.bet, 20);
  // Across to the other one, all of it.
  g.choose(other, from + 2_500);
  assert.deepEqual([g.current.mine.answer, g.current.mine.bet, g.pile], [other, 20, [20]]);
  // Long after the last touch, and long before its minute's up: still there.
  for (let t = from + 3_000; t < from + 55_000; t += 1_000) g.tick(t);
  assert.equal(g.up?.phase, "mine");
  g.chip(10, from + 55_000);
  assert.equal(g.current.mine.bet, 30);
  for (let t = from + 55_500; t < from + 62_000; t += 500) g.tick(t);
  assert.notEqual(g.up?.phase, "mine", "and then it's shut");
  g.chip(5, from + 62_000);
  assert.equal(g.saved.asked[0].mine.bet, 30);
});

test("an answer with nothing in hand is the middle chip; the 4th quarter's are double, to 80", () => {
  const { plays } = facts;
  const ms = (p) => Date.parse(p.at);
  const upTo = (t) => ({ ...facts, plays: plays.filter((p) => ms(p) <= t) });
  for (const [period, usual, big, most] of [[1, 10, 20, 40], [4, 20, 40, 80]]) {
    const q = questionsOf(inputOf(facts, plays, averages, [])).find((x) => plays.find((p) => p.id === x.id)?.period === period);
    const from = q.at + 9_000;
    const g = begin("live", from, upTo(from));
    g.tick(from + 100);
    g.choose(Object.keys(q.odds)[0], from + 500);
    assert.equal(g.current.mine.bet, usual);
    for (let i = 0; i < 5; i++) g.chip(big, from + 1_000 + i * 200);
    assert.equal(g.current.mine.bet, most);
  }
});

test("the computers: the same question gets the same answer, from its odds and their points alone", () => {
  for (const c of COMPUTERS) {
    const say = () => answerOf(c, "401:1", { yes: 58, no: 42 }, 200, 200);
    assert.deepEqual(say(), say());
    assert.ok((answerOf(c, "401:1", { yes: 58, no: 42 }, 13, 13)?.bet ?? 0) <= 13);
  }
  assert.equal(new Set(COMPUTERS.map((c) => c.face)).size, COMPUTERS.length);
});

test("two tabs: whichever is further on has the plays, and an answer given in either counts once", () => {
  const q = (id, at) => ({ q: { id, at }, seen: true, gone: false, mine: null, told: false });
  const mine = { ...fresh("1", "back", 0), upTo: 5, asked: [q("a", 1)] };
  const theirs = { ...fresh("1", "back", 0), upTo: 9, asked: [{ ...q("a", 1), mine: { answer: "yes", bet: 20, t: 1 } }, q("b", 2)] };
  assert.equal(merge(mine, theirs), true);
  assert.equal(mine.upTo, 9);
  assert.deepEqual(mine.asked.map((a) => [a.q.id, a.mine?.answer ?? null]), [["a", "yes"], ["b", null]]);
  assert.equal(merge(mine, theirs), false);
});

test("who won: by name, both where two have as many, how many where more do, and nobody where it's all level", () => {
  const rows = (...banks) => placed(banks.map((bank, i) => ({ who: `w${i}`, name: ["Gus", "Max", "Ivy", "Rex"][i], you: false, bank, right: 1, of: 2, place: null })));
  const said = (...banks) => ((w) => [w.big, w.line].filter(Boolean).join(" "))(wonWords(rows(...banks), (r) => r.name, "the night"));
  assert.equal(said(199, 254, 180), "Max wins the night");
  assert.equal(said(254, 254, 199), "Gus and Max tie for the win");
  assert.equal(said(254, 254, 254, 199), "3 tie for the win");
  assert.equal(said(200, 200, 200), "All level");
});
