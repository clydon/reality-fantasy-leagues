// Turns ESPN's league-wide player stats (the "by athlete" statistics), a few players' game logs, a game summary's team stats and a
// show season's cast stats (GET /api/seasons/<id>/stats) into one `window.STATS = {...}` file for a standalone mock: a pick sheet
// whose stats view sorts any stat (docs/design-round/casual-r1b-spec.md). Reusable for any round that needs real leaderboards.
//
// The inputs, fetched once into the snapshot folder (public ESPN data; the show's from the local app as a test user):
//   <dir>/byathlete/nfl-offense*.json   site.web.api.espn.com/apis/common/v3/sports/football/nfl/statistics/byathlete
//                                       ?category=offense&season=2026&seasontype=2&isqualified=false&limit=400&page=N
//   <dir>/byathlete/mlb-batting-all.json  the same for baseball/mlb, category=batting, limit=1000
//   <dir>/byathlete/nba-all.json         the same for basketball/nba, no category (general, offensive, defensive), season=2027
//   <dir>/byathlete/gamelog/<id>.json   .../football/nfl/athletes/<id>/gamelog?season=2026
//   <dir>/football-nfl/summary-next.raw.json  (data-snapshot.js) for both teams' season stats
//   <dir>/show-stats-<season>.json      the app's season stats for a show (a test season: ZT Survivor 51)
// Run:   node scripts/dev-test/mock-stats-data.js --snapshot=.ui-atlas/data-snapshot/2026-11-27 --out=.impeccable/mocks/casual-r1b/stats.js
const fs = require("fs");
const path = require("path");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const SNAP = path.resolve(opt("snapshot", ""));
const OUT = path.resolve(opt("out", ".impeccable/mocks/casual-r1b/stats.js"));
const rd = (...p) => { const f = path.join(SNAP, ...p); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : null; };
const num = (v) => { const n = Number(String(v ?? "").replace(/,/g, "")); return Number.isFinite(n) ? n : null; };

// One page of by-athlete answers to compact rows: { id, n, s, t, p, img, [cat]: { [stat]: value } } for the stats asked.
function athletes(pages, want) {
  const out = [];
  for (const d of pages.filter(Boolean)) {
    const names = Object.fromEntries(d.categories.map((c) => [c.name, c.names]));
    for (const x of d.athletes) {
      const a = x.athlete;
      const row = { id: a.id, n: a.displayName, s: a.shortName, t: a.teamId, ta: a.teamShortName, p: a.position?.abbreviation, img: a.headshot?.href ?? null };
      for (const c of x.categories) {
        if (!want[c.name]) continue;
        const o = {};
        for (const k of want[c.name]) { const i = names[c.name].indexOf(k); if (i >= 0) o[k] = num(c.totals[i]); }
        row[c.name] = o;
      }
      out.push(row);
    }
  }
  return out;
}

const nfl = athletes([rd("byathlete", "nfl-offense.json"), rd("byathlete", "nfl-offense-2.json")], {
  general: ["gamesPlayed"],
  passing: ["completions", "passingAttempts", "completionPct", "passingYards", "passingYardsPerGame", "passingTouchdowns", "interceptions", "QBRating"],
  rushing: ["rushingAttempts", "rushingYards", "rushingYardsPerGame", "yardsPerRushAttempt", "rushingTouchdowns", "longRushing"],
  receiving: ["receptions", "receivingTargets", "receivingYards", "receivingYardsPerGame", "receivingTouchdowns", "longReception"],
  scoring: ["totalTouchdowns", "totalPoints"],
});
const mlb = athletes([rd("byathlete", "mlb-batting-all.json")], {
  batting: ["gamesPlayed", "atBats", "runs", "hits", "avg", "homeRuns", "RBIs", "walks", "strikeouts", "stolenBases", "onBasePct"],
});

const nba = athletes([rd("byathlete", "nba-all.json")], {
  general: ["gamesPlayed", "avgMinutes", "avgRebounds", "doubleDouble"],
  offensive: ["avgPoints", "fieldGoalPct", "avgThreePointFieldGoalsMade", "threePointFieldGoalPct", "avgAssists", "avgTurnovers"],
  defensive: ["avgSteals", "avgBlocks"],
});

// Game logs: the regular season's games, newest first, each with its opponent and the stats named in the log.
const logs = {};
const gl = path.join(SNAP, "byathlete", "gamelog");
if (fs.existsSync(gl)) for (const f of fs.readdirSync(gl)) {
  const d = JSON.parse(fs.readFileSync(path.join(gl, f), "utf8"));
  const st = d.seasonTypes?.find((s) => /Regular/.test(s.displayName)) ?? d.seasonTypes?.[0];
  const games = (st?.categories ?? []).flatMap((c) => c.events ?? []).map((e) => {
    const ev = d.events[e.eventId];
    return { id: e.eventId, opp: ev?.opponent?.abbreviation, at: ev?.atVs, date: ev?.gameDate, week: ev?.week, ...Object.fromEntries(d.names.map((k, i) => [k, num(e.stats[i])])) };
  });
  logs[f.replace(".json", "")] = games;
}

// Both teams' season stats, from the next game's summary.
const sum = rd("football-nfl", "summary-next.raw.json");
const teamStats = Object.fromEntries((sum?.boxscore?.teams ?? []).map((t) => [t.team.id, (t.statistics ?? []).map((s) => ({ label: s.label, value: s.displayValue }))]));

// A show's season stats (the app's own answer), for the show's version of the sheet.
const showFile = fs.readdirSync(SNAP).find((f) => f.startsWith("show-stats-"));
const show = showFile ? rd(showFile) : null;

const data = { made: new Date().toISOString(), nfl, mlb, nba, logs, teamStats, show };
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, `// Made by scripts/dev-test/mock-stats-data.js from ${path.basename(SNAP)}: real ESPN stats and a test show season, local only.\nwindow.STATS = ${JSON.stringify(data)};\n`);
console.log(`wrote ${OUT} (${Math.round(fs.statSync(OUT).size / 1024)} KB): nfl ${nfl.length} players, mlb ${mlb.length} hitters, ${Object.keys(logs).length} game logs, team stats ${Object.keys(teamStats).length}, show ${show ? show.cast.length + " cast" : "none"}`);
