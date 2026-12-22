// Dev-only world: the general redesign's map of today (docs/design-round/redesign-map.md; the user, 2026-12-18: "tap a game in the hub
// scoreboard, it'll take you to that matchup and you should see couch members picks, the games the game is a part of, your picks").
// One couch with a competition show and a story show mid-season and a football week in every state, the couch's games on it with
// several people's picks, and one person in none of them.
//
// On pickem-week-world.js (new-fixture's zt_nd couch on ZT Survivor 51, results through Ep 5; the stand-in football league in Week 12,
// served by fake-espn.js; alex follows the Eagles, riley the Jets, sam the Cowboys, jordan the Giants; alex's week Pick'em), through
// the real routes:
//   story show   Below Deck 13 (the catalog's, 10 of 12 aired) followed by alex (through 9), riley (10), jordan (8) and casey (10)
//   last week    Jets at Giants, 7 days ago, 20-23: a Call it (riley the Jets; jordan, alex the Giants)
//   tonight      Bills at Chiefs, final 4 hours ago, 27-24: a Call it (alex, jordan the Chiefs; riley, sam the Bills)
//                Bengals at Ravens, final 3.5 hours ago, 20-23: in the week's Pick'em only
//   live         Eagles at Jets, begun 40 minutes ago (the stand-in's 3-7, 1st quarter): a Call it (alex the Eagles; riley, sam the
//                Jets), riley watching it (I'm watching)
//   questions    the couch's More picks (round 2): Bills at Chiefs' total (riley, jordan over; alex under) and 1st half (sam, riley
//                the Bills; alex the Chiefs); Eagles at Jets' total (alex over; riley, sam under) and 1st half (riley the Jets; alex
//                the Eagles); Cowboys at Giants' total (sam under, jordan over)
//   the fold     More ways to play's (session 4), each team's leaders (QB, RB, WR: made-up people with numbers and silhouettes, on the
//                rosters by ESPN's id, the season's leaders going in, the box's players): Bills at Chiefs' most passing yards (riley,
//                jordan the Bills' QB; alex the Chiefs'), rushing (sam the Chiefs' RB; riley the Bills'), receiving (alex the Bills'
//                WR; jordan the Chiefs') and 2nd half (riley the Chiefs, sam the Bills): the Chiefs' three had the most at the final;
//                Eagles at Jets' most passing yards (alex the Eagles' QB; riley, sam the Jets') and receiving (riley the Jets' WR; alex
//                the Eagles'); Cowboys at Giants' most passing yards (sam the Cowboys' QB, jordan the Giants'), receiving (jordan the
//                Giants' WR) and 2nd half (sam the Cowboys, jordan the Giants); alex in none of the fold's there (his move)
//   to come     Cowboys at Giants (tomorrow): a Call it (sam the Cowboys, jordan the Giants; alex not yet: his move); 49ers at Rams,
//                Packers at Steelers, Bears at Lions and next week's Giants at Eagles with no couch game (games to find and join)
//   the week     alex's Pick'em: riley, jordan and sam join; everyone picks every game before kickoff (each their own way)
//   a season     a Season league on the slate (lineups, head to head) when the stand-in can hold one (--season; see the run's notes)
//   squares      with --squares (lane 6 S5): Squares on Bills at Chiefs (played: every pay paid), Eagles at Jets (on) and Cowboys at
//                Giants (to come: alex's move), alex's, riley, jordan and sam in, 22 squares each taken before kickoff
//   night        with --night (lane 6 part 21, S6): the Game-night draft on Bills at Chiefs (drafted, played), Eagles at Jets (drafted, live) and Cowboys at Giants
//                (alex on the clock; another not started); one on Eagles at Jets its kickoff closed mid-draft (part 22, rule 2)
//                --own (lane 6 part 59): these drafts each at its own pace; --off=alex: alex shows sports scores (nothing holds)
//   few          with --few (lane 6 part 22, S7): Pick a few (three players by receiving yards) on Bills at Chiefs (played), Eagles at
//                Jets (on) and Cowboys at Giants (to come: alex's move)
//   props        with --props (lane 6 part 38): the gallery's Prop sheet (who wins, the most passing yards, the total) on Bills at
//                Chiefs (played), Eagles at Jets (on) and Cowboys at Giants (to come: alex's move)
//   bank         with --bank (lane 6 part 49): the gallery's Betting pool (500 points a game to bet on the total, the margin, the top
//                passer) on Bills at Chiefs (played), Eagles at Jets (on) and Cowboys at Giants (to come: alex's move)
//   h2h          with --h2h (lane 6 part 51): the gallery's Head-to-head pick'em on the week's slate from this week on, the four in it,
//                each with the same picks as the week's Pick'em (a week against one of the couch, the most right wins it);
//                --h2h-last: it began a week earlier, three of last week's finals picked (alex 3 right, jordan 2, sam 1, riley 0), so a
//                season's totals aren't this week's (lane 6 part 57). Those rows alone are written straight: nobody can pick the past
//   late         with --late (lane 6 part 19): jordan in Eagles at Jets' Call it with no pick (joined by its code before kickoff)
//   leaders      with --leaders=<n> (lane 6 part 62): the league's Players tab n games into the season (each team's three leaders; 0:
//                nobody has played, and last season's are there to ask for)
//   casey        on the couch (Joanna's seat: Survivor and Below Deck, no team, no sports game), the hub opening on it
// The people go by first names (real-pictures.js: user.name, seats and chat lines; their usernames stay zt_nd_alex, ...): never rename them through the profile route, which renames
// the account's username (the sign-in and the zt key) and every seat and chat line with it.
// Everything is made before its game starts; finals are played as results-world.js plays them (playFinals: the stand-in's final and
// box, then kept as the hourly job keeps it). Nothing is written to a game's answers or results by hand.
//
//   node scripts/dev-test/redesign-map-world.js up [--out=.ui-atlas/redesign-map/world.json] [--season] [--squares] [--night] [--few] [--props] [--bank] [--h2h] [--h2h-last] [--late] [--shown=alex,...]
//        [--phase=today|live|before|over|tied|archived]   the football week's state (today, the default, is the list above; `live`
//        is today with nothing final yet but last week's, Eagles at Jets on): `before`
//        nothing of the week begun and alex 3 picks short; `over` every game of the week final (home sides win; Jordan wins the
//        Pick'em alone, alex 2nd); `tied` alex and Jordan level for 1st; `archived` `over` with the Pick'em and Bills at Chiefs'
//        Call it archived by alex. Pass --shown for the results' words (held otherwise, the default)
//        [--quarter=2|3|4]   (lane 6 part 16: a Squares pay while a game's on) Eagles at Jets in that quarter, its play log through
//        the quarters before (Eagles 7, Jets 3 at the 1st's end; Jets 10-7 at the half; 17-14 after the 3rd), so each quarter's end
//        is read as a real game's is: sports-push-check.js --pays --games=squaresEJ tells the pay to a winner who sees the score
//        leaves the stand-in ESPN running until Ctrl+C (the browser's requests carry its x-gys-sports header: the file says it)
//   node scripts/dev-test/redesign-map-world.js up --real=<ESPN event id> [--league=football/nfl]   a live test on a REAL game instead
//        (real-game-world.js, its header says what: the couch's games on that event, made as if before kickoff); `down --real=<id>`
//   node scripts/dev-test/redesign-map-world.js down      the sports world's rows and the Below Deck follows (new-fixture's couch
//        stays: `node scripts/dev-test/new-fixture.js down` takes it)
//   const map = require("./redesign-map-world"); const w = await map.up(pool, { season }); ... await w.down();
//
// Needs the app (BASE, the lane's dev server) and the local database; zt rows only (zt_nd people, ZT leagues); refuses a non-local
// database. One check at a time on the zt_nd couch. Sign in as zt_nd_<who>, password zt-pass-12345.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const pw = require("./pickem-week-world");
const rp = require("./real-pictures");
const rw = require("./results-world");
const world = require("./check-sports-couch");
const { at, post, D, HR, KC, BUF, BAL, CIN, E, C, G, J } = require("./league-story-world");

const FB = pw.FB;
const DB = process.env.AUTH_DATABASE_URL || "";
const EJ = "96250";
const CG = "96251";
const BL = "96252";
const GE = "96260";
const BK = "96281";
const CB = "96282";
const LAST = "96601";
const PEOPLE = ["alex", "riley", "jordan", "sam", "casey"];

/** A football team's made-up leader at a position (QB, RB, WR): the same person on its roster, in the season's leaders going in and
 *  in its box scores (results-world.js boxOf's ids, `<team>91` to `93`), a made-up name, a number and a plain silhouette for a headshot
 *  (a local picture, no likeness of anyone). On the roster, so the season's people hold them by ESPN's id (a most's answer: BACKLOG 543). */
