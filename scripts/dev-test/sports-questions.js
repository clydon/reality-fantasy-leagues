// Dev-only: basketball's, hockey's and baseball's questions during a game over a season of games, held to what came and counted as football's were (calls-how-many.js --pace, call-odds.js --quick,
// night-numbers.js --pace). The questions are the app's own: src/lib/sports/ask-breaks.ts and ask-basketball.ts, ask-hockey.ts, ask-baseball.ts (docs/design-round/other-sports-questions-spec.md).
// No server, no database.
//
//   node scripts/dev-test/sports-questions.js --league=basketball/nba --check    what has to hold in every game, whatever the numbers: each one's answered or given back, never two inside four minutes, each
//        answer's the box score's where it has it, the same questions come as the plays do, one at a time (--whole=20: that many games play by play), and no word of overtime
//   node scripts/dev-test/sports-questions.js --league=... --fit                 every question there could have been at every break, and what came: learned on every other game and held to the
//        rest (said against came), then written from all of them (src/lib/sports/ask-odds.json)
//   node scripts/dev-test/sports-questions.js --league=... --count               the table: how many, how far apart, how long till each is known, how many are cut off, how likely each answer was
//   node scripts/dev-test/sports-questions.js --league=... --night [--nights=40] the fifteen people of night-cast.js and their points, at each choice of chips
//   node scripts/dev-test/sports-questions.js --league=... --list=<event>[,..]   one game's questions as they're read, each with its odds, what came and how long it took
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
const ODDS = path.join(ROOT, "src", "lib", "sports", "ask-odds.json");
const { sportOf } = jiti("../../src/lib/sports/index.ts");
const { surname } = jiti("../../src/lib/sports/matchup-game.ts");
const { edgeOf, readOdds } = jiti("../../src/lib/sports/matchup.ts");
const K = jiti("../../src/lib/sports/ask-breaks.ts");
const FIT = ((x) => x.default ?? x)(jiti("../../src/lib/sports/ask-odds.json"));
const S = jiti(`../../src/lib/sports/ask-${FAM}.ts`)[FAM.toUpperCase()];
const MIN = 60_000;
const between = (ps, a, b) => ((i, k) => (i < 0 || k < 0 ? [] : [[K.timeOf(ps[i]), K.timeOf(ps[k])]]))(ps.findIndex(a), ps.findIndex(b));
const clock = (c) => ((m) => (m ? Number(m[1]) * 60 + Number(m[2]) : 0))(/^(\d+):(\d+)/.exec(c ?? ""));
/** What only the counting needs to know of a sport: `lags`, the seconds from a break to its question being up, as ESPN was timed (and the twelve that football's take more); its long rests, which aren't a
 *  quiet; how far through the game a play is (0 to 1); and what the box score says came of one. */
const ABOUT = {
  basketball: {
    lags: [45, 55, 28, 30, 39, 35, 46, 35, 28, 56, 59, 33, 24, 20, 39, 39],
    rests: (ps) => between(ps, (p) => p.kind === "period-end" && p.period === 2, (p) => p.period === 3),
    gone: (p) => ((p.period - 1) * 720 + 720 - clock(p.clock)) / 2880,
    truth: (g, q) => (q.kind === "player" && q.ask.by === "end" ? [g.box[q.people[0]]?.PTS >= q.ask.to] : q.kind === "margin" ? [g.won(q.team) >= q.ask.to] : null),
  },
  hockey: {
    // (One game, December 31, 2026: Rangers at Stars, the 3rd period.)
    lags: [36, 79, 45, 45, 37, 52, 48, 38],
    rests: (ps) => [1, 2].flatMap((n) => between(ps, (p) => p.kind === "period-end" && p.period === n, (p) => p.period === n + 1 && p.kind !== "period-start")),
    gone: (p) => ((p.period - 1) * 1200 + clock(p.clock)) / 3600,
    truth: (g, q) => (q.kind === "total" ? [g.sum - g.so >= q.ask.to] : q.kind === "point" ? [(g.box[q.people[0]]?.G ?? 0) + (g.box[q.people[0]]?.A ?? 0) > 0] : q.kind === "saves" ? [g.box[q.people[0]]?.SV >= q.ask.to] : null),
  },
  baseball: {
    // (Nobody's playing in December: the NFL's and the NBA's, off the same feed.)
    lags: [20, 35, 37, 41, 45, 59],
    rests: () => [],
    gone: (p) => ((p.period - 1) * 2 + (p.half === "bottom" ? 1 : 0)) / 18,
    truth: (g, q) => (q.kind === "total" ? [g.sum >= q.ask.to] : q.kind === "man" ? [g.box[q.people[0]]?.H > K.sumStat(g.plays, 0, q.i, q.people[0], "H")] : q.kind === "ks" ? [g.box[q.people[0]]?.PK >= q.ask.to] : null),
  },
}[FAM];
const LAGS = ABOUT.lags.map((s) => (s + 12) * 1000);

