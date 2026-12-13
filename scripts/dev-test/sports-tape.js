// Dev-only test bank: E3's sports tape (docs/E3-PLAYTHROUGH-GUIDE.md, "Sports"; PLAN-e2e-games.md, "Sports"). A whole season that's
// over, recorded once from ESPN (espn-snapshot.js record --season=2025: its calendar, every regular-season and playoff game with its
// box score, its players), replayed as ESPN to a local app server, the way a show's tape replays its episodes: each run gets its own
// copy of the league ("football/zt-e2e-<run>", "ZT National Football League"), shifted in time to the run's clock, so the app's
// locks, its hourly job and every page see the season's week as now. Nothing here asks the real ESPN.
//
// The stand-in (fake-espn.js) answers, for each run's league as of the real time now minus the run's shift (its tape moment):
//   games      a game that starts after the moment still to play; one started less than GAME_MS before it being played (no score,
//              no box score); one over by then final with its score and box score, as recorded. A playoff round is listed once the
//              round before it (the Wild Card: the regular season) is over, as ESPN lists them, so nobody sees who made it early.
//   rosters    everyone in a team's box scores that season (his jersey number his latest box score's by then), each on the team of his latest game by the moment (a player traded
//              midway moves then), else his first; with that season's position and face
//   leaders    every player's season so far, added up from the finals by the moment (the Players tab, a pick's numbers)
//   calendar   the season's stages and weeks, shifted; its year the season's as replayed (2025 replayed in late 2026 is "2026")
// Not on the tape (gaps a check names, never fills by hand): injuries, odds, standings' divisions, stat corrections. A game's plays
// are on it (each summary's, served as far as the moment: summaryAt), so a game being played has its plays and score so far.
//
//   node scripts/dev-test/sports-tape.js start  [--port=3139]   the stand-in in the background (its log in .ui-atlas/e2e/sports-tape/)
//   node scripts/dev-test/sports-tape.js stop   [--port=3139]
//   node scripts/dev-test/sports-tape.js status [--port=3139]   up or not, and each run's league with its tape moment
//   node scripts/dev-test/sports-tape.js serve  [--port=3139]   the stand-in in this terminal
//   node scripts/dev-test/sports-tape.js weeks  [--tape=football-nfl-2025]   the tape's weeks, each one's game days
// e2e-serve.js start --tape=3139 points a production build's every sports read at it (SPORTS_TAPE_URL).
//
// As a module (e2e-play.js's NFL base; any check that wants a real season on a real app server):
//   const T = require("./sports-tape");
//   T.read(name) the recording (cached); T.weeksOf(tape) each week { n, type, value, label, from, to, games, days: [{ day, first,
//   last, end }] } (n as a full slate numbers them: the regular season's 1 to 18, its playoffs on from 19); T.leagueOf(run);
//   T.register(league, tape) a run's league served, its clock unset; T.drop(league); T.shiftOf(league); T.momentOf(league);
//   await T.clockTo(pool, league, at, ahead, { roots }) the run's clock moved so the tape's moment `at` is `ahead` ms from now: the
//   stand-in shifted, every time in the run's rows moved with it (roots: time passing for everything the run kept; without, only the
//   rows the tape's times live in), its cache cleared; T.moveBy(league, ms) the shift alone moved (a checkpoint restore moves the rows itself); T.forget(pool, league) the
//   league's cache rows cleared; await T.ensure(port) the stand-in started unless it answers.
//
// Needs: the recording (espn-snapshot.js record --season=2025, in ~/rfl-tapes/sports/). State: .ui-atlas/e2e/sports-tape/leagues/, a
// file a run's league (its tape and shift: every process that serves or moves it reads them; runs side by side write their own).
// zt leagues only.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const path = require("path");
const http = require("http");
const { spawn, spawnSync } = require("child_process");
const snapshot = require("./espn-snapshot");

const ROOT = path.join(__dirname, "..", "..");
const DIR = path.join(ROOT, ".ui-atlas", "e2e", "sports-tape");
const STATE = path.join(DIR, "leagues.json");
const PORT = 3139;
const DAY = 86_400_000;
const YEAR = 365.2425 * DAY;
/** A recorded game's length: being played for this long from its start, then final as recorded (an NFL game runs about 3¼ hours). */
const GAME_MS = 3.5 * 3_600_000;
const TAPE = "football-nfl-2025";
const CACHE_PREFIX = "zt-tape:";