const FIRST = ["Marcus", "Dez", "Theo", "Andre", "Cole", "Isaiah", "Nico", "Rome", "Darius", "Elias", "Quinn", "Malik", "Jace", "Tyrell"];
const LAST_NAMES = ["Hale", "Okoro", "Strand", "Whitlow", "Marchetti", "Vasko", "Fenwick", "Breck", "Albright", "Castile", "Kell", "Thorne", "Varga", "Brandt", "Duval", "Mercer", "Okafor", "Lindqvist"];
const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
/** A well-mixed hash (FNV-1a, then a finish): neighbouring team ids get numbers far apart. */
const mix = (s) => {
  let h = 2166136261;
  for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
  return (h ^ (h >>> 15)) >>> 0;
};
const headshot = (shade) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 100"><rect width="80" height="100" fill="#2e2a3a"/><circle cx="40" cy="38" r="17" fill="${shade}"/><path d="M8 100c2-24 16-36 32-36s30 12 32 36z" fill="${shade}"/></svg>`)}`;
function person(team, pos) {
  const h = mix(`${team}${pos}`);
  // Each team's three by its id and the position (the league's 14 teams: 42 full names, never two alike; a surname comes again only six
  // teams on, so no game here puts two of one surname on a question's plates).
  const n = (Number(team) % 1000) * 3 + ["QB", "RB", "WR"].indexOf(pos);
  const made = { id: `${team}${pos === "QB" ? 91 : pos === "RB" ? 92 : 93}`, name: `${FIRST[n % FIRST.length]} ${LAST_NAMES[(n * 7) % LAST_NAMES.length]}`, jersey: String(pos === "QB" ? 1 + (h % 18) : pos === "RB" ? 20 + (h % 15) : 80 + (h % 19)), position: pos, headshot: headshot(["#8d8799", "#a59fb2", "#9a8f86", "#7f8a99"][h % 4]) };
  // The real team's season leader at the position (real-pictures.js), where the tape has one: their name, number and face.
  const real = rp.leader(team, pos);
  return real ? { ...made, name: real.name, headshot: real.headshot, ...(real.jersey ? { jersey: real.jersey } : {}) } : made;
}
/** The league's players' season as ESPN's by-athlete page, `games` games in: each team's three leaders (person), made-up counts. */
function leadersPage(teams, year, games) {
  const cats = [
    { name: "general", names: ["gamesPlayed"] },
    { name: "passing", names: ["passingAttempts", "completions", "passingYards", "passingTouchdowns", "interceptions"] },
    { name: "rushing", names: ["rushingAttempts", "rushingYards", "rushingTouchdowns"] },
    { name: "receiving", names: ["receptions", "receivingYards", "receivingTouchdowns"] },
  ];
  const athletes = teams.flatMap((t) =>
    ["QB", "RB", "WR"].map((pos) => {
      const p = person(t.id, pos);
      const n = (k, lo, hi) => Math.round((lo + ((mix(`${p.id}:${k}`) % 1000) / 1000) * (hi - lo)) * games);
      const v = {
        general: [games],
        passing: pos === "QB" ? [n("a", 28, 38), n("c", 18, 26), n("y", 190, 310), n("t", 0.6, 2.6), n("i", 0, 1.1)] : [0, 0, 0, 0, 0],
        rushing: pos === "RB" ? [n("a", 12, 21), n("y", 48, 112), n("t", 0.2, 1.4)] : [0, 0, 0],
        receiving: pos === "WR" ? [n("a", 4, 8.5), n("y", 48, 108), n("t", 0.1, 1.2)] : [0, 0, 0],
      };
      return { athlete: { id: p.id, displayName: p.name, shortName: p.name, teamId: t.id, teamShortName: t.abbreviation, position: { abbreviation: pos }, headshot: { href: p.headshot } }, categories: cats.map((c) => ({ name: c.name, values: v[c.name] })) };
    })
  );
  return { requestedSeason: { year, displayName: String(year) }, categories: cats, athletes: games ? athletes : [] };
}
/** The stand-in's football teams with their three leaders on the roster (pickem-week-world's `teams`). */
const withLeaders = (teams) => teams.map((t) => (t.league === FB ? { ...t, roster: [...(t.roster ?? []), ...["QB", "RB", "WR"].map((p) => ({ ...person(t.id, p), abbr: p }))] } : t));
/** A football team's season going into Week 12 (11 games: the stats panel's season a game, fake-espn.js `season`), made up from its
 *  id so a check reads the same numbers every run: ESPN's names in ESPN's categories, its opponents' too, in a real season's ranges. */
const GAMES = 11;
function seasonOf(id) {
  const span = (k, lo, hi, dp = 1) => Math.round((lo + ((mix(`${id}:${k}`) % 1000) / 1000) * (hi - lo)) * 10 ** dp) / 10 ** dp;
  const pass = span("pass", 180, 270);
  const rush = span("rush", 88, 152);
  return {
    own: {
      passing: { totalPointsPerGame: span("pts", 16.5, 29.5), yardsPerGame: Math.round((pass + rush) * 10) / 10, netPassingYardsPerGame: pass, teamGamesPlayed: GAMES },
      rushing: { rushingYardsPerGame: rush },
      miscellaneous: {
        firstDowns: Math.round(span("fd", 16.5, 23.5) * GAMES),
        thirdDownConvPct: span("3rd", 32, 49, 2),
        redzoneTouchdownPct: span("rz", 44, 70, 2),
        possessionTimeSeconds: Math.round(span("top", 27.2, 32.8) * 60 * GAMES),
        totalTakeaways: span("tk", 7, 22, 0),
        totalGiveaways: span("gv", 6, 20, 0),
        totalPenalties: Math.round(span("pen", 4.8, 8.2) * GAMES),
        totalPenaltyYards: Math.round(span("peny", 38, 66) * GAMES),
      },
      defensive: { sacks: span("sk", 14, 40, 0) },
    },
    opp: { passing: { totalPointsPerGame: span("opts", 16.5, 28.5), yardsPerGame: span("oyds", 290, 385) } },
  };
}
const withSeason = (teams) => teams.map((t) => (t.league === FB ? { ...t, season: seasonOf(t.id) } : t));

const PHASES = ["today", "live", "before", "over", "tied", "archived"];
// `live`: today with nothing of the week final yet, Eagles at Jets on (release 1.2: Home's sports card with nothing settled).
const TODAY = ["today", "live"];
const OVER = ["over", "tied", "archived"];

/** Each of the couch's questions' own game, by its event and id ("ask.EJ.part.h1"), so a view can open its page (lane 6 part 60:
 *  sports-types-shots.js page-ask.EJ.part.h1). */
async function questionGames(pool, couch, events) {
  const { rows } = await pool.query(
    `SELECT l.id, l.name, ss.id AS season_id, l.settings->'questions'->0->>'id' AS q, e.event_id
       FROM leagues l JOIN shows s ON s.slug = l.settings->>'showId'
       JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
       JOIN season_events e ON e.season_id = ss.id AND e.episode = (l.settings->>'startEpisode')::int
      WHERE l.couch_id = $1 AND l.settings->'questions'->0->>'id' ~ '^(total|part|most|line)' AND e.event_id = ANY($2::text[])`,
    [couch, Object.values(events).map(String)]
  );
  const key = Object.fromEntries(Object.entries(events).map(([k, id]) => [String(id), k]));
  return Object.fromEntries(rows.map((r) => [`ask.${key[r.event_id]}.${r.q}`, { leagueId: r.id, seasonId: r.season_id, name: r.name, event: r.event_id }]));
}

