import { allOf, bare, evenest, gained, leadOf, logit, maker, OPEN, OPENS_MS, ord, person, reach, scoreAt, settler, shaped, shortOf, sumStat, timeOf, twoOf, YES_NO, type AskGame, type AskPerson, type AskSide, type BreakAsk, type BreakSport, type Called, type Came, type Made, type Says, type Stop } from "./ask-breaks";
import type { Play } from "./sport";

// Baseball's questions (docs/design-round/other-sports-questions-spec.md; what every sport's share, and the rule: ask-breaks.ts). Counted and fitted on 2026's MLB.
//
// Its breaks are the plainest there are: one after every half inning, two minutes and a quarter of it, and nobody has to guess which are television's. So what's asked is mostly about the half that's
// coming, or the whole of the next inning, and it's known by the next break. Quiet from the 9th. A run in a half inning is one in three, so that's never asked of one side; of an inning it's even.
//
//   opens    who scores first                                          next   who scores next
//   score    whether anybody scores in the next inning                 man    whether somebody with no hit yet gets one
//   walk     whether anybody walks in it                               ks     a number of strikeouts the one who started gets to
//   hit      whether they get a hit, in the half that's coming         homer  whether there's another home run
//   two      whether either of the first two up does                   total  a number of runs, both sides', by the end
//   up       whether whoever's up fourth, or fifth, gets to bat        more   whether anybody scores again
//   k        whether anybody strikes out                               tie    whether the side that's behind ties it
//   pitches  a number of pitches in it
//   first    its first pitch: a ball or a strike
//   back     whether the one who's just thrown comes back out, the next time his side's in the field
//
// Nobody asks about whoever's to pitch the half that's coming: he's often changed in the break. Extra innings: runs, hits, home runs and a tie are the game's, so they go on through them.

const KINDS = ["opens", "score", "walk", "hit", "two", "up", "k", "pitches", "first", "back", "next", "man", "ks", "homer", "total", "more", "tie"] as const;
const LAST = 9;
/** This far apart from the 7th and nobody's waiting to see who wins: only the next pitch, or who bats. */
const GONE = 7;
/** How long one's worth bringing up: gone at the first pitch whatever this says. */
const LIFE = 110_000;
const PITCH = new Set(["ball", "strike", "in-play"]);

type Half = { n: number; half: "top" | "bottom" };
const halfOf = (p: Play): Half => ({ n: p.period, half: p.half === "bottom" ? "bottom" : "top" });
const after = ({ n, half }: Half): Half => (half === "top" ? { n, half: "bottom" } : { n: n + 1, half: "top" });
const named = (h: Half) => `${h.half === "top" ? "Top" : "Bottom"} of the ${ord(h.n)}`;
/** Later than a half (or than the whole of its inning). */
const later = (p: Play, n: number, half?: string) => p.period > n || (p.period === n && half === "top" && p.half === "bottom");
/** A play with three out. (`outs`: the ones ESPN never said, made up by the reader once the next half's begun. It comes late, and it's nobody's break.) */
const third = (p: Play) => p.spot?.sport === "baseball" && p.spot.outs >= 3 && p.kind !== "inning" && p.kind !== "outs";
/** A third out that may not be one: a pickoff that was thrown away, a third strike that got by the catcher, one that's been challenged. Five halves in 5,708 went on after one, all of them like these, so
 *  for the 92 like these it's the next half that says. */
const doubtful = (p: Play) => p.kind === "pickoff" || /\berror\b|challenge|review|wild pitch|passed ball|\bsafe\b|to first on|to 1st on|reache[ds]/i.test(p.text);
const due = (p: Play | undefined): string[] => (p?.spot?.sport === "baseball" ? (p.spot.next?.due ?? []) : []);

