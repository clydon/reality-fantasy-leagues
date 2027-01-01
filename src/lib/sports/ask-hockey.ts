import { allOf, bare, evenest, gained, hasN, leadOf, maker, OPEN, OPENS_MS, ord, person, reach, scoreAt, settler, shaped, shortOf, sumStat, timeOf, twoOf, YES_NO, type AskGame, type AskPerson, type AskSide, type BreakAsk, type BreakSport, type Called, type Came, type Made, type Says, type Stop, type Wish } from "./ask-breaks";
import type { Play } from "./sport";

// Hockey's questions (docs/design-round/other-sports-questions-spec.md; what every sport's share, and the rule: ask-breaks.ts). Counted and fitted on 2025-26's NHL.
//
// Its breaks are on a schedule, but nobody calls them: television's are at the first whistle after six, ten and fourteen minutes of a period, never after an icing or a goal nor while somebody's short a
// man (`tvAt`: 94 in 100 of those it finds really are the long ones). Then the two intermissions, each with a second in its last minutes. Quiet for the last three minutes, and there's nothing in overtime.
//
// Goals are too few to be the only thing asked about, so some of it's known at once (the next face-off, the next shot) and some's by the clock that's on the screen: five minutes of it, or the period's rest.
//
//   opens    who scores first                                     race     which side's best gets a shot first
//   draw     who wins the face-off                                man      whether he gets one in the next ten minutes, or this period
//   shot     who gets the next shot on goal                       next     who scores next
//   goal     whether anybody scores in the next five minutes      shots    who gets more shots in the period that's about to start
//   two      whether either of a side's two best gets a shot      total    a number of goals, both sides', by the end
//   five     a number of shots in it                              point    whether somebody with none gets a goal or an assist
//   penalty  whether there's one                                  saves    a number of saves he gets to
//                                                                 more     whether anybody scores again before the 3rd ends
//                                                                 tie      whether the side that's a goal down ties it
//
// Overtime: a goal there is the next goal, and points and saves go on. A shootout is nobody's goal, shot or save (the book's rule, and the box score's), so what was waiting for one is given back.

const KINDS = ["opens", "draw", "shot", "goal", "two", "five", "penalty", "race", "man", "next", "shots", "total", "point", "saves", "more", "tie"] as const;
const PERIOD = 1200;
const GAME = 3 * PERIOD;
/** An intermission's eighteen minutes: the next period's own comes up with three to go. */
const AGAIN_MS = 15 * 60_000;
/** Television's, by how much of the period's gone. */
const MARKS = [360, 600, 840];
/** This far apart in the 3rd and nobody's waiting to see who wins: only the next face-off or shot. */
const GONE = 4;
/** How long one's worth bringing up: gone at the next play whatever this says. */
const LIFE = { timeout: 90_000, half: 9 * 60_000, again: 6 * 60_000 };
const PLAYED = new Set(["faceoff", "shot-on-goal", "shot-missed", "shot-blocked", "goal", "hit", "giveaway", "takeaway"]);

/** A period's over. (The 3rd's may have only the game's own last line; before it, that line says it was stopped, and the period never ended.) */
const ends = (p: Play) => p.kind === "period-end" || ((p.kind === "end-of-game" || !!p.final) && p.period >= 3);
/** How much of the period's gone, in seconds: its clock counts up. (On television it counts down, and so does anything that's said.) */
const gone = (p: Play) => (ends(p) ? PERIOD : ((m) => (m ? Number(m[1]) * 60 + Number(m[2]) : 0))(/^(\d+):(\d+)/.exec(p.clock ?? "")));
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const powerPlay = (p: Play | undefined) => (p?.spot?.sport === "hockey" ? (p.spot.powerPlay ?? null) : null);
const isGoal = (p: Play) => p.kind === "goal" && !p.shootout;
const isShot = (p: Play) => (p.kind === "shot-on-goal" || p.kind === "goal") && !p.shootout;
const shotsOf = (ps: Play[], from: number, to: number, team: string) => ps.slice(from, to + 1).reduce((n, p) => n + Number(p.team === team && isShot(p)), 0);