async function up(pool, o = {}) {
  const phase = o.phase ?? "today";
  if (!PHASES.includes(phase)) throw new Error(`--phase is one of ${PHASES.join(", ")}`);
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("redesign-map-world runs against a local database only");
  // Production's pictures every time (real-pictures.js: the real teams, players and logos, made-up faces, the league's art).
  const w = await pw.up(pool, { pictures: rp.load, fixture: true, teams: (t) => rp.dressTeams(withSeason(withLeaders(t))), events: rp.dressEvents, leagues: rp.dressLeagues });
  const notes = [];
  // The season's leaders going in, on every game still to come.
  dressMatchups(w.espn.events);
  // Last week's game, on the stand-in a few days ahead for now (so its call can be made before kickoff), played 7 days back below.
  w.espn.events.push({ league: FB, id: LAST, at: at(4 * D + 13 * HR), home: G, away: J, state: "pre", network: "FOX" });
  await pool.query("DELETE FROM sports_cache WHERE key LIKE 'zt-standin:%'");

  // The couch's calls (the first tap starts the couch's Call it; each later one joins it and answers).
  const games = { week: w.game };
  const call = async (who, event, side) => {
    const me = await w.call(who);
    let r = await me.call("POST", `/api/sports/call?couch=${w.couch}`, { league: FB, event, team: side, side });
    if (r.status >= 500) r = await me.call("POST", `/api/sports/call?couch=${w.couch}`, { league: FB, event, team: side, side });
    if (r.status !== 200 || !r.body?.game) throw new Error(`${who}'s call on ${event} didn't take: ${r.status} ${JSON.stringify(r.body).slice(0, 300)}`);
    return r.body.game;
  };
  const calls = [
    ["callLast", LAST, [["riley", J], ["jordan", G], ["alex", G]]],
    ["callBK", BK, [["alex", KC], ["jordan", KC], ["riley", BUF], ["sam", BUF]]],
    ["callEJ", EJ, [["alex", E], ["riley", J], ["sam", J]]],
    ["callCG", CG, [["sam", C], ["jordan", G]]],
  ];
  for (const [key, event, picks] of calls) {
    let g = null;
    for (const [who, side] of picks) g = await call(who, event, side);
    games[key] = { leagueId: g.leagueId, seasonId: g.seasonId, name: "Call it", event };
  }
  // --late (lane 6 part 19, rule 2 for picks): jordan joins Eagles at Jets' Call it by its code before kickoff and makes no pick, so
  // once it's on jordan is a seat in it with none, hiding the score (the shield's default): the pick locked at kickoff, as everyone's.
  if (o.late && games.callEJ) {
    const { rows } = await pool.query("SELECT join_code FROM leagues WHERE id = $1", [games.callEJ.leagueId]);
    const j = await (await w.call("jordan")).call("POST", "/api/leagues/join", { code: rows[0].join_code });
    if (j.status !== 200) notes.push(`jordan didn't join callEJ: ${j.status} ${JSON.stringify(j.body).slice(0, 160)}`);
  }

  // The couch's questions on a game (the matchup screen's round 2: docs/design-round/matchup-r2-spec.md), answered before kickoff as
  // the calls are: the first answer starts each question's game, later ones join. The total's line is the one the screen shows. A
  // most's answer is a person's ESPN id (the season's people hold them once its fill is in: a moment after the call made the season),
  // one of the server's two (src/lib/sports/ask-people.ts: each team's most projected in the tape's recorded week who's on its roster,
  // else its season's leader), so each is said below as the side whose plate it is; one the game doesn't ask now is left out, noted; one it asks of a single player
  // at his own number ("line.PYDS") is answered over and under in turn.
  const ask = async (who, event, home, id, answer, line) => {
    const me = await w.call(who);
    let r;
    for (let i = 0; i < 8; i++) {
      r = await me.call("POST", `/api/sports/ask?couch=${w.couch}`, { league: FB, event, team: home, id, answer, line });
      if (r.status !== 409 || !/people yet/.test(JSON.stringify(r.body))) break;
      await new Promise((ok) => setTimeout(ok, 1500));
    }
    if (r.status !== 200 || !r.body?.ask) throw new Error(`${who}'s answer to ${id} on ${event} didn't take: ${r.status} ${JSON.stringify(r.body).slice(0, 300)}`);
    return r.body.ask;
  };
  const plates = async (event, home, stat) => {
    const away = w.espn.events.find((e) => e.id === event).away;
    const r = await (await w.call("alex")).call("GET", `/api/sports/matchup?league=${encodeURIComponent(FB)}&event=${event}&away=${away}&home=${home}`);
    const m = (r.body?.most ?? []).find((x) => x.stat === stat);
    // No two close enough: one player at his own number (lane 6 part 61), answered over and under in turn.
    if (m?.line !== undefined) return { line: m.line };
    return m ? { [away]: m.people[0].id, [home]: m.people[1].id } : null;
  };
  const asks = [
    [BK, KC, "total", [["riley", "over"], ["alex", "under"], ["jordan", "over"]], 44.5],
    [BK, KC, "part.h1", [["sam", BUF], ["alex", KC], ["riley", BUF]]],
    // The fold's (session 4): Bills at Chiefs', the Chiefs' leaders had the most of all three at its final (boxOf).
    [BK, KC, "most.PYDS", [["riley", BUF], ["alex", KC], ["jordan", BUF]]],
    [BK, KC, "most.RYDS", [["sam", KC], ["riley", BUF]]],
    [BK, KC, "most.RECYDS", [["alex", BUF], ["jordan", KC]]],
    [BK, KC, "part.h2", [["riley", KC], ["sam", BUF]]],
    [EJ, J, "total", [["alex", "over"], ["riley", "under"], ["sam", "under"]], 41.5],
    [EJ, J, "part.h1", [["riley", J], ["alex", E]]],
    [EJ, J, "most.PYDS", [["alex", E], ["riley", J], ["sam", J]]],
    [EJ, J, "most.RECYDS", [["riley", J], ["alex", E]]],
    [CG, G, "total", [["sam", "under"], ["jordan", "over"]], 44.5],
    // To come: sam and jordan in a couple of the fold's; alex in none (his move).
    [CG, G, "most.PYDS", [["sam", C], ["jordan", G]]],
    [CG, G, "most.RECYDS", [["jordan", G]]],
    [CG, G, "part.h2", [["sam", C], ["jordan", G]]],
  ];
  for (const [event, home, id, answers, line] of asks) {
    const two = id.startsWith("most.") ? await plates(event, home, id.slice(5)) : null;
    if (id.startsWith("most.") && !two) {
      notes.push(`${id} isn't asked on ${event} now: nobody answered it`);
      continue;
    }
    if (two?.line !== undefined) {
      for (const [i, [who]] of answers.entries()) await ask(who, event, home, id.replace("most.", "line."), i % 2 ? "under" : "over", two.line);
      continue;
    }
    for (const [who, answer] of answers) await ask(who, event, home, id, two ? two[answer] : answer, line);
  }
  w.asks = await questionGames(pool, w.couch, { BK, EJ, CG });

  // The week's Pick'em: everyone on it picks every game still to come, each their own way.
  for (const who of ["riley", "jordan", "sam"]) await w.join(who);
  const weekQ = (await (await w.call("alex")).call("GET", `/api/seasons/${w.game.seasonId}/answers?league=${w.game.leagueId}`)).body.questions.find((x) => x.each === "game");
  const open = (weekQ?.games ?? []).filter((g) => !g.started && g.sides?.length === 2);
  const side = (g, how, i) => {
    const home = g.sides.find((s) => s.home)?.id ?? g.sides[1].id;
    const away = g.sides.find((s) => s.id !== home).id;
    return how === "home" ? home : how === "away" ? away : i % 2 ? home : away;
  };
  const ways = { alex: "home", riley: "away", jordan: "mixed", sam: "home" };
  const weekPicks = {};
  // --phase (lane 6 part 11, BACKLOG 590's (d)): the week's other states. `before`: nothing of the week begun, alex with 3 picks left
  // ("Pick 3 more"); `over`: every game of the week final, the home side winning each, so each one's right is how many of the first
  // games they picked home, counted from the week's size (lane 6 part 30: the week's linked games are fewer than they were, and a
  // fixed 5 and 4 on a week of 4 made a tie): Jordan every game alone, alex one short, riley two, sam three; `tied`: alex level with
  // Jordan; `archived`: `over`, then alex archives the week's Pick'em and Bills at Chiefs' Call it (the real route, as Game settings does).
  const ended = OVER.includes(phase);
  const n = open.length;
  const rights = { jordan: n, alex: phase === "tied" ? n : n - 1, riley: n - 2, sam: n - 3 };
  for (const [who, how] of Object.entries(ways)) {
    const picks = Object.fromEntries(
      open.map((g, i) => [g.id, ended ? side(g, i < rights[who] ? "home" : "away", i) : g.id === BK ? (who === "riley" || who === "sam" ? BUF : KC) : g.id === CB ? (who === "alex" ? CIN : BAL) : side(g, how, i)])
    );
    if (phase === "before" && who === "alex") for (const g of open.slice(-3)) delete picks[g.id];
    await w.pick(who, picks);
    weekPicks[who] = picks;
  }

  // --h2h (lane 6 part 51, the head-to-head module's pick'em): the gallery's Head-to-head pick'em (start-gallery sports.json
  // sp-h2h-pickem: a pick for every game each week, each week against one of the couch, whoever gets more right wins it) through Start
  // a game's spec route on the week's slate from this week on, as the gallery starts it; riley, jordan and sam join, and everyone makes
  // the week's Pick'em picks on it too (so its matchups read what the Pick'em's table reads), all before kickoff.
  if (o.h2h) {
    const { sportSpec } = require("../../src/lib/game/start-gallery/sports.js");
    const gallery = JSON.parse(fs.readFileSync(path.join(__dirname, "../../src/lib/game/start-gallery/sports.json"), "utf8"));
    const { rows: sp } = await pool.query("SELECT settings FROM leagues WHERE id = $1", [w.game.leagueId]);
    const from = sp[0]?.settings?.span?.from ?? sp[0]?.settings?.startEpisode ?? sp[0]?.settings?.episode ?? null;
    const spec = sportSpec(gallery.bases.find((b) => b.id === "sp-h2h-pickem"), "football/nfl", { from, to: null });
    const r = await (await w.call("alex")).call("POST", `/api/seasons/${w.game.seasonId}/start?couch=${w.couch}`, {
      spec,
      name: "Head-to-head pick'em",
      tell: false,
      another: true,
      made: { how: "gallery", base: "sp-h2h-pickem" },
    });
    if (r.status !== 200) notes.push(`h2h didn't start (from ${from}): ${r.status} ${JSON.stringify(r.body).slice(0, 300)}`);
    else {
      const { leagueId } = r.body;
      games.h2h = { leagueId, seasonId: w.game.seasonId, name: "Head-to-head pick'em" };
      const { rows } = await pool.query("SELECT join_code FROM leagues WHERE id = $1", [leagueId]);
      for (const who of ["riley", "jordan", "sam"]) {
        const j = await (await w.call(who)).call("POST", "/api/leagues/join", { code: rows[0].join_code });
        if (j.status !== 200) notes.push(`${who} didn't join h2h: ${j.status} ${JSON.stringify(j.body).slice(0, 160)}`);
      }
      const url = `/api/seasons/${w.game.seasonId}/answers?league=${leagueId}`;
      for (const [who, picks] of Object.entries(weekPicks)) {
        const me = await w.call(who);
        const q = ((await me.call("GET", url)).body.questions ?? []).find((x) => x.each === "game");
        const a = q && (await me.call("POST", url, { answers: { [q.id]: picks } }));
        if (!q || a.status !== 200) notes.push(`${who}'s h2h picks: ${q ? `${a.status} ${JSON.stringify(a.body).slice(0, 200)}` : "no question"}`);
      }
    }
  }

  // --squares (lane 6 part 14, S5): Squares on three of the couch's games, alex's start through Start a game's route (football's
  // 'squares': a 10 by 10 picked, a point at each of the first three quarters' ends, two at the final), riley, jordan and sam joining;
  // everyone takes squares before kickoff (each their own spread: the take route, PUT /api/leagues/<id>/squares). Bills at Chiefs is
  // played below (its digits drawn at the lock, every pay paid from the stand-in's period scores), Eagles at Jets is on (nothing
  // paid yet), Cowboys at Giants still to come (riley, jordan and sam have theirs; alex none yet: his move). Each of the first two
  // has 22 squares each taken and 12 left nobody's (a pay on one pays nobody), dealt from a seeded shuffle so every run is the same.
  if (o.squares) {
    const deck = Array.from({ length: 100 }, (_, i) => i).sort((a, b) => mix(`sq${a}`) - mix(`sq${b}`));
    const share = (i) => deck.slice(i * 22, i * 22 + 22).sort((a, b) => a - b);
    const TAKE = { alex: share(0), riley: share(1), jordan: share(2), sam: share(3) };
    // Bills at Chiefs' play log, its scores by quarter (Chiefs at home first: 3-7, 10-17, 17-20, 24-27 at the final): ESPN's drives'
    // scoring plays, so its quarters' ends are read as a real final's are (a summary with no plays pays every quarter on the final).
    const bk = w.espn.events.find((x) => x.id === BK);
    const kick = Date.now() - 4 * HR;
    const scoring = [[1, BUF, "Passing Touchdown", 0, 7], [1, KC, "Field Goal Good", 3, 7], [2, BUF, "Rushing Touchdown", 3, 14], [2, KC, "Passing Touchdown", 10, 14], [2, BUF, "Field Goal Good", 10, 17], [3, KC, "Rushing Touchdown", 17, 17], [3, BUF, "Field Goal Good", 17, 20], [4, BUF, "Passing Touchdown", 17, 27], [4, KC, "Passing Touchdown", 24, 27]];
    if (bk) bk.drives = scoring.map(([q, team, type, home, away], i) => ({ id: `${BK}d${i}`, team: { id: team }, plays: [{ id: `${BK}p${i}`, text: type, type: { text: type }, period: { number: q }, homeScore: home, awayScore: away, wallclock: new Date(kick + ((q - 1) * 45 + 10 + i * 3) * 60_000).toISOString(), scoringPlay: true, start: { team: { id: team } } }] }));
    for (const [key, event, home] of [["squaresBK", BK, KC], ["squaresEJ", EJ, J], ["squaresCG", CG, G]]) {
      const r = await (await w.call("alex")).call("POST", `/api/sports/start?couch=${w.couch}`, { league: FB, team: home, games: [event], game: "squares", tell: false, another: true });
      if (r.status !== 200) {
        notes.push(`${key} didn't start: ${r.status} ${JSON.stringify(r.body).slice(0, 300)}`);
        continue;
      }
      games[key] = { leagueId: r.body.leagueId, seasonId: r.body.seasonId, name: "Squares", event };
      const { rows } = await pool.query("SELECT join_code FROM leagues WHERE id = $1", [r.body.leagueId]);
      for (const who of ["riley", "jordan", "sam"]) {
        const j = await (await w.call(who)).call("POST", "/api/leagues/join", { code: rows[0].join_code });
        if (j.status !== 200) notes.push(`${who} didn't join ${key}: ${j.status} ${JSON.stringify(j.body).slice(0, 160)}`);
      }
      for (const [who, cells] of Object.entries(TAKE)) {
        if (key === "squaresCG" && who === "alex") continue;
        const seat = (await pool.query(`SELECT m.player_id FROM league_memberships m JOIN "user" u ON u.id = m.user_id WHERE m.league_id = $1 AND u.username = $2`, [r.body.leagueId, `zt_nd_${who}`])).rows[0]?.player_id;
        const t = seat && (await (await w.call(who)).call("PUT", `/api/leagues/${r.body.leagueId}/squares`, { playerId: seat, cells }));
        if (!t || t.status !== 200) notes.push(`${who}'s squares on ${key} didn't take: ${t ? `${t.status} ${JSON.stringify(t.body).slice(0, 160)}` : "no seat"}`);
      }
    }
  }

  // --night (lane 6 part 21, S6): the Game-night draft (football's 'short': three each, a snake, every one scores) through Start a
  // game's route, its draft through the draft route (Start, then each turn's pick: the first player left in the pool's own order):
  //   nightEJ   Eagles at Jets: alex's, riley and sam in, drafted before kickoff, on once the game's begun (its live view's chip, row
  //             and door; the page mid-game)
  //   nightBK   Bills at Chiefs (played): alex's, riley and sam in, drafted before kickoff (lane 6 part 32: a finished draft's reveal,
  //             show-nightBK)
  //   nightCG   Cowboys at Giants (tomorrow): alex's, jordan and sam in, the draft started and on alex's turn (on the clock)
  //   nightCGb  Cowboys at Giants: jordan's, alex and sam in, the draft not started (before)
  //   nightEJs  Eagles at Jets: riley's, alex and sam in, started and stopped on sam's turn (lane 6 part 22, rule 2 for a draft): the
  //             kickoff closes it with riley's and alex's 1st picks made and the rest empty; sam's pick after kickoff is refused
  //             (the world's notes say the route's answer)
  if (o.night) {
    for (const [key, event, home, maker, others, stop] of [
      ["nightEJ", EJ, J, "alex", ["riley", "sam"], null],
      ["nightBK", BK, KC, "alex", ["riley", "sam"], null],
      ["nightEJs", EJ, J, "riley", ["alex", "sam"], "sam"],
      ["nightCG", CG, G, "alex", ["jordan", "sam"], "alex"],
      ["nightCGb", CG, G, "jordan", ["alex", "sam"], "start"],
    ]) {
      const r = await (await w.call(maker)).call("POST", `/api/sports/start?couch=${w.couch}`, { league: FB, team: home, games: [event], game: "short", tell: false, another: true, ...(o.own ? { pace: "own" } : {}) });
      if (r.status !== 200) {
        notes.push(`${key} didn't start: ${r.status} ${JSON.stringify(r.body).slice(0, 300)}`);
        continue;
      }
      const { leagueId, seasonId } = r.body;
      games[key] = { leagueId, seasonId, name: "A draft", event };
      const { rows } = await pool.query("SELECT join_code FROM leagues WHERE id = $1", [leagueId]);
      for (const who of others) {
        const j = await (await w.call(who)).call("POST", "/api/leagues/join", { code: rows[0].join_code });
        if (j.status !== 200) notes.push(`${who} didn't join ${key}: ${j.status} ${JSON.stringify(j.body).slice(0, 160)}`);
      }
      if (stop === "start") continue;
      const st = await (await w.call(maker)).call("POST", `/api/seasons/${seasonId}/draft`, { leagueId, action: "start" });
      if (st.status !== 200) {
        notes.push(`${key}'s draft didn't start: ${st.status} ${JSON.stringify(st.body).slice(0, 200)}`);
        continue;
      }
      const seats = new Map((await pool.query(`SELECT m.player_id, u.username FROM league_memberships m JOIN "user" u ON u.id = m.user_id WHERE m.league_id = $1`, [leagueId])).rows.map((x) => [x.player_id, x.username.replace(/^zt_nd_/, "")]));
      for (let i = 0; i < 30; i++) {
        const d = await (await w.call(maker)).call("GET", `/api/seasons/${seasonId}/draft?couch=${w.couch}`);
        const g = (d.body.games ?? []).find((x) => x.leagueId === leagueId);
        if (!g || g.phase !== "live") break;
        const who = seats.get(g.turns[g.made]);
        if (!who || who === stop) break;
        const taken = new Set(Object.keys(g.owners ?? {}).filter((id) => (g.owners[id] ?? []).length));
        const left = [...g.cast].filter((f) => !taken.has(f.id)).sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999));
        let ok = false;
        for (const f of left.slice(0, 5)) {
          const pk = await (await w.call(who)).call("POST", `/api/seasons/${seasonId}/draft`, { leagueId, action: "pick", castawayId: f.id, n: g.made + 1 });
          if (pk.status === 200) {
            ok = true;
            break;
          }
        }
        if (!ok) {
          notes.push(`${key}: ${who}'s pick ${g.made + 1} didn't take`);
          break;
        }
      }
    }
  }

  // --few (lane 6 part 22, S7): Pick a few (football's 'pickAFew': pick three, 3 points for each with the game's most receiving yards)
  // through Start a game's route on three of the couch's games, the picks through the answers route, all before kickoff:
  //   fewBK   Bills at Chiefs (played): alex's, riley and sam in; the Chiefs' WR had the most (alex and sam have him, riley doesn't)
  //   fewEJ   Eagles at Jets (on): alex's, riley and sam in, each with three
  //   fewCG   Cowboys at Giants (tomorrow): alex's, jordan and sam in with theirs; alex none yet (his move)
  if (o.few) {
    const P = (team, pos) => person(team, pos);
    for (const [key, event, home, others, picks] of [
      ["fewBK", BK, KC, ["riley", "sam"], { alex: [P(KC, "WR"), P(BUF, "WR"), P(KC, "RB")], riley: [P(BUF, "WR"), P(BUF, "RB"), P(KC, "RB")], sam: [P(KC, "WR"), P(BUF, "RB"), P(BUF, "WR")] }],
      ["fewEJ", EJ, J, ["riley", "sam"], { alex: [P(E, "WR"), P(J, "WR"), P(E, "RB")], riley: [P(J, "WR"), P(J, "RB"), P(E, "RB")], sam: [P(J, "WR"), P(E, "WR"), P(J, "RB")] }],
      ["fewCG", CG, G, ["jordan", "sam"], { jordan: [P(G, "WR"), P(G, "RB"), P(C, "WR")], sam: [P(C, "WR"), P(C, "RB"), P(G, "WR")] }],
    ]) {
      const r = await (await w.call("alex")).call("POST", `/api/sports/start?couch=${w.couch}`, { league: FB, team: home, games: [event], game: "pickAFew", tell: false, another: true });
      if (r.status !== 200) {
        notes.push(`${key} didn't start: ${r.status} ${JSON.stringify(r.body).slice(0, 300)}`);
        continue;
      }
      const { leagueId, seasonId } = r.body;
      games[key] = { leagueId, seasonId, name: "Pick a few", event };
      const { rows } = await pool.query("SELECT join_code FROM leagues WHERE id = $1", [leagueId]);
      for (const who of others) {
        const j = await (await w.call(who)).call("POST", "/api/leagues/join", { code: rows[0].join_code });
        if (j.status !== 200) notes.push(`${who} didn't join ${key}: ${j.status} ${JSON.stringify(j.body).slice(0, 160)}`);
      }
      const url = `/api/seasons/${seasonId}/answers?league=${leagueId}`;
      for (const [who, people] of Object.entries(picks)) {
        const me = await w.call(who);
        const q = (await me.call("GET", url)).body.questions?.find((x) => x.answer === "person" && x.pick);
        if (!q) {
          notes.push(`${key}: no pick-a-few question for ${who}`);
          continue;
        }
        // The question's faces by the stand-in's people (their ESPN id, else their name).
        const ids = people.map((p) => (q.faces ?? []).find((f) => f.id === `espn:${p.id}` || f.id === p.id || f.name === p.name)?.id).filter(Boolean);
        const a = await me.call("POST", url, { answers: { [q.id]: ids } });
        if (a.status !== 200 || ids.length !== people.length) notes.push(`${who}'s picks on ${key} didn't take: ${ids.length} of ${people.length} found; ${a.status} ${JSON.stringify(a.body).slice(0, 200)}`);
      }
    }
  }

  // --props (lane 6 part 38, the answers module's sports row): the gallery's Prop sheet (start-gallery sports.json sp-props, football's
  // spec: who wins, who throws for the most yards, the total over or under the line) through Start a game's spec route, as the gallery
  // starts it, on each game's own season and that game alone; picks through the answers route, all before kickoff:
  //   propsBK   Bills at Chiefs (played 27-24 to the Chiefs, the Chiefs' QB the most yards, 51 over 47.5): alex (KC, the Chiefs'
  //             QB, under: 2 of 3), riley (BUF, the Bills' QB, over: 1 of 3), jordan (KC, the Chiefs' QB, over: 3 of 3)
  //   propsEJ   Eagles at Jets (on): alex (PHI, the Eagles' QB, over), riley (NYJ, the Jets' QB, under), sam (NYJ, the Eagles' QB,
  //             no total: 2 of 3 called)
  //   propsCG   Cowboys at Giants (tomorrow): jordan and sam in with theirs; alex none yet (his move)
  if (o.props) {
    const gallery = JSON.parse(fs.readFileSync(path.join(__dirname, "../../src/lib/game/start-gallery/sports.json"), "utf8"));
    const base = gallery.bases.find((b) => b.id === "sp-props");
    const spec = base.by.football.spec;
    // Eagles at Jets carries a line too (the stand-in's other two have theirs), so its total counts.
    const ej = w.espn.events.find((e) => e.id === EJ);
    if (ej && !ej.odds) ej.odds = { details: "ZNYJ -1.5", spread: -1.5, overUnder: 41.5 };
    await pool.query("DELETE FROM sports_cache WHERE key LIKE 'zt-standin:%'");
    const Q = (team) => person(team, "QB");
    for (const [key, call, others, picks] of [
      ["propsBK", "callBK", ["riley", "jordan"], { alex: [KC, Q(KC), "under"], riley: [BUF, Q(BUF), "over"], jordan: [KC, Q(KC), "over"] }],
      ["propsEJ", "callEJ", ["riley", "sam"], { alex: [E, Q(E), "over"], riley: [J, Q(J), "under"], sam: [J, Q(E), null] }],
      ["propsCG", "callCG", ["jordan", "sam"], { jordan: [G, Q(G), "over"], sam: [C, Q(C), "under"] }],
    ]) {
      const on = games[call];
      if (!on) continue;
      const { rows: ev } = await pool.query("SELECT episode FROM season_events WHERE season_id = $1 AND event_id = $2", [on.seasonId, on.event]);
      const ep = ev[0]?.episode;
      if (!Number.isInteger(ep)) {
        notes.push(`${key}: no episode for ${on.event}`);
        continue;
      }
      const r = await (await w.call("alex")).call("POST", `/api/seasons/${on.seasonId}/start?couch=${w.couch}`, {
        spec: { ...spec, span: { from: ep, to: ep } },
        name: "Prop sheet",
        tell: false,
        another: true,
        made: { how: "gallery", base: "sp-props" },
      });
      if (r.status !== 200) {
        notes.push(`${key} didn't start: ${r.status} ${JSON.stringify(r.body).slice(0, 300)}`);
        continue;
      }
      const { leagueId } = r.body;
      games[key] = { leagueId, seasonId: on.seasonId, name: "Prop sheet", event: on.event };
      const { rows } = await pool.query("SELECT join_code FROM leagues WHERE id = $1", [leagueId]);
      for (const who of others) {
        const j = await (await w.call(who)).call("POST", "/api/leagues/join", { code: rows[0].join_code });
        if (j.status !== 200) notes.push(`${who} didn't join ${key}: ${j.status} ${JSON.stringify(j.body).slice(0, 160)}`);
      }
      const url = `/api/seasons/${on.seasonId}/answers?league=${leagueId}`;
      for (const [who, [side, top, total]] of Object.entries(picks)) {
        const me = await w.call(who);
        const qs = (await me.call("GET", url)).body.questions ?? [];
        const byId = (id) => qs.find((q) => q.id === id || q.id.startsWith(`${id}`));
        const winner = byId("winner");
        const most = byId("top");
        const ou = byId("total");
        // The question's faces by the stand-in's person (their ESPN id, else their name), as --few's.
        const face = most && (most.faces ?? []).find((f) => f.id === `espn:${top.id}` || f.id === top.id || f.name === top.name)?.id;
        const answers = { ...(winner ? { [winner.id]: side } : {}), ...(most && face ? { [most.id]: face } : {}), ...(ou && total ? { [ou.id]: total } : {}) };
        const a = await me.call("POST", url, { answers });
        if (a.status !== 200 || !winner || !most || !face || !ou) notes.push(`${who}'s props on ${key}: ${qs.map((q) => q.id).join(",")}; face ${face ?? "none"}; ${a.status} ${JSON.stringify(a.body).slice(0, 200)}`);
      }
    }
  }

  // --bank (lane 6 part 49, the bank module's sports views): the gallery's Betting pool (start-gallery sports.json sp-bank, football's
  // spec: 500 points to bet on the total over or under the line, the margin, who throws for the most yards, or a ticket) through Start
  // a game's spec route, on each game's own season and that game alone; bets through the answers route ({ answer, stake }), all before
  // kickoff. Bills at Chiefs ended 27-24 (a 3-point margin, 51 over 47.5, the Chiefs' QB the most yards):
  //   bankBK   alex (under 100: lost; 1-6 by 50: won; the Chiefs' QB 100: won), riley (over 150: won; 7-13 by 50: lost; the Bills'
  //            QB 50: lost), jordan (over 50: won; the Chiefs' QB 200: won)
  //   bankEJ   Eagles at Jets (on): alex (over 100, 1-6 by 50, the Eagles' QB 100), riley (under 200, the Jets' QB 100), sam (7-13 by
  //            80, the Eagles' QB 60)
  //   bankCG   Cowboys at Giants (tomorrow): jordan (over 120) and sam (the Cowboys' QB 90) in; alex none yet (his move)
  if (o.bank) {
    const gallery = JSON.parse(fs.readFileSync(path.join(__dirname, "../../src/lib/game/start-gallery/sports.json"), "utf8"));
    const base = gallery.bases.find((b) => b.id === "sp-bank");
    const spec = base.by.football.spec;
    const ej = w.espn.events.find((e) => e.id === EJ);
    if (ej && !ej.odds) ej.odds = { details: "ZNYJ -1.5", spread: -1.5, overUnder: 41.5 };
    await pool.query("DELETE FROM sports_cache WHERE key LIKE 'zt-standin:%'");
    const Q = (team) => person(team, "QB");
    for (const [key, call, others, bets] of [
      ["bankBK", "callBK", ["riley", "jordan"], { alex: { total: ["under", 100], margin: ["1-6", 50], top: [Q(KC), 100] }, riley: { total: ["over", 150], margin: ["7-13", 50], top: [Q(BUF), 50] }, jordan: { total: ["over", 50], top: [Q(KC), 200] } }],
      ["bankEJ", "callEJ", ["riley", "sam"], { alex: { total: ["over", 100], margin: ["1-6", 50], top: [Q(E), 100] }, riley: { total: ["under", 200], top: [Q(J), 100] }, sam: { margin: ["7-13", 80], top: [Q(E), 60] } }],
      ["bankCG", "callCG", ["jordan", "sam"], { jordan: { total: ["over", 120] }, sam: { top: [Q(C), 90] } }],
    ]) {
      const on = games[call];
      if (!on) continue;
      const { rows: ev } = await pool.query("SELECT episode FROM season_events WHERE season_id = $1 AND event_id = $2", [on.seasonId, on.event]);
      const ep = ev[0]?.episode;
      if (!Number.isInteger(ep)) {
        notes.push(`${key}: no episode for ${on.event}`);
        continue;
      }
      const r = await (await w.call("alex")).call("POST", `/api/seasons/${on.seasonId}/start?couch=${w.couch}`, {
        spec: { ...spec, span: { from: ep, to: ep } },
        name: "Betting pool",
        tell: false,
        another: true,
        made: { how: "gallery", base: "sp-bank" },
      });
      if (r.status !== 200) {
        notes.push(`${key} didn't start: ${r.status} ${JSON.stringify(r.body).slice(0, 300)}`);
        continue;
      }
      const { leagueId } = r.body;
      games[key] = { leagueId, seasonId: on.seasonId, name: "Betting pool", event: on.event };
      const { rows } = await pool.query("SELECT join_code FROM leagues WHERE id = $1", [leagueId]);
      for (const who of others) {
        const j = await (await w.call(who)).call("POST", "/api/leagues/join", { code: rows[0].join_code });
        if (j.status !== 200) notes.push(`${who} didn't join ${key}: ${j.status} ${JSON.stringify(j.body).slice(0, 160)}`);
      }
      const url = `/api/seasons/${on.seasonId}/answers?league=${leagueId}`;
      for (const [who, mine] of Object.entries(bets)) {
        const me = await w.call(who);
        const qs = (await me.call("GET", url)).body.questions ?? [];
        const byId = (id) => qs.find((q) => q.id === id || q.id.startsWith(`${id}`));
        const answers = {};
        for (const [id, [value, stake]] of Object.entries(mine)) {
          const q = byId(id);
          if (!q) continue;
          // A person's answer is the question's face for the stand-in's person (their ESPN id, else their name), as --props's.
          const answer = id === "top" ? (q.faces ?? []).find((f) => f.id === `espn:${value.id}` || f.id === value.id || f.name === value.name)?.id : value;
          if (answer) answers[q.id] = { answer, stake };
        }
        const a = await me.call("POST", url, { answers });
        if (a.status !== 200 || Object.keys(answers).length !== Object.keys(mine).length) notes.push(`${who}'s bets on ${key}: ${qs.map((q) => q.id).join(",")}; took ${Object.keys(answers).length} of ${Object.keys(mine).length}; ${a.status} ${JSON.stringify(a.body).slice(0, 200)}`);
      }
    }
  }

  // A season league on the slate (lineups, head to head), when the stand-in can hold one.
  if (o.season) {
    const r = await (await w.call("alex")).call("POST", `/api/sports/start?couch=${w.couch}`, { league: FB, slate: {}, game: "season", tell: false });
    if (r.status === 200) {
      games.season = r.body;
      for (const who of ["riley", "jordan", "sam"]) {
        const { rows } = await pool.query("SELECT join_code FROM leagues WHERE id = $1", [r.body.leagueId]);
        const j = await (await w.call(who)).call("POST", "/api/leagues/join", { code: rows[0].join_code });
        if (j.status !== 200) notes.push(`${who} didn't join the season league: ${j.status} ${JSON.stringify(j.body).slice(0, 160)}`);
      }
    } else notes.push(`the season league didn't start: ${r.status} ${JSON.stringify(r.body).slice(0, 300)}`);
  }

  // Played: last week's a week back, tonight's two a few hours back; then the live one begun, and riley watching it.
  // `before`: last week's alone. Ended: every game of the week a final in the two days back (Week 12 began three days back:
  // check-sports-couch.js calendarsAround), the earliest kickoff furthest back, the home side ahead.
  const SCORES = [[24, 17], [27, 20], [21, 13], [30, 23], [20, 17], [26, 10], [23, 16], [28, 21]];
  // Each final at a real kickoff slot this far back (post: the last 1:00, 4:25 or 8:20 PM at or before it).
  const AGO = [50, 47, 30, 27, 9, 6, 3, 2].map((h) => Date.now() - Date.parse(post(-h * HR)));
  const kick = (g) => String(w.espn.events.find((e) => e.id === g.id)?.at ?? "");
  const byKickoff = [...open].sort((a, b) => kick(a).localeCompare(kick(b)));
  const played = await rw.playFinals(pool, w, [
    [LAST, [23, 20], 7 * D],
    ...(phase === "today" ? [[BK, [24, 27], 4 * HR], [CB, [23, 20], 3.5 * HR]] : []),
    ...(ended ? byKickoff.map((g) => { const i = open.indexOf(g); return [g.id, SCORES[i % SCORES.length], AGO[byKickoff.indexOf(g) % AGO.length]]; }) : []),
  ]);
  if (TODAY.includes(phase)) await w.kickoff(EJ, o.quarter ? 40 + (o.quarter - 1) * 35 : 40);
  // Rule 2 for a draft (lane 6 part 22): sam's pick on the draft Eagles at Jets' kickoff closed, refused (409), said in the notes.
  if (TODAY.includes(phase) && games.nightEJs) {
    const g = games.nightEJs;
    const d = (await (await w.call("sam")).call("GET", `/api/seasons/${g.seasonId}/draft?couch=${w.couch}`)).body.games?.find((x) => x.leagueId === g.leagueId);
    const free = (d?.cast ?? []).find((f) => !(d.owners?.[f.id] ?? []).length);
    const pk = free && (await (await w.call("sam")).call("POST", `/api/seasons/${g.seasonId}/draft`, { leagueId: g.leagueId, action: "pick", castawayId: free.id, n: (d?.made ?? 0) + 1 }));
    notes.push(`nightEJs after kickoff: phase ${d?.phase}, shut ${d?.shut ?? "no"}, ${d?.made} picks made; sam's pick: ${pk ? `${pk.status} ${JSON.stringify(pk.body).slice(0, 120)}` : "nobody free"}`);
  }
  if (TODAY.includes(phase) && o.quarter > 1) {
    // Eagles at Jets in its o.quarter'th quarter (Jets at home first, as the stand-in's score is): its scoring plays so far.
    const ej = w.espn.events.find((x) => x.id === EJ);
    const kick = Date.parse(ej.at);
    const plays = [[1, E, "Passing Touchdown", 0, 7], [1, J, "Field Goal Good", 3, 7], [2, J, "Rushing Touchdown", 10, 7], [3, E, "Passing Touchdown", 10, 14], [3, J, "Passing Touchdown", 17, 14], [4, E, "Field Goal Good", 17, 17]].filter(([q]) => q <= o.quarter);
    const last = plays[plays.length - 1];
    // Each play its game clock too, as ESPN's has it (lane 6 part 32: "Where are you?" places your own clock by it, so a holder on a
    // delay is shot before and after a pay): a quarter's first scoring play at 9:12, its second at 2:47.
    const clockOf = (q, i) => (plays.slice(0, i).some(([x]) => x === q) ? "2:47" : "9:12");
    // A passing touchdown's sentence names its passer and receiver as ESPN's play-by-play does ("J.Goff pass short right to A.St. Brown
    // for 24 yards, TOUCHDOWN."), so the reader credits the team's WR their receiving yards on your own clock (lane 6 part 34: Pick a
    // few's picks have lines at a holder's moment, so its place shows).
    const short = (team, pos) => {
      const [first, ...rest] = person(team, pos).name.split(" ");
      return `${first[0]}.${rest.join(" ")}`;
    };
    const textOf = (type, team, i) => (type === "Passing Touchdown" ? `${short(team, "QB")} pass short right to ${short(team, "WR")} for ${18 + i * 3} yards, TOUCHDOWN.` : type);
    ej.drives = plays.map(([q, team, type, home, away], i) => ({ id: `${EJ}d${i}`, team: { id: team }, plays: [{ id: `${EJ}p${i}`, text: textOf(type, team, i), type: { text: type }, period: { number: q }, clock: { displayValue: clockOf(q, i) }, homeScore: home, awayScore: away, wallclock: new Date(kick + ((q - 1) * 35 + 8 + i * 3) * 60_000).toISOString(), scoringPlay: true, start: { team: { id: team } } }] }));
    Object.assign(ej, { score: [last[3], last[4]], clock: { period: o.quarter, display: "8:40", detail: `8:40 - ${["", "1st", "2nd", "3rd", "4th"][o.quarter]}` } });
    await pool.query("DELETE FROM sports_cache WHERE key LIKE 'zt-standin:%'");
  }
  if (o.leaders != null) {
    const teams = w.espn.teams.filter((t) => t.league === FB);
    Object.assign(w.espn.leaders, { [FB]: leadersPage(teams, 2026, o.leaders), [`${FB}@2025`]: leadersPage(teams, 2025, 17) });
  }
  if (o.h2hLast && games.h2h) await h2hLastWeek(pool, games.h2h);
  // The week's episode airs at its first game (as the hourly job keeps a slate's week): playFinals moves a lone game's episode only,
  // so a week played to its end otherwise kept its first kickoff to come, and the couch's lists still offered it to join.
  await pool.query(
    `UPDATE season_episodes se SET air_at = x.first
       FROM (SELECT season_id, episode, min(starts_at) AS first FROM season_events WHERE league = $1 AND season_id = $2 GROUP BY 1, 2) x
      WHERE se.season_id = x.season_id AND se.number = x.episode`,
    [FB, w.game.seasonId]
  );
  dressMatchups(w.espn.events);
  if (TODAY.includes(phase)) {
    const watching = await (await w.call("riley")).call("POST", `/api/sports/watching?couch=${w.couch}`, { league: FB, game: EJ, on: true });
    if (watching.status !== 200) notes.push(`riley's I'm watching didn't take: ${watching.status}`);
  }
  if (phase === "archived") {
    for (const key of ["week", "callBK"]) {
      const g = games[key];
      const r = await (await w.call("alex")).call("POST", `/api/seasons/${g.seasonId}/backstage/end?couch=${w.couch}`, { action: "archive", leagueId: g.leagueId });
      if (r.status !== 200) notes.push(`alex's archive of ${key} didn't take: ${r.status} ${JSON.stringify(r.body).slice(0, 160)}`);
    }
  }

  // The story show: Below Deck 13 (the catalog's season), followed at each one's own point.
  const bd = (await pool.query("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = 'below-deck' AND ss.season_number = 13 LIMIT 1")).rows[0]?.id;
  if (bd) {
    for (const [who, seen] of [["alex", 9], ["riley", 10], ["jordan", 8], ["casey", 10]])
      await pool.query(
        `INSERT INTO show_follows (user_id, season_id, seen_through) SELECT u.id, $2, $3 FROM "user" u WHERE u.username = $1
          ON CONFLICT DO NOTHING`,
        [`zt_nd_${who}`, bd, seen]
      );
  } else notes.push("Below Deck 13 isn't in this database: no story show");

  // Joanna's seat: casey on the couch (as busy-couch-world puts her), the hub opening on it.
  await pool.query(
    `INSERT INTO couch_members (couch_id, user_id, role, joined_at) SELECT c.id, u.id, 'member', c.created_at FROM couches c, "user" u
      WHERE c.id = $1 AND u.username = $2 AND NOT EXISTS (SELECT 1 FROM couch_members m WHERE m.couch_id = c.id AND m.user_id = u.id)`,
    [w.couch, "zt_nd_casey"]
  );
  const hub = await (await w.call("casey")).call("PUT", "/api/me/profile", { hubCouch: w.couch });
  if (hub.status !== 200) notes.push(`casey's hub couch didn't take: ${hub.status}`);

  // --shown=alex,riley: these people show every begun game of the football week (the real route, as their Show scores does), so
  // their pages count it: the Pick'em's race graph and places (lane 6 part 2). Everyone else holds them, the default.
  for (const who of o.shown ?? []) {
    const c = await w.call(who);
    for (const e of w.espn.events.filter((x) => x.league === FB && x.state && x.state !== "pre")) {
      const r = await c.call("POST", "/api/sports/shown", { league: FB, event: e.id });
      if (r.status !== 200) notes.push(`${who} didn't show ${e.id}: ${r.status}`);
    }
  }

  // --off=alex,jordan (lane 6 part 59): these people show sports scores (the account's own switch), so nothing holds for them.
  for (const who of o.off ?? [])
    await pool.query(
      `INSERT INTO user_settings (user_id, hide_sports_scores) SELECT id, false FROM "user" WHERE username = $1
       ON CONFLICT (user_id) DO UPDATE SET hide_sports_scores = false`,
      [`zt_nd_${who}`]
    );

  const downAll = w.down;
  return {
    ...w,
    games,
    played,
    notes,
    phase,
    belowDeck: bd ?? null,
    events: { LAST, BK, CB, EJ, CG, BL, GE },
    live: EJ,
    async down(opts = {}) {
      if (bd) await pool.query(`DELETE FROM show_follows WHERE season_id = $1 AND user_id IN (SELECT id FROM "user" WHERE username LIKE 'zt\\_nd\\_%')`, [bd]);
      await rp.down(pool);
      await downAll(opts);
    },
  };
}

