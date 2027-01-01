import type { Play } from "@/lib/sports/sport";
import { evenest, leadAt, OPEN, ord, otherOf, put, reach, scoreAt, sideOf, sumStat, timeOf, twoSides, type Came, type Game, type Made, type Person, type Question, type Sport, type Stop } from "./kit";

// Basketball's (the NBA's). Its breaks are on a schedule: the first two timeouts of a quarter are television's, whoever's they are (192 seconds in the middle of 2025-26's games), and every one after them is a
// short one (112). So there are eight long ones, the quarters' ends and halftime.

const QUARTER = 720;
export const clockS = (c: string | null | undefined) => ((m) => (m ? Number(m[1] ?? 0) * 60 + Number(m[2]) : 0))(/^(?:(\d+):)?(\d+(?:\.\d+)?)/.exec(c ?? ""));
const SHOT = new Set(["three", "field-goal", "miss", "blocked"]);
const LIVE = new Set([...SHOT, "turnover", "rebound", "foul", "free-throw", "jump-ball", "heave"]);
const technical = (p: Play) => /technical/i.test(p.text);
const made = (p: Play) => p.kind === "three" || p.kind === "field-goal";
const ends = (p: Play) => p.kind === "period-end" || p.kind === "end";
const GAME = 4 * QUARTER;
const goneOf = (p: Play) => (Math.min(p.period, 4) - 1) * QUARTER + QUARTER - (ends(p) ? 0 : clockS(p.clock));
/** Half-time's fifteen minutes at the least (910 seconds, one game in ten): the 3rd quarter's own comes up with three to go. */
const THIRD_MS = 12 * 60_000;

/** Who'll have the ball when play starts again, or null. (A play's own `spot.ball` goes back to whoever scored at the first line after a basket: wrong at three timeouts in four. This is right at 98 in 100.) */
export function ballAfter(g: Game, i: number): string | null {
  const ps = g.plays;
  if (ends(ps[i])) {
    // The 2nd and 3rd quarters are whoever lost the tip's, and the 4th whoever won it's.
    const tip = ps[0]?.kind === "jump-ball" && ps[0].spot?.sport === "basketball" ? ps[0].spot.ball : null;
    return tip ? (ps[i].period === 3 ? tip : otherOf(g, tip).id) : null;
  }
  let j = i;
  while (j >= 0 && !LIVE.has(ps[j].kind)) j--;
  const p = ps[j];
  if (!p?.team) return null;
  if (made(p) || p.kind === "turnover" || p.kind === "foul") return otherOf(g, p.team).id;
  if (p.kind === "free-throw") return !technical(p) && Object.values(p.deltas).some((d) => d.FTM) && /(\d) of \1/.test(p.text) ? otherOf(g, p.team).id : null;
  return p.kind === "rebound" || p.kind === "jump-ball" ? (p.spot?.sport === "basketball" ? p.spot.ball : null) : null;
}

/** Whoever's free throws are still to come at a stop: a shooting foul, a foul with five on them in the quarter, or one of two taken. A question about points would be as good as answered. */
function atTheLine(g: Game, i: number): string | null {
  const ps = g.plays;
  let j = i;
  while (j >= 0 && !LIVE.has(ps[j].kind)) j--;
  const p = ps[j];
  if (!p?.team || ends(ps[i])) return null;
  const n = /(\d) of (\d)/.exec(p.text);
  if (p.kind === "free-throw") return n && n[1] !== n[2] ? p.team : null;
  if (p.kind !== "foul" || /offensive|charge|double/i.test(p.text)) return null;
  const fouls = ps.filter((x, k) => k <= j && x.period === p.period && x.kind === "foul" && x.team === p.team && !/offensive|charge|technical|double/i.test(x.text)).length;
  return /shooting|flagrant|clear path|technical/i.test(p.text) || fouls >= 5 ? otherOf(g, p.team).id : null;
}

