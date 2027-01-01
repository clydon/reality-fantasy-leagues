import { allOf, bare, evenest, gained, hasN, leadOf, maker, OPEN, OPENS_MS, ord, person, reach, scoreAt, settler, shaped, shortOf, sumStat, timeOf, twoOf, YES_NO, type AskGame, type AskPerson, type AskSide, type BreakAsk, type BreakSport, type Called, type Came, type Made, type Says, type Stop, type Wish } from "./ask-breaks";
import type { Play } from "./sport";

// Basketball's questions (docs/design-round/other-sports-questions-spec.md; what every sport's share, and the rule: ask-breaks.ts). Counted and fitted on 2025-26's NBA.
//
// Its breaks are on a schedule: the first two timeouts of a quarter are television's, whoever's they are (192 seconds in the middle of 2025-26's games), and every one after them is a short one
// (112). So there are eight long ones, the quarters' ends and halftime, with a second in halftime's last minutes. Quiet for the last two minutes, and there's nothing in overtime.
//
//   opens    who scores first                                     player   a number of points he gets to, by halftime or the end
//   man      whether he scores before the next timeout            quarter  who wins the one that's about to start
//   trip     whether the side with the ball scores this time      half     who wins the 2nd half: the 3rd and the 4th, never overtime
//   three    who hits the next three                              margin   whether the side that's ahead wins by so many
//   first    the next shot: a two or a three                      back     whether the side that's behind gets the lead
//   run      who scores more before the next timeout
//
// Overtime: a player's points, the margin and the lead are the game's, so they go on through it. Nothing else is still going when it starts.

const KINDS = ["opens", "man", "trip", "three", "first", "run", "player", "quarter", "half", "margin", "back"] as const;
const QUARTER = 720;
const GAME = 4 * QUARTER;
/** Halftime's fifteen minutes at the least (910 seconds, one game in ten): the 3rd quarter's own comes up with three to go. */
const AGAIN_MS = 12 * 60_000;
/** This far apart in the 4th and nobody's waiting to see who's ahead: only who shoots what. */
const GONE = 20;
/** How long one's worth bringing up: gone at the next play whatever this says. */
const LIFE = { timeout: 90_000, quarter: 110_000, half: 9 * 60_000, again: 6 * 60_000 };
/** A point's worth of spread in what somebody scores. */
const VAR = 2.6;

export const clockS = (c: string | null | undefined) => ((m) => (m ? Number(m[1] ?? 0) * 60 + Number(m[2]) : 0))(/^(?:(\d+):)?(\d+(?:\.\d+)?)/.exec(c ?? ""));
const SHOT = new Set(["three", "field-goal", "miss", "blocked"]);
const PLAYED = new Set([...SHOT, "turnover", "rebound", "foul", "free-throw", "jump-ball", "heave"]);
const technical = (p: Play) => /technical/i.test(p.text);
/** A quarter's over. (The 4th's may have only the game's own last line; before it, that line says it was stopped, and the quarter never ended.) */
const ends = (p: Play) => p.kind === "period-end" || ((p.kind === "end" || !!p.final) && p.period >= 4);
const gone = (p: Play) => (Math.min(p.period, 4) - 1) * QUARTER + QUARTER - (ends(p) ? 0 : clockS(p.clock));
const ballOf = (p: Play | undefined) => (p?.spot?.sport === "basketball" ? (p.spot.ball ?? null) : null);
const other = (g: AskGame, team: string) => g.sides.find((s) => s.id !== team)!;