/** A recorded game as it's asked about; `avg` is filled in by `read`. */
function gameOf(id, s) {
  const app = sportOf(LEAGUE);
  const plays = app.timeline(s).filter((p) => p.at);
  const c = s.header.competitions[0].competitors;
  const sides = ["away", "home"].map((w) => ((t) => ({ id: String(t.id), short: t.name ?? t.displayName.split(" ").pop(), abbr: t.abbreviation, color: t.color ?? null, alt: t.alternateColor ?? null }))(c.find((x) => x.homeAway === w).team));
  const box = app.readBox(s);
  const all = Object.values(box?.people ?? {});
  const said = (p) => surname(p.name, p.last).replace(/\s+(jr\.?|sr\.?|ii|iii|iv|v)$/i, "");
  const people = Object.fromEntries(all.map((p) => [p.id, { id: p.id, name: p.name, team: p.team, position: p.position ?? null, called: all.some((x) => x.id !== p.id && said(x) === said(p)) ? `${p.name[0]}. ${said(p)}` : said(p) }]));
  const line = s.pickcenter?.[0] ?? {};
  const edge = edgeOf(readOdds({ ...line, homeTeamOdds: { moneyLine: line.home ?? line.homeTeamOdds?.moneyLine }, awayTeamOdds: { moneyLine: line.away ?? line.awayTeamOdds?.moneyLine } })?.money ?? null);
  const made = {};
  for (const p of plays) if (!p.final) for (const [who, d] of Object.entries(p.deltas ?? {})) for (const [k, v] of Object.entries(d)) (made[who] ??= {})[k] = (made[who][k] ?? 0) + v;
  const score = Object.fromEntries(c.map((x) => [String(x.team.id), Number(x.score)]));
  return {
    id, sides, plays, people, total: line.overUnder ?? null, homeBy: line.spread != null ? -line.spread : null, edge, avg: {}, made,
    // The box score's own, for holding an answer to (never for asking one).
    box: Object.fromEntries(all.map((p) => [p.id, p.stats ?? {}])),
    sum: sides.reduce((n, x) => n + score[x.id], 0),
    won: (team) => sides.reduce((n, x) => n + (x.id === team ? 1 : -1) * score[x.id], 0),
    so: Number(plays.some((p) => p.shootout)),
  };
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
const called = (g) => (id) => g.people[id]?.called ?? "??";
const saysOf = (g, q) => S.says(q.ask, called(g), g.plays.slice(0, q.i + 1), g.sides);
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
  const mark = `${FAM}-`;
  for (const k of Object.keys(FIT)) if (k.startsWith(mark)) delete FIT[k];
  games.forEach((g, n) => {
    for (const s of S.stops(g.plays, null)) {
      if (S.quiet(g.plays, s)) continue;
      for (const q of S.asks({ ...g, plays: g.plays.slice(0, s.i + 1) }, s)) {
        const c = S.came(q.ask, g.plays, s.i, true);
        rows.push({ key: q.fit.key, x: q.fit.x, set: n % 2, off: c.answer === "off", came: Number(c.answer === saysOf(g, { ...q, i: s.i }).answers[0].value), mins: ((c.at ?? s.at) - s.at) / MIN });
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
    console.log(`  ${k.padEnd(18)} ${pc(mean(mine.filter((r) => !r.off).map((r) => r.came))).padStart(4)} first, ${pc(mean(mine.map((r) => Number(r.off))))} for nobody, ${at(mine.map((r) => r.mins), 0.5).toFixed(0).padStart(3)} min; ${here.length ? loss(here).toFixed(3) : ""} of ${here.length}; may ask ${pc(ok.length / Math.max(1, here.length))}: ${cell(ok)}   ${[[0, 0.35], [0.35, 0.45], [0.45, 0.55], [0.55, 0.65], [0.65, 1]].map(([a, b]) => cell(here.filter((r) => r.p >= a && r.p < b))).filter(Boolean).join("  ")}`);
  }
  const was = JSON.parse(fs.readFileSync(ODDS, "utf8"));
  const out = { from: was.from, ...Object.fromEntries(Object.entries({ ...Object.fromEntries(Object.entries(was).filter(([k]) => k !== "from" && !k.startsWith(mark))), ...learn(rows) }).sort(([a], [b]) => a.localeCompare(b))) };
  fs.writeFileSync(ODDS, `{\n${Object.entries(out).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(",\n")}\n}\n`);
}

/** Everything that has to be so, whatever the numbers. */
function check(games) {
  const bad = {};
  const say = (what, g, q, more = "") => ((bad[what] ??= []).push(`${g.id} ${q?.id ?? ""} ${q?.kind ?? ""} ${more}`));
  const whole = Number(arg("whole", "20"));
  const count = {};
  const offs = {};
  const held = [0, 0];
  const later = /overtime|\bOT\b|shoot-?out|extra inning|10th|11th|12th|tonight|undefined|\bnull\b|\?\?/i;
  const key = (q) => JSON.stringify([q.id, q.ask, q.odds, q.at, q.quick, q.late]);
  const walks = [0, 0];
  games.forEach((g, n) => {
    const last = g.plays.length - 1;
    const sides = g.sides.map((x) => x.id);
    const qs = K.breakQuestions(S, g);
    const ids = new Set();
    // (And the one somebody has who comes in while they're playing: every so many plays.)
    const walkIns = g.plays.flatMap((_, i) => (i % 40 === 20 && ++walks[0] ? [K.breakFirst(S, { ...g, plays: g.plays.slice(0, i + 1) }, K.timeOf(g.plays[i]))] : [])).filter(Boolean);
    walks[1] += walkIns.length;
    [...qs, ...walkIns].forEach((q, k) => {
      const walk = k >= qs.length;
      if (!walk) count[q.kind] = (count[q.kind] ?? 0) + 1;
      if (ids.has(q.id)) say("the same id twice", g, q);
      ids.add(q.id);
      if (k && !walk && q.at - qs[k - 1].at < K.GAP_MS) say("inside four minutes of the last", g, q);
      if (!S.fine(q.ask, sides)) say("its own check refuses it", g, q, JSON.stringify(q.ask));
      if (!S.fine(JSON.parse(JSON.stringify(q.ask)), sides) || S.fine({ ...q.ask, team: "999999" }, sides) || S.fine({ ...q.ask, of: q.ask.of, extra: 1 }, sides)) say("its check lets through what it shouldn't", g, q);
      const c = S.came(q.ask, g.plays, q.i, true);
      if (c.answer == null) say("never answered", g, q, JSON.stringify(q.ask));
      if (c.answer !== "off" && c.answer != null && !(c.answer in q.odds)) say("an answer nobody had", g, q, c.answer);
      if (c.answer === "off" && !walk) offs[q.kind] = (offs[q.kind] ?? 0) + 1;
      const t = ABOUT.truth(g, q);
      if (t && c.answer !== "off") {
        held[0]++;
        if (c.answer !== (t[0] ? "yes" : "no")) (held[1]++, say("not what the box score says", g, q, `${JSON.stringify(q.ask)} ${c.answer}`));
      }
      // Known where it's known, and not a play sooner; and never otherwise after.
      if (c.i != null) {
        const end = c.i === last;
        for (const upto of [q.i, c.i - 1, c.i, c.i + 1, Math.floor((c.i + last) / 2), last].filter((u) => u >= q.i && u <= last)) {
          const then = S.came(q.ask, g.plays.slice(0, upto + 1), q.i, false);
          if (upto < c.i && then.answer != null) say("known before it was", g, q, `${upto} of ${c.i}: ${then.answer}`);
          if (upto >= c.i && !end && (then.answer !== c.answer || then.i !== c.i)) say("another answer later", g, q, `${upto} of ${c.i}: ${then.answer}, ${c.answer}`);
        }
      }
      const r = saysOf(g, q);
      const words = [r.lead, r.ask, r.short, r.title, r.chip, ...r.answers.map((a) => a.label), S.when(q.ask, g.plays.slice(0, q.i + 1)), ...Object.keys(q.odds).map((a) => S.result(q.ask, called(g), a, g.sides))];
      if (words.some((w) => !w || later.test(w) || /NaN/.test(w))) say("words", g, q, words.join(" | "));
      if (Object.keys(q.odds).sort().join() !== r.answers.map((a) => a.value).sort().join()) say("the odds aren't its answers'", g, q);
      S.standing(q.ask, g.plays.slice(0, q.i + 1));
    });
    // As the plays come, one at a time: what's been asked stays asked, as it was.
    const all = qs.map(key);
    const upTo = n < whole ? g.plays.map((_, i) => i) : [...new Set(qs.flatMap((q) => [q.i, q.i + 1, q.i + 3]))].filter((i) => i >= 0 && i <= last);
    for (const i of upTo) {
      const then = K.breakQuestions(S, { ...g, plays: g.plays.slice(0, i + 1) }).map(key);
      const should = all.filter((_, k) => qs[k].i <= i);
      // (A long rest's second is there as soon as its first line is, for its own time.)
      if (then.join() !== should.join()) say("other questions, with fewer plays", g, null, `at ${i}: ${then.find((x, k) => x !== should[k]) ?? should.find((x, k) => x !== then[k])}`);
    }
    if (qs.some((q) => q.i >= 0 && S.quiet(g.plays, { i: q.i, at: q.at, brk: q.brk }))) say("asked when it's quiet", g, null);
  });
  console.log(`${LEAGUE}, ${games.length} games (${games.filter((g) => Math.max(...g.plays.map((p) => p.period)) > { basketball: 4, hockey: 3, baseball: 9 }[FAM]).length} past the end of the last period): ${Object.values(count).reduce((a, b) => a + b, 0)} questions, ${Object.values(offs).reduce((a, b) => a + b, 0)} given back (${Object.entries(offs).map(([k, v]) => `${k} ${v} of ${count[k]}`).join(", ")}); ${held[0]} held to the box score, ${held[1]} otherwise; ${Math.min(whole, games.length)} games play by play; ${walks[1]} for somebody coming in at ${walks[0]} moments`);
  for (const [k, v] of Object.entries(bad)) console.log(`  ${k}: ${v.length}\n${v.slice(0, Number(arg("show", "6"))).map((x) => `    ${x}`).join("\n")}`);
  const wrong = Object.keys(bad).length;
  console.log(wrong ? `${wrong} things wrong` : "all of it holds");
  process.exitCode = wrong ? 1 : 0;
}

function nightOf(g) {
  const last = g.plays.length - 1;
  const t = (i) => K.timeOf(g.plays[i]);
  const rest = ABOUT.rests(g.plays);
  const resting = (x) => rest.some(([a, b]) => x >= a && x < b);
  const off = (a, b) => rest.reduce((n, [x, y]) => n + Math.max(0, Math.min(b, y) - Math.max(a, x)), 0);
  const to = t(last);
  const qs = K.breakQuestions(S, g).map((q) => {
    const c = S.came(q.ask, g.plays, q.i, true);
    const next = g.plays.findIndex((p, k) => k > q.i && S.snap(p));
    // One that isn't a break's own line comes by the clock, and nothing has to be heard first.
    const byClock = q.brk === "opens" || q.brk === "again";
    const room = (next < 0 ? Infinity : t(next)) - q.at;
    return { ...q, ...saysOf(g, q), answer: c.answer, known: Math.max(c.at ?? to, q.at), room, whole: byClock ? 1 : LAGS.filter((l) => room >= l + MIN).length / LAGS.length };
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
  return { qs, n: qs.length, gaps, before: Math.max(...gaps.slice(0, -1)), after: gaps.at(-1), takes: qs.map((q) => (q.known - q.at) / MIN), open, riding: mean(riding), soon: mean(soon), most: Math.max(...open), cut: qs.reduce((n, q) => n + 1 - q.whole, 0), over: qs.filter((q, i) => i && q.at - qs[i - 1].at < MIN + 92_000).length, sure: qs.filter((q) => K.oddsOf(q) >= 0.65).length, offs: qs.filter((q) => q.answer === "off").length, hours: (to - from) / 3_600_000, late: qs.filter((q) => q.late).length, end: qs.some((q) => q.known > to - 3 * MIN) };
}
function count(games) {
  const names = ["the app's"];
  const nights = { [names[0]]: games.map(nightOf) };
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
  for (const g of games)
    for (const s of S.stops(g.plays, null)) {
      const next = g.plays.findIndex((p, k) => k > s.i && S.snap(p));
      if (s.i >= 0 && s.brk !== "again" && next > 0) (stops[s.brk] ??= []).push((K.timeOf(g.plays[next]) - s.at) / 1000);
    }
  console.log(`  stops, a game, and how long (s; one in ten under, the middle, one in ten over): ${Object.entries(stops).map(([k, v]) => `${k} ${(v.length / games.length).toFixed(1)}: ${[0.1, 0.5, 0.9].map((z) => Math.round(at(v, z))).join(" ")}`).join("; ")}`);
  if (arg("json")) fs.writeFileSync(arg("json"), JSON.stringify({ league: LEAGUE, games: games.length, paces: names, rows: Object.fromEntries(Object.entries(ROWS).map(([n, f]) => [n.trim(), names.map((k) => f(k))])) }, null, 1));
}

function list(games) {
  for (const id of arg("list").split(",")) {
    const g = games.find((x) => x.id === id) ?? games[Number(id)];
    const n = nightOf(g);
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
  const nights = games.map((g) => ((n) => ({ id: g.id, n: n.n, qs: n.qs.map((q) => ({ q, real: q.at, at: Math.max(q.known, q.at + MIN), answer: q.answer, far: q.i < 0 ? 0 : Math.min(1, ABOUT.gone(g.plays[q.i])), late: q.late })) }))(nightOf(g)));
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
if (has("check")) check(games);
if (has("fit")) fit(games);
if (has("count")) count(games);
if (arg("list")) list(games);
if (has("night")) night(games);
