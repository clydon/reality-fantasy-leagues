import type { Play } from "@/lib/sports/sport";
import { evenest, leadAt, OPEN, ord, otherOf, put, reach, scoreAt, sideOf, sumStat, teamStat, timeOf, twoSides, type Came, type Game, type Made, type Person, type Question, type Sport, type Stop } from "./kit";

// Hockey's (the NHL's). Its breaks are on a schedule too, but nobody calls them: television's are at the first whistle after six, ten and fourteen minutes of a period, never after an icing or a goal nor while
// somebody's short a man (`tvAt`, held to how long each of 2025-26's stoppages really was). Goals are too few to be the only thing asked about: the next face-off and the next shot are known at once.

const PERIOD = 1200;
const GAME = 3 * PERIOD;
/** The clock counts up. */
const clockS = (c: string | null | undefined) => ((m) => (m ? Number(m[1]) * 60 + Number(m[2]) : 0))(/^(\d+):(\d+)/.exec(c ?? ""));
const over = (p: Play) => /^(period-end|end-of)/.test(p.kind);
const gone = (p: Play) => (over(p) ? PERIOD : clockS(p.clock));
const DEAD = /^(stoppage|period-|end-of|goal|penalty|shootout|official|other|challenge)/;
/** An intermission's eighteen minutes: the next period's own comes up with three to go. */
const AGAIN_MS = 15 * 60_000;
const MARKS = [360, 600, 840];

const powerPlay = (p: Play | undefined) => (p?.spot?.sport === "hockey" ? (p.spot.powerPlay ?? null) : null);
/** The stoppages that are television's: which of a period's three each one is. */
export function tvAt(ps: Play[]): Map<number, number> {
  const out = new Map<number, number>();
  let [period, had] = [0, 0];
  ps.forEach((p, i) => {
    if (p.period !== period) [period, had] = [p.period, 0];
    if (p.kind !== "stoppage" || p.period > 3) return;
    const t = gone(p);
    const due = MARKS.filter((m) => t >= m).length;
    // (Some say so themselves.)
    const named = /tv timeout/i.test(p.text) && had < 3;
    if (named) return void ((had = Math.max(due, had + 1)), out.set(i, Math.min(3, had)));
    if (had >= due) return;
    if (/^icing/i.test(p.text) || powerPlay(ps[i - 1]) || ps.slice(Math.max(0, i - 3), i).some((x) => x.kind === "goal" && gone(x) >= t - 2)) return;
    had = due;
    out.set(i, due);
  });
  return out;
}

const skaters = (g: Game, team: string): Person[] => Object.values(g.people).filter((p) => p.team === team && (g.avg[p.id]?.GP ?? 0) >= 3 && (g.avg[p.id]?.SOG ?? 0) >= 2).sort((a, b) => g.avg[b.id].SOG - g.avg[a.id].SOG);
const points = (g: Game, id: string) => (g.avg[id]?.G ?? 0) + (g.avg[id]?.A ?? 0);
const inGame = (g: Game, i: number, id: string) => g.plays.slice(0, i + 1).some((p) => p.people.includes(id));

