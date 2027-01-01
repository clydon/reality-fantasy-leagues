// Each play's Spot (src/lib/sports/sport.ts; set by each sport's reader for the live view's strip, live-strip.tsx): where the game
// stands once it's happened. On the recorded games (tests/fixtures/espn: trimmed, so no shot coordinates or counts: those come
// from the reader's own counting, and a shot without a coordinate has no place).
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });

const { sportOf } = jiti("../src/lib/sports/index.ts");
const NFL = require("./fixtures/espn/nfl-401872958.json");
const MLB = require("./fixtures/espn/mlb-401907924.json");
const NBA = require("./fixtures/espn/nba-401909093.json");
const NHL = require("./fixtures/espn/nhl-401892582.json");
const WHOSE = require("./fixtures/espn-plays/nba-whose-ball.json");
const CAUGHT = require("./fixtures/espn-plays/mlb-caught-stealing.json");

const plays = (league, summary) => sportOf(league).timeline(summary).filter((p) => !p.final);

test("football: every play says who has the ball for the next snap, where, its down and distance, and the drive so far", () => {
  const list = plays("football/nfl", NFL);
  assert.ok(list.every((p) => p.spot?.sport === "football"));
  // McCaffrey's 5-yard run from the SF 15 (2nd & 2): the next snap is SF's, 1st & 10 at the SF 20.
  const run = list.find((p) => /^C\.McCaffrey up the middle to SF 20 for 5 yards/.test(p.text));
  assert.ok(run, "the run is in the recording");
  const s = run.spot;
  assert.equal(s.ball, "25");
  assert.equal(s.yardLine, 20);
  assert.equal(s.down, 1);
  assert.equal(s.distance, 10);
  // Yard lines run 0-100 from the home side's goal line, and a drive counts its snaps from its first.
  for (const p of list) {
    if (p.spot.yardLine != null) assert.ok(p.spot.yardLine >= 0 && p.spot.yardLine <= 100, `${p.text}: ${p.spot.yardLine}`);
    if (p.spot.down == null) assert.equal(p.spot.distance, null);
  }
  assert.ok(list.some((p) => p.spot.drivePlays >= 5));
});

test("baseball: every play says who's on, the outs, the count after it, and who's pitching to whom", () => {
  const list = plays("baseball/mlb", MLB);
  assert.ok(list.every((p) => p.spot?.sport === "baseball"));
  for (const p of list) {
    const s = p.spot;
    assert.ok(s.outs >= 0 && s.outs <= 3);
    assert.ok(s.balls >= 0 && s.balls <= 3 && s.strikes >= 0 && s.strikes <= 2, `${p.text}: ${s.balls}-${s.strikes}`);
    assert.equal(s.bases.length, 3);
  }
  // A pitch's count follows its text ("Pitch 3 : Strike 2 Foul" is two strikes; "Pitch 4 : Ball 1" one ball).
  const foul = list.find((p) => /^Pitch \d+ : Strike 2 Foul/.test(p.text));
  assert.equal(foul.spot.strikes, 2);
  const ball = list.find((p) => /^Pitch \d+ : Ball 2$/.test(p.text));
  assert.equal(ball.spot.balls, 2);
  // An at-bat starts 0-0 with its batter and the pitcher.
  const ab = list.find((p) => p.kind === "at-bat" && p.spot.batter);
  assert.equal(ab.spot.balls + ab.spot.strikes, 0);
  assert.ok(ab.spot.pitcher);
  // A half-inning's third out clears the bases.
  const third = list.find((p) => p.spot.outs === 3);
  assert.deepEqual(third.spot.bases, [false, false, false]);
});

test("basketball: the ball after each play, the other side's once a possession ends, nobody's after a miss", () => {
  const list = plays("basketball/nba", NBA);
  const sides = Object.keys(list[list.length - 1].score);
  assert.ok(list.every((p) => p.spot?.sport === "basketball"));
  for (const p of list) assert.ok(p.spot.ball == null || sides.includes(p.spot.ball));
  const made = list.find((p, i) => i > 0 && p.kind !== "free-throw" && /makes/.test(p.text) && !/free throw/.test(p.text));
  assert.ok(made.spot.ball && made.spot.ball !== made.team, "a made basket gives the ball to the other side");
  const miss = list.find((p) => /misses/.test(p.text) && !/free throw/.test(p.text));
  assert.equal(miss.spot.ball, null);
});

