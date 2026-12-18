// The clock check's own games (cards-clock.js; the fourth review's second finding): zt-ck- games whose Home card, or what a look would
// settle in them, changes at a moment no state holds, each placed a few hours from now, so a card's next moment (six hours at most)
// must name it or be served past it:
//   floor at a last start   an own-pace lineup game on an NBA season: its latest slate's last game started 20 hours ago, so the floor
//                           (sports/pace.ts: the NBA's honour window, 24 hours) moves in 4, and its seat, at the old floor, is then
//                           due to move on (league-read.ts settles it on a look)
//   floor at a first start  the same on another season, whose next slate starts in 3 hours (its last slate's window shuts later)
//   a results' turn         a researched show's game you play and run, whose latest episode ended an hour ago with no results: they're
//                           yours to fill in at our bot's turn, an hour from now (action-items.js resultsDueAt)
//   an unsure fact          a game of one question an episode fact settles (who says the title quote), over at its show's sixth
//                           episode, which aired three hours ago (its end and its results' turn past): research isn't sure who said it,
//                           so your answer is pending until the episode's final results, noon after it airs (episode-facts.ts), a moment
//                           only the season's schedule names (the review of `episodes` and a game's page, finding 1: with the hub's part
//                           not made, the card was final with the answer pending for good)
// None of these moments is in the game's state: neither season gives its games' starts to a show lineup's state, the bot's turn is
// worked out, and so is a fact's final results. Made relative to now, so a check runs straight after (cards-clock.js makes and removes them itself).
//   const { up, down } = require("./clock-world");
//   const w = await up(pool);   // { games: { floorLast, floorFirst, resultsTurn, unsureFact }, user, ... }
//   await down(pool);           // every zt-ck- world: games, seasons, shows, the person, their versions
const path = require("path");
const crypto = require("crypto");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
const S = require("../../src/lib/game/state-logic.js");

const PREFIX = "zt-ck-";
const H = 3600_000;
const D = 24 * H;

// A small Weekly Lineup season (demo-season-builder.ts): five episodes played, the sixth to come.
const DATA = {
  id: "zt-ck",
  showId: "zt-ck",
  showName: "ZT clock",
  seasonName: "ZT clock 1",
  episodeCount: 13,
  players: ["alex", "riley", "jordan"].map((key) => ({ key, name: key, color: "#888" })),
  groups: [
    { key: "a", name: "A", color: "#e0b23a" },
    { key: "b", name: "B", color: "#9b6bd0" },
  ],
  castaways: Array.from({ length: 12 }, (_, i) => ({ key: `k${i}`, name: `Zt ${i}`, placement: i + 1, groupKey: i % 2 ? "a" : "b", exitEpisode: Math.min(i + 1, 13), exitMethod: "Voted Out" })),
};

function demoState(slug, season) {
  const { buildDemoState } = jiti("../../src/lib/game/demo-season-builder.ts");
  const state = JSON.parse(JSON.stringify(buildDemoState(DATA, "active-roster", 5)));
  S.migrateLeagueState(state);
  state.settings.showId = slug;
  state.settings.wikiSeason = season;
  // No waivers (no replacements, no swaps, no week running): a week due would be something to settle from the start, hiding the moment
  // each game is made for.
  state.settings.replaceRule = "never";
  state.settings.waiverWindows = { schedule: "manual", every: 3, swaps: 0 };
  if (state.midSeason?.waivers) state.midSeason.waivers.periods = [];
  return state;
}