// ---------- the recording ----------

const tapes = new Map();
/** The recording by name (football-nfl-2025), each player's games by team worked out once. */
function read(name = TAPE) {
  if (tapes.has(name)) return tapes.get(name);
  const file = path.join(snapshot.SEASON_DIR, `${name}.json`);
  if (!fs.existsSync(file)) throw new Error(`no sports tape ${name} in ${snapshot.SEASON_DIR}: node scripts/dev-test/espn-snapshot.js record --season=<year> (about 330 calls to ESPN, once)`);
  const t = JSON.parse(fs.readFileSync(file, "utf8"));
  t.name = name;
  t.events.sort((a, b) => a.at.localeCompare(b.at));
  // Each player: his games' teams in time order (a player traded midway is on the team of his latest game).
  t.played = new Map();
  for (const e of t.events)
    for (const [team, b] of Object.entries(e.box ?? {}))
      for (const tb of b.tables ?? [])
        for (const r of tb.rows ?? []) {
          const h = t.played.get(r.id) ?? [];
          if (!h.length || h[h.length - 1].event !== e.id) h.push({ at: Date.parse(e.at), team, event: e.id });
          t.played.set(r.id, h);
        }
  t.people = new Map();
  for (const team of t.teams) for (const p of team.roster) if (!t.people.has(p.id)) t.people.set(p.id, p);
  // Each game's span: from its start until it turned final (its recorded plays' end: espn-snapshot.js --summaries), else GAME_MS.
  for (const e of t.events) e.endMs = e.end ? Date.parse(e.end) : Date.parse(e.at) + GAME_MS;
  t.summaries = t.summaries ? path.join(snapshot.SEASON_DIR, name, "summaries") : null;
  tapes.set(name, t);
  return t;
}

/** Each player's jersey number as of a moment: the number his latest box score by then gives (ESPN's `athlete.jersey`; the season
 *  file's rosters have none), read once from the tape's summaries. */
function jerseyAt(tape, id, moment) {
  if (!tape.jerseys) {
    tape.jerseys = new Map(); // id -> [{ at, jersey }] in time order
    for (const e of tape.events) {
      const s = summaryOf(tape, e.id);
      for (const side of s?.boxscore?.players ?? [])
        for (const st of side.statistics ?? [])
          for (const a of st.athletes ?? []) {
            const x = a.athlete;
            if (!x?.id || !x.jersey) continue;
            const h = tape.jerseys.get(String(x.id)) ?? [];
            if (!h.length || h[h.length - 1].jersey !== x.jersey) h.push({ at: Date.parse(e.at), jersey: String(x.jersey) });
            tape.jerseys.set(String(x.id), h);
          }
    }
  }
  const h = tape.jerseys.get(String(id));
  if (!h) return null;
  let j = h[0].jersey;
  for (const x of h) if (x.at <= moment) j = x.jersey;
  return j;
}

const sums = new Map(); // event id -> summary (the recorded one, as the app reads it)
/** A game's recorded summary (the app's trimSummary of ESPN's), or null when the tape has none for it. */
function summaryOf(tape, id) {
  if (!tape.summaries) return null;
  if (sums.has(id)) return sums.get(id);
  const f = path.join(tape.summaries, `${id}.json.gz`);
  const s = fs.existsSync(f) ? JSON.parse(require("zlib").gunzipSync(fs.readFileSync(f)).toString("utf8")) : null;
  if (sums.size > 400) sums.delete(sums.keys().next().value);
  sums.set(id, s);
  return s;
}

/** The day in the East (YYYY-MM-DD) a time falls on, as ESPN's scoreboard dates it. */
const eastDay = (ms) => new Date(ms).toLocaleDateString("en-CA", { timeZone: "America/New_York" });

/**
 * Each week of the recording in the order a full slate numbers its episodes (the regular season's weeks, then the playoffs' rounds
 * numbered on), with its games and its game days: { day, first, last, end } (`end` when its last game turned final: everything
 * that day over).
 */