/** Points by quarter off a game's own play log where it has one that reaches its score (--quarter, --squares), so its line score and its
 *  plays say the same half (lane 6 part 60: 17-0 on the matchup, 10-7 in the plays); null without. */
function linesOfDrives(e, played) {
  const plays = (e.drives ?? []).flatMap((d) => d.plays ?? []).filter((p) => p.homeScore != null);
  const last = plays.at(-1);
  if (!last || last.homeScore !== e.score?.[0] || last.awayScore !== e.score?.[1]) return null;
  const after = (n) => plays.filter((p) => p.period.number <= n).at(-1) ?? { homeScore: 0, awayScore: 0 };
  const by = (k) => Array.from({ length: played }, (_, i) => after(i + 1)[k] - after(i)[k]);
  return { [e.home]: by("homeScore"), [e.away]: by("awayScore") };
}

/**
 * The matchup screen's fixture (docs/design-round/redesign-map.md piece 1; fake-espn.js serves it in each game's summary): every
 * football game here gets each side's points by quarter (adding up to its score; a live game's through its quarter), the team box
 * (ESPN's boxscore.teams: yards, downs, time with the ball adding up to the time played, turnovers, penalties), the box's players
 * named (made-up names with numbers, the same three a team everywhere), and, still to come, the season's leaders going in and the
 * predictor's chances (the line's favourite the likelier). Made up, but whole: nothing here is a real game's.
 */