/** The side that next shoots, turns it over or shoots a foul's free throws. */
const nextWith = (list, i) => list.slice(i + 1).find((p) => ["three", "field-goal", "miss", "blocked", "turnover"].includes(p.kind) || (p.kind === "free-throw" && !/technical/.test(p.text)));

test("basketball: play stopped, the ball is whoever's will have it next, never the scorer's again (a timeout after his basket)", () => {
  const list = plays("basketball/nba", NBA);
  const timeouts = list.map((p, i) => [p, i]).filter(([p]) => p.kind === "timeout");
  assert.equal(timeouts.length, 10);
  for (const [p, i] of timeouts) assert.equal(p.spot.ball, nextWith(list, i).team, `${p.period} ${p.clock} ${p.text}`);
  // A substitution after a basket, the same.
  const subs = list.map((p, i) => [p, i]).filter(([p, i]) => i && p.kind === "substitution" && ["three", "field-goal"].includes(list[i - 1].kind));
  assert.ok(subs.length);
  for (const [p, i] of subs) assert.equal(p.spot.ball, nextWith(list, i).team, `${p.period} ${p.clock} ${p.text}`);
});

test("basketball: a quarter's end says who starts the next, by the opening tip; before overtime, and in college, nothing", () => {
  const list = plays("basketball/nba", NBA);
  const ends = list.map((p, i) => [p, i]).filter(([p]) => p.kind === "period-end" && p.period < 4);
  assert.equal(ends.length, 3);
  for (const [p, i] of ends) assert.equal(p.spot.ball, nextWith(list, i).team, `the end of quarter ${p.period}`);
  for (const p of list) if (p.kind === "end" || (p.kind === "period-end" && p.period >= 4)) assert.ok(!("ball" in p.spot));
  const college = plays("basketball/mens-college-basketball", require("./fixtures/espn/ncaam-401820165.json"));
  for (const p of college) if (p.kind === "period-end") assert.ok(!("ball" in p.spot));
});

test("basketball: real stops that read wrong before, and a call overturned, where nothing says whose it is", () => {
  for (const c of WHOSE.cases) {
    const list = plays("basketball/nba", { header: { id: c.event, competitions: [{ competitors: c.sides.map((id, n) => ({ homeAway: n ? "away" : "home", team: { id } })) }] }, plays: c.plays });
    const { spot } = list[list.length - 1];
    if (c.ball === null) assert.ok(!("ball" in spot), c.name);
    else {
      assert.equal(spot.ball, c.ball, c.name);
      assert.equal(c.next.team, c.ball, `${c.name}: it was theirs (${c.next.text})`);
    }
  }
});

test("baseball: between innings, the half that's coming and who's due up, in order; never during one, nor after the last out", () => {
  const list = plays("baseball/mlb", MLB);
  let breaks = 0;
  list.forEach((p, i) => {
    const { next } = p.spot;
    const k = list.findIndex((x, n) => n > i && x.kind === "at-bat");
    const since = list.slice(0, i + 1).reverse().find((x) => x.kind === "at-bat" || x.kind === "inning");
    if (p.spot.outs < 3 && since?.kind !== "inning") return assert.equal(next, undefined, `during an inning: ${p.text}`);
    if (k < 0) return assert.equal(next, undefined, "the game's last out");
    assert.deepEqual([next.half, next.inning], [list[k].half, list[k].period], p.text);
    // (The whole nine: the strip shows three, and who's up fourth or fifth is asked about, ask-baseball.ts.)
    assert.equal(new Set(next.due).size, 9);
    if (p.spot.outs === 3) breaks++;
    // Who came up first is who was due, or somebody who wasn't in the game yet.
    const up = list[k].spot.batter;
    if (up !== next.due[0]) assert.ok(!list.slice(0, i + 1).some((x) => x.people.includes(up)), `${p.text}: ${up} up, ${next.due[0]} due`);
  });
  assert.ok(breaks >= 16);
  // Somebody who comes in later isn't due before he's in: the third place in New York's order was three people's.
  const [starts, ...subs] = ["39642", "33247"];
  const due = (inning) => list.find((p) => p.spot.outs === 3 && p.half === "top" && p.period === inning).spot.next.due;
  assert.ok(due(1).includes(starts));
  assert.ok(subs.every((id) => !due(1).includes(id)));
});

