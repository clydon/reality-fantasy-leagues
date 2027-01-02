// Dev-only fixture: a real NFL game replayed as if it's on now, for a sport's live view (docs/PLAN-live-view.md slices 1-2). The
// stand-in ESPN (fake-espn.js) answers a recorded game (tests/fixtures/espn/nfl-401872958.json, 49ers and Cardinals) as of a replay
// clock that runs in real time (or faster) from `into` minutes after its first play, renamed onto a stand-in league so nothing it
// makes is a real league's: "football/zt-live", the "ZT 49ers" at home to the "ZT Cardinals". On new-fixture.js's couch (alex, riley,
// jordan, sam), alex starts a Pick'em on the game before it "starts" (through the real route: POST /api/sports/start), and then
// the game is moved to having started `into` minutes ago, as a live Sunday has it.
//
//   const live = require("./sport-live-fixture");
//   const world = await live.up(pool, { into: 70, speed: 1, sport: "nfl" });   // into: minutes past the first play (less than none: that long before it, still to come); speed: 1 real
//                                                    // time, 60 fast; sport: "nfl" (49ers-Cardinals), "mlb" (Red Sox at Yankees), "nba", "nhl"
//                                                    // game: another of the sport's recordings in tests/fixtures/espn/ in place of
//                                                    // its default ("nfl-401873105.json": Bills at Patriots, 2026-12-06, 26-24, the
//                                                    // couch's game; record one with record-espn.js, one call, the game final)
//                                                    // from: the replay's first moment (ms) in place of `into`; threads: real threads
//                                                    // to say again with it; summary: a recording itself, not a file's;
//                                                    // before: called before kickoff, to make more on it (watch-along-game.js)
//                                                    // over: minutes since its last play, in place of into: the game's final
//                                                    // (ESPN and the stored rows say so), for a game watched after it ended
//                                                    // seasons: ["matchup", "slate"]: the couch plays the game on these too, as
//                                                    // production's couch did on 2026-12-03 ("matchup": the game added as a season
//                                                    // of its own, then a Pick'em on it; "slate": the league's season week by week,
//                                                    // This week's Pick'em), all before kickoff. world.others has each one's ids.
//                                                    // also: ["squares", "short"]: more of alex's games on it, by the rail's ids, or
//                                                    // with more to the start ({ game: "short", pace: "own" }); world.also has each one's ids
//                                                    // before: async (w) => ..., what else happens before kickoff (someone joins, picks):
//                                                    // w has the couch, the headers, the league, the event, the sides and the games so far
//                                                    // named: { name, short }, what the stand-in league goes by in a picture ("NFL")
//                                                    // averages: what everybody's made this season, { <athlete>: { GP: 30, PTS: 812, ... } } by the sport's own
//                                                    // stats: the stand-in's list of the league's players says it, as ESPN's does (check-sport-questions.js)
//                                                    // tape: (ms) => what ESPN had answered by then (espn-tape.js's .at), for a game recorded while it was on
//   Once it's on, each season's status is what production's hourly job makes it (matchup.ts seasonStatuses: airing once begun), so
//   a one-game season reads as production reads it an hour after kickoff (it was left upcoming before 2026-12-03, which hid
//   "The season's over" from Make a game on the game on now).
//   world.headers  ({ "x-gys-sports": <stand-in> }: give it to browser.js open() so the app's sports reads go to the stand-in; with
//                  `reddit: true`, "x-gys-reddit" too: fake-reddit.js, the home team's subreddit's game thread at the recording's times)
//   world.league, world.event, world.home, world.away, world.couchId, world.replay (fake-espn's: .at(), .set(at), .pause())
//   world.stateAt(ms) (the recording's GameState at a replay moment, from the app's own sport code: what a check expects)
//   await live.down(pool, world)
//
// Needs the dev server (BASE) running this checkout, and a local database (refused otherwise). Every row is keyed on the
// football/zt-live league (its league show, season, games, events, follows, chat) and new-fixture's zt_nd_ people; down removes them,
// and up clears any left by a run that died. Shares new-fixture's couch: never run beside another check on it.
require("dotenv").config({ path: ".env.local", quiet: true });
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
const { api: signIn } = require("./browser");
const fixture = require("./new-fixture");
const fakeEspn = require("./fake-espn");
const fakeReddit = require("./fake-reddit");
const { bounds } = require("./espn-replay");