function dressMatchups(events) {
  // A score as football scores it (7s and 3s, a 6 or a 2 for what's left), spread over the quarters played.
  const quarters = (total, played, seed) => {
    const units = [];
    let rest = total;
    let sevens = Math.floor(rest / 7);
    while (sevens > 0 && (rest - sevens * 7) % 3 !== 0 && (rest - sevens * 7) % 3 !== 2) sevens--;
    for (let i = 0; i < sevens; i++) units.push(7);
    rest -= sevens * 7;
    while (rest >= 3) (units.push(3), (rest -= 3));
    if (rest) units.push(rest);
    const q = Array(played).fill(0);
    units.forEach((u, i) => (q[(i * 3 + seed) % played] += u));
    return q;
  };
  for (const e of events) {
    if (e.league !== FB || !e.home || !e.away) continue;
    const seed = hash(e.id) % 4;
    const pre = e.state !== "in" && e.state !== "post";
    if (pre) {
      // The season's leaders going in (ESPN's summary `leaders` before kickoff), and the predictor from the line's favourite.
      const lead = (team) => {
        const [qb, rb, wr] = ["QB", "RB", "WR"].map((p) => person(team, p));
        const h = mix(team);
        const yds = (n) => n.toLocaleString("en-US");
        return [
          { name: "passingYards", displayValue: `${yds(2400 + (h % 900))} YDS, ${14 + (h % 9)} TD, ${4 + (h % 6)} INT`, value: 2400 + (h % 900), athlete: qb },
          { name: "rushingYards", displayValue: `${180 + (h % 40)} CAR, ${yds(780 + (h % 380))} YDS, ${4 + (h % 7)} TD`, value: 780 + (h % 380), athlete: rb },
          { name: "receivingYards", displayValue: `${52 + (h % 30)} REC, ${yds(690 + (h % 420))} YDS, ${3 + (h % 6)} TD`, value: 690 + (h % 420), athlete: wr },
        ];
      };
      e.leaders = { [e.away]: lead(e.away), [e.home]: lead(e.home) };
      const spread = e.odds?.spread ?? 0;
      const home = Math.max(20, Math.min(80, Math.round(50 - spread * 3.2 + (seed - 1.5))));
      e.predictor = { home, away: 100 - home };
      continue;
    }
    // Begun: the season's leaders and the predictor are the summary's before kickoff only (ESPN's names the game's leaders after).
    delete e.leaders;
    delete e.predictor;
    const played = e.state === "in" ? (e.clock?.period ?? 1) : 4;
    // How much of the game's hour is played: a live game's through its clock.
    const share = e.state === "in" ? Math.min(1, ((played - 1) * 15 + (15 - Number((e.clock?.display ?? "15:00").split(":")[0]))) / 60) : 1;
    const [hs, as] = e.score ?? [0, 0];
    e.lines = linesOfDrives(e, played) ?? { [e.home]: quarters(hs, played, seed), [e.away]: quarters(as, played, (seed + 1) % 4) };
    const box = (team, pts, them, k) => {
      const yards = Math.round((220 + pts * 6 + (k % 50)) * share);
      const pass = Math.round(yards * (0.55 + (k % 15) / 100));
      const third = Math.max(1, Math.round((11 + (k % 5)) * share));
      const tov = Math.round(((k % 4) * share));
      const pen = Math.round((3 + (k % 6)) * share);
      const sacks = Math.round((k % 4) * share);
      return {
        firstDowns: String(Math.round(yards / 17)),
        thirdDownEff: `${Math.round(third * (0.3 + (pts - them + 30) / 120))}-${third}`,
        fourthDownEff: `${k % 2}-${1 + (k % 3)}`,
        totalOffensivePlays: String(Math.round(yards / 5.4)),
        totalYards: String(yards),
        yardsPerPlay: (yards / Math.max(1, Math.round(yards / 5.4))).toFixed(1),
        netPassingYards: String(pass),
        rushingYards: String(yards - pass),
        redZoneAttempts: `${Math.min(4, Math.floor(pts / 7))}-${Math.min(5, Math.floor(pts / 7) + (k % 2))}`,
        totalPenaltiesYards: `${pen}-${pen * 8 + (k % 7)}`,
        turnovers: String(tov),
        fumblesLost: String(Math.floor(tov / 2)),
        interceptions: String(tov - Math.floor(tov / 2)),
        sacksYardsLost: `${sacks}-${sacks * 7}`,
        defensiveTouchdowns: "0",
      };
    };
    const kh = hash(`${e.id}h`);
    const ka = hash(`${e.id}a`);
    const home = box(e.home, hs, as, kh);
    const away = box(e.away, as, hs, ka);
    // Time with the ball adds up to the time played.
    const total = Math.round(share * 3600);
    const hSec = Math.round(total * (0.42 + (kh % 17) / 100));
    const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    home.possessionTime = clock(hSec);
    away.possessionTime = clock(total - hSec);
    e.teamStats = { [e.away]: away, [e.home]: home };
    // The box's players named, the same three a team as the season's leaders.
    for (const [team, t] of Object.entries(e.box ?? {})) for (const table of t.tables ?? []) for (const r of table.rows ?? []) Object.assign(r, person(team, r.position));
    if (e.state === "in" && e.clock) {
      Object.assign(e.clock, { possession: e.away, down: "2nd & 6", play: `${person(e.away, "RB").name.split(" ")[1]} runs for 6 yards` });
      // A game on has its box so far (the game's leaders as it goes): a quarter's worth.
      if (!e.box) {
        const so = (team, k) => ({
          tables: [
            { name: "passing", labels: ["C/ATT", "YDS", "TD", "INT"], rows: [{ ...person(team, "QB"), stats: [`${4 + (k % 4)}/${7 + (k % 4)}`, String(38 + (k % 30)), String(k % 2), "0"] }] },
            { name: "rushing", labels: ["CAR", "YDS", "TD"], rows: [{ ...person(team, "RB"), stats: [String(3 + (k % 3)), String(14 + (k % 12)), "0"] }] },
            { name: "receiving", labels: ["REC", "YDS", "TD", "TGTS"], rows: [{ ...person(team, "WR"), stats: [String(2 + (k % 3)), String(22 + (k % 20)), String(k % 2), String(3 + (k % 3))] }] },
          ],
        });
        e.box = { [e.home]: so(e.home, kh), [e.away]: so(e.away, ka) };
      }
    }
  }
}

