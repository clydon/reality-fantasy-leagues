// Turns a data snapshot (data-snapshot.js's folder of ESPN answers) into one small `window.DATA = {...}` file a standalone mock can
// load, so a design round's mock shows real teams, records, schedules and lines without the app or a database. Round 1 of
// docs/PLAN-casual-first.md first (.impeccable/mocks/casual-r1/), reusable by any sports mock: pass another snapshot or team.
//
// What it keeps (compact keys, to stay small):
//   nfl.teams {id: {n, s, a, c}}, nfl.standings {parents, groups: [{name, parent, rows: [{t, rec, w, l, tie, streak, seed, clinch, diff}]}]},
//   nfl.weeks [{label, detail, from, to}], nfl.events (the scoreboard's week: home/away, scores, records, line, channel, chance from
//   the closing moneylines, ESPN's predictor where the summary has it, live clock and situation when a game is on),
//   nfl.team {id, games: [{at, week, opp, home, us, them, win, state}]} (the snapshot's --team), nfl.wp (a live or final game's win
//   probability per play, when the snapshot holds one);
//   mlb.teams, mlb.season / mlb.past (the team's schedule, this season's and last: at, opp, home, us, them, win, tbd), mlb.series /
//   mlb.pastSeries, mlb.day (one day's league games), mlb.standings.
// A time ESPN hasn't set comes at 04:00Z (midnight Eastern) with timeValid false; it's kept as tbd (BACKLOG 265).
//
// Needs: a snapshot folder (node scripts/dev-test/data-snapshot.js). Touches nothing else.
// Run:   node scripts/dev-test/mock-sports-data.js --snapshot=.ui-atlas/data-snapshot/2026-11-27 [--live=.ui-atlas/data-snapshot/2026-11-27-live]
//          --out=.impeccable/mocks/casual-r1/data.js
const fs = require("fs");
const path = require("path");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const SNAP = path.resolve(opt("snapshot", ""));
const LIVE = opt("live", null) && path.resolve(opt("live"));
const OUT = path.resolve(opt("out", ".impeccable/mocks/casual-r1/data.js"));
if (!fs.existsSync(SNAP)) throw new Error(`no snapshot at ${SNAP}: pass --snapshot=<data-snapshot.js's folder>`);

const read = (dir, league, name) => {
  const f = path.join(dir, league, name);
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : null;
};

function teams(dir, league) {
  const t = read(dir, league, "teams.read.json");
  // Each team's alternate colour from ESPN's raw list (the reader keeps only the main one): a line in a team's colour on the dark
  // ground uses it where the main colour is too dark to see (the Steelers' black: their gold).
  const raw = read(dir, league, "teams.raw.json");
  const alt = Object.fromEntries((raw?.sports?.[0]?.leagues?.[0]?.teams ?? []).map((x) => [x.team.id, x.team.alternateColor ?? null]));
  return Object.fromEntries((t?.teams ?? []).map((x) => [x.id, { n: x.name, s: x.also?.[0] ?? x.name, a: x.abbreviation, c: x.color, alt: alt[x.id] ?? null }]));
}

function standings(dir, league) {
  const s = read(dir, league, "standings.read.json");
  if (!s) return null;
  return {
    parents: s.parents.map((p) => ({ id: p.id, short: p.short, name: p.name })),
    groups: s.groups.map((g) => ({
      name: g.name,
      parent: g.parent,
      rows: g.entries.map((e) => ({
        t: e.team,
        rec: e.record,
        w: e.wins,
        l: e.losses,
        pct: e.stats?.pct,
        streak: e.stats?.streak,
        diff: e.stats?.diff,
        gb: e.stats?.gb,
        seed: e.seed,
        clinch: e.clinch,
      })),
    })),
  };
}

// The closing moneyline as a chance (the vig taken out by scaling both sides to 100).
function chanceOf(raw, id) {
  const ev = raw?.events?.find((e) => e.id === id);
  const ml = ev?.competitions?.[0]?.odds?.[0]?.moneyline;
  const p = (o) => {
    const n = Number(String(o ?? "").replace("+", ""));
    if (!n) return null;
    return n < 0 ? -n / (-n + 100) : 100 / (n + 100);
  };
  const h = p(ml?.home?.close?.odds ?? ml?.home?.open?.odds);
  const a = p(ml?.away?.close?.odds ?? ml?.away?.open?.odds);
  if (h == null || a == null) return null;
  return { home: Math.round((100 * h) / (h + a)), away: Math.round((100 * a) / (h + a)), from: "line" };
}

function situationOf(raw, id) {
  const comp = raw?.events?.find((e) => e.id === id)?.competitions?.[0];
  const st = comp?.status;
  const sit = comp?.situation;
  if (!st) return null;
  return {
    clock: st.displayClock,
    period: st.period,
    detail: st.type?.shortDetail ?? st.type?.detail,
    down: sit?.shortDownDistanceText ?? sit?.downDistanceText ?? null,
    poss: sit?.possession ?? null,
    // Field position (football): yardLine is 0-100 from the home side's goal line in ESPN's answers; possessionText "DEN 34".
    yardLine: sit?.yardLine ?? null,
    possText: sit?.possessionText ?? null,
    distance: sit?.distance ?? null,
    redZone: sit?.isRedZone ?? null,
    lastPlay: sit?.lastPlay?.text ?? null,
  };
}

function side(c) {
  return { id: c.team.id, score: c.score == null ? null : Number(c.score), rec: c.record, win: c.winner };
}

