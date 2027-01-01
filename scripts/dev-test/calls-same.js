// Dev-only: whether football's questions are the same in two folders of the app, for whoever changes a file another sport shares with it (quick.ts, ask-pace.ts, call-prompt.ts, call-fair.ts, call-view.ts).
// Every NFL game that's kept, the playoffs too, at both of its paces: which questions, when, their words, their odds and how each reads; when each shuts and by which play; whether it's called off, why and when;
// how it came out, and how near it was on the way. The last three as a phone has them too, a play at a time for the dozen after each question; and with its break taken out, put down as something else or
// reversed, and with whoever it's about ruled out on the very next play, which the kept games hardly have. No server, no database, nothing written but --out.
//
//   node scripts/dev-test/calls-same.js --app=<a folder of the app> --out=<before.txt>      a line for each thing
//   node scripts/dev-test/calls-same.js diff <before.txt> <after.txt>                       how many lines are different: 0, or the first of them
//   [--every=12: only one game in that many]  [--tapes=<dir>: call-odds.js's, ~/rfl-tapes/sports]
// Another sport's that's asked at its breaks: --league=basketball/nba --games=<a folder of kept summaries, .json.gz> --averages=<{ athlete: { GP, PTS, ... } }, the season's totals>.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const os = require("os");
const path = require("path");
const zlib = require("zlib");
if (process.argv[2] === "diff") {
  const [a, b] = process.argv.slice(3, 5).map((f) => fs.readFileSync(f, "utf8").split("\n").filter(Boolean));
  const off = Array.from({ length: Math.max(a.length, b.length) }, (_, i) => i).filter((i) => a[i] !== b[i]);
  console.log(`${a.length} lines beside ${b.length}: ${off.length} different`);
  for (const i of off.slice(0, 5)) console.log(`  before ${a[i]}\n  after  ${b[i]}`);
  process.exit(off.length ? 1 : 0);
}
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const ROOT = path.resolve(arg("app", path.join(__dirname, "..", "..")));
const TAPES = arg("tapes", path.join(os.homedir(), "rfl-tapes", "sports"));
const jiti = require("jiti")(path.join(ROOT, "scripts", "dev-test", "x.js"), { alias: { "@": path.join(ROOT, "src"), "@db": path.join(ROOT, "db") } });
const app = (f) => jiti(path.join(ROOT, "src", "lib", "sports", f));
const { sportOf } = app("index.ts");
const { promptsOf, offOf, bestCalls } = app("call-prompt.ts");
const { questionsOf, quickAt, nextAsk, wants } = app("ask-pace.ts");
const { changer, changesAt, peopleOf } = app("call-fair.ts");
const { viewOf, standingOf, chipOf, resultOf } = app("call-view.ts");
const { shutsAt, offIn } = app("mid-judge.ts");
const { farOf, knownWhen, waitWords } = app("riding.ts");
const { playersOf } = app("projections.ts");
const { readInjuries } = app("live-status.ts");
const json = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const L = arg("league", "football/nfl");
/** A check's stand-in for it: today's rules, whenever it was played. */
const ZT = `${L.split("/")[0]}/zt-x`;
const GAMES = arg("games", "");
const { edgeOf, readOdds } = app("matchup.ts");
const made = arg("averages", "") && json(arg("averages", ""));
const averages = made && Object.fromEntries(Object.entries(made).filter(([, t]) => t.GP).map(([id, t]) => [id, Object.fromEntries(Object.entries(t).map(([k, v]) => [k, k === "GP" ? v : v / t.GP]))]));
const sport = sportOf(L);
const lines = GAMES ? {} : json(path.join(TAPES, "lines-2025.json"));
const weeks = {};
const week = (n) => (weeks[n] ??= ((f) => (fs.existsSync(f) ? json(f) : []))(path.join(TAPES, "projections-2025", `${n}.json`)));
const out = fs.createWriteStream(arg("out", path.join(os.tmpdir(), "calls-same.txt")));
const count = { games: 0, questions: 0, shut: 0, off: 0, known: 0, looks: 0 };
const say = (...x) => out.write(`${JSON.stringify(x)}\n`);
const AHEAD = 12;

