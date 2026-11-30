// How close the live view's estimated NFL clock (src/lib/sports/nfl-clock.ts) gets, on finished games' full ESPN summaries: for
// each event in a quarter, the clock estimated from the event before it (as a live view would run it) against the clock ESPN
// gives that event. The error is what a viewer would see the clock jump by when the event lands. Prints the share within 3, 5 and
// 10 seconds and the spread; --worst lists the biggest misses (to tune clockStopsAfter's rules). No app server, no database.
//
//   node scripts/dev-test/nfl-clock-eval.js --events=401873087,401873088 [--worst]   (asks ESPN, kept in the temp folder)
//   node scripts/dev-test/nfl-clock-eval.js --dir=<folder of summary .json files> [--worst]
//   node scripts/dev-test/nfl-clock-eval.js --week=2026-11-29                          (every NFL game final that day)
//
// Not the live signal: ESPN's clock standing still across answers (stillSince) isn't in a summary, so live is better than this.
const fs = require("fs");
const os = require("os");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const { estimateNflClock, nflSeconds } = jiti("../../src/lib/sports/nfl-clock.ts");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const ESPN = "https://site.api.espn.com/apis/site/v2/sports/football/nfl";
const UA = { "User-Agent": "GameYourShow/1.0" };
const cache = path.join(os.tmpdir(), "nfl-clock-eval");
fs.mkdirSync(cache, { recursive: true });

async function summaries() {
  if (arg("dir")) return fs.readdirSync(arg("dir")).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(fs.readFileSync(path.join(arg("dir"), f))));
  let ids = (arg("events") || "").split(",").filter(Boolean);
  if (arg("week")) {
    const day = arg("week").replace(/-/g, "");
    const board = await fetch(`${ESPN}/scoreboard?dates=${day}`, { headers: UA }).then((r) => r.json());
    ids = (board.events ?? []).filter((e) => e.status?.type?.completed).map((e) => String(e.id));
  }
  const out = [];
  for (const id of ids) {
    const file = path.join(cache, `${id}.json`);
    if (!fs.existsSync(file)) fs.writeFileSync(file, await fetch(`${ESPN}/summary?event=${id}`, { headers: UA }).then((r) => r.text()));
    out.push(JSON.parse(fs.readFileSync(file, "utf8")));
  }
  return out;
}

(async () => {
  const games = await summaries();
  const rows = [];
  for (const j of games) {
    const plays = [...(j.drives?.previous ?? []), ...(j.drives?.current ? [j.drives.current] : [])].flatMap((d) => d.plays ?? []);
    for (let i = 0; i + 1 < plays.length; i++) {
      const [a, b] = [plays[i], plays[i + 1]];
      const q = a.period?.number;
      if (q !== b.period?.number || q > 4) continue;
      const [c1, c2] = [nflSeconds(a.clock?.displayValue), nflSeconds(b.clock?.displayValue)];
      const [t1, t2] = [Date.parse(a.wallclock), Date.parse(b.wallclock)];
      if (c1 == null || c2 == null || !(t2 > t1)) continue;
      const est = estimateNflClock({ clock: c1, at: t1, play: { text: a.text ?? "", clock: c1, at: t1 }, quarter: q }, t2);
      rows.push({ err: est - c2, gap: (t2 - t1) / 1000, text: (a.text ?? "").slice(0, 60) });
    }
  }
  if (!rows.length) return console.log("No plays to measure.");
  const e = rows.map((r) => Math.abs(r.err)).sort((x, y) => x - y);
  const at = (p) => e[Math.floor((e.length - 1) * p)].toFixed(1);
  const within = (s) => Math.round((100 * e.filter((x) => x <= s).length) / e.length);
  console.log(`${games.length} games, ${rows.length} events: within 3 s ${within(3)}%, 5 s ${within(5)}%, 10 s ${within(10)}% · error p50 ${at(0.5)} s, p75 ${at(0.75)} s, p90 ${at(0.9)} s, p99 ${at(0.99)} s`);
  if (args.includes("--worst")) for (const r of rows.sort((x, y) => Math.abs(y.err) - Math.abs(x.err)).slice(0, 15)) console.log(`${r.err.toFixed(0).padStart(4)} s  (${r.gap.toFixed(0)} s later)  ${r.text}`);
})();
