// Dev-only: a categories season on a sport's live watch along (lane 6 part 40, S4's chip and door; tools/game-types/catalog.cjs
// `categories`). sports-cats-world.js's seasons are the gameplay bench's (provider zt-gb), which no live view reads: this takes one
// of its worlds and links the season's next week to a stand-in ESPN game under way (fake-espn.js), so the week's game has a matchup to
// watch and the couch's games on it are the season's:
//   - its next week's game (season_events, the first episode not final) relinked to the stand-in's event (espn, its --link league:
//     the local `nba` show holds espn:basketball/nba, so the world is up on basketball/wnba), begun 40 minutes ago, the 3rd quarter;
//   - basketball (lane 6 part 42, S4's live line): the stand-in serves the game's plays so far as ESPN writes them (fake-espn.js
//     basketballPlays, seeded, adding up to the header's score, with a box of who's on each side), on athletes that are the season's castaways: each season_cast row
//     given an espn provider id (976xxxx; the stand-in's league), half on each side, so a live line is the plays added up and the
//     week's categories so far are read (MatchupLogic.weekSoFar); `down` takes the espn ids off again. Baseball (lane 6 part 45): a
//     recorded MLB game's plays through the middle of the 5th, on the season's castaways (up() below), so roto reads at your moment;
//     football (lane 6 part 47: sports-cats-world.js --games=bb, best ball on football/nfl): a recorded NFL game's drives through
//     5:16 of the 3rd, its box's people the castaways by position, each side's defense a DEF castaway;
//   - the two teams real WNBA ones (names, abbreviations, colours, ESPN's logos), for the matchup's header; on a baseball league
//     (sports-cats-world.js --games=roto: MLB's, on baseball/mlb, which no local show holds) two MLB teams, the 5th inning;
//   - with --pre (lane 6 part 41, the watch along's empty court): the game not begun, its start in two hours (its summary its header
//     and ESPN's predictor, as a game's is before its start);
//   - baseball with --over (lane 6 part 62): the whole recording, kept as the finals job keeps it, so roto's chip and door are read at a
//     game's final (and at the season's end: the world with one week left);
//   - basketball with --over (lane 6 part 63, categories head to head at a game's final): the plays through the 4th, every column of the
//     box theirs added up, final an hour and three quarters ago, kept through the finals job;
//   - with --rest: the week's other games over a day before it (last week's lines), so this one ends the week, and on the world's last
//     week the season;
//   - football with --over (lane 6 part 58, a lineup's head to head behind live on a game over live): the whole recording, begun 5
//     hours ago and final an hour and three quarters ago, kept through the finals job (finals.ts saveFinals); with --later, another of
//     the week's games (the bench's own, no plays) played since: begun 20 minutes after the final and final now, its people's lines
//     last week's (--later: the next one with the most of the first two people's teams; --later=<team>: that team's). A viewer behind
//     on the first must not be told the second (sports-at-read.js reads both).
// world.json gets the stand-in's header (x-gys-sports), `events.live` and the game's `event`, for sports-types-shots.js:
//
//   BASE=http://localhost:3028 node scripts/dev-test/sports-cats-world.js up --games=h2h --link=basketball/wnba [--shown=ann]
//   node scripts/dev-test/sports-cats-live.js up [--world=.ui-atlas/sports-cats/world.json] [--game=h2h|roto] [--pre]   (runs until stopped)
//   node scripts/dev-test/sports-types-shots.js --world=.ui-atlas/sports-cats/world.json --league=basketball/wnba --who=ann
//        --views=live-h2h,door-h2h --clock=live
//   node scripts/dev-test/sports-cats-live.js down     the week's game put back as the bench made it, the stand-in's row gone
//   node scripts/dev-test/sports-cats-world.js down    then the world
//
// Needs the lane's local database (.env.local); zt-gb seasons only (refuses any other). Waits for its line starting "Up (".
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const fakeEspn = require("./fake-espn");

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;
const WORLD = arg("world", ".ui-atlas/sports-cats/world.json");
const KEY = arg("game", "h2h");
const EVENT = "975001";
/** A basketball game's final with --over, away then home. */
const FULL = [84, 79];
const PRE = process.argv.includes("--pre");
const OVER = process.argv.includes("--over");
const LATER = process.argv.includes("--later") || !!arg("later", "");
const REST = process.argv.includes("--rest");
/** With --over: the final's moment. */
const ENDED = Date.now() - 105 * 60_000;
const KINDS = {
  basketball: {
    word: "WNBA",
    logo: (abbr) => `https://a.espncdn.com/i/teamlogos/wnba/500/${abbr.toLowerCase()}.png`,
    teams: [
      { id: "9751", name: "Minnesota Lynx", short: "Lynx", location: "Minnesota", abbreviation: "MIN", color: "236192", alternateColor: "0c2340" },
      { id: "9752", name: "New York Liberty", short: "Liberty", location: "New York", abbreviation: "NY", color: "6eceb2", alternateColor: "000000" },
    ],
    score: [58, 61],
    clock: { period: 3, display: "4:12", detail: "4:12 - 3rd" },
    when: "the 3rd quarter",
  },
  baseball: {
    word: "MLB",
    logo: (abbr) => `https://a.espncdn.com/i/teamlogos/mlb/500/${abbr.toLowerCase()}.png`,
    teams: [
      { id: "9753", name: "Chicago Cubs", short: "Cubs", location: "Chicago", abbreviation: "CHC", color: "0e3386", alternateColor: "cc3433" },
      { id: "9754", name: "St. Louis Cardinals", short: "Cardinals", location: "St. Louis", abbreviation: "STL", color: "c41e3a", alternateColor: "0c2340" },
    ],
    score: [4, 2],
    clock: { period: 5, display: "", detail: "Top 5th" },
    when: "the 5th inning",
  },
  // Football (lane 6 part 47, best ball's chip and door at the final week): the recorded Bills at Patriots (tests/fixtures/espn/
  // nfl-401873105.json) cut at 5:16 of the 3rd, the two teams the recording's own, so its text's codes (BUF, NE) are theirs.
  football: {
    word: "NFL",
    logo: (abbr) => `https://a.espncdn.com/i/teamlogos/nfl/500/${abbr.toLowerCase()}.png`,
    teams: [
      { id: "9755", name: "Buffalo Bills", short: "Bills", location: "Buffalo", abbreviation: "BUF", color: "00338d", alternateColor: "c60c30" },
      { id: "9756", name: "New England Patriots", short: "Patriots", location: "New England", abbreviation: "NE", color: "002244", alternateColor: "c60c30" },
    ],
    score: [23, 17],
    clock: { period: 3, display: "5:16", detail: "5:16 - 3rd", possession: "9756", down: "1st & 10" },
    when: "the 3rd quarter",
  },
};

