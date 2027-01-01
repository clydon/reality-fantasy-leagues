// Dev-only: basketball's, hockey's and baseball's questions during a game, counted as football's were (calls-how-many.js --pace, call-odds.js --quick, night-numbers.js --pace): how many there's
// room for, how long till each is known, how many are cut off, how likely each answer is and whether that's true, and what a night of points comes to. The questions are
// src/new/dev/sports-questions-lab's (docs/design-round/other-sports-questions-spec.md). No server, no database.
//
//   node scripts/dev-test/sports-questions.js --league=basketball/nba --fit      every question there could have been at every break, and what came: learned on every other game and held to the
//        rest (said against came), then written from all of them (sports-questions-lab/odds.json)
//   node scripts/dev-test/sports-questions.js --league=... --count               the table: a break's length, and each pace beside the others (--paces=...: some of them)
//   node scripts/dev-test/sports-questions.js --league=... --night [--nights=40] the fifteen people of night-cast.js and their points, at each choice of chips
//   node scripts/dev-test/sports-questions.js --league=... --list=<event>[,..]   one game's questions, each with its odds, what came and how long it took
//   --max=60             only that many games. --json=<file> (--count): the numbers, for a page.
//
// The games are sports-season-tape.js's (kept on this PC, never in the repo).
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const fs = require("fs");
const os = require("os");
const path = require("path");
const zlib = require("zlib");
const ROOT = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src"), "@db": path.join(ROOT, "db") } });
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? "").slice(k.length + 3) || d;
const has = (k) => process.argv.includes(`--${k}`);
const LEAGUE = arg("league", "basketball/nba");
const FAM = LEAGUE.split("/")[0];
const TAPES = arg("tapes", path.join(os.homedir(), ".gys", "small", "questions-sports", "tapes"));
const LAB = path.join(ROOT, "src", "new", "dev", "sports-questions-lab");
const { sportOf } = jiti("../../src/lib/sports/index.ts");
const { surname } = jiti("../../src/lib/sports/matchup-game.ts");
const K = jiti("../../src/new/dev/sports-questions-lab/kit.ts");
const FIT = ((x) => x.default ?? x)(jiti("../../src/new/dev/sports-questions-lab/odds.json"));
const S = jiti(`../../src/new/dev/sports-questions-lab/${FAM}.ts`)[FAM];
const MIN = 60_000;

/** A recorded game as it's asked about; `avg` is filled in by `read`. */
function gameOf(id, s) {
  const app = sportOf(LEAGUE);
  const plays = app.timeline(s).filter((p) => !p.final && p.at);
  const c = s.header.competitions[0].competitors;
  const sides = ["away", "home"].map((w) => ((t) => ({ id: String(t.id), short: t.name ?? t.displayName.split(" ").pop(), abbr: t.abbreviation, color: t.color ?? null, alt: t.alternateColor ?? null }))(c.find((x) => x.homeAway === w).team));
  const box = app.readBox(s);
  const all = Object.values(box?.people ?? {});
  const said = (p) => surname(p.name, p.last).replace(/\s+(jr\.?|sr\.?|ii|iii|iv|v)$/i, "");
  const people = Object.fromEntries(all.map((p) => [p.id, { id: p.id, name: p.name, team: p.team, position: p.position ?? null, called: all.some((x) => x.id !== p.id && said(x) === said(p)) ? `${p.name[0]}. ${said(p)}` : said(p) }]));
  const line = s.pickcenter?.[0] ?? {};
  // What the money says: each side's share of it, the book's own cut taken out.
  const share = (m) => (m == null ? null : m < 0 ? -m / (100 - m) : 100 / (100 + m));
  const [h, a] = [share(line.home ?? line.homeTeamOdds?.moneyLine), share(line.away ?? line.awayTeamOdds?.moneyLine)];
  const edge = h && a ? Math.log(h / a) : 0;
  const order = Object.fromEntries((s.boxscore.players ?? []).map((t) => [String(t.team.id), (t.statistics[0]?.athletes ?? []).filter((x) => x.starter && x.batOrder).sort((x, y) => x.batOrder - y.batOrder).map((x) => String(x.athlete.id))]));
  const made = {};
  for (const p of plays) for (const [who, d] of Object.entries(p.deltas ?? {})) for (const [k, v] of Object.entries(d)) (made[who] ??= {})[k] = (made[who][k] ?? 0) + v;
  return { id, sides, plays, people, total: line.overUnder ?? null, homeBy: line.spread != null ? -line.spread : null, edge, order, avg: {}, made };
}
/** Every game kept, each with what its people make in the others of them: the season as it'd be known, without the game itself. */
function read(max = Number(arg("max", "100000"))) {
  const dir = path.join(TAPES, LEAGUE.replace("/", "-"));
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".json.gz"));
  const some = files.filter((_, i) => i % Math.max(1, Math.floor(files.length / max)) === 0).slice(0, max);
  const games = some.map((f) => gameOf(f.split(".")[0], JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, f)))))).filter((g) => g.plays.length > 50 && Object.keys(g.people).length);
  const sum = {};
  for (const g of games) for (const [who, d] of Object.entries(g.made)) for (const [k, v] of Object.entries({ ...d, GP: 1 })) (sum[who] ??= {})[k] = (sum[who][k] ?? 0) + v;
  for (const g of games)
    g.avg = Object.fromEntries(
      Object.keys(g.people).flatMap((who) => {
        const [t, mine] = [sum[who], g.made[who] ?? null];
        const n = (t?.GP ?? 0) - (mine ? 1 : 0);
        return n > 0 ? [[who, Object.fromEntries(Object.keys(t).map((k) => [k, k === "GP" ? n : (t[k] - (mine?.[k] ?? 0)) / n]))]] : [];
      })
    );
  return games;
}
module.exports = { gameOf, read };
if (require.main !== module) return;

