// Dev-only: how likely each answer to a mid-game call is (src/lib/sports/call-odds.ts): fits it on the 2025 season's recorded games and
// holds it against weeks it never saw, graded as the app settles a call (window.ts windowCall). What it learns: how a drive ends (each
// one as it's about to begin, and halfway through the drive before it), what a player's yards and both teams' points come to over what
// was expected of the time left, who wins the 2nd half by the game's line, who scores next, a side behind late scoring again, a touchdown
// in the half's last two minutes. No server, no database.
//
//   node scripts/dev-test/call-odds.js --check [--week=<dir>,<sleeper file>]
//        fitted on weeks 1 to 9 alone, then every call the app would have asked (call-prompt.ts) in weeks 10 to 18, and in a later week's
//        games: by kind, how sure it was and what came true, its log loss against saying even every time
//        --averages: asked from what each player had made a game this season before it, in place of the projections (gameyourshow.com/play
//        has no projections: src/play/averages.ts), by the same fit
//   node scripts/dev-test/call-odds.js --fit        writes src/lib/sports/call-odds.json, from the whole regular season
//   node scripts/dev-test/call-odds.js --get-lines  each 2025 game's line, read from ESPN once and kept beside the tape
//
// The tapes (kept on this PC, C:\Users\conor\rfl-tapes\sports; --tapes=<dir>): football-nfl-2025.json (the weeks), football-nfl-2025/
// summaries/<event>.json.gz, projections-2025/<week>.json (Sleeper's), lines-2025.json. A later week: a folder of <event>.json
// summaries and that week's Sleeper answer (call-prompts-replay.js --keep=<dir> saves both).
const fs = require("fs");
const os = require("os");
const path = require("path");
const zlib = require("zlib");
const ROOT = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src"), "@db": path.join(ROOT, "db") } });
const { sportOf } = jiti("../../src/lib/sports/index.ts");
const { nextDrive } = jiti("../../src/lib/sports/make-game.ts");
const { storedGame, partGame, keptPlays } = jiti("../../src/lib/sports/final.ts");
const { windowPlays, windowCall } = jiti("../../src/lib/sports/window.ts");
const { playersOf } = jiti("../../src/lib/sports/projections.ts");
const { readInjuries } = jiti("../../src/lib/sports/live-status.ts");
const O = jiti("../../src/lib/sports/call-odds.ts");
const P = jiti("../../src/lib/sports/call-prompt.ts");
const FIT = jiti("../../src/lib/sports/call-odds.json");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const has = (k) => args.includes(`--${k}`);
const TAPES = arg("tapes", path.join(os.homedir(), "rfl-tapes", "sports"));
const LINES = path.join(TAPES, "lines-2025.json");
const SUMMARIES = path.join(TAPES, "football-nfl-2025", "summaries");
const OUT = path.join(ROOT, "src", "lib", "sports", "call-odds.json");
const sport = sportOf("football/nfl");
const ENDS = ["Touchdown", "Field goal", "Punt", "Turnover", "Missed", "Ran out"];
const clockS = (c) => {
  const m = /^(\d+):(\d+)/.exec(c ?? "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : 0;
};
const json = (f) => JSON.parse(fs.readFileSync(f, "utf8"));

async function getLines() {
  const ids = fs.readdirSync(SUMMARIES).map((f) => f.split(".")[0]);
  const out = {};
  for (let i = 0; i < ids.length; i += 6)
    await Promise.all(
      ids.slice(i, i + 6).map(async (e) => {
        const r = await fetch(`https://sports.core.api.espn.com/v2/sports/football/leagues/nfl/events/${e}/competitions/${e}/odds?limit=5`);
        const o = ((await r.json()).items ?? []).find((x) => x.spread != null && x.overUnder != null && !/live/i.test(x.provider?.name ?? ""));
        if (o) out[e] = { spread: o.spread, total: o.overUnder };
      })
    );
  fs.writeFileSync(LINES, JSON.stringify(out));
  console.log(`${Object.keys(out).length} of ${ids.length} games' lines`);
}

/** The games: 2025's regular season, then a later week's. `set`: "fit" (weeks 1 to 9), "check" (10 to 18) or "later". */
function* games(later) {
  const lines = json(LINES);
  const weeks = {};
  for (const e of json(path.join(TAPES, "football-nfl-2025.json")).events) {
    const f = path.join(SUMMARIES, `${e.id}.json.gz`);
    if (e.stage !== "regular" || !fs.existsSync(f)) continue;
    weeks[e.week] ??= json(path.join(TAPES, "projections-2025", `${e.week}.json`));
    yield { event: e.id, week: e.week, set: e.week <= 9 ? "fit" : "check", s: JSON.parse(zlib.gunzipSync(fs.readFileSync(f))), rows: weeks[e.week], line: lines[e.id] };
  }
  if (!later) return;
  const [dir, sleeper] = later.split(",");
  const rows = json(sleeper);
  for (const f of fs.readdirSync(dir).filter((x) => /^\d+\.json$/.test(x))) yield { event: f.slice(0, -5), set: "later", s: json(path.join(dir, f)), rows, line: null };
}

/** What everyone had made a game before each game, by its event (--averages): the season's own, week by week. */
const BEFORE = new Map();
function learnAverages(all) {
  const made = new Map();
  const weeks = new Map();
  for (const g of all) weeks.set(g.week, [...(weeks.get(g.week) ?? []), g]);
  for (const [, gs] of [...weeks].sort((a, b) => a[0] - b[0])) {
    for (const g of gs)
      BEFORE.set(g.event, Object.values(sport.readBox(g.s).people).flatMap((p) => {
        const m = made.get(p.id);
        return m ? [{ id: p.id, name: p.name, side: p.team, position: p.position ?? (m.PYDS / m.n > 50 ? "QB" : null), PYDS: m.PYDS / m.n, RYDS: m.RYDS / m.n, RECYDS: m.RECYDS / m.n }] : [];
      }));
    for (const g of gs)
      for (const p of Object.values(sport.readBox(g.s).people)) {
        const m = made.get(p.id) ?? { n: 0, PYDS: 0, RYDS: 0, RECYDS: 0 };
        made.set(p.id, { n: m.n + 1, PYDS: m.PYDS + (p.stats.PYDS ?? 0), RYDS: m.RYDS + (p.stats.RYDS ?? 0), RECYDS: m.RECYDS + (p.stats.RECYDS ?? 0) });
      }
  }
}

/** What the picker's given for a whole game, and the game to grade against. */
function inputOf(g) {
  const s = g.s;
  const sides = s.header.competitions[0].competitors.map((c) => ({ id: String(c.team.id), short: c.team.name ?? c.team.displayName.split(" ").pop(), abbr: c.team.abbreviation, home: c.homeAway === "home" })).sort((a, b) => Number(a.home) - Number(b.home));
  const l = g.line ?? { spread: s.pickcenter?.[0]?.spread ?? null, total: s.pickcenter?.[0]?.overUnder ?? null };
  const plays = sport.timeline(s).filter((p) => !p.final);
  return { league: "football/nfl", plays, sides, total: l.total ?? null, homeBy: l.spread != null ? -l.spread : null, projections: BEFORE.get(g.event) ?? playersOf(g.rows, sides.map((x) => ({ id: x.id, abbreviation: x.abbr }))), people: Object.values(sport.readBox(s).people), injuries: g.set === "later" ? readInjuries(s) : [], calls: [] };
}

const TOTAL = (p, sides) => sides.reduce((n, x) => n + (p?.score?.[x.id] ?? 0), 0);
function rowsOf(g) {
  const o = inputOf(g);
  const { plays, sides } = o;
  const line = { homeBy: o.homeBy, total: o.total };
  const stored = { ...storedGame(sport, g.s), plays: keptPlays(plays) };
  const out = { drives: [], reach: [], again: [], next: [], touchdown: [], half: [] };
  // Every play each next drive could have been asked at, in order: the last one, and one halfway.
  const by = new Map();
  plays.forEach((p, i) => {
    if (p.period > 4 || !p.unit) return;
    const next = plays.slice(i + 1).find((x) => x.unit && x.unit !== p.unit);
    if (next) by.set(next.unit, [...(by.get(next.unit) ?? []), i]);
  });
  for (const at of by.values())
    for (const i of new Set([at[at.length - 1], at[Math.floor((at.length - 1) / 2)]])) {
      const seen = plays.slice(0, i + 1);
      const team = nextDrive(seen, sides);
      const after = keptPlays(seen).at(-1)?.id;
      if (!team || !after) continue;
      const part = { from: { kind: "next-unit", after }, to: { kind: "unit" } };
      const w = partGame(stored, part);
      if (!windowPlays(stored.plays, part).length) continue;
      const made = (w.game.sides.find((x) => x.id === team.id)?.score ?? 0) > 0;
      const end = w.game.call === "Field goal" && !made ? "Missed" : (w.game.call ?? "Ran out");
      out.drives.push({ x: O.driveFeatures(seen, team.id, sides[1].id, line), y: ENDS.indexOf(end) });
    }
  // Each break, four minutes of game clock apart: everyone's number to the end of the part it would be asked over, and the rest.
  const lines = {};
  let last = -999;
  const yards = (side) => o.projections.filter((p) => p.side === side).reduce((n, p) => n + p.RYDS + (p.position === "QB" ? p.PYDS : 0), 0) || 290;
  plays.forEach((p, i) => {
    for (const [who, d] of Object.entries(p.deltas ?? {})) for (const [k, v] of Object.entries(d)) (lines[who] ??= {})[k] = (lines[who][k] ?? 0) + v;
    const brk = p.period <= 4 ? P.breakAt(plays, i, sides) : null;
    if (!brk) return;
    const between = brk === "quarter" || brk === "half";
    const left = between ? 0 : clockS(p.clock);
    const now = { period: p.period, left, gone: (p.period - 1) * 900 + (900 - left), between };
    const lead = (side) => (p.score[side] ?? 0) - (p.score[sides.find((x) => x.id !== side).id] ?? 0);
    const rest = plays.slice(i + 1);
    const ball = nextDrive(plays.slice(0, i + 1), sides);
    if (ball && brk === "score" && !(p.period === 4 && left < 480)) {
      const s = rest.find((x) => TOTAL(x, sides) > TOTAL(p, sides));
      if (s) out.next.push([(yards(ball.id) - yards(sides.find((x) => x.id !== ball.id).id)) / 60, (s.score[ball.id] ?? 0) > (p.score[ball.id] ?? 0)]);
    }
    const down = sides.find((x) => lead(x.id) < 0 && lead(x.id) >= -8);
    if (p.period === 4 && left <= 440 && left >= 150 && down) out.again.push([left, rest.some((x) => (x.score[down.id] ?? 0) > (p.score[down.id] ?? 0))]);
    if (p.period === 2 && !between && left <= 150 && left >= 75) out.touchdown.push(rest.some((x, j) => x.period === 2 && sides.some((q) => (x.score[q.id] ?? 0) - ((j ? rest[j - 1] : p).score[q.id] ?? 0) >= 6)));
    if (now.gone - last < 240) return;
    last = now.gone;
    const inside = (part) => rest.filter((x) => part.to.kind === "end" || x.period <= part.to.period);
    for (const x of P.playersNow(o, { now, plays: plays.slice(0, i + 1), lines }, false)) {
      const part = P.partFor(now, x.num.long);
      const base = part ? x.whole * (part.seconds / 3600) : 0;
      if (base * 0.8 < x.num.least) continue;
      out.reach.push([`${x.num.stat}:${P.cellOf(now, lead(x.team))}`, inside(part).reduce((n, y) => n + (y.deltas?.[x.who.id]?.[x.num.stat] ?? 0), 0) / base]);
    }
    const part = P.partFor(now, 480);
    if (part && o.total) {
      const end = inside(part).at(-1) ?? p;
      out.reach.push([`score:${(between ? p.period + 1 : p.period) <= 2 ? "first" : "after"}`, (TOTAL(end, sides) - TOTAL(p, sides)) / (P.expected(o.total, TOTAL(p, sides), now.gone / 3600) * (part.seconds / 3600))]);
    }
  });
  const h2 = partGame(stored, { from: { kind: "period", period: 3 }, to: { kind: "end" } });
  const [a, h] = sides.map((x) => h2.game.sides.find((y) => y.id === x.id).score);
  if (o.homeBy != null && a !== h) out.half.push([o.homeBy, h > a]);
  return out;
}

/** Logistic over `k` classes, a light pull to nothing (`ridge`); `x`'s first is the constant. */
function soft(rows, k, ridge = 2) {
  const n = rows[0].x.length;
  const W = Array.from({ length: k }, () => new Array(n).fill(0));
  const V = W.map((w) => w.map(() => 0));
  for (let step = 0; step < 3000; step++) {
    const G = W.map((w) => w.map((a, j) => (j ? ridge * a : 0)));
    for (const r of rows) {
      const p = O.driveChances(r.x, W);
      for (let c = 0; c < k; c++) for (let j = 0; j < n; j++) G[c][j] += (p[c] - (r.y === c ? 1 : 0)) * r.x[j];
    }
    for (let c = 0; c < k; c++) for (let j = 0; j < n; j++) W[c][j] += V[c][j] = 0.95 * V[c][j] - (0.15 * G[c][j]) / rows.length;
  }
  return W.map((w) => w.map((a) => Number(a.toFixed(3))));
}
/** One number against how often it comes true: [constant, slope]. */
function one(rows) {
  const m = Math.max(1, ...rows.map(([x]) => Math.abs(x)));
  const [no, y] = soft(rows.map(([x, came]) => ({ x: [1, x / m], y: came ? 1 : 0 })), 2, 1);
  return [Number((y[0] - no[0]).toFixed(4)), Number(((y[1] - no[1]) / m).toFixed(6))];
}
/** Each stat and score's ratios as 41 steps, least to most. */
function steps(rows) {
  const by = {};
  for (const [k, r] of rows) (by[k] ??= []).push(r);
  return Object.fromEntries(
    Object.entries(by)
      .filter(([, v]) => v.length >= 40)
      .map(([k, v]) => {
        v.sort((a, b) => a - b);
        return [k, Array.from({ length: 41 }, (_, i) => { const at = (i / 40) * (v.length - 1); const f = Math.floor(at); return Number((v[f] + ((v[f + 1] ?? v[f]) - v[f]) * (at - f)).toFixed(3)); })];
      })
  );
}
function fitOf(all) {
  const of = (k) => all.flatMap((r) => r[k]);
  const [home, by] = one(of("half"));
  return { ends: ENDS, drive: soft(of("drives"), ENDS.length), reach: steps(of("reach")), half: { home, by }, again: one(of("again")), next: one(of("next")), touchdown: Number((of("touchdown").filter(Boolean).length / of("touchdown").length).toFixed(3)) };
}

function table(title, said) {
  console.log(`  ${title} (${said.length} answers)`);
  for (let lo = 0; lo < 100; lo += 10) {
    const here = said.filter((x) => x[0] >= lo && x[0] < lo + 10);
    if (here.length < 12) continue;
    console.log(`     said ${String(Math.round(here.reduce((n, x) => n + x[0], 0) / here.length)).padStart(3)}%   came true ${String(Math.round((100 * here.filter((x) => x[1]).length) / here.length)).padStart(3)}%   of ${here.length}`);
  }
}

/** Every call the app would ask in these games, against what happened. */
function check(gs, title) {
  const rows = [];
  let [n, ls, l4, base4] = [0, 0, 0, 0];
  const four = [];
  for (const g of gs) {
    const o = inputOf(g);
    const kept = keptPlays(o.plays);
    for (const p of P.promptsOf(o)) {
      const came = windowCall(kept, p.make.part, true, { kicks: "FGA", punts: "PUNT" });
      if (came == null || came === "draw" || !p.odds) continue;
      rows.push({ kind: p.kind === "player" ? `player ${p.make.part.asks.stat}` : p.kind === "pair" ? `pair ${p.make.part.asks.stat}` : p.kind, odds: p.odds, came });
    }
    for (const d of g.r.drives) {
      const c = O.driveChances(d.x);
      const s = c[0] + c[1];
      n++;
      ls -= Math.log(d.y < 2 ? s : 1 - s);
      if (d.y === 5) continue;
      const f = O.fourEnds(c);
      const y = d.y === 4 ? 1 : d.y;
      l4 -= Math.log(f[y]);
      base4++;
      f.forEach((x, i) => four.push([100 * x, i === y]));
    }
  }
  console.log(`\n== ${title}: ${gs.length} games, ${rows.length} calls`);
  console.log(`  a drive's four endings: log loss ${(l4 / base4).toFixed(4)} of ${base4}; whether it scores: ${(ls / n).toFixed(4)} of ${n}`);
  table("a drive's four endings", four);
  table("the two-answer calls", rows.flatMap((r) => Object.entries(r.odds).map(([k, pc]) => [pc, k === r.came])));
  const kinds = [...new Set(rows.map((r) => r.kind))].sort();
  for (const k of [...kinds, null]) {
    const here = k ? rows.filter((r) => r.kind === k) : rows;
    const loss = here.reduce((x, r) => x - Math.log(r.odds[r.came] / 100), 0) / here.length;
    const yes = here.filter((r) => "yes" in r.odds);
    console.log(`  ${(k ?? "every call").padEnd(16)}${String(here.length).padStart(5)}   log loss ${loss.toFixed(4)} against ${Math.LN2.toFixed(4)} for even${yes.length ? `   yes ${Math.round((100 * yes.filter((r) => r.came === "yes").length) / yes.length)}%, said ${Math.round(yes.reduce((x, r) => x + r.odds.yes, 0) / yes.length)}%` : ""}`);
  }
}

(async () => {
  if (has("get-lines")) return getLines();
  const all = [...games(arg("week", null))].map((g) => ({ ...g, r: rowsOf(g) }));
  const put = (fit) => Object.assign(FIT.default ?? FIT, fit);
  if (has("check")) {
    put(fitOf(all.filter((g) => g.set === "fit").map((g) => g.r)));
    if (has("averages")) learnAverages(all.filter((g) => g.week));
    check(all.filter((g) => g.set === "check"), "2025, weeks 10 to 18, from weeks 1 to 9");
    if (all.some((g) => g.set === "later")) check(all.filter((g) => g.set === "later"), "the later week, from weeks 1 to 9 of 2025");
  }
  if (has("fit")) {
    const fit = { from: "2025's 272 regular-season games (scripts/dev-test/call-odds.js --fit)", ...fitOf(all.filter((g) => g.set !== "later").map((g) => g.r)) };
    fs.writeFileSync(OUT, `${JSON.stringify(fit)}\n`);
    console.log(JSON.stringify({ ...fit, reach: Object.keys(fit.reach) }));
  }
})();