// Each sport's recording on its own stand-in league (`sport`: "nfl", the default; "mlb" a Wild Card game, Red Sox at Yankees, for
// baseball's half-innings and first pitch; "nba" and "nhl").
const SPORTS = {
  nfl: { league: "football/zt-live", file: "nfl-401872958.json", teams: "nfl-teams.json", name: "ZT Live Football", short: "ZTLF" },
  mlb: { league: "baseball/zt-live", file: "mlb-401907924.json", teams: "mlb-teams.json", name: "ZT Live Baseball", short: "ZTLB" },
  nba: { league: "basketball/zt-live", file: "nba-401909093.json", teams: "nba-teams.json", name: "ZT Live Basketball", short: "ZTLK" },
  nhl: { league: "hockey/zt-live", file: "nhl-401892547.json", teams: "nhl-teams.json", name: "ZT Live Hockey", short: "ZTLH" },
};
const LEAGUES = Object.values(SPORTS).map((x) => x.league);
const LEAGUE = SPORTS.nfl.league;
const MIN = 60_000;
const H = 60 * MIN;

/** Every row of the fixture's own (the league's show and everything on it), and new-fixture's people's settings put back. */
async function cleanup(pool) {
  const { rows: shows } = await pool.query("SELECT id, slug FROM shows WHERE sports_league LIKE ANY($1::text[])", [LEAGUES.map((l) => `%:${l}`)]);
  if (shows.length) {
    await pool.query("DELETE FROM leagues WHERE state->'settings'->>'showId' = ANY($1::text[])", [shows.map((s) => s.slug)]);
    await pool.query("DELETE FROM season_events WHERE league = ANY($1::text[])", [LEAGUES]);
    await pool.query("DELETE FROM shows WHERE id = ANY($1::uuid[])", [shows.map((s) => s.id)]);
  }
  // (sports_plays: a check that keeps the final leaves the whole game's plays, and the next one's parts would have begun before it did.)
  for (const t of ["sports_events", "sports_plays", "team_follows", "league_follows", "sports_recordings", "league_chat_reads"]) await pool.query(`DELETE FROM ${t} WHERE league = ANY($1::text[])`, [LEAGUES]);
  for (const t of ["sports_watching", "sports_laps", "midgame_asks", "midgame_calls"]) await pool.query(`DELETE FROM ${t} WHERE league = ANY($1::text[])`, [LEAGUES]).catch(() => {});
  await pool.query("DELETE FROM chat_messages WHERE sports_league = ANY($1::text[])", [LEAGUES]);
  // The stand-in Reddit's threads, kept by the reader (migration 0461): ids start "zt".
  await pool.query("DELETE FROM reddit_threads WHERE id LIKE 'zt%'").catch(() => {});
  await pool.query("DELETE FROM sports_cache WHERE key LIKE 'zt-standin:%'");
}

/**
 * A team's players, so the season has a cast and a pool can be picked (round 19: every made pool's pick was empty, "Add the cast
 * first"): the recorded 2026 NFL's roster for the team (espn-snapshot.js's file, local and ignored: positions and headshots), else
 * the recording's box score's players, each at the position their stat groups say (a passer a QB, a rusher an RB, ...).
 */
function rosterOf(s, teamId, which) {
  const snap = path.join(__dirname, "..", "..", ".ui-atlas", "fixtures", "espn", "football-nfl-2026-11-15.json");
  if (which === "nfl" && require("fs").existsSync(snap)) {
    const t = (JSON.parse(require("fs").readFileSync(snap, "utf8")).teams ?? []).find((x) => String(x.id) === String(teamId));
    if (t?.roster?.length) return t.roster;
  }
  const POS = { passing: ["Quarterback", "QB"], rushing: ["Running Back", "RB"], receiving: ["Wide Receiver", "WR"], defensive: ["Linebacker", "LB"], interceptions: ["Cornerback", "CB"], kicking: ["Place Kicker", "PK"], punting: ["Punter", "P"], batting: ["Designated Hitter", "DH"], pitching: ["Pitcher", "P"] };
  // Basketball's and hockey's box scores say each player's own (without it nobody could be drafted: "more than the 0 who can be drafted").
  // (Baseball's own, its C a catcher.)
  const SAID = which === "mlb" ? { P: "Pitcher", C: "Catcher", "1B": "First Baseman", "2B": "Second Baseman", "3B": "Third Baseman", SS: "Shortstop", LF: "Left Fielder", CF: "Center Fielder", RF: "Right Fielder", DH: "Designated Hitter" } : { G: "Guard", PG: "Point Guard", SG: "Shooting Guard", F: "Forward", SF: "Small Forward", PF: "Power Forward", C: "Center", LW: "Left Wing", RW: "Right Wing", D: "Defense" };
  const at = (a) => a.athlete.position ?? a.position;
  const out = new Map();
  for (const t of s.boxscore?.players ?? []) {
    if (String(t.team?.id) !== String(teamId)) continue;
    for (const g of t.statistics ?? []) {
      const [position, abbr] = POS[g.name] ?? ["Athlete", "ATH"];
      for (const a of g.athletes ?? []) if (!out.has(a.athlete.id)) out.set(a.athlete.id, { id: String(a.athlete.id), name: a.athlete.displayName, ...(SAID[at(a)?.abbreviation] ? { position: SAID[at(a).abbreviation], abbr: at(a).abbreviation } : { position, abbr }) });
    }
  }
  return [...out.values()];
}