/** Whoever's free throws are still to come at a stop: a shooting foul, a foul with five on them in the quarter, or one of two taken. A question about points would be as good as answered. */
function atTheLine(g: AskGame): string | null {
  const ps = g.plays;
  const j = ps.findLastIndex((p) => PLAYED.has(p.kind));
  const p = ps[j];
  if (!p?.team || ends(ps[ps.length - 1])) return null;
  const n = /(\d) of (\d)/.exec(p.text);
  if (p.kind === "free-throw") return n && n[1] !== n[2] ? p.team : null;
  if (p.kind !== "foul" || /offensive|charge|double/i.test(p.text)) return null;
  const fouls = ps.filter((x, k) => k <= j && x.period === p.period && x.kind === "foul" && x.team === p.team && !/offensive|charge|technical|double/i.test(x.text)).length;
  return /shooting|flagrant|clear path|technical/i.test(p.text) || fouls >= 5 ? other(g, p.team).id : null;
}
/** Whoever scores the most of a side's and is still in it, most first: nobody who's hurt, fouled out or been sent off. */
const scorers = (g: AskGame, team: string): AskPerson[] => Object.values(g.people).filter((p) => p.team === team && (g.avg[p.id]?.GP ?? 0) >= 3 && (g.avg[p.id]?.PTS ?? 0) >= 12 && inIt(g, p.id)).sort((a, b) => g.avg[b.id].PTS - g.avg[a.id].PTS);
const inIt = (g: AskGame, id: string) => !g.out?.has(id) && sumStat(g.plays, 0, g.plays.length - 1, id, "PF") < 6 && !g.plays.some((p) => p.people[0] === id && /\bejected\b/i.test(p.text));
/** Whether he's been in this quarter or the one before, and whether the last that was said of him is that he went off. */
function floorOf(ps: Play[], id: string): { on: boolean; seen: boolean } {
  const from = (ps.at(-1)?.period ?? 1) - 1;
  const p = ps.findLast((x) => x.period >= from && x.people.includes(id));
  return { on: !!p && (p.kind !== "substitution" || p.people[0] === id), seen: !!p };
}
const mine = (g: AskGame, team: string) => Object.values(g.people).filter((p) => p.team === team).map((p) => g.avg[p.id] ?? {});
const share3 = (g: AskGame, team: string) => ((xs) => xs.reduce((n, a) => n + (a["3PA"] ?? 0), 0) / Math.max(1, xs.reduce((n, a) => n + (a.FGA ?? 0), 0)))(mine(g, team));
const makes3 = (g: AskGame, team: string) => mine(g, team).reduce((n, a) => n + (a["3PM"] ?? 0), 0);

function stops(ps: Play[], starts: number | null): Stop[] {
  const begun = timeOf(ps.find((p) => p.at)) || starts;
  const out: Stop[] = begun ? [{ i: -1, at: begun - OPENS_MS, brk: "opens", life: OPENS_MS }] : [];
  let [period, n] = [0, 0];
  ps.forEach((p, i) => {
    if (p.period > 4) return;
    if (p.period !== period) [period, n] = [p.period, 0];
    if (p.kind === "timeout" && ++n <= 2) out.push({ i, at: timeOf(p), brk: n === 1 ? "timeout" : "second", life: LIFE.timeout });
    if (p.kind !== "period-end" || p.period > 3) return;
    const half = p.period === 2;
    out.push({ i, at: timeOf(p), brk: half ? "half" : "quarter", life: half ? LIFE.half : LIFE.quarter });
    if (half) out.push({ i, at: timeOf(p) + AGAIN_MS, brk: "again", life: LIFE.again });
  });
  return out;
}

