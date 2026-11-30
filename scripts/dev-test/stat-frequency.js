// How often each thing happens in a real game, per sport: every stat the sport's reader takes from ESPN's box score
// (src/lib/sports/<sport>.ts: the game's state from its plays and final box, summed over both teams) and every kind of play in ESPN's play-by-play (its type, as ESPN names it:
// "Penalty", "Timeout", "Technical Foul"), over a sample of finished games. For ordering what a game can count by how likely it
// is (Make a game's "What counts": docs/design-round/make-a-game-journey.md) and for "about 4 a game" hints. Real ESPN, no app
// server, no database.
//
//   node scripts/dev-test/stat-frequency.js --league=football/nfl [--from=20261126 --to=20261130] [--max=16] [--json=<file>]
//   --league   football/nfl, baseball/mlb, basketball/nba, hockey/nhl (any league the app's sports read)
//   --from/--to  the scoreboard days to take finished games from (YYYYMMDD; default the last 4 days)
//   --max      at most this many games (default 16)
//   --json     also write the tallies as JSON (per stat: per game, share of games with one, players a game with one, live)
//   --table    also put this league's counts in src/lib/sports/stat-frequency.json (the table Make a game's All stats reads: per
//              stat a game, the share of games with one, live; and the game's points a game), the other leagues' kept
// "live": the share of a stat's final total the plays carry as they happen (before the final box score's correction), so a game
// decided mid-game can count it: 100% is live; a stat flagged final-only (a pitcher's win, a save) or one only the final box
// fills is under it, and can count only in a game decided at the final.
//
// Reusable: any league, any dates. One-off safe: it only reads ESPN.
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const { sportOf } = jiti("../../src/lib/sports/index.ts");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const LEAGUE = arg("league", "football/nfl");
const MAX = Number(arg("max", "16"));
const ymd = (d) => d.toISOString().slice(0, 10).replace(/-/g, "");
const TO = arg("to", ymd(new Date()));
const FROM = arg("from", ymd(new Date(Date.now() - 4 * 86_400_000)));
const ESPN = `https://site.api.espn.com/apis/site/v2/sports/${LEAGUE}`;

const days = () => {
  const out = [];
  const d = new Date(`${FROM.slice(0, 4)}-${FROM.slice(4, 6)}-${FROM.slice(6)}T12:00:00Z`);
  const end = new Date(`${TO.slice(0, 4)}-${TO.slice(4, 6)}-${TO.slice(6)}T12:00:00Z`);
  for (; d <= end; d.setUTCDate(d.getUTCDate() + 1)) out.push(ymd(d));
  return out;
};
const get = (u) => fetch(u).then((r) => (r.ok ? r.json() : null)).catch(() => null);
/** Every play in a summary: football's by drive, the rest in one list. */
const playsOf = (s) => (s.drives ? [...(s.drives.previous ?? []), ...(s.drives.current ? [s.drives.current] : [])].flatMap((d) => d.plays ?? []) : s.plays ?? []);