let n = 0;
for (const e of GAMES ? fs.readdirSync(GAMES).filter((x) => x.endsWith(".json.gz")).map((x) => ({ id: x.split(".")[0] })) : json(path.join(TAPES, "football-nfl-2025.json")).events) {
  const f = GAMES ? path.join(GAMES, `${e.id}.json.gz`) : path.join(TAPES, "football-nfl-2025", "summaries", `${e.id}.json.gz`);
  if (!fs.existsSync(f) || n++ % Number(arg("every", "1"))) continue;
  const s = JSON.parse(zlib.gunzipSync(fs.readFileSync(f)));
  const box = sport.readBox(s);
  if (!box) continue;
  count.games++;
  const sides = s.header.competitions[0].competitors
    .map((c) => ({ id: String(c.team.id), short: c.team.name ?? c.team.displayName.split(" ").pop(), abbr: c.team.abbreviation, home: c.homeAway === "home" }))
    .sort((a, b) => Number(a.home) - Number(b.home));
  const plays = sport.timeline(s).filter((p) => !p.final);
  const book = GAMES ? readOdds(s.pickcenter?.[0]) : null;
  const l = book ? { total: book.overUnder, spread: book.spread } : (lines[e.id] ?? {});
  const begun = plays.find((p) => p.at);
  const o = { league: L, plays, sides, starts: begun ? Date.parse(begun.at) : null, total: l.total ?? null, homeBy: l.spread != null ? -l.spread : null, projections: e.stage === "regular" ? playersOf(week(e.week), sides.map((x) => ({ id: x.id, abbreviation: x.abbr }))) : [], people: Object.values(box.people), injuries: GAMES ? [] : readInjuries(s), calls: [], ...(GAMES && { averages: averages ?? {}, edge: edgeOf(book?.money ?? null) }) };
  const people = Object.fromEntries(o.people.map((p) => [p.id, p]));
  /** How one stands by these plays. */
  const look = (q, ps, over) => {
    count.looks++;
    const m = { play: q.id, at: q.at, make: q.make };
    return [changer(q, ps)?.id ?? null, changesAt(q, ps), shutsAt(m, ps, L), shutsAt(m, ps, ZT), offOf(o, { ...q, until: q.at + 1 }, ps), offIn(m, ps, { sides, people: o.people }, ZT), standingOf(q.make, ps, over), waitWords(q.make, ps)];
  };
  for (const [pace, all] of [["every break", questionsOf(o)], ...(GAMES ? [] : [["a dozen", promptsOf(o)]])]) {
    say(e.id, pace, all.length);
    for (const q of all) {
      count.questions++;
      const v = viewOf(q.make, q.at, plays, sides, people, L);
      const s0 = standingOf(q.make, plays, true);
      say(e.id, pace, q, peopleOf(q.make), v, chipOf(q.make, v, sides), farOf(q.make), knownWhen(q.make, plays), wants("big", q), Object.keys(q.odds ?? {}).map((mine) => resultOf(v, q.make, s0, sides, mine)));
      const end = look(q, plays, true);
      say(e.id, q.id, "end", ...end);
      count.shut += Number(end[1] != null);
      count.off += Number(!!end[4]);
      count.known += Number(!!s0.answer);
      const i = plays.findIndex((p) => p.id === q.id.replace(/\.\d$/, ""));
      for (let k = Math.max(0, i); k <= Math.min(plays.length - 1, Math.max(0, i) + AHEAD); k++) say(e.id, q.id, k - i, ...look(q, plays.slice(0, k + 1), false));
      if (i < 0) continue;
      // Its break gone from the list, put down as another kind of play, or looked at again.
      const but = (p) => [...plays.slice(0, i), ...(p ? [p] : []), ...plays.slice(i + 1)];
      const hurt = (x, at) => {
        const who = people[x.people[0]];
        const side = who && sides.find((y) => y.id === who.team);
        return !side ? plays : plays.map((p, k) => (k === at + 1 ? { ...p, text: `${p.text} ** Injury Update: ${side.abbr}-${who.name[0]}.${who.name.split(" ").slice(1).join(" ")} has been ruled out.` } : p));
      };
      for (const [how, ps] of [["gone", but(null)], ["a run", but({ ...plays[i], kind: "rush" })], ["reversed", but({ ...plays[i], kind: "rush", text: `${plays[i].text} The play was REVERSED.` })], ["hurt", hurt(q, i)]]) say(e.id, q.id, how, ...look(q, ps, true), ...look(q, ps.slice(0, i + 2), false));
    }
  }
  // What a room's held to, when the next one comes, and what the game button deals, now and then.
  for (let i = 0; i < plays.length; i += 9) {
    const at = Date.parse(plays[i].at);
    const upTo = plays.slice(0, i + 1);
    say(e.id, "at", i, quickAt(o, i), nextAsk(L, { plays: upTo, starts: o.starts, asked: [], quiet: null, over: false }), nextAsk(L, { plays: upTo, starts: o.starts, asked: [{ at: at - 60_000 }], quiet: null, over: false }), i % 45 ? null : bestCalls({ ...o, plays: upTo }, at + 10_000, []));
  }
}
out.end(() => console.log(`${ROOT}: ${JSON.stringify(count)}`));