function asks(g: AskGame, s: Stop): Made[] {
  const [away, home] = g.sides;
  const out: Made[] = [];
  const put = maker("basketball", out);
  const sides: [string, string] = [away.id, home.id];
  const fav = -(g.homeBy ?? 0) / 10;
  if (s.brk === "opens") return put("opens", {}, "opens", [1, fav], sides), out;
  const ps = g.plays;
  const p = ps[s.i];
  const between = ends(p);
  const left = between ? 0 : clockS(p.clock);
  const played = gone(p);
  const ball = ballOf(p);
  const line = atTheLine(g);
  const q = between ? p.period + 1 : p.period;
  // What's over with at the next timeout there is, or with the quarter, and how many seconds of the game that usually is.
  const way = between ? { by: "stop" as const, secs: 290 } : s.brk === "timeout" ? { by: "stop" as const, secs: Math.max(90, left - 240) } : { by: "period" as const, period: p.period, secs: left };
  const by = { by: way.by, ...("period" in way && { period: way.period }) };
  if (ball) {
    const up = ball === away.id ? fav : -fav;
    if (line == null) put("trip", { team: ball }, "trip", [1, up]);
    put("first", { team: ball }, "first", [1, (share3(g, ball) - 0.42) * 10], ["two", "three"]);
  }
  put("three", ball ? { team: ball } : {}, "three", [1, ball ? (ball === away.id ? 1 : -1) : 0, fav, (makes3(g, away.id) - makes3(g, home.id)) / 5], sides);
  const points = (who: AskPerson) => sumStat(ps, 0, s.i, who.id, "PTS");
  if (way.secs >= 90) {
    put("run", by, "run", [1, fav * Math.sqrt(way.secs / 250)], sides);
    for (const side of g.sides)
      for (const who of scorers(g, side.id).slice(0, 2)) {
        const f = floorOf(ps, who.id);
        if (f.seen && line !== side.id) put("man", { team: side.id, who: person(who.id), ...by }, "man", [1, g.avg[who.id].PTS / 10 - 2, f.on ? 1 : 0, between && q % 2 === 0 ? 1 : 0, way.secs / 200 - 1]);
      }
  }
  // ---- longer ----
  if (between) {
    if (p.period !== 2) put("quarter", { period: q }, "quarter", [1, fav], sides);
    else put("half", {}, "half", [1, fav], sides);
  }
  const half = q <= 2 && (between ? QUARTER : left + (q === 1 ? QUARTER : 0)) >= 420;
  const secs = (half ? GAME / 2 : GAME) - played;
  if (secs >= 300 && !(q === 2 && !half))
    for (const side of g.sides)
      for (const who of scorers(g, side.id).filter((w) => floorOf(ps, w.id).seen).slice(0, 3)) {
        const n = points(who);
        const come = (((g.avg[who.id].PTS * 1.5 + n) / (1.5 + played / GAME)) * secs) / GAME;
        const z = (to: number) => (to - 0.5 - n - come) / Math.sqrt(VAR * come + 1);
        const to = evenest([5, 10, 15, 20, 25, 30, 35, 40, 45, 50].filter((t) => t >= n + 3), (t) => reach("basketball-player", z(t)));
        if (to && come >= 3) put("player", { team: side.id, who: person(who.id), to, by: half ? "half" : "end" }, "player", [1, z(to)]);
      }
  const up = leadOf(ps, s.i, away.id);
  const apart = Math.abs(up);
  if (q === 4 && apart) {
    const ahead = up > 0 ? away : home;
    const rest = GAME - played;
    const book = (ahead.id === away.id ? fav : -fav) * 10;
    const sd = 12.5 * Math.sqrt(rest / GAME) + 1;
    const z = (k: number) => (k - 0.5 - apart - (book * rest) / GAME) / sd;
    const k = evenest([5, 10, 15, 20], (n) => reach("basketball-margin", z(n)))!;
    put("margin", { team: ahead.id, to: k }, "margin", [1, z(k)]);
    if (apart <= 12) put("back", { team: other(g, ahead.id).id }, "back", [1, apart / sd, -book / 10]);
  }
  return out;
}

const NUMBER = (v: number) => v >= 5 && v <= 50 && v % 5 === 0;
const QUARTERS = (v: number) => v >= 1 && v <= 4;
function fine(a: BreakAsk, sides: string[]): boolean {
  const of = a.of.slice("basketball-".length);
  const by = a.by === "period" ? { by: true, period: QUARTERS } : { by: (v: string) => v === "stop" };
  if (of === "opens" || of === "half") return shaped(a, sides, {});
  if (of === "trip" || of === "first" || of === "back") return shaped(a, sides, { team: true });
  if (of === "three") return shaped(a, sides, a.team ? { team: true } : {});
  if (of === "run") return shaped(a, sides, by);
  if (of === "man") return shaped(a, sides, { team: true, who: true, ...by });
  if (of === "quarter") return shaped(a, sides, { period: QUARTERS });
  if (of === "margin") return shaped(a, sides, { team: true, to: NUMBER });
  return of === "player" && shaped(a, sides, { team: true, who: true, to: NUMBER, by: (v: string) => v === "half" || v === "end" });
}

