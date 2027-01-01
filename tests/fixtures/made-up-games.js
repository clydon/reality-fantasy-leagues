// Made-up games of basketball, hockey and baseball, as the app's readers leave them (Sport.timeline): for the questions at a game's breaks (tests/ask-breaks.test.js, ask-basketball, ask-hockey,
// ask-baseball). Nobody in them is anybody, and nothing in them was ever played. The same seed gives the same game.
//   tape(sport)          an empty one to write by hand: `t.add("three", { team: "1", who: "a1", pts: 3, clock: "7:12" })`. `t.at({ period: 4 })` sets what the next ones have.
//   hoops({ ... })       a whole game, start to end. `ends`: "regulation" (the default), "overtime", or the period it's stopped in, part of the way through.
//   rink({ ... })        the same, and "shootout"
//   diamond({ ... })     the same, and "extras"
const START = Date.parse("2027-01-01T00:00:00Z");
const SIDES = [{ id: "1", short: "Otters" }, { id: "2", short: "Herons" }];
const NAMES = ["Alder", "Birch", "Cedar", "Dogwood", "Elm", "Fir", "Ginkgo", "Hazel", "Ironwood", "Juniper"];
const PEOPLE = Object.fromEntries(SIDES.flatMap((s, k) => NAMES.map((n, i) => ({ id: `${s.id}0${i}`, name: `${"ABCDEFGHIJ"[i]}. ${n}${k ? "son" : ""}`, called: `${n}${k ? "son" : ""}`, team: s.id }))).map((p) => [p.id, p]));
const other = (team) => (team === "1" ? "2" : "1");
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
function dice(seed) {
  let x = seed * 2654435761;
  return () => ((x = Math.imul(x ^ (x >>> 15), 2246822519) + 1), ((x ^= x >>> 13) >>> 0) / 4294967296);
}

function tape(sport, more = {}, usual = 20) {
  let t = START;
  const score = { 1: 0, 2: 0 };
  const has = { period: 1, half: null, clock: null };
  const plays = [];
  const self = {
    plays,
    score,
    g: { sides: SIDES, plays, people: PEOPLE, total: null, homeBy: null, edge: null, avg: {}, ...more },
    at: (o) => (Object.assign(has, o), self),
    /** `who` with `did`: what it adds to him ({ PTS: 2 }); `line`: more people's. `wait`: seconds since the last (`usual`, where it isn't said). */
    add(kind, { team = null, who, did, line = {}, pts = 0, wait = usual, text = "", clock, spot, ...rest } = {}) {
      t += wait * 1000;
      if (pts) score[team] += pts;
      if (clock !== undefined) has.clock = clock;
      plays.push({ id: `zt${plays.length}`, at: new Date(t).toISOString(), ...has, text, kind, team, unit: null, people: who ? [who, ...Object.keys(line)] : Object.keys(line), score: { ...score }, deltas: { ...(who && did ? { [who]: did } : {}), ...line }, spot: { sport, ...spot }, ...rest });
      return self;
    },
  };
  return self;
}

