// Dev-only: how likely each answer to a mid-game call is (src/lib/sports/call-odds.ts): fits it on a season's recorded games and checks
// it against games it never saw; and how often each number the picker asks about goes over its line (call-prompt.ts). The drives: each one asked about twice, as it's about to begin and halfway through the drive before
// it, graded as the app settles a call (final.ts partGame). The 2nd half: who won it, by the game's line. No server, no database.
//
//   node scripts/dev-test/call-odds.js --season=<dir of <event>.json.gz summaries> --lines=<file> --get-lines
//        each game's line, read from ESPN once: { event: { spread, total } }, the spread the home side's as the book has it (-3.5: by 3.5)
//   node scripts/dev-test/call-odds.js --season=<dir> --lines=<file> [--cross] [--fit]
//        --cross: the season against itself, each fifth from the other four; --fit: writes src/lib/sports/call-odds.json
//        (the 2025 season: C:\Users\conor\rfl-tapes\sports\football-nfl-2025\summaries)
//   node scripts/dev-test/call-odds.js --season=<dir> --lines=<file> --projections=<dir of Sleeper's <week>.json> --numbers [--fit]
//        every number the game button would deal in the season's games, asked at each drive's end and every 4 minutes: how often it went
//        over its line, by what and which part (call-prompt.ts MIDDLE is set to make each half); --fit: writes how both teams' points
//        lean by the number. Sleeper's: https://api.sleeper.app/projections/nfl/2025/<week>?season_type=regular&position[]=QB (RB, WR, TE).
//        With --check=<dir> in place of --season and --lines: those games
//   node scripts/dev-test/call-odds.js --check=<dir of <event>.json summaries, their own lines in them>
//        of the answers said about 30% likely, how many happened (call-prompts-replay.js --keep=<dir> saves such games)
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const ROOT = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src"), "@db": path.join(ROOT, "db") } });
const { sportOf } = jiti("../../src/lib/sports/index.ts");
const { nextDrive } = jiti("../../src/lib/sports/make-game.ts");
const { storedGame, partGame, keptPlays } = jiti("../../src/lib/sports/final.ts");
const O = jiti("../../src/lib/sports/call-odds.ts");
const { bestCalls } = jiti("../../src/lib/sports/call-prompt.ts");
const { playersOf } = jiti("../../src/lib/sports/projections.ts");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const has = (k) => args.includes(`--${k}`);
const OUT = path.join(ROOT, "src", "lib", "sports", "call-odds.json");
const sport = sportOf("football/nfl");

const readGames = (dir) =>
  fs
    .readdirSync(dir)
    .filter((f) => /^\d+\.json(\.gz)?$/.test(f))
    .map((f) => {
      const raw = fs.readFileSync(path.join(dir, f));
      return { event: f.split(".")[0], s: JSON.parse(f.endsWith(".gz") ? zlib.gunzipSync(raw) : raw) };
    });

async function getLines(dir, file) {
  const ids = fs.readdirSync(dir).map((f) => f.split(".")[0]);
  const out = {};
  for (let i = 0; i < ids.length; i += 6)
    await Promise.all(
      ids.slice(i, i + 6).map(async (e) => {
        const r = await fetch(`https://sports.core.api.espn.com/v2/sports/football/leagues/nfl/events/${e}/competitions/${e}/odds?limit=5`);
        const o = ((await r.json()).items ?? []).find((x) => x.spread != null && x.overUnder != null && !/live/i.test(x.provider?.name ?? ""));
        if (o) out[e] = { spread: o.spread, total: o.overUnder };
      })
    );
  fs.writeFileSync(file, JSON.stringify(out));
  console.log(`${Object.keys(out).length} of ${ids.length} games' lines`);
}