const at = (xs, f) => [...xs].sort((a, b) => a - b)[Math.floor(f * (xs.length - 1))];
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const pc = (x) => `${Math.round(100 * x)}%`;

/** How likely, by what it's read from: Newton's, with a little to hold a rare one still. */
function likeliest(rows, hold = 1) {
  const n = rows[0].x.length;
  let w = new Array(n).fill(0);
  for (let it = 0; it < 30; it++) {
    const g = w.map((v, j) => -hold * v * (j ? 1 : 0.1));
    const H = w.map((_, j) => w.map((_, k) => (j === k ? hold * (j ? 1 : 0.1) : 0)));
    for (const { x, came } of rows) {
      const p = 1 / (1 + Math.exp(-x.reduce((s, v, j) => s + v * w[j], 0)));
      for (let j = 0; j < n; j++) {
        g[j] += (came - p) * x[j];
        for (let k = 0; k < n; k++) H[j][k] += p * (1 - p) * x[j] * x[k];
      }
    }
    // Solved by hand: it's four by four at the most.
    const A = H.map((r, j) => [...r, g[j]]);
    for (let c = 0; c < n; c++) {
      const m = A.slice(c).reduce((b, _, k) => (Math.abs(A[c + k][c]) > Math.abs(A[b][c]) ? c + k : b), c);
      [A[c], A[m]] = [A[m], A[c]];
      for (let r = 0; r < n; r++) if (r !== c) ((f) => { for (let k = c; k <= n; k++) A[r][k] -= f * A[c][k]; })(A[r][c] / A[c][c]);
    }
    const d = A.map((r, j) => r[n] / r[j]);
    w = w.map((v, j) => v + d[j]);
    if (Math.max(...d.map(Math.abs)) < 1e-6) break;
  }
  return w.map((v) => Math.round(v * 1000) / 1000);
}