/** A side's nine, whoever's up next in front: as they stood the last time they were about to bat, and everybody who has since. */
function nineOf(g: AskGame, team: string): string[] {
  const k = g.sides[0].id === team ? "top" : "bottom";
  const i = g.plays.findLastIndex((p) => p.spot?.sport === "baseball" && p.spot.next?.half === k && p.spot.next.due.length === 9);
  if (i < 0) return [];
  const nine = [...due(g.plays[i])];
  let n = 0;
  for (const p of g.plays.slice(i + 1)) for (const [who, d] of Object.entries(p.deltas)) if (d.PA && g.people[who]?.team === team) nine[n++ % 9] = who;
  return nine.map((_, k2) => nine[(n + k2) % 9]);
}
/** A hit each time he's up: his own season leaned on everybody's. */
const hits = (g: AskGame, id: string) => (((g.avg[id]?.H ?? 0) * (g.avg[id]?.GP ?? 0) + 0.222 * 150) / ((g.avg[id]?.PA ?? 0) * (g.avg[id]?.GP ?? 0) + 150));
/** What a pitcher strikes out of everybody he sees. */
const ks = (g: AskGame, id: string) => ((g.avg[id]?.PK ?? 0) * (g.avg[id]?.GP ?? 0) + 0.22 * 60) / ((g.avg[id]?.OUTS ?? 0) * (g.avg[id]?.GP ?? 0) * 1.42 + 60);
/** Whoever threw last for a side. */
function pitcher(g: AskGame, team: string): string | null {
  for (let i = g.plays.length - 1; i >= 0; i--) for (const [who, d] of Object.entries(g.plays[i].deltas)) if (d.PC && g.people[who]?.team === team) return who;
  return null;
}

function stops(ps: Play[], starts: number | null): Stop[] {
  const begun = timeOf(ps.find((p) => p.at)) || starts;
  const out: Stop[] = begun ? [{ i: -1, at: begun - OPENS_MS, brk: "opens", life: OPENS_MS }] : [];
  let was = "";
  ps.forEach((p, i) => {
    const half = `${p.period}${p.half}`;
    // (The first play with three out: another with them is the same break.)
    if (!third(p) || half === was) return;
    was = half;
    out.push({ i, at: timeOf(p), brk: p.half === "bottom" ? "inning" : "middle", life: LIFE });
  });
  return out;
}