function weeksOf(tape) {
  const cal = tape.calendars[tape.league];
  const regular = cal.weeks.filter((w) => w.type === 2);
  const out = [];
  for (const w of cal.weeks.filter((x) => x.type === 2 || x.type === 3)) {
    const stage = w.type === 2 ? "regular" : "post";
    const games = tape.events.filter((e) => e.stage === stage && e.week === w.value);
    if (!games.length) continue;
    const days = [];
    for (const g of games) {
      const t = Date.parse(g.at);
      const day = eastDay(t);
      let d = days.find((x) => x.day === day);
      if (!d) days.push((d = { day, first: t, last: t, end: g.endMs ?? t + GAME_MS }));
      d.first = Math.min(d.first, t);
      d.last = Math.max(d.last, t);
      d.end = Math.max(d.end, g.endMs ?? t + GAME_MS);
    }
    out.push({ n: w.type === 2 ? w.value : regular.length + w.value, type: w.type, value: w.value, label: w.label, from: w.from, to: w.to, games, days, first: days[0].first, end: Math.max(...days.map((d) => d.end)) });
  }
  // A round that ESPN lists with no game of the league's (the Pro Bowl) is gone, so number the playoffs on without it.
  let n = regular.length;
  for (const w of out) if (w.type === 3) w.n = ++n;
  return out;
}

// ---------- the runs' leagues (a file each: runs side by side never write over each other's) ----------

const LEAGUES = path.join(DIR, "leagues");
const fileOf = (league) => path.join(LEAGUES, `${league.replace(/[^a-z0-9-]+/gi, "__")}.json`);
/** Every run's league on the tape: { leagues: { [league]: { tape, shiftMs, at } } } (STATE, the single file it was kept in before,
 *  read too for a league with none of its own). */
function readState() {
  const out = { leagues: {} };
  try {
    Object.assign(out.leagues, JSON.parse(fs.readFileSync(STATE, "utf8")).leagues || {});
  } catch {
    /* none */
  }
  if (fs.existsSync(LEAGUES))
    for (const f of fs.readdirSync(LEAGUES).filter((x) => x.endsWith(".json"))) {
      try {
        const e = JSON.parse(fs.readFileSync(path.join(LEAGUES, f), "utf8"));
        if (e && e.league) out.leagues[e.league] = e;
      } catch {
        /* a file mid-write: the next read has it */
      }
    }
  for (const [l, e] of Object.entries(out.leagues)) if (e && e.dropped) delete out.leagues[l];
  return out;
}
/** One league's entry written (its own file, whole: a temp file renamed over it). */
function writeEntry(league, e) {
  fs.mkdirSync(LEAGUES, { recursive: true });
  const f = fileOf(league);
  const tmp = `${f}.${process.pid}.tmp`;
  const body = JSON.stringify({ ...e, league }, null, 1);
  fs.writeFileSync(tmp, body);
  // (Windows refuses a rename over a file another process is reading at that moment: again, then a plain write.)
  for (let i = 0; ; i++) {
    try {
      fs.renameSync(tmp, f);
      return;
    } catch (err) {
      if (err.code !== "EPERM" && err.code !== "EBUSY") throw err;
      if (i >= 5) {
        fs.writeFileSync(f, body);
        fs.rmSync(tmp, { force: true });
        return;
      }
      const until = Date.now() + 50 * (i + 1);
      while (Date.now() < until) {
        /* a short wait */
      }
    }
  }
}
/** When anything on the tape last changed (the stand-in reads the leagues again then). */
function stamp() {
  let t = 0;
  for (const f of [STATE, ...(fs.existsSync(LEAGUES) ? fs.readdirSync(LEAGUES).map((x) => path.join(LEAGUES, x)) : [])]) {
    try {
      t = Math.max(t, fs.statSync(f).mtimeMs);
    } catch {
      /* gone */
    }
  }
  return `${t}|${fs.existsSync(LEAGUES) ? fs.readdirSync(LEAGUES).length : 0}`;
}
/** A run's league: football/zt-e2e-<run> (its sport the tape's). */
const leagueOf = (run, tape = TAPE) => `${read(tape).league.split("/")[0]}/zt-e2e-${run}`;
const zt = (league) => {
  if (!/^[a-z]+\/zt-/.test(league)) throw new Error(`${league} isn't a zt league: the tape serves zt leagues only`);
  return league;
};
/** A run's league served from `tape`, its clock unset until clockTo (its tape moment the season's first game until then). */
function register(league, tape = TAPE) {
  const had = readState().leagues[zt(league)];
  const t = read(tape);
  const e = { tape, shiftMs: had?.shiftMs ?? Date.now() - Date.parse(t.events[0].at) + 7 * DAY, at: new Date().toISOString() };
  writeEntry(league, e);
  return e;
}
function drop(league) {
  writeEntry(league, { dropped: true, at: new Date().toISOString() });
}
const entryOf = (league) => readState().leagues[league] ?? null;
const shiftOf = (league) => entryOf(league)?.shiftMs ?? null;
/** The tape's moment now for a run's league (real time now minus its shift). */
const momentOf = (league) => {
  const e = entryOf(league);
  return e ? new Date(Date.now() - e.shiftMs) : null;
};
/** The shift alone moved by `ms` (a checkpoint's restore moves its rows by as much, and the tape with them). */
function moveBy(league, ms) {
  const e = entryOf(league);
  if (!e) throw new Error(`${league} isn't on the tape`);
  writeEntry(league, { ...e, shiftMs: e.shiftMs + ms, at: new Date().toISOString() });
  return e.shiftMs + ms;
}
/** The shift set outright. */
function setShift(league, shiftMs) {
  const e = entryOf(league);
  if (!e) throw new Error(`${league} isn't on the tape`);
  writeEntry(league, { ...e, shiftMs, at: new Date().toISOString() });
}