/** The stoppages that are television's: which of a period's three each one is. */
export function tvAt(ps: Play[]): Map<number, number> {
  const out = new Map<number, number>();
  let [period, had] = [0, 0];
  ps.forEach((p, i) => {
    if (p.period !== period) [period, had] = [p.period, 0];
    if (p.kind !== "stoppage" || p.period > 3) return;
    const t = gone(p);
    const due = MARKS.filter((m) => t >= m).length;
    // (Some of them say so.)
    const named = /tv timeout/i.test(p.text) && had < 3;
    if (!named && (had >= due || /^icing/i.test(p.text) || powerPlay(ps[i - 1]) || ps.slice(Math.max(0, i - 3), i).some((x) => x.kind === "goal" && gone(x) >= t - 2))) return;
    had = named ? Math.max(due, had + 1) : due;
    out.set(i, Math.min(3, had));
  });
  return out;
}
function stops(ps: Play[], starts: number | null): Stop[] {
  const begun = timeOf(ps.find((p) => p.at)) || starts;
  const tv = tvAt(ps);
  const out: Stop[] = begun ? [{ i: -1, at: begun - OPENS_MS, brk: "opens", life: OPENS_MS }] : [];
  ps.forEach((p, i) => {
    if (tv.has(i)) out.push({ i, at: timeOf(p), brk: tv.get(i) === 3 ? "third" : "timeout", life: LIFE.timeout });
    else if (p.kind === "period-end" && p.period < 3) out.push({ i, at: timeOf(p), brk: "half", life: LIFE.half }, { i, at: timeOf(p) + AGAIN_MS, brk: "again", life: LIFE.again });
  });
  return out;
}

const inGame = (ps: Play[], id: string) => ps.some((p) => p.people.includes(id));
/** A side's who shoot most, most first: whoever's been in this one. */
const shooters = (g: AskGame, team: string): AskPerson[] => Object.values(g.people).filter((p) => p.team === team && (g.avg[p.id]?.GP ?? 0) >= 3 && (g.avg[p.id]?.SOG ?? 0) >= 2 && !g.out?.has(p.id) && inGame(g.plays, p.id)).sort((a, b) => g.avg[b.id].SOG - g.avg[a.id].SOG);
const points = (g: AskGame, id: string) => (g.avg[id]?.G ?? 0) + (g.avg[id]?.A ?? 0);
/** Whoever's in a side's goal: the last to save one. */
function keeperOf(g: AskGame, team: string): string | null {
  for (let i = g.plays.length - 1; i >= 0; i--) for (const [id, d] of Object.entries(g.plays[i].deltas)) if (d.SV && g.people[id]?.team === team) return id;
  return null;
}

