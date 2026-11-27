// Dev-only: a data snapshot for a design round (docs/DATA-SNAPSHOT.md). Everything ESPN sends for a league's screens, with real
// values, each field marked by whether the app reads it today, so a designer sees the whole menu (what's free, and what a design
// could ask for as a small add) without reading the readers. It asks ESPN through the app's own client
// (src/lib/server/sports/espn.ts: its URLs and its readers), with a fetch that keeps each answer and notes every field a reader
// touches. A game's summary also goes through the phone's live readers (src/lib/sports: the game's plays, its situation, its
// final). Public data, asked once, one call at a time with a short pause: about 15 calls a league.
//
//   node scripts/dev-test/data-snapshot.js [--leagues=football/nfl,baseball/mlb] [--team=football/nfl:6,baseball/mlb:10]
//       [--out=.ui-atlas/data-snapshot/<YYYY-MM-DD>]
//
// For each league: its scoreboard now (with its calendar), its teams, its standings, one team's schedule and roster and a search
// for it, the summaries of a finished game, the next game to play and a game on now when there is one, and the season of someone
// who played in the finished game. The team is --team's (MLB's default is the Yankees, the user's example), else the home side of
// the scoreboard's first game. In a sport of series, the team's schedule gives one too (the app's own rule,
// src/lib/sports/matchup.ts oneSeries; a June one first, the user's example), with its first day's scoreboard and first game. A
// league out of season whose schedule is all still to play (MLB in November: next season's) adds last season's, and its series.
//
// Where it lands: .ui-atlas/data-snapshot/<date>/ (ignored): <league>/<call>.raw.json (ESPN's answer), <call>.read.json (what the
// app makes of it), <call>.fields.txt (every field once: READ when the app touches it, how often it appears, an example), and
// index.md (each call's counts, and the fields the app doesn't read yet, grouped). Real athletes' names stay on this machine.
// Nothing here touches the database or the app server. Run it again any day: a new date, a new folder.
const fs = require("fs");
const path = require("path");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const pairs = (s) =>
  Object.fromEntries(
    String(s || "")
      .split(",")
      .filter(Boolean)
      .map((x) => [x.slice(0, x.lastIndexOf(":")), x.slice(x.lastIndexOf(":") + 1)])
  );
const LEAGUES = opt("leagues", "football/nfl,baseball/mlb").split(",").filter(Boolean);
const TEAMS = { "baseball/mlb": "10", ...pairs(opt("team")) };
const eastDay = (at) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(at));
const OUT = path.resolve(opt("out", path.join(__dirname, "..", "..", ".ui-atlas", "data-snapshot", eastDay(Date.now()))));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Every field a reader touches, by its path with arrays' indexes as [] ("events[].competitions[].venue.fullName").
function watch(value, seen) {
  const made = new WeakMap();
  const wrap = (v, at) => {
    if (v === null || typeof v !== "object") return v;
    if (made.has(v)) return made.get(v);
    const key = (t, k) => (Array.isArray(t) ? `${at}[]` : at ? `${at}.${k}` : k);
    const px = new Proxy(v, {
      get(t, k, r) {
        const got = Reflect.get(t, k, r);
        if (typeof k === "symbol" || !Object.prototype.hasOwnProperty.call(t, k) || (Array.isArray(t) && k === "length")) return got;
        seen.add(key(t, k));
        return wrap(got, key(t, k));
      },
      has(t, k) {
        if (typeof k === "string" && Object.prototype.hasOwnProperty.call(t, k)) seen.add(key(t, k));
        return Reflect.has(t, k);
      },
    });
    made.set(v, px);
    return px;
  };
  return wrap(value, "");
}

// The app's fetch, kept: each answer recorded (its body, and the fields read from it), the body handed on watched.
const answers = [];
let label = "";
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init = {}) => {
  const { cache, ...rest } = init || {};
  if (answers.length) await sleep(300);
  const res = await realFetch(String(url), rest);
  const text = await res.text();
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    raw = undefined;
  }
  const rec = { label, url: String(url), status: res.status, bytes: text.length, raw, seen: new Set() };
  answers.push(rec);
  return {
    ok: res.ok,
    status: res.status,
    json: async () => {
      if (raw === undefined) throw new SyntaxError("not JSON");
      return watch(raw, rec.seen);
    },
  };
};

