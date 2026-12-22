// The lab's question maker (src/new/dev/midgame-lab/questions.ts) proved on real games (docs/design-round/midgame-calls.md): how many a
// game and when, how evenly each kind splits, the best and worst it wrote, and one game's timeline for a quiet couch and a busy one. Its
// lines are fitted on 2025's games (--fit) and tried on Week 15 of 2026, games it never saw. The games are midgame-proof.js's.
//
//   node scripts/dev-test/midgame-maker.js --fit                      the middles (MIDDLE, POINTS_MIDDLE), by stat and score
//   node scripts/dev-test/midgame-maker.js [--season] [--list] [--pace=calm|usual|lots] [--json=<out>]
//   node scripts/dev-test/midgame-maker.js --timeline=401873136 --json=<out>    a quiet couch's and a busy one's (a call a drive)
/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require("fs");
const { games, inputOf, at } = require("./midgame-proof.js");
const M = at("new/dev/midgame-lab/questions.ts");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const has = (k) => process.argv.includes(`--${k}`);
const mid = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const pct = (n, d) => `${Math.round((100 * n) / d)}%`;

function fit() {
  const cells = {};
  const pts = { first: [], after: [] };
  for (const g of games(true)) {
    const o = inputOf(g);
    const plays = o.plays.filter((p) => !p.final);
    const lines = {};
    let last = -999;
    for (let i = 0; i < plays.length; i++) {
      const p = plays[i];
      for (const [who, d] of Object.entries(p.deltas ?? {})) for (const [k, v] of Object.entries(d)) (lines[who] ??= {})[k] = (lines[who][k] ?? 0) + v;
      const brk = p.period <= 4 ? M.breakAt(plays, i, o.sides) : null;
      if (!brk) continue;
      const between = brk === "quarter" || brk === "half";
      const left = between ? 0 : M.clockS(p.clock);
      if (left == null) continue;
      const gone = (p.period - 1) * 900 + (900 - left);
      if (gone - last < 240) continue;
      last = gone;
      const now = { period: p.period, left, gone, between };
      const first = (between ? p.period + 1 : p.period) <= 2;
      const inPart = (part) => plays.slice(i + 1).filter((x) => (part.until.kind === "end" ? true : x.period <= part.until.period));
      for (const x of M.playersNow(o, plays.slice(0, i + 1), lines, now)) {
        const part = M.partFor(now, x.num.stat === "PYDS" ? 360 : 660);
        if (!part) continue;
        const base = x.whole * (part.seconds / 3600);
        if (base * 0.8 < x.num.least) continue;
        const got = inPart(part).reduce((n, y) => n + (y.deltas?.[x.who.id]?.[x.num.stat] ?? 0), 0);
        const lead = M.leadOf(p.score, x.who.team, o.sides);
        const cell = first ? "first" : lead <= -7 ? "trail" : lead >= 7 ? "ahead" : "close";
        ((cells[x.num.stat] ??= {})[cell] ??= []).push(got / base);
      }
      const part = M.partFor(now, 480);
      if (part && o.total) {
        const sum = o.sides.reduce((n, s) => n + (p.score[s.id] ?? 0), 0);
        const inside = inPart(part);
        const end = inside.length ? o.sides.reduce((n, s) => n + (inside[inside.length - 1].score[s.id] ?? 0), 0) : sum;
        pts[first ? "first" : "after"].push((end - sum) / (M.wholeGame(o.total, sum, gone / 3600) * (part.seconds / 3600)));
      }
    }
  }
  for (const [s, c] of Object.entries(cells)) console.log(s, Object.entries(c).map(([k, v]) => `${k} ${mid(v).toFixed(2)} (${v.length})`).join("  "));
  console.log("points", Object.entries(pts).map(([k, v]) => `${k} ${mid(v).toFixed(2)} (${v.length})`).join("  "));
}

