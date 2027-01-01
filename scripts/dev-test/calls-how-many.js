// Dev-only: how many calls the app would have asked by itself in every game of the 2025 season, how long people waited between two, at how many
// half-times there was one, and how many were asked again while the first was still open. For whoever changes when or what it asks: run it before and
// after. Seconds for the whole season; no server, no database, nothing written.
//
//   node scripts/dev-test/calls-how-many.js [--app=<another folder of the app>] [--every=12: only one game in that many]
//        the rule till the last day of 2026 (src/lib/sports/call-prompt.ts promptsOf), which a room with somebody's old page in it is still asked by
//   node scripts/dev-test/calls-how-many.js --pace=12,18 [--json=<file>] [--list=<event>]
//        that one beside one at every ad break (src/lib/sports/ask-pace.ts questionsOf; BACKLOG 1126, docs/design-round/football-questions-spec.md): how long the
//        quiets are, how much of the game you've one riding on it, how soon each is known, how many are open at once, how many would be dull, and whether
//        there's a whole minute to answer one
//
// The tapes are call-odds.js's (kept on this PC, ~/rfl-tapes/sports; --tapes=<dir>).
const fs = require("fs");
const os = require("os");
const path = require("path");
const zlib = require("zlib");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const ROOT = path.resolve(arg("app", path.join(__dirname, "..", "..")));
const EVERY = Number(arg("every", "1"));
const TAPES = arg("tapes", path.join(os.homedir(), "rfl-tapes", "sports"));
const jiti = require("jiti")(path.join(ROOT, "scripts", "dev-test", "x.js"), { alias: { "@": path.join(ROOT, "src"), "@db": path.join(ROOT, "db") } });
const app = (f) => jiti(path.join(ROOT, "src", "lib", "sports", f));
const { sportOf } = app("index.ts");
const { promptsOf, askKey } = app("call-prompt.ts");
const { standingOf } = app("call-view.ts");
const { playersOf } = app("projections.ts");
const { readInjuries } = app("live-status.ts");
const json = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const sport = sportOf("football/nfl");
const lines = json(path.join(TAPES, "lines-2025.json"));