/** Whoever scores the most of a side's, most first. */
const scorers = (g: Game, team: string): Person[] => Object.values(g.people).filter((p) => p.team === team && (g.avg[p.id]?.GP ?? 0) >= 3 && (g.avg[p.id]?.PTS ?? 0) >= 12).sort((a, b) => g.avg[b.id].PTS - g.avg[a.id].PTS);
/** Whether he's been in this quarter or the one before, and whether the last that was said of him is that he went off. */
function floorOf(g: Game, i: number, id: string): { on: boolean; seen: boolean } {
  let on: boolean | null = null;
  let seen = false;
  for (let k = i; k >= 0 && g.plays[k].period >= g.plays[i].period - 1; k--) {
    const p = g.plays[k];
    if (!p.people.includes(id)) continue;
    seen = true;
    on ??= p.kind === "substitution" ? p.people[0] === id : true;
  }
  return { on: !!on, seen };
}
const share3 = (g: Game, team: string) => ((xs) => xs.reduce((n, a) => n + (a["3PA"] ?? 0), 0) / Math.max(1, xs.reduce((n, a) => n + (a.FGA ?? 0), 0)))(Object.values(g.people).filter((p) => p.team === team).map((p) => g.avg[p.id] ?? {}));
const makes3 = (g: Game, team: string) => Object.values(g.people).filter((p) => p.team === team).reduce((n, p) => n + (g.avg[p.id]?.["3PM"] ?? 0), 0);

/** What's over with at the next stop there is, or with the quarter: how it's said, and how many seconds of the game that usually is. */
function stretch(s: Stop, p: Play): { until: "stop" | "period"; words: string; secs: number; when: string } {
  const left = clockS(p.clock);
  if (ends(p)) return { until: "stop", words: "before the first timeout", secs: 290, when: "By the first timeout" };
  if (s.brk === "timeout") return { until: "stop", words: "before the next timeout", secs: Math.max(90, left - 240), when: "By the next timeout" };
  return { until: "period", words: "before the quarter ends", secs: left, when: `By the end of the ${ord(p.period)}` };
}
/** A point's worth of spread in what somebody scores. */
const VAR = 2.6;