/** Where a game is, for the line over a question. */
function whereOf(p: Play | undefined): string {
  if (!p) return "";
  if (ends(p)) return p.period === 2 ? "Halftime" : `End of the ${ord(p.period)}`;
  return `${(p.clock ?? "").replace(/\.\d$/, "")} left in the ${ord(p.period)}`;
}
const first = (seen: Play[]) => !seen.length || ends(seen[seen.length - 1]);
function says(a: BreakAsk, called: Called, seen: Play[], sides: [AskSide, AskSide]): Says {
  const last = seen.length - 1;
  const name = a.who ? called(bare(a.who)) : "";
  const side = shortOf(sides, a.team);
  const time = whereOf(seen[last]);
  // (In a long rest nobody has it yet.)
  const has = !side ? time : seen[last] && ends(seen[last]) ? `${side} ball to start the ${ord(seen[last].period + 1)}` : `${side} ball`;
  const until = a.by === "period" ? "before the quarter ends" : first(seen) ? "before the first timeout" : "before the next timeout";
  const points = a.who ? sumStat(seen, 0, last, bare(a.who), "PTS") : 0;
  const apart = Math.abs(leadOf(seen, last, a.team ?? ""));
  switch (a.of.slice("basketball-".length)) {
    case "opens":
      return { lead: `${sides[0].short} at ${sides[1].short}`, ask: "Who scores first?", short: "Who scores first?", title: "Who scores first", chip: "First to score", answers: twoOf(sides) };
    case "man":
      return { lead: hasN(name, points, "point"), ask: `Does he score ${until}?`, short: `${name} scores?`, title: `${name} scores`, chip: `${name} scores`, answers: YES_NO };
    case "trip":
      return { lead: has, ask: "Do they score this time down?", short: `${side} score?`, title: `${side} score`, chip: `${side} score`, answers: YES_NO };
    case "three":
      return { lead: has, ask: "Who hits the next three?", short: "Who hits the next three?", title: "The next three", chip: "Next three", answers: twoOf(sides) };
    case "first":
      return { lead: has, ask: "First shot: a two or a three?", short: "First shot: two or three?", title: "The first shot", chip: "First shot", answers: [{ value: "two", label: "Two" }, { value: "three", label: "Three" }] };
    case "run":
      return { lead: time, ask: `Who scores more ${until}?`, short: "Who scores more?", title: "Who scores more", chip: "Who scores more", answers: twoOf(sides) };
    case "player": {
      const to = `${a.to}${a.by === "half" ? " by halftime" : ""}`;
      return { lead: hasN(name, points, "point"), ask: `Does he get to ${to}?`, short: `${name} to ${to}?`, title: `${name} to ${a.to}`, chip: `${name} to ${a.to}`, answers: YES_NO };
    }
    case "quarter":
      return { lead: time, ask: `Who wins the ${ord(a.period!)} quarter?`, short: `Who wins the ${ord(a.period!)}?`, title: `The ${ord(a.period!)} quarter`, chip: `Wins the ${ord(a.period!)}`, answers: twoOf(sides) };
    case "half":
      return { lead: time, ask: "Who wins the 2nd half?", short: "Who wins the 2nd half?", title: "The 2nd half", chip: "Wins the 2nd half", answers: twoOf(sides) };
    case "margin":
      return { lead: `${side} by ${apart}`, ask: `Do they win by ${a.to} or more?`, short: `${side} win by ${a.to} or more?`, title: `${side} by ${a.to}+`, chip: `${side} by ${a.to}`, answers: YES_NO };
    default:
      return { lead: `${side} down ${apart}`, ask: "Do they get the lead before it\u2019s over?", short: `${side} get the lead?`, title: `${side} get the lead`, chip: `${side} get the lead`, answers: YES_NO };
  }
}
/** The question whole. Two phones that ask the same thing say it the same (server/sports/midgame.ts), so there's nothing in it that hangs on the plays. */
function text(a: BreakAsk, called: Called, side: string): string {
  const name = a.who ? called(bare(a.who)) : "";
  const until = a.by === "period" ? `before the ${ord(a.period!)} quarter ends` : "before the next timeout";
  switch (a.of.slice("basketball-".length)) {
    case "opens": return "Who scores first?";
    case "man": return `Does ${name} score ${until}?`;
    case "trip": return `Do the ${side} score this time down the floor?`;
    case "three": return "Who hits the next three?";
    case "first": return "Is the next shot a two or a three?";
    case "run": return `Who scores more ${until}?`;
    case "player": return `Does ${name} get to ${a.to} points by ${a.by === "half" ? "halftime" : "the end of the game"}?`;
    case "quarter": return `Who wins the ${ord(a.period!)} quarter?`;
    case "half": return "Who wins the 2nd half?";
    case "margin": return `Do the ${side} win by ${a.to} or more?`;
    default: return `Do the ${side} get the lead before it\u2019s over?`;
  }
}
function when(a: BreakAsk, seen: Play[]): string {
  const of = a.of.slice("basketball-".length);
  if (of === "man" || of === "run") return a.by === "period" ? `by the end of the ${ord(a.period!)}` : first(seen) ? "by the first timeout" : "by the next timeout";
  if (of === "player" && a.by === "half") return "by halftime";
  return { opens: "at the first basket", trip: "this time down the floor", three: "on the next three", first: "on the first shot", quarter: `when the ${ord(a.period ?? 1)} ends`, half: "at the end of the 4th", margin: "at the end" }[of] ?? "by the end";
}
function result(a: BreakAsk, called: Called, answer: string, sides: [AskSide, AskSide]): string {
  const yes = answer === "yes";
  const name = a.who ? called(bare(a.who)) : "";
  const side = shortOf(sides, a.team);
  const won = shortOf(sides, answer);
  switch (a.of.slice("basketball-".length)) {
    case "opens": return `The ${won} scored first`;
    case "man": return yes ? `${name} scored` : `${name} didn\u2019t score`;
    case "trip": return yes ? `The ${side} scored` : `The ${side} didn\u2019t score`;
    case "three": return `The ${won} hit it`;
    case "first": return answer === "three" ? "It was a three" : "It was a two";
    case "run": return `The ${won} scored more`;
    case "player": return `${name} ${yes ? "got" : "didn\u2019t get"} to ${a.to}${a.by === "half" ? " by halftime" : ""}`;
    case "quarter": return `The ${won} won the ${ord(a.period!)}`;
    case "half": return `The ${won} won the 2nd half`;
    case "margin": return yes ? `The ${side} won by ${a.to} or more` : `The ${side} didn\u2019t win by ${a.to}`;
    default: return yes ? `The ${side} got the lead` : `The ${side} never got the lead`;
  }
}