function asks(g: AskGame, s: Stop): Made[] {
  const [away, home] = g.sides;
  const out: Made[] = [];
  const put = maker("hockey", out);
  const sides: [string, string] = [away.id, home.id];
  const fav = -(g.edge ?? 0);
  if (s.brk === "opens") return put("opens", {}, "opens", [1, fav], sides), out;
  const ps = g.plays;
  const p = ps[s.i];
  const between = ends(p);
  const q = between ? p.period + 1 : p.period;
  const t = between ? 0 : gone(p);
  const left = PERIOD - t;
  const rest = (3 - q) * PERIOD + left;
  const so = GAME - rest;
  const sum = scoreAt(ps, s.i, away.id) + scoreAt(ps, s.i, home.id);
  const lead = leadOf(ps, s.i, away.id);
  const pp = powerPlay(p);
  const man = pp ? (pp === away.id ? 1 : -1) : 0;
  const [sa, sh] = sides.map((x) => shotsOf(ps, 0, s.i, x));
  const tilt = (sa - sh) / Math.sqrt(sa + sh + 10);
  const total = g.total ?? 6;
  put("draw", {}, "draw", [1, fav, man], sides);
  put("shot", {}, "shot", [1, fav, man, tilt], sides);
  // Five minutes by the clock on the screen, or the period where that's as near.
  const spans = [...(left > 330 ? [{ secs: 300, clock: t + 300 }] : []), ...(left >= 240 && left <= 660 ? [{ secs: left, clock: PERIOD }] : [])];
  const two = g.sides.map((side) => shooters(g, side.id));
  for (const { secs, clock } of spans) {
    const by = { period: q, clock };
    put("goal", by, "goal", [1, secs / 300 - 1, total / 6 - 1, pp ? 1 : 0, q === 3 && Math.abs(lead) <= 2 && clock > PERIOD - 180 ? 1 : 0]);
    put("penalty", by, "penalty", [1, secs / 300 - 1, q === 3 ? 1 : 0, ps.reduce((n, x) => n + allOf(x, "PN"), 0) / Math.max(1, so / 480) - 1]);
    for (const [a, b] of two) {
      if (!b || a.called === b.called) continue;
      put("two", { team: a.team, who: person(a.id), and: person(b.id), ...by }, "two", [1, Math.log(((g.avg[a.id].SOG + g.avg[b.id].SOG) * secs) / GAME), pp === a.team ? 1 : 0]);
    }
    if (secs === 300) {
      const pace = ((sa + sh + 29) / (so + GAME / 2)) * 300;
      const z = (to: number) => (to - 0.5 - pace) / Math.sqrt(pace);
      const to = evenest([3, 4, 5, 6, 7], (n) => reach("hockey-five", z(n)))!;
      put("five", { to, ...by }, "five", [1, z(to)]);
    }
  }
  // The one on each side who shoots most, against each other.
  const [a, b] = two.map((x) => x[0]);
  if (a && b && rest >= 900 && a.called !== b.called) put("race", { who: person(a.id), and: person(b.id) }, "race", [1, Math.log(g.avg[a.id].SOG / g.avg[b.id].SOG), man], [person(a.id), person(b.id)]);
  for (const who of [a, b]) {
    // As much of the period as makes it about even.
    if (!who || left < 420) continue;
    const secs = evenest([600, left].filter((n) => n <= left && (n === left || left > 720)), (n) => 1 - Math.exp((-g.avg[who.id].SOG * n) / GAME))!;
    put("man", { team: who.team, who: person(who.id), period: q, clock: t + secs }, "man", [1, Math.log((g.avg[who.id].SOG * secs) / GAME), pp === who.team ? 1 : 0]);
  }
  // ---- longer ----
  if (rest >= 600) put("next", {}, "next", [1, fav, man], sides);
  if (between) put("shots", { period: q }, "shots", [1, fav, tilt, lead / 2], sides);
  if (rest >= 900) {
    const come = (total * rest) / GAME;
    const z = (to: number) => (to - 0.5 - sum - come) / Math.sqrt(come + 0.5);
    const to = evenest(Array.from({ length: 20 }, (_, k) => k + 2).filter((n) => n > sum), (n) => reach("hockey-total", z(n)));
    if (to) put("total", { to }, "total", [1, z(to)]);
    for (const side of g.sides) {
      const who = Object.values(g.people).filter((x) => x.team === side.id && (g.avg[x.id]?.GP ?? 0) >= 3 && !g.out?.has(x.id) && inGame(ps, x.id) && !sumStat(ps, 0, s.i, x.id, "G") && !sumStat(ps, 0, s.i, x.id, "A")).sort((x, y) => points(g, y.id) - points(g, x.id))[0];
      if (who && points(g, who.id) >= 0.7) put("point", { team: side.id, who: person(who.id) }, "point", [1, Math.log((points(g, who.id) * rest) / GAME)]);
    }
  }
  if (rest >= 700)
    for (const side of g.sides) {
      const id = keeperOf(g, side.id);
      if (!id) continue;
      const n = sumStat(ps, 0, s.i, id, "SV");
      const come = ((26 * 1.2 + n) / (1.2 + so / GAME)) * (rest / GAME);
      const z = (to: number) => (to - 0.5 - n - come) / Math.sqrt(1.3 * come + 1);
      const to = evenest([10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60].filter((k) => k >= n + 4), (k) => reach("hockey-saves", z(k)));
      if (to) put("saves", { team: side.id, who: person(id), to }, "saves", [1, z(to)]);
    }
  if (q === 3) {
    const by = Math.abs(lead);
    put("more", { period: 3 }, "more", [1, left / 600 - 1, by === 0 ? 1 : 0, by === 1 || by === 2 ? 1 : 0]);
    if (by === 1) put("tie", { team: lead > 0 ? home.id : away.id }, "tie", [1, left / 600 - 1]);
  }
  return out;
}