/** --h2h-last: the head-to-head pick'em begun a week earlier, on three of last week's kept finals. The zt- game's own rows only. */
async function h2hLastWeek(pool, g) {
  const week = 11;
  // [event, the winner, the other side]: Bengals over Chiefs, Giants over Cowboys, Lions over Jets (the stand-in's finals).
  const finals = [["96293", "9313", "9308"], ["96230", "9303", "9302"], ["96232", "9306", "9304"]];
  await pool.query(
    `INSERT INTO season_events (season_id, episode, provider, league, event_id, name, starts_at, teams)
     SELECT $1, $2, f.provider, f.league, f.event_id, 'Last week', f.starts_at, f.teams FROM sports_events f WHERE f.league = $3 AND f.event_id = ANY($4::text[])
     ON CONFLICT DO NOTHING`,
    [g.seasonId, week, FB, finals.map(([id]) => id)]
  );
  // The stand-in has no box for these, and a winner needs none: kept as read, so the week's questions settle.
  await pool.query("UPDATE sports_events SET lines = COALESCE(lines, '{}'::jsonb), lines_at = COALESCE(lines_at, now()), read_error = NULL WHERE league = $1 AND event_id = ANY($2::text[]) AND final", [FB, finals.map(([id]) => id)]);
  const { rows } = await pool.query(`SELECT m.player_id, u.username, u.id FROM league_memberships m JOIN "user" u ON u.id = m.user_id WHERE m.league_id = $1`, [g.leagueId]);
  const right = { zt_nd_alex: 3, zt_nd_jordan: 2, zt_nd_sam: 1, zt_nd_riley: 0 };
  for (const r of rows)
    await pool.query("INSERT INTO game_answers (league_id, player_id, question, episode, answer, answered_by) VALUES ($1, $2, 'winner', $3, $4, $5) ON CONFLICT DO NOTHING", [
      g.leagueId,
      r.player_id,
      week,
      JSON.stringify(Object.fromEntries(finals.map(([id, won, lost], i) => [id, i < (right[r.username] ?? 0) ? won : lost]))),
      r.id,
    ]);
  // Begun that week, everyone in the round robin from it (matchupSeats: when each seat joined the schedule).
  await pool.query("UPDATE leagues SET state = jsonb_set(jsonb_set(state, '{settings,startEpisode}', to_jsonb($2::int)), '{matchupSeats}', $3::jsonb) WHERE id = $1", [g.leagueId, week, JSON.stringify(Object.fromEntries(rows.map((r) => [r.player_id, week])))]);
}