function asks(g: AskGame, s: Stop): Made[] {
  const [away, home] = g.sides;
  const out: Made[] = [];
  const put = maker("baseball", out);
  const sides: [string, string] = [away.id, home.id];
  const fav = -(g.edge ?? 0);
  if (s.brk === "opens") return put("opens", {}, "opens", [1, fav], sides), out;
  const ps = g.plays;
  const p = ps[s.i];
  const h = after(halfOf(p));
  const t = g.sides[h.half === "top" ? 0 : 1];
  const total = g.total ?? 8.5;
  const perHalf = (total - 8.5) / 2;
  const sum = scoreAt(ps, s.i, away.id) + scoreAt(ps, s.i, home.id);
  const up = due(p).map((id): AskPerson | undefined => g.people[id]);
  const hot = up.length >= 3 && up.slice(0, 3).every(Boolean) ? up.slice(0, 3).reduce((n, x) => n + logit(hits(g, x!.id)), 0) / 3 - logit(0.222) : 0;
  const arm = pitcher(g, g.sides[h.half === "top" ? 1 : 0].id);
  const by = { period: h.n, half: h.half };
  put("hit", { team: t.id, ...by }, "hit", [1, hot, perHalf]);
  put("k", by, "k", [1, arm ? logit(ks(g, arm)) - logit(0.22) : 0]);
  for (const n of [4, 5]) if (up[n - 1]) put("up", { team: t.id, who: person(up[n - 1]!.id), ...by }, `up${n}`, [1, hot, perHalf]);
  const [a, b] = up;
  if (a && b && a.called !== b.called) put("two", { team: t.id, who: person(a.id), and: person(b.id), ...by }, "two", [1, logit(1 - (1 - hits(g, a.id)) * (1 - hits(g, b.id))), perHalf]);
  // (Each number's own count: whichever's nearest even is the one.)
  for (const to of [15, 16]) put("pitches", { to, ...by }, `p${to}`, [1]);
  put("first", a ? { team: t.id, who: person(a.id), ...by } : { team: t.id, ...by }, "first", [1], ["strike", "ball"]);
  if (h.half === "top") {
    put("score", { period: h.n }, "score", [1, perHalf, hot]);
    put("walk", { period: h.n }, "walk", [1]);
  }
  // The one who's just thrown for the side that's about to bat.
  const mine = pitcher(g, t.id);
  const again = after(h);
  if (mine && sumStat(ps, 0, s.i, mine, "GS") && again.n >= 5) put("back", { team: t.id, who: person(mine), period: again.n, half: again.half }, "back", [1, (sumStat(ps, 0, s.i, mine, "PC") - 75) / 15, again.n - 6, sumStat(ps, 0, s.i, mine, "PR") - 2]);
  // ---- longer ----
  const halves = (LAST - h.n) * 2 + (h.half === "top" ? 2 : 1);
  const lead = leadOf(ps, s.i, away.id);
  if (halves >= 4) put("next", {}, "next", [1, fav, h.half === "top" ? 1 : -1], sides);
  if (halves >= 5) {
    // (The home side doesn't bat in the 9th if it's ahead.)
    const come = ((total * 2) / 17.6) * ((halves - (lead < 0 ? 0.8 : 0.3)) / 2);
    const z = (to: number) => (to - 0.5 - sum - come) / Math.sqrt(2.2 * come + 0.5);
    const to = evenest(Array.from({ length: 50 }, (_, k) => k + 3).filter((n) => n > sum + 1), (n) => reach("baseball-total", z(n)));
    if (to) put("total", { to }, "total", [1, z(to)]);
  }
  if (halves <= 6) {
    put("more", {}, "more", [1, halves - 3, perHalf, lead < 0 ? 1 : 0, lead === 0 ? 1 : 0]);
    const d = Math.abs(lead);
    if (d === 1 || d === 2) put("tie", { team: lead > 0 ? home.id : away.id }, "tie", [1, halves - 3, d - 1]);
  }
  if (halves >= 3) {
    put("homer", {}, "homer", [1, Math.log(halves / 6), perHalf]);
    for (const side of g.sides) {
      const nine = nineOf(g, side.id);
      const left = side.id === t.id ? Math.ceil(halves / 2) : Math.floor(halves / 2);
      // The best three of the nine who've none.
      for (const id of nine.filter((x) => g.people[x] && !g.out?.has(x) && (g.avg[x]?.GP ?? 0) >= 3 && !sumStat(ps, 0, s.i, x, "H")).sort((x, y) => hits(g, y) - hits(g, x)).slice(0, 3)) {
        const turns = (left * 4.2 - nine.indexOf(id) + 4) / 9;
        if (turns >= 0.8) put("man", { team: side.id, who: person(id) }, "man", [1, Math.log(turns), logit(hits(g, id)) - logit(0.222)]);
      }
    }
  }
  if (h.n <= 5)
    for (const side of g.sides) {
      const id = pitcher(g, side.id);
      if (!id || !sumStat(ps, 0, s.i, id, "GS")) continue;
      const n = sumStat(ps, 0, s.i, id, "PK");
      const seen = ps.reduce((m, x) => m + Number(Object.entries(x.deltas).some(([w, d]) => d.PA && g.people[w] && g.people[w].team !== side.id)), 0);
      const come = Math.max(3, 23 - seen) * ks(g, id);
      const z = (to: number) => (to - 0.5 - n - come) / Math.sqrt(come * 0.95 + 0.3);
      const to = evenest(Array.from({ length: 18 }, (_, k) => k + 3).filter((x) => x >= n + 2), (x) => reach("baseball-ks", z(x)));
      if (to) put("ks", { team: side.id, who: person(id), to }, "ks", [1, z(to)]);
    }
  return out;
}