function came(a: BreakAsk, ps: Play[], i0: number, over: boolean): Came {
  const last = ps.length - 1;
  const { end, first: find, none, never } = settler(ps, i0, over, (ps[last]?.period ?? 0) < 4);
  const two = Object.keys(ps[last]?.score ?? {});
  const kind = a.of.slice("basketball-".length);
  /** The quarter it's over by the end of, if it's over by any. One whose own last line ESPN has left out is over at the next one's first play, and nothing in that one counts. */
  const upto = kind === "half" ? 4 : a.period ?? (a.by === "half" ? 2 : a.by === "stop" ? (ps[i0]?.period ?? 1) + Number(!!ps[i0] && ends(ps[i0])) : Infinity);
  /** Its stretch is over. (Two timeouts can come one after the other: the next one's the next after a play.) */
  const till = (): number => {
    let played = false;
    return find((p) => {
      if (PLAYED.has(p.kind) && !technical(p)) played = true;
      return p.period > upto || (ends(p) && p.period === upto) || (a.by === "stop" && played && p.kind === "timeout");
    });
  };
  const stop = till();
  /** Whether a play's in it. */
  const inIt = (k: number) => (stop < 0 || k <= stop) && ps[k].period <= upto;
  /** Who's had more since it was asked. Level is nobody's. */
  const more = (i: number): Came => {
    const [x, y] = two.map((t) => scoreAt(ps, inIt(i) ? i : i - 1, t) - scoreAt(ps, i0, t));
    return end(x === y ? "off" : x > y ? two[0] : two[1], i);
  };
  switch (kind) {
    case "opens": {
      const i = find((_, k) => !!gained(ps, k));
      return i < 0 ? none() : end(gained(ps, i)!.team, i);
    }
    case "three": {
      const i = find((p) => p.kind === "three");
      return i < 0 ? none() : end(ps[i].team ?? "off", i);
    }
    case "first": {
      const i = find((p) => SHOT.has(p.kind) || ends(p));
      if (i < 0) return none();
      // (A shot nobody's down for doesn't say which it was.)
      return end(!allOf(ps[i], "FGA") ? "off" : allOf(ps[i], "3PA") ? "three" : "two", i);
    }
    case "trip": {
      let had = false;
      for (let i = i0 + 1; i <= last; i++) {
        const p = ps[i];
        if (ends(p)) return end("no", i);
        if (technical(p)) continue;
        const by = gained(ps, i);
        if (by?.team === a.team) return end("yes", i);
        const theirs = p.team === a.team;
        if (theirs && p.kind === "turnover") return end("no", i);
        if (theirs && (SHOT.has(p.kind) || p.kind === "rebound" || p.kind === "free-throw")) had = true;
        // The other side's: this one's done. Before they'd had it at all, it was never theirs, and it's nobody's.
        if (by || (!theirs && p.team && (SHOT.has(p.kind) || ["rebound", "turnover", "free-throw", "heave"].includes(p.kind)))) return end(had ? "no" : "off", i);
        if (p.kind === "jump-ball" && ballOf(p) && ballOf(p) !== a.team) return end("no", i);
      }
      return none();
    }
    case "run":
      return stop >= 0 ? more(stop) : never().answer === "no" ? more(last) : none();
    case "man": {
      const i = find((p, k) => inIt(k) && (p.deltas[bare(a.who)]?.PTS ?? 0) > 0);
      return i >= 0 ? end("yes", i) : stop >= 0 ? end("no", stop) : never();
    }
    case "player": {
      let n = sumStat(ps, 0, i0, bare(a.who), "PTS");
      const i = find((p, k) => inIt(k) && (n += p.deltas[bare(a.who)]?.PTS ?? 0) >= a.to!);
      return i >= 0 ? end("yes", i) : stop >= 0 ? end("no", stop) : never();
    }
    case "quarter":
    case "half":
      return stop < 0 ? none() : more(stop);
    case "margin":
      return never().answer === "no" ? end(leadOf(ps, last, a.team!) >= a.to! ? "yes" : "no", last) : none();
    case "back": {
      const i = find((_, k) => leadOf(ps, k, a.team!) > 0);
      return i >= 0 ? end("yes", i) : never();
    }
  }
  return OPEN;
}