module.exports = { questionGames, h2hLastWeek, up, dressMatchups, FB, PEOPLE, EJ, CG, BL, GE, BK, CB, LAST };

if (require.main === module) {
  const { Pool } = require("pg");
  const pool = new Pool({ connectionString: DB });
  const args = process.argv.slice(2);
  const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
  (async () => {
    // --real=<ESPN event id> [--league=football/nfl]: a live test on a real game instead (real-game-world.js: the zt_nd couch cut to
    // three, the couch's games on that event made as if before kickoff, the refusals rule 2 gives now); `down --real` takes it down.
    if (arg("real", "")) {
      const real = require("./real-game-world");
      if (args[0] === "down") await real.down(pool);
      else {
        const w = await real.up(pool, { event: arg("real", ""), league: arg("league", "football/nfl") });
        const out = arg("out", path.join(".ui-atlas", "real-game", "world.json"));
        fs.mkdirSync(path.dirname(out), { recursive: true });
        fs.writeFileSync(out, JSON.stringify(w, null, 2));
        console.log(JSON.stringify({ games: Object.keys(w.games), notes: w.notes, refusals: w.refusals }, null, 2));
      }
      await pool.end();
      return;
    }
    if (args[0] === "down") {
      await pool.query(
        `DELETE FROM show_follows WHERE season_id IN (SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = 'below-deck')
          AND user_id IN (SELECT id FROM "user" WHERE username LIKE 'zt\\_nd\\_%')`
      );
      await rp.down(pool);
      await world.cleanup(pool);
      await pool.end();
      return;
    }
    const w = await up(pool, { season: args.includes("--season"), squares: args.includes("--squares"), night: args.includes("--night"), few: args.includes("--few"), props: args.includes("--props"), bank: args.includes("--bank"), h2h: args.includes("--h2h") || args.includes("--h2h-last"), h2hLast: args.includes("--h2h-last"), late: args.includes("--late"), leaders: arg("leaders", "") === "" ? null : Number(arg("leaders", "")), shown: arg("shown", "").split(",").filter(Boolean), off: arg("off", "").split(",").filter(Boolean), own: args.includes("--own"), phase: arg("phase", "today"), quarter: Number(arg("quarter", 0)) || 0 });
    const out = arg("out", path.join(".ui-atlas", "redesign-map", "world.json"));
    fs.mkdirSync(path.dirname(out), { recursive: true });
    const info = {
      at: new Date().toISOString(),
      phase: w.phase,
      headers: w.headers,
      couch: w.couch,
      belowDeck: w.belowDeck,
      events: w.events,
      games: Object.fromEntries(Object.entries(w.games).map(([k, g]) => [k, { leagueId: g.leagueId, seasonId: g.seasonId, name: g.name ?? g.season ?? null, ...(g.event ? { event: g.event } : {}) }])),
      asks: w.asks ?? {},
      people: Object.fromEntries(PEOPLE.map((p) => [p, `zt_nd_${p}`])),
      password: "zt-pass-12345",
      notes: w.notes,
    };
    fs.writeFileSync(out, JSON.stringify(info, null, 2));
    console.log(JSON.stringify(info, null, 2));
    console.log(`Up (${out}). Ctrl+C ends the stand-in (rows stay until \`down\`).`);
  })().catch(async (e) => {
    console.error(e);
    await pool.end();
    process.exit(1);
  });
}
