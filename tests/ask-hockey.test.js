// Hockey's questions (src/lib/sports/ask-hockey.ts): which whistles are television's, and what settles each question, overtime and a shootout included. On plays made up by hand; what holds for every sport
// is in ask-breaks.test.js. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { HOCKEY: S, tvAt } = jiti("../src/lib/sports/ask-hockey.ts");
const { tape, PEOPLE, SIDES } = require("./fixtures/made-up-games");

const [A, B] = ["1", "2"];
const [alder, birch, alderson] = ["100", "101", "200"];
const [keeperA, keeperB] = ["109", "209"];
const called = (id) => PEOPLE[id].called;
const came = (ask, t, i = 0, over = false) => S.came(ask, t.plays, i, over);
const answer = (...a) => came(...a).answer;
/** One whistle: what's asked is asked from it. */
const from = (o = {}) => tape("hockey").at({ period: 2, clock: "6:10" }).add("stoppage", { text: "Puck in netting", ...o });
const goal = (t, team, who, more = {}) => t.add("goal", { team, who, did: { G: 1, SOG: 1 }, pts: 1, ...more });
const shot = (t, team, who, more = {}) => t.add("shot-on-goal", { team, who, did: { SOG: 1 }, line: { [team === A ? keeperB : keeperA]: { SV: 1 } }, ...more });
/** Level at the end of the 3rd, then a shootout that A wins. */
function shootout(t) {
  t.at({ period: 3 }).add("period-end", { clock: "20:00" }).at({ period: 4 });
  t.add("faceoff", { team: A, who: alder, clock: "0:00" }).add("period-end", { clock: "5:00" }).at({ period: 5, clock: null });
  t.add("shot-on-goal", { team: B, who: alderson, shootout: true, line: { [keeperA]: { SOSV: 1 } } }).add("shootout-goal", { team: A, who: alder, did: { SOGOAL: 1 }, shootout: true });
  return t.add("shootout-end", { team: A, pts: 1, shootout: true }).add("period-end", { shootout: true }).add("end-of-game", { shootout: true });
}

test("television's whistles: the first after six, ten and fourteen minutes, never an icing, a goal or while somebody's short a man", () => {
  const t = tape("hockey").at({ period: 1 });
  const on = [];
  const whistle = (clock, tv, o = {}) => (tv && on.push([t.plays.length, tv]), t.add("stoppage", { clock, text: "Offside", ...o }));
  whistle("3:00");
  whistle("6:05", null, { text: "Icing" });
  whistle("6:40", 1);
  whistle("7:30");
  t.add("penalty", { clock: "10:10", team: A, spot: { powerPlay: B } });
  whistle("10:30", null, { spot: { powerPlay: B } });
  t.add("faceoff", { clock: "12:20", team: A });
  whistle("12:40", 2);
  goal(t, A, alder, { clock: "14:30" });
  whistle("14:30");
  t.add("faceoff", { clock: "14:30", team: A });
  whistle("15:20", 3);
  whistle("18:00");
  // Some say so themselves, whatever the clock.
  t.at({ period: 2 });
  whistle("5:50", 1, { text: "TV Timeout" });
  whistle("6:20");
  assert.deepEqual([...tvAt(t.plays)], on);
});

test("so many minutes by the clock: one on the very second counts, one after it doesn't, and the period's end is as far as it goes", () => {
  const ask = { of: "hockey-goal", period: 2, clock: 670 };
  assert.equal(answer(ask, goal(from(), A, alder, { clock: "11:10" })), "yes");
  assert.equal(answer(ask, goal(from(), A, alder, { clock: "11:11" })), "no");
  assert.equal(answer(ask, shot(from(), A, alder, { clock: "11:09" })), null);
  const end = { of: "hockey-penalty", period: 2, clock: 1200 };
  assert.equal(answer(end, shot(from(), A, alder, { clock: "19:58" })), null);
  assert.equal(answer(end, from().add("period-end", { clock: "20:00" })), "no");
  // (One whose own last line never came: the next one's first says so.)
  assert.equal(answer(end, from().at({ period: 3, clock: "0:10" }).add("penalty", { team: A })), "no");
  const two = { of: "hockey-two", team: A, who: `espn:${alder}`, and: `espn:${birch}`, period: 2, clock: 670 };
  assert.equal(answer(two, shot(from(), A, birch, { clock: "8:00" })), "yes");
  assert.equal(answer(two, shot(shot(from(), B, alderson, { clock: "8:00" }), A, "104", { clock: "11:30" })), "no");
  const five = { of: "hockey-five", to: 3, period: 2, clock: 670 };
  assert.equal(answer(five, goal(shot(shot(from(), A, birch, { clock: "8:00" }), B, alderson, { clock: "9:00" }), A, alder, { clock: "10:00" })), "yes", "a goal's a shot");
});

