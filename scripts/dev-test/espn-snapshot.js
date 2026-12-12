// Dev-only: a real league's season recorded once from ESPN's public API, for tests that need real-size, real-looking sports data
// (the design round's sports checks: hundreds of athletes with real names, positions, teams and headshots, a real schedule, real
// box scores) without asking ESPN again. The file is in exactly fake-espn.js's start({ teams, leagues, events, calendars }) input,
// so any check can serve the recorded season through the stand-in, and the bench can read the same athletes
// (tools/gameplay-bench/explorer/sports-roster.cjs).
//
//   node scripts/dev-test/espn-snapshot.js record [--league=football/nfl] [--weeks=1-10] [--no-box]
//       teams (each with its roster: id, name, position as ESPN displays it and its abbreviation, headshot URL, jersey), the
//       season's calendar as the bare scoreboard gives it, every regular-season game (when, home, away, state, score), and each
//       finished game's box score (ESPN's tables: passing, rushing, receiving... with their labels and every athlete's row).
//       Sequential, a short pause between calls, the app's own User-Agent (no URL in it: espn.ts). About 200 calls for the NFL.
//   node scripts/dev-test/espn-snapshot.js record --season=2025 [--league=football/nfl] [--no-post] [--out=<file>]
//       a whole season that's over (E3's sports tape: scripts/dev-test/sports-tape.js): that season's calendar, every regular-season
//       and playoff game with its box score, and its players. ESPN keeps no past season's rosters (`roster?season=` answers none),
//       so each team's roster is everyone in its box scores that season (a player traded midway is on both: the tape serves him on
//       the team of his latest game as of its clock), each with the position and face ESPN's by-athlete pages give for that season
//       (offense, defense, special teams), else the position his box rows say. About 330 calls for the NFL.
//       Lands in ~/rfl-tapes/sports/<sport>-<league>-<season>.json (TAPES_DIR moves it): outside every worktree, shared by lanes.
//   node scripts/dev-test/espn-snapshot.js record --season=2025 --summaries [--league=football/nfl]
//       then each of its games' summaries as the app reads them (live-proxy.ts trimSummary: box score, drives and plays, scoring
//       plays, injuries), gzipped one a game in <recording>/summaries/, and each game's real span from its plays; one kept is never
//       asked again. The app's football reader makes a final's lines from the plays (field goals by distance, points allowed).
//   node scripts/dev-test/espn-snapshot.js check [--file=<path>] [--as=football/zt-nfl]
//       serves the recording through fake-espn.js and reads it back with the app's own client (src/lib/server/sports/espn.ts):
//       its teams, a roster's people with headshots, the calendar, a week's games and a finished game's box score.
//
// Where it lands: .ui-atlas/fixtures/espn/<sport>-<league>-<YYYY-MM-DD>.json, which is ignored. Real athletes' names and
// ESPN's headshot URLs stay on this machine and out of the public repo; the headshots themselves are never downloaded (the app
// shows them from ESPN's resizer, as production does). Nothing here touches the database.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const path = require("path");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const has = (k) => args.includes(`--${k}`);
const SITE = "https://site.api.espn.com";
const UA = { "User-Agent": "GameYourShow/1.0" };
const DIR = path.resolve(__dirname, "../../.ui-atlas/fixtures/espn");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let calls = 0;

async function get(url) {
  for (let attempt = 1; ; attempt++) {
    calls++;
    const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(25000) }).catch((e) => ({ ok: false, status: 0, e }));
    if (r.ok) {
      await sleep(150);
      return r.json();
    }
    if (r.status === 404) return null;
    if (attempt >= 4) throw new Error(`ESPN answered ${r.status || r.e?.message} for ${url}`);
    await sleep(1500 * attempt);
  }
}

/** "1-10", "8", or "done" (every week whose games have all started): the weeks to record, or null for every week. */
function weeksWanted(spec) {
  if (!spec || spec === "all") return null;
  const m = /^(\d+)(?:-(\d+))?$/.exec(spec);
  if (!m) throw new Error("--weeks is a week or a range (1-10)");
  const a = Number(m[1]), b = Number(m[2] ?? m[1]);
  return new Set(Array.from({ length: b - a + 1 }, (_, i) => a + i));
}