test("baseball: an inning that ends on a runner leaves the batter up first in the next; no batting order, only the half", () => {
  const list = plays("baseball/mlb", CAUGHT);
  const out = list.find((p) => p.kind === "caught-stealing" && p.spot.outs === 3);
  const back = list.filter((p) => p.spot.outs === 3 && p.half === "bottom").pop();
  assert.equal(back.spot.next.due[0], out.spot.batter);
  assert.equal(list[list.length - 1].spot.batter, out.spot.batter, "and he was");
  const s = JSON.parse(JSON.stringify(CAUGHT));
  for (const t of s.boxscore.players) for (const x of t.statistics) for (const a of x.athletes) delete a.batOrder;
  const bare = plays("baseball/mlb", s).find((p) => p.spot.outs === 3).spot.next;
  assert.deepEqual(bare, { half: "bottom", inning: 6, due: [] });
});

test("hockey: a play's strength says who's on a power play; a shot without a coordinate has no place", () => {
  const list = plays("hockey/nhl", NHL);
  assert.ok(list.every((p) => p.spot?.sport === "hockey"));
  const teams = Object.keys(list[list.length - 1].score);
  for (const p of list) if (p.spot.powerPlay !== undefined) assert.ok(p.spot.powerPlay === null || teams.includes(p.spot.powerPlay));
  assert.ok(list.some((p) => p.spot.powerPlay === null), "even strength is said");
  assert.ok(list.every((p) => p.spot.shot === null), "the recording keeps no coordinates");
});

test("football with ESPN's ends (live): a turnover's end is the next snap, a new drive; a score's filler end and a marker's are passed over", () => {
  const s = JSON.parse(JSON.stringify(NFL));
  const drives = s.drives.previous;
  const d = drives.findIndex((x, i) => i > 0 && x.plays.some((p) => /punts/.test(p.text)) && drives[i + 1]);
  const punt = drives[d].plays.find((p) => /punts/.test(p.text));
  const kicking = String(punt.start.team.id);
  const other = String(drives[d + 1].team.id);
  // A punt into the end zone: ESPN's end is the other side's 1st & 10 at their 20 (whatever the next play's start says).
  punt.end = { team: { id: other }, yardLine: 50, down: 1, distance: 10 };
  const list = plays("football/nfl", s);
  const at = list.find((p) => p.id === String(punt.id));
  assert.deepEqual([at.spot.ball, at.spot.yardLine, at.spot.down, at.spot.distance, at.spot.drivePlays], [other, 50, 1, 10, 0]);
  assert.notEqual(other, kicking);
  // A score's end (down -1, in an end zone) is ESPN's filler: the spot comes from the next play instead.
  const s2 = JSON.parse(JSON.stringify(NFL));
  const td = s2.drives.previous.flatMap((x) => x.plays).find((p) => /TOUCHDOWN/.test(p.text) && !/NULLIFIED/.test(p.text));
  td.end = { team: { id: td.start.team.id }, yardLine: 100, down: -1, distance: 1 };
  const after = plays("football/nfl", s2).find((p) => p.id === String(td.id));
  assert.ok(after.spot.yardLine > 0 && after.spot.yardLine < 100, `not in the end zone (${after.spot.yardLine})`);
  assert.ok(after.spot.down == null || (after.spot.down >= 1 && after.spot.down <= 4));
  // A marker (the end of a quarter, a timeout) keeps the spot before it.
  const all = plays("football/nfl", NFL);
  const i = all.findIndex((p, k) => k > 0 && /^Timeout/i.test(p.text));
  assert.deepEqual(all[i].spot, all[i - 1].spot);
});

test("hockey: a minor gives the other side a power play from its moment, ending with its two minutes or a power-play goal", () => {
  const list = plays("hockey/nhl", NHL);
  const teams = Object.keys(list[list.length - 1].score);
  const pen = list.find((p) => p.kind === "penalty" && p.team && !/coincidental|misconduct/i.test(p.text));
  assert.ok(pen, "a penalty in the recording");
  const other = teams.find((t) => t !== pen.team);
  assert.equal(pen.spot.powerPlay, other, `${pen.text}: ${other}'s power play`);
  const secs = (c) => Number(c.split(":")[0]) * 60 + Number(c.split(":")[1]);
  const later = list.find((p) => p.period === pen.period && p.clock && secs(p.clock) >= secs(pen.clock) + 125);
  if (later) assert.notEqual(later.spot.powerPlay, other, "over after its two minutes");
});