async function up() {
  const w = JSON.parse(fs.readFileSync(WORLD, "utf8"));
  const g = w.games[KEY];
  if (!g) throw new Error(`No game ${KEY} in ${WORLD}`);
  const league = g.league;
  const db = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const { rows: zt } = await db.query("SELECT 1 FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1 AND s.slug LIKE 'zt-gb-%'", [g.seasonId]);
  if (!zt.length) throw new Error("Not a zt-gb season: refused");
  // The season's next week: its first game not final (a slate's week has several: its first, lane 6 part 47).
  const { rows } = await db.query(
    `SELECT e.episode, e.provider, e.league, e.event_id, e.starts_at, e.name FROM season_events e
       LEFT JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id
      WHERE e.season_id = $1 AND NOT COALESCE(f.final, false) ORDER BY e.episode, e.starts_at, e.event_id LIMIT 1`,
    [g.seasonId]
  );
  const next = rows[0];
  if (!next) throw new Error("Every week is played: bring the world up with --completed below its --events");
  const kind = KINDS[league.split("/")[0]] ?? KINDS.basketball;
  const kick = new Date(Date.now() + (PRE ? 2 * 60 : OVER ? -5 * 60 : -40) * 60_000);
  const [away, home] = kind.teams;
  // Basketball on: the season's castaways are the game's athletes (an espn id each, alternately on each side), the plays theirs.
  let plays = null;
  let box = null;
  let score = kind.score;
  if (!PRE && kind === KINDS.basketball) {
    const { rows: cast } = await db.query("SELECT id, name FROM season_cast WHERE season_id = $1 ORDER BY sort_order, name", [g.seasonId]);
    const people = cast.map((c, i) => ({ id: `976${String(i + 1).padStart(4, "0")}`, name: c.name, row: c.id }));
    const sides = kind.teams.map((t, k) => ({ id: t.id, people: people.filter((_, i) => i % 2 === k) }));
    // Each on their side's team (its name: a game's "yours on it" reads a castaway's team), the bench's own none.
    for (const [k, t] of sides.entries()) for (const x of t.people) await db.query("UPDATE season_cast SET provider_ids = COALESCE(provider_ids, '{}'::jsonb) || jsonb_build_object('espn', $2::text), tribe_name = $3 WHERE id = $1 AND tribe_name IS NULL", [x.row, x.id, kind.teams[k].name]);
    plays = fakeEspn.basketballPlays({ teams: sides, score: OVER ? FULL : [kind.score[1], kind.score[0]], from: kick.getTime(), to: OVER ? ENDED : Date.now() - 60_000, period: OVER ? 4 : kind.clock.period, clock: OVER ? "0:00" : kind.clock.display });
    // Its box score too (who's on each side; the server keeps a live game's lines only with one, as ESPN's always has): each
    // athlete's points, the plays' own.
    const pts = new Map();
    for (const p of plays) if (p.scoringPlay) pts.set(p.participants[0].athlete.id, (pts.get(p.participants[0].athlete.id) ?? 0) + p.scoreValue);
    box = Object.fromEntries(sides.map((t) => [t.id, { labels: ["PTS"], rows: t.people.map((x) => ({ id: x.id, name: x.name, position: "G", stats: [String(pts.get(x.id) ?? 0)] })) }]));
    // Over (lane 6 part 63): the final's correction reads every column, so the box says all the plays added up to.
    if (OVER) {
      const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
      const sport = jiti("../../src/lib/sports/index.ts").sportOf(league);
      const lines = sport.reduce(sport.readPlays({ header: { competitions: [{ competitors: sides.map((t, k) => ({ homeAway: k ? "home" : "away", team: { id: t.id } })) }] }, plays }), undefined, sides.map((t) => t.id)).lines;
      const n = (id, k) => String(lines[id]?.[k] ?? 0);
      box = Object.fromEntries(sides.map((t) => [t.id, { labels: ["PTS", "FG", "3PT", "FT", "REB", "AST", "TO", "STL", "BLK", "OREB", "DREB"], rows: t.people.map((x) => ({ id: x.id, name: x.name, position: "G", stats: [n(x.id, "PTS"), `${n(x.id, "FGM")}-${n(x.id, "FGA")}`, `${n(x.id, "3PM")}-${n(x.id, "3PA")}`, `${n(x.id, "FTM")}-${n(x.id, "FTA")}`, n(x.id, "REB"), n(x.id, "AST"), n(x.id, "TO"), n(x.id, "STL"), n(x.id, "BLK"), n(x.id, "OREB"), n(x.id, "DREB")] })) }]));
      score = [FULL[1], FULL[0]];
    }
  }
  // Baseball on (lane 6 part 45, roto behind live): a recorded MLB game's plays through the middle of the 5th (tests/fixtures/espn/
  // mlb-401907924.json, ESPN's pitch-by-pitch), its wallclocks spread over the 40 minutes since the start, and its box's people the
  // season's castaways: each recorded athlete given a castaway's espn id (976xxxx), batters to hitters and pitchers to pitchers,
  // the drafted ones first, a person at a time, so everyone has someone on it. The text and the box keep the recording's names (the
  // baseball reader finds runners by them); the app shows the castaways'. The score is the plays' own at the cut.
  if (!PRE && kind === KINDS.baseball) {
    const rec = JSON.parse(fs.readFileSync("tests/fixtures/espn/mlb-401907924.json", "utf8"));
    const cut = rec.plays.findIndex((p) => p.period.type === "Bottom" && p.period.number === 5);
    const kept = OVER ? rec.plays : rec.plays.slice(0, cut);
    const { rows: cast } = await db.query("SELECT id, name, role, provider_ids->>'zt-gb' AS gb FROM season_cast WHERE season_id = $1 ORDER BY sort_order, name", [g.seasonId]);
    const { rows: st } = await db.query("SELECT state FROM leagues WHERE id = $1", [g.leagueId]);
    const owner = new Map((st[0]?.state?.castaways ?? []).map((c) => [c.id, c.ownerIds?.[0] ?? null]));
    // Each person's in turn, then nobody's: the drafted spread across the game.
    const spread = (xs) => {
      const by = new Map();
      for (const x of xs) by.set(owner.get(x.gb) ?? "~", [...(by.get(owner.get(x.gb) ?? "~") ?? []), x]);
      const out = [];
      const lists = [...by.entries()].filter(([k]) => k !== "~").map(([, v]) => v);
      for (let i = 0; lists.some((l) => l[i]); i++) for (const l of lists) if (l[i]) out.push(l[i]);
      return [...out, ...(by.get("~") ?? [])];
    };
    const pitch = (c) => ["SP", "RP", "P"].includes(c.role);
    const pools = { batting: spread(cast.filter((c) => !pitch(c))), pitching: spread(cast.filter(pitch)) };
    const sideOf = { [rec.header.competitions[0].competitors.find((c) => c.homeAway === "away").team.id]: away.id, [rec.header.competitions[0].competitors.find((c) => c.homeAway === "home").team.id]: home.id };
    const idOf = new Map();
    let n = 0;
    box = {};
    for (const side of rec.boxscore.players) {
      const tid = sideOf[side.team.id];
      const tables = [];
      for (const t of side.statistics) {
        const rows = [];
        for (const a of t.athletes) {
          if (!idOf.has(a.athlete.id)) {
            const c = pools[t.type]?.shift();
            const id = `976${String(++n).padStart(4, "0")}`;
            idOf.set(a.athlete.id, id);
            if (c) await db.query("UPDATE season_cast SET provider_ids = COALESCE(provider_ids, '{}'::jsonb) || jsonb_build_object('espn', $2::text), tribe_name = $3 WHERE id = $1 AND tribe_name IS NULL", [c.id, id, tid === home.id ? home.name : away.name]);
          }
          rows.push({ id: idOf.get(a.athlete.id), name: a.athlete.displayName, position: a.position?.abbreviation ?? "", stats: a.stats });
        }
        tables.push({ name: t.type, labels: t.labels, rows });
      }
      box[tid] = { tables };
    }
    const t0 = Date.parse(kept[0].wallclock);
    const t1 = Date.parse(kept[kept.length - 1].wallclock);
    const from = kick.getTime();
    const to = OVER ? ENDED : Date.now() - 60_000;
    plays = kept.map((p) => ({
      ...p,
      ...(p.participants ? { participants: p.participants.map((x) => ({ ...x, athlete: { ...x.athlete, id: idOf.get(x.athlete.id) ?? `9779${x.athlete.id}` } })) } : {}),
      wallclock: new Date(from + ((to - from) * (Date.parse(p.wallclock) - t0)) / Math.max(1, t1 - t0)).toISOString(),
    }));
    const runs = (half) => kept.filter((p) => p.period.type === half).reduce((s, p) => s + (p.scoreValue || 0), 0);
    score = [runs("Bottom"), runs("Top")];
  }
  // Football on (lane 6 part 47): the recording's drives through BUF's touchdown at 5:16 of the 3rd (17-23), its wallclocks spread
  // over the 40 minutes since the start, its teams the stand-in's ids. Its box's people the season's castaways, each table's to the
  // position that fills it (passing a QB, rushing an RB, receiving a WR or TE, kicking a PK), the drafted first a person at a time,
  // and each side's defense a DEF castaway (football.ts defenseId: def:<team>). The text and the box keep the recording's names (the
  // football reader finds people by them); the app shows the castaways'. The box is the recording's final (the lines at your moment are
  // the plays', as baseball's).
  let drives = null;
  if (!PRE && kind === KINDS.football) {
    const rec = JSON.parse(fs.readFileSync("tests/fixtures/espn/nfl-401873105.json", "utf8"));
    const recSide = Object.fromEntries(rec.header.competitions[0].competitors.map((c) => [c.team.id, c.homeAway === "home" ? home.id : away.id]));
    const cut = rec.drives.previous.findIndex((d) => d.plays.some((p) => p.period.number === 3 && p.clock.displayValue === "5:16"));
    const kept = OVER ? rec.drives.previous : rec.drives.previous.slice(0, cut + 1);
    const { rows: cast } = await db.query("SELECT id, name, role, tribe_name, jersey, provider_ids->>'zt-gb' AS gb FROM season_cast WHERE season_id = $1 ORDER BY sort_order, name", [g.seasonId]);
    const { rows: st } = await db.query("SELECT state FROM leagues WHERE id = $1", [g.leagueId]);
    const owner = new Map((st[0]?.state?.castaways ?? []).map((c) => [c.id, c.ownerIds?.[0] ?? null]));
    const spread = (xs) => {
      const by = new Map();
      for (const x of xs) by.set(owner.get(x.gb) ?? "~", [...(by.get(owner.get(x.gb) ?? "~") ?? []), x]);
      const out = [];
      const lists = [...by.entries()].filter(([k]) => k !== "~").map(([, v]) => v);
      for (let i = 0; lists.some((l) => l[i]); i++) for (const l of lists) if (l[i]) out.push(l[i]);
      return [...out, ...(by.get("~") ?? [])];
    };
    const of = (...roles) => spread(cast.filter((c) => roles.includes(c.role)));
    const pools = { passing: of("QB"), rushing: of("RB"), receiving: of("WR", "TE"), kicking: of("PK") };
    const name = (tid) => (tid === home.id ? home.name : away.name);
    // The bench's NFL people have teams of their own (made up) and no numbers: each one's team and number kept in world.json, put back
    // by `down`; each takes the recorded athlete's number (a player shows by surname and number).
    g.tribes = {};
    g.jerseys = {};
    const give = (c, id, tid, jersey = null) => {
      g.tribes[c.id] = c.tribe_name;
      g.jerseys[c.id] = c.jersey ?? null;
      return db.query("UPDATE season_cast SET provider_ids = COALESCE(provider_ids, '{}'::jsonb) || jsonb_build_object('espn', $2::text), tribe_name = $3, jersey = COALESCE($4, jersey) WHERE id = $1", [c.id, id, name(tid), jersey]);
    };
    const defs = of("DEF");
    for (const tid of [away.id, home.id]) if (defs.length) await give(defs.shift(), `def:${tid}`, tid);
    const idOf = new Map();
    let n = 0;
    box = {};
    for (const side of rec.boxscore.players) {
      const tid = recSide[side.team.id];
      const tables = [];
      for (const t of side.statistics) {
        const rows = [];
        for (const a of t.athletes) {
          if (!idOf.has(a.athlete.id)) {
            // A castaway's athlete id is its own (the bench's: a real league's castaway is espn:<its id>, and a game's lines at your
            // moment are looked up by it, watch-yours.tsx lineAt); the rest made up.
            const c = pools[t.name]?.shift();
            const id = c ? c.gb : `976${String(++n).padStart(4, "0")}`;
            idOf.set(a.athlete.id, id);
            if (c) await give(c, id, tid, a.athlete.jersey ?? null);
          }
          rows.push({ id: idOf.get(a.athlete.id), name: a.athlete.displayName, jersey: a.athlete.jersey, position: "", stats: a.stats });
        }
        tables.push({ name: t.name, labels: t.labels, rows });
      }
      box[tid] = { tables };
    }
    // The game's people on its teams in the game's own state too (a team game's view reads a castaway's team from the league's tribes,
    // which the bench leaves empty: watch-yours.tsx teamHere): each given castaway's tribeId one of the two, the state's before kept.
    const { rows: ls } = await db.query("SELECT state FROM leagues WHERE id = $1", [g.leagueId]);
    const state = ls[0].state;
    g.stateWas = { tribes: state.tribes ?? [], tribeIds: Object.fromEntries((state.castaways ?? []).map((c) => [c.id, c.tribeId ?? null])), linked: Object.fromEntries((state.castaways ?? []).map((c) => [c.id, c.seasonCastId ?? null])) };
    const tribeOf = Object.fromEntries(kind.teams.map((t) => [t.name, `zt-t-${t.id}`]));
    state.tribes = [...(state.tribes ?? []).filter((t) => !String(t.id).startsWith("zt-t-")), ...kind.teams.map((t) => ({ id: `zt-t-${t.id}`, name: t.name, color: `#${t.color}` }))];
    const given = new Map(cast.filter((c) => g.tribes[c.id] !== undefined).map((c) => [c.gb, c.id]));
    const { rows: now } = await db.query("SELECT id, tribe_name FROM season_cast WHERE season_id = $1", [g.seasonId]);
    const teamNow = new Map(now.map((r) => [r.id, r.tribe_name]));
    // Not linked to its season row (seasonCastId), so no number or position on the faces: linking moved the bench world's season
    // totals (the stamp then reads its people by row, server/sports/score.ts peopleOf), so the frames keep the world's own.
    for (const c of state.castaways ?? []) if (given.has(c.id)) c.tribeId = tribeOf[teamNow.get(given.get(c.id))] ?? c.tribeId ?? null;
    await db.query("UPDATE leagues SET state = $2 WHERE id = $1", [g.leagueId, state]);
    const all = kept.flatMap((d) => d.plays);
    const t0 = Date.parse(all[0].wallclock);
    const t1 = Date.parse(all[all.length - 1].wallclock);
    const from = kick.getTime();
    const to = OVER ? ENDED : Date.now() - 60_000;
    const team = (x) => (x?.team?.id ? { ...x, team: { ...x.team, id: recSide[x.team.id] ?? x.team.id } } : x);
    drives = kept.map((d) => ({
      ...d,
      team: { ...d.team, id: recSide[d.team.id] ?? d.team.id },
      plays: d.plays.map((p) => ({ ...p, start: team(p.start), end: team(p.end), wallclock: new Date(from + ((to - from) * (Date.parse(p.wallclock) - t0)) / Math.max(1, t1 - t0)).toISOString() })),
    }));
    const last = all[all.length - 1];
    score = [last.homeScore, last.awayScore];
  }
  const espn = await fakeEspn.start({
    teams: kind.teams.map((t) => ({ ...t, league, logo: kind.logo(t.abbreviation), roster: [] })),
    leagues: [{ league, name: kind.word, short: kind.word }],
    events: [PRE ? { league, id: EVENT, at: kick.toISOString(), home: home.id, away: away.id, state: "pre", predictor: { home: 54.2, away: 45.8 } } : { league, id: EVENT, at: kick.toISOString(), home: home.id, away: away.id, state: OVER ? "post" : "in", score, clock: OVER ? { period: kind === KINDS.baseball ? 9 : 4, display: "0:00" } : plays && kind === KINDS.baseball ? { period: 5, display: "", detail: "Middle 5th" } : kind.clock, ...(plays ? { plays, box } : {}), ...(drives ? { drives, box } : {}) }],
  });
  const teams = [{ id: home.id, name: home.name, home: true }, { id: away.id, name: away.name, home: false }];
  await db.query("UPDATE season_events SET provider = 'espn', league = $3, event_id = $4, starts_at = $5, name = $6, teams = $7 WHERE season_id = $1 AND episode = $2 AND event_id = $8", [g.seasonId, next.episode, league, EVENT, kick, `${away.short} at ${home.short}`, JSON.stringify(teams), next.event_id]);
  await db.query(
    `INSERT INTO sports_events (provider, league, event_id, name, starts_at, state, teams) VALUES ('espn', $1, $2, $3, $4, $6, $5)
     ON CONFLICT (provider, league, event_id) DO UPDATE SET starts_at = EXCLUDED.starts_at, state = EXCLUDED.state, final = false, teams = EXCLUDED.teams, updated_at = now()`,
    [league, EVENT, `${away.name} at ${home.name}`, kick, JSON.stringify(teams.map((t) => (PRE ? t : { ...t, score: t.home ? score[0] : score[1] }))), PRE ? "pre" : "in"]
  );
  if (OVER) {
    // The final, kept as the hourly job keeps one (its box score's lines, its people).
    const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
    await db.query("UPDATE sports_events SET state = 'post', final = true, final_at = $3, lines = NULL WHERE provider = 'espn' AND league = $1 AND event_id = $2", [league, EVENT, new Date(ENDED)]);
    const { saveFinals } = jiti("../../src/lib/server/sports/finals.ts");
    const { sportsProviders } = jiti("../../src/lib/server/sports/index.ts");
    const r = await saveFinals({ providers: sportsProviders({ base: espn.url }), only: [{ provider: "espn", league, event: EVENT }], db });
    if (!r.saved) throw new Error(`The final wasn't kept: ${r.errors.join("; ")}`);
  }
  if (REST) {
    // The week's other games (the bench's, no plays) over before this one, last week's lines for their people: this one ends the week.
    const { rows: ev } = await db.query("SELECT event_id, starts_at, teams FROM season_events WHERE season_id = $1 AND episode = $2 AND event_id <> $3 ORDER BY starts_at, event_id", [g.seasonId, next.episode, EVENT]);
    const { rows: was } = await db.query("SELECT f.lines, f.people FROM season_events e JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id WHERE e.season_id = $1 AND e.episode = $2", [g.seasonId, next.episode - 1]);
    g.rest = [];
    for (const [i, x] of ev.entries()) {
      const { rows: on } = await db.query("SELECT provider_ids->>'zt-gb' AS gb FROM season_cast WHERE season_id = $1 AND tribe_name = ANY($2::text[])", [g.seasonId, (x.teams ?? []).map((t) => t.name)]);
      const ids = new Set(on.map((r) => r.gb));
      const pick = (k) => Object.fromEntries(was.flatMap((r) => Object.entries(r[k] ?? {})).filter(([id]) => ids.has(id)));
      const start = new Date(kick.getTime() - (24 + i) * 3600_000);
      await db.query("UPDATE season_events SET starts_at = $3 WHERE season_id = $1 AND event_id = $2", [g.seasonId, x.event_id, start]);
      await db.query("UPDATE sports_events SET starts_at = $2, state = 'post', final = true, final_at = $5, lines_at = now(), lines = $3, people = $4 WHERE provider = 'zt-gb' AND event_id = $1", [x.event_id, start, pick("lines"), pick("people"), new Date(start.getTime() + 3 * 3600_000)]);
      g.rest.push({ event_id: x.event_id, starts_at: x.starts_at });
    }
    console.log(`The week's other games are over: ${ev.length}.`);
  }
  if (LATER) {
    // The week's next game (the bench's, no plays): begun 20 minutes after the first's final, final now, last week's lines for its people.
    const { rows: ev } = await db.query("SELECT event_id, starts_at, teams FROM season_events WHERE season_id = $1 AND episode = $2 AND event_id <> $3 ORDER BY starts_at, event_id", [g.seasonId, next.episode, EVENT]);
    const { rows: ls } = await db.query("SELECT state FROM leagues WHERE id = $1", [g.leagueId]);
    const two = ls[0].state.players.slice(0, 2).map((p) => p.id);
    const theirs = new Set((ls[0].state.castaways ?? []).filter((c) => two.includes((c.ownerIds ?? [])[0])).map((c) => c.id));
    const { rows: where } = await db.query("SELECT tribe_name, provider_ids->>'zt-gb' AS gb FROM season_cast WHERE season_id = $1", [g.seasonId]);
    const has = (e) => where.filter((r) => theirs.has(r.gb) && e.teams.some((t) => t.name === r.tribe_name)).length;
    const named = arg("later", "");
    const x = (named && ev.find((e) => e.teams.some((t) => t.name === named))) || [...ev].sort((a, b) => has(b) - has(a))[0];
    const sides = x.teams.map((t) => t.name);
    const { rows: was } = await db.query("SELECT f.lines, f.people FROM season_events e JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id WHERE e.season_id = $1 AND e.episode = $2", [g.seasonId, next.episode - 1]);
    const { rows: on } = await db.query("SELECT provider_ids->>'zt-gb' AS gb FROM season_cast WHERE season_id = $1 AND tribe_name = ANY($2::text[])", [g.seasonId, sides]);
    const ids = new Set(on.map((r) => r.gb));
    const pick = (k) => Object.fromEntries(was.flatMap((r) => Object.entries(r[k] ?? {})).filter(([id]) => ids.has(id)));
    const start = new Date(ENDED + 20 * 60_000);
    await db.query("UPDATE season_events SET starts_at = $3 WHERE season_id = $1 AND event_id = $2", [g.seasonId, x.event_id, start]);
    await db.query("UPDATE sports_events SET starts_at = $2, state = 'post', final = true, final_at = now(), lines_at = now(), lines = $3, people = $4 WHERE provider = 'zt-gb' AND event_id = $1", [x.event_id, start, pick("lines"), pick("people")]);
    g.later = { event_id: x.event_id, starts_at: x.starts_at };
    console.log(`The week's later game ${sides.join(" v ")} (${x.event_id}): final, ${Object.keys(pick("lines")).length} lines.`);
  }
  g.event = EVENT;
  g.was = { episode: next.episode, provider: next.provider, league: next.league, event_id: next.event_id, starts_at: next.starts_at, name: next.name };
  w.events = { ...(w.events ?? {}), live: EVENT };
  w.headers = { ...(w.headers ?? {}), "x-gys-sports": espn.url };
  fs.writeFileSync(WORLD, JSON.stringify(w, null, 2));
  await db.end();
  console.log(`Up (${WORLD}): week ${next.episode} of ${KEY} is ${away.short} at ${home.short} (${league} ${EVENT}), ${PRE ? "starting in two hours" : OVER ? "final" : kind.when}${plays ? `, ${plays.length} plays` : ""}${drives ? `, ${drives.length} drives` : ""}, on ${espn.url}. Ctrl+C ends the stand-in.`);
}