const PERIODS = (v: number) => v >= 1 && v <= 3;
const CLOCK = (v: number) => v >= 60 && v <= PERIOD;
function fine(a: BreakAsk, sides: string[]): boolean {
  const of = a.of.slice("hockey-".length);
  const by = { period: PERIODS, clock: CLOCK };
  if (of === "goal" || of === "penalty") return shaped(a, sides, by);
  if (of === "two") return shaped(a, sides, { team: true, who: true, and: true, ...by });
  if (of === "five") return shaped(a, sides, { to: (v: number) => v >= 3 && v <= 7, ...by });
  if (of === "race") return shaped(a, sides, { who: true, and: true });
  if (of === "man") return shaped(a, sides, { team: true, who: true, ...by });
  if (of === "shots" || of === "more") return shaped(a, sides, { period: PERIODS });
  if (of === "total") return shaped(a, sides, { to: (v: number) => v >= 2 && v <= 25 });
  if (of === "point") return shaped(a, sides, { team: true, who: true });
  if (of === "saves") return shaped(a, sides, { team: true, who: true, to: (v: number) => v >= 10 && v <= 60 && v % 5 === 0 });
  if (of === "tie") return shaped(a, sides, { team: true });
  return (of === "opens" || of === "draw" || of === "shot" || of === "next") && shaped(a, sides, {});
}

