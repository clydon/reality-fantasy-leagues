// Dev-only: gameyourshow.com/play as built, on a phone whose clock and whose ESPN are ours: recorded games as ESPN would answer them at any
// moment of them. Required by check-play-alone.js and play-shots.js, not run by itself:
//
//   const { stage, recorded } = require("./play-stage");
//   const s = await stage({ games: [recorded("401873137")], now: <ms>, width: 390, height: 844 });
//     games: [{ ..., tape: (ms) => summary }]: what ESPN really answered at a moment, as it was recorded (record-espn-live.js), and not a finished game cut at it
//     before: (espn, context) => {} before the page is opened;  recorded("401809234", "basketball/nba"): another league's the page plays (src/play/sports.ts)
//     games: { event, summary, state? }: as they stand at the phone's own clock, moved by `state`: "post" (over), "pre" (still to come), "live"
//            (it began when the phone's clock says: `from`, ms of the game's timeline at `now`), "off" (called off)
//   s.page, s.context, s.asked (every request the page made: [{ host, path, at }]), s.errors
//   await s.run(ms)      the phone's clock on by that much, every timer in it fired, as fast as this PC can
//   s.espn.down = true   ESPN answers nothing (503), s.espn.refuses = true (403); s.signal(false) for no signal
//   s.espn.at()          the game's moment now;  s.espn.patch = (summary, event) => summary   what's answered, changed first
//   await s.look(false)  the phone put down (another app, a call, locked); s.look(true), picked up
//   await s.phone("#401873137")  another tab on the same phone;  await s.close()
//
// The recordings: tests/fixtures/espn/nfl-*.json, and the folder PLAY_GAMES (call-prompts-replay.js --keep saved it; else the one beside this
// checkout's sessions). What its players make a game comes from its leaders-nfl.json. Another league's: sports-season-tape.js's kept games (PLAY_TAPES; else
// where it keeps them on this PC), and what its players have made, from averages-<sport>-<league>.json beside them. Pictures (a.espncdn.com) are ESPN's own unless `pictures: false`.
const fs = require("fs");
const os = require("os");
const path = require("path");
const zlib = require("zlib");
const { open } = require("./browser");
const { serve } = require("../play/serve");
const replay = require("./espn-replay");

const ROOT = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src") } });
const { NFL, sportOf } = jiti("../../src/play/sports.ts");
const { clockAt, timesOf } = jiti("../../src/play/times.ts");
const sportFor = (g) => sportOf(g.league ?? NFL);
const FIXTURES = path.join(ROOT, "tests", "fixtures", "espn");
const WEEK = [process.env.PLAY_GAMES, path.join(ROOT, ".ui-atlas/midgame/week15"), path.join(ROOT, "..", "rfl-calls", ".ui-atlas/midgame/week15")].find((d) => d && fs.existsSync(d)) ?? null;

const TAPES = process.env.PLAY_TAPES ?? path.join(os.homedir(), ".gys", "small", "questions-sports", "tapes");
/** A kept game of another league's. (Its line is kept without what ESPN wraps the money in.) */
function tape(event, league) {
  const file = path.join(TAPES, league.replace("/", "-"), `${event}.json.gz`);
  if (!fs.existsSync(file)) throw new Error(`no kept game ${event} of ${league} (PLAY_TAPES=<dir>; sports-season-tape.js keeps them)`);
  const summary = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)));
  const line = summary.pickcenter?.[0];
  if (line) summary.pickcenter = [{ ...line, homeTeamOdds: { moneyLine: line.home, ...line.homeTeamOdds }, awayTeamOdds: { moneyLine: line.away, ...line.awayTeamOdds } }];
  return { event: String(event), league, summary };
}
/** A recorded game's summary, by its event. */
function recorded(event, league = NFL) {
  if (typeof league === "string" && league !== NFL) return tape(event, league);
  const file = [WEEK && path.join(WEEK, `${event}.json`), path.join(FIXTURES, `nfl-${event}.json`)].find((f) => f && fs.existsSync(f));
  if (!file) throw new Error(`no recording of ${event} (PLAY_GAMES=<dir>)`);
  return { event: String(event), summary: JSON.parse(fs.readFileSync(file, "utf8")) };
}
/** Every recorded NFL game there is here. */
const every = () => [...new Set([...(WEEK ? fs.readdirSync(WEEK).filter((f) => /^\d+\.json$/.test(f)).map((f) => f.slice(0, -5)) : []), ...fs.readdirSync(FIXTURES).flatMap((f) => /^nfl-(\d+)\.json$/.exec(f)?.[1] ?? [])])];