function fit(games) {
  const rows = [];
  // (From nothing each time: a number to reach is picked by what's learned.)
  const mark = { basketball: "b.", hockey: "h.", baseball: "m." }[FAM];
  for (const k of Object.keys(FIT)) if (k.startsWith(mark)) delete FIT[k];
  games.forEach((g, n) => {
    for (const s of S.stops(g)) {
      if (S.late(g, s)) continue;
      for (const q of S.asks(g, s)) {
        const c = S.cameOf(g, { ...q, id: "x", i: s.i, at: s.at, brk: s.brk }, g.plays.length - 1, true);
        rows.push({ key: q.fit.key, x: q.fit.x, kind: q.kind, set: n % 2, off: c.answer === "off", came: Number(c.answer === q.answers[0].value), mins: ((c.at ?? s.at) - s.at) / MIN });
      }
    }
  });
  const keys = [...new Set(rows.map((r) => r.key))];
  const learn = (of) => Object.fromEntries(keys.map((k) => [k, likeliest(of.filter((r) => r.key === k && !r.off), 4)]));
  // Each half of the games at what the other half says.
  const byHalf = [0, 1].map((n) => learn(rows.filter((r) => r.set !== n)));
  const said = (r) => (Object.assign(FIT, byHalf[r.set]), K.chanceOf(r.key, r.x));
  console.log(`${games.length} games, each half held to what was learned on the other: how often it's the first answer, how long till it's known; log loss (0.693 is saying even); of those it may ask (neither likelier than 63 in 100), said/came; then by how sure it was`);
  for (const k of keys) {
    const mine = rows.filter((r) => r.key === k);
    const here = [0, 1].flatMap((n) => mine.filter((r) => r.set === n && !r.off).map((r) => ({ p: said(r), came: r.came })));
    const loss = (xs) => -mean(xs.map((r) => Math.log(r.came ? r.p : 1 - r.p)));
    const ok = here.filter((r) => Math.max(r.p, 1 - r.p) <= K.EVEN);
    const cell = (xs) => (xs.length < 30 ? "" : `${Math.round(100 * mean(xs.map((r) => r.p)))}/${Math.round(100 * mean(xs.map((r) => r.came)))} (${xs.length})`);
    console.log(`  ${k.padEnd(10)} ${pc(mean(mine.filter((r) => !r.off).map((r) => r.came))).padStart(4)} first, ${pc(mean(mine.map((r) => Number(r.off))))} for nobody, ${at(mine.map((r) => r.mins), 0.5).toFixed(0).padStart(3)} min; ${here.length ? loss(here).toFixed(3) : ""} of ${here.length}; may ask ${pc(ok.length / Math.max(1, here.length))}: ${cell(ok)}   ${[[0, 0.35], [0.35, 0.45], [0.45, 0.55], [0.55, 0.65], [0.65, 1]].map(([a, b]) => cell(here.filter((r) => r.p >= a && r.p < b))).filter(Boolean).join("  ")}`);
  }
  const all = learn(rows);
  const was = JSON.parse(fs.readFileSync(path.join(LAB, "odds.json"), "utf8"));
  const out = { ...was, ...all };
  for (const k of Object.keys(was)) if (k.startsWith(mark) && !keys.includes(k)) delete out[k];
  out.from = "scripts/dev-test/sports-questions.js --fit: some of the 2025-26 NBA and NHL seasons and of 2026's baseball";
  fs.writeFileSync(path.join(LAB, "odds.json"), `${JSON.stringify(out)}\n`);
}

/** What was counted beside each other. Each sport's own (`paces`), or these. */
const PACES = S.paces ?? {
  tv: { at: "tv", gapMs: 4 * MIN, long: 3 },
  every: { at: "all", gapMs: 1.5 * MIN, long: 3 },
  two: { at: "tv", gapMs: 3 * MIN, long: 6, two: true },
};
/** From a break to a question being up on a phone: what ESPN takes to have it, as it was timed live (docs: "How late ESPN is"), and the app's own asking and its 8 seconds. */
const LAGS = S.lags.map((s) => s * 1000);