async function record() {
  const league = opt("league", "football/nfl");
  const [sport, slug] = league.split("/");
  if (!sport || !slug) throw new Error("--league is sport/league, as ESPN names it (football/nfl)");
  const base = `${SITE}/apis/site/v2/sports/${sport}/${slug}`;

  // Teams, then each one's roster.
  const listed = await get(`${base}/teams?limit=1000`);
  const lg = listed?.sports?.[0]?.leagues?.[0];
  if (!lg) throw new Error(`ESPN lists no teams for ${league}`);
  const teams = [];
  for (const { team: t } of lg.teams) {
    if (t.isActive === false) continue;
    const raw = await get(`${base}/teams/${t.id}/roster`);
    const roster = [];
    for (const g of raw?.athletes ?? []) {
      for (const a of Array.isArray(g.items) ? g.items : [g]) {
        if (!a?.id || !a.displayName) continue;
        roster.push({
          id: String(a.id),
          name: a.displayName,
          position: a.position?.displayName ?? a.position?.name ?? null,
          abbr: a.position?.abbreviation ?? null,
          headshot: typeof a.headshot === "string" ? a.headshot : a.headshot?.href ?? null,
          jersey: a.jersey ?? null,
          group: Array.isArray(g.items) ? g.position ?? null : null,
          status: a.status?.type ?? a.status?.name ?? null,
        });
      }
    }
    teams.push({
      id: String(t.id), name: t.displayName, short: t.shortDisplayName, location: t.location, abbreviation: t.abbreviation, league,
      color: t.color ?? null, logo: t.logos?.[0]?.href ?? null, roster,
    });
    process.stdout.write(`\r[espn] rosters ${teams.length}/${lg.teams.length}`);
  }
  process.stdout.write("\n");

  // The season now, and its calendar (stages, and a football season's weeks), as the bare scoreboard says it.
  const bare = await get(`${base}/scoreboard`);
  const now = bare?.leagues?.[0];
  if (!now?.season) throw new Error(`ESPN's scoreboard for ${league} names no season`);
  const year = now.season.year;
  const stages = (now.calendar ?? []).filter((c) => c && typeof c === "object" && c.value != null);
  const calendar = {
    season: year,
    label: now.season.displayName ?? String(year),
    now: new Date().toISOString(),
    stages: stages.map((c) => ({ type: Number(c.value), name: c.label, from: c.startDate, to: c.endDate })),
    ...(stages.some((c) => c.entries?.length)
      ? { weeks: stages.flatMap((c) => (c.entries ?? []).map((e) => ({ type: Number(c.value), label: e.label, detail: e.detail ?? null, value: Number(e.value), from: e.startDate, to: e.endDate }))) }
      : {}),
  };

  // Every regular-season week's games (football: by week; other leagues would want days, not built here).
  const regular = (calendar.weeks ?? []).filter((w) => w.type === 2);
  if (!regular.length) throw new Error(`${league}'s calendar has no regular-season weeks: this recorder knows football's weeks only`);
  const want = weeksWanted(opt("weeks"));
  const events = [];
  for (const w of regular) {
    if (want && !want.has(w.value)) continue;
    const sb = await get(`${base}/scoreboard?seasontype=2&week=${w.value}&dates=${year}&limit=100`);
    for (const e of sb?.events ?? []) {
      const c = e.competitions?.[0];
      const side = (h) => c?.competitors?.find((x) => x.homeAway === h);
      const home = side("home"), away = side("away");
      if (!home?.team?.id || !away?.team?.id) continue;
      const state = c?.status?.type?.state ?? e.status?.type?.state ?? "pre";
      const num = (x) => (x?.score == null || x.score === "" ? null : Number(typeof x.score === "object" ? x.score.value ?? x.score.displayValue : x.score));
      events.push({
        league, id: String(e.id), at: e.date, home: String(home.team.id), away: String(away.team.id), state,
        ...(state !== "pre" ? { score: [num(home), num(away)] } : {}),
        stage: "regular", season: year, week: w.value, name: e.shortName ?? e.name ?? null,
        ...(c?.status?.type?.name === "STATUS_POSTPONED" || c?.status?.type?.name === "STATUS_CANCELED" ? { off: true } : {}),
      });
    }
    process.stdout.write(`\r[espn] week ${w.value}: ${events.length} games so far`);
  }
  process.stdout.write("\n");

  // Each finished game's box score: ESPN's tables, each athlete's row, in fake-espn's `box` (tables by team).
  if (!has("no-box")) {
    const done = events.filter((e) => e.state === "post");
    let n = 0;
    for (const e of done) {
      const s = await get(`${base}/summary?event=${e.id}`);
      const box = {};
      for (const side of s?.boxscore?.players ?? []) {
        const team = String(side.team?.id ?? "");
        if (!team) continue;
        box[team] = {
          tables: (side.statistics ?? []).map((t) => ({
            name: t.name,
            labels: t.labels ?? [],
            rows: (t.athletes ?? []).filter((a) => a.athlete?.id).map((a) => ({
              id: String(a.athlete.id), name: a.athlete.displayName, position: a.athlete.position?.displayName ?? null, stats: (a.stats ?? []).map(String),
            })),
          })),
        };
      }
      if (Object.keys(box).length) e.box = box;
      process.stdout.write(`\r[espn] box scores ${++n}/${done.length}`);
    }
    process.stdout.write("\n");
  }

  const day = new Date().toISOString().slice(0, 10);
  const file = path.join(DIR, `${sport}-${slug}-${day}.json`);
  fs.mkdirSync(DIR, { recursive: true });
  const snapshot = {
    schemaVersion: 1,
    recordedAt: new Date().toISOString(),
    source: "ESPN's public site API, recorded once for local tests (scripts/dev-test/espn-snapshot.js); stays out of git",
    league,
    leagues: [{ league, name: lg.name, short: lg.abbreviation ?? lg.shortName ?? null }],
    teams,
    events,
    calendars: { [league]: calendar },
  };
  fs.writeFileSync(file, JSON.stringify(snapshot));
  const people = teams.reduce((n, t) => n + t.roster.length, 0);
  const shots = teams.reduce((n, t) => n + t.roster.filter((p) => p.headshot).length, 0);
  console.log(`[espn] ${league} ${calendar.label}: ${teams.length} teams, ${people} people (${shots} with headshots), ${events.length} games (${events.filter((e) => e.box).length} box scores) in ${calls} calls`);
  console.log(`[espn] wrote ${path.relative(process.cwd(), file)} (${Math.round(fs.statSync(file).size / 1024)} KB)`);
  return file;
}