test("football: a flag on a play says the side it's on, who, the foul, its yards and the spot they're walked off from", () => {
  const list = plays("football/nfl", NFL);
  const flagged = list.filter((p) => p.spot.flag);
  assert.ok(flagged.length >= 15, "the recording's flags are read");
  // A false start, no play: the yards walked off from the line, 5 back (SF is the home side, 25; the SF 20 is 20).
  const fs = list.find((p) => /^PENALTY on SF-C\.McKivitz, False Start/.test(p.text));
  assert.deepEqual(fs.spot.flag, { team: "25", person: null, name: "C.McKivitz", foul: "False Start", yards: 5, from: 20, call: "accepted" });
  assert.equal(fs.spot.yardLine, 15);
  // On a side, nobody named.
  const men = list.find((p) => /Defensive Too Many Men on Field/.test(p.text)).spot.flag;
  assert.equal(men.team, "25");
  assert.equal(men.name, null);
  assert.equal(men.yards, 5);
  // Declined: no yards and no spot; who's named, and the box score knows them.
  const declined = list.find((p) => /Penalty on ARZ-D\.Burke, Defensive Holding, declined/.test(p.text)).spot.flag;
  assert.equal(declined.call, "declined");
  assert.equal(declined.yards, null);
  assert.equal(declined.from, null);
  assert.ok(declined.person, "D.Burke is in the box score");
  // A spot foul: the yards from where the foul was (19, to the SF 1).
  const dpi = list.find((p) => /PENALTY on SF-D\.Lenoir, Defensive Pass Interference, 19 yards/.test(p.text));
  assert.equal(dpi.spot.flag.yards, 19);
  assert.equal(dpi.spot.flag.from, 20);
  assert.equal(dpi.spot.yardLine, 1);
  // Between downs: the yards, but no spot to walk them from.
  const between = list.find((p) => /enforced between downs/.test(p.text)).spot.flag;
  assert.equal(between.yards, 15);
  assert.equal(between.from, null);
  // A play with an accepted flag and a declined one shows the accepted one.
  const two = list.find((p) => /P\.Johnson, Offensive Holding.*T\.McBride, Offensive Offside, declined/.test(p.text)).spot.flag;
  assert.equal(two.name, "P.Johnson");
  assert.equal(two.call, "accepted");
  // A play with no flag has none.
  assert.ok(list.some((p) => !p.spot.flag && /pass short/.test(p.text)));
});

test("football: offsetting fouls, and ESPN's own penalty when the words can't be read", () => {
  const { flagOf } = jiti("../src/lib/sports/football.ts");
  const c = { codeOf: (k) => ({ NYG: "19", DAL: "6" })[k] ?? null, xOf: () => 35 };
  const off = flagOf({}, "PENALTY on NYG-K.Thibodeaux, Unnecessary Roughness, offsetting, enforced at NYG 35 - No Play. PENALTY on DAL-T.Smith, Unnecessary Roughness, offsetting.", c);
  assert.equal(off.call, "offsetting");
  assert.equal(off.yards, null);
  const espn = flagOf({ penalty: { yards: 10, type: { text: "Offensive Holding" }, status: { slug: "accepted" } } }, "A play whose words say nothing of it.", c);
  assert.deepEqual(espn, { team: null, person: null, name: null, foul: "Offensive Holding", yards: 10, from: null, call: "accepted" });
  assert.equal(flagOf({}, "C.McCaffrey up the middle to SF 20 for 5 yards (N.Muse).", c), null);
  // "TOUCHDOWN NULLIFIED by Penalty" names no flag of its own; the PENALTY after it does.
  const nullified = flagOf({}, "B.Purdy scrambles left end for 45 yards, TOUCHDOWN NULLIFIED by Penalty.PENALTY on DAL-G.Kittle, Offensive Holding, 10 yards, enforced at NYG 10.", c);
  assert.equal(nullified.name, "G.Kittle");
  assert.equal(nullified.yards, 10);
});
