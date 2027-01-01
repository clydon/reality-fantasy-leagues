// Dev-only: how likely each answer to a mid-game call is (src/lib/sports/call-odds.ts): fits it on the 2025 season's recorded games and
// holds it against weeks it never saw, graded as the app settles a call (window.ts windowCall). What it learns: how a drive ends (each
// one as it's about to begin, and halfway through the drive before it); how much of a game's points and of a side's passing comes by each
// minute of its clock; what's to come of both teams' points and of a player's yards by the score and the ball, and how often that's enough
// for each number; who wins the 2nd half and scores next by the game's line; a side behind late scoring again; a touchdown in the half's
// last two minutes. No server, no database.
//
//   node scripts/dev-test/call-odds.js --check [--week=<dir>,<sleeper file>]
//        fitted on weeks 1 to 9 alone, then every call the app would have asked (call-prompt.ts) in weeks 10 to 18, and in a later week's
//        games: by kind, how sure it was and what came true, its log loss against saying even every time
//   node scripts/dev-test/call-odds.js --by=window  the whole season, each half at the other's odds: every kind of question by the part of
//        the game it's asked over, how long that is, how the score stands and what the break was, for the calls asked and for every one that
//        could have been; a star where it's more than five in a hundred off and more than chance would leave
//   node scripts/dev-test/call-odds.js --habits     the same season played by one habit: always yes, always no, always the favourite, always
//        the long shot, 20 on every call asked (call-points.ts)
//   node scripts/dev-test/call-odds.js --list=20    what's asked in that many of the season's games now, each with its odds and what came
//   node scripts/dev-test/call-odds.js --fit        writes src/lib/sports/call-odds.json, from the whole regular season, and what its test holds
//        a quarter's points against (tests/fixtures/nfl-2025-quarters.json)
//   node scripts/dev-test/call-odds.js --get-lines  each 2025 game's line, read from ESPN once and kept beside the tape
//   node scripts/dev-test/call-odds.js --quick      the quick ones drawn for BACKLOG 1126 (src/new/dev/questions-lab/picker.ts): how likely each is, learned on
//        weeks 1 to 9 and held to weeks 10 to 18, then written from the whole season (quick-odds.json beside it)
//   With --averages, the first three ask from what each player had made a game this season before it, in place of the projections
//   (gameyourshow.com/play has no projections: src/play/espn.ts averagesOf), by the same fit. --rows=<file> keeps every call measured.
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
const { statBy, windowPlays, windowCall, windowDecidedAt } = jiti("../../src/lib/sports/window.ts");
const { playersOf } = jiti("../../src/lib/sports/projections.ts");
const { readInjuries } = jiti("../../src/lib/sports/live-status.ts");
const { viewOf } = jiti("../../src/lib/sports/call-view.ts");
const { TAP, winOf } = jiti("../../src/lib/sports/call-points.ts");
const O = jiti("../../src/lib/sports/call-odds.ts");
const P = jiti("../../src/lib/sports/call-prompt.ts");
const FIT = jiti("../../src/lib/sports/call-odds.json");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const has = (k) => args.includes(`--${k}`);
const BY = arg("by", null);
const TAPES = arg("tapes", path.join(os.homedir(), "rfl-tapes", "sports"));
const LINES = path.join(TAPES, "lines-2025.json");
const SUMMARIES = path.join(TAPES, "football-nfl-2025", "summaries");
const OUT = path.join(ROOT, "src", "lib", "sports", "call-odds.json");
const QUARTERS = path.join(ROOT, "tests", "fixtures", "nfl-2025-quarters.json");
const sport = sportOf("football/nfl");
const ENDS = ["Touchdown", "Field goal", "Punt", "Turnover", "Missed", "Ran out"];
const STATS = P.NUMBERS.map((n) => n.stat);
const CELLS = ["first", "third", "trail", "close", "ahead"];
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
  for (const f of fs.readdirSync(dir).filter((x) => /^\d+\.json$/.test(x))) yield { event: f.slice(0, -5), week: null, set: "later", s: json(path.join(dir, f)), rows, line: null };
}

/** What everyone makes a game this season before each week, from the games already read: what gameyourshow.com/play asks from, having no
 *  projections (src/play/espn.ts averagesOf: three games or more). `add` a week's games once they've been asked about. */