// ---- what anybody watching can ask ----

const sides2 = (g: AskGame, n: (team: string) => number) => g.sides.map((s) => `${s.short} ${n(s.id)}`).join(", ");
const him = (g: AskGame, id: string): Wish | null => ((p) => p && { kind: "man", man: id, words: `Does ${p.called} score by the next timeout?`, says: hasN(p.called, sumStat(g.plays, 0, g.plays.length - 1, id, "PTS"), "point") })(g.people[id]) || null;
/** (The times in 100 are counted at every break of 2025-26's games: scripts/dev-test/sports-questions.js --fit.) */
function menu(g: AskGame): Wish[] {
  const ps = g.plays;
  const last = ps.length - 1;
  const points = (w: AskPerson) => sumStat(ps, 0, last, w.id, "PTS");
  // Whoever's scored most of each side's best, and is still in it.
  const who = g.sides.flatMap((s) => scorers(g, s.id).slice(0, 2)).filter((w) => !ps.length || floorOf(ps, w.id).seen).sort((a, b) => points(b) - points(a) || g.avg[b.id].PTS - g.avg[a.id].PTS)[0];
  const threes = (team: string) => ps.filter((p) => p.kind === "three" && p.team === team).length;
  const from = Math.max(-1, ps.slice(0, last).findLastIndex((p) => p.kind === "timeout" || ends(p)));
  return [
    ...(who ? [him(g, who.id)!] : []),
    { kind: "three", words: "Who hits the next three?", says: `So far: ${sides2(g, threes)}` },
    { kind: "trip", words: "Does the next trip down the floor score?", says: "It does 47 times in 100" },
    { kind: "first", words: "Next shot: a two or a three?", says: "It\u2019s a two 60 times in 100" },
    { kind: "run", words: "Who scores more by the next timeout?", says: `Since the last one: ${sides2(g, (t) => scoreAt(ps, last, t) - scoreAt(ps, from, t))}` },
  ];
}