test("the next of something is whoever's it is", () => {
  assert.equal(answer({ of: "hockey-draw" }, from().add("faceoff", { team: B, who: alderson })), B);
  assert.equal(answer({ of: "hockey-shot" }, shot(from().add("shot-missed", { team: A, who: alder }), B, alderson)), B, "one that missed isn't on goal");
  assert.equal(answer({ of: "hockey-next" }, goal(shot(from(), B, alderson), A, alder)), A);
  const race = { of: "hockey-race", who: `espn:${alder}`, and: `espn:${alderson}` };
  assert.equal(answer(race, shot(shot(from(), A, birch), B, alderson)), `espn:${alderson}`);
});

// (ESPN took eleven plays back out of Florida at Nashville while it was on, two of them shots, and wrote eleven in over five minutes late: 2027-01-01.)
test("a shot ESPN takes back out, or writes in late before the one it had: whoever's the next one really is", () => {
  const t = shot(shot(from(), A, alder), B, alderson);
  const [stop, first, second] = t.plays;
  const now = (plays) => S.came({ of: "hockey-shot" }, plays, 0, false);
  assert.equal(now([stop, first]).answer, A);
  assert.equal(now([stop]).answer, null, "taken out with no other yet: it isn't known again");
  assert.equal(now([stop, second]).answer, B);
  assert.equal(now([stop, first, second]).answer, A, "and put in before the one that was there");
});

test("overtime: a goal there is the next goal, and it isn't one before the 3rd ends", () => {
  const t = tape("hockey").at({ period: 3, clock: "14:20" }).add("stoppage");
  t.add("period-end", { clock: "20:00" });
  assert.equal(answer({ of: "hockey-more", period: 3 }, t), "no");
  for (const of of ["hockey-next", "hockey-race"]) assert.equal(answer({ of, who: `espn:${alder}`, and: `espn:${alderson}` }, t), null, "it isn't over");
  goal(t.at({ period: 4 }), B, alderson, { clock: "2:10" }).add("end-of-game", { clock: "2:10" });
  assert.equal(answer({ of: "hockey-next" }, t, 0, true), B);
  assert.equal(answer({ of: "hockey-point", team: B, who: `espn:${alderson}` }, t, 0, true), "yes");
  assert.equal(answer({ of: "hockey-point", team: A, who: `espn:${alder}` }, t, 0, true), "no");
});

test("a shootout is nobody's goal, shot or save: what waited for one is given back", () => {
  const t = () => tape("hockey").at({ period: 3, clock: "14:20" }).add("stoppage");
  for (const ask of [{ of: "hockey-next" }, { of: "hockey-opens" }, { of: "hockey-shot" }, { of: "hockey-race", who: `espn:${alder}`, and: `espn:${alderson}` }]) assert.equal(answer(ask, shootout(t()), 0, true), "off", ask.of);
  assert.equal(answer({ of: "hockey-point", team: A, who: `espn:${alder}` }, shootout(t()), 0, true), "no");
  const saved = shot(tape("hockey").at({ period: 3, clock: "13:00" }), B, alderson).add("stoppage", { clock: "14:20" });
  assert.equal(answer({ of: "hockey-saves", team: A, who: `espn:${keeperA}`, to: 2 }, shootout(saved), 1, true), "no", "the one he stopped in it isn't his second");
  // Its winner has one on the board for it. Where that's the one that gets there, nobody's right or wrong.
  const level = () => goal(goal(tape("hockey").at({ period: 3, clock: "12:00" }), A, alder), B, alderson).add("stoppage", { clock: "14:20" });
  assert.equal(answer({ of: "hockey-total", to: 2 }, shootout(level()), 0, true), "yes");
  assert.equal(answer({ of: "hockey-total", to: 3 }, shootout(level()), 2, true), "off");
  assert.equal(answer({ of: "hockey-total", to: 4 }, shootout(level()), 2, true), "no");
});