function averages() {
  const made = new Map();
  return {
    of: (people) => people.flatMap((p) => ((m) => (m?.n >= 3 ? [{ id: p.id, name: p.name, side: p.team, position: p.position ?? (m.PYDS / m.n > 50 ? "QB" : null), ...Object.fromEntries(["PYDS", "RYDS", "RECYDS"].map((k) => [k, m[k] / m.n])) }] : []))(made.get(p.id))),
    add: (people) => people.forEach((p) => made.set(p.id, ((m) => ({ n: m.n + 1, ...Object.fromEntries(["PYDS", "RYDS", "RECYDS"].map((k) => [k, m[k] + (p.stats[k] ?? 0)])) }))(made.get(p.id) ?? { n: 0, PYDS: 0, RYDS: 0, RECYDS: 0 }))),
  };
}

/** What the picker's given for a whole game, and the game to grade against. */
function inputOf(g) {
  const s = g.s;
  const sides = s.header.competitions[0].competitors.map((c) => ({ id: String(c.team.id), short: c.team.name ?? c.team.displayName.split(" ").pop(), abbr: c.team.abbreviation, home: c.homeAway === "home" })).sort((a, b) => Number(a.home) - Number(b.home));
  const l = g.line ?? { spread: s.pickcenter?.[0]?.spread ?? null, total: s.pickcenter?.[0]?.overUnder ?? null };
  const plays = sport.timeline(s).filter((p) => !p.final);
  return { league: "football/nfl", plays, sides, total: l.total ?? null, homeBy: l.spread != null ? -l.spread : null, projections: playersOf(g.rows, sides.map((x) => ({ id: x.id, abbreviation: x.abbr }))), people: Object.values(sport.readBox(s).people), injuries: g.set === "later" ? readInjuries(s) : [], calls: [] };
}