async function down() {
  const w = JSON.parse(fs.readFileSync(WORLD, "utf8"));
  const g = w.games[KEY];
  const db = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  if (g?.was) {
    const v = g.was;
    await db.query("UPDATE season_events SET provider = $3, league = $4, event_id = $5, starts_at = $6, name = $7, teams = NULL WHERE season_id = $1 AND episode = $2 AND event_id = $8", [g.seasonId, v.episode, v.provider, v.league, v.event_id, v.starts_at, v.name, EVENT]);
    delete g.was;
    delete g.event;
  }
  for (const x of [...(g?.rest ?? [])]) {
    await db.query("UPDATE season_events SET starts_at = $3 WHERE season_id = $1 AND event_id = $2", [g.seasonId, x.event_id, x.starts_at]);
    await db.query("UPDATE sports_events SET starts_at = $2, state = 'pre', final = false, final_at = NULL, lines_at = NULL, lines = NULL, people = NULL WHERE provider = 'zt-gb' AND event_id = $1", [x.event_id, x.starts_at]);
  }
  if (g) delete g.rest;
  if (g?.later) {
    await db.query("UPDATE season_events SET starts_at = $3 WHERE season_id = $1 AND event_id = $2", [g.seasonId, g.later.event_id, g.later.starts_at]);
    await db.query("UPDATE sports_events SET starts_at = $2, state = 'pre', final = false, final_at = NULL, lines_at = NULL, lines = NULL, people = NULL WHERE provider = 'zt-gb' AND event_id = $1", [g.later.event_id, g.later.starts_at]);
    delete g.later;
  }
  for (const [id, tribe] of Object.entries(g?.tribes ?? {})) await db.query("UPDATE season_cast SET provider_ids = provider_ids - 'espn', tribe_name = $2, jersey = $3 WHERE id = $1", [id, tribe, g.jerseys?.[id] ?? null]);
  if (g) delete g.tribes;
  if (g) delete g.jerseys;
  if (g?.stateWas) {
    const { rows: ls } = await db.query("SELECT state FROM leagues WHERE id = $1", [g.leagueId]);
    const state = ls[0].state;
    state.tribes = g.stateWas.tribes;
    for (const c of state.castaways ?? []) if (c.id in g.stateWas.tribeIds) Object.assign(c, { tribeId: g.stateWas.tribeIds[c.id] ?? undefined, seasonCastId: g.stateWas.linked?.[c.id] ?? undefined });
    await db.query("UPDATE leagues SET state = $2 WHERE id = $1", [g.leagueId, state]);
    delete g.stateWas;
  }
  if (g?.seasonId) await db.query("UPDATE season_cast SET provider_ids = provider_ids - 'espn', tribe_name = NULL WHERE season_id = $1 AND provider_ids ? 'espn' AND (provider_ids->>'espn' LIKE '976%' OR provider_ids->>'espn' LIKE 'def:975%')", [g.seasonId]);
  await db.query("DELETE FROM sports_events WHERE provider = 'espn' AND event_id = $1 AND (name LIKE '%Lynx at %Liberty' OR name LIKE '%Cubs at %Cardinals' OR name LIKE '%Bills at %Patriots') AND ($2::text IS NULL OR league = $2)", [EVENT, g?.league ?? null]);
  if (w.events) delete w.events.live;
  if (w.headers) delete w.headers["x-gys-sports"];
  fs.writeFileSync(WORLD, JSON.stringify(w, null, 2));
  await db.end();
  console.log("[zt] down: the week's game put back");
}

if (process.argv[2] === "down") down().then(() => process.exit(0), (e) => (console.error(e), process.exit(1)));
else up().catch((e) => (console.error(e), process.exit(1)));