test("more shots in a period, by that period's alone; the same is nobody's; and a goal down, tied or not", () => {
  const t = shot(shot(from(), A, alder), A, alder).add("period-end", { clock: "20:00" });
  const i = t.plays.length - 1;
  shot(shot(t.at({ period: 3, clock: "1:00" }), B, alderson), A, alder);
  const level = { of: "hockey-shots", period: 3 };
  assert.equal(answer(level, t, i), null);
  assert.equal(answer(level, t.add("period-end", { clock: "20:00" }), i), "off");
  const tie = { of: "hockey-tie", team: B };
  const down = goal(tape("hockey").at({ period: 3, clock: "9:00" }), A, alder).add("stoppage", { clock: "10:20" });
  assert.equal(answer(tie, goal(down, A, alder), 1), null);
  assert.equal(answer(tie, goal(goal(down, B, alderson), B, alderson), 1), "yes");
});

test("what's asked is fair to whoever's in it: nobody who hasn't played, and no number that's been passed", () => {
  const avg = { [alder]: { GP: 10, SOG: 3.5, G: 0.5, A: 0.7 }, [birch]: { GP: 10, SOG: 3, G: 0.4, A: 0.5 }, [alderson]: { GP: 10, SOG: 3.2, G: 0.5, A: 0.5 }, 201: { GP: 10, SOG: 2.5, G: 0.3, A: 0.5 } };
  const t = tape("hockey", { avg, total: 6, edge: 0.4 }).at({ period: 1 });
  for (const [team, who] of [[A, alder], [A, birch], [B, alderson]]) shot(t, team, who, { clock: "3:00" });
  t.add("stoppage", { clock: "6:10", text: "Offside" });
  const all = S.asks(t.g, { i: t.plays.length - 1, at: 0, brk: "timeout", life: 0 });
  const two = all.filter((q) => q.kind === "two");
  assert.deepEqual(two.map((q) => q.people), [[alder, birch]], "only one of the Herons' two has been out there");
  assert.ok(all.filter((q) => q.kind === "saves").every((q) => q.ask.to >= 10));
  assert.ok(all.some((q) => q.kind === "race" && q.odds[`espn:${alder}`] > 0));
  assert.ok(all.filter((q) => q.kind === "goal").every((q) => q.ask.clock === 370 + 300), "five minutes on; the period's end is too far");
});

test("as they're read, by the clock that's on the screen", () => {
  const t = shot(shot(tape("hockey").at({ period: 2, clock: "5:00" }), A, alder), B, alderson).add("stoppage", { clock: "6:10" });
  const read = (ask) => ((s) => `${s.lead}. ${s.ask} We'll know ${S.when(ask, t.plays)}.`)(S.says(ask, called, t.plays, SIDES));
  assert.equal(read({ of: "hockey-goal", period: 2, clock: 670 }), "13:50 left in the 2nd. Does anybody score in the next 5 minutes? We'll know with 8:50 left in the 2nd.");
  assert.equal(read({ of: "hockey-man", team: A, who: `espn:${alder}`, period: 2, clock: 1200 }), "Alder has 1 shot. Does he get a shot on goal before the 2nd ends? We'll know when the 2nd ends.");
  assert.equal(read({ of: "hockey-race", who: `espn:${alder}`, and: `espn:${alderson}` }), "Shots: Alder 1, Alderson 1. Who gets a shot on goal first? We'll know when either gets one.");
  assert.equal(read({ of: "hockey-saves", team: A, who: `espn:${keeperA}`, to: 20 }), "Juniper has 1 save. Does he get to 20 by the end? We'll know by the end.");
  const race = S.says({ of: "hockey-race", who: `espn:${alder}`, and: `espn:${alderson}` }, called, t.plays, SIDES).answers;
  assert.deepEqual(race.map((a) => [a.label, a.team, a.person]), [["Alder", A, alder], ["Alderson", B, alderson]]);
});