/** The league's answers the app cached (the tape's prefix), cleared: a moved clock makes every one stale. */
async function forget(pool, league) {
  const like = `%${league.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  await pool.query("DELETE FROM sports_cache WHERE key LIKE $1 AND key LIKE $2", [`${CACHE_PREFIX}%`, like]);
}

/** The app's rows the tape's times live in (the run's season, its games, its slate's windows), moved by `ms`. */
async function moveRows(pool, league, ms) {
  const iv = `${ms} milliseconds`;
  const tag = `espn:${league}`;
  const { rows } = await pool.query("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.sports_league = $1", [tag]);
  const seasons = rows.map((r) => r.id);
  const days = Math.round(ms / DAY);
  if (seasons.length) {
    await pool.query("UPDATE season_episodes SET air_at = air_at + $2::interval WHERE season_id = ANY($1::uuid[]) AND air_at IS NOT NULL", [seasons, iv]);
    await pool.query("UPDATE season_events SET starts_at = starts_at + $2::interval WHERE season_id = ANY($1::uuid[]) AND starts_at IS NOT NULL", [seasons, iv]);
    await pool.query("UPDATE show_seasons SET premiere_date = premiere_date + $2::int, finale_date = finale_date + $2::int WHERE id = ANY($1::uuid[])", [seasons, days]);
    // (season_air_dates is a view of the episodes: it moves with them.)
    const { shiftJson } = require("./run-checkpoint");
    const { rows: sl } = await pool.query("SELECT season_id, windows FROM sports_slates WHERE season_id = ANY($1::uuid[])", [seasons]);
    for (const w of sl) await pool.query("UPDATE sports_slates SET windows = $2::jsonb WHERE season_id = $1", [w.season_id, JSON.stringify(shiftJson(w.windows, ms))]);
  }
  await pool.query("UPDATE sports_events SET starts_at = starts_at + $2::interval WHERE league = $1 AND starts_at IS NOT NULL", [league, iv]);
}

/**
 * The run's clock: the tape's moment `at` (an ISO time in the recording, or ms) put `ahead` ms from now (negative: that long ago).
 * The stand-in serves it so from its next answer; the league's cache is cleared; and the app's rows move by as much: with `roots`
 * (a run's: run-checkpoint.js rootsOf), every time in every row of the run (time passing: a lineup set before a game started
 * still was, when each game was read, a waiver run's due time), else only the rows the tape's own times live in (moveRows: the
 * season's episodes and games, its slate's windows). Returns { shiftMs, movedMs }.
 */
async function clockTo(pool, league, at, ahead = 0, { roots = null } = {}) {
  const e = entryOf(league);
  if (!e) throw new Error(`${league} isn't on the tape: register it first`);
  const shiftMs = Date.now() + ahead - (typeof at === "number" ? at : Date.parse(at));
  const movedMs = shiftMs - e.shiftMs;
  if (movedMs && roots) {
    const CP = require("./run-checkpoint");
    await CP.restore(pool, await CP.capture(pool, roots), { roots, shiftMs: movedMs });
  } else if (movedMs) await moveRows(pool, league, movedMs);
  setShift(league, shiftMs);
  await forget(pool, league);
  return { shiftMs, movedMs };
}