/** A game's drives as they'd be asked about, and its 2nd half. */
function rowsOf({ event, s }, lines) {
  const plays = sport.timeline(s).filter((p) => !p.final);
  const sides = s.header.competitions[0].competitors.map((c) => ({ id: String(c.team.id), home: c.homeAway === "home" })).sort((a, b) => Number(a.home) - Number(b.home));
  const home = sides[1].id;
  const l = lines?.[event] ?? (s.pickcenter?.[0] ? { spread: s.pickcenter[0].spread, total: s.pickcenter[0].overUnder } : null);
  const line = { homeBy: l?.spread != null ? -l.spread : null, total: l?.total ?? null };
  const g = { ...storedGame(sport, s), plays: keptPlays(plays) };
  // Each next drive: every play it could have been asked at, in order.
  const by = new Map();
  plays.forEach((p, i) => {
    if (p.period > 4 || !p.unit) return;
    const next = plays.slice(i + 1).find((x) => x.unit && x.unit !== p.unit);
    if (next) by.set(next.unit, [...(by.get(next.unit) ?? []), i]);
  });
  const drives = [];
  for (const at of by.values())
    for (const i of new Set([at[at.length - 1], at[Math.floor((at.length - 1) / 2)]])) {
      const seen = plays.slice(0, i + 1);
      const team = nextDrive(seen, sides);
      const after = keptPlays(seen).at(-1)?.id;
      if (!team || !after) continue;
      const w = partGame(g, { from: { kind: "next-unit", after }, to: { kind: "unit" } });
      const y = O.ENDS.indexOf(w?.game.call);
      if (y >= 0) drives.push({ x: O.driveFeatures(seen, team.id, home, line), y, event });
    }
  const h2 = partGame(g, { from: { kind: "period", period: 3 }, to: { kind: "end" } });
  const [a, h] = sides.map((x) => h2.game.sides.find((y) => y.id === x.id).score);
  return { drives, half: { event, by: line.homeBy, up: h - a } };
}

/** Multinomial logistic, the last answer the one the others are measured from, a light pull to nothing (`ridge`). */
function fitDrives(rows, ridge = 2) {
  const n = rows[0].x.length;
  const W = [0, 1, 2].map(() => new Array(n).fill(0));
  const V = W.map((w) => w.map(() => 0));
  for (let step = 0; step < 1500; step++) {
    const G = W.map((w) => w.map((a, j) => (j ? ridge * a : 0)));
    for (const r of rows) {
      const p = O.driveChances(r.x, W);
      for (let k = 0; k < 3; k++) for (let j = 0; j < n; j++) G[k][j] += (p[k] - (r.y === k ? 1 : 0)) * r.x[j];
    }
    for (let k = 0; k < 3; k++) for (let j = 0; j < n; j++) W[k][j] += V[k][j] = 0.95 * V[k][j] - (0.15 * G[k][j]) / rows.length;
  }
  return W.map((w) => w.map((a) => Number(a.toFixed(3))));
}
function fitHalf(rows) {
  let [home, by] = [0, 0];
  const use = rows.filter((r) => r.by != null && r.up !== 0);
  for (let step = 0; step < 20000; step++) {
    let [g0, g1] = [0, 0];
    for (const r of use) {
      const e = 1 / (1 + Math.exp(-(home + by * r.by))) - (r.up > 0 ? 1 : 0);
      g0 += e;
      g1 += e * r.by;
    }
    home -= (0.05 * g0) / use.length;
    by -= (0.01 * g1) / use.length;
  }
  return { home: Number(home.toFixed(3)), by: Number(by.toFixed(4)) };
}