/** A season's totals ({ <athlete>: { GP, PTS, ... } }) as ESPN's list of a league's players has them, for whoever's on these two teams: each number where the sport reads it from (SportLeaders.espn). */
function seasonsPage(sport, totals, teams) {
  const def = sport.leaders.espn;
  const at = [...Object.entries(def.fields).filter(([, f]) => typeof f === "string"), ["GP", def.asks[0].games]].map(([key, f]) => [key, ...f.split(".")]);
  const cats = [...new Set(at.map(([, cat]) => cat))].map((name) => ({ name, keys: at.filter((x) => x[1] === name) }));
  const athletes = teams.flatMap((t) =>
    t.roster.filter((p) => totals[p.id]?.GP).map((p) => ({
      athlete: { id: p.id, displayName: p.name, shortName: p.name.replace(/^(\w)\S* /, "$1. "), teamId: t.id, teamShortName: t.abbreviation, position: { abbreviation: p.abbr } },
      categories: cats.map((c) => ({ name: c.name, values: c.keys.map(([key]) => totals[p.id][key] ?? 0) })),
    }))
  );
  return { requestedSeason: { year: 2026, displayName: "2026-27" }, categories: cats.map((c) => ({ name: c.name, names: c.keys.map((x) => x[2]) })), athletes };
}

/** The recording on the stand-in league, its teams' names marked ZT. */
function recording(LEAGUE, file, summary = null) {
  const s = structuredClone(summary ?? require(path.join(__dirname, "..", "..", "tests", "fixtures", "espn", file)));
  const event = String(s._recorded?.event ?? "401872958");
  s._recorded = { ...s._recorded, league: LEAGUE, event };
  for (const c of s.header.competitions[0].competitors) {
    const t = c.team;
    t.displayName = `ZT ${t.displayName.split(" ").slice(-1)[0]}`;
    t.shortDisplayName = t.displayName.replace(/^ZT /, "");
  }
  // The Players card's statuses (live-status.ts; the recording has no injury report and only "was injured" notes): a stand-in report
  // before the game (a 49ers QB questionable, a Cardinals receiver out, one on injured reserve), and two Injury Updates after plays
  // the recording already has (Evans questionable to return, Halton ruled out), so a check sees each kind arrive at its moment.
  if (s.boxscore?.players?.length && /football/.test(LEAGUE)) {
    const side = (abbr) => s.boxscore.players.find((x) => x.team.abbreviation === abbr);
    const athlete = (abbr, name) => side(abbr)?.statistics.flatMap((t) => t.athletes ?? []).find((a) => a.athlete.displayName.endsWith(name))?.athlete;
    const purdy = athlete("SF", "Purdy");
    const sf = side("SF")?.team.id;
    const ari = side("ARI")?.team.id;
    s.injuries = [
      { team: { id: sf }, injuries: [...(purdy ? [{ status: "Questionable", athlete: { id: purdy.id, displayName: purdy.displayName, position: { abbreviation: "QB" } }, details: { type: "Toe" } }] : []), { status: "Injured Reserve", athlete: { id: "zt-ir-1", displayName: "Zed Reserve", position: { abbreviation: "WR" } }, details: { type: "Knee" } }] },
      { team: { id: ari }, injuries: [{ status: "Out", athlete: { id: "zt-out-1", displayName: "Zane Sidelined", position: { abbreviation: "WR" } }, details: { type: "Hamstring" } }] },
    ];
    const plays = (s.drives?.previous ?? []).flatMap((d) => d.plays ?? []);
    const after = (re, words) => {
      const i = plays.findIndex((p) => re.test(p.text ?? ""));
      if (i >= 0 && plays[i + 1]) plays[i + 1].text = `${plays[i + 1].text} ** Injury Update: ${words}`;
    };
    after(/SF-M\.Evans was injured/, "SF-M.Evans is questionable to return.");
    after(/SF-G\.Halton was injured/, "SF-G.Halton has been ruled out.");
  }
  return { s, event };
}