/** Where a whole season's recording lives: the tapes' folder (tapes.js), shared by every lane, never in git. */
const SEASON_DIR = path.join(process.env.TAPES_DIR || path.join(require("os").homedir(), "rfl-tapes"), "sports");
const seasonFile = (league, season) => path.join(SEASON_DIR, `${league.replace("/", "-")}-${season}.json`);

/** A position's name from its abbreviation (ESPN's roster names, as the recorded 2026 rosters give them). */
const POSITION = {
  QB: "Quarterback", RB: "Running Back", FB: "Fullback", WR: "Wide Receiver", TE: "Tight End", PK: "Place Kicker", K: "Place Kicker", P: "Punter",
  LS: "Long Snapper", C: "Center", G: "Guard", OT: "Offensive Tackle", OL: "Offensive Lineman", DE: "Defensive End", DT: "Defensive Tackle",
  NT: "Nose Tackle", LB: "Linebacker", ILB: "Linebacker", OLB: "Linebacker", MLB: "Linebacker", CB: "Cornerback", S: "Safety", FS: "Safety",
  SS: "Safety", DB: "Defensive Back", DL: "Defensive Lineman",
};

/**
 * A season that's over, recorded whole (see the header: `record --season=`): its calendar, its regular season's and playoffs' games
 * with every box score, and its players from those box scores with their season's position and face.
 */