/** "Of what was said about 30% likely, how much happened." */
function table(title, said) {
  const bands = [[3, 10], [10, 20], [20, 30], [30, 40], [40, 50], [50, 60], [60, 96]];
  console.log(`\n${title}\n  said        answers   said, on average   happened`);
  for (const [a, b] of bands) {
    const here = said.filter((x) => x.pc >= a && x.pc < b);
    if (!here.length) continue;
    const avg = here.reduce((n, x) => n + x.pc, 0) / here.length;
    const got = (100 * here.filter((x) => x.hit).length) / here.length;
    console.log(`  ${`${a} to ${b - 1}%`.padEnd(12)}${String(here.length).padEnd(10)}${`${avg.toFixed(0)}%`.padEnd(19)}${got.toFixed(0)}%`);
  }
}
const driveSaid = (rows, fit) => rows.flatMap((r) => O.percents(O.driveChances(r.x, fit)).map((pc, k) => ({ pc, hit: r.y === k, k })));
const halfSaid = (rows, fit) => rows.filter((r) => r.by != null && r.up !== 0).flatMap((r) => { const o = O.halfOdds("a", "h", { homeBy: r.by, total: null }, fit); return [{ pc: o.a, hit: r.up < 0 }, { pc: o.h, hit: r.up > 0 }]; });
const loss = (rows, fit) => rows.reduce((n, r) => n - Math.log(O.driveChances(r.x, fit)[r.y]), 0) / rows.length;
const shares = (rows) => O.ENDS.map((_, k) => rows.filter((r) => r.y === k).length / rows.length);
const flat = (rows, s) => rows.reduce((n, r) => n - Math.log(s[r.y]), 0) / rows.length;
const said4 = (s) => O.ENDS.map((k, i) => `${k} ${(100 * s[i]).toFixed(0)}%`).join(", ");

/** Every number the button would deal in a game, with what it came to. */
function numbersOf({ event, s }, lines, rows) {
  const plays = sport.timeline(s).filter((p) => !p.final);
  const g = { ...storedGame(sport, s), plays: keptPlays(plays) };
  const sides = s.header.competitions[0].competitors.map((c) => ({ id: String(c.team.id), short: c.team.displayName.split(" ").pop(), abbr: c.team.abbreviation, home: c.homeAway === "home" })).sort((a, b) => Number(a.home) - Number(b.home));
  const l = lines?.[event] ?? { spread: s.pickcenter?.[0]?.spread, total: s.pickcenter?.[0]?.overUnder };
  const o = { league: "football/nfl", sides, total: l.total ?? null, homeBy: l.spread != null ? -l.spread : null, projections: playersOf(rows, sides.map((x) => ({ id: x.id, abbreviation: x.abbr }))), people: Object.values(sport.readBox(s).people), injuries: [], calls: [] };
  const out = [];
  let last = -999;
  plays.forEach((p, i) => {
    const m = /^(\d+):(\d+)/.exec(p.clock ?? "");
    const at = Date.parse(p.at ?? "");
    if (!m || p.period > 4 || !Number.isFinite(at)) return;
    const gone = p.period * 900 - (/^end/.test(p.kind) ? 0 : Number(m[1]) * 60 + Number(m[2]));
    if (!/^end/.test(p.kind) && plays[i + 1]?.unit === p.unit && gone - last < 240) return;
    last = gone;
    for (const x of bestCalls({ ...o, plays: plays.slice(0, i + 1) }, at + 10_000, [])) {
      if (x.make.kind !== "ou") continue;
      const w = partGame(g, x.make.part);
      if (!w.decided) continue;
      const v = x.kind === "points" ? w.game.sides.reduce((n, y) => n + y.score, 0) : (w.game.lines[x.person]?.[x.make.stat] ?? 0);
      out.push({ stat: x.make.stat, part: x.make.words.in, line: x.make.line, v });
    }
  });
  return out;
}
function overs(rows) {
  const by = (key) => {
    const b = new Map();
    for (const r of rows) b.set(key(r), [...(b.get(key(r)) ?? []), r]);
    for (const [k, v] of [...b].sort((x, y) => x[0].localeCompare(y[0], "en", { numeric: true })))
      console.log(`  ${k.padEnd(40)}${String(v.length).padEnd(7)}over ${Math.round((100 * v.filter((r) => r.v > r.line).length) / v.length)}%   line ${(v.reduce((n, r) => n + r.line, 0) / v.length).toFixed(1)}`);
  };
  by((r) => r.stat);
  console.log("");
  by((r) => `${r.stat} ${r.part.replace(/^from the .+ next drive/, "from the next drive")}`);
}