const TOTAL = (p, sides) => sides.reduce((n, x) => n + (p?.score?.[x.id] ?? 0), 0);
function rowsOf(g) {
  const { o } = g;
  const { plays, sides } = o;
  const line = { homeBy: o.homeBy, total: o.total };
  const stored = { ...storedGame(sport, g.s), plays: keptPlays(plays) };
  const out = { drives: [], share: { score: new Array(60).fill(0), PYDS: new Array(60).fill(0) }, points: [], people: [], again: [], next: [], touchdown: [], half: [] };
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
  // Each minute's points and passing yards; overtime's in the last.
  plays.forEach((p, i) => {
    const [m, sec] = (/^end/.test(p.kind) ? "0:00" : (p.clock ?? "15:00")).split(":").map(Number);
    const minute = p.period > 4 ? 59 : (p.period - 1) * 15 + Math.min(14, Math.floor((900 - m * 60 - sec) / 60));
    out.share.score[minute] += TOTAL(p, sides) - TOTAL(plays[i - 1], sides);
    for (const d of Object.values(p.deltas ?? {})) out.share.PYDS[minute] += d.PYDS ?? 0;
  });
  // Each break a question's asked at (a stop at the same clock and score is the same one): both teams' points and everyone's yards to the end
  // of the part they'd be asked over, and the rest.
  const lines = {};
  let last = "";
  plays.forEach((p, i) => {
    for (const [who, d] of Object.entries(p.deltas ?? {})) for (const [k, v] of Object.entries(d)) (lines[who] ??= {})[k] = (lines[who][k] ?? 0) + v;
    const b = P.breakOf(plays, i, sides);
    const same = `${p.period} ${b?.now.left} ${b?.now.between} ${TOTAL(p, sides)}`;
    if (!b || same === last) return;
    last = same;
    const { now } = b;
    const seen = plays.slice(0, i + 1);
    const rest = plays.slice(i + 1);
    const next = nextDrive(seen, sides)?.id ?? null;
    const ball = O.ballAt(seen, sides[1].id, next);
    const lead = (side) => sides.reduce((n, x) => n + (x.id === side ? 1 : -1) * (p.score[x.id] ?? 0), 0);
    const scores = (x, from, side, least = 1) => (x.score[side] ?? 0) - (from.score[side] ?? 0) >= least;
    if (b.kind === "score" && next && !(now.period === 4 && now.left < 480) && !(now.period === 2 && now.left < 240)) {
      const s = rest.find((x) => TOTAL(x, sides) > TOTAL(p, sides));
      if (s) out.next.push({ x: (next === sides[1].id ? 1 : -1) * (o.homeBy ?? 0), came: scores(s, p, next) });
    }
    const down = sides.find((x) => lead(x.id) < 0 && lead(x.id) >= -8);
    if (now.period === 4 && now.left <= 440 && down) out.again.push({ x: ball.team === down.id ? 1 : -1, came: rest.some((x) => scores(x, p, down.id)) });
    if (now.period === 2 && !now.between && now.left <= 150) out.touchdown.push({ x: Math.max(0, 1 - ball.toGo / 75) ** 2, came: rest.some((x, j) => x.period === 2 && sides.some((q) => scores(x, j ? rest[j - 1] : p, q.id, 6))) });
    const until = (part) => plays.filter((x) => part.to.kind === "end" || x.period <= part.to.period).length;
    const points = P.partFor(now, 480);
    if (points && o.total) out.points.push({ total: o.total, from: now.gone, to: now.gone + points.seconds, apart: Math.abs(lead(sides[0].id)), ball, came: TOTAL(plays[until(points) - 1], sides) - TOTAL(p, sides) });
    for (const x of P.playersNow(o, { now, plays: seen, lines })) {
      const part = P.partFor(now, x.num.long);
      if (part) out.people.push({ num: x.num, team: x.team, projected: x.projected, soFar: x.soFar, from: now.gone, to: now.gone + part.seconds, cell: P.cellOf(part.to, lead(x.team)), ball, came: statBy(plays, x.who.id, x.num.stat, until(part)) });
    }
  });
  const h2 = partGame(stored, { from: { kind: "period", period: 3 }, to: { kind: "end" } });
  const [a, h] = sides.map((x) => h2.game.sides.find((y) => y.id === x.id).score);
  if (o.homeBy != null && a !== h) out.half.push({ x: o.homeBy, came: h > a });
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
/** A small square system's answer. */
function solve(A, b) {
  const M = A.map((r, i) => [...r, b[i]]);
  M.forEach((_, i) => {
    const p = M.reduce((x, r, j) => (j >= i && Math.abs(r[i]) > Math.abs(M[x][i]) ? j : x), i);
    [M[i], M[p]] = [M[p], M[i]];
    M.forEach((r, j) => j !== i && (([by]) => r.forEach((_, k) => k >= i && (r[k] -= by * M[i][k])))([r[i] / M[i][i]]));
  });
  return M.map((r, i) => r[b.length] / r[i]);
}
/** The numbers that make what came likeliest, from `start`: `lean` gives a row's leaning by them (its chance is 1 / (1 + e^-leaning)) and how
 *  much each moves it; `pull`, how many answers' worth each is held to where it began. */
function likeliest(rows, start, lean, pull = start.map(() => 0.01)) {
  let w = start;
  for (let step = 0; step < 30; step++) {
    const g = start.map((a, j) => pull[j] * (a - w[j]));
    const H = start.map((_, j) => start.map((_, k) => (j === k ? pull[j] : 0)));
    for (const r of rows) {
      const [u, d] = lean(r, w);
      const p = 1 / (1 + Math.exp(-u));
      d.forEach((x, j) => {
        g[j] += ((r.came ? 1 : 0) - p) * x;
        d.forEach((y, k) => (H[j][k] += p * (1 - p) * x * y));
      });
    }
    const by = solve(H, g);
    w = w.map((a, j) => a + by[j]);
    if (by.every((x) => Math.abs(x) < 1e-6)) break;
  }
  return w;
}
const round = (w, n = 3) => w.map((x) => Number(x.toFixed(n)));
/** A constant and a slope: how often it came by one number of its own. */
const line = (rows, pull) => round(likeliest(rows, [0, 0], (r, w) => [w[0] + w[1] * r.x, [1, r.x]], pull), 4);
/** By each minute's end, how much of a usual game's has come: a minute smoothed with the ones beside it in its half, twice. */
function byMinute(all) {
  let m = all[0].map((_, i) => all.reduce((n, g) => n + g[i], 0));
  for (let k = 0; k < 2; k++) m = m.map((x, i) => (m[i % 30 ? i - 1 : i] + 2 * x + m[i % 30 === 29 ? i : i + 1]) / 4);
  const sum = m.reduce((n, x) => n + x, 0);
  return round([0, ...m].map((_, i) => m.slice(0, i).reduce((n, x) => n + x, 0) / sum));
}
/** What's to come of both teams' points on average, over what the clock alone says (least squares), then each number's chance by it. */
function pointsOf(rows) {
  const X = rows.map((r) => {
    const even = r.total * (O.shareBy("score", r.to) - O.shareBy("score", r.from));
    const late = r.to >= 3600 ? even : 0;
    return { x: [late, late * r.apart, Math.min(1, (r.from % 1800) / 300), Math.max(0, 1 - r.ball.toGo / 75) ** 2], y: r.came - even };
  });
  const w = solve(X[0].x.map((_, j) => X[0].x.map((_, k) => X.reduce((n, r) => n + r.x[j] * r.x[k], 0))), X[0].x.map((_, j) => X.reduce((n, r) => n + r.x[j] * r.y, 0)));
  put({ points: { late: round([1 + w[0], w[1]], 4), place: round([w[2], w[3]]), more: {} } });
  const to = rows.map((r) => Math.sqrt(O.pointsToCome(r.total, r.from, r.to, r.apart, r.ball)));
  const more = P.SCORES.map((k) => [k, line(rows.map((r, i) => ({ x: to[i], came: r.came >= k })), [0.01, 1])]);
  return { ...FITTED().points, more: Object.fromEntries(more.map(([k, x]) => [k, round(x)])) };
}
/** A stat's: how a side stands, a drive more or less, and the spread, from every round number each player could have been asked about. */
function reachIn(stat, rows) {
  const asks = rows.filter((r) => r.num.stat === stat).flatMap((r) => {
    const { least, step, stays } = r.num;
    const whole = P.expected(r.projected, r.soFar, O.shareBy(stat, r.from), stays);
    const part = O.shareBy(stat, r.to) - O.shareBy(stat, r.from);
    if (whole * part < 0.6 * least) return [];
    const first = Math.ceil((r.soFar + least * 0.7) / step) * step;
    const turn = ((r.ball.team === r.team ? 1 : -1) * (Math.min(75, r.ball.toGo) - 45)) / 30;
    return Array.from({ length: 12 }, (_, i) => first + i * step).flatMap((to) => (to - r.soFar > 2.5 * whole * part ? [] : [{ whole, part, turn, cell: CELLS.indexOf(r.cell), need: Math.sqrt(to - r.soFar), came: r.came >= to }]));
  });
  const w = likeliest(asks, [1, 1, 1, 1, 1, 0, 0.75], (r, x) => {
    const m = Math.max(0.5, r.whole * (r.part * x[r.cell] + r.turn * x[5]));
    const by = (r.whole * x[6]) / (2 * Math.sqrt(m));
    return [(Math.sqrt(m) - r.need) * x[6], [...CELLS.map((_, c) => (c === r.cell ? by * r.part : 0)), by * r.turn, Math.sqrt(m) - r.need]];
  });
  return Object.fromEntries([...CELLS, "ball", "spread"].map((k, i) => [k, Number((i === 6 ? 1 / w[6] : w[i]).toFixed(i === 5 ? 4 : 3))]));
}
const FITTED = () => FIT.default ?? FIT;
const put = (fit) => Object.assign(FITTED(), fit);
/** What a season says, put to use as it's learned: what's to come needs the clock's shares first. */
function fitFrom(all) {
  const of = (k) => all.flatMap((r) => r[k]);
  put({ share: { score: byMinute(all.map((r) => r.share.score)), PYDS: byMinute(all.map((r) => r.share.PYDS)) } });
  const fit = { ends: ENDS, drive: soft(of("drives"), ENDS.length), share: FITTED().share, points: pointsOf(of("points")), reach: Object.fromEntries(STATS.map((k) => [k, reachIn(k, of("people"))])) };
  const [half] = round(likeliest(of("half"), [0], (r, w) => [w[0] * r.x, [r.x]]), 4);
  // A few dozen of these a season: held to even by twenty more.
  return put({ ...fit, half, again: line(of("again"), [20, 20]), next: line(of("next")), touchdown: line(of("touchdown")) });
}

function table(title, said) {
  console.log(`  ${title} (${said.length} answers)`);
  for (let lo = 0; lo < 100; lo += 10) {
    const here = said.filter((x) => x[0] >= lo && x[0] < lo + 10);
    if (here.length < 12) continue;
    console.log(`     said ${String(Math.round(here.reduce((n, x) => n + x[0], 0) / here.length)).padStart(3)}%   came true ${String(Math.round((100 * here.filter((x) => x[1]).length) / here.length)).padStart(3)}%   of ${here.length}`);
  }
}

const KIND = { points: "both teams' points", drive: "a drive scores", ends: "how a drive ends", half: "the 2nd half", next: "who scores next", again: "scores again", touchdown: "a touchdown before the half", "player PYDS": "a passer's yards", "player RYDS": "a runner's yards", "player RECYDS": "a receiver's yards", "pair PYDS": "two passers", "pair RYDS": "two runners", "pair RECYDS": "two receivers" };
const Q = ["", "1st", "2nd", "3rd", "4th"];
/** Every call the app would ask in a game (`all`: every one it could have at every break, whatever it had asked), what it said and what came,
 *  with where it was asked: its window, how long that is, how the score stood and what the break was. */
function asksOf(g, all) {
  const { o } = g;
  const kept = keptPlays(o.plays);
  const calls = all
    ? o.plays.flatMap((_, i) => (((a) => (a ? a.calls.map((c) => ({ ...c, i, brk: a.brk, now: a.now })) : []))(P.askable(o, i))))
    : P.promptsOf(o).map((c) => {
        const i = o.plays.findIndex((p) => p.id === c.id);
        const { brk, now } = P.askable(o, i);
        return { ...c, i, brk, now };
      });
  return calls.flatMap((c) => {
    const came = windowCall(kept, c.make.part, true, { kicks: "FGA", punts: "PUNT" });
    if (came == null || came === "draw" || !c.odds) return [];
    const asks = c.make.part.asks;
    const stat = asks?.stat;
    const { now } = c;
    const p0 = now.period + (now.between ? 1 : 0);
    const to = c.make.part.to;
    const p1 = c.kind === "half" || to.kind === "end" ? 4 : to.kind === "period" ? to.period : p0;
    const lead = o.sides.reduce((n, x) => n + (x.id === (c.team ?? o.sides[0].id) ? 1 : -1) * (o.plays[c.i].score?.[x.id] ?? 0), 0);
    const mins = to.kind === "end" || to.kind === "period" ? ((p1 - now.period) * 900 + (now.between ? 0 : now.left)) / 60 : null;
    return [{
      event: g.event,
      kind: KIND[stat && c.kind !== "points" ? `${c.kind} ${stat}` : c.kind],
      odds: c.odds,
      came,
      at: c.at,
      window: c.kind === "half" ? "the half" : p0 === p1 ? `${Q[p0]} quarter` : `${Q[p0]} to the ${p1 === 2 ? "half" : "end"}`,
      long: mins == null || c.kind === "half" ? "" : mins < 9 ? "under 9 min" : mins < 12 ? "9 to 12 min" : mins <= 15 ? "12 to 15 min" : mins <= 20 ? "15 to 20 min" : "over 20 min",
      score: c.team ? (lead <= -7 ? "behind by 7 or more" : lead >= 7 ? "ahead by 7 or more" : "within 6") : Math.abs(lead) <= 8 ? "within 8" : Math.abs(lead) <= 16 ? "9 to 16 apart" : "17 or more apart",
      after: { score: "after a score", turnover: "after a turnover", timeout: "at a stop", "two-minute": "two-minute warning", quarter: "a quarter's end", half: "the half" }[c.brk],
      // How much more it takes, and how many plays before it's known.
      more: asks?.kind === "total" ? asks.to - (asks.of ? statBy(o.plays, asks.of, stat, c.i + 1) : TOTAL(o.plays[c.i], o.sides)) : null,
      plays: o.plays.filter((p) => p.at && Date.parse(p.at) > c.at && Date.parse(p.at) <= (windowDecidedAt(kept, c.make.part, true) ?? 0) && !/timeout|warning|^end/.test(p.kind)).length,
      call: c,
    }];
  });
}
/** What a call said of an answer and whether it came: yes, or for two names the likelier. */
const saidOf = (r) => ("yes" in r.odds ? [r.odds.yes, r.came === "yes"] : ((k) => [r.odds[k], r.came === k])(Object.keys(r.odds).sort((a, b) => r.odds[b] - r.odds[a])[0]));
/** How far off the odds are over some calls: said, came, and how sure that is with a game's calls taken as one. */
function off(rows) {
  const by = new Map();
  let [said, came] = [0, 0];
  for (const r of rows) {
    const [pc, yes] = saidOf(r);
    said += pc;
    came += yes ? 100 : 0;
    by.set(r.event, (by.get(r.event) ?? 0) + (yes ? 100 : 0) - pc);
  }
  const n = rows.length;
  return { n, games: by.size, said: said / n, came: came / n, by: (came - said) / n, give: (2 * Math.sqrt([...by.values()].reduce((x, v) => x + v * v, 0))) / n };
}
const lossOf = (rows) => rows.reduce((x, r) => x - Math.log(r.odds[r.came] / 100), 0) / rows.length;
/** Each kind of question by where it was asked (--by=window): `rows`, those asked, and `more`, every one that could have been. A star: more
 *  than five in a hundred off, and more than chance would leave. */
function byWindow(rows, more, title) {
  console.log(`\n== ${title}, by window: ${rows.length} asked, ${more.length} that could have been`);
  losses(rows, more);
  console.log(`  ${"".padEnd(52)}asked: said  came${"".padEnd(6)}could: said  came   off  give or take`);
  const cell = (rs) => (rs.length ? ((x) => `${String(x.n).padStart(6)}${`${Math.round(x.said)}%`.padStart(6)}${`${Math.round(x.came)}%`.padStart(6)}`)(off(rs)) : "".padStart(18));
  for (const kind of Object.values(KIND)) {
    const [here, could] = [rows, more].map((x) => x.filter((r) => r.kind === kind));
    if (!could.length || kind === KIND.ends) continue;
    console.log(`  ${kind}`);
    for (const by of [null, "window", "long", "score", "after"]) {
      const of = [...new Set(could.map((r) => (by ? r[by] : "all of them")))].filter(Boolean).sort();
      if (by && of.length < 2) continue;
      for (const v of of) {
        const [a, c] = [here, could].map((x) => (by ? x.filter((r) => r[by] === v) : x));
        const x = off(c);
        if (x.games < 25) continue;
        console.log(`    ${`${by ? "  " : ""}${v}`.padEnd(42)}${cell(a)}   ${cell(c)}${`${x.by > 0 ? "+" : ""}${x.by.toFixed(1)}`.padStart(8)}${x.give.toFixed(1).padStart(7)}  ${Math.abs(x.by) > 5 && Math.abs(x.by) > x.give ? "*" : ""}`);
      }
    }
  }
}
/** A season of one habit each, 20 on everything asked: what it ends up by (--habits). Yes and no are the first and the second named where a
 *  call's between two. */
function habits(rows, title) {
  const games = new Set(rows.map((r) => r.event)).size;
  const by = (dir) => (o) => Object.keys(o).sort((a, b) => dir * (o[a] - o[b]))[0];
  const WAYS = { "always yes": (o) => Object.keys(o)[0], "always no": (o) => Object.keys(o)[1], "always the favourite": by(-1), "always the long shot": by(1) };
  const net = (rs, way) => rs.reduce((n, r) => n + (((k) => (r.came === k ? winOf(TAP, r.odds[k]) : -TAP))(WAYS[way](r.odds))), 0);
  console.log(`\n== ${title}: ${games} games, ${rows.length} calls, ${TAP} on every one`);
  console.log(`  ${"".padEnd(30)}${Object.keys(WAYS).map((w) => w.padStart(23)).join("")}`);
  for (const kind of [null, ...Object.values(KIND)]) {
    const here = kind ? rows.filter((r) => r.kind === kind) : rows;
    if (here.length) console.log(`  ${(kind ?? "everything, a season").padEnd(30)}${Object.keys(WAYS).map((w) => ((n) => `${n > 0 ? "+" : ""}${n} (${((100 * n) / (here.length * TAP)).toFixed(1)}%)`.padStart(23))(net(here, w))).join("")}`);
  }
  console.log(`  ${"a game".padEnd(30)}${Object.keys(WAYS).map((w) => (net(rows, w) / games).toFixed(1).padStart(23)).join("")}`);
}
/** What would be asked in some games, one line each, with its odds and what came (--list=20). */
function list(gs) {
  for (const g of gs) {
    console.log(`\n${g.o.sides[0].short} at ${g.o.sides[1].short} (${g.event}, line ${g.o.total})`);
    for (const r of asksOf(g, false)) {
      const v = viewOf(r.call.make, r.at, g.o.plays, g.o.sides, Object.fromEntries(g.o.people.map((p) => [p.id, p])));
      const name = (k) => g.o.sides.find((s) => s.id === k)?.short ?? k;
      console.log(`  ${`Q${r.call.now.period} ${g.o.plays[r.call.i].clock}`.padEnd(10)}${r.after.padEnd(20)}${`${v.lead}. ${v.ask}`.padEnd(92)}${Object.entries(r.odds).map(([k, n]) => `${name(k)} ${n}%`).join(", ").padEnd(34)}${name(r.came)}`);
    }
  }
}

/** Every call the app would ask in these games, against what happened. */
function check(gs, title) {
  const rows = gs.flatMap((g) => asksOf(g, false));
  let [n, ls, l4, base4] = [0, 0, 0, 0];
  const four = [];
  for (const g of gs)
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
  console.log(`\n== ${title}: ${gs.length} games, ${rows.length} calls`);
  console.log(`  a drive's four endings: log loss ${(l4 / base4).toFixed(4)} of ${base4}; whether it scores: ${(ls / n).toFixed(4)} of ${n}`);
  table("a drive's four endings", four);
  table("the two-answer calls", rows.flatMap((r) => Object.entries(r.odds).map(([k, pc]) => [pc, k === r.came])));
  losses(rows);
}
/** Each kind's log loss, and how sure it was against what came; `more`, every one that could have been asked, beside them. */
function losses(rows, more = []) {
  for (const k of [...Object.values(KIND), null]) {
    const here = k ? rows.filter((r) => r.kind === k) : rows;
    const could = more.filter((r) => (k ? r.kind === k : r.kind !== KIND.ends));
    if (!here.length) continue;
    const x = off(here);
    console.log(`  ${(k ?? "every call").padEnd(28)}${String(here.length).padStart(5)}   log loss ${lossOf(here).toFixed(4)} against ${Math.LN2.toFixed(4)} for even   ${"yes" in here[0].odds ? "yes" : "the likelier"} ${Math.round(x.came)}%, said ${Math.round(x.said)}%${could.length ? `   all ${could.length} it could have asked: ${lossOf(could).toFixed(4)}` : ""}`);
  }
}

/** A game's line, its score at each quarter's end (the last with overtime in it), and how far the ball had to go as each began. */
function quartersOf(o) {
  const ends = [1, 2, 3, 4].map((q) => o.plays.findLastIndex((p) => (q === 4 ? true : p.period <= q)));
  return { total: o.total, score: ends.map((i) => o.sides.map((x) => o.plays[i].score[x.id] ?? 0)), toGo: [75, ...ends.slice(0, 3).map((i) => O.ballAt(o.plays.slice(0, i + 1), o.sides[1].id, null).toGo)] };
}

/** The games as they're measured: what the picker's given, and what's learned from each; `only`: which of them. */
function read(only = () => true) {
  const out = [];
  const season = averages();
  let week = [];
  let i = 0;
  for (const g of games(arg("week", null))) {
    if (week.length && week[0].week !== g.week) {
      week.forEach((x) => season.add(x.people));
      week = [];
    }
    if (g.week) week.push({ week: g.week, people: Object.values(sport.readBox(g.s).people) });
    if (!only(i++, g)) continue;
    const o = inputOf(g);
    out.push({ event: g.event, week: g.week, set: g.set, o, averages: season.of(o.people), r: rowsOf({ ...g, o }) });
  }
  return out;
}

/** The quick ones (--quick): every one there could have been at every break, whatever its odds, and what came. */
function quick() {
  const L = jiti("../../src/new/dev/questions-lab/picker.ts");
  const file = path.join(ROOT, "src", "new", "dev", "questions-lab", "quick-odds.json");
  const rows = [];
  const FIT_Q = ((x) => x.default ?? x)(jiti("../../src/new/dev/questions-lab/quick-odds.json"));
  for (const g of games(null)) {
    const o = inputOf(g);
    const lines = {};
    const opens = L.opening(o);
    const first = L.cameOf(opens, o.plays, true).answer;
    if (first !== "off") rows.push({ set: g.set, ...opens.fit, came: first === o.sides[1].id });
    o.plays.forEach((p, i) => {
      P.addLines(lines, p);
      const b = P.breakOf(o.plays, i, o.sides);
      if (!b) return;
      for (const q of L.quickOnes(o, P.standAt(o.plays, i, b, lines), false)) {
        const c = L.cameOf({ ...q, id: p.id, i, at: b.at, brk: b.kind }, o.plays, true);
        if (c.answer && c.answer !== "off") rows.push({ set: g.set, ...q.fit, came: c.answer === (q.kind === "ball" ? q.answers.find((a) => a.value === q.mine)?.value : q.answers[0].value) });
      }
    });
  }
  const keys = [...new Set(rows.map((r) => r.key))].sort();
  const learn = (of) => Object.fromEntries(keys.map((k) => ((xs) => [k, round(likeliest(xs, xs[0].x.map(() => 0), (r, w) => [r.x.reduce((n, x, j) => n + x * w[j], 0), r.x], xs[0].x.map((_, j) => (xs.length < 800 ? (j ? 12 : 4) : 1))))])(of.filter((r) => r.key === k))));
  Object.assign(FIT_Q, learn(rows.filter((r) => r.set === "fit")));
  console.log("learned on weeks 1 to 9, held to weeks 10 to 18: log loss (0.693 is saying even), and said against came by how sure it was; * asked (neither answer likelier than two in three)");
  for (const k of keys) {
    const here = rows.filter((r) => r.key === k && r.set === "check").map((r) => ({ p: L.chanceOf(k, r.x), came: r.came }));
    const loss = (xs) => -xs.reduce((n, r) => n + Math.log(r.came ? r.p : 1 - r.p), 0) / xs.length;
    const asks = here.filter((r) => Math.max(r.p, 1 - r.p) <= P.FAIR);
    const cell = (xs) => (xs.length < 25 ? "" : `${Math.round((100 * xs.reduce((n, r) => n + r.p, 0)) / xs.length)}/${Math.round((100 * xs.filter((r) => r.came).length) / xs.length)} (${xs.length})`);
    console.log(`  ${k.padEnd(8)} ${loss(here).toFixed(3)} of ${here.length}; * ${asks.length ? loss(asks).toFixed(3) : ""} of ${asks.length}: ${cell(asks)}   ${[[0, 0.35], [0.35, 0.45], [0.45, 0.55], [0.55, 0.65], [0.65, 1]].map(([a, b]) => cell(here.filter((r) => r.p >= a && r.p < b))).filter(Boolean).join("  ")}`);
  }
  fs.writeFileSync(file, `${JSON.stringify({ from: "scripts/dev-test/call-odds.js --quick: 2025's 272 regular-season games", ...learn(rows) })}\n`);
}

(async () => {
  if (has("get-lines")) return getLines();
  if (has("quick")) return quick();
  const n = Number(arg("list", "0"));
  if (n) return list(read((i, g) => (g.set === "later" ? true : i % Math.floor(272 / n) === 3)).slice(0, n));
  const all = read();
  const set = (k) => all.filter((g) => g.set === k);
  const learn = (k) => fitFrom(set(k).map((g) => g.r));
  // Asked from each player's season so far in place of the projections, as the public page is; the fit's the same.
  const asked = (gs) => (has("averages") ? gs.map((g) => ({ ...g, o: { ...g.o, projections: g.averages } })) : gs);
  if (has("check")) {
    learn("fit");
    check(asked(set("check")), "2025, weeks 10 to 18, from weeks 1 to 9");
    if (set("later").length && !has("averages")) check(set("later"), "the later week, from weeks 1 to 9 of 2025");
  }
  if (BY || has("habits")) {
    // The whole season at odds that never saw it: each half's from the other.
    const title = "2025, each half of the season at the other's odds";
    const season = { asked: [], could: [] };
    for (const [from, to] of [["fit", "check"], ["check", "fit"]]) {
      learn(from);
      season.asked.push(...asked(set(to)).flatMap((g) => asksOf(g, false)));
      if (BY) season.could.push(...asked(set(to)).flatMap((g) => asksOf(g, true)));
    }
    if (arg("rows", "")) fs.writeFileSync(arg("rows"), JSON.stringify([season.asked, season.could].map((x) => x.map(({ call, ...r }) => ({ ...r, text: call.text, k: call.kind, people: call.people })))));
    if (BY) byWindow(season.asked, season.could, title);
    if (has("habits")) habits(season.asked, title);
    if (has("habits") && set("later").length && !has("averages")) habits((learn("fit"), set("later").flatMap((g) => asksOf(g, false))), "the later week");
  }
  if (has("fit")) {
    const fit = { ...fitFrom(all.filter((g) => g.set !== "later").map((g) => g.r)), from: "2025's 272 regular-season games (scripts/dev-test/call-odds.js --fit)" };
    fs.writeFileSync(OUT, `${JSON.stringify(fit)}\n`);
    fs.writeFileSync(QUARTERS, `${JSON.stringify({ from: "scripts/dev-test/call-odds.js --fit: each 2025 game's line, its score (away, home) at each quarter's end, and how far the side with the ball had to go as each began", games: all.filter((g) => g.set !== "later").map((g) => quartersOf(g.o)) })}\n`);
    console.log(JSON.stringify(fit, null, 1));
  }
})();