export const BASKETBALL: BreakSport = {
  name: "basketball",
  league: "basketball/nba",
  reads: ["PTS", "FGA", "3PA", "3PM"],
  of: KINDS,
  // (The first play of 314 games: ten minutes or more after the listed time in all but a few, fourteen at the most.)
  begins: 10 * 60_000,
  soon: new Set(["opens", "man", "trip", "three", "first", "run"]),
  stops,
  asks,
  quick(ps, s) {
    if (s.brk === "opens") return ["opens"];
    return ps[s.i].period === 4 && Math.abs(leadOf(ps, s.i, Object.keys(ps[s.i].score)[0])) >= GONE ? ["first", "three"] : ["man", "trip", "run", "three", "first"];
  },
  long(ps, s) {
    if (s.brk === "opens" || s.brk === "again") return [];
    if (s.brk === "half") return ["half", "player"];
    const { period, score } = ps[s.i];
    const apart = Math.abs(leadOf(ps, s.i, Object.keys(score)[0])) >= GONE;
    if (s.brk === "quarter") return period !== 3 ? ["quarter", "player"] : apart ? ["player"] : ["quarter", "margin", "back", "player"];
    return period !== 4 ? ["player"] : apart ? [] : ["back", "margin", "player"];
  },
  walk: ["player", "margin", "back"],
  last: (ps, s) => s.brk === "second" && ps[s.i].period === 4,
  quiet: (ps, s) => s.i >= 0 && ps[s.i].period >= 4 && (ends(ps[s.i]) || ps[s.i].period > 4 || clockS(ps[s.i].clock) < 120),
  ahead(ps, done) {
    const p = ps[ps.length - 1];
    // Two of its timeouts are television's. The last of them, or a quarter's end, can still be about to ask.
    const spent = ps.filter((x) => x.period === p.period && x.kind === "timeout").length >= 2 && (done || p.kind !== "timeout");
    if (p.period > 4 || (p.period === 4 && (ends(p) || clockS(p.clock) < 120 || spent))) return "none";
    return p.period !== 2 ? "break" : ends(p) ? (done ? "second" : "break") : spent ? "half" : "break";
  },
  wishes: {
    menu,
    him,
    near: { man: ["run", "three", "first", "trip"], three: ["run", "first", "trip"], trip: ["first", "three", "run"], first: ["three", "trip", "run"], run: ["three", "first", "trip"] },
  },
  late: (ps, i) => i >= 0 && (ps[i].period >= 4 || (ps[i].period === 3 && ends(ps[i]))),
  snap: (p) => PLAYED.has(p.kind),
  fine,
  says,
  text,
  when,
  result,
  fact: (p) => (ends(p) ? (p.period === 2 ? "Halftime" : p.period < 4 ? `End of the ${ord(p.period)}` : "At the end") : `${(p.clock ?? "").replace(/^0(?=\d:)/, "")} left`),
  standing: (a, ps) => (a.of === "basketball-player" ? { now: sumStat(ps, 0, ps.length - 1, bare(a.who), "PTS"), to: a.to!, unit: "points" } : null),
  came,
  about: (a) => (/-(man|player)$/.test(a.of) ? "player" : /-(trip|first|three)$/.test(a.of) ? "play" : "score"),
  far: (a) => (a.of === "basketball-trip" || a.of === "basketball-first" ? 0 : a.by === "end" || /-(half|margin|back)$/.test(a.of) ? 9 : /-(player|quarter)$/.test(a.of) ? 2 : 1),
  words: { every: "Every break", all: 13, big: 4, late: "4th quarter", began: "Too late to count" },
};