/** How long it's for, from where it was asked: the whole of what's left, or so many minutes of it. */
function spanOf(a: BreakAsk, seen: Play[]): string {
  if (a.clock === PERIOD) return `before the ${ord(a.period!)} ends`;
  const p = seen[seen.length - 1];
  return `in the next ${Math.round((a.clock! - (!p || p.period !== a.period ? 0 : gone(p))) / 60)} minutes`;
}
// (One about two players has both their faces beside it, and what it's called has a row's width: two names don't fit.)
function says(a: BreakAsk, called: Called, seen: Play[], sides: [AskSide, AskSide]): Says {
  const last = seen.length - 1;
  const p = seen[last];
  const [name, other] = [a.who, a.and].map((w) => (w ? called(bare(w)) : ""));
  const side = shortOf(sides, a.team);
  const time = !p ? "" : ends(p) ? `End of the ${ord(p.period)}` : `${mmss(PERIOD - gone(p))} left in the ${ord(p.period)}`;
  const shots = (who: string | undefined) => sumStat(seen, 0, last, bare(who), "SOG");
  const so = (n: string, v: number, one: string) => `${n} has ${v || "no"} ${v === 1 ? one : `${one}s`}${v ? "" : " yet"}`;
  const [sa, sh] = sides.map((x) => shotsOf(seen, 0, last, x.id));
  const sum = sides.reduce((n, x) => n + scoreAt(seen, last, x.id), 0);
  switch (a.of.slice("hockey-".length)) {
    case "opens":
      return { lead: `${sides[0].short} at ${sides[1].short}`, ask: "Who scores first?", short: "Who scores first?", title: "Who scores first", chip: "First to score", answers: twoOf(sides) };
    case "draw":
      return { lead: p && ends(p) ? `${ord(p.period + 1)} period next` : time, ask: "Who wins the face-off?", short: "Who wins the face-off?", title: "The face-off", chip: "The face-off", answers: twoOf(sides) };
    case "shot":
      return { lead: `Shots: ${sides[0].short} ${sa}, ${sides[1].short} ${sh}`, ask: "Who gets the next shot on goal?", short: "Who gets the next shot?", title: "The next shot", chip: "Next shot", answers: twoOf(sides) };
    case "goal":
      return { lead: time, ask: `Does anybody score ${spanOf(a, seen)}?`, short: "Anybody score?", title: "Somebody scores", chip: "Somebody scores", answers: YES_NO };
    case "penalty":
      return { lead: time, ask: `A penalty ${spanOf(a, seen)}?`, short: "A penalty?", title: "A penalty", chip: "A penalty", answers: YES_NO };
    case "two":
      return { lead: `Shots: ${name} ${shots(a.who)}, ${other} ${shots(a.and)}`, ask: `Does either get a shot on goal ${spanOf(a, seen)}?`, short: "Either gets a shot?", title: "Either gets a shot", chip: "Either shoots", answers: YES_NO };
    case "five":
      return { lead: `${sa + sh || "No"} ${sa + sh === 1 ? "shot" : "shots"} so far`, ask: `${a.to} shots on goal or more ${spanOf(a, seen)}?`, short: `${a.to} shots or more?`, title: `${a.to} shots or more`, chip: `${a.to} shots`, answers: YES_NO };
    case "race":
      return { lead: `Shots: ${name} ${shots(a.who)}, ${other} ${shots(a.and)}`, ask: "Who gets a shot on goal first?", short: "First shot on goal?", title: "The first shot", chip: "First shot", answers: [a.who!, a.and!].map((w, n) => ({ value: w, label: [name, other][n], team: sides[n].id, person: bare(w) })) as Says["answers"] };
    case "man":
      return { lead: so(name, shots(a.who), "shot"), ask: `Does he get a shot on goal ${spanOf(a, seen)}?`, short: `${name} gets a shot?`, title: `${name} gets a shot`, chip: `${name} shoots`, answers: YES_NO };
    case "next":
      return { lead: time, ask: "Who scores next?", short: "Who scores next?", title: "Who scores next", chip: "Next goal", answers: twoOf(sides) };
    case "shots":
      return { lead: `Shots so far: ${sides[0].short} ${sa}, ${sides[1].short} ${sh}`, ask: `Who gets more shots in the ${ord(a.period!)}?`, short: `More shots in the ${ord(a.period!)}?`, title: `Shots in the ${ord(a.period!)}`, chip: `Shots in the ${ord(a.period!)}`, answers: twoOf(sides) };
    case "total":
      return { lead: sum ? `${sum} ${sum === 1 ? "goal" : "goals"} so far` : "No goals yet", ask: `${a.to} goals or more by the end?`, short: `${a.to} goals or more?`, title: `${a.to} goals or more`, chip: `${a.to} goals`, answers: YES_NO };
    case "point":
      return { lead: `${name} has no points yet`, ask: "Does he get a goal or an assist?", short: `A goal or assist for ${name}?`, title: `${name} gets a point`, chip: `${name}: a point`, answers: YES_NO };
    case "saves":
      return { lead: so(name, sumStat(seen, 0, last, bare(a.who), "SV"), "save"), ask: `Does he get to ${a.to} by the end?`, short: `${name} to ${a.to} saves?`, title: `${name} to ${a.to} saves`, chip: `${name} to ${a.to}`, answers: YES_NO };
    case "more":
      return { lead: time, ask: "Another goal before the 3rd ends?", short: "Another goal?", title: "Another goal", chip: "Another goal", answers: YES_NO };
    default:
      return { lead: `${side} down 1`, ask: "Do they tie it up?", short: `${side} tie it up?`, title: `${side} tie it up`, chip: `${side} tie it`, answers: YES_NO };
  }
}
/** The question whole. Two phones that ask the same thing say it the same (server/sports/midgame.ts), so there's nothing in it that hangs on the plays: where it's for so many minutes, it's till the clock's there. */
function text(a: BreakAsk, called: Called, side: string): string {
  const [name, other] = [a.who, a.and].map((w) => (w ? called(bare(w)) : ""));
  const until = a.clock === PERIOD ? `before the ${ord(a.period ?? 1)} ends` : `before there\u2019s ${mmss(PERIOD - (a.clock ?? 0))} left in the ${ord(a.period ?? 1)}`;
  switch (a.of.slice("hockey-".length)) {
    case "opens": return "Who scores first?";
    case "draw": return "Who wins the next face-off?";
    case "shot": return "Who gets the next shot on goal?";
    case "goal": return `Does anybody score ${until}?`;
    case "penalty": return `Is there a penalty ${until}?`;
    case "two": return `Does ${name} or ${other} get a shot on goal ${until}?`;
    case "five": return `Are there ${a.to} more shots on goal ${until}?`;
    case "race": return `Who gets a shot on goal first, ${name} or ${other}?`;
    case "man": return `Does ${name} get a shot on goal ${until}?`;
    case "next": return "Who scores next?";
    case "shots": return `Who gets more shots on goal in the ${ord(a.period ?? 1)} period?`;
    case "total": return `Are there ${a.to} goals or more by the end?`;
    case "point": return `Does ${name} get a goal or an assist?`;
    case "saves": return `Does ${name} get to ${a.to} saves by the end?`;
    case "more": return "Is there another goal before the 3rd ends?";
    default: return `Do the ${side} tie it up?`;
  }
}
function when(a: BreakAsk): string {
  const of = a.of.slice("hockey-".length);
  // (By the clock that's on the screen, which counts down.)
  if (a.clock != null) return a.clock === PERIOD ? `when the ${ord(a.period!)} ends` : `with ${mmss(PERIOD - a.clock)} left in the ${ord(a.period!)}`;
  if (a.period != null) return `when the ${ord(a.period)} ends`;
  return { opens: "on the first goal", draw: "as the puck drops", shot: "on the next shot", race: "when either gets one", next: "on the next goal" }[of] ?? "by the end";
}
function result(a: BreakAsk, called: Called, answer: string, sides: [AskSide, AskSide]): string {
  const yes = answer === "yes";
  const [name, other] = [a.who, a.and].map((w) => (w ? called(bare(w)) : ""));
  const won = shortOf(sides, answer);
  const side = shortOf(sides, a.team);
  switch (a.of.slice("hockey-".length)) {
    case "opens": return `The ${won} scored first`;
    case "draw": return `The ${won} won the face-off`;
    case "shot": return `The ${won} got the next shot`;
    case "goal": return yes ? "Somebody scored" : "Nobody scored";
    case "penalty": return yes ? "There was a penalty" : "There was no penalty";
    case "two": return yes ? `${name} or ${other} got a shot` : `No shot for ${name} or ${other}`;
    case "five": return `${yes ? "" : "Not "}${a.to} shots${yes ? " or more" : ""}`;
    case "race": return `${called(bare(answer))} got one first`;
    case "man": return yes ? `${name} got a shot` : `No shot for ${name}`;
    case "next": return `The ${won} scored next`;
    case "shots": return `The ${won} got more shots in the ${ord(a.period!)}`;
    case "total": return `${yes ? "" : "Not "}${a.to} goals${yes ? " or more" : ""}`;
    case "point": return yes ? `${name} got a point` : `No points for ${name}`;
    case "saves": return `${name} ${yes ? "got" : "didn\u2019t get"} to ${a.to} saves`;
    case "more": return yes ? "There was another goal" : "There wasn\u2019t another goal";
    default: return yes ? `The ${side} tied it up` : `The ${side} didn\u2019t tie it up`;
  }
}