async function recordSeason() {
  const league = opt("league", "football/nfl");
  const season = Number(opt("season"));
  const [sport, slug] = league.split("/");
  if (!sport || !slug || !Number.isInteger(season)) throw new Error("--season=YYYY (a season that's over) and --league=sport/league");
  const base = `${SITE}/apis/site/v2/sports/${sport}/${slug}`;
  const web = `https://site.web.api.espn.com/apis/common/v3/sports/${sport}/${slug}`;

  // The teams (their ids last; names and colours as ESPN gives them now).
  const listed = await get(`${base}/teams?limit=1000`);
  const lg = listed?.sports?.[0]?.leagues?.[0];
  if (!lg) throw new Error(`ESPN lists no teams for ${league}`);
  const teams = lg.teams
    .map(({ team: t }) => t)
    .filter((t) => t.isActive !== false)
    .map((t) => ({ id: String(t.id), name: t.displayName, short: t.shortDisplayName, location: t.location, abbreviation: t.abbreviation, league, color: t.color ?? null, logo: t.logos?.[0]?.href ?? null, roster: [] }));
  const teamIds = new Set(teams.map((t) => t.id));

  // That season's calendar, as its scoreboard on a day in it says (mid-October is always its regular season).
  const day = await get(`${base}/scoreboard?dates=${season}1015`);
  const now = day?.leagues?.[0];
  if (now?.season?.year !== season) throw new Error(`ESPN's scoreboard for ${season}-10-15 names season ${now?.season?.year}, not ${season}`);
  const stages = (now.calendar ?? []).filter((c) => c && typeof c === "object" && c.value != null);
  const calendar = {
    season,
    label: now.season.displayName ?? String(season),
    now: null,
    stages: stages.map((c) => ({ type: Number(c.value), name: c.label, from: c.startDate, to: c.endDate })),
    weeks: stages.flatMap((c) => (c.entries ?? []).map((e) => ({ type: Number(c.value), label: e.label, detail: e.detail ?? null, value: Number(e.value), from: e.startDate, to: e.endDate }))),
  };

  // Every game of the regular season (type 2) and the playoffs (type 3, unless --no-post). A game between sides that aren't the
  // league's teams (the Pro Bowl's AFC and NFC) is left out.
  const kinds = [[2, "regular"], ...(has("no-post") ? [] : [[3, "post"]])];
  const events = [];
  for (const [type, stage] of kinds) {
    for (const w of calendar.weeks.filter((x) => x.type === type)) {
      const sb = await get(`${base}/scoreboard?seasontype=${type}&week=${w.value}&dates=${season}&limit=100`);
      for (const e of sb?.events ?? []) {
        const c = e.competitions?.[0];
        const side = (h) => c?.competitors?.find((x) => x.homeAway === h);
        const home = side("home"), away = side("away");
        if (!teamIds.has(String(home?.team?.id)) || !teamIds.has(String(away?.team?.id))) continue;
        const state = c?.status?.type?.state ?? "pre";
        const num = (x) => (x?.score == null || x.score === "" ? null : Number(typeof x.score === "object" ? x.score.value ?? x.score.displayValue : x.score));
        const note = c?.notes?.[0]?.headline ?? null;
        events.push({
          league, id: String(e.id), at: e.date, home: String(home.team.id), away: String(away.team.id), state,
          ...(state !== "pre" ? { score: [num(home), num(away)] } : {}),
          stage, season, week: w.value, name: e.shortName ?? e.name ?? null, ...(note ? { note } : {}),
          ...(c?.status?.type?.name === "STATUS_POSTPONED" || c?.status?.type?.name === "STATUS_CANCELED" ? { off: true } : {}),
        });
      }
      process.stdout.write(`\r[espn] ${stage} week ${w.value}: ${events.length} games so far   `);
    }
  }
  process.stdout.write("\n");
  const notOver = events.filter((e) => e.state !== "post");
  if (notOver.length) console.log(`[espn] ${notOver.length} games aren't over (${notOver.slice(0, 3).map((e) => e.name).join(", ")}): is ${season} over?`);

  // Each game's box score: ESPN's tables, each athlete's row (fake-espn's `box`).
  let n = 0;
  for (const e of events.filter((x) => x.state === "post")) {
    const s = await get(`${base}/summary?event=${e.id}`);
    const box = {};
    for (const side of s?.boxscore?.players ?? []) {
      const team = String(side.team?.id ?? "");
      if (!team) continue;
      box[team] = {
        tables: (side.statistics ?? []).map((t) => ({
          name: t.name,
          labels: t.labels ?? [],
          rows: (t.athletes ?? []).filter((a) => a.athlete?.id).map((a) => ({ id: String(a.athlete.id), name: a.athlete.displayName, position: null, stats: (a.stats ?? []).map(String) })),
        })),
      };
    }
    if (Object.keys(box).length) e.box = box;
    process.stdout.write(`\r[espn] box scores ${++n}   `);
  }
  process.stdout.write("\n");

  // The season's players from ESPN's by-athlete pages (its position and face that season), each page once.
  const known = new Map();
  for (const category of ["offense", "defense", "specialTeams"]) {
    for (let page = 1; page <= 3; page++) {
      const p = await get(`${web}/statistics/byathlete?category=${category}&season=${season}&seasontype=2&isqualified=false&limit=1000&page=${page}`);
      for (const x of p?.athletes ?? []) {
        const a = x.athlete;
        if (!a?.id || known.has(String(a.id))) continue;
        known.set(String(a.id), { abbr: a.position?.abbreviation ?? null, position: a.position?.displayName ?? null, headshot: a.headshot?.href ?? null });
      }
      if (page >= (p?.pagination?.pages ?? 1)) break;
    }
  }
  console.log(`[espn] ${known.size} players on ESPN's ${season} by-athlete pages`);

  // Each team's roster: everyone in its box scores, with that season's position (else the one their rows say) and face.
  const guess = (tables) =>
    tables.has("passing") ? "QB" : tables.has("kicking") ? "PK" : tables.has("punting") ? "P" : tables.has("rushing") && !tables.has("receiving") ? "RB" : tables.has("receiving") ? "WR" : tables.has("defensive") || tables.has("interceptions") ? "DB" : null;
  const seen = new Map(); // team -> Map(id -> { name, tables })
  for (const e of events)
    for (const [tid, b] of Object.entries(e.box ?? {})) {
      if (!seen.has(tid)) seen.set(tid, new Map());
      const m = seen.get(tid);
      for (const tb of b.tables ?? [])
        for (const r of tb.rows ?? []) {
          const x = m.get(r.id) ?? { name: r.name, tables: new Set() };
          x.tables.add(tb.name);
          m.set(r.id, x);
        }
    }
  let guessed = 0;
  for (const t of teams)
    for (const [id, x] of seen.get(t.id) ?? []) {
      const k = known.get(id);
      const abbr = k?.abbr ?? guess(x.tables);
      if (!k?.abbr) guessed++;
      t.roster.push({ id, name: x.name, position: k?.position ?? POSITION[abbr] ?? null, abbr, headshot: k?.headshot ?? `https://a.espncdn.com/i/headshots/${sport === "football" ? "nfl" : slug}/players/full/${id}.png`, jersey: null, group: null, status: "active" });
    }
  const people = new Set(teams.flatMap((t) => t.roster.map((p) => p.id))).size;
  const file = opt("out") ? path.resolve(opt("out")) : seasonFile(league, season);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const snapshot = {
    schemaVersion: 1,
    recordedAt: new Date().toISOString(),
    source: `ESPN's public site API, the ${season} season recorded whole once for local tests (scripts/dev-test/espn-snapshot.js record --season); stays out of git`,
    league,
    season,
    leagues: [{ league, name: lg.name, short: lg.abbreviation ?? lg.shortName ?? null }],
    teams,
    events,
    calendars: { [league]: calendar },
  };
  fs.writeFileSync(file, JSON.stringify(snapshot));
  console.log(`[espn] ${league} ${calendar.label}: ${teams.length} teams, ${people} people (${guessed} positions from their box rows), ${events.length} games (${events.filter((e) => e.box).length} box scores) in ${calls} calls`);
  console.log(`[espn] wrote ${file} (${Math.round(fs.statSync(file).size / 1024)} KB)`);
  return file;
}