// ---------- what's served, as of now ----------

const iso = (ms) => new Date(ms).toISOString().replace(/:00\.000Z$/, "Z");
const slices = new Map(); // league -> { key, teams, events, calendar, leaders }

/** The run's league as ESPN would answer it now: its teams with their rosters, its games, its calendar, its leaders. */
function sliceOf(league, entry, now = Date.now()) {
  const t = read(entry.tape);
  const shift = entry.shiftMs;
  const moment = now - shift;
  const started = t.events.filter((e) => Date.parse(e.at) <= moment).length;
  const over = t.events.filter((e) => e.endMs <= moment).length;
  const key = `${shift}|${started}|${over}`;
  const had = slices.get(league);
  if (had && had.key === key) {
    had.calendar.now = new Date(now).toISOString();
    liveScores(t, had, moment, now);
    return had;
  }
  const yearShift = Math.round(shift / YEAR);
  const season = t.season + yearShift;
  // A playoff round is listed once the round before it is over (the Wild Card once the regular season is).
  const weeks = weeksOf(t);
  const listedFrom = new Map();
  let before = Math.max(...weeks.filter((w) => w.type === 2).map((w) => w.end));
  for (const w of weeks.filter((x) => x.type === 3)) {
    for (const g of w.games) listedFrom.set(g.id, before);
    before = w.end;
  }
  const events = [];
  for (const e of t.events) {
    if (listedFrom.has(e.id) && listedFrom.get(e.id) > moment) continue;
    const at = Date.parse(e.at);
    const c = { ...e, league, at: iso(at + shift), season };
    if (at > moment) {
      c.state = "pre";
      delete c.score;
      delete c.box;
    } else if (e.endMs > moment) {
      c.state = "in";
      delete c.score;
      delete c.box;
    }
    events.push(c);
  }
  // Each player on the team of his latest game by the moment (else his first).
  const teamNow = new Map();
  for (const [id, h] of t.played) {
    let team = h[0].team;
    for (const g of h) if (g.at <= moment) team = g.team;
    teamNow.set(id, team);
  }
  const teams = t.teams.map((x) => ({ ...x, league, roster: [] }));
  const byId = new Map(teams.map((x) => [x.id, x]));
  for (const [id, team] of teamNow) {
    const p = t.people.get(id);
    if (p && byId.has(team)) byId.get(team).roster.push({ ...p, jersey: jerseyAt(t, id, moment) ?? p.jersey ?? null });
  }
  const cal = t.calendars[t.league];
  const sh = (s) => iso(Date.parse(s) + shift);
  const calendar = {
    season,
    label: String(season),
    now: new Date(now).toISOString(),
    stages: cal.stages.map((x) => ({ ...x, from: sh(x.from), to: sh(x.to) })),
    weeks: cal.weeks.map((x) => ({ ...x, from: sh(x.from), to: sh(x.to) })),
  };
  const leaders = snapshot.leadersFrom({ teams, events }, { games: events.filter((e) => e.state === "post") });
  leaders.requestedSeason = { year: season, displayName: String(season) };
  const slice = { key, teams, events, calendar, leaders, liveAt: 0 };
  slices.set(league, slice);
  liveScores(t, slice, moment, now);
  return slice;
}