const PACES = arg("pace", "") ? arg("pace", "").split(",") : null;
const [pace, { hurtAt }, { changesAt }] = PACES ? [app("ask-pace.ts"), app("ask-football.ts"), app("call-fair.ts")] : [null, {}, {}];
/** What's asked at one of the two, each with its play's place. */
const askedBy = (k, o) => (k === "12" ? promptsOf(o) : pace.questionsOf(o)).map((q) => ({ ...q, i: Math.max(0, pace.askedAt(q, o.plays) ?? 0) }));
const nights = Object.fromEntries((PACES ?? []).map((k) => [k, []]));
const [counts, firsts, waits, kinds, weeks] = [[], [], [], {}, {}];
let [halves, asked, n, again] = [0, 0, 0, 0];
const clockOf = (p) => ((m) => (m ? Number(m[1]) * 60 + Number(m[2]) : 900))(/^(\d+):(\d+)/.exec(p.clock ?? ""));
/** How long after its break a question's opened on a phone (calls-minute.js has where they're from), and how long it's up. */
const LAGS = [52, 38, 47, 43, 71, 58, 66, 32, 44, 92, 88].map((x) => x * 1_000);
const MINUTE = 60_000;
/** One game's night at a pace: each question with how long till it's known, and the minutes of the game by what's riding on them. */
function nightOf(k, o, event) {
  const plays = o.plays;
  const t = (p) => Date.parse(p.at);
  let [from, to] = [t(plays.find((p) => p.at)), t(plays.findLast((p) => p.at))];
  const half = plays.find((p) => p.kind === "end-of-half" && p.period === 2);
  const third = plays.find((p) => p.period === 3);
  const rest = [t(half), t(third)];
  const qs = askedBy(k, o).map((q) => {
    const c = standingOf(q.make, plays, true);
    const changes = changesAt(q, plays) ?? Infinity;
    return { ...q, answer: c.answer, known: Math.max(c.at ?? to, q.at), whole: LAGS.filter((l) => changes - q.at >= l + MINUTE).length / LAGS.length, room: changes - q.at };
  });
  if (arg("list", "") === String(event)) for (const q of qs) console.log(`  Q${plays[q.i].period} ${plays[q.i].clock.padEnd(6)} ${String(Math.round((q.at - from) / MINUTE)).padStart(4)} min  ${q.kind.padEnd(7)} ${q.text.padEnd(76)} ${Object.values(q.odds).join("/")}  ${q.answer}, ${((q.known - q.at) / MINUTE).toFixed(1)} min`);
  from = Math.min(from, qs[0]?.at ?? from);
  const resting = (x) => x >= rest[0] && x < rest[1];
  const at = [from, ...qs.map((q) => q.at), to];
  // A quiet with half-time in it has it taken out: that's trivia's.
  const gaps = at.slice(1).map((x, i) => (x - at[i] - Math.max(0, Math.min(x, rest[1]) - Math.max(at[i], rest[0]))) / MINUTE);
  const [mins, soon, riding, open] = [[], [], [], []];
  for (let x = from; x < to; x += MINUTE) {
    if (resting(x)) continue;
    mins.push(x);
    const on = qs.filter((q) => q.at <= x && q.known > x);
    open.push(on.length);
    riding.push(on.length > 0);
    soon.push(on.some((q) => q.known - x <= 5 * MINUTE));
  }
  const lead = (q) => Math.abs(Object.values(plays[q.i].score).reduce((a, b) => a - b));
  const sure = (q) => Math.max(...Object.values(q.odds)) >= 65;
  // (Somebody to watch is still somebody to watch.)
  const gone = (q) => plays[q.i].period === 4 && lead(q) >= 17 && !q.people.length && !/first$/.test(q.kind);
  const dull = qs.filter((q) => sure(q) || gone(q)).length;
  const late = plays.findIndex((p) => p.period === 4 && clockOf(p) < 150);
  const end = late < 0 ? null : qs.some((q) => q.at < t(plays[late]) && q.known > t(plays[late]) + 3 * MINUTE);
  // Told in the middle of another's minute, or come while the last was still up.
  const over = qs.filter((q, i) => i && q.at - qs[i - 1].at < MINUTE + 92_000).length;
  const hurt = qs.filter((q) => hurtAt(plays, q.i)).length;
  return { hurt, end, sure: qs.filter(sure).length / qs.length, gone: qs.filter(gone).length / qs.length, before: Math.max(...gaps.slice(0, -1)), n: qs.length, gaps, quiet: Math.max(...gaps), takes: qs.map((q) => (q.known - q.at) / MINUTE), soon: soon.filter(Boolean).length / mins.length, riding: riding.filter(Boolean).length / mins.length, open, most: Math.max(...open), dull: dull / qs.length, over, whole: qs.map((q) => q.whole), kinds: qs.map((q) => q.kind), fourth: qs.filter((q) => plays[q.i].period === 4).length, lastQuiet: gaps.at(-1), off: qs.filter((q) => q.answer === "off").length, up: qs.length / ((to - from) / 3_600_000 / 1) };
}
for (const e of json(path.join(TAPES, "football-nfl-2025.json")).events) {
  const f = path.join(TAPES, "football-nfl-2025", "summaries", `${e.id}.json.gz`);
  if (e.stage !== "regular" || !fs.existsSync(f) || n++ % EVERY) continue;
  weeks[e.week] ??= json(path.join(TAPES, "projections-2025", `${e.week}.json`));
  const s = JSON.parse(zlib.gunzipSync(fs.readFileSync(f)));
  const box = sport.readBox(s);
  if (!box) continue;
  const sides = s.header.competitions[0].competitors
    .map((c) => ({ id: String(c.team.id), short: c.team.name ?? c.team.displayName.split(" ").pop(), abbr: c.team.abbreviation, home: c.homeAway === "home" }))
    .sort((a, b) => Number(a.home) - Number(b.home));
  const plays = sport.timeline(s).filter((p) => !p.final);
  const l = lines[e.id] ?? {};
  const input = {
    league: "football/nfl",
    plays,
    sides,
    total: l.total ?? null,
    homeBy: l.spread != null ? -l.spread : null,
    projections: playersOf(weeks[e.week], sides.map((x) => ({ id: x.id, abbreviation: x.abbr }))),
    people: Object.values(box.people),
    injuries: readInjuries(s),
    calls: [],
  };
  if (PACES) {
    for (const k of PACES) nights[k].push(nightOf(k, { ...input, injuries: [] }, e.id));
    continue;
  }
  const out = promptsOf(input);
  counts.push(out.length);
  firsts.push(out.filter((x) => plays.find((p) => p.id === x.id).period <= 2).length);
  out.forEach((x, i) => {
    kinds[x.kind] = (kinds[x.kind] ?? 0) + 1;
    if (i) waits.push((x.at - out[i - 1].at) / 60_000);
    const then = plays.slice(0, plays.findIndex((p) => p.id === x.id) + 1);
    again += Number(out.slice(0, i).some((y) => askKey(y.text) === askKey(x.text) && standingOf(y.make, then, false).answer == null));
  });
  const half = plays.find((p) => p.kind === "end-of-half" && p.period === 2);
  if (half) halves++, (asked += Number(out.some((x) => x.id === half.id)));
}
const at = (xs, f) => [...xs].sort((x, y) => x - y)[Math.floor(f * (xs.length - 1))];
const mean = (xs) => (xs.reduce((x, y) => x + y, 0) / xs.length).toFixed(1);
const spread = (xs) => `least ${at(xs, 0)}, one in ten ${at(xs, 0.1)} or fewer, middle ${at(xs, 0.5)}, one in ten ${at(xs, 0.9)} or more, most ${at(xs, 1)}`;
if (PACES) {
  const pc = (x) => `${Math.round(100 * x)}%`;
  const avg = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const all = (k, f) => nights[k].flatMap(f);
  // What somebody who's asked for fewer still gets: today's own, but the ones about a drive.
  const BIG = ["player", "pair", "points", "half", "again", "touchdown", "next"];
  const ROWS = {
    "a game, in the middle": (k) => at(all(k, (g) => g.n), 0.5),
    "one game in ten under, over": (k) => `${at(all(k, (g) => g.n), 0.1)}, ${at(all(k, (g) => g.n), 0.9)}`,
    "  the big ones alone": (k) => ((b) => `${at(b, 0.5)} (${at(b, 0.1)}-${at(b, 0.9)})`)(nights[k].map((g) => g.kinds.filter((x) => BIG.includes(x)).length)),
    "in the 4th quarter": (k) => avg(all(k, (g) => g.fourth)).toFixed(1),
    "minutes between two, the middle": (k) => at(all(k, (g) => g.gaps), 0.5).toFixed(0),
    "longest quiet, middle game (min)": (k) => at(all(k, (g) => g.quiet), 0.5).toFixed(0),
    "longest quiet, one game in ten over": (k) => at(all(k, (g) => g.quiet), 0.9).toFixed(0),
    "  before the last one's asked": (k) => at(all(k, (g) => g.before), 0.5).toFixed(0),
    "  after it": (k) => at(all(k, (g) => g.lastQuiet), 0.5).toFixed(0),
    "one on it in the last 2:30": (k) => pc(avg(all(k, (g) => (g.end == null ? [] : Number(g.end))))),
    "the game with one on it": (k) => pc(avg(all(k, (g) => g.riding))),
    "  known inside 5 minutes": (k) => pc(avg(all(k, (g) => g.soon))),
    "questions known in 5 minutes": (k) => pc(avg(all(k, (g) => g.takes.map((t) => Number(t <= 5))))),
    "questions known in 10 minutes": (k) => pc(avg(all(k, (g) => g.takes.map((t) => Number(t <= 10))))),
    "how long till it's known, the middle": (k) => `${at(all(k, (g) => g.takes), 0.5).toFixed(0)} min`,
    "open at once, as a rule": (k) => avg(all(k, (g) => g.open)).toFixed(1),
    "open at once, a game's most": (k) => at(all(k, (g) => g.most), 0.5),
    "come while the last's still up": (k) => pc(all(k, (g) => g.over).reduce((a, b) => a + b, 0) / all(k, (g) => g.n).reduce((a, b) => a + b, 0)),
    "a whole minute before the snap": (k) => pc(avg(all(k, (g) => g.whole))),
    "  games' worth cut short": (k) => avg(all(k, (g) => g.whole.reduce((n, x) => n + 1 - x, 0))).toFixed(1),
    dull: (k) => pc(avg(all(k, (g) => g.dull))),
    "  one answer 65% or more": (k) => pc(avg(all(k, (g) => g.sure))),
    "  17 apart in the 4th": (k) => pc(avg(all(k, (g) => g.gone))),
    "  a stop somebody's hurt at": (k) => avg(all(k, (g) => g.hurt)).toFixed(1),
    "counts for nobody": (k) => pc(all(k, (g) => g.off).reduce((a, b) => a + b, 0) / all(k, (g) => g.n).reduce((a, b) => a + b, 0)),
  };
  console.log(`${nights[PACES[0]].length} games${"".padEnd(30)}${PACES.map((k) => `about ${k}`.padStart(12)).join("")}`);
  for (const [name, f] of Object.entries(ROWS)) console.log(`${name.padEnd(39)}${PACES.map((k) => String(f(k)).padStart(12)).join("")}`);
  for (const k of PACES) console.log(`  ${k}, by kind: ${Object.entries(all(k, (g) => g.kinds).reduce((m, x) => ((m[x] = (m[x] ?? 0) + 1), m), {})).sort((a, b) => b[1] - a[1]).map(([x, n]) => `${x} ${(n / nights[k].length).toFixed(1)}`).join(", ")}`);
  if (arg("json", "")) fs.writeFileSync(arg("json"), JSON.stringify({ rows: Object.fromEntries(Object.entries(ROWS).map(([name, f]) => [name, PACES.map((k) => f(k))])), paces: PACES }, null, 1));
  process.exit(0);
}
console.log(`${counts.length} games: ${mean(counts)} a game (${spread(counts)})`);
console.log(`  the 1st half: ${mean(firsts)} (${spread(firsts)}), and one at ${asked} of ${halves} half-times`);
console.log(`  minutes between two: middle ${at(waits, 0.5).toFixed(0)}, one in ten over ${at(waits, 0.9).toFixed(0)}, longest ${at(waits, 1).toFixed(0)}`);
console.log(`  by kind: ${Object.entries(kinds).sort((a, b) => b[1] - a[1]).map(([k, x]) => `${k} ${x}`).join(", ")}`);
console.log(`  asked again, at the same number or another, while the first was still open: ${again}`);