const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const { espn, readScoreboard } = jiti("../../src/lib/server/sports/espn.ts");
const { sportOf, storedGame } = jiti("../../src/lib/sports/index.ts");
const { headerTeams, isFinal, rosterOf } = jiti("../../src/lib/sports/sport.ts");
const { situationOf } = jiti("../../src/lib/sports/situation.ts");
const { oneSeries } = jiti("../../src/lib/sports/matchup.ts");

// One call: what it's for, what the app made of it, and the answers it took.
async function call(calls, name, what, fn) {
  label = name;
  const from = answers.length;
  let read = null;
  let error = null;
  try {
    read = await fn();
  } catch (e) {
    error = e?.message ?? String(e);
  }
  const c = { name, what, read, error, got: answers.slice(from) };
  calls.push(c);
  console.log(`[snapshot] ${name}: ${c.got.length} answer(s)${error ? `, error: ${error}` : ""}`);
  return c;
}

// A reader run on an answer already had, its reads noted with the answer's (a summary read by the phone's readers too).
function alsoRead(rec, fn) {
  try {
    return fn(watch(rec.raw, rec.seen));
  } catch (e) {
    return { error: e?.message ?? String(e) };
  }
}

// A game's summary, read as the server reads it (its box score, its stored final) and as the phone does (its plays, situation).
async function summary(calls, p, league, name, what, ev) {
  const sport = sportOf(league);
  const c = await call(calls, name, `${what}: ${ev.name} (${ev.at ? eastDay(ev.at) : "no date"}, ${ev.state})`, () => p.boxScore(league, ev.id));
  const rec = c.got[0];
  if (!rec?.raw) return c;
  c.read = {
    boxScore: c.read,
    stored: alsoRead(rec, (r) => storedGame(sport, r)),
    situation: alsoRead(rec, (r) => situationOf(r)),
    plays: alsoRead(rec, (r) => sport.timeline(r)),
    header: alsoRead(rec, (r) => headerTeams(r)),
    final: alsoRead(rec, (r) => isFinal(r)),
    people: alsoRead(rec, (r) => [...rosterOf(r)].length),
  };
  return c;
}

const opponent = (g, team) => g.competitors.find((c) => c.team && c.team.id !== team)?.team ?? null;