/** `signedIn`: signs somebody in some other way than at the dev server (in-process.js: no server at all), as browser.js's api answers. */
async function up(pool, { signedIn = signIn, into: asked = 70, speed = 1, sport: which = "nfl", game = null, reddit = false, over = null, seasons = [], also = [], from: fromAt = null, threads = null, summary = null, before = null, named = null, averages = null, tape = null } = {}) {
  let into = asked;
  const SP = SPORTS[which] && { ...SPORTS[which], ...(named ?? {}) };
  if (!SP) throw new Error(`no recording for ${which}: ${Object.keys(SPORTS).join(", ")}`);
  const LEAGUE = SP.league;
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(process.env.AUTH_DATABASE_URL || "")) throw new Error("sport-live-fixture runs against a local database only");
  await cleanup(pool);
  const fx = await fixture.up(pool);
  const { s, event } = recording(LEAGUE, game ?? SP.file, summary);
  const comp = s.header.competitions[0];
  const homeC = comp.competitors.find((c) => c.homeAway === "home");
  const awayC = comp.competitors.find((c) => c.homeAway === "away");
  const colours = Object.fromEntries((require(path.join(__dirname, "..", "..", "tests", "fixtures", "espn", SP.teams)).sports?.[0]?.leagues?.[0]?.teams ?? []).map((x) => [x.team.id, x.team.color]));
  const team = (c) => ({ id: String(c.team.id), name: c.team.displayName, short: c.team.shortDisplayName, location: `ZT ${c.team.location ?? ""}`.trim(), abbreviation: c.team.abbreviation, league: LEAGUE, color: colours[c.team.id] ?? null, roster: rosterOf(s, c.team.id, which) });
  const teams = [team(homeC), team(awayC)];
  // Before it starts, so a game can be started on it; moved to started below.
  const ev = { league: LEAGUE, id: event, at: new Date(Date.now() + 2 * H).toISOString(), home: teams[0].id, away: teams[1].id, state: "pre", network: "FOX" };
  const D = 24 * H;
  const day = (ms) => `${new Date(ms).toLocaleDateString("en-CA", { timeZone: "America/New_York" })}T08:00Z`;
  const w = Date.now() - 3 * D;
  const weeks = Array.from({ length: 18 }, (_, i) => ({ type: 2, label: `Week ${i + 1}`, from: day(w + (i - 11) * 7 * D), to: day(w + (i - 10) * 7 * D) }));
  // Football's calendar is weeks; the others', game days (every day a month either side).
  const days = Array.from({ length: 61 }, (_, i) => day(Date.now() + (i - 30) * D).slice(0, 10));
  const calendar = which !== "nfl" ? { season: 2026, label: "2026", now: 2, days, stages: [{ type: 2, name: "Regular Season", from: day(Date.now() - 30 * D), to: day(Date.now() + 30 * D) }] } : { season: 2026, label: "2026", now: 2, weeks, stages: [{ type: 2, name: "Regular Season", from: weeks[0].from, to: weeks[17].to }] };
  // The two teams' players' seasons, so a pick shows the picker with faces and numbers as production's does (the user, 2026-12-04,
  // round 20's story: a pool's pick fell back to names alone on the stand-in, which had no numbers).
  const snap = path.join(__dirname, "..", "..", ".ui-atlas", "fixtures", "espn", "football-nfl-2026-11-15.json");
  const board = which === "nfl" && require("fs").existsSync(snap) ? require("./espn-snapshot").leadersFrom(JSON.parse(require("fs").readFileSync(snap, "utf8")), { teamIds: teams.map((t) => t.id) }) : null;
  const seasonsOf = averages ? seasonsPage(jiti("../../src/lib/sports/index.ts").sportOf(LEAGUE), averages, teams) : board;
  const espn = await fakeEspn.start({ teams, leagues: [{ league: LEAGUE, name: SP.name, short: SP.short }], events: [ev], calendars: { [LEAGUE]: calendar }, ...(seasonsOf ? { leaders: { [LEAGUE]: seasonsOf } } : {}) });
  const headers = { "x-gys-sports": espn.url };
  const { pool: appPool } = jiti("../../src/lib/server/db.ts");
  const { leagueShow } = jiti("../../src/lib/server/sports/matchup.ts");
  await leagueShow(appPool, "espn", LEAGUE, "", null, { name: SP.name, short: SP.short });
  const alex = await signedIn({ user: fixture.username("alex"), pass: fixture.PASSWORD, headers });
  const started = await alex.call("POST", `/api/sports/start?couch=${fx.couchId}`, { league: LEAGUE, team: teams[0].id, games: [event], game: "pickem", tell: false });
  if (started.status !== 200) throw new Error(`couldn't start a Pick'em on the game: ${started.status} ${JSON.stringify(started.body).slice(0, 300)}`);
  // More of alex's games on it (`also`: the rail's ids, "squares", "short": a draft), so the overview has its chips.
  const more = [];
  for (const g of also) {
    const r = await alex.call("POST", `/api/sports/start?couch=${fx.couchId}`, { league: LEAGUE, team: teams[0].id, games: [event], tell: false, bots: 2, ...(typeof g === "string" ? { game: g } : g) });
    if (r.status !== 200) throw new Error(`couldn't start ${JSON.stringify(g)} on the game: ${r.status} ${JSON.stringify(r.body).slice(0, 300)}`);
    more.push(r.body);
  }
  // Its own page can be read while it's still to come, as ESPN's can: its teams and its players, nothing played.
  const sportOfIt = jiti("../../src/lib/sports/index.ts").sportOf(LEAGUE);
  const early = before ? espn.replay(s, { speed: 1, from: bounds(s, sportOfIt).first - 2 * H }) : null;
  // before: more made while it's still to come, by whoever calls this (watch-along-game.js: the couch's calls and squares).
  await before?.({ couchId: fx.couchId, headers, league: LEAGUE, event, teams, home: teams[0], away: teams[1], seasonId: started.body.seasonId, leagueId: started.body.leagueId, also: more });
  if (early) espn.replays.splice(espn.replays.indexOf(early), 1);
  // The other seasons the couch plays it on (`seasons`), each with a game of alex's, before kickoff as production's were.
  const others = {};
  for (const kind of seasons) {
    let r;
    if (kind === "matchup") {
      const add = await alex.call("POST", "/api/sports/add", { league: LEAGUE, team: teams[0].id, games: [event] });
      if (add.status !== 200) throw new Error(`couldn't add the game as its own season: ${add.status} ${JSON.stringify(add.body).slice(0, 300)}`);
      r = await alex.call("POST", `/api/sports/start?couch=${fx.couchId}`, { seasonId: add.body.seasonId, game: "pickem", only: true, tell: false });
    } else if (kind === "slate") r = await alex.call("POST", `/api/sports/start?couch=${fx.couchId}`, { league: LEAGUE, slate: {}, game: "pickem", only: true, tell: false });
    else throw new Error(`seasons: "matchup" or "slate", not ${kind}`);
    if (r.status !== 200) throw new Error(`couldn't start a game on the ${kind}: ${r.status} ${JSON.stringify(r.body).slice(0, 300)}`);
    others[kind] = { seasonId: r.body.seasonId, leagueId: r.body.leagueId };
  }
  // Now it's on: started `into` minutes before the replay's moment, the stand-in and the stored rows agreeing.
  const sport = jiti("../../src/lib/sports/index.ts").sportOf(LEAGUE);
  const b = bounds(s, sport);
  // The recording has no start of its own; ESPN's summary always does, over or not (espn-replay.js asOf adds one only while it's on).
  s.header.competitions[0].date ??= new Date(b.first).toISOString().replace(/:\d\d\.\d+Z$/, "Z");
  // Over: its last play `over` minutes ago, so its replay is past the end (the whole recording) and it's final.
  if (over != null) into = (b.end - b.first) / MIN + over;
  if (fromAt != null) into = (fromAt - b.first) / MIN;
  const from = b.first + into * MIN;
  const kickoff = new Date(Date.now() - into * MIN).toISOString();
  const done = over != null ? sport.reduce(sport.timeline(s), b.end, teams.map((t) => t.id)) : null;
  const state = done ? "post" : into < 0 ? "pre" : "in";
  Object.assign(ev, { at: kickoff, state, ...(done ? { score: [done.score[teams[0].id] ?? 0, done.score[teams[1].id] ?? 0] } : {}) });
  await pool.query("UPDATE sports_events SET starts_at = $2, state = $3 WHERE league = $1", [LEAGUE, kickoff, state]).catch(() => {});
  await pool.query("UPDATE season_events SET starts_at = $2 WHERE league = $1", [LEAGUE, kickoff]);
  // The game's episode airs at the kickoff too (the season's page reads it: Tonight, the strip).
  await pool.query(
    `UPDATE season_episodes ep SET air_at = $2 FROM season_events e WHERE e.league = $1 AND ep.season_id = e.season_id AND ep.number = e.episode`,
    [LEAGUE, kickoff]
  );
  await pool.query("DELETE FROM sports_cache WHERE key LIKE 'zt-standin:%'");
  // Each of its seasons as production's hourly job leaves it once the game's begun (airing; completed once over).
  const { rows: mine } = await pool.query("SELECT DISTINCT season_id FROM season_events WHERE league = $1", [LEAGUE]);
  await jiti("../../src/lib/server/sports/matchup.ts").seasonStatuses(new Date(), mine.map((x) => x.season_id));
  const r = espn.replay(s, { speed, from });
  // tape: what ESPN had answered by the moment (espn-tape.js), on the stand-in league as the rest of it is, and not a finished game cut at it.
  if (tape) r.tape = (at) => recording(LEAGUE, null, tape(at)).s;
  // The day's list of games has the score the recording's at, as ESPN's does: Home reads that one, the rest the game's own page. (Set by hand, once it's over, it stays.)
  if (!done) {
    const plays = sport.timeline(s);
    const ids = teams.map((t) => t.id);
    Object.defineProperty(ev, "score", {
      configurable: true,
      enumerable: true,
      get: () => ((x) => ids.map((id) => x.score[id] ?? 0))(sport.reduce(plays, r.at(), ids)),
      set: (value) => Object.defineProperty(ev, "score", { value, writable: true, configurable: true, enumerable: true }),
    });
  }
  // reddit: the home team's subreddit's game thread (the stand-in league reads as the NFL's or MLB's: subreddits.ts), its comments at
  // the recording's own times (a cheer just after each score, a line every 30 s from kickoff, one buried at -8, one deleted, one that
  // swears), each there only once the replay has reached it (a comment isn't there before it's written).
  let rd = null;
  if (reddit) {
    const sport2 = jiti("../../src/lib/sports/index.ts").sportOf(LEAGUE);
    const plays = sport2.timeline(s);
    const sub = jiti("../../src/lib/sports/subreddits.ts").subredditOf(LEAGUE, teams[0].abbreviation);
    const tid = "ztthread1";
    const list = [];
    let was = {};
    for (const p of plays) {
      if (p.final || !p.at) continue;
      if (teams.some((t) => (p.score[t.id] ?? 0) > (was[t.id] ?? 0))) list.push({ id: `zts${list.length}`, at: Date.parse(p.at) + 20_000, score: 60, body: `ZT cheer: what a score! (${list.length})` });
      if (Object.keys(p.score).length) was = p.score;
    }
    // Every 30 s: more than the newest 100 by the replay's moment, so a sync back to the start needs the kept copy (migration 0461).
    for (let t = b.first, k = 0; t < b.last; t += 30_000, k++) list.push({ id: `ztf${k}`, at: t, score: (k % 7) + 1, body: `ZT line ${k}: come on ${teams[0].short}` });
    list.push({ id: "ztbad", at: b.first + into * MIN - 120_000, score: -8, body: "ZT buried: this one's downvoted" });
    list.push({ id: "ztdel", at: b.first + into * MIN - 100_000, score: 30, body: "[deleted]" });
    list.push({ id: "ztswear", at: b.first + into * MIN - 90_000, score: 99, body: "ZT what the fuck was that call" });
    // The other side's game thread too (both teams' threads, the room's side switches): its own fans, every 45 s.
    const sub2 = jiti("../../src/lib/sports/subreddits.ts").subredditOf(LEAGUE, teams[1].abbreviation);
    const tid2 = "ztthread2";
    const list2 = [];
    for (let t = b.first + 15_000, k = 0; t < b.last; t += 45_000, k++) list2.push({ id: `ztg${k}`, at: t, score: (k % 5) + 2, body: `ZT away ${k}: let's go ${teams[1].short}` });
    // At most 50 a read (Reddit's 500, smaller), so keeping the thread whole takes its "more" pieces.
    rd = await fakeReddit.start({
      maxLimit: 50,
      threads: [
        { sub, id: tid, title: `Game Thread: ${teams[1].short} at ${teams[0].short}`, created: b.first - 10 * MIN },
        ...(sub2 && sub2 !== sub ? [{ sub: sub2, id: tid2, title: `Game Thread: ${teams[1].short} at ${teams[0].short}`, created: b.first - 9 * MIN }] : []),
      ],
      comments: { [tid]: list, [tid2]: list2 },
      upTo: () => r.at(),
    });
    headers["x-gys-reddit"] = rd.url;
  }
  // threads: real ones, at their own times (watch-along-game.js: { id, sub, title, comments }), as Reddit answers them.
  if (threads) {
    rd = await fakeReddit.start({ threads: threads.map((t) => ({ id: t.id, sub: t.sub, title: `Game Thread: ${teams[1].short} at ${teams[0].short}`, created: b.first - 10 * MIN })), comments: Object.fromEntries(threads.map((t) => [t.id, t.comments])), upTo: () => r.at() });
    headers["x-gys-reddit"] = rd.url;
  }
  return {
    espn,
    headers,
    league: LEAGUE,
    event,
    home: teams[0],
    away: teams[1],
    couchId: fx.couchId,
    seasonId: started.body.seasonId ?? null,
    leagueId: started.body.leagueId ?? null,
    others,
    also: more,
    replay: r,
    reddit: rd,
    // The recording's own moments (a GameClock's `at`): its first and last plays.
    first: b.first,
    last: b.last,
    stateAt: (at) => sport.reduce(sport.timeline(require("./espn-replay").asOf(s, at, { sport })), at, teams.map((t) => t.id)),
    appPool,
  };
}