function came(a: BreakAsk, ps: Play[], i0: number, over: boolean): Came {
  const last = ps.length - 1;
  const { end, first, none, never } = settler(ps, i0, over, (ps[last]?.period ?? 0) < 3);
  const [who, and] = [bare(a.who), bare(a.and)];
  const clock = a.clock ?? PERIOD;
  /** Its stretch is over: the clock's past it, or the period is. */
  const stop = () => first((p) => p.period > a.period! || (p.period === a.period && (ends(p) || gone(p) >= clock)));
  const within = (f: (p: Play) => boolean): Came => {
    const s = stop();
    const i = first((p, k) => (s < 0 || k <= s) && p.period === a.period && gone(p) <= clock && f(p));
    return i >= 0 ? end("yes", i) : s >= 0 ? end("no", s) : never();
  };
  const ever = (f: (p: Play, i: number) => boolean): Came => ((i) => (i >= 0 ? end("yes", i) : never()))(first(f));
  const whose = (f: (p: Play, i: number) => boolean): Came => ((i) => (i < 0 ? none() : end(ps[i].team ?? "off", i)))(first(f));
  switch (a.of.slice("hockey-".length)) {
    case "opens":
    case "next": {
      const i = first(isGoal);
      return i < 0 ? none() : end(gained(ps, i)?.team ?? ps[i].team ?? "off", i);
    }
    case "draw":
      return whose((p) => p.kind === "faceoff");
    case "shot":
      return whose(isShot);
    case "race": {
      const i = first((p) => !!(p.deltas[who]?.SOG || p.deltas[and]?.SOG));
      return i < 0 ? none() : end(ps[i].deltas[who]?.SOG ? a.who! : a.and!, i);
    }
    case "goal":
    case "more":
      return within(isGoal);
    case "penalty":
      return within((p) => p.kind === "penalty");
    case "five": {
      let n = 0;
      return within((p) => (n += Number(isShot(p))) >= a.to!);
    }
    case "two":
    case "man":
      return within((p) => !!(p.deltas[who]?.SOG || p.deltas[and]?.SOG));
    case "shots": {
      const i = stop();
      if (i < 0) return none();
      const [x, y] = Object.keys(ps[i].score).map((team) => ({ team, n: ps.slice(i0 + 1, i + 1).filter((p) => p.period === a.period && p.team === team && isShot(p)).length }));
      return end(x.n === y.n ? "off" : x.n > y.n ? x.team : y.team, i);
    }
    case "total": {
      const all = (k: number) => Object.values(ps[k].score).reduce((n, v) => n + v, 0);
      const i = first((p, k) => !p.shootout && !p.final && all(k) >= a.to!);
      if (i >= 0) return end("yes", i);
      // A shootout's winner is given one on the board. Where it's that one that gets there, the book and the scoreboard don't say the same, and it's nobody's.
      return over && last >= 0 && all(last) >= a.to! ? end("off", last) : never();
    }
    case "point":
      return ever((p) => !!(p.deltas[who]?.G || p.deltas[who]?.A));
    case "saves": {
      let n = sumStat(ps, 0, i0, who, "SV");
      return ever((p) => (n += p.deltas[who]?.SV ?? 0) >= a.to!);
    }
    case "tie":
      return ever((_, k) => leadOf(ps, k, a.team!) >= 0);
  }
  return OPEN;
}