async function snapLeague(league) {
  const p = espn();
  const calls = [];
  const cal = await call(calls, "scoreboard", "the league's scoreboard now (the current week or day), and its season calendar", () => p.calendar(league));
  const board = cal.got[0];
  const events = board?.raw ? alsoRead(board, (r) => readScoreboard(league, r)) : [];
  cal.read = { calendar: cal.read, events };
  const year = board?.raw?.leagues?.[0]?.season?.year ?? new Date().getFullYear();
  const team = TEAMS[league] ?? events[0]?.competitors?.find((c) => c.home)?.team?.id ?? null;

  await call(calls, "teams", "every team in the league", () => p.teams(league));
  await call(calls, "standings", "the standings, grouped as the league groups them", () => p.standings(league));
  const sched = team ? await call(calls, "schedule", `team ${team}'s schedule, as ESPN gives it now`, () => p.schedule(league, team)) : null;

  const list = Array.isArray(events) ? events : [];
  const finished = list.find((e) => e.state === "post" && e.final);
  let next = list.find((e) => e.state === "pre");
  const live = list.find((e) => e.state === "in");
  const season = finished?.season ?? year;
  // Out of season: nothing on the board still to play, and its last game days ago (MLB's World Series, in November).
  const outOfSeason = !list.some((e) => e.state !== "post") && list.every((e) => !e.at || Date.now() - Date.parse(e.at) > 3 * 86_400_000);

  // A series (the app's own rule, oneSeries): a June one first (the user's example), else the next still to play; with its first
  // day's scoreboard and its first game's summary. None in a sport whose teams meet once (the NFL's).
  const seriesOf = async (games, tag) => {
    if (!team || !games?.length) return null;
    const groups = [];
    for (const g of games) {
      const last = groups[groups.length - 1];
      if (last && oneSeries(last[last.length - 1], g, team)) last.push(g);
      else groups.push([g]);
    }
    const many = groups.filter((s) => s.length > 1);
    const june = many.filter((s) => s[0].at && eastDay(s[0].at).slice(5, 7) === "06");
    const pick = june.find((s) => s.length === 3) ?? june[0] ?? many.find((s) => s.some((g) => g.state === "pre")) ?? many[0];
    if (!pick) return null;
    const first = eastDay(pick[0].at);
    calls.push({
      name: `series${tag}`,
      what: `a series, worked out by the app's own rule (oneSeries): ${pick.length} games against ${opponent(pick[0], team)?.name ?? "?"}, ${first} to ${eastDay(pick[pick.length - 1].at)}`,
      read: pick,
      error: null,
      got: [],
    });
    await call(calls, `day${tag}`, `the league's scoreboard on ${first}, the series' first day`, () => p.eventsOn(league, first));
    await summary(calls, p, league, `summary-series${tag}`, "the series' first game", pick[0]);
    return pick;
  };
  await seriesOf(sched?.read, "");
  // A schedule all still to play (next season's, out already): last season's too, for a finished day and series.
  if (outOfSeason && team && sched?.read?.length && sched.read.every((g) => g.state === "pre")) {
    const y = (sched.read[0].season ?? year) - 1;
    const last = await call(calls, `schedule-${y}`, `team ${team}'s ${y} regular season`, () => p.schedule(league, team, { season: y, type: 2 }));
    await seriesOf(last.read, `-${y}`);
  }
  next ??= sched?.read?.find((g) => g.state === "pre");

  const roster = team ? await call(calls, "roster", `team ${team}'s roster`, () => p.roster(league, team)) : null;
  const named = calls.find((c) => c.name === "teams")?.read?.teams?.find((t) => t.id === team)?.name;
  if (named) await call(calls, "search", `ESPN's search for "${named}"`, () => p.find(named));

  const final = finished ? await summary(calls, p, league, "summary-final", "a finished game", finished) : null;
  if (next && !calls.some((c) => c.read?.boxScore?.event === next.id)) await summary(calls, p, league, "summary-next", "the next game to play", next);
  if (live) await summary(calls, p, league, "summary-live", "a game on now", live);
  // One player's season: someone in the finished game's box score (so someone who played), else the roster's first.
  const box = final?.read?.boxScore;
  const played = box?.teams?.flatMap((t) => t.tables ?? []).flatMap((tb) => tb.rows ?? []).find((r) => r.person?.id)?.person;
  const athlete = played ?? roster?.read?.find((r) => r.id);
  if (athlete) await call(calls, "player-season", `one player's season (${season}), someone who played in the finished game`, () => p.seasonStats(league, athlete.id, season));
  return { league, team, season, outOfSeason, calls, events: list };
}

// Every field of an answer once: how often it appears and up to two examples.
function fieldsOf(raw) {
  const m = new Map();
  const leaf = (at, v) => {
    const f = m.get(at) ?? { n: 0, ex: [] };
    f.n++;
    if (f.ex.length < 2 && v !== null && v !== "" && !f.ex.includes(v)) f.ex.push(v);
    m.set(at, f);
  };
  const walk = (v, at) => {
    if (v === null || typeof v !== "object") return leaf(at, v);
    if (Array.isArray(v)) {
      if (!v.length) leaf(`${at}[]`, null);
      for (const x of v) walk(x, `${at}[]`);
      return;
    }
    const ks = Object.keys(v);
    if (!ks.length) leaf(at, null);
    for (const k of ks) walk(v[k], at ? `${at}.${k}` : k);
  };
  walk(raw, "");
  return m;
}

const shown = (v) => JSON.stringify(typeof v === "string" && v.length > 70 ? `${v.slice(0, 67)}...` : v);
const isRead = (seen, at) => seen.has(at) || (at.endsWith("[]") && seen.has(at.slice(0, -2)));
const segments = (at) => at.match(/[^.]+/g) ?? [at];