function nightOf(g, pace) {
  const last = g.plays.length - 1;
  const t = (i) => K.timeOf(g.plays[i]);
  const rest = S.rests(g);
  const resting = (x) => rest.some(([a, b]) => x >= a && x < b);
  const off = (a, b) => rest.reduce((n, [x, y]) => n + Math.max(0, Math.min(b, y) - Math.max(a, x)), 0);
  const to = t(last);
  const qs = K.questionsAt(S, g, pace).map((q) => {
    const c = S.cameOf(g, q, last, true);
    const next = q.i < 0 ? 0 : S.starts(g, q.i);
    // One that isn't a break's own line comes by the clock, and nothing has to be heard first.
    const byClock = q.brk === "opens" || q.brk === "again";
    const room = (next < 0 ? Infinity : t(next)) - q.at;
    return { ...q, answer: c.answer, known: Math.max(c.at ?? to, q.at), room, whole: byClock ? 1 : LAGS.filter((l) => room >= l + MIN).length / LAGS.length };
  });
  const from = Math.min(t(0), qs[0]?.at ?? t(0));
  const edges = [from, ...qs.map((q) => q.at), to];
  const gaps = edges.slice(1).map((x, i) => (x - edges[i] - off(edges[i], x)) / MIN);
  const [open, riding, soon] = [[], [], []];
  for (let x = from; x < to; x += MIN) {
    if (resting(x)) continue;
    const on = qs.filter((q) => q.at <= x && q.known > x);
    open.push(on.length);
    riding.push(Number(on.length > 0));
    soon.push(Number(on.some((q) => q.known - x <= 5 * MIN)));
  }
  return { qs, n: qs.length, gaps, before: Math.max(...gaps.slice(0, -1)), after: gaps.at(-1), takes: qs.map((q) => (q.known - q.at) / MIN), open, riding: mean(riding), soon: mean(soon), most: Math.max(...open), cut: qs.reduce((n, q) => n + 1 - q.whole, 0), over: qs.filter((q, i) => i && q.at - qs[i - 1].at < MIN + 92_000).length, sure: qs.filter((q) => K.oddsOf(q) >= 0.65).length, offs: qs.filter((q) => q.answer === "off").length, hours: (to - from) / 3_600_000, late: qs.filter((q) => S.lateChips(g, q)).length, end: qs.some((q) => q.known > to - 3 * MIN) };
}
function count(games) {
  const names = arg("paces", Object.keys(PACES).join()).split(",");
  const nights = Object.fromEntries(names.map((k) => [k, games.map((g) => nightOf(g, PACES[k]))]));
  const all = (k, f) => nights[k].flatMap(f);
  const ROWS = {
    "a game, in the middle": (k) => at(all(k, (g) => g.n), 0.5),
    "one game in ten under, over": (k) => `${at(all(k, (g) => g.n), 0.1)}, ${at(all(k, (g) => g.n), 0.9)}`,
    "  quick, long": (k) => `${mean(all(k, (g) => g.qs.filter((q) => q.quick).length)).toFixed(1)}, ${mean(all(k, (g) => g.qs.filter((q) => !q.quick).length)).toFixed(1)}`,
    "an hour": (k) => mean(all(k, (g) => g.n / g.hours)).toFixed(1),
    "minutes between two, the middle": (k) => at(all(k, (g) => g.gaps.slice(1, -1)), 0.5).toFixed(0),
    "longest quiet before the last (min)": (k) => at(all(k, (g) => g.before), 0.5).toFixed(0),
    "  after it": (k) => at(all(k, (g) => g.after), 0.5).toFixed(0),
    "how long till it's known, the middle": (k) => at(all(k, (g) => g.takes), 0.5).toFixed(0),
    "known in 10 minutes": (k) => pc(mean(all(k, (g) => g.takes.map((t) => Number(t <= 10))))),
    "  and to the end": (k) => pc(mean(all(k, (g) => Number(g.end)))),
    "the game with one on it": (k) => pc(mean(all(k, (g) => g.riding))),
    "  known inside 5 minutes": (k) => pc(mean(all(k, (g) => g.soon))),
    "open at once, as a rule": (k) => mean(all(k, (g) => g.open)).toFixed(1),
    "open at once, a game's most": (k) => at(all(k, (g) => g.most), 0.5),
    "come while the last's still up": (k) => pc(all(k, (g) => g.over).reduce((a, b) => a + b, 0) / all(k, (g) => g.n).reduce((a, b) => a + b, 0)),
    "cut short by play, a game": (k) => mean(all(k, (g) => g.cut)).toFixed(1),
    "one answer 65% or more": (k) => pc(mean(all(k, (g) => g.sure / Math.max(1, g.n)))),
    "counts for nobody": (k) => pc(all(k, (g) => g.offs).reduce((a, b) => a + b, 0) / all(k, (g) => g.n).reduce((a, b) => a + b, 0)),
    "on the double chips": (k) => mean(all(k, (g) => g.late)).toFixed(1),
  };
  console.log(`${games.length} games${"".padEnd(28)}${names.map((k) => k.padStart(12)).join("")}`);
  for (const [name, f] of Object.entries(ROWS)) console.log(`${name.padEnd(38)}${names.map((k) => String(f(k)).padStart(12)).join("")}`);
  for (const k of names) console.log(`  ${k}: ${Object.entries(all(k, (g) => g.qs.map((q) => q.kind)).reduce((m, x) => ((m[x] = (m[x] ?? 0) + 1), m), {})).sort((a, b) => b[1] - a[1]).map(([x, n]) => `${x} ${(n / games.length).toFixed(1)}`).join(", ")}`);
  const stops = {};
  for (const g of games) for (const s of S.stops(g)) if (s.i >= 0 && s.brk !== "again" && S.starts(g, s.i) > 0) (stops[`${s.brk}${s.where === "short" ? " (short)" : ""}`] ??= []).push((K.timeOf(g.plays[S.starts(g, s.i)]) - s.at) / 1000);
  console.log(`  stops, a game, and how long (s; one in ten under, the middle, one in ten over): ${Object.entries(stops).map(([k, v]) => `${k} ${(v.length / games.length).toFixed(1)}: ${[0.1, 0.5, 0.9].map((z) => Math.round(at(v, z))).join(" ")}`).join("; ")}`);
  if (arg("json")) fs.writeFileSync(arg("json"), JSON.stringify({ league: LEAGUE, games: games.length, paces: names, rows: Object.fromEntries(Object.entries(ROWS).map(([n, f]) => [n.trim(), names.map((k) => f(k))])) }, null, 1));
}