const INNING = (v: number) => v >= 1 && v <= LAST;
function fine(a: BreakAsk, sides: string[]): boolean {
  const of = a.of.slice("baseball-".length);
  const by = { period: INNING, half: (v: string) => v === "top" || v === "bottom" };
  if (of === "score" || of === "walk") return shaped(a, sides, { period: INNING });
  if (of === "hit") return shaped(a, sides, { team: true, ...by });
  if (of === "k") return shaped(a, sides, by);
  if (of === "two") return shaped(a, sides, { team: true, who: true, and: true, ...by });
  if (of === "up" || of === "back") return shaped(a, sides, { team: true, who: true, ...by });
  if (of === "pitches") return shaped(a, sides, { to: (v: number) => v === 15 || v === 16, ...by });
  if (of === "first") return shaped(a, sides, { team: true, ...(a.who ? { who: true } : {}), ...by });
  if (of === "man") return shaped(a, sides, { team: true, who: true });
  if (of === "ks") return shaped(a, sides, { team: true, who: true, to: (v: number) => v >= 3 && v <= 20 });
  if (of === "total") return shaped(a, sides, { to: (v: number) => v >= 3 && v <= 60 });
  if (of === "tie") return shaped(a, sides, { team: true });
  return (of === "opens" || of === "next" || of === "homer" || of === "more") && shaped(a, sides, {});
}