export const hockey: Sport = {
  league: "hockey/nhl",
  // One game timed live (December 31, 2026, Rangers at Stars, the 3rd period): what ESPN took to have each stop, and the twelve seconds football's take more than that to be up.
  lags: [36, 79, 45, 45, 37, 52, 48, 38].map((s) => s + 12),
  rests: (g) => [1, 2].flatMap((n) => ((i, k) => (i < 0 || k < 0 ? [] : [[timeOf(g.plays[i]), timeOf(g.plays[k])] as [number, number]]))(g.plays.findIndex((p) => p.kind === "period-end" && p.period === n), g.plays.findIndex((p) => p.period === n + 1 && p.kind !== "period-start"))),
  lateChips: (g, q) => q.i >= 0 && (g.plays[q.i].period >= 3 || (g.plays[q.i].period === 2 && over(g.plays[q.i]))),
  far: (g, q) => (q.i < 0 ? 0 : Math.min(1, ((g.plays[q.i].period - 1) * PERIOD + gone(g.plays[q.i])) / GAME)),
  starts: (g, i) => g.plays.findIndex((p, k) => k > i && !DEAD.test(p.kind)),
  stops(g) {
    const ps = g.plays;
    const tv = tvAt(ps);
    const out: Stop[] = [{ i: -1, at: timeOf(ps.find((p) => p.at)) - 3 * 60_000, brk: "opens", where: "tv" }];
    ps.forEach((p, i) => {
      if (p.period > 3) return;
      if (tv.has(i)) out.push({ i, at: timeOf(p), brk: tv.get(i) === 3 ? "third" : "timeout", where: "tv" });
      else if (p.kind === "goal") out.push({ i, at: timeOf(p), brk: "goal", where: "short" });
      else if (p.kind === "period-end" && p.period < 3) out.push({ i, at: timeOf(p), brk: "half", where: "tv" }, { i, at: timeOf(p) + AGAIN_MS, brk: "again", where: "tv" });
    });
    return out;
  },
  last: (g, s) => s.i >= 0 && g.plays[s.i].period === 3 && s.brk === "third",
  late: (g, s) => s.i >= 0 && g.plays[s.i].period >= 3 && gone(g.plays[s.i]) > PERIOD - 180,
  quick(g, s) {
    if (s.brk === "opens") return ["opens"];
    if (g.plays[s.i].period === 3 && Math.abs(leadAt(g, s.i, g.sides[0].id)) >= 4) return ["draw", "shot"];
    return ["goal", "two", "shot", "five", "penalty", "draw"];
  },
  long(g, s) {
    if (s.brk === "opens" || s.brk === "again") return [];
    const apart = Math.abs(leadAt(g, s.i, g.sides[0].id));
    const p = g.plays[s.i];
    if (s.brk === "half") return ["shots", "point", "race", "saves", "total"];
    if (p.period === 3) return apart >= 4 ? [] : ["more", "tie", "race", "total", "saves"];
    return ["race", "next", "man", "total", "point", "saves"];
  },

  asks(g, s) {
    const [away, home] = g.sides;
    const fav = -g.edge;
    const out: Made[] = [];
    if (s.brk === "opens") return [put({ kind: "opens", quick: true, lead: `${away.short} at ${home.short}`, ask: "Who scores first?", short: "Who scores first?", when: "On the first goal" }, "h.opens", [1, fav], twoSides(g))];
    const p = g.plays[s.i];
    const between = over(p);
    const q = between ? p.period + 1 : p.period;
    const t = between ? 0 : gone(p);
    const left = PERIOD - t;
    const rest = (3 - q) * PERIOD + left;
    const sum = scoreAt(g, s.i, away.id) + scoreAt(g, s.i, home.id);
    const time = between ? `End of the ${ord(p.period)}` : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")} left in the ${ord(p.period)}`;
    const pp = powerPlay(p);
    const man = pp ? (pp === away.id ? 1 : -1) : 0;
    const [sa, sh] = [away, home].map((x) => teamStat(g, 0, s.i, x.id, "SOG"));
    const tilt = (sa - sh) / Math.sqrt(sa + sh + 10);
    const perHour = (g.total ?? 6) / 6;
    const shots = (who: Person) => sumStat(g.plays, 0, s.i, who.id, "SOG");
    out.push(put({ kind: "draw", quick: true, lead: between ? `${ord(q)} period next` : time, ask: "Who wins the face-off?", short: "Who wins the face-off?", when: "As the puck drops" }, "h.draw", [1, fav, man], twoSides(g)));
    out.push(put({ kind: "shot", quick: true, lead: `Shots: ${away.short} ${sa}, ${home.short} ${sh}`, ask: "Who gets the next shot on goal?", short: "Who gets the next shot on goal?", when: "On the next shot" }, "h.shot", [1, fav, man, tilt], twoSides(g)));
    // Five minutes by the clock on the screen, or the period where that's as near.
    const spans = [...(left > 330 ? [{ secs: 300, words: "in the next 5 minutes", when: "In the next 5 minutes", until: t + 300 }] : []), ...(left >= 240 && left <= 660 ? [{ secs: left, words: `before the ${ord(q)} ends`, when: `When the ${ord(q)} ends`, until: PERIOD }] : [])];
    for (const x of spans) {
      const by = { period: q, until: x.until };
      out.push(put({ kind: "goal", quick: true, lead: time, ask: `Does anybody score ${x.words}?`, short: "Anybody score?", when: x.when, by }, "h.goal", [1, x.secs / 300 - 1, perHour - 1, pp ? 1 : 0, q === 3 && Math.abs(leadAt(g, s.i, away.id)) <= 2 && x.until > PERIOD - 180 ? 1 : 0]));
      out.push(put({ kind: "penalty", quick: true, lead: time, ask: `A penalty ${x.words}?`, short: "A penalty?", when: x.when, by }, "h.penalty", [1, x.secs / 300 - 1, q === 3 ? 1 : 0, sumAll(g, s.i, "PN") / Math.max(1, ((q - 1) * PERIOD + t) / 480) - 1]));
    }
    for (const x of spans)
      for (const side of g.sides) {
        const two = skaters(g, side.id).filter((w) => inGame(g, s.i, w.id)).slice(0, 2);
        if (two.length < 2 || two[0].called === two[1].called) continue;
        out.push(put({ kind: "two", quick: true, team: side.id, people: two.map((w) => w.id), lead: `Shots: ${two.map((w) => `${w.called} ${shots(w)}`).join(", ")}`, ask: `Does either get a shot on goal ${x.words}?`, short: `A shot for ${two[0].called} or ${two[1].called}?`, when: x.when, by: { period: q, until: x.until } }, "h.two", [1, Math.log(((g.avg[two[0].id].SOG + g.avg[two[1].id].SOG) * x.secs) / GAME), pp === side.id ? 1 : 0]));
      }
    const x5 = spans.find((x) => x.secs === 300);
    if (x5) {
      const by = { period: q, until: x5.until };
      const pace = ((sa + sh + 29) / ((q - 1) * PERIOD + t + GAME / 2)) * 300;
      const z = (to: number) => (to - 0.5 - pace) / Math.sqrt(pace);
      const to = evenest([3, 4, 5, 6, 7], (n) => reach("h.five", z(n)))!;
      out.push(put({ kind: "five", quick: true, lead: `${sa + sh} shots so far`, ask: `${to} shots on goal or more in the next 5 minutes?`, short: `${to} shots or more?`, when: x5.when, by: { ...by, to } }, "h.five", [1, z(to)]));
    }
    const stars = g.sides.map((side) => skaters(g, side.id).find((w) => inGame(g, s.i, w.id)));
    // The one on each side who shoots most, against each other.
    const [a, b] = stars;
    if (a && b && rest >= 900 && a.called !== b.called)
      out.push(put({ kind: "race", quick: false, people: [a.id, b.id], lead: `Shots: ${a.called} ${shots(a)}, ${b.called} ${shots(b)}`, ask: "Who gets a shot on goal first?", short: `First shot: ${a.called} or ${b.called}?`, when: "On his next shot" }, "h.race", [1, Math.log(g.avg[a.id].SOG / g.avg[b.id].SOG), man], [{ value: a.id, label: a.called, team: away.id, person: a.id }, { value: b.id, label: b.called, team: home.id, person: b.id }]));
    for (const who of stars) {
      // As much of the period as makes it about even.
      if (!who || left < 420) continue;
      const even = evenest([600, left].filter((n) => n <= left && (n === left || left > 720)), (n) => 1 - Math.exp((-g.avg[who.id].SOG * n) / GAME))!;
      const n = shots(who);
      const words = even < left ? "in the next 10 minutes" : `before the ${ord(q)} ends`;
      out.push(put({ kind: "man", quick: false, team: who.team, people: [who.id], lead: `${who.called} has ${n || "no"} ${n === 1 ? "shot" : "shots"}${n ? "" : " yet"}`, ask: `Does he get a shot on goal ${words}?`, short: `${who.called} gets a shot on goal?`, when: even < left ? "In the next 10 minutes" : `When the ${ord(q)} ends`, by: { period: q, until: t + even } }, "h.man", [1, Math.log((g.avg[who.id].SOG * even) / GAME), pp === who.team ? 1 : 0]));
    }
    // ---- longer ----
    if (rest >= 600) out.push(put({ kind: "next", quick: false, lead: time, ask: "Who scores next?", short: "Who scores next?", when: "On the next goal" }, "h.next", [1, fav, man], twoSides(g)));
    if (between) out.push(put({ kind: "shots", quick: false, lead: `Shots so far: ${away.short} ${sa}, ${home.short} ${sh}`, ask: `Who gets more shots in the ${ord(q)}?`, short: `More shots in the ${ord(q)}?`, when: `When the ${ord(q)} ends`, by: { period: q } }, "h.shots", [1, fav, tilt, leadAt(g, s.i, away.id) / 2], twoSides(g)));
    if (rest >= 900) {
      const come = ((g.total ?? 6) * rest) / GAME;
      const z = (to: number) => (to - 0.5 - sum - come) / Math.sqrt(come + 0.5);
      const to = evenest(Array.from({ length: 14 }, (_, k) => k + 2).filter((n) => n > sum), (n) => reach("h.total", z(n)));
      if (to) out.push(put({ kind: "total", quick: false, lead: sum ? `${sum} ${sum === 1 ? "goal" : "goals"} so far` : "No goals yet", ask: `${to} goals or more by the end?`, short: `${to} goals or more?`, when: "By the end", by: { to } }, "h.total", [1, z(to)]));
      for (const side of g.sides) {
        const who = Object.values(g.people).filter((x) => x.team === side.id).sort((a, b) => points(g, b.id) - points(g, a.id)).find((x) => (g.avg[x.id]?.GP ?? 0) >= 3 && inGame(g, s.i, x.id) && !sumStat(g.plays, 0, s.i, x.id, "G") && !sumStat(g.plays, 0, s.i, x.id, "A"));
        if (who && points(g, who.id) >= 0.7) out.push(put({ kind: "point", quick: false, team: side.id, people: [who.id], lead: `${who.called} has no points yet`, ask: "Does he get a goal or an assist tonight?", short: `A goal or assist for ${who.called}?`, when: "By the end" }, "h.point", [1, Math.log((points(g, who.id) * rest) / GAME)]));
      }
    }
    if (rest >= 700)
      for (const side of g.sides) {
        const keeper = g.plays.slice(0, s.i + 1).findLast((x) => Object.entries(x.deltas).some(([id, d]) => d.SV && g.people[id]?.team === side.id));
        const id = keeper && Object.entries(keeper.deltas).find(([, d]) => d.SV)![0];
        if (!id) continue;
        const n = sumStat(g.plays, 0, s.i, id, "SV");
        const so = (q - 1) * PERIOD + t;
        const come = ((26 * 1.2 + n) / (1.2 + so / GAME)) * (rest / GAME);
        const z = (to: number) => (to - 0.5 - n - come) / Math.sqrt(1.3 * come + 1);
        const to = evenest([10, 15, 20, 25, 30, 35, 40, 45].filter((k) => k >= n + 4), (k) => reach("h.saves", z(k)));
        if (to) out.push(put({ kind: "saves", quick: false, team: side.id, people: [id], lead: `${g.people[id].called} has ${n} saves`, ask: `Does he get to ${to} by the end?`, short: `${g.people[id].called} to ${to} saves?`, when: "By the end", by: { to } }, "h.saves", [1, z(to)]));
      }
    if (q === 3) {
      const lead = leadAt(g, s.i, away.id);
      const by = Math.abs(lead);
      out.push(put({ kind: "more", quick: false, lead: time, ask: "Another goal before the 3rd ends?", short: "Another goal?", when: "When the 3rd ends", by: { period: 3, until: PERIOD } }, "h.more", [1, left / 600 - 1, by === 0 ? 1 : 0, by === 1 || by === 2 ? 1 : 0]));
      if (by === 1) {
        const t = otherOf(g, lead > 0 ? away.id : home.id);
        out.push(put({ kind: "tie", quick: false, team: t.id, lead: `${sideOf(g, t.id).short} down 1`, ask: "Do they tie it up?", short: `${t.short} tie it up?`, when: "By the end" }, "h.tie", [1, left / 600 - 1]));
      }
    }
    return out;
  },

  cameOf(g, q, upto, done) {
    const ps = g.plays;
    const [away, home] = g.sides;
    const end = (answer: Came["answer"], i: number): Came => ({ answer, i, at: timeOf(ps[i]) });
    const none = (): Came => (done ? end("off", upto) : OPEN);
    const first = (f: (p: Play, i: number) => boolean) => {
      for (let i = q.i + 1; i <= upto; i++) if (f(ps[i], i)) return i;
      return -1;
    };
    /** Its stretch is over: the clock's past it, or the period is. */
    const stop = () => first((p) => p.period > Number(q.by.period) || (p.period === q.by.period && (over(p) || gone(p) >= Number(q.by.until))));
    const within = (f: (p: Play) => boolean): Came => {
      const s = stop();
      const i = first((p, k) => (s < 0 || k < s || (k === s && p.period === q.by.period && gone(p) <= Number(q.by.until))) && f(p));
      return i >= 0 ? end("yes", i) : s >= 0 ? end("no", s) : done ? end("no", upto) : OPEN;
    };
    switch (q.kind) {
      case "opens":
      case "next": {
        const i = first((p) => p.kind === "goal");
        return i < 0 ? none() : end(ps[i].team!, i);
      }
      case "draw": {
        const i = first((p) => p.kind === "faceoff");
        return i < 0 ? none() : end(ps[i].team!, i);
      }
      case "shot": {
        const i = first((p) => p.kind === "shot-on-goal" || p.kind === "goal");
        return i < 0 ? none() : end(ps[i].team!, i);
      }
      case "race": {
        const i = first((p) => q.people.some((id) => p.deltas[id]?.SOG));
        return i < 0 ? none() : end(q.people.find((id) => ps[i].deltas[id]?.SOG)!, i);
      }
      case "goal":
      case "more":
        return within((p) => p.kind === "goal");
      case "penalty":
        return within((p) => p.kind === "penalty");
      case "five": {
        let n = 0;
        return within((p) => (n += Object.values(p.deltas).reduce((m, d) => m + (d.SOG ?? 0), 0)) >= Number(q.by.to));
      }
      case "two":
      case "man":
        return within((p) => q.people.some((id) => (p.deltas[id]?.SOG ?? 0) > 0));
      case "shots": {
        const i = first((p) => p.period === q.by.period && over(p));
        if (i < 0) return none();
        const [a, h] = [away, home].map((x) => teamStat(g, q.i + 1, i, x.id, "SOG"));
        return end(a === h ? "off" : a > h ? away.id : home.id, i);
      }
      case "total": {
        const i = first((p, k) => scoreAt(g, k, away.id) + scoreAt(g, k, home.id) >= Number(q.by.to));
        return i >= 0 ? end("yes", i) : done ? end("no", upto) : OPEN;
      }
      case "point": {
        const i = first((p) => !!(p.deltas[q.people[0]]?.G || p.deltas[q.people[0]]?.A));
        return i >= 0 ? end("yes", i) : done ? end("no", upto) : OPEN;
      }
      case "saves": {
        let n = sumStat(ps, 0, q.i, q.people[0], "SV");
        const i = first((p) => (n += p.deltas[q.people[0]]?.SV ?? 0) >= Number(q.by.to));
        return i >= 0 ? end("yes", i) : done ? end("no", upto) : OPEN;
      }
      case "tie": {
        const i = first((_, k) => leadAt(g, k, q.team!) >= 0);
        return i >= 0 ? end("yes", i) : done ? end("no", upto) : OPEN;
      }
    }
    return none();
  },
  standing(g: Game, q: Question, upto: number) {
    if (q.kind === "saves") return { now: sumStat(g.plays, 0, upto, q.people[0], "SV"), to: Number(q.by.to), unit: "saves" };
    if (q.kind === "total") return { now: g.sides.reduce((n, s) => n + scoreAt(g, upto, s.id), 0), to: Number(q.by.to), unit: "goals" };
    return null;
  },
};
/** Everybody's of a number so far. */
const sumAll = (g: Game, upto: number, stat: string) => g.plays.slice(0, upto + 1).reduce((n, p) => n + Object.values(p.deltas).reduce((m, d) => m + (d[stat] ?? 0), 0), 0);