function run() {
  const all = [];
  const counts = [];
  const gaps = [];
  const pace = M.PACES[arg("pace", "usual")];
  for (const g of games()) {
    const o = { ...inputOf(g), pace };
    const qs = M.questionsOf(o);
    counts.push(qs.length);
    const name = `${o.sides[0].abbr} at ${o.sides[1].abbr}`;
    if (has("list")) console.log(`\n${name} (${g.id})`);
    const plays = o.plays.filter((p) => !p.final);
    qs.forEach((q, i) => {
      if (i) gaps.push((q.at - qs[i - 1].at) / 60000);
      const s = M.standing(q, o.plays, o.sides, true);
      const n = plays.findIndex((p) => p.id === q.id);
      const next = plays.slice(n + 1).find((p) => !/timeout|warning|^end/.test(p.kind));
      const x = { game: g.id, name, ...q, brk: plays[n].kind, sides: o.sides, result: s, lasts: s.at ? (s.at - q.at) / 60000 : null, opens: next ? (Date.parse(next.at) - q.at) / 1000 : null };
      all.push(x);
      const said = o.sides.find((y) => y.id === s.answer)?.short ?? s.answer;
      if (has("list")) console.log(`  Q${q.period} ${q.clock.padEnd(6)}${q.kind.padEnd(10)}${`${q.lead}. ${q.ask}`.padEnd(84)}→ ${said}${s.value != null ? ` (${s.value})` : ""}, ${x.lasts?.toFixed(0)} min`);
    });
  }
  console.log(`\n${all.length} questions, ${counts.length} games: ${(all.length / counts.length).toFixed(1)} a game (${Math.min(...counts)} to ${Math.max(...counts)}); real minutes between: middle ${mid(gaps).toFixed(0)}, shortest ${Math.min(...gaps).toFixed(0)}, longest ${Math.max(...gaps).toFixed(0)}; how long one lasts: middle ${mid(all.map((x) => x.lasts).filter((x) => x != null)).toFixed(0)} min`);
  const byP = [1, 2, 3, 4].map((p) => (all.filter((x) => x.period === p).length / counts.length).toFixed(1));
  console.log(`  by quarter ${byP.join(", ")}; the next play within 20 s: ${all.filter((x) => x.opens != null && x.opens < 20).length}`);
  const by = {};
  for (const x of all) (by[x.kind === "player" ? `player ${x.track.stat}` : x.kind] ??= []).push(x);
  for (const [k, xs] of Object.entries(by).sort((a, b) => b[1].length - a[1].length)) {
    const c = {};
    for (const x of xs) {
      const a = x.result.answer === x.sides[0].id ? "away" : x.result.answer === x.sides[1].id ? "home" : x.result.answer;
      c[a] = (c[a] ?? 0) + 1;
    }
    console.log(`  ${k.padEnd(16)}${String(xs.length).padStart(5)}  ${Object.entries(c).sort((a, b) => b[1] - a[1]).map(([a, n]) => `${a} ${pct(n, xs.length)}`).join(", ")}`);
  }
  const yn = all.filter((x) => ["yes", "no"].includes(x.result.answer));
  console.log(`  every yes or no: yes ${pct(yn.filter((x) => x.result.answer === "yes").length, yn.length)} of ${yn.length}`);
  if (arg("json")) fs.writeFileSync(arg("json"), JSON.stringify(all));
}

function timeline() {
  for (const g of games()) {
    if (g.id !== arg("timeline")) continue;
    const o = inputOf(g);
    const plays = o.plays.filter((p) => !p.final);
    // A busy couch: someone calls each drive a minute after it's over, their own way in (Make a game's next drive).
    const units = [...new Set(plays.map((p) => p.unit).filter(Boolean))];
    const drives = units.map((u) => plays.filter((p) => p.unit === u && p.kind !== "kickoff").pop()).filter(Boolean);
    const calls = drives.slice(0, -2).map((p) => ({ at: Date.parse(p.at) + 60_000 }));
    const out = {
      game: g.id,
      sides: o.sides,
      start: Date.parse(plays[0].at),
      end: Date.parse(plays[plays.length - 1].at),
      periods: [1, 2, 3, 4].map((n) => ({ from: Date.parse(plays.find((p) => p.period === n).at), to: Date.parse(plays.filter((p) => p.period === n).pop().at) })),
      quiet: M.questionsOf(o).map((q) => ({ ...q, result: M.standing(q, o.plays, o.sides, true) })),
      busy: M.questionsOf({ ...o, calls, others: true }).map((q) => ({ ...q, result: M.standing(q, o.plays, o.sides, true) })),
      calls,
    };
    console.log(`${o.sides[0].abbr} at ${o.sides[1].abbr}: ${((out.end - out.start) / 60000).toFixed(0)} real minutes; quiet ${out.quiet.length}, busy ${out.busy.length} beside ${calls.length} people's`);
    if (arg("json")) fs.writeFileSync(arg("json"), JSON.stringify(out));
  }
}
if (has("fit")) fit();
else if (arg("timeline")) timeline();
else run();