function says(a: BreakAsk, called: Called, seen: Play[], sides: [AskSide, AskSide]): Says {
  const last = seen.length - 1;
  const p = seen[last];
  const [name, other] = [a.who, a.and].map((w) => (w ? called(bare(w)) : ""));
  const side = shortOf(sides, a.team);
  const stat = (k: string) => sumStat(seen, 0, last, bare(a.who), k);
  const score = `${sides[0].short} ${scoreAt(seen, last, sides[0].id)}, ${sides[1].short} ${scoreAt(seen, last, sides[1].id)}`;
  const sum = sides.reduce((n, x) => n + scoreAt(seen, last, x.id), 0);
  const nine = due(p).slice(0, 5);
  const coming = p ? after(halfOf(p)) : { n: 1, half: "top" as const };
  const up = nine.length >= 3 ? `${called(nine[0])}, ${called(nine[1])} and ${called(nine[2])} up` : named(coming);
  const inning = `the ${ord(a.period ?? coming.n)}`;
  switch (a.of.slice("baseball-".length)) {
    case "opens":
      return { lead: `${sides[0].short} at ${sides[1].short}`, ask: "Who scores first?", short: "Who scores first?", title: "Who scores first", chip: "First to score", answers: twoOf(sides) };
    case "hit":
      return { lead: up, ask: `Do the ${side} get a hit this inning?`, short: `A hit for the ${side}?`, title: `A hit for the ${side}`, chip: `${side} get a hit`, answers: YES_NO };
    case "k":
      return { lead: up, ask: "Does anybody strike out this inning?", short: "Anybody strike out?", title: "Somebody strikes out", chip: "A strikeout", answers: YES_NO };
    case "up": {
      const n = nine.indexOf(bare(a.who)) + 1;
      return { lead: n ? `${name}\u2019s up ${["first", "second", "third", "fourth", "fifth"][n - 1]}` : up, ask: "Does he get to bat this inning?", short: `${name} bats this inning?`, title: `${name} gets to bat`, chip: `${name} bats`, answers: YES_NO };
    }
    case "two":
      return { lead: `${name} and ${other} are up first`, ask: "Does either of them get a hit?", short: `A hit for ${name} or ${other}?`, title: `A hit for ${name} or ${other}`, chip: `${name} or ${other} hits`, answers: YES_NO };
    case "pitches":
      return { lead: up, ask: `${a.to} pitches or more this inning?`, short: `${a.to} pitches or more?`, title: `${a.to} pitches or more`, chip: `${a.to} pitches`, answers: YES_NO };
    case "first":
      return { lead: name ? `${name}\u2019s up first` : named(coming), ask: "First pitch: a ball or a strike?", short: "First pitch: a ball or a strike?", title: "The first pitch", chip: "First pitch", answers: [{ value: "strike", label: "Strike" }, { value: "ball", label: "Ball" }] };
    case "score":
      return { lead: score, ask: `Does anybody score in ${inning}?`, short: `Anybody score in ${inning}?`, title: `Somebody scores in ${inning}`, chip: `A run in ${inning}`, answers: YES_NO };
    case "walk":
      return { lead: `${ord(a.period!)} inning next`, ask: `Does anybody walk in ${inning}?`, short: `A walk in ${inning}?`, title: `A walk in ${inning}`, chip: `A walk in ${inning}`, answers: YES_NO };
    case "back":
      return { lead: `${name} has thrown ${stat("PC")} ${stat("PC") === 1 ? "pitch" : "pitches"}`, ask: `Is he back out for ${inning}?`, short: `${name} back for ${inning}?`, title: `${name} back for ${inning}`, chip: `${name} is back`, answers: YES_NO };
    case "next":
      return { lead: up, ask: "Who scores next?", short: "Who scores next?", title: "Who scores next", chip: "Next to score", answers: twoOf(sides) };
    case "man":
      return { lead: stat("AB") ? `${name} is 0 for ${stat("AB")}` : `${name} has no hits yet`, ask: "Does he get a hit before it\u2019s over?", short: `${name} gets a hit?`, title: `${name} gets a hit`, chip: `${name} gets a hit`, answers: YES_NO };
    case "ks":
      return { lead: `${name} has ${stat("PK") || "no"} ${stat("PK") === 1 ? "strikeout" : "strikeouts"}${stat("PK") ? "" : " yet"}`, ask: `Does he get to ${a.to}?`, short: `${name} to ${a.to} strikeouts?`, title: `${name} to ${a.to} strikeouts`, chip: `${name} to ${a.to}`, answers: YES_NO };
    case "homer": {
      const n = seen.filter(homer).length;
      return { lead: n ? `${n} so far` : "None so far", ask: `${n ? "Another" : "A"} home run before it\u2019s over?`, short: `${n ? "Another" : "A"} home run?`, title: `${n ? "Another" : "A"} home run`, chip: `${n ? "Another" : "A"} home run`, answers: YES_NO };
    }
    case "total":
      return { lead: `${sum || "No"} ${sum === 1 ? "run" : "runs"} so far`, ask: `${a.to} runs or more by the end?`, short: `${a.to} runs or more?`, title: `${a.to} runs or more`, chip: `${a.to} runs`, answers: YES_NO };
    case "more":
      return { lead: score, ask: "Does anybody score again?", short: "Does anybody score again?", title: "Somebody scores again", chip: "Another run", answers: YES_NO };
    default:
      return { lead: `${side} down ${Math.abs(leadOf(seen, last, a.team!))}`, ask: "Do they tie it up?", short: `The ${side} tie it up?`, title: `The ${side} tie it up`, chip: `${side} tie it`, answers: YES_NO };
  }
}
const homer = (p: Play) => !p.final && (p.kind === "home-run" || allOf(p, "HR") > 0);
function when(a: BreakAsk): string {
  const of = a.of.slice("baseball-".length);
  if (of === "back") return a.half === "top" ? `as the ${ord(a.period!)} starts` : `in the middle of the ${ord(a.period!)}`;
  if (of === "score" || of === "walk") return `by the end of the ${ord(a.period!)}`;
  return { opens: "on the first run", first: "on the first pitch", next: "on the next run", ks: "by the time he\u2019s done" }[of] ?? (a.half ? "by the third out" : "by the end");
}
function result(a: BreakAsk, called: Called, answer: string, sides: [AskSide, AskSide]): string {
  const yes = answer === "yes";
  const [name, other] = [a.who, a.and].map((w) => (w ? called(bare(w)) : ""));
  const side = shortOf(sides, a.team);
  const inning = `in the ${ord(a.period ?? 1)}`;
  switch (a.of.slice("baseball-".length)) {
    case "opens": return `The ${shortOf(sides, answer)} scored first`;
    case "next": return `The ${shortOf(sides, answer)} scored next`;
    case "hit": return yes ? `The ${side} got a hit` : `No hits for the ${side}`;
    case "k": return yes ? "Somebody struck out" : "Nobody struck out";
    case "up": return yes ? `${name} got to bat` : `${name} didn\u2019t get to bat`;
    case "two": return yes ? `${name} or ${other} got a hit` : `No hit for ${name} or ${other}`;
    case "pitches": return `${yes ? "" : "Not "}${a.to} pitches${yes ? " or more" : ""}`;
    case "first": return answer === "ball" ? "It was a ball" : "It was a strike";
    case "score": return `${yes ? "Somebody" : "Nobody"} scored ${inning}`;
    case "walk": return `${yes ? "Somebody" : "Nobody"} walked ${inning}`;
    case "back": return yes ? `${name} was back out` : `${name} was done`;
    case "man": return yes ? `${name} got a hit` : `No hit for ${name}`;
    case "ks": return `${name} ${yes ? "got" : "didn\u2019t get"} to ${a.to} strikeouts`;
    case "homer": return yes ? "There was a home run" : "No home run after that";
    case "total": return `${yes ? "" : "Not "}${a.to} runs${yes ? " or more" : ""}`;
    case "more": return yes ? "Somebody scored again" : "Nobody scored again";
    default: return yes ? `The ${side} tied it up` : `The ${side} didn\u2019t tie it up`;
  }
}