(async () => {
  const sport = sportOf(LEAGUE);
  if (!sport) throw new Error(`No sport reads ${LEAGUE}`);
  const ids = [];
  for (const d of days()) {
    const j = await get(`${ESPN}/scoreboard?dates=${d}&limit=100`);
    for (const e of j?.events ?? []) if (e.status?.type?.completed && !ids.includes(e.id)) ids.push(e.id);
    if (ids.length >= MAX) break;
  }
  const games = ids.slice(0, MAX);
  if (!games.length) return console.log(`No finished ${LEAGUE} games ${FROM}-${TO}.`);
  const stat = new Map(); // key -> { total, games, players }
  const play = new Map(); // type -> { total, games }
  let points = 0; // both sides' final scores, added up over the games
  for (const id of games) {
    const s = await get(`${ESPN}/summary?event=${id}`);
    if (!s) continue;
    points += (s.header?.competitions?.[0]?.competitors ?? []).reduce((n, c) => n + (Number(c.score) || 0), 0);
    // The game's whole state (its plays, then the final box score's correction), each person's derived stats worked out.
    const lines = sport.stateAt(s).lines ?? {};
    // The same from the plays alone (the final box score's correction left out): what a live game has as it goes.
    const liveLines = sport.reduce(sport.timeline(s).filter((pl) => !pl.final)).lines ?? {};
    const liveSums = {};
    for (const raw of Object.values(liveLines)) {
      const st = { ...raw };
      for (const def of sport.stats) if (def.kind === "derived" && def.of && st[def.key] == null) st[def.key] = def.of(raw) ?? 0;
      for (const [k, v] of Object.entries(st)) if (typeof v === "number") liveSums[k] = (liveSums[k] ?? 0) + v;
    }
    const sums = {};
    const withOne = {};
    for (const raw of Object.values(lines)) {
      const st = { ...raw };
      for (const def of sport.stats) if (def.kind === "derived" && def.of && st[def.key] == null) st[def.key] = def.of(raw) ?? 0;
      for (const [k, v] of Object.entries(st)) {
        if (typeof v !== "number") continue;
        sums[k] = (sums[k] ?? 0) + v;
        if (v > 0) withOne[k] = (withOne[k] ?? 0) + 1;
      }
    }
    for (const def of sport.stats) {
      if (def.kind === "rate") continue;
      const t = stat.get(def.key) ?? { total: 0, games: 0, players: 0, live: 0 };
      t.total += sums[def.key] ?? 0;
      t.live += def.known === "final" ? 0 : Math.min(Math.max(liveSums[def.key] ?? 0, 0), Math.max(sums[def.key] ?? 0, 0));
      t.games += (sums[def.key] ?? 0) > 0 ? 1 : 0;
      t.players += withOne[def.key] ?? 0;
      stat.set(def.key, t);
    }
    const kinds = {};
    for (const p of playsOf(s)) {
      const k = p.type?.text;
      if (k) kinds[k] = (kinds[k] ?? 0) + 1;
    }
    for (const [k, n] of Object.entries(kinds)) {
      const t = play.get(k) ?? { total: 0, games: 0 };
      t.total += n;
      t.games += 1;
      play.set(k, t);
    }
  }
  const N = games.length;
  const f1 = (x) => (x >= 10 ? x.toFixed(0) : x.toFixed(1));
  console.log(`${LEAGUE}: ${N} finished games, ${FROM}-${TO}\n\nBox score stats, most a game first (both teams):`);
  const rows = sport.stats
    .filter((d) => d.kind !== "rate" && stat.has(d.key))
    .map((d) => ({ key: d.key, label: d.label, group: d.group, perGame: stat.get(d.key).total / N, games: stat.get(d.key).games / N, players: stat.get(d.key).players / N, live: d.known === "final" ? 0 : stat.get(d.key).total > 0 ? stat.get(d.key).live / stat.get(d.key).total : null }))
    .sort((a, b) => b.perGame - a.perGame);
  const lv = (x) => (x == null ? "   -" : `${String(Math.round(x * 100)).padStart(3)}%`);
  for (const r of rows) console.log(`  ${f1(r.perGame).padStart(6)} a game · in ${String(Math.round(r.games * 100)).padStart(3)}% · ${f1(r.players).padStart(4)} players · live ${lv(r.live)}  ${r.key.padEnd(9)} ${r.label} (${r.group})`);
  console.log("\nPlays by kind (ESPN's type), most a game first:");
  const prow = [...play.entries()].map(([k, t]) => ({ type: k, perGame: t.total / N, games: t.games / N })).sort((a, b) => b.perGame - a.perGame);
  for (const r of prow) console.log(`  ${f1(r.perGame).padStart(6)} a game · in ${String(Math.round(r.games * 100)).padStart(3)}%  ${r.type}`);
  const out = arg("json", "");
  if (out) fs.writeFileSync(out, JSON.stringify({ league: LEAGUE, from: FROM, to: TO, games: N, points: points / N, stats: rows, plays: prow }, null, 1));
  if (args.includes("--table")) {
    const file = path.join(__dirname, "..", "..", "src", "lib", "sports", "stat-frequency.json");
    const table = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
    const r2 = (x) => Math.round(x * 100) / 100;
    table[LEAGUE] = {
      games: N,
      from: FROM,
      to: TO,
      points: r2(points / N),
      // [a game, the share of games with one, live (null: none seen)]
      stats: Object.fromEntries(rows.map((r) => [r.key, [r2(r.perGame), r2(r.games), r.live == null ? null : r2(r.live)]])),
    };
    const sorted = Object.fromEntries(Object.keys(table).sort().map((k) => [k, table[k]]));
    fs.writeFileSync(file, JSON.stringify(sorted, null, 1) + "\n");
    console.log(`\n${LEAGUE}'s counts put in ${path.relative(process.cwd(), file)}`);
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