function hoops({ seed = 1, ends = "regulation" } = {}) {
  const roll = dice(seed);
  const t = tape("basketball", { total: 224, homeBy: 3, avg: Object.fromEntries(Object.keys(PEOPLE).map((id) => ((i) => [id, { GP: 20, PTS: 27 - 3 * i, FGA: 18 - 2 * i, "3PA": 7 - i * 0.7, "3PM": 2.5 - 0.25 * i }])(Number(id[2])))) });
  let team = "1";
  t.add("jump-ball", { team, clock: "12:00", spot: { ball: team } });
  for (let q = 1; q <= (ends === "overtime" ? 5 : 4); q++) {
    t.at({ period: q });
    const calls = [420, 190, 60];
    for (let c = (q > 4 ? 300 : 720) - 15; c > 0; c -= 12 + Math.floor(roll() * 10)) {
      const clock = mmss(c);
      if (ends === q && c < 300) return t;
      if (calls.length && c < calls[0]) (calls.shift(), t.add("timeout", { team, clock, spot: { ball: team } }));
      const who = `${team}0${Math.floor(roll() * roll() * 10)}`;
      const [three, made] = [roll() < 0.38, roll() < 0.46];
      // (A regulation that's to go on is level at its end.)
      const level = ends === "overtime" && q === 4 && c < 30;
      if (level) {
        const [up, down] = t.score[1] > t.score[2] ? ["1", "2"] : ["2", "1"];
        const n = t.score[up] - t.score[down];
        if (n) t.add("field-goal", { team: down, who: `${down}00`, did: { PTS: n, FGA: 1, FGM: 1 }, pts: n, clock, spot: { ball: up } });
        break;
      }
      if (made) t.add(three ? "three" : "field-goal", { team, who, did: { PTS: three ? 3 : 2, FGA: 1, FGM: 1, ...(three ? { "3PA": 1, "3PM": 1 } : {}) }, pts: three ? 3 : 2, clock, spot: { ball: other(team) } });
      else t.add("miss", { team, who, did: { FGA: 1, ...(three ? { "3PA": 1 } : {}) }, clock, spot: { ball: null } }).add("rebound", { team: other(team), who: `${other(team)}05`, did: { REB: 1 }, wait: 2, clock, spot: { ball: other(team) } });
      team = other(team);
    }
    t.add("period-end", { clock: "0.0", text: `End of the ${q}`, wait: 5 });
    if (q < 4 || ends === "overtime") t.add("substitution", { wait: q === 2 ? 900 : 150 });
  }
  return t.add("end", { clock: "0.0", text: "End of Game", wait: 1 });
}

function rink({ seed = 1, ends = "regulation" } = {}) {
  const roll = dice(seed);
  const t = tape("hockey", { total: 6, edge: 0.3, avg: Object.fromEntries(Object.keys(PEOPLE).map((id) => ((i) => [id, { GP: 20, SOG: 3.4 - 0.3 * i, G: 0.4 - 0.04 * i, A: 0.6 - 0.05 * i }])(Number(id[2])))) }, 45);
  const keeper = { 1: "109", 2: "209" };
  const goal = (team, who, more = {}) => t.add("goal", { team, who, did: { G: 1, SOG: 1 }, line: { [keeper[other(team)]]: { GA: 1 } }, pts: 1, ...more });
  for (let q = 1; q <= (ends === "overtime" || ends === "shootout" ? 4 : 3); q++) {
    t.at({ period: q }).add("period-start", { clock: "0:00", wait: q === 1 ? 0 : 1080 }).add("faceoff", { team: roll() < 0.5 ? "1" : "2", who: "100", wait: 5 });
    for (let c = 20; c < (q > 3 ? 300 : 1200); c += 15 + Math.floor(roll() * 30)) {
      const clock = mmss(c);
      if (ends === q && c > 700) return t;
      const team = roll() < 0.5 ? "1" : "2";
      const who = `${team}0${Math.floor(roll() * roll() * 9)}`;
      const r = roll();
      if (q > 3 && ends === "overtime" && c > 150) {
        goal(team, who, { clock });
        return t.add("period-end", { clock, wait: 1 }).add("end-of-game", { clock, wait: 1 });
      }
      if (r < 0.03 && q <= 3) goal(team, who, { clock }).add("faceoff", { team, who: "100", wait: 45 });
      else if (r < 0.5) t.add("shot-on-goal", { team, who, did: { SOG: 1 }, line: { [keeper[other(team)]]: { SV: 1 } }, clock });
      else if (r < 0.54) t.add("penalty", { team, who, did: { PN: 1, PIM: 2 }, clock, wait: 15 }).add("faceoff", { team, who: "100", wait: 40 });
      else if (r < 0.75) t.add("stoppage", { text: roll() < 0.3 ? "Icing" : "Puck in netting", clock }).add("faceoff", { team, who: "100", clock, wait: 30 });
      else t.add("hit", { team, who, did: { HIT: 1 }, clock });
    }
    const n = t.score[1] - t.score[2];
    if (q === 3 && ends !== "regulation" && n) for (let k = 0; k < Math.abs(n); k++) goal(n > 0 ? "2" : "1", n > 0 ? "200" : "100", { clock: "19:50", wait: 2 });
    if (q === 3 && ends === "regulation" && !n) goal("1", "100", { clock: "19:50", wait: 2 });
    t.add("period-end", { clock: q > 3 ? "5:00" : "20:00", wait: 5 });
  }
  if (ends === "shootout") {
    t.at({ period: 5 }).add("period-start", { clock: null, shootout: true, wait: 120 });
    for (const [team, kind] of [["1", "shot-on-goal"], ["2", "shot-missed"], ["1", "shootout-goal"], ["2", "shot-on-goal"]]) t.add(kind, { team, who: `${team}01`, did: kind === "shootout-goal" ? { SOGOAL: 1 } : {}, shootout: true });
    return t.add("shootout-end", { team: "1", pts: 1, shootout: true }).add("period-end", { shootout: true, wait: 1 }).add("end-of-game", { shootout: true, wait: 1 });
  }
  return t.add("end-of-game", { clock: "20:00", wait: 1 });
}