function write(snap) {
  const dir = path.join(OUT, snap.league.replace("/", "-"));
  fs.mkdirSync(dir, { recursive: true });
  const md = [`## ${snap.league}`, "", `Team: ${snap.team ?? "none"}; season ${snap.season}${snap.outOfSeason ? "; out of season (nothing on its board still to play)" : ""}.`, ""];
  const at = (e) => (e.at ? new Date(e.at).toLocaleString("en-US", { timeZone: "America/New_York", weekday: "short", month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit" }) : "no time");
  const score = (e) => e.competitors.map((c) => `${c.team?.abbreviation ?? c.team?.name ?? "?"} ${c.score ?? ""}`.trim()).join(", ");
  if (snap.events.length) md.push("On the board now:", "", ...snap.events.map((e) => `- ${at(e)} ET: ${e.name} (${e.state}${e.state !== "pre" ? `: ${score(e)}` : ""}${e.note ? `; ${e.note}` : ""})`), "");
  for (const c of snap.calls) {
    fs.writeFileSync(path.join(dir, `${c.name}.read.json`), JSON.stringify(c.error ? { error: c.error, read: c.read } : c.read, null, 1));
    md.push(`### ${c.name}: ${c.what}`, "");
    if (c.error) md.push(`Error: ${c.error}`, "");
    if (!c.got.length) md.push(c.name === "series" ? "Worked out from the schedule; no call of its own." : "No answer.", "");
    c.got.forEach((rec, i) => {
      const base = c.got.length > 1 ? `${c.name}-${i + 1}` : c.name;
      if (rec.raw !== undefined) fs.writeFileSync(path.join(dir, `${base}.raw.json`), JSON.stringify(rec.raw, null, 1));
      const fields = rec.raw !== undefined ? fieldsOf(rec.raw) : new Map();
      const rows = [...fields].sort(([a], [b]) => a.localeCompare(b));
      const read = rows.filter(([at]) => isRead(rec.seen, at)).length;
      fs.writeFileSync(
        path.join(dir, `${base}.fields.txt`),
        [`# ${rec.url} (${rec.status}, ${Math.round(rec.bytes / 1024)} KB): ${rows.length} fields, ${read} read by the app`, ...rows.map(([at, f]) => `${isRead(rec.seen, at) ? "READ" : "    "}  ${at}  x${f.n}${f.ex.length ? `  ${f.ex.map(shown).join(" | ")}` : ""}`)].join("\n") + "\n"
      );
      md.push(`\`GET ${rec.url}\`: ${rec.status}, ${Math.round(rec.bytes / 1024)} KB, ${rows.length} fields, **${read} read by the app** (${base}.fields.txt)`, "");
      // Its sections at a glance: each top-level part, how many fields it has and how many the app reads.
      const parts = new Map();
      for (const [at] of rows) {
        const top = segments(at)[0];
        const s = parts.get(top) ?? { n: 0, read: 0 };
        s.n++;
        if (isRead(rec.seen, at)) s.read++;
        parts.set(top, s);
      }
      if (parts.size > 1) md.push(`Sections (fields, read): ${[...parts].map(([k, s]) => `\`${k}\` ${s.n}${s.read ? ` (${s.read} read)` : ""}`).join(" · ")}`, "");
      // The fields not read, grouped by where they sit (three levels down at most).
      const groups = new Map();
      for (const [at] of rows) {
        if (isRead(rec.seen, at)) continue;
        const s = segments(at);
        const g = s.slice(0, Math.min(3, s.length - 1)).join(".") || "(top)";
        const rest = s.slice(Math.min(3, s.length - 1)).join(".");
        groups.set(g, [...(groups.get(g) ?? []), rest]);
      }
      if (groups.size) {
        md.push("Not read yet:", "");
        for (const [g, rest] of [...groups].slice(0, 60)) md.push(`- \`${g}\`: ${rest.slice(0, 10).join(", ")}${rest.length > 10 ? `, and ${rest.length - 10} more` : ""}`);
        if (groups.size > 60) md.push(`- and ${groups.size - 60} more groups (the fields file has them all)`);
        md.push("");
      }
    });
  }
  return md.join("\n");
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const parts = [];
  for (const league of LEAGUES) parts.push(write(await snapLeague(league)));
  const head = [
    `# Data snapshot, ${eastDay(Date.now())}`,
    "",
    `Made by scripts/dev-test/data-snapshot.js at ${new Date().toISOString()}: ESPN's public API through the app's own client, ${answers.length} calls.`,
    "READ means a reader in the app touches the field today (src/lib/server/sports/espn.ts, and a summary's live readers in",
    "src/lib/sports). Everything else ESPN sends is listed too: a small add when a design wants it. What it means for design:",
    "docs/DATA-SNAPSHOT.md.",
    "",
  ];
  fs.writeFileSync(path.join(OUT, "index.md"), [...head, ...parts].join("\n"));
  console.log(`[snapshot] ${answers.length} calls; written to ${OUT}`);
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