let replayCode = null;
const sportCode = () => (replayCode ??= require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src") } })("../../src/lib/sports/index.ts"));
/** A recorded summary as of the moment: the recording itself once the game's over, its plays so far while it's on (espn-replay.js). */
function summaryAt(t, e, moment) {
  const s = summaryOf(t, e.id);
  if (!s) return null;
  if (moment >= e.endMs) return s;
  return require("./espn-replay").asOf(s, moment, { sport: sportCode().sportOf(t.league) });
}
/** Each game being played: its score so far on the scoreboard (from its plays so far), read again at most every 30 s. */
function liveScores(t, slice, moment, now) {
  if (now - slice.liveAt < 30_000) return;
  slice.liveAt = now;
  for (const c of slice.events) {
    if (c.state !== "in") continue;
    const e = t.events.find((x) => x.id === c.id);
    const s = e && summaryAt(t, e, moment);
    const comp = s?.header?.competitions?.[0];
    const side = (h) => comp?.competitors?.find((x) => x.homeAway === h);
    const n = (x) => (x?.score == null ? null : Number(x.score));
    if (comp && n(side("home")) != null) {
      c.score = [n(side("home")), n(side("away"))];
      const st = comp.status;
      c.clock = st?.period ? { period: st.period, display: st.displayClock ?? "", detail: st.type?.shortDetail ?? null } : undefined;
    }
  }
}

const bodies = new Map(); // `${league}|${event}|${shift}|${minute}` -> a summary served
/** A game's summary as the run's league serves it now: as of its tape moment, every time in it moved to the run's clock. Null for a
 *  game the tape has none for, or one not listed yet. */
function summaryFor(league, entry, id, now = Date.now()) {
  const t = read(entry.tape);
  const e = t.events.find((x) => x.id === id);
  if (!e) return null;
  const moment = now - entry.shiftMs;
  const over = moment >= e.endMs;
  const k = `${league}|${id}|${entry.shiftMs}|${over ? "final" : Math.floor(moment / 15_000)}`;
  if (bodies.has(k)) return bodies.get(k);
  const s = summaryAt(t, e, moment);
  if (!s) return null;
  const { shiftJson } = require("./run-checkpoint");
  const body = shiftJson(s, entry.shiftMs);
  if (bodies.size > 200) bodies.delete(bodies.keys().next().value);
  bodies.set(k, body);
  return body;
}

/** The stand-in, on `port`: every run's league as of now, read again whenever the state file changes. */
async function serve(port = PORT) {
  const fake = require("./fake-espn");
  let seen = 0;
  let state = { leagues: {} };
  const named = (tape) => {
    const l = read(tape).leagues[0];
    return { name: `ZT ${l.name}`, short: `ZT ${l.short ?? "NFL"}` };
  };
  const refresh = (espn) => {
    const m = stamp();
    if (m !== seen) {
      seen = m;
      state = readState();
    }
    const teams = [];
    const events = [];
    const leagues = [];
    for (const [league, entry] of Object.entries(state.leagues)) {
      const s = sliceOf(league, entry);
      teams.push(...s.teams);
      events.push(...s.events);
      leagues.push({ league, ...named(entry.tape) });
      espn.calendars[league] = s.calendar;
      espn.leaders[league] = s.leaders;
    }
    for (const l of Object.keys(espn.calendars)) if (!state.leagues[l]) delete espn.calendars[l];
    espn.teams = teams;
    espn.events = events;
    espn.leagues = leagues;
  };
  let espn = null;
  // A game's summary from the recording, as of the run's moment (a game the slice doesn't list answers as ESPN would: none).
  const summary = (league, id) => {
    const entry = state.leagues[league];
    if (!entry || !(espn?.events ?? []).some((x) => x.league === league && x.id === id)) return null;
    return summaryFor(league, entry, id);
  };
  espn = await fake.start({ port, quiet: true, before: () => espn && refresh(espn), summary });
  refresh(espn);
  console.log(`sports tape serving on ${espn.url} (${Object.keys(state.leagues).length} leagues; state ${path.relative(ROOT, STATE)})`);
  return espn;
}

// ---------- the background stand-in ----------

const pidFile = (port) => path.join(DIR, `serve-${port}.json`);
const answers = (port) =>
  new Promise((ok) => {
    const req = http.get({ host: "127.0.0.1", port, path: "/v2/sports", agent: false, timeout: 3000 }, (res) => {
      res.resume();
      ok(res.statusCode < 500);
    });
    req.on("error", () => ok(false));
    req.on("timeout", () => (req.destroy(), ok(false)));
  });
async function start(port = PORT) {
  if (await answers(port)) return console.log(`sports tape: :${port} answers already`);
  fs.mkdirSync(DIR, { recursive: true });
  const log = path.join(DIR, `serve-${port}.log`);
  const out = fs.openSync(log, "w");
  const child = spawn(process.execPath, [__filename, "serve", `--port=${port}`], { cwd: ROOT, detached: true, windowsHide: true, stdio: ["ignore", out, out] });
  child.unref();
  fs.closeSync(out);
  fs.writeFileSync(pidFile(port), JSON.stringify({ pid: child.pid, port, at: new Date().toISOString(), log }, null, 1));
  for (let i = 0; i < 80 && !(await answers(port)); i++) await new Promise((r) => setTimeout(r, 250));
  if (!(await answers(port))) throw new Error(`the sports tape didn't answer on :${port}: see ${log}`);
  console.log(`sports tape: http://127.0.0.1:${port} (log ${path.relative(ROOT, log)})`);
}
async function stop(port = PORT) {
  let s = null;
  try {
    s = JSON.parse(fs.readFileSync(pidFile(port), "utf8"));
  } catch {
    /* none */
  }
  if (!s) return console.log(`sports tape: nothing this tool started on :${port}`);
  if (process.platform === "win32") spawnSync("taskkill", ["/PID", String(s.pid), "/T", "/F"], { stdio: "ignore" });
  else {
    try {
      process.kill(s.pid);
    } catch {
      /* gone */
    }
  }
  fs.rmSync(pidFile(port), { force: true });
  console.log(`sports tape: stopped :${port}`);
}
/** The stand-in up on `port`, started in the background when nothing answers there. */
async function ensure(port = PORT) {
  if (!(await answers(port))) await start(port);
  return `http://127.0.0.1:${port}`;
}
async function status(port = PORT) {
  console.log(`sports tape :${port}: ${(await answers(port)) ? "up" : "down"}`);
  for (const [league, e] of Object.entries(readState().leagues)) {
    const t = read(e.tape);
    const moment = Date.now() - e.shiftMs;
    const w = weeksOf(t).find((x) => moment < x.end) ?? null;
    console.log(`  ${league.padEnd(34)} ${e.tape}  the tape's moment ${new Date(moment).toISOString().slice(0, 16)}Z${w ? ` (${w.label}: ${moment < w.first ? "to come" : "being played"})` : " (the season's over)"}`);
  }
}

module.exports = { read, summaryOf, summaryFor, weeksOf, leagueOf, register, drop, shiftOf, momentOf, moveBy, setShift, clockTo, forget, moveRows, sliceOf, serve, ensure, start, stop, answers, eastDay, PORT, GAME_MS, TAPE, CACHE_PREFIX, STATE };

if (require.main === module) {
  const args = process.argv.slice(2);
  const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
  const port = Number(opt("port", PORT));
  const cmd = args[0];
  const go = {
    serve: () => serve(port),
    start: () => start(port),
    stop: () => stop(port),
    status: () => status(port),
    weeks: () => {
      const t = read(opt("tape", TAPE));
      for (const w of weeksOf(t))
        console.log(`${String(w.n).padStart(2)} ${w.label.padEnd(24)} ${String(w.games.length).padStart(2)} games  ${w.days.map((d) => `${d.day} (${t.events.filter((e) => eastDay(Date.parse(e.at)) === d.day).length})`).join(", ")}`);
    },
  }[cmd];
  if (!go) {
    console.log(fs.readFileSync(__filename, "utf8").split("\n/* eslint")[0].replace(/^\/\/ ?/gm, ""));
    process.exitCode = cmd ? 1 : 0;
  } else
    Promise.resolve(go()).catch((e) => {
      console.error(e.message || e);
      process.exitCode = 1;
    });
}
