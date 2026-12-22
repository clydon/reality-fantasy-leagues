// The mid-game calls' chances, their raw rows (docs/design-round/midgame-calls.md, "What each answer is worth"): every question the lab's
// maker asks, and every drive, in a set of real games, with what was known at the moment and what happened. midgame-chances.py fits them
// on 2025's weeks 1 to 9 and checks them on weeks 10 to 18 and on Week 15 of 2026. No server, no database.
//
//   node scripts/dev-test/midgame-chances.js > (writes .ui-atlas/midgame/chances-rows.json)      then      python scripts/dev-test/midgame-chances.py
/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { games, inputOf, at, KEPT } = require("./midgame-proof.js");
const M = at("new/dev/midgame-lab/questions.ts");
const week = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(os.homedir(), "rfl-tapes/sports/football-nfl-2025.json"), "utf8")).events.map((e) => [e.id, e.week]));
const drives = [];
const asked = [];
const ratios = [];
const STOP = /timeout|warning|^end/;
for (const season of [true, false])
  for (const g of games(season)) {
    const o = inputOf(g);
    const set = season ? (week[g.id] <= 9 ? "fit" : "check") : "2026";
    const plays = o.plays.filter((p) => !p.final);
    const yards = (side) => o.projections.filter((p) => p.side === side).reduce((n, p) => n + p.RYDS + (p.position === "QB" ? p.PYDS : 0), 0);
    // Every drive after the first: who has it, how it came to them, from where (null: a kickoff still to come), the clock and the score.
    const units = [...new Set(plays.map((p) => p.unit).filter(Boolean))];
    for (const u of units.slice(1)) {
      const mine = plays.filter((p) => p.unit === u && p.kind !== "kickoff" && !STOP.test(p.kind));
      const first = mine[0];
      if (!first || first.period > 4 || !first.team) continue;
      const i = plays.indexOf(first);
      const prev = plays.slice(0, i).reverse().find((p) => !STOP.test(p.kind));
      const kick = !prev || prev.kind === "kickoff" || first.period !== prev.period && first.period === 3;
      const home = o.sides[1].id === first.team;
      const from = prev?.spot?.driveFrom ?? first.spot?.driveFrom ?? null;
      const x = first.spot?.driveFrom ?? from;
      const togo = x == null ? null : home ? 100 - x : x;
      const other = o.sides.find((s) => s.id !== first.team).id;
      const before = plays[i - 1]?.score ?? first.score;
      const last = mine[mine.length - 1];
      const got = (last.score[first.team] ?? 0) - (before[first.team] ?? 0);
      const has = (k) => mine.some((p) => Object.values(p.deltas ?? {}).some((d) => (d[k] ?? 0) > 0));
      const next = plays.slice(plays.indexOf(last) + 1).find((p) => p.unit && p.team && !STOP.test(p.kind));
      const half = (p) => Math.ceil(p.period / 2);
      const end = got >= 6 ? "Touchdown" : got >= 2 ? "Field goal" : has("FGA") ? "Missed" : has("PUNT") ? "Punt" : !next || half(next) !== half(last) ? "None" : "Turnover";
      const left = M.clockS(first.clock);
      drives.push({ set, kick, togo, left: left + (first.period % 2 ? 900 : 0), period: first.period, lead: (before[first.team] ?? 0) - (before[other] ?? 0), off: yards(first.team), def: yards(other), end });
    }
    // Everyone who could have been asked about at each break, and both teams' points: what came, against what was expected.
    const lines = {};
    let was = -999;
    plays.forEach((p, i) => {
      for (const [who, d] of Object.entries(p.deltas ?? {})) for (const [k, v] of Object.entries(d)) (lines[who] ??= {})[k] = (lines[who][k] ?? 0) + v;
      const brk = p.period <= 4 ? M.breakAt(plays, i, o.sides) : null;
      const between = brk === "quarter" || brk === "half";
      const left = between ? 0 : M.clockS(p.clock);
      const gone = (p.period - 1) * 900 + (900 - left);
      if (!brk || left == null || gone - was < 240) return;
      was = gone;
      const now = { period: p.period, left, gone, between };
      const inPart = (part) => plays.slice(i + 1).filter((x) => part.until.kind === "end" || x.period <= part.until.period);
      for (const x of M.playersNow(o, plays.slice(0, i + 1), lines, now)) {
        const part = M.partFor(now, x.num.stat === "PYDS" ? 360 : 660);
        const base = part ? x.whole * (part.seconds / 3600) : 0;
        if (base * 0.8 < x.num.least) continue;
        ratios.push({ set, stat: x.num.stat, cell: M.cellOf(p.period, between, M.leadOf(p.score, x.who.team, o.sides)), base, got: inPart(part).reduce((n, y) => n + (y.deltas?.[x.who.id]?.[x.num.stat] ?? 0), 0) });
      }
      const part = M.partFor(now, 480);
      if (part && o.total) {
        const sum = o.sides.reduce((n, s) => n + (p.score[s.id] ?? 0), 0);
        const end = inPart(part).pop()?.score ?? p.score;
        ratios.push({ set, stat: "score", cell: (between ? p.period + 1 : p.period) <= 2 ? "first" : "after", base: M.wholeGame(o.total, sum, gone / 3600) * (part.seconds / 3600), got: o.sides.reduce((n, s) => n + (end[s.id] ?? 0), 0) - sum });
      }
    });
    for (const q of M.questionsOf(o)) {
      const s = M.standing(q, o.plays, o.sides, true);
      const p = plays.find((x) => x.id === q.id);
      const ball = q.lead.includes("get the ball") ? o.sides.find((x) => q.lead.startsWith(x.short))?.id : null;
      asked.push({ set, id: g.id, kind: q.kind, stat: q.track?.stat ?? null, basis: q.basis ?? null, need: q.track ? q.track.to - q.track.from : null, answers: q.answers.map((a) => a.value), ball, home: o.sides[1].id, answer: s.answer, period: q.period, left: q.kind === "half" ? 0 : M.clockS(q.clock), lead: q.team ? M.leadOf(p.score, q.team, o.sides) : ball ? M.leadOf(p.score, ball, o.sides) : 0, off: ball ? yards(ball) : null, def: ball ? yards(o.sides.find((x) => x.id !== ball).id) : null, yh: yards(o.sides[1].id), ya: yards(o.sides[0].id), togo: q.togo ?? null, ask: `${q.lead}. ${q.ask}` });
    }
  }
fs.writeFileSync(path.join(KEPT, "chances-rows.json"), JSON.stringify({ drives, asked }));
fs.writeFileSync(path.join(KEPT, "ratios.json"), JSON.stringify(ratios));
console.log(drives.length, "drives,", asked.length, "questions");
const c = {};
for (const d of drives.filter((d) => d.set === "fit")) (c[d.end] = (c[d.end] ?? 0) + 1);
console.log(c, "togo known", drives.filter((d) => d.togo != null).length);
