// Dev-only world: a week's Pick'em on the zt_nd couch (new-fixture.js), for story-week-pickem.js and walkthrough.js's `pickem` world.
// The ZT football league of league-story-world.js mid-week (Week 12, every game still to come: the couch's three and four more of
// the league's, most with a line, two of them later today), served by a stand-in ESPN (fake-espn.js, by the x-gys-sports header: the
// real ESPN is never asked), the couch following their teams (alex the Eagles, Riley the Jets, Sam the Cowboys, Jordan the Giants),
// and alex's week Pick'em started through the real route (POST /api/sports/start { league, slate: {}, game: "pickem", only: true }).
//
//   const pw = require("./pickem-week-world");
//   const w = await pw.up(pool, { pictures, fixture: true });   // pictures: the couch's own pictures for the four couch teams;
//                                                               // fixture: bring new-fixture's couch up first;
//                                                               // teams: (teams) => teams, a world's own rosters
//   w.espn, w.headers, w.couch, w.game ({ name, seasonId, leagueId }: alex's Pick'em), w.call(who) (a signed-in API caller),
//   w.formPath (the Pick'em's page), w.events (the stand-in's games)
//   await w.join(who)                                           // a couch member joins alex's Pick'em (its join code, the real route)
//   await w.pick(who, { [event]: team })                        // their picks, through the answers route (games still to start)
//   await w.kickoff(event, minutes)                             // a game begun `minutes` ago, 7-3: its stored start, the stand-in's
//                                                               // game (live), and the stand-in's cache (each game's picks show then)
//   await w.down({ keep })                                      // the sports world's rows (unless keep), the stand-in ended
//
// Needs the app (BASE) and the local database. One check at a time on the zt_nd couch.
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
const Ways = require("./game-ways");
const { api: signIn } = require("./browser");
const fixture = require("./new-fixture");
const fakeEspn = require("./fake-espn");
const world = require("./check-sports-couch");
const { at, pre, post, todayPre, HR, D, TEAMS, eventsFor, COUCH, STANDINGS, FB, BUF, KC, BAL, SF, GB, LAR, CIN, PIT } = require("./league-story-world");

/** Week 12 mid-week: the couch's three games (midweek's) and four more of the league's, every one still to come, most with a line
 *  (at football's kickoff slots, league-story-world.js pre/todayPre: lane 6 part 11, "Today 9:49 AM" read as made up)
 *  and a total; two of the league's later today, so the hub's strip shows a game day's games. Bills and Chiefs played twice before
 *  (once each other), so their matchup has a season, and each game still to come carries the scoreboard's records. */
function weekEvents() {
  const base = eventsFor("midweek");
  const past = [
    { id: "96291", at: post(-14 * D), home: KC, away: BUF, state: "post", score: [27, 24] },
    { id: "96292", at: post(-7 * D), home: BUF, away: BAL, state: "post", score: [31, 17] },
    { id: "96293", at: post(-8 * D), home: CIN, away: KC, state: "post", score: [20, 13] },
  ].map((e) => ({ league: FB, ...e }));
  const more = [
    { id: "96281", at: todayPre(2 * HR), home: KC, away: BUF, network: "Prime Video", odds: { details: "ZKC -3.5", spread: -3.5, overUnder: 47.5 } },
    { id: "96282", at: todayPre(3 * HR), home: BAL, away: CIN, network: "CBS", odds: { details: "ZBAL -6", spread: -6, overUnder: 44 } },
    { id: "96283", at: pre(2 * D + 5 * HR), home: SF, away: LAR, network: "FOX", odds: { details: "ZSF -1.5", spread: -1.5, overUnder: 49.5 } },
    { id: "96284", at: pre(3 * D + 1 * HR), home: GB, away: PIT, network: "NBC", odds: { details: "EVEN", spread: 0, overUnder: 41 } },
  ].map((e) => ({ league: FB, state: "pre", ...e }));
  const all = [...base.map((e) => (e.id.endsWith("51") ? { ...e, odds: { details: "ZNYG -3", spread: -3, overUnder: 42.5 } } : e)), ...past, ...more];
  // Each team's record from the finals before, as a scoreboard lists it on a game still to come (home's, then away's).
  const rec = new Map();
  for (const e of all.filter((x) => x.state === "post" && x.score)) {
    const [h, a] = e.score;
    for (const [team, mine, theirs] of [[e.home, h, a], [e.away, a, h]]) {
      const r = rec.get(team) ?? [0, 0, 0];
      r[mine > theirs ? 0 : mine < theirs ? 1 : 2]++;
      rec.set(team, r);
    }
  }
  const words = (t) => {
    const r = rec.get(t);
    return r ? `${r[0]}-${r[1]}${r[2] ? `-${r[2]}` : ""}` : null;
  };
  return all.map((e) => (e.state === "pre" && words(e.home) && words(e.away) ? { ...e, records: [words(e.home), words(e.away)] } : e));
}