// ---- what anybody watching can ask ----

const sides2 = (g: AskGame, n: (team: string) => number) => g.sides.map((s) => `${s.short} ${n(s.id)}`).join(", ");
// (It's for ten minutes or the period's rest, whichever's nearer even, so it says neither.)
const him = (g: AskGame, id: string): Wish | null => ((p) => p && { kind: "man", man: id, words: `A shot on goal for ${p.called}?`, says: hasN(p.called, sumStat(g.plays, 0, g.plays.length - 1, id, "SOG"), "shot") })(g.people[id]) || null;
/** (The times in 100 are counted at every break of 2025-26's games: scripts/dev-test/sports-questions.js --fit.) */
function menu(g: AskGame): Wish[] {
  const ps = g.plays;
  const last = ps.length - 1;
  const shots = (w: AskPerson) => sumStat(ps, 0, last, w.id, "SOG");
  // Whoever's shot most, of the one on each side who does.
  const who = g.sides.flatMap((s) => shooters(g, s.id).slice(0, 1)).sort((a, b) => shots(b) - shots(a) || g.avg[b.id].SOG - g.avg[a.id].SOG)[0];
  return [
    { kind: "goal", words: "Does anybody score in the next 5 minutes?", says: "Somebody does 39 times in 100" },
    ...(who ? [him(g, who.id)!] : []),
    { kind: "shot", words: "Who gets the next shot on goal?", says: `So far: ${sides2(g, (t) => shotsOf(ps, 0, last, t))}` },
    { kind: "penalty", words: "A penalty in the next 5 minutes?", says: "There\u2019s one 43 times in 100" },
    { kind: "draw", words: "Who wins the next face-off?", says: `So far: ${sides2(g, (t) => ps.filter((p) => p.kind === "faceoff" && p.team === t).length)}` },
  ];
}