function came(a: BreakAsk, ps: Play[], i0: number, over: boolean): Came {
  const last = ps.length - 1;
  const { end, first, none, never } = settler(ps, i0, over, (ps[last]?.period ?? 0) < LAST);
  const [who, and] = [bare(a.who), bare(a.and)];
  const inIt = (p: Play) => p.period === a.period && (a.half == null || p.half === a.half);
  /** Its half inning's over (or the whole of its inning): three out, or the next one's begun. */
  const stop = () => first((p) => later(p, a.period!, a.half) || (inIt(p) && third(p) && !doubtful(p) && (a.half != null || p.half === "bottom")));
  const within = (f: (p: Play, i: number) => boolean): Came => {
    const s = stop();
    const i = first((p, k) => (s < 0 || k <= s) && inIt(p) && !p.final && f(p, k));
    return i >= 0 ? end("yes", i) : s >= 0 ? end("no", s) : never();
  };
  const ever = (f: (p: Play, i: number) => boolean): Came => ((i) => (i >= 0 ? end("yes", i) : never()))(first(f));
  switch (a.of.slice("baseball-".length)) {
    case "opens":
    case "next": {
      const i = first((_, k) => !!gained(ps, k));
      return i < 0 ? none() : end(gained(ps, i)!.team, i);
    }
    case "first":
    case "back": {
      // (Its own first pitch. Where there isn't one in its half, there's nothing to say.)
      const i = first((p) => later(p, a.period!, a.half) || (inIt(p) && PITCH.has(p.kind)));
      if (i < 0) return none();
      if (!inIt(ps[i])) return end("off", i);
      if (a.of === "baseball-first") return end(ps[i].kind === "ball" ? "ball" : "strike", i);
      return !allOf(ps[i], "PC") ? end("off", i) : end(ps[i].deltas[who]?.PC ? "yes" : "no", i);
    }
    case "hit":
      return within((p) => allOf(p, "H") > 0);
    case "walk":
      return within((p) => allOf(p, "BB") > 0);
    case "k":
      return within((p) => allOf(p, "PK") > 0);
    case "two":
      return within((p) => !!(p.deltas[who]?.H || p.deltas[and]?.H));
    case "up":
      return within((p) => (p.spot?.sport === "baseball" && !p.spot.next && p.spot.batter === who) || !!p.deltas[who]?.PA);
    case "pitches": {
      let n = 0;
      return within((p) => (n += allOf(p, "PC")) >= a.to!);
    }
    case "score":
      return within((_, k) => !!gained(ps, k));
    case "more":
      return ever((_, k) => !!gained(ps, k));
    case "tie":
      return ever((_, k) => leadOf(ps, k, a.team!) >= 0);
    case "homer":
      return ever(homer);
    case "total":
      return ever((_, k) => Object.values(ps[k].score).reduce((n, v) => n + v, 0) >= a.to!);
    case "man":
      return ever((p) => !!p.deltas[who]?.H);
    case "ks": {
      let n = sumStat(ps, 0, i0, who, "PK");
      const yes = first((p) => (n += p.deltas[who]?.PK ?? 0) >= a.to!);
      if (yes >= 0) return end("yes", yes);
      // Somebody else is throwing in the half that's his side's to pitch: he's done.
      const half = ps.slice(0, i0 + 1).findLast((p) => p.deltas[who]?.PC)?.half;
      const no = first((p) => !p.final && p.half === half && PITCH.has(p.kind) && allOf(p, "PC") > 0 && !p.deltas[who]?.PC);
      return no >= 0 ? end("no", no) : never();
    }
  }
  return OPEN;
}