/** ESPN's page of what a team's players have made, from the league's leaders (or, without them, a middling player's for everyone in the box). */
const MADE = { "basketball/nba": ["game", "gamesPlayed", { PTS: "points", FGA: "fieldGoalsAttempted", "3PA": "threePointFieldGoalsAttempted", "3PM": "threePointFieldGoalsMade" }], "hockey/nhl": ["team", "games", { SOG: "shotsTotal", G: "goals", A: "assists" }] };
const totals = {};
function teamPage(team, games, league = NFL) {
  if (MADE[league]) {
    const [table, played, words] = MADE[league];
    const all = (totals[league] ??= JSON.parse(fs.readFileSync(path.join(TAPES, "..", `averages-${league.replace("/", "-")}.json`), "utf8")));
    const box = new Map(games.filter((g) => g.league === league).flatMap((g) => Object.values(sportFor(g).readBox(g.summary)?.people ?? {})).filter((p) => p.team === team && all[p.id]).map((p) => [p.id, p]));
    return { results: [{ name: table, leaders: [...box.values()].map((p) => ({ athlete: { id: p.id, displayName: p.name, position: { abbreviation: p.position } }, statistics: [{ name: "all", stats: [{ name: played, value: all[p.id].GP }, ...Object.entries(words).map(([k, name]) => ({ name, value: all[p.id][k] ?? 0 }))] }] })) }] };
  }
  const file = WEEK && path.join(WEEK, "leaders-nfl.json");
  const led = file && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")).people.filter((p) => p.team === team) : [];
  const box = games.filter((g) => !MADE[g.league]).flatMap((g) => Object.values(sportFor(g).readBox(g.summary)?.people ?? {})).filter((p) => p.team === team);
  const people = led.length ? led : box.map((p) => ({ id: p.id, name: p.name, position: p.position, games: 14, stats: { PYDS: (p.stats.PATT ?? 0) > 5 ? 3200 : 0, RYDS: (p.stats.RATT ?? 0) > 3 ? 700 : 0, RECYDS: (p.stats.TGT ?? 0) > 1 ? 700 : 0 } }));
  const table = (name, stat) => ({ name, leaders: people.filter((p) => p.stats[stat] > 0).map((p) => ({ value: p.stats[stat], athlete: { id: p.id, displayName: p.name, position: { abbreviation: p.position } }, statistics: [{ name: "general", stats: [{ name: "gamesPlayed", value: p.games ?? 14 }] }] })) });
  return { results: [table("passing", "PYDS"), table("rushing", "RYDS"), table("receiving", "RECYDS")] };
}