/** A whole season's games' summaries, beside its recording: one gzipped file a game (<season file without .json>/summaries/<id>.json.gz). */
const summariesDir = (file) => file.replace(/\.json$/, "") + path.sep + "summaries";

/**
 * Each finished game's summary for a season recorded whole (`record --season=… --summaries`): ESPN's summary cut to what the app's
 * readers read (src/lib/server/sports/live-proxy.ts trimSummary: its header, box score, drives and their plays, scoring plays,
 * injuries), gzipped beside the recording, each game asked once (one kept already is skipped). Then each game's real span in the
 * recording (its first and last play, and when it turned final: espn-replay.js bounds), so a tape knows when a game was being
 * played. The app's football reader makes a final's lines from these plays (a kicker's field goals by distance, a defense's points
 * allowed, safeties, blocks), as it does from ESPN's own.
 */
async function recordSummaries() {
  const league = opt("league", "football/nfl");
  const season = Number(opt("season"));
  const file = opt("out") ? path.resolve(opt("out")) : seasonFile(league, season);
  if (!fs.existsSync(file)) throw new Error(`no recording ${file}: record --season=${season} first`);
  const snap = JSON.parse(fs.readFileSync(file, "utf8"));
  const [sport, slug] = snap.league.split("/");
  const base = `${SITE}/apis/site/v2/sports/${sport}/${slug}`;
  const root = path.join(__dirname, "..", "..");
  const app = require("jiti")(__filename, { alias: { "@": path.join(root, "src") } });
  const { trimSummary } = app("../../src/lib/server/sports/live-proxy.ts");
  const { sportOf } = app("../../src/lib/sports/index.ts");
  const replay = require("./espn-replay");
  const kind = sportOf(snap.league);
  const dir = summariesDir(file);
  fs.mkdirSync(dir, { recursive: true });
  const zlib = require("zlib");
  let asked = 0, kept = 0, spans = 0;
  for (const e of snap.events.filter((x) => x.state === "post")) {
    const out = path.join(dir, `${e.id}.json.gz`);
    let s = null;
    if (fs.existsSync(out)) s = JSON.parse(zlib.gunzipSync(fs.readFileSync(out)).toString("utf8"));
    else {
      const raw = await get(`${base}/summary?event=${e.id}`);
      asked++;
      if (!raw) continue;
      s = trimSummary(raw);
      fs.writeFileSync(out, zlib.gzipSync(JSON.stringify(s)));
      kept++;
    }
    try {
      const b = replay.bounds(s, kind);
      if (Number.isFinite(b.first) && Number.isFinite(b.end)) {
        Object.assign(e, { first: new Date(b.first).toISOString(), last: new Date(b.last).toISOString(), end: new Date(b.end).toISOString() });
        spans++;
      }
    } catch {
      /* no plays to bound it: the tape's own length stands */
    }
    process.stdout.write(`\r[espn] summaries: ${kept} kept, ${asked} asked, ${spans} spans   `);
  }
  process.stdout.write("\n");
  snap.summaries = path.basename(dir);
  fs.writeFileSync(file, JSON.stringify(snap));
  const size = fs.readdirSync(dir).reduce((n, f) => n + fs.statSync(path.join(dir, f)).size, 0);
  console.log(`[espn] ${snap.events.filter((x) => x.state === "post").length} games: ${kept} summaries kept now (${asked} calls), ${spans} with their span; ${dir} (${Math.round(size / 1024)} KB)`);
}