/** The Game-night draft drafted before the start, each person's turn the best ranked left (its computer players take their own). `w` is what `before` is given, `d` one of its games, `others` whoever else is in it, signed in. */
async function drafted(pool, w, d, others = {}) {
  const alex = await signIn({ user: fixture.username("alex"), pass: fixture.PASSWORD, headers: w.headers });
  const url = `/api/seasons/${d.seasonId}/draft`;
  const st = await alex.call("POST", url, { leagueId: d.leagueId, action: "start" });
  if (st.status !== 200) throw new Error(`the draft didn't open: ${st.status} ${JSON.stringify(st.body).slice(0, 200)}`);
  const seats = new Map((await pool.query(`SELECT m.player_id, u.username FROM league_memberships m JOIN "user" u ON u.id = m.user_id WHERE m.league_id = $1`, [d.leagueId])).rows.map((x) => [x.player_id, x.username]));
  for (let i = 0; i < 60; i++) {
    const g = ((await alex.call("GET", `${url}?couch=${w.couchId}`)).body.games ?? []).find((x) => x.leagueId === d.leagueId);
    if (!g || g.phase !== "live") return;
    const who = seats.get(g.turns[g.made]);
    const left = g.cast.filter((f) => !(g.owners?.[f.id] ?? []).length).sort((x, y) => (x.rank ?? 999) - (y.rank ?? 999));
    for (const f of who ? left.slice(0, 5) : []) if ((await (Object.entries(others).find(([x]) => fixture.username(x) === who)?.[1] ?? alex).call("POST", url, { leagueId: d.leagueId, action: "pick", castawayId: f.id, n: g.made + 1 })).status === 200) break;
    if (!who) await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error("the draft never finished");
}

async function down(pool, world) {
  await world?.espn?.close().catch(() => {});
  await world?.reddit?.close().catch(() => {});
  await world?.appPool?.end?.().catch(() => {});
  await cleanup(pool);
  await fixture.down(pool);
}

module.exports = { up, down, drafted, LEAGUE, SPORTS };