(async () => {
  const season = arg("season");
  if (has("numbers")) {
    const lines = season ? JSON.parse(fs.readFileSync(arg("lines"), "utf8")) : null;
    const weeks = new Map();
    const week = (w) => weeks.get(w) ?? weeks.set(w, JSON.parse(fs.readFileSync(path.join(arg("projections"), `${w}.json`), "utf8"))).get(w);
    const rows = readGames(season || arg("check")).filter((g) => g.s.header.season.type === 2).flatMap((g) => numbersOf(g, lines, week(g.s.header.week)));
    overs(rows);
    if (season && has("fit")) {
      // By the number itself, pulled to even where few asked it (a game's asks aren't many games).
      const points = {};
      for (let n = 7; n <= 26; n++) {
        const here = rows.filter((r) => r.stat === "score" && Math.floor(r.line) + 1 === n);
        const p = here.filter((r) => r.v > r.line).length / here.length;
        points[n] = Math.round(50 + (100 * p - 50) * (here.length / (here.length + 150)));
      }
      const was = JSON.parse(fs.readFileSync(OUT, "utf8"));
      fs.writeFileSync(OUT, `${JSON.stringify({ ...was, points })}\n`);
      console.log(JSON.stringify(points));
    }
    return;
  }
  if (has("get-lines")) return getLines(season, arg("lines"));
  let usual = null;
  if (season) {
    const lines = JSON.parse(fs.readFileSync(arg("lines"), "utf8"));
    const all = readGames(season).map((g) => rowsOf(g, lines));
    const drives = all.flatMap((x) => x.drives);
    const halves = all.map((x) => x.half);
    usual = shares(drives);
    console.log(`${all.length} games, ${drives.length} asks: ${said4(usual)}; ${halves.filter((h) => h.up === 0).length} 2nd halves level`);
    if (has("cross")) {
      const events = all.map((x) => x.half.event);
      const fold = (e) => events.indexOf(e) % 5;
      const [said, half] = [[], []];
      let [l, b] = [0, 0];
      for (let f = 0; f < 5; f++) {
        const [on, off] = [drives.filter((r) => fold(r.event) !== f), drives.filter((r) => fold(r.event) === f)];
        const W = fitDrives(on);
        said.push(...driveSaid(off, W));
        l += loss(off, W) / 5;
        b += flat(off, shares(on)) / 5;
        half.push(...halfSaid(halves.filter((r) => fold(r.event) === f), fitHalf(halves.filter((r) => fold(r.event) !== f))));
      }
      console.log(`log loss ${l.toFixed(4)}, against ${b.toFixed(4)} saying the season's shares every time`);
      table("How the next drive ends, each fifth of the season from the rest", said);
      O.ENDS.forEach((name, k) => table(name, said.filter((x) => x.k === k)));
      table("Who wins the 2nd half", half);
    }
    if (has("fit")) {
      const was = JSON.parse(fs.readFileSync(OUT, "utf8"));
      const fit = { ...was, from: `${all.length} games of the 2025 NFL season (scripts/dev-test/call-odds.js --fit)`, drive: fitDrives(drives), half: fitHalf(halves) };
      fs.writeFileSync(OUT, `${JSON.stringify(fit)}\n`);
      console.log(JSON.stringify(fit));
    }
  }
  const check = arg("check");
  if (check) {
    const fit = JSON.parse(fs.readFileSync(OUT, "utf8"));
    const all = readGames(check).map((g) => rowsOf(g, null));
    const drives = all.flatMap((x) => x.drives);
    console.log(`\n${all.length} games it never saw, ${drives.length} asks: ${said4(shares(drives))}; log loss ${loss(drives, fit.drive).toFixed(4)}${usual ? `, against ${flat(drives, usual).toFixed(4)} saying the season's shares every time` : ""}`);
    table("How the next drive ends", driveSaid(drives, fit.drive));
    table("Who wins the 2nd half", halfSaid(all.map((x) => x.half), fit.half));
  }
})();
