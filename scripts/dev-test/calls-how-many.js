// Dev-only: how many calls the app would have asked by itself (src/lib/sports/call-prompt.ts) in every game of the 2025 season, how long people
// waited between two, at how many half-times there was one, and how many were asked again while the first was still open. For whoever changes when
// or what it asks: run it before and after. Seconds for the whole season; no server, no database, nothing written.
//
//   node scripts/dev-test/calls-how-many.js [--app=<another folder of the app>] [--every=12: only one game in that many]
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

const [counts, firsts, waits, kinds, weeks] = [[], [], [], {}, {}];
let [halves, asked, n, again] = [0, 0, 0, 0];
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
  const out = promptsOf({
    league: "football/nfl",
    plays,
    sides,
    total: l.total ?? null,
    homeBy: l.spread != null ? -l.spread : null,
    projections: playersOf(weeks[e.week], sides.map((x) => ({ id: x.id, abbreviation: x.abbr }))),
    people: Object.values(box.people),
    injuries: readInjuries(s),
    calls: [],
  });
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
console.log(`${counts.length} games: ${mean(counts)} a game (${spread(counts)})`);
console.log(`  the 1st half: ${mean(firsts)} (${spread(firsts)}), and one at ${asked} of ${halves} half-times`);
console.log(`  minutes between two: middle ${at(waits, 0.5).toFixed(0)}, one in ten over ${at(waits, 0.9).toFixed(0)}, longest ${at(waits, 1).toFixed(0)}`);
console.log(`  by kind: ${Object.entries(kinds).sort((a, b) => b[1] - a[1]).map(([k, x]) => `${k} ${x}`).join(", ")}`);
console.log(`  asked again, at the same number or another, while the first was still open: ${again}`);