export const basketball: Sport = {
  league: "basketball/nba",
  stops(g) {
    const ps = g.plays;
    const out: Stop[] = [{ i: -1, at: timeOf(ps.find((p) => p.at)) - 3 * 60_000, brk: "opens", where: "tv" }];
    let [period, n] = [0, 0];
    ps.forEach((p, i) => {
      if (p.period > 4) return;
      if (p.period !== period) [period, n] = [p.period, 0];
      if (p.kind === "timeout") {
        n++;
        out.push({ i, at: timeOf(p), brk: n === 1 ? "timeout" : n === 2 ? "second" : "more", where: n <= 2 ? "tv" : "short" });
      }
      if (p.kind === "period-end" && p.period < 4) {
        out.push({ i, at: timeOf(p), brk: p.period === 2 ? "half" : "quarter", where: "tv" });
        if (p.period === 2) out.push({ i, at: timeOf(p) + THIRD_MS, brk: "again", where: "tv" });
      }
    });
    return out;
  },
  last: (g, s) => s.brk === "second" && g.plays[s.i].period === 4,
  late: (g, s) => s.i >= 0 && g.plays[s.i].period >= 4 && !ends(g.plays[s.i]) && clockS(g.plays[s.i].clock) < 120,
  quick(g, s) {
    if (s.brk === "opens") return ["opens"];
    // (Twenty apart in the 4th and nobody's waiting to see who's ahead: only who shoots what.)
    if (g.plays[s.i].period === 4 && Math.abs(leadAt(g, s.i, g.sides[0].id)) >= 20) return ["first", "three"];
    return ["man", "trip", "run", "three", "first"];
  },
  long(g, s) {
    if (s.brk === "opens" || s.brk === "again") return [];
    const apart = Math.abs(leadAt(g, s.i, g.sides[0].id));
    const p = g.plays[s.i];
    if (s.brk === "half") return ["half", "player"];
    if (s.brk === "quarter") return p.period === 3 ? (apart >= 20 ? ["player"] : ["quarter", "margin", "back", "player"]) : ["quarter", "player"];
    return p.period === 4 ? (apart >= 20 ? [] : ["back", "margin", "player"]) : ["player"];
  },
  // Two games timed live (November 30, 2026): what ESPN took to have each timeout and each quarter's end, and the twelve seconds football's take more than that to be up.
  lags: [45, 55, 28, 30, 39, 35, 46, 35, 28, 56, 59, 33, 24, 20, 39, 39].map((s) => s + 12),
  rests: (g) => ((i, k) => (i < 0 || k < 0 ? [] : [[timeOf(g.plays[i]), timeOf(g.plays[k])] as [number, number]]))(g.plays.findIndex((p) => p.kind === "period-end" && p.period === 2), g.plays.findIndex((p) => p.period === 3)),
  lateChips: (g, q) => q.i >= 0 && (g.plays[q.i].period === 4 || (g.plays[q.i].period === 3 && ends(g.plays[q.i]))),
  far: (g, q) => (q.i < 0 ? 0 : goneOf(g.plays[q.i]) / GAME),
  starts: (g, i) => g.plays.findIndex((p, k) => k > i && LIVE.has(p.kind)),

  asks(g, s) {
    const [away, home] = g.sides;
    const out: Made[] = [];
    const fav = -(g.homeBy ?? 0) / 10;
    if (s.brk === "opens") return [put({ kind: "opens", quick: true, lead: `${away.short} at ${home.short}`, ask: "Who scores first?", short: "Who scores first?", when: "At the first basket" }, "b.opens", [1, fav], twoSides(g))];
    const p = g.plays[s.i];
    const between = ends(p);
    const left = between ? 0 : clockS(p.clock);
    const gone = goneOf(p);
    const ball = ballAfter(g, s.i);
    const way = stretch(s, p);
    const line = atTheLine(g, s.i);
    const q = between ? p.period + 1 : p.period;
    const time = between ? (s.brk === "half" || s.brk === "again" ? "Halftime" : `End of the ${ord(p.period)}`) : `${p.clock?.replace(/\.\d$/, "")} left in the ${ord(p.period)}`;
    if (ball) {
      const side = sideOf(g, ball);
      const up = ball === away.id ? fav : -fav;
      if (!line) out.push(put({ kind: "trip", quick: true, team: ball, lead: `${side.short} ball`, ask: "Do they score this time down?", short: `${side.short} score?`, when: "This time down the floor" }, "b.trip", [1, up]));
      out.push(put({ kind: "first", quick: true, team: ball, lead: `${side.short} ball`, ask: "First shot: a two or a three?", short: "First shot: two or three?", when: "On the first shot" }, "b.first", [1, (share3(g, ball) - 0.42) * 10], [{ value: "two", label: "Two" }, { value: "three", label: "Three" }]));
    }
    const has = ball ? (ball === away.id ? 1 : -1) : 0;
    out.push(put({ kind: "three", quick: true, lead: ball ? `${sideOf(g, ball).short} ball` : time, ask: "Who hits the next three?", short: "Who hits the next three?", when: "On the next three" }, "b.three", [1, has, fav, (makes3(g, away.id) - makes3(g, home.id)) / 5], twoSides(g)));
    if (way.secs >= 90) {
      out.push(put({ kind: "run", quick: true, lead: time, ask: `Who scores more ${way.words}?`, short: "Who scores more?", when: way.when, by: { until: way.until } }, "b.run", [1, fav * Math.sqrt(way.secs / 250)], twoSides(g)));
      for (const side of g.sides)
        for (const who of scorers(g, side.id).slice(0, 2)) {
          const f = floorOf(g, s.i, who.id);
          if (!f.seen || line === side.id) continue;
          const n = sumStat(g.plays, 0, s.i, who.id, "PTS");
          out.push(put({ kind: "man", quick: true, team: side.id, people: [who.id], lead: `${who.called} has ${n || "no"} ${n === 1 ? "point" : "points"}${n ? "" : " yet"}`, ask: `Does he score ${way.words}?`, short: `${who.called} scores?`, when: way.when, by: { until: way.until } }, "b.man", [1, g.avg[who.id].PTS / 10 - 2, f.on ? 1 : 0, between && q % 2 === 0 ? 1 : 0, way.secs / 200 - 1]));
        }
    }
    // ---- longer ----
    if (between) {
      if (p.period !== 2) out.push(put({ kind: "quarter", quick: false, lead: time, ask: `Who wins the ${ord(q)} quarter?`, short: `Who wins the ${ord(q)}?`, when: `When the ${ord(q)} ends`, by: { period: q } }, "b.quarter", [1, fav], twoSides(g)));
      else out.push(put({ kind: "half", quick: false, lead: time, ask: "Who wins the 2nd half?", short: "Who wins the 2nd half?", when: "At the end" }, "b.half", [1, fav], twoSides(g)));
    }
    const byHalf = q <= 2 && (between ? QUARTER : left + (q === 1 ? QUARTER : 0)) >= 420;
    const secs = (byHalf ? GAME / 2 : GAME) - gone;
    const part = { end: byHalf ? "half" : "end", words: byHalf ? "by halftime" : "tonight", when: byHalf ? "By halftime" : "By the end" };
    if (secs >= 300 && !(q === 2 && !byHalf)) {
      const all = g.sides.map((side) => scorers(g, side.id).filter((w) => floorOf(g, s.i, w.id).seen).slice(0, 3).map((who) => ((n) => ({ who, n, come: (((g.avg[who.id].PTS * 1.5 + n) / (1.5 + gone / GAME)) * secs) / GAME }))(sumStat(g.plays, 0, s.i, who.id, "PTS"))));
      for (const x of all.flat()) {
        const z = (to: number) => [1, (to - 0.5 - x.n - x.come) / Math.sqrt(VAR * x.come + 1)];
        const to = evenest([5, 10, 15, 20, 25, 30, 35, 40, 45, 50].filter((t) => t >= x.n + 3), (t) => reach("b.player", z(t)[1]));
        if (to && x.come >= 3) out.push(put({ kind: "player", quick: false, team: x.who.team, people: [x.who.id], lead: `${x.who.called} has ${x.n || "no"} ${x.n === 1 ? "point" : "points"}${x.n ? "" : " yet"}`, ask: `Does he get to ${to} ${part.words}?`, short: `${x.who.called} to ${to}${byHalf ? " by halftime" : ""}?`, when: part.when, by: { to, until: part.end } }, "b.player", z(to)));
      }
    }
    const ahead = leadAt(g, s.i, away.id) > 0 ? away : home;
    const by = Math.abs(leadAt(g, s.i, away.id));
    if (q === 4 && by > 0) {
      const rest = GAME - gone;
      const up = (ahead.id === away.id ? fav : -fav) * 10;
      const sd = 12.5 * Math.sqrt(rest / GAME) + 1;
      const z = (k: number) => [1, (k - 0.5 - by - (up * rest) / GAME) / sd];
      const k = evenest([5, 10, 15, 20], (n) => reach("b.margin", z(n)[1]));
      if (k) out.push(put({ kind: "margin", quick: false, team: ahead.id, lead: `${ahead.short} by ${by}`, ask: `Do they win by ${k} or more?`, short: `${ahead.short} win by ${k} or more?`, when: "At the end", by: { to: k } }, "b.margin", z(k)));
      if (by <= 12) {
        const t = otherOf(g, ahead.id);
        out.push(put({ kind: "back", quick: false, team: t.id, lead: `${t.short} down ${by}`, ask: "Do they get the lead before it’s over?", short: `${t.short} get the lead?`, when: "By the end" }, "b.back", [1, by / sd, -up / 10]));
      }
    }
    return out;
  },

  cameOf(g, q, upto, done) {
    const ps = g.plays;
    const end = (answer: Came["answer"], i: number): Came => ({ answer, i, at: timeOf(ps[i]) });
    const none = (): Came => (done ? end("off", upto) : OPEN);
    const [away, home] = g.sides;
    const from = q.i + 1;
    const gain = (i: number, team: string) => scoreAt(g, i, team) - (i ? scoreAt(g, i - 1, team) : 0);
    const first = (f: (p: Play, i: number) => boolean) => {
      for (let i = from; i <= upto; i++) if (f(ps[i], i)) return i;
      return -1;
    };
    /** Where its stretch is over: the next stop, a quarter's end, the half, the game. */
    const until = () => (q.by.until === "stop" ? first((p) => p.kind === "timeout" || ends(p)) : q.by.until === "period" ? first((p) => ends(p)) : q.by.until === "half" ? first((p) => ends(p) && p.period >= 2) : -1);
    const over = () => ((i) => (i >= 0 ? i : done ? upto : -1))(until());
    switch (q.kind) {
      case "opens": {
        const i = first((_, k) => gain(k, away.id) > 0 || gain(k, home.id) > 0);
        return i < 0 ? none() : end(gain(i, away.id) > 0 ? away.id : home.id, i);
      }
      case "three": {
        const i = first((p) => p.kind === "three");
        return i < 0 ? none() : end(ps[i].team!, i);
      }
      case "first": {
        const i = first((p) => SHOT.has(p.kind) || ends(p));
        return i < 0 ? none() : ends(ps[i]) ? end("off", i) : end(Object.values(ps[i].deltas).some((d) => d["3PA"]) ? "three" : "two", i);
      }
      case "trip": {
        for (let i = from; i <= upto; i++) {
          const p = ps[i];
          if (ends(p)) return end("no", i);
          if (technical(p)) continue;
          if (gain(i, q.team!) > 0) return end("yes", i);
          if (p.kind === "turnover" && p.team === q.team) return end("no", i);
          if ((p.kind === "rebound" || SHOT.has(p.kind) || p.kind === "turnover") && p.team !== q.team) return end("no", i);
        }
        return none();
      }
      case "run": {
        const i = over();
        if (i < 0) return OPEN;
        const [a, h] = [away, home].map((s) => scoreAt(g, i, s.id) - scoreAt(g, q.i, s.id));
        return end(a === h ? "off" : a > h ? away.id : home.id, i);
      }
      case "man": {
        const stop = until();
        const i = first((p, k) => (stop < 0 || k <= stop) && (p.deltas[q.people[0]]?.PTS ?? 0) > 0);
        return i >= 0 ? end("yes", i) : stop >= 0 ? end("no", stop) : none();
      }
      case "player": {
        let n = sumStat(ps, 0, q.i, q.people[0], "PTS");
        const stop = until();
        const i = first((p, k) => (stop < 0 || k <= stop) && (n += p.deltas[q.people[0]]?.PTS ?? 0) >= Number(q.by.to));
        const last = over();
        return i >= 0 ? end("yes", i) : last >= 0 ? end("no", last) : OPEN;
      }
      case "quarter": {
        const i = first((p) => ends(p) && p.period === q.by.period);
        if (i < 0) return none();
        const [a, h] = [away, home].map((s) => scoreAt(g, i, s.id) - scoreAt(g, q.i, s.id));
        return end(a === h ? "off" : a > h ? away.id : home.id, i);
      }
      case "half": {
        if (!done) return OPEN;
        const [a, h] = [away, home].map((s) => scoreAt(g, upto, s.id) - scoreAt(g, q.i, s.id));
        return end(a === h ? "off" : a > h ? away.id : home.id, upto);
      }
      case "margin":
        return done ? end(leadAt(g, upto, q.team!) >= Number(q.by.to) ? "yes" : "no", upto) : OPEN;
      case "back": {
        const i = first((_, k) => leadAt(g, k, q.team!) > 0);
        return i >= 0 ? end("yes", i) : done ? end("no", upto) : OPEN;
      }
    }
    return none();
  },
  standing(g: Game, q: Question, upto: number) {
    return q.kind === "player" ? { now: sumStat(g.plays, 0, upto, q.people[0], "PTS"), to: Number(q.by.to), unit: "points" } : null;
  },
};
