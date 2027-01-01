import type { Play } from "@/lib/sports/sport";
import { evenest, leadAt, OPEN, ord, otherOf, put, reach, scoreAt, sideOf, sumStat, timeOf, twoSides, type Came, type Game, type Made, type Question, type Sport, type Stop } from "./kit";

// Baseball's (the MLB's). Its breaks are the plainest there are: one after every half inning, two minutes and a quarter of it, and nobody has to guess which are television's. So what's asked is mostly
// about the half inning that's coming, or the whole of the next one, and it's known by the next break. A run in a half inning is one in four, so that's never asked of one side; of an inning it's even.

const PITCH = /^(ball|strike|in-play)$/;
const LAST = 9;
type Half = { n: number; half: "top" | "bottom" };
const halfOf = (p: Play): Half => ({ n: p.period, half: p.half === "bottom" ? "bottom" : "top" });
const outs = (p: Play) => (p.spot?.sport === "baseball" ? p.spot.outs : 0);
const over = (ps: Play[], i: number) => outs(ps[i]) >= 3 && ps[i].kind !== "inning" && !(ps[i + 1] && outs(ps[i + 1]) >= 3 && ps[i + 1].period === ps[i].period && ps[i + 1].half === ps[i].half);
const after = ({ n, half }: Half): Half => (half === "top" ? { n, half: "bottom" } : { n: n + 1, half: "top" });
/** Who's batting in one. */
const batting = (g: Game, h: Half) => g.sides[h.half === "top" ? 0 : 1];
const named = (h: Half) => `${h.half === "top" ? "Top" : "Bottom"} of the ${ord(h.n)}`;

/** A side's nine as they stand, and how many of its turns are done: whoever batted last in each place. */
function lineup(g: Game, upto: number, team: string) {
  const nine = [...(g.order?.[team] ?? [])];
  let done = 0;
  for (let i = 0; i <= upto; i++) for (const [who, d] of Object.entries(g.plays[i].deltas ?? {})) if (d.PA && g.people[who]?.team === team) nine[done++ % 9] = who;
  return { nine, done, next: (k: number): string | undefined => nine[(done + k - 1) % 9] };
}
/** A hit, each time he's up: his own season leaned on everybody's. */
const hits = (g: Game, id: string) => (((g.avg[id]?.H ?? 0) * (g.avg[id]?.GP ?? 0) + 0.222 * 150) / ((g.avg[id]?.PA ?? 0) * (g.avg[id]?.GP ?? 0) + 150));
const logit = (p: number) => Math.log(p / (1 - p));
const pitcher = (g: Game, upto: number, team: string) => {
  for (let i = upto; i >= 0; i--) for (const [who, d] of Object.entries(g.plays[i].deltas ?? {})) if (d.PC && g.people[who]?.team === team) return who;
};
/** What a pitcher strikes out of everybody he sees, and how many he sees in a start. */
const ks = (g: Game, id: string) => ((g.avg[id]?.PK ?? 0) * (g.avg[id]?.GP ?? 0) + 0.22 * 60) / (((g.avg[id]?.OUTS ?? 0) * (g.avg[id]?.GP ?? 0)) * 1.42 + 60);