export const HOCKEY: BreakSport = {
  name: "hockey",
  league: "hockey/nhl",
  reads: ["SOG", "G", "A"],
  of: KINDS,
  // (The first play of 308 games: eight minutes or more after the listed time in all but one in twenty.)
  begins: 8 * 60_000,
  soon: new Set(["opens", "draw", "shot", "goal", "two", "five", "penalty"]),
  stops,
  asks,
  quick(ps, s) {
    if (s.brk === "opens") return ["opens"];
    return ps[s.i].period === 3 && Math.abs(leadOf(ps, s.i, Object.keys(ps[s.i].score)[0])) >= GONE ? ["draw", "shot"] : ["goal", "two", "shot", "five", "penalty", "draw"];
  },
  long(ps, s) {
    if (s.brk === "opens" || s.brk === "again") return [];
    if (s.brk === "half") return ["shots", "point", "race", "saves", "total"];
    if (ps[s.i].period < 3) return ["race", "next", "man", "total", "point", "saves"];
    return Math.abs(leadOf(ps, s.i, Object.keys(ps[s.i].score)[0])) >= GONE ? [] : ["more", "tie", "race", "total", "saves"];
  },
  alike: [["opens", "next"], ["race", "two", "man"]],
  walk: ["race", "total", "point", "saves"],
  swings: true,
  last: (ps, s) => s.brk === "third" && ps[s.i].period === 3,
  quiet: (ps, s) => s.i >= 0 && (ps[s.i].period > 3 || (ps[s.i].period === 3 && gone(ps[s.i]) > PERIOD - 180)),
  ahead(ps, done) {
    const last = ps.length - 1;
    const p = ps[last];
    const tv = tvAt(ps);
    // A period's third is its last of television's. That one, or the period's end, can still be about to ask.
    const spent = [...tv].some(([i, n]) => n === 3 && ps[i].period === p.period) && (done || !tv.has(last));
    if (p.period >= 3) return p.period > 3 || gone(p) > PERIOD - 180 || spent ? "none" : "break";
    return ends(p) ? (done ? "second" : "break") : spent ? "half" : "break";
  },
  wishes: {
    menu,
    him,
    near: { goal: ["penalty", "shot", "draw"], man: ["two", "shot", "goal"], shot: ["draw", "goal", "penalty"], penalty: ["goal", "shot", "draw"], draw: ["shot", "goal", "penalty"] },
  },
  part: (p) => ord(ends(p) ? p.period + 1 : p.period),
  late: (ps, i) => i >= 0 && (ps[i].period >= 3 || (ps[i].period === 2 && ends(ps[i]))),
  snap: (p) => PLAYED.has(p.kind),
  fine,
  says,
  text,
  when,
  result,
  fact: (p) => (p.period > 3 ? (ends(p) ? "At the end" : "In overtime") : ends(p) ? `End of the ${ord(p.period)}` : `${mmss(PERIOD - gone(p))} left`),
  standing(a, ps) {
    if (a.of === "hockey-saves") return { now: sumStat(ps, 0, ps.length - 1, bare(a.who), "SV"), to: a.to!, unit: "saves" };
    if (a.of === "hockey-total") return { now: Object.values(ps[ps.length - 1]?.score ?? {}).reduce((n, v) => n + v, 0), to: a.to!, unit: "goals" };
    return null;
  },
  came,
  about: (a) => (/-(two|race|man|point|saves)$/.test(a.of) ? "player" : /-(draw|shot|shots|five|penalty)$/.test(a.of) ? "play" : "score"),
  far: (a) => (/-(draw|shot)$/.test(a.of) ? 0 : a.clock != null ? 1 : /-(total|point|saves|more|tie)$/.test(a.of) ? 9 : 2),
  words: { every: "Every break", all: 13, big: 4, late: "3rd period", began: "Too late to count" },
};