function events(dir, league) {
  const sb = read(dir, league, "scoreboard.read.json");
  const raw = read(dir, league, "scoreboard-1.raw.json");
  const sum = read(dir, league, "summary-next.raw.json");
  return (sb?.events ?? []).map((e) => {
    const home = e.competitors.find((c) => c.home);
    const away = e.competitors.find((c) => !c.home);
    let chance = chanceOf(raw, e.id);
    const pr = sum?.predictor;
    if (pr && (pr.homeTeam?.id === home.team.id || pr.awayTeam?.id === home.team.id) && sum?.header?.id === e.id) {
      chance = { home: Math.round(Number(pr.homeTeam.gameProjection)), away: Math.round(Number(pr.awayTeam.gameProjection)), from: "espn" };
    }
    return {
      id: e.id,
      at: e.at,
      state: e.state,
      final: e.final,
      home: side(home),
      away: side(away),
      line: e.odds?.details ?? null,
      ou: e.odds?.overUnder ?? null,
      net: e.networks?.[0] ?? null,
      chance,
      live: e.state === "in" ? situationOf(raw, e.id) : null,
    };
  });
}

function weekOf(weeks, at) {
  const t = Date.parse(at);
  const w = weeks.find((x) => t >= Date.parse(x.from) && t <= Date.parse(x.to));
  return w ? w.label : null;
}

function teamGames(list, teamId, weeks) {
  return (list ?? []).map((e) => {
    const us = e.competitors.find((c) => c.team.id === teamId);
    const them = e.competitors.find((c) => c.team.id !== teamId);
    return {
      id: e.id,
      at: e.at,
      tbd: new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(e.at)) === "00:00",
      week: weeks ? weekOf(weeks, e.at) : null,
      opp: them?.team.id,
      home: !!us?.home,
      us: us?.score == null ? null : Number(us.score),
      them: them?.score == null ? null : Number(them.score),
      win: us?.winner ?? null,
      state: e.state,
      stage: e.stage,
      called: e.called ?? null,
    };
  });
}

// A finished or live game's win probability per play: [{p: home's chance 0-1, q: period}] (ESPN's summary).
function winProb(dir, league) {
  for (const name of ["summary-live.raw.json", "summary-next.raw.json", "summary-final.raw.json"]) {
    const s = read(dir, league, name);
    const wp = s?.winprobability;
    if (!wp?.length) continue;
    const plays = new Map((s.drives?.previous ?? []).flatMap((d) => d.plays ?? []).map((p) => [p.id, p]));
    const comps = s.header?.competitions?.[0]?.competitors ?? [];
    const home = comps.find((c) => c.homeAway === "home")?.team?.id;
    const away = comps.find((c) => c.homeAway === "away")?.team?.id;
    return {
      game: s.header?.id,
      home,
      away,
      points: wp.map((w) => ({ p: Math.round(w.homeWinPercentage * 1000) / 1000, q: plays.get(w.playId)?.period?.number ?? null })),
      from: name,
    };
  }
  return null;
}

function nfl(dir) {
  const L = "football-nfl";
  const sb = read(dir, L, "scoreboard.read.json");
  const weeks = (sb?.calendar?.weeks ?? []).filter((w) => w.type >= 2).map((w) => ({ label: w.label, detail: w.detail, from: w.from, to: w.to }));
  const sched = read(dir, L, "schedule.read.json");
  const teamId = sched?.[0]?.competitors?.find((c) => sched.every((e) => e.competitors.some((x) => x.team.id === c.team.id)))?.team.id;
  return {
    teams: teams(dir, L),
    standings: standings(dir, L),
    weeks,
    events: events(dir, L),
    team: teamId ? { id: teamId, games: teamGames(sched, teamId, weeks) } : null,
    wp: winProb(dir, L),
  };
}

function mlb(dir) {
  const L = "baseball-mlb";
  const sched = read(dir, L, "schedule.read.json");
  const past = read(dir, L, "schedule-2026.read.json");
  const teamId = sched?.[0]?.competitors?.find((c) => sched.every((e) => e.competitors.some((x) => x.team.id === c.team.id)))?.team.id;
  const compact = (list) => (list ?? []).map((e) => ({
    id: e.id,
    at: e.at,
    tbd: new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(e.at)) === "00:00",
    home: side(e.competitors.find((c) => c.home)),
    away: side(e.competitors.find((c) => !c.home)),
    net: e.networks?.[0] ?? null,
  }));
  return {
    teams: teams(dir, L),
    teamId,
    season: teamGames(sched, teamId),
    past: teamGames(past, teamId),
    series: (read(dir, L, "series.read.json") ?? []).map((e) => e.id),
    pastSeries: (read(dir, L, "series-2026.read.json") ?? []).map((e) => e.id),
    day: compact(read(dir, L, "day.read.json")),
    standings: standings(dir, L),
  };
}

const data = { made: new Date().toISOString(), snapshot: path.basename(SNAP), nfl: nfl(SNAP), mlb: mlb(SNAP) };
if (LIVE && fs.existsSync(LIVE)) {
  const live = nfl(LIVE);
  data.nflLive = { events: live.events, wp: live.wp, standings: live.standings, snapshot: path.basename(LIVE) };
}
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, `// Made by scripts/dev-test/mock-sports-data.js from ${path.basename(SNAP)}${LIVE ? " + " + path.basename(LIVE) : ""}: real ESPN data, local only.\nwindow.DATA = ${JSON.stringify(data)};\n`);
const kb = Math.round(fs.statSync(OUT).size / 1024);
console.log(`wrote ${OUT} (${kb} KB): nfl ${Object.keys(data.nfl.teams).length} teams, ${data.nfl.events.length} games this week, team ${data.nfl.team?.id} ${data.nfl.team?.games.length} games, wp ${data.nfl.wp?.points.length ?? 0} plays; mlb team ${data.mlb.teamId} ${data.mlb.season.length}+${data.mlb.past.length} games${data.nflLive ? `; live ${data.nflLive.events.filter((e) => e.state === "in").length} on` : ""}`);