export const baseball: Sport = {
  league: "baseball/mlb",
  // (Nobody's playing in December: the NFL's and the NBA's, off the same feed.)
  lags: [20, 35, 37, 41, 45, 59].map((s) => s + 12),
  rests: () => [],
  lateChips: (g, q) => q.i >= 0 && after(halfOf(g.plays[q.i])).n >= 7,
  far: (g, q) => (q.i < 0 ? 0 : Math.min(1, ((h) => (h.n - 1) * 2 + (h.half === "bottom" ? 1 : 0))(after(halfOf(g.plays[q.i]))) / 18)),
  starts: (g, i) => g.plays.findIndex((p, k) => k > i && PITCH.test(p.kind)),
  paces: {
    inning: { at: "tv", gapMs: 0, long: 3, only: (s) => s.brk !== "middle" },
    twelve: { at: "tv", gapMs: 0, long: 3, only: (s, g) => s.brk !== "middle" || [3, 5, 7].includes(g.plays[s.i].period) },
    half: { at: "tv", gapMs: 4 * 60_000, long: 3 },
    every: { at: "all", gapMs: 1.5 * 60_000, long: 3 },
  },
  stops(g) {
    const ps = g.plays;
    const out: Stop[] = [{ i: -1, at: timeOf(ps.find((p) => p.at)) - 3 * 60_000, brk: "opens", where: "tv" }];
    ps.forEach((p, i) => {
      if (over(ps, i)) out.push({ i, at: timeOf(p), brk: p.half === "bottom" ? "inning" : "middle", where: "tv" });
      else if (p.kind === "pitching-change" && ps[i - 1] && outs(ps[i - 1]) < 3 && ps[i - 1].kind !== "inning" && ps[i - 1].half === p.half) out.push({ i, at: timeOf(ps[i - 1]), brk: "pitcher", where: "short" });
    });
    return out;
  },
  last: (g, s) => s.i >= 0 && s.brk === "inning" && g.plays[s.i].period === LAST - 1,
  // The last there is comes with the ninth still to play.
  late: (g, s) => s.i >= 0 && g.plays[s.i].period >= LAST,
  quick(g, s) {
    if (s.brk === "opens") return ["opens"];
    if (s.brk === "pitcher") return ["run", "first"];
    if (g.plays[s.i].period >= 6 && Math.abs(leadAt(g, s.i, g.sides[0].id)) >= 7) return ["first", "up"];
    return ["score", "two", "hit", "up", "walk", "k", "pitches", "back", "first"];
  },
  long(g, s) {
    if (s.brk === "opens" || s.brk === "pitcher") return [];
    if (g.plays[s.i].period >= 6 && Math.abs(leadAt(g, s.i, g.sides[0].id)) >= 7) return [];
    return ["more", "tie", "next", "ks", "man", "homer", "total"];
  },

  asks(g, s) {
    const [away, home] = g.sides;
    const fav = -g.edge;
    const out: Made[] = [];
    if (s.brk === "opens") return [put({ kind: "opens", quick: true, lead: `${away.short} at ${home.short}`, ask: "Who scores first?", short: "Who scores first?", when: "On the first run" }, "m.opens", [1, fav], twoSides(g))];
    const ps = g.plays;
    const p = ps[s.i];
    const sum = scoreAt(g, s.i, away.id) + scoreAt(g, s.i, home.id);
    const perHalf = ((g.total ?? 8.5) - 8.5) / 2;
    if (s.brk === "pitcher") {
      const t = batting(g, halfOf(p));
      const spot = p.spot?.sport === "baseball" ? p.spot : null;
      const on = (spot?.bases ?? []).map(Number);
      const o = spot?.outs ?? 0;
      const by = { n: p.period, half: p.half };
      const n = on.reduce((a, b) => a + b, 0);
      out.push(put({ kind: "run", quick: true, team: t.id, lead: `${n ? `${n} on, ` : ""}${o ? `${o} out` : "nobody out"}`, ask: `Do the ${t.short} score before this inning’s over?`, short: `The ${t.short} score?`, when: "This inning", by: { ...by, had: scoreAt(g, s.i, t.id) } }, "m.run", [1, o, on[0] ?? 0, on[1] ?? 0, on[2] ?? 0]));
      out.push(put({ kind: "first", quick: true, lead: "A new pitcher", ask: "His first pitch: a ball or a strike?", short: "First pitch: a ball or a strike?", when: "On the first pitch" }, "m.first", [1], [{ value: "strike", label: "Strike" }, { value: "ball", label: "Ball" }]));
      return out;
    }
    const h = after(halfOf(p));
    const t = batting(g, h);
    const arms = otherOf(g, t.id);
    const { next } = lineup(g, s.i, t.id);
    const who = (k: number) => ((id) => (id ? g.people[id] : undefined))(next(k));
    const by = { n: h.n, half: h.half };
    const three = [1, 2, 3].map(next).filter((x): x is string => !!x);
    const hot = three.length === 3 ? three.reduce((n, id) => n + logit(hits(g, id)), 0) / 3 - logit(0.222) : 0;
    const arm = pitcher(g, s.i, arms.id);
    const k = arm ? logit(ks(g, arm)) - logit(0.22) : 0;
    const up = [who(1), who(2), who(3)].filter(Boolean).map((x) => x!.called);
    const due = up.length === 3 ? `${up[0]}, ${up[1]} and ${up[2]} up` : named(h);
    out.push(put({ kind: "hit", quick: true, team: t.id, lead: due, ask: `Do the ${t.short} get a hit this inning?`, short: `A hit for the ${t.short}?`, when: "This inning", by }, "m.hit", [1, hot, perHalf]));
    out.push(put({ kind: "k", quick: true, lead: due, ask: "Does anybody strike out this inning?", short: "Anybody strike out?", when: "This inning", by }, "m.k", [1, k]));
    for (const n of [4, 5]) {
      const x = who(n);
      if (x) out.push(put({ kind: "up", quick: true, team: t.id, people: [x.id], lead: `${x.called}’s up ${ord(n) === "4th" ? "fourth" : "fifth"}`, ask: "Does he get to bat this inning?", short: `${x.called} bats this inning?`, when: "This inning", by }, `m.up${n}`, [1, hot, perHalf]));
    }
    const [a, b] = [who(1), who(2)];
    if (a && b && a.called !== b.called) {
      const miss = (1 - hits(g, a.id)) * (1 - hits(g, b.id));
      out.push(put({ kind: "two", quick: true, team: t.id, people: [a.id, b.id], lead: `${a.called} and ${b.called} are up first`, ask: "Does either of them get a hit?", short: `A hit for ${a.called} or ${b.called}?`, when: "This inning", by }, "m.two", [1, logit(1 - miss), perHalf]));
    }
    // (Each number's own count: whichever's nearest even is the one.)
    for (const to of [15, 16]) out.push(put({ kind: "pitches", quick: true, lead: due, ask: `${to} pitches or more this inning?`, short: `${to} pitches or more?`, when: "This inning", by: { ...by, to } }, `m.p${to}`, [1]));
    out.push(put({ kind: "first", quick: true, lead: a ? `${a.called}’s up first` : named(h), ask: "First pitch: a ball or a strike?", short: "First pitch: a ball or a strike?", when: "On the first pitch", by }, "m.first", [1], [{ value: "strike", label: "Strike" }, { value: "ball", label: "Ball" }]));
    if (h.half === "top") out.push(put({ kind: "score", quick: true, lead: `${away.short} ${scoreAt(g, s.i, away.id)}, ${home.short} ${scoreAt(g, s.i, home.id)}`, ask: `Does anybody score in the ${ord(h.n)}?`, short: `Anybody score in the ${ord(h.n)}?`, when: `In the ${ord(h.n)}`, by: { n: h.n } }, "m.score", [1, perHalf, hot]));
    if (h.half === "top") out.push(put({ kind: "walk", quick: true, lead: `${ord(h.n)} inning next`, ask: `Does anybody walk in the ${ord(h.n)}?`, short: `A walk in the ${ord(h.n)}?`, when: `In the ${ord(h.n)}`, by: { n: h.n } }, "m.walk", [1]));
    // Whether the one who's just thrown comes back out, the next time his side's in the field.
    const mine = pitcher(g, s.i, batting(g, h).id);
    if (mine && sumStat(ps, 0, s.i, mine, "GS")) {
      const pc = sumStat(ps, 0, s.i, mine, "PC");
      const again = after(h);
      if (again.n >= 5) out.push(put({ kind: "back", quick: true, team: t.id, people: [mine], lead: `${g.people[mine].called} has thrown ${pc} pitches`, ask: `Is he back out for the ${ord(again.n)}?`, short: `${g.people[mine].called} back for the ${ord(again.n)}?`, when: `As the ${ord(again.n)} starts`, by: { n: again.n, half: again.half } }, "m.back", [1, (pc - 75) / 15, again.n - 6, sumStat(ps, 0, s.i, mine, "PR") - 2]));
    }
    // ---- longer ----
    const halves = (LAST - h.n) * 2 + (h.half === "top" ? 2 : 1);
    const lead = leadAt(g, s.i, away.id);
    const turn = h.half === "top" ? 1 : -1;
    if (halves >= 4) out.push(put({ kind: "next", quick: false, lead: due, ask: "Who scores next?", short: "Who scores next?", when: "On the next run" }, "m.next", [1, fav, turn], twoSides(g)));
    // The home side doesn't bat in the ninth if it's ahead.
    const come = (((g.total ?? 8.5) * 2) / 17.6) * ((halves - (lead < 0 ? 0.8 : 0.3)) / 2);
    const z = (to: number) => (to - 0.5 - sum - come) / Math.sqrt(2.2 * come + 0.5);
    if (halves >= 5) {
      const to = evenest(Array.from({ length: 30 }, (_, k) => k + 3).filter((n) => n > sum + 1), (n) => reach("m.total", z(n)));
      if (to) out.push(put({ kind: "total", quick: false, lead: `${sum || "No"} ${sum === 1 ? "run" : "runs"} so far`, ask: `${to} runs or more by the end?`, short: `${to} runs or more?`, when: "By the end", by: { to } }, "m.total", [1, z(to)]));
    }
    if (halves <= 6) {
      out.push(put({ kind: "more", quick: false, lead: `${away.short} ${scoreAt(g, s.i, away.id)}, ${home.short} ${scoreAt(g, s.i, home.id)}`, ask: "Does anybody score again?", short: "Does anybody score again?", when: "By the end" }, "m.more", [1, halves - 3, perHalf, lead < 0 ? 1 : 0, lead === 0 ? 1 : 0]));
      const d = Math.abs(lead);
      if (d >= 1 && d <= 2) {
        const b = sideOf(g, lead > 0 ? home.id : away.id);
        out.push(put({ kind: "tie", quick: false, team: b.id, lead: `${b.short} down ${d}`, ask: "Do they tie it up?", short: `The ${b.short} tie it up?`, when: "By the end" }, "m.tie", [1, halves - 3, d - 1]));
      }
    }
    if (halves >= 3) {
      out.push(put({ kind: "homer", quick: false, lead: `${ps.slice(0, s.i + 1).filter((x) => x.kind === "home-run").length || "No"} so far`, ask: "Another home run before it’s over?", short: "Another home run?", when: "By the end" }, "m.homer", [1, Math.log(halves / 6), perHalf]));
      for (const side of g.sides) {
        const l = lineup(g, s.i, side.id);
        const left = side.id === t.id ? Math.ceil(halves / 2) : Math.floor(halves / 2);
        // The best three of the nine who've none.
        for (const id of [...l.nine].filter((x) => x && g.people[x] && (g.avg[x]?.GP ?? 0) >= 3 && !sumStat(ps, 0, s.i, x, "H")).sort((x, y) => hits(g, y) - hits(g, x)).slice(0, 3)) {
          const place = (l.nine.indexOf(id) - (l.done % 9) + 9) % 9;
          const turns = (left * 4.2 - place + 4) / 9;
          const n = sumStat(ps, 0, s.i, id, "AB");
          if (turns < 0.8) continue;
          out.push(put({ kind: "man", quick: false, team: side.id, people: [id], lead: n ? `${g.people[id].called} is 0 for ${n}` : `${g.people[id].called} hasn’t a hit yet`, ask: "Does he get a hit before it’s over?", short: `${g.people[id].called} gets a hit?`, when: "By the end" }, "m.man", [1, Math.log(turns), logit(hits(g, id)) - logit(0.222)]));
        }
      }
    }
    for (const side of g.sides) {
      const id = pitcher(g, s.i, side.id);
      if (!id || !sumStat(ps, 0, s.i, id, "GS") || h.n > 5) continue;
      const n = sumStat(ps, 0, s.i, id, "PK");
      const seen = ps.slice(0, s.i + 1).filter((x) => Object.entries(x.deltas ?? {}).some(([w, d]) => d.PA && g.people[w]?.team !== side.id)).length;
      const c = Math.max(3, 23 - seen) * ks(g, id);
      const zk = (to: number) => (to - 0.5 - n - c) / Math.sqrt(c * 0.95 + 0.3);
      const to = evenest([3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((x) => x >= n + 2), (x) => reach("m.ks", zk(x)));
      if (to) out.push(put({ kind: "ks", quick: false, team: side.id, people: [id], lead: `${g.people[id].called} has ${n || "no"} ${n === 1 ? "strikeout" : "strikeouts"}`, ask: `Does he get to ${to}?`, short: `${g.people[id].called} to ${to} strikeouts?`, when: "By the time he’s done", by: { to } }, "m.ks", [1, zk(to)]));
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
    const inIt = (p: Play) => p.period === q.by.n && (q.by.half == null || p.half === q.by.half);
    /** Its half inning's over (or its whole one's), or the game is. */
    const stop = () => first((p, i) => (inIt(p) && over(ps, i) && (q.by.half != null || p.half === "bottom")) || p.period > Number(q.by.n) || (p.period === q.by.n && q.by.half === "top" && p.half === "bottom"));
    const within = (f: (p: Play, i: number) => boolean): Came => {
      const s = stop();
      const i = first((p, k) => (s < 0 || k <= s) && inIt(p) && f(p, k));
      return i >= 0 ? end("yes", i) : s >= 0 ? end("no", s) : done ? end("no", upto) : OPEN;
    };
    const ever = (f: (p: Play, i: number) => boolean): Came => ((i) => (i >= 0 ? end("yes", i) : done ? end("no", upto) : OPEN))(first(f));
    const all = (k: number) => scoreAt(g, k, away.id) + scoreAt(g, k, home.id);
    switch (q.kind) {
      case "opens":
      case "next": {
        const had = q.i < 0 ? 0 : all(q.i);
        const i = first((_, k) => all(k) > had);
        return i < 0 ? none() : end(batting(g, halfOf(ps[i])).id, i);
      }
      case "first": {
        const i = first((p) => PITCH.test(p.kind));
        return i < 0 ? none() : end(ps[i].kind === "ball" ? "ball" : "strike", i);
      }
      case "hit":
        return within((p) => Object.entries(p.deltas).some(([, d]) => !!d.H));
      case "walk":
        return within((p) => p.kind === "walk" || Object.values(p.deltas).some((d) => !!d.BB));
      case "k":
        return within((p) => Object.values(p.deltas).some((d) => !!d.PK));
      case "two":
      case "up":
        return within((p) => q.people.some((id) => (q.kind === "two" ? !!p.deltas[id]?.H : (p.spot?.sport === "baseball" && p.spot.batter === id) || !!p.deltas[id]?.PA)));
      case "pitches": {
        let n = 0;
        return within((p) => (n += Object.values(p.deltas).reduce((m, d) => m + (d.PC ?? 0), 0)) >= Number(q.by.to));
      }
      case "run":
        return within((_, k) => scoreAt(g, k, q.team!) > Number(q.by.had));
      case "score":
        return within((_, k) => all(k) > all(q.i));
      case "back": {
        const i = first((p) => inIt(p) && PITCH.test(p.kind));
        if (i < 0) return none();
        return end(ps[i].deltas[q.people[0]]?.PC ? "yes" : "no", i);
      }
      case "more":
        return ever((_, k) => all(k) > all(q.i));
      case "tie":
        return ever((_, k) => leadAt(g, k, q.team!) >= 0);
      case "homer":
        return ever((p) => p.kind === "home-run");
      case "total":
        return ever((_, k) => all(k) >= Number(q.by.to));
      case "man":
        return ever((p) => !!p.deltas[q.people[0]]?.H);
      case "ks": {
        let n = sumStat(ps, 0, q.i, q.people[0], "PK");
        const yes = first((p) => (n += p.deltas[q.people[0]]?.PK ?? 0) >= Number(q.by.to));
        if (yes >= 0) return end("yes", yes);
        // Somebody else is pitching for them: he's done.
        const no = first((p) => Object.entries(p.deltas).some(([w, d]) => !!d.PC && w !== q.people[0] && g.people[w]?.team === q.team));
        return no >= 0 ? end("no", no) : done ? end("no", upto) : OPEN;
      }
    }
    return none();
  },
  standing(g: Game, q: Question, upto: number) {
    if (q.kind === "ks") return { now: sumStat(g.plays, 0, upto, q.people[0], "PK"), to: Number(q.by.to), unit: "strikeouts" };
    if (q.kind === "total") return { now: g.sides.reduce((n, s) => n + scoreAt(g, upto, s.id), 0), to: Number(q.by.to), unit: "runs" };
    return null;
  },
};