function list(games) {
  for (const id of arg("list").split(",")) {
    const g = games.find((x) => x.id === id) ?? games[Number(id)];
    const n = nightOf(g, PACES[arg("pace", Object.keys(PACES)[0])]);
    const last = g.plays.at(-1);
    console.log(`\n${g.id}: ${g.sides.map((s) => `${s.short} ${last.score[s.id]}`).join(", ")}, ${n.hours.toFixed(1)} h, ${n.n} questions`);
    for (const q of n.qs) ((p) => console.log(`  ${String(p.period)}${p.half ? p.half[0] : ""} ${(p.clock ?? "").padEnd(6)} ${q.brk.padEnd(8)} ${q.kind.padEnd(8)} ${q.quick ? " " : "L"} ${`${q.lead}. ${q.ask}`.padEnd(88)} ${Object.values(q.odds).join("/")}  ${q.answers.find((a) => a.value === q.answer)?.label ?? q.answer}, ${((q.known - q.at) / MIN).toFixed(1)} min${q.whole < 0.5 ? "  (cut off)" : ""}`))(g.plays[Math.max(0, q.i)]);
  }
}

/** The fifteen over these games: what each has at the end, and how it's won. Who's there by how far through the game it is, as night-cast.js has it for football. */
function night(games) {
  const { CAST, dice, decide } = require("./night-cast");
  const { ledgerOf } = jiti("../../src/lib/sports/call-points.ts");
  const N = Number(arg("nights", "40"));
  const gone = (q, clock) => ((q - 1) * 900 + 900 - ((m) => (m ? +m[1] * 60 + +m[2] : 0))(/^(\d+):(\d+)/.exec(clock ?? ""))) / 3600;
  const here = (p, x) => {
    let on = !p.plan.some((y) => y.do === "arrive");
    let away = -1;
    for (const y of p.plan.filter((y) => y.at[0] === "play").sort((a, b) => gone(a.at[1], a.at[2]) - gone(b.at[1], b.at[2]))) {
      const t = gone(y.at[1], y.at[2]);
      if (t > x) break;
      if (y.do === "arrive" || y.do === "return") on = true;
      if (y.do === "leave") on = false;
      if (y.do === "away") away = t + (y.for * 6 * 0.35) / 3600;
    }
    return on && x > away && !(p.id === "rex" && x > gone(2, "6:00"));
  };
  const pace = PACES[arg("pace", Object.keys(PACES)[0])];
  const nights = games.map((g) => ((n) => ({ id: g.id, n: n.n, qs: n.qs.map((q) => ({ q, real: q.at, at: Math.max(q.known, q.at + MIN), answer: q.answer, far: S.far(g, q), late: S.lateChips(g, q) })) }))(nightOf(g, pace)));
  console.log(`${games.length} games, ${N} nights each, ${mean(nights.map((x) => x.n)).toFixed(1)} questions\nchips                     out by the end   won in the last part   could still win at the last one   first to last`);
  // (`most`: what they add up to on one, as football's do since 12-31; whoever goes big goes all the way, and whoever changes it stops anywhere.)
  const CHOICES = [["10 20 40", [10, 20, 40], 1], ["5 10 20", [5, 10, 20], 1], ["5 10 20, double late", [5, 10, 20], 2], ["adding up to 40", [5, 10, 20], 1, 40, 40], ["to 40, double late", [5, 10, 20], 2, 40, 40], ["to 40, and 80 late", [5, 10, 20], 2, 40, 80]];
  for (const [name, sizes, late, most, mostLate] of CHOICES) {
    const r = { out: 0, who: 0, q4: 0, n: 0, close: [], spread: [] };
    for (const g of nights)
      for (let k = 0; k < N; k++) {
        const roll = new Map(CAST.map((p) => [p.id, dice(`${g.id}:${k}:${p.id}`)]));
        const calls = [];
        const known = (upTo) => calls.filter((c) => c.at <= upTo).map((c) => (c.x.at <= upTo ? { ...c, right: [c.x.answer], off: c.x.answer === "off", settled: c.x.at } : c));
        g.qs.forEach((x, n) => {
          const sofar = known(x.real);
          const answers = [];
          for (const p of CAST) {
            if (!here(p, x.far)) continue;
            const have = ledgerOf(sofar, p.id).left;
            const d = decide(p, { odds: x.q.odds }, { left: have, n, roll: roll.get(p.id), sizes: sizes.map((s) => s * (x.late ? late : 1)) });
            const top = most && 5 * Math.floor(Math.min(x.late ? mostLate : most, have) / 5);
            const bet = top && p.stake === "big" ? top : top && p.stake === "vary" ? 5 * (1 + Math.floor(roll.get(p.id)() * (top / 5))) : d?.bet;
            if (d && !d.late) answers.push({ who: p.id, name: p.name, you: false, answer: d.answer, bet: Math.min(bet, have), t: x.real + 10_000, have });
          }
          calls.push({ at: x.real, odds: x.q.odds, right: null, off: false, settled: null, answers, x });
        });
        const table = (t) => ((c) => CAST.filter((p) => c.some((y) => y.answers.some((a) => a.who === p.id))).map((p) => [p.id, ledgerOf(c, p.id).bank]).sort((a, b) => b[1] - a[1]))(known(t));
        const lateFrom = g.qs.find((x) => x.late)?.real ?? Infinity;
        const lastAsk = g.qs.at(-1)?.real ?? 0;
        let [leader, since, before] = [null, 0, null];
        for (const t of [...new Set(calls.map((c) => c.x.at))].sort((a, b) => a - b)) {
          const y = table(t);
          if (!y.length || y[0][1] === y[1]?.[1]) continue;
          if (t <= lastAsk) before = y;
          if (y[0][0] !== leader) [leader, since] = [y[0][0], t];
        }
        r.n++;
        if (since >= lateFrom) r.q4++;
        const end = table(Infinity);
        r.spread.push(end[0][1] - end.at(-1)[1]);
        if (before) r.close.push(before.filter((y) => before[0][1] - y[1] <= 2 * (mostLate ?? sizes[2] * late)).length);
        r.who += end.length;
        r.out += end.filter((p) => calls.some((c) => c.answers.some((a) => a.who === p[0] && a.have < sizes[0]))).length;
      }
    console.log(`${name.padEnd(24)}${`${((100 * r.out) / r.who).toFixed(1)}%`.padStart(12)}${pc(r.q4 / r.n).padStart(22)}${mean(r.close).toFixed(1).padStart(28)}${String(Math.round(mean(r.spread))).padStart(20)}`);
  }
}

const games = read(has("night") ? Number(arg("max", "25")) : undefined);
if (has("fit")) fit(games);
if (has("count")) count(games);
if (arg("list")) list(games);
if (has("night")) night(games);