/** A game of one question who says the title quote settles (the facts test's), on the show's season, over at its sixth episode. */
function factState(slug) {
  const G = require("../../src/lib/game/game-spec/index.js");
  const quote = { id: "quote", ask: "Who says the title quote?", answer: "person", points: 1, asked: "each", settle: { by: "fact", fact: "titleQuote", take: "who" } };
  const spec = { spec: 1, span: { from: 1, to: 6 }, get: { by: "none" }, score: { by: "answers" }, rank: { by: "total" }, ask: [quote] };
  const s = S.defaultState();
  S.updateSettings(s, "showId", slug);
  S.updateSettings(s, "wikiSeason", 1);
  S.updateSettings(s, "leagueTypeId", G.madeAs(G.typeOf(spec)));
  for (let i = 0; i < 8; i++) S.addCastaway(s, `Zt ${i}`);
  s.players = ["alex", "riley"].map((id) => ({ id, name: id, color: "#888" }));
  S.updateSettings(s, "setupComplete", true);
  const ctx = { moments: [], results: true, winner: true, roles: [], grouped: false };
  const problems = S.setGame(s, spec, { ctx });
  if (problems.length) throw new Error(`the unsure fact's game: ${JSON.stringify(problems)}`);
  for (let k = 1; k <= 6; k++) {
    S.ensureEpisodeNumber(s, k, false);
    S.addElimination(s, s.episodes.find((e) => e.number === k).id, s.castaways[8 - k].id, "Voted Out");
  }
  if (!S.gameOver(s)) throw new Error("the unsure fact's game isn't over: the check would prove nothing");
  return s;
}