function diamond({ seed = 1, ends = "regulation", half: endsHalf = "bottom" } = {}) {
  const roll = dice(seed);
  const t = tape("baseball", { total: 8.5, edge: -0.2, avg: Object.fromEntries(Object.keys(PEOPLE).map((id) => ((i) => [id, i === 9 ? { GP: 12, PK: 6, OUTS: 17 } : { GP: 40, H: 1.3 - 0.08 * i, PA: 4.3 }])(Number(id[2])))) });
  const up = { 1: 0, 2: 0 };
  const due = (team) => Array.from({ length: 9 }, (_, k) => `${team}0${(up[team] + k) % 9}`);
  const begun = new Set();
  for (let n = 1; n <= 15; n++)
    for (const half of ["top", "bottom"]) {
      const team = half === "top" ? "1" : "2";
      const arm = `${other(team)}09`;
      if (half === "bottom" && n >= 9 && t.score[2] > t.score[1]) return t;
      t.at({ period: n, half });
      let outs = 0;
      const spot = (who, more = {}) => ({ outs, bases: [false, false, false], balls: 0, strikes: 0, pitcher: arm, batter: who, ...more });
      t.add("inning", { team, wait: 120, spot: spot(null, { next: { half, inning: n, due: due(team) } }) });
      while (outs < 3) {
        if (ends === n && half === endsHalf && outs === 1) return t;
        const who = due(team)[0];
        t.add("at-bat", { team, who, line: begun.has(arm) ? {} : { [arm]: { GS: 1 } }, spot: spot(who) });
        begun.add(arm);
        for (let k = 1 + Math.floor(roll() * 5); k > 0; k--) t.add(roll() < 0.38 ? "ball" : "strike", { team: other(team), who: arm, did: { PC: 1 }, spot: spot(who) });
        const r = roll();
        up[team]++;
        if (r < 0.05 && !(ends === "extras" && n === 9)) t.add("home-run", { team, who, did: { PA: 1, AB: 1, H: 1, HR: 1, R: 1 }, pts: 1, spot: spot(who) });
        else if (r < 0.25) t.add("single", { team, who, did: { PA: 1, AB: 1, H: 1 }, spot: spot(who) });
        else if (r < 0.33) t.add("walk", { team, who, did: { PA: 1, BB: 1 }, spot: spot(who) });
        else {
          outs++;
          t.add(r < 0.55 ? "strikeout" : "out", { team, who, did: { PA: 1, AB: 1 }, line: { [arm]: { OUTS: 1, ...(r < 0.55 ? { PK: 1 } : {}) } }, spot: spot(who, outs < 3 ? {} : { next: { half: half === "top" ? "bottom" : "top", inning: half === "top" ? n : n + 1, due: due(other(team)) } }) });
        }
        // (A 9th that's to go on is level at its end.)
        const behind = t.score[other(team)] - t.score[team];
        if (ends === "extras" && n === 9 && outs === 2 && behind > 0) t.add("single", { team, who: due(team)[0], did: { PA: 1, AB: 1, H: 1 }, pts: behind, spot: spot(due(team)[0]) });
        if (half === "bottom" && n >= 9 && t.score[2] > t.score[1]) return t;
      }
      if (half === "bottom" && n >= 9 && t.score[1] !== t.score[2]) return t;
    }
  return t;
}

module.exports = { SIDES, PEOPLE, tape, hoops, rink, diamond };