async function stage({ games = [], now = Date.parse("2026-12-22T20:00:00Z"), width = 390, height = 844, motion, pictures = true, hash = "", dir, video = null, url = null, before = null, board = null } = {}) {
  const site = url ? null : await serve({ port: 0, dir });
  const at0 = url ?? site.url;
  const t = await open({ width, height, motion, video });
  const { page, errors } = t;
  const context = page.context();
  await page.close();
  let clock = now;
  const espn = { down: false, noSignal: false, refuses: false, slow: 0, patch: null, games, at: (g = games[0]) => (g.from ?? 0) + (clock - now) };
  const asked = [];

  const bounds = (g) => (g.bounds ??= replay.bounds(g.summary, sportFor(g)));
  const start = (g) => Date.parse(g.summary.header?.competitions?.[0]?.date ?? "") || bounds(g).first;
  /** The game's page as of now. A live one's own times stay the recording's: the phone's clock is set to them. */
  const summaryOf = (g) => {
    if (g.tape) return g.tape(clock);
    if (g.state === "pre") return replay.asOf(g.summary, bounds(g).first - 60_000, { sport: sportFor(g) });
    if (g.state !== "live" && g.state !== "off") return g.summary;
    const s = replay.asOf(g.summary, g.state === "off" ? g.offAt : espn.at(g), { sport: sportFor(g) });
    if (g.state === "off" && espn.at(g) >= g.offAt) s.header.competitions[0].status = { period: 2, type: { name: "STATUS_POSTPONED", state: "post", completed: false, detail: "Postponed" } };
    return s;
  };
  const eventOf = (g) => {
    const s = summaryOf(g);
    const c = s.header.competitions[0];
    const plays = sportFor(g).timeline(s).filter((p) => !p.final);
    const last = plays[plays.length - 1];
    const [league, times] = [g.league ?? NFL, timesOf(g.league ?? NFL)];
    const by = (id) => Array.from({ length: times.parts }, (_, i) => i + 1).map((q) => plays.filter((p) => p.period <= q).at(-1)?.score[id] ?? 0).map((n, i, a) => ({ value: n - (a[i - 1] ?? 0) }));
    const state = c.status.type.state;
    // (As ESPN's own list has it: time left, whichever way the plays count it.)
    const shown = (last && clockAt(league, last)) ?? `${times.secs / 60}:00`;
    const [m, sec] = shown.split(":").map(Number);
    return {
      id: g.event,
      date: new Date(g.starts ?? start(g)).toISOString(),
      competitions: [{ status: { period: last?.period ?? 0, clock: m * 60 + sec, displayClock: shown, type: { name: state === "post" ? (c.status.type.completed === false ? "STATUS_POSTPONED" : "STATUS_FINAL") : last?.kind === "end-of-half" || (league !== NFL && times.parts === 4 && last?.kind === "period-end" && last.period === 2) ? "STATUS_HALFTIME" : league !== NFL && last?.kind === "period-end" ? "STATUS_END_PERIOD" : state === "in" ? "STATUS_IN_PROGRESS" : "STATUS_SCHEDULED", state, completed: state === "post" && c.status.type.completed !== false } }, broadcasts: [{ names: [g.channel ?? "CBS"] }], situation: last && state === "in" ? { lastPlay: { id: last.id } } : undefined, competitors: c.competitors.map((x) => ({ homeAway: x.homeAway, score: String(last?.score[String(x.team.id)] ?? 0), linescores: by(String(x.team.id)), team: { id: x.team.id, name: x.team.name ?? x.team.displayName.split(" ").pop(), color: x.team.color } })) }],
    };
  };

  await before?.(espn, context);
  const answerFor = (c) => c.route(/site(\.web)?\.api\.espn\.com/, async (route) => {
    const u = new URL(route.request().url());
    const cors = { "access-control-allow-origin": "*", "content-type": "application/json" };
    if (espn.noSignal) return route.abort("internetdisconnected");
    if (espn.slow) await new Promise((r) => setTimeout(r, espn.slow));
    if (espn.down || espn.refuses) return route.fulfill({ status: espn.refuses ? 403 : 503, headers: cors, body: "{}" });
    const say = (x) => route.fulfill({ status: 200, headers: cors, body: JSON.stringify(x) });
    if (board && /\/scoreboard$/.test(u.pathname)) return say(board(u.searchParams));
    if (/\/scoreboard$/.test(u.pathname)) return say({ season: { year: 2026 }, leagues: [{ calendar: [] }], events: games.filter((g) => !g.hidden && u.pathname.includes(`/sports/${g.league ?? NFL}/`)).map(eventOf) });
    if (/\/summary$/.test(u.pathname)) {
      const g = games.find((x) => x.event === u.searchParams.get("event"));
      if (!g) return route.fulfill({ status: 404, headers: cors, body: "{}" });
      const s = summaryOf(g);
      return say(espn.patch ? espn.patch(JSON.parse(JSON.stringify(s)), g.event) : s);
    }
    const team = /\/teams\/(\d+)\/athletes\/statistics$/.exec(u.pathname)?.[1];
    if (team) return say(teamPage(team, games, /\/sports\/(\w+\/[\w-]+)\/teams/.exec(u.pathname)?.[1]));
    return route.fulfill({ status: 404, headers: cors, body: "{}" });
  });
  await answerFor(context);
  if (!pictures) await context.route(/a\.espncdn\.com/, (r) => r.fulfill({ status: 404, body: "" }));

  const pages = [];
  const phone = async (at = hash) => {
    const p = await context.newPage();
    p.on("request", (r) => {
      const u = new URL(r.url());
      if (u.protocol !== "data:") asked.push({ host: u.host, path: u.pathname + u.search, method: r.method(), at: clock });
    });
    p.on("pageerror", (e) => errors.push(String(e)));
    // (The shows on the door are asked of www.gameyourshow.com alone: served from here, the page's own rule refuses it.)
    p.on("console", (m) => m.type() === "error" && !/Failed to load resource|net::ERR|\/api\/party\/shows/.test(m.text()) && errors.push(m.text()));
    await p.addInitScript(() => {
      let seen = "visible";
      Object.defineProperty(document, "visibilityState", { get: () => seen });
      Object.defineProperty(document, "hidden", { get: () => seen !== "visible" });
      window.__look = (on) => {
        seen = on ? "visible" : "hidden";
        document.dispatchEvent(new Event("visibilitychange"));
      };
    });
    await p.clock.install({ time: clock });
    await p.clock.pauseAt(clock + 1);
    await p.goto(at0 + at);
    pages.push(p);
    return p;
  };
  const first = await phone();
  const settle = (p) => p.evaluate(() => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); }));
  const s = {
    page: first,
    context,
    errors,
    asked,
    espn,
    site,
    phone,
    answerFor,
    /** A game's plays as ESPN has them now. */
    playsNow: (g) => sportFor(g).timeline(summaryOf(g)).filter((p) => !p.final),
    teamPage: (id, league) => teamPage(String(id), games, league),
    now: () => clock,
    /** The clock on by `ms`, in steps small enough that what ESPN's asked for is answered as of when it was. */
    run: async (ms, { step = 1000, pages: on = pages } = {}) => {
      for (let left = ms; left > 0; left -= step) {
        const by = Math.min(step, left);
        clock += by;
        for (const p of on.filter((x) => !x.isClosed())) {
          await p.clock.runFor(by);
          await settle(p);
        }
      }
    },
    /** No signal, or signal again: Playwright's offline doesn't stop what a route answers. */
    signal: async (on) => {
      espn.noSignal = !on;
      await context.setOffline(!on);
    },
    /** The phone put down (another app, a call, locked), and picked up. */
    look: async (on, p = first) => {
      await p.evaluate((x) => window.__look(x), on);
      await settle(p);
    },
    /** Real time for what's drawn (pictures, a slide), the clock where it is. */
    draw: (ms = 500) => new Promise((r) => setTimeout(r, ms)),
    close: async () => {
      await t.close();
      await site?.close();
    },
  };
  return s;
}
module.exports = { stage, recorded, every, teamPage, WEEK, jiti };