export const BASEBALL: BreakSport = {
  name: "baseball",
  league: "baseball/mlb",
  of: KINDS,
  soon: new Set(["opens", "score", "walk", "hit", "two", "up", "k", "pitches", "first", "back"]),
  stops,
  asks,
  quick(ps, s) {
    if (s.brk === "opens") return ["opens"];
    return ps[s.i].period >= 6 && Math.abs(leadOf(ps, s.i, Object.keys(ps[s.i].score)[0])) >= GONE ? ["first", "up"] : ["score", "two", "hit", "up", "walk", "k", "pitches", "back", "first"];
  },
  long(ps, s) {
    if (s.brk === "opens" || (ps[s.i].period >= 6 && Math.abs(leadOf(ps, s.i, Object.keys(ps[s.i].score)[0])) >= GONE)) return [];
    return ["more", "tie", "next", "ks", "man", "homer", "total"];
  },
  // (In the middle of an inning somebody's on, or two are out, and nothing there's been counted for that.)
  alike: [["opens", "next"]],
  walk: [],
  last: (ps, s) => s.brk === "inning" && ps[s.i].period === LAST - 1,
  quiet: (ps, s) => s.i >= 0 && ps[s.i].period >= LAST,
  late: (ps, i) => i >= 0 && after(halfOf(ps[i])).n >= 7,
  snap: (p) => PITCH.has(p.kind),
  fine,
  says,
  when,
  result,
  standing(a, ps) {
    if (a.of === "baseball-ks") return { now: sumStat(ps, 0, ps.length - 1, bare(a.who), "PK"), to: a.to!, unit: "strikeouts" };
    if (a.of === "baseball-total") return { now: Object.values(ps[ps.length - 1]?.score ?? {}).reduce((n, v) => n + v, 0), to: a.to!, unit: "runs" };
    return null;
  },
  came,
  about: (a) => (/-(two|up|back|man|ks)$/.test(a.of) ? "player" : /-(hit|walk|k|pitches|first|homer)$/.test(a.of) ? "play" : "score"),
  far: (a) => (a.of === "baseball-first" ? 0 : a.period != null ? 1 : /-(man|homer|total|more|tie)$/.test(a.of) ? 9 : 2),
  words: { every: "Every break", all: 17, big: 4, late: "7th inning on" },
};