/** The newest recording for a league (or the file asked for). */
function latest(league = "football/nfl", file) {
  if (file) return path.resolve(file);
  const prefix = league.replace("/", "-") + "-";
  const found = fs.existsSync(DIR) ? fs.readdirSync(DIR).filter((f) => f.startsWith(prefix) && f.endsWith(".json")).sort() : [];
  if (!found.length) throw new Error(`no recording for ${league} in ${DIR}: run espn-snapshot.js record first`);
  return path.join(DIR, found[found.length - 1]);
}

/** The recording as fake-espn's start() input, its league renamed when asked (`as`: a zt league, so the app's league show for it
 *  can't be mistaken for a real one). */
function forFake(snapshot, { as } = {}) {
  const from = snapshot.league, to = as || from;
  const re = (x) => ({ ...x, league: x.league === from ? to : x.league });
  return {
    teams: snapshot.teams.map(re),
    leagues: snapshot.leagues.map((l) => (l.league === from ? { ...l, league: to, name: as ? `ZT ${l.name}` : l.name } : l)),
    events: snapshot.events.map(re),
    calendars: { [to]: snapshot.calendars[from] },
  };
}

async function check() {
  const league = opt("league", "football/nfl");
  const file = latest(league, opt("file"));
  const snap = JSON.parse(fs.readFileSync(file, "utf8"));
  const as = opt("as", league.replace("/", "/zt-"));
  const fake = await require("./fake-espn").start(forFake(snap, { as }));
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
  const { espn } = jiti("../../src/lib/server/sports/espn.ts");
  const provider = espn(fake.url);
  const fail = [];
  const expect = (ok, what) => { console.log(`${ok ? "PASS" : "FAIL"} ${what}`); if (!ok) fail.push(what); };
  try {
    const listed = await provider.teams(as);
    expect(listed?.teams?.length === snap.teams.length, `the teams read back: ${listed?.teams?.length} of ${snap.teams.length} (${listed?.name?.name ?? listed?.name ?? "no name"})`);
    const t = snap.teams.find((x) => x.roster.length) ?? snap.teams[0];
    const roster = await provider.roster(as, t.id);
    const shot = roster.filter((p) => p.headshot && /espncdn\.com\/combiner/.test(p.headshot)).length;
    expect(roster.length === t.roster.length && shot > 0, `${t.name}'s roster: ${roster.length} people, ${shot} with a sized headshot, first ${roster[0]?.name} (${roster[0]?.position})`);
    const cal = await provider.calendar(as);
    expect(!!cal && (cal.weeks?.length ?? 0) > 0, `the calendar: ${cal?.label ?? "none"}, ${cal?.weeks?.length ?? 0} weeks`);
    const game = snap.events.find((e) => e.box) ?? snap.events[0];
    const day = new Date(new Date(game.at).toLocaleString("en-US", { timeZone: "America/New_York" }));
    const iso = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
    const on = await provider.eventsOn(as, iso);
    expect(on.some((e) => e.id === game.id), `${game.name} is on ${iso}'s scoreboard (${on.length} games that day)`);
    if (game.box) {
      const box = await provider.boxScore(as, game.id);
      const rows = (box?.teams ?? box ?? []).flatMap?.((x) => (x.tables ?? [x]).flatMap((tb) => tb.rows ?? [])) ?? [];
      expect(rows.length > 0, `${game.name}'s box score: ${rows.length} rows read`);
    }
    const names = snap.teams.flatMap((x) => x.roster.map((p) => p.name));
    const dupes = names.length - new Set(names).size;
    console.log(`[espn] ${names.length} people, ${dupes} sharing a name with someone else (the bench's reader tells them apart)`);
  } finally {
    await fake.close();
  }
  console.log(fail.length ? `${fail.length} FAILED` : "ALL PASS");
  process.exitCode = fail.length ? 1 : 0;
}