async function up(pool) {
  const tag = crypto.randomBytes(4).toString("hex");
  const slug = `${PREFIX}${tag}`;
  const user = `${slug}-a`;
  const now = Date.now();
  const iso = (ms) => new Date(Math.round(ms / 60_000) * 60_000).toISOString();
  await pool.query(`INSERT INTO "user" (id, name, email, "emailVerified") VALUES ($1, 'zt clock', $2, false)`, [user, `${user}@zt.invalid`]);

  // The sport: two seasons of an NBA show, each slate (an episode) two games two and a half hours apart.
  const sport = `${slug}-nba`;
  const nba = (await pool.query("INSERT INTO shows (slug, name, kind, sports_league) VALUES ($1, 'zt clock nba', 'sport', 'espn:basketball/nba') RETURNING id", [sport])).rows[0].id;
  const slates = async (number, firsts) => {
    const id = (await pool.query("INSERT INTO show_seasons (show_id, season_number) VALUES ($1, $2) RETURNING id", [nba, number])).rows[0].id;
    for (const [i, first] of firsts.entries()) {
      await pool.query("INSERT INTO season_episodes (season_id, number) VALUES ($1, $2)", [id, i + 1]);
      for (const [k, at] of [first, first + 2.5 * H].entries())
        await pool.query("INSERT INTO season_events (season_id, episode, provider, league, event_id, starts_at) VALUES ($1, $2, 'zt', 'basketball/zt-ck', $3, $4)", [id, i + 1, `${slug}-${number}-${i + 1}-${k}`, iso(at)]);
    }
    return id;
  };
  // Season 1: slates every two days, the sixth's games 22.5 and 20 hours ago, the seventh's in two days. The floor is 5 (the fifth's
  // window long shut; the sixth's shuts 24 hours after its last start, 4 hours from now: the floor is 6 then).
  const firsts1 = [...Array.from({ length: 6 }, (_, i) => now - 22.5 * H - (5 - i) * 2 * D), now + 2 * D];
  // Season 2: the fifth slate's games 12 and 9.5 hours ago (its window shuts in 14.5), the sixth's in 3 hours. The floor is 4 (the
  // latest begun less one, the fourth's window long shut), and 5 once the sixth begins.
  const firsts2 = [...Array.from({ length: 5 }, (_, i) => now - 12 * H - (4 - i) * 2 * D), now + 3 * H];
  const s1 = await slates(1, firsts1);
  const s2 = await slates(2, firsts2);

  // The show: its sixth episode aired two hours ago and ended one ago (an hour long), each before a week earlier.
  const tv = `${slug}-tv`;
  const show = (await pool.query("INSERT INTO shows (slug, name) VALUES ($1, 'zt clock show') RETURNING id", [tv])).rows[0].id;
  const s3 = (await pool.query("INSERT INTO show_seasons (show_id, season_number) VALUES ($1, 1) RETURNING id", [show])).rows[0].id;
  for (let n = 1; n <= 6; n++) await pool.query("INSERT INTO season_episodes (season_id, number, air_at, runtime_min) VALUES ($1, $2, $3, 60)", [s3, n, iso(now - 2 * H - (6 - n) * 7 * D)]);

  const games = {};
  const make = async (key, state, role) => {
    const { rows } = await pool.query("INSERT INTO leagues (name, slug, join_code, state, created_by) VALUES ($1, $2, $3, $4, $5) RETURNING id", [
      `zt clock ${key}`,
      `${slug}-${key}`,
      `ZTCK${tag}${Object.keys(games).length + 1}`.toUpperCase(),
      JSON.stringify(state),
      user,
    ]);
    await pool.query("INSERT INTO league_memberships (league_id, user_id, player_id, role) VALUES ($1, $2, $3, $4)", [rows[0].id, user, state.players[0].id, role]);
    games[key] = rows[0].id;
  };
  // At their own pace, the seat at the floor (its mark of its own: lateJoin), so nothing's due until the floor moves.
  const paced = (season, floor) => {
    const state = demoState(sport, season);
    state.settings.ownPace = true;
    state.players[0].lateJoin = { startEpisode: 1, seenThrough: floor };
    return state;
  };
  await make("floorLast", paced(1, 5), "member");
  await make("floorFirst", paced(2, 4), "member");
  // The sixth episode to come in the demo has no results: aired and ended now, it's the runner's to fill in once the bot's turn is up.
  await make("resultsTurn", demoState(tv, 1), "commissioner");
  // The fact research isn't sure of, on its show's sixth episode (aired three hours ago, each before a week earlier), and your answer.
  const facts = `${slug}-facts`;
  const factShow = (await pool.query("INSERT INTO shows (slug, name) VALUES ($1, 'zt clock facts') RETURNING id", [facts])).rows[0].id;
  const s4 = (await pool.query("INSERT INTO show_seasons (show_id, season_number) VALUES ($1, 1) RETURNING id", [factShow])).rows[0].id;
  for (let n = 1; n <= 6; n++) await pool.query("INSERT INTO season_episodes (season_id, number, air_at, runtime_min) VALUES ($1, $2, $3, 60)", [s4, n, iso(now - 3 * H - (6 - n) * 7 * D)]);
  const fact = factState(facts);
  await make("unsureFact", fact, "member");
  const said = { episodeFacts: { titleQuote: { isQuote: "yes", line: "a line", by: fact.castaways[0].name, sure: "low" } } };
  await pool.query("INSERT INTO episode_research (show_id, season_number, episode_number, source, payload, provenance) VALUES ($1, 1, 6, 'combined', $2, '{}')", [factShow, JSON.stringify(said)]);
  await pool.query("INSERT INTO game_answers (league_id, player_id, question, episode, answer, answered_by) VALUES ($1, $2, 'quote', 6, $3, $4)", [games.unsureFact, fact.players[0].id, JSON.stringify(fact.castaways[0].id), user]);
  return { tag, slug, user, seasons: [s1, s2, s3, s4], games, at: now };
}

/** Every zt-ck- world: its games (their cards go with them), shows (their seasons, episodes and games go with them) and person, then the
 *  versions those deletes moved. */
async function down(pool) {
  const like = `${PREFIX}%`;
  const leagues = (await pool.query("SELECT id FROM leagues WHERE slug LIKE $1", [like])).rows.map((r) => r.id);
  const seasons = (await pool.query("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug LIKE $1", [like])).rows.map((r) => r.id);
  await pool.query("DELETE FROM leagues WHERE id = ANY($1::uuid[])", [leagues]);
  await pool.query("DELETE FROM shows WHERE slug LIKE $1", [like]);
  await pool.query('DELETE FROM "user" WHERE id LIKE $1', [like]);
  await pool.query("DELETE FROM league_versions WHERE league_id = ANY($1::uuid[])", [leagues]);
  await pool.query("DELETE FROM season_versions WHERE season_id = ANY($1::uuid[])", [seasons]);
  await pool.query("DELETE FROM user_versions WHERE user_id LIKE $1", [like]);
  return { leagues: leagues.length, seasons: seasons.length };
}

module.exports = { up, down, PREFIX };