/** The stand-in's teams with injuries on their rosters (made-up players, invented names), for each matchup's Who's hurt. */
function weekTeams() {
  // A made-up player's headshot: a plain silhouette (no likeness of anyone), so a plate shows a picture as a real roster's would.
  const face = (shade) =>
    `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 100"><rect width="80" height="100" fill="#2e2a3a"/><circle cx="40" cy="38" r="17" fill="${shade}"/><path d="M8 100c2-24 16-36 32-36s30 12 32 36z" fill="${shade}"/></svg>`)}`;
  const hurt = (id, name, position, status, code) => ({ id, name, position, abbr: position, headshot: face(Number(id) % 2 ? "#8d8799" : "#a59fb2"), injuries: [{ status, date: "2026-12-01T00:00Z" }], code });
  const extra = {
    [KC]: [hurt("96401", "Sam Rivers", "QB", "Questionable"), hurt("96402", "Owen Hart", "TE", "Out"), hurt("96403", "Leo Grant", "RB", "Doubtful"), { id: "96404", name: "Max Doyle", position: "WR", abbr: "WR" }],
    [BUF]: [hurt("96411", "Ben Carver", "QB", "Questionable"), { id: "96412", name: "Eli Stone", position: "RB", abbr: "RB" }, hurt("96413", "Ray Moss", "TE", "Injured Reserve"), hurt("96414", "Cal Ward", "WR", "Out"), hurt("96415", "Nico Bell", "PK", "Questionable")],
  };
  return TEAMS.map((t) => {
    if (extra[t.id]) return { ...t, roster: extra[t.id].map(({ code, ...p }) => p) };
    // The couch's Eagles: their tight end out, a receiver questionable.
    if (t.id === "9301") return { ...t, roster: (t.roster ?? []).map((p) => (p.position === "TE" ? { ...p, injuries: [{ status: "Out" }] } : p.position === "WR" ? { ...p, injuries: [{ status: "Questionable" }] } : p)) };
    return t;
  });
}

async function up(pool, o = {}) {
  await world.cleanup(pool);
  if (o.fixture) await fixture.up(pool);
  // `teams`, `events`, `leagues`: a world's own changes to the stand-in's, before anything reads them (redesign-map-world.js: its
  // leaders on the rosters, and the real teams, players and league names of real-pictures.js).
  const same = (x) => x;
  const events = (o.events ?? same)(weekEvents());
  const leagueNames = (o.leagues ?? same)([...world.LEAGUE_NAMES]);
  const espn = await fakeEspn.start({ teams: (o.teams ?? same)(weekTeams()), leagues: leagueNames, events, calendars: world.calendarsAround(), standings: STANDINGS });
  const headers = { "x-gys-sports": espn.url };
  const { pool: appPool } = jiti("../../src/lib/server/db.ts");
  const { leagueShow } = jiti("../../src/lib/server/sports/matchup.ts");
  const couch = (await pool.query("SELECT id FROM couches WHERE name = 'ZT Survivor 51' ORDER BY created_at DESC LIMIT 1")).rows[0]?.id;
  if (!couch) throw new Error("the zt_nd couch isn't up (pass { fixture: true }, or run new-fixture.js up)");
  const call = async (who) => signIn({ user: fixture.username(who), pass: fixture.PASSWORD, headers });
  for (const l of leagueNames) await leagueShow(appPool, "espn", l.league, "", null, { name: l.name, short: l.short });
  for (const [who, league, team] of COUCH) await (await call(who)).call("POST", "/api/sports/follow", { league, team, follow: true });
  // `pictures`: the couch's own pictures for the four couch teams (ZT discs); a function loads a world's own instead (real-pictures.js).
  if (typeof o.pictures === "function") await o.pictures(pool, couch);
  else if (o.pictures) await world.couchPictures(couch);
  const started = await (await call("alex")).call("POST", `/api/sports/start?couch=${couch}`, { league: FB, slate: {}, game: "pickem", only: true, tell: false });
  if (started.status !== 200) throw new Error(`the week's Pick'em didn't start: ${started.status} ${JSON.stringify(started.body).slice(0, 300)}`);
  const game = started.body;
  const answersUrl = `/api/seasons/${game.seasonId}/answers?league=${game.leagueId}`;
  return {
    espn,
    headers,
    couch,
    game,
    call,
    events,
    formPath: `/show/${game.seasonId}/game/${game.leagueId}`,
    async join(who) {
      const { rows } = await pool.query("SELECT join_code FROM leagues WHERE id = $1", [game.leagueId]);
      const r = await Ways.join((await call(who)), { code: rows[0].join_code });
      if (r.status !== 200) throw new Error(`${who} didn't join: ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`);
    },
    async pick(who, picks) {
      const me = await call(who);
      const q = (await me.call("GET", answersUrl)).body.questions.find((x) => x.each === "game");
      const mine = q.mine && typeof q.mine === "object" ? q.mine : {};
      const r = await me.call("POST", answersUrl, { answers: { [q.id]: { ...mine, ...picks } } });
      if (r.status !== 200) throw new Error(`${who}'s picks didn't save: ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`);
    },
    async kickoff(event, minutes = 40) {
      const at = new Date(Date.now() - minutes * 60_000);
      const e = espn.events.find((x) => x.id === event);
      Object.assign(e, { at: at.toISOString(), state: "in", score: [3, 7], clock: { period: 1, display: "4:12", detail: "4:12 - 1st" } });
      await pool.query("UPDATE season_events SET starts_at = $3 WHERE league = $1 AND event_id = $2", [FB, event, at]);
      // Its episode on each season that holds it (a team's, the slate's week stays the week's): the hub's Up next reads the air time.
      await pool.query(
        `UPDATE season_episodes se SET air_at = $3 FROM season_events ev
          WHERE ev.league = $1 AND ev.event_id = $2 AND se.season_id = ev.season_id AND se.number = ev.episode
            AND NOT EXISTS (SELECT 1 FROM season_events o WHERE o.season_id = ev.season_id AND o.episode = ev.episode AND o.event_id <> ev.event_id)`,
        [FB, event, at]
      );
      await pool.query("UPDATE sports_events SET starts_at = $3, state = 'in' WHERE league = $1 AND event_id = $2", [FB, event, at]);
      await pool.query("DELETE FROM sports_cache WHERE key LIKE 'zt-standin:%'");
    },
    async down({ keep = false } = {}) {
      await espn.close();
      if (!keep) await world.cleanup(pool);
      await appPool.end().catch(() => {});
    },
  };
}

module.exports = { up, weekEvents, FB };