/**
 * A football recording's players' seasons as ESPN's by-athlete page (fake-espn's `leaders`), added up from its box scores: real
 * names, positions and headshots from the rosters, every field the app reads (football.ts leaders.espn.fields: passing, rushing,
 * receiving, fumbles, defence, interceptions, kicking). `j`: the recording, or fake-espn's input made from it (forFake).
 * `teamIds`: only these teams' players (all, by default); `games`: the games counted (the recording's, by default: a fixture
 * serving the season as of a moment passes the games final by then).
 */
function leadersFrom(j, { teamIds = null, games = j.events } = {}) {
  const ours = teamIds ? new Set(teamIds.map(String)) : null;
  const cats = [
    { name: "general", names: ["gamesPlayed", "fumblesForced", "fumblesRecovered"] },
    { name: "passing", names: ["completions", "passingAttempts", "passingYards", "passingTouchdowns", "interceptions", "sacks"] },
    { name: "rushing", names: ["rushingAttempts", "rushingYards", "rushingTouchdowns", "rushingFumbles", "rushingFumblesLost"] },
    { name: "receiving", names: ["receptions", "receivingTargets", "receivingYards", "receivingTouchdowns"] },
    { name: "defensive", names: ["totalTackles", "soloTackles", "sacks", "tacklesForLoss", "passesDefended"] },
    { name: "defensiveinterceptions", names: ["interceptions", "interceptionYards", "interceptionTouchdowns"] },
    { name: "kicking", names: ["fieldGoalsMade", "fieldGoalAttempts", "extraPointsMade", "extraPointAttempts"] },
  ];
  // Each box table's columns into a category's values (by the labels ESPN's box scores use).
  const n = (x) => Number(String(x ?? "0").split(/[/-]/)[0]) || 0;
  const second = (x) => Number(String(x ?? "0").split(/[/-]/)[1]) || 0;
  const FROM = {
    passing: (r, L) => ({ passing: [n(r[L["C/ATT"]]), second(r[L["C/ATT"]]), n(r[L.YDS]), n(r[L.TD]), n(r[L.INT]), n(r[L.SACKS])] }),
    rushing: (r, L) => ({ rushing: [n(r[L.CAR]), n(r[L.YDS]), n(r[L.TD]), 0, 0] }),
    receiving: (r, L) => ({ receiving: [n(r[L.REC]), n(r[L.TGTS]), n(r[L.YDS]), n(r[L.TD])] }),
    fumbles: (r, L) => ({ rushing: [0, 0, 0, n(r[L.FUM]), n(r[L.LOST])], general: [0, 0, n(r[L.REC])] }),
    defensive: (r, L) => ({ defensive: [n(r[L.TOT]), n(r[L.SOLO]), Number(r[L.SACKS]) || 0, n(r[L.TFL]), n(r[L.PD])] }),
    interceptions: (r, L) => ({ defensiveinterceptions: [n(r[L.INT]), n(r[L.YDS]), n(r[L.TD])] }),
    kicking: (r, L) => ({ kicking: [n(r[L.FG]), second(r[L.FG]), n(r[L.XP]), second(r[L.XP])] }),
  };
  const people = new Map();
  for (const t of j.teams ?? []) {
    if (ours && !ours.has(String(t.id))) continue;
    for (const p of t.roster ?? []) people.set(String(p.id), { p, team: t, games: new Set(), sums: Object.fromEntries(cats.map((c) => [c.name, c.names.map(() => 0)])) });
  }
  for (const ev of games ?? []) {
    if (ev.state && ev.state !== "post") continue;
    for (const [tid, box] of Object.entries(ev.box ?? {})) {
      if (ours && !ours.has(String(tid))) continue;
      for (const tb of box.tables ?? []) {
        const f = FROM[tb.name];
        if (!f) continue;
        const L = Object.fromEntries(tb.labels.map((l, i) => [l, i]));
        for (const r of tb.rows ?? []) {
          const x = people.get(String(r.id));
          if (!x) continue;
          x.games.add(ev.id);
          for (const [cat, vals] of Object.entries(f(r.stats, L))) vals.forEach((v, i) => (x.sums[cat][i] += v));
        }
      }
    }
  }
  const athletes = [...people.values()]
    .filter((x) => x.games.size)
    .map(({ p, team, games, sums }) => {
      sums.general[0] = games.size;
      return {
        athlete: { id: String(p.id), displayName: p.name, shortName: p.name.replace(/^(\w)\w* /, "$1. "), teamId: String(team.id), teamShortName: team.abbreviation, position: { abbreviation: p.abbr }, headshot: p.headshot ? { href: p.headshot } : undefined },
        categories: cats.map((c) => ({ name: c.name, values: sums[c.name] })),
      };
    });
  return { requestedSeason: { year: 2026, displayName: "2026" }, categories: cats, athletes };
}

module.exports = { latest, forFake, leadersFrom, DIR, SEASON_DIR, seasonFile, summariesDir };

if (require.main === module) {
  const cmd = args[0];
  (cmd === "record" ? (opt("season") ? (has("summaries") ? recordSummaries() : recordSeason()) : record()) : cmd === "check" ? check() : Promise.reject(new Error("usage: record | check (see the header)"))).catch((e) => {
    console.error(e.message || e);
    process.exitCode = 1;
  });
}
