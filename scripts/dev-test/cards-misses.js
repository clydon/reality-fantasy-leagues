// Step 3's misses (docs/PLAN-settle-once.md, the second review): what a card's making does with a game it must not settle, on its own
// zt- world on the local database (made, checked and removed by each run). One person, a show with one season, and games on it:
//   zt cm 1, a game you play and run      its lineup open: Home's moves have one, made into a card and kept
//   zt cm 2, a deleted game               your seat still in it (no delete leaves one today: end-game.ts takes the seats) and its next
//                                         episode due (league-read.ts settleLeague would write it): a look must never settle it
//   zt cm 3, a game whose moves fail      you run it, its lineup is open and one of its castaways has no owners list: actionItems throws
//                                         (and weekProgress), which dueMoves catches, logs and leaves out, so must a card, and not keep it
// Home through cards (home-cards.ts readHome, then movesOf) must give exactly today's moves (due-moves.ts dueMoves, which only reads
// each game), and nothing may be written to the deleted game: its state, its updated_at and its version as they were. And one game's
// failure keeps the others: a card that can't be made at all (a seat whose mark throws, a stand-in for any failure today's Home
// doesn't catch) is left out and the rest made and kept; a seat whose watch mark can't be read (a stand-in id the database refuses)
// leaves that game's moves out and the others' stand, as does a card whose runner's moves failed alone (a stand-in list). Each failure is
// logged as it's caught ([actions], [cards]): the run prints them. And a server remembers a seat's lists at its two latest marks,
// however many marks it's served it at.
// The third review's: a card made after its game's settle failed isn't kept, so the next look settles it again; nor one whose air
// times couldn't be stamped, a card with no seat too (its runner's moves and draft are worked out on the stamped state); and a game
// hard-deleted between the state read and the keeping costs only its own card, the others kept. Each failure stood in through the
// module the card's code calls (league-read.ts settleLeague, air-times.ts stampAirTimes), put back after.
// The fourth review's: a person's games' settles write one at a time (two at once could each hold a row the other waits for, and
// Postgres fails one of them): two games with a write due, their cards made together, each write (db.ts withLeagueLock, stood in the
// same way) held a moment so two side by side would overlap. A seat nobody running the game holds never works out its runner's parts
// (dueMoves works them out for a commissioner alone): with the runner's to-dos failing, its card is kept and logs nothing. That failure
// is stood in through state-logic.js's RevealLogic, which commissionerItems asks (a class's method, which every module reads through
// the same object: commissioner-items.ts's own export, set from here, never reached cards.ts). And a seat's late moves at its own pace (worked out for one mark, as dueMoves works them out for a seat whose
// watch mark opens them) that fail cost nothing at any other mark: stood in through state-logic.js's GhostLogic for one game of its own
// (marked ztLate), Home's moves through cards are today's for it. And a kept mark that can't be saved (marks.ts; a person who isn't
// there, so its row's key fails) is logged, and the mark worked out is still answered. And an admin's look as someone (Act as them:
// cards.ts Reading's readOnly) settles nothing and keeps nothing: a game with a write due is left as it was, and neither its card nor
// the person's mark is kept; with every screen on, its miss makes only the asking screen's part (Home's look none of the others').
// The hub's review (its findings 1 and 3: one card serves several screens, and neither may depend on the other's code), on a couch of
// the world's own with three games: the live one, one whose Home-only part throws (GhostLogic.isCatchingUp asked by homeList itself,
// marked ztHomeOnly) and one whose hub's part throws (hub-standing.ts movesOf asked from homeList, marked ztHubOnly). The hub through
// cards is today's hub, byte for byte: the first game has no card, the second a card whose hub's part is `failed`, and each is read
// today's way. The second's card is kept all the same, and Home's parts are those of a card made with nothing failing. A Home miss
// makes no hub's part, CARDS_HUB off or on (each screen makes its own part on its own miss: the cards lane's CPU pass, 2026-12-18), and
// the hub's look at that kept card is a miss that makes one; the Games tab's miss after it keeps the hub's part (cards.ts keptParts), so
// the hub's, the Games tab's and Home's next looks are all hits.
// A game's page and `episodes`: a fourth game whose episodes part throws (db.ts fillPeople asked from episodesCard, marked
// ztEpisodesOnly) keeps its card with that part `failed`; the episodes read and a game's page through cards are today's, byte for byte,
// made and kept; and the Games tab and the episodes read missing together in one request make each card once. A finished game's card a
// month old lets go of its column (BACKLOG 511: cards.ts dropOldViews, on the world's games alone): Home still hits it, the Games tab, a
// game's page and the episodes read miss and make it again, and are today's. And the archive with a game at its own pace (read today's
// way, listed first), one with no card (listed second) and a carded one, each over, is today's, byte for byte.
// The review of `episodes` and a game's page: a card whose Games tab part caught what today's read catches (a settle that ended the
// game under it) isn't kept, and the next look keeps it carded (finding 2); a seat's final card at another mark, a week old, that still
// holds stays when the seat's card at another mark is kept, and one that doesn't hold goes (finding 3); and in one request, a game the
// first screen's making left out isn't made again by the second (finding 4).
// The release review: a card made after a season was added to the show reads the show's default for a moment it adds mid-season then,
// not the ten minutes' answer today's reads remember (finding 1, a game with a rulebook); the archive looked at read only reads today's
// way, making no game's card (finding 2); a finished game whose hub's part throws keeps its card, never final, made again within ten
// minutes (finding 3); a settle under the making that changes whether the seat counts games live costs a Home-only card nothing, and a
// card with the Games tab's part its keeping (finding 4).
// The first looks after a release (2026-12-18: production's 10:09 PM looks made each card up to four times side by side): a card is made
// by one making at a time across requests (cards.ts madeShared): a second request joins the first's making; a write landing under that
// making makes the joiner make it again; requests for other screens' parts wait, then each screen's part is made once, however many
// makings they wait on; a making that fails whole fails its own request and is let go, the one that waited making it itself. The
// warm-up (cards-warm.ts) waits while a request is in flight, then makes the stale card and marks again, and a look that asks for a card
// it's making joins that making and promotes it (it would wait forever otherwise). Each making counted where homeList stamps its air
// times. And the review of the speed fixes' findings 1 and 2, on homeList with a sheet stood in (ztSheet): Home's card leaves out a
// sheet that reads a game being played and is kept; another screen's making says the sheet only at Home's mark. And the review of the
// first look after a release: a release that bumps CARDS_FORMAT has the warm-up make the cards of the format before, a finished game's
// with Home's part alone too (finding 1); the warm-up's making leaves out the hub's part that reads a game being played (2, on homeList,
// the game's spec stood in: ztFed); a request that joined a making whose versions can't be read makes the card again (3, the read
// failed once through the pool); the session's read is counted as a request (4); the warm-up's making remembers nothing (5); and a look
// making a seat at one mark doesn't make the warm-up skip it at another (6).
// The second review of the rebuild fix: a card a look kept with Home's part alone, or made and didn't keep, is still made again by the
// warm-up with the parts it had (finding 1); a merged card's next moment is the one a joiner checks (2); Home's own making isn't caught
// for a sheet it leaves out (3); a request whose own making failed makes nothing it waited for (4); and a season whose marks throw (its
// schedule stood in through schedule.ts) costs the warm-up the person's others nothing (5).
// The third review of the rebuild fix: a draft whose computer player is on the clock, made in the warm-up's making (outside any request,
// where Next's after() throws): its pick is made, the next drafter told and the card kept (finding 1); and the warm-up counts the cards it
// kept apart from those it made and didn't (a settle that fails, stood in: finding 3).
//
//   node scripts/dev-test/cards-misses.js          make the world, check, remove it; exits 1 on a failure (prints ids, never a value)
//   node scripts/dev-test/cards-misses.js down     remove any world a run left behind (zt-cm-*)
// Also a module: `await checkMisses(log)` resolves the failures (tests/cards.test.js runs it), `down(pool)` the clean-up, `close()` the
// connection it used. Needs migration 0480.
const path = require("path");
const crypto = require("crypto");
require("dotenv").config({ path: path.join(__dirname, "..", "..", ".env.local"), quiet: true });

if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(process.env.AUTH_DATABASE_URL || "")) throw new Error("cards-misses.js runs on a local database only");

const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
const S = require("../../src/lib/game/state-logic.js");

const PREFIX = "zt-cm-";
// The marks one seat is served at, for the server's memory.
const MARKS = 12;

// A small Weekly Lineup season (demo-season-builder.ts), its people and cast made up here.
const DATA = {
  id: "zt-cm",
  showId: "zt-cm",
  showName: "ZT cards misses",
  seasonName: "ZT cards misses 1",
  episodeCount: 13,
  players: ["alex", "riley", "jordan"].map((key) => ({ key, name: key, color: "#888" })),
  groups: [
    { key: "a", name: "A", color: "#e0b23a" },
    { key: "b", name: "B", color: "#9b6bd0" },
  ],
  castaways: Array.from({ length: 12 }, (_, i) => ({ key: `k${i}`, name: `Zt ${i}`, placement: i + 1, groupKey: i % 2 ? "a" : "b", exitEpisode: Math.min(i + 1, 13), exitMethod: "Voted Out" })),
};

/** The season's game as the demo builds it (five episodes in, the sixth to come), named for the world's show. */
function demoState(slug) {
  const { buildDemoState } = jiti("../../src/lib/game/demo-season-builder.ts");
  const state = JSON.parse(JSON.stringify(buildDemoState(DATA, "active-roster", 5)));
  S.migrateLeagueState(state);
  state.settings.showId = slug;
  state.settings.wikiSeason = 1;
  return state;
}

async function up(pool) {
  const tag = crypto.randomBytes(4).toString("hex");
  const slug = `${PREFIX}${tag}`;
  const user = `${slug}-a`;
  await pool.query(`INSERT INTO "user" (id, name, email, "emailVerified") VALUES ($1, 'zt cm', $2, false)`, [user, `${user}@zt.invalid`]);
  const show = (await pool.query("INSERT INTO shows (slug, name) VALUES ($1, 'zt cards misses') RETURNING id", [slug])).rows[0].id;
  const season = (await pool.query("INSERT INTO show_seasons (show_id, season_number) VALUES ($1, 1) RETURNING id", [show])).rows[0].id;
  const base = demoState(slug);
  const seat = base.players[0].id;
  const last = (s) => s.episodes[s.episodes.length - 1];

  // 1: your lineup for the episode to come is empty (a move), and you run it.
  const live = JSON.parse(JSON.stringify(base));
  last(live).lineups[seat] = [];
  // 2: deleted, with its next episode due: every episode has its results and none comes next (settleLeague's ensureNextEpisode).
  const deleted = JSON.parse(JSON.stringify(base));
  deleted.episodes = deleted.episodes.filter((e) => S.episodeHasResults(e));
  if (!S.ensureNextEpisode(JSON.parse(JSON.stringify(deleted)))) throw new Error("the deleted game has nothing due: the check would prove nothing");
  // 3: your lineup open and a castaway you don't hold with no owners list: the moves (and who's set) throw, nothing else does.
  const broken = JSON.parse(JSON.stringify(live));
  broken.castaways.find((c) => !c.ownerIds.includes(seat)).ownerIds = null;

  const games = {};
  for (const [i, [key, state, role]] of [
    ["live", live, "commissioner"],
    ["deleted", deleted, "member"],
    ["broken", broken, "commissioner"],
  ].entries()) {
    const id = (
      await pool.query("INSERT INTO leagues (name, slug, join_code, state, created_by) VALUES ($1, $2, $3, $4, $5) RETURNING id", [
        `zt cm ${i + 1}`,
        `${slug}-${i + 1}`,
        `ZTCM${tag}${i + 1}`.toUpperCase(),
        JSON.stringify(state),
        user,
      ])
    ).rows[0].id;
    await pool.query("INSERT INTO league_memberships (league_id, user_id, player_id, role) VALUES ($1, $2, $3, $4)", [id, user, seat, role]);
    games[key] = id;
  }
  await pool.query("UPDATE leagues SET deleted_at = now(), deleted_by = $2 WHERE id = $1", [games.deleted, user]);
  // The hub's review's couch: you on it, and the live game on it (its two failing copies are made by the check).
  const couch = (await pool.query("INSERT INTO couches (name, created_by) VALUES ('zt cm couch', $1) RETURNING id", [user])).rows[0].id;
  await pool.query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'owner')", [couch, user]);
  await pool.query("UPDATE leagues SET couch_id = $1 WHERE id = $2", [couch, games.live]);
  return { tag, slug, user, show, season, seat, others: base.players.slice(1).map((p) => p.id), games, due: deleted, couch };
}

/** Every zt-cm world: its games (their cards go with them), versions, show (its season goes with it) and person. */
async function down(pool) {
  const { rows } = await pool.query("SELECT id FROM leagues WHERE slug LIKE $1", [`${PREFIX}%`]);
  const leagues = rows.map((r) => r.id);
  const { rows: seasons } = await pool.query("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug LIKE $1", [`${PREFIX}%`]);
  await pool.query("DELETE FROM leagues WHERE id = ANY($1::uuid[])", [leagues]);
  await pool.query("DELETE FROM league_versions WHERE league_id = ANY($1::uuid[])", [leagues]);
  await pool.query("DELETE FROM season_versions WHERE season_id = ANY($1::uuid[])", [seasons.map((r) => r.id)]);
  await pool.query("DELETE FROM shows WHERE slug LIKE $1", [`${PREFIX}%`]);
  await pool.query("DELETE FROM couches WHERE created_by LIKE $1", [`${PREFIX}%`]);
  await pool.query("DELETE FROM user_versions WHERE user_id LIKE $1", [`${PREFIX}%`]);
  await pool.query(`DELETE FROM "user" WHERE id LIKE $1`, [`${PREFIX}%`]);
}

/** The checks on a fresh world, removed after: each failure's words (ids and paths, never a value). */
async function checkMisses(log = () => {}) {
  const { pool } = jiti("../../src/lib/server/db.ts");
  const { readHome, movesOf } = jiti("../../src/lib/server/home-cards.ts");
  const { homeCards, hubCards, homeList, remembered, ALL, makingNow, warmCard, keptParts, ENGINE } = jiti("../../src/lib/server/cards.ts");
  const { dueMoves } = jiti("../../src/lib/server/due-moves.ts");
  const { seasonMarks } = jiti("../../src/lib/server/marks.ts");
  const { leagueStates } = jiti("../../src/lib/server/league-states.ts");
  const { couchHub } = jiti("../../src/lib/server/couch-hub.ts");
  const hubStanding = jiti("../../src/lib/server/hub-standing.ts");
  const movesOfHub = hubStanding.movesOf;
  // The stand-in failures: the modules cards.ts calls through, each export wrapped once, before anything calls it (jiti hands a module
  // its imports through a proxy that keeps the first value read), to call `standIn`'s while one's set; put back at the end.
  const leagueRead = jiti("../../src/lib/server/league-read.ts");
  const airTimes = jiti("../../src/lib/server/air-times.ts");
  const db = jiti("../../src/lib/server/db.ts");
  const settleLeague = leagueRead.settleLeague;
  const stampAirTimes = airTimes.stampAirTimes;
  const statesModule = jiti("../../src/lib/server/league-states.ts");
  const readStates = statesModule.leagueStates;
  const withLeagueLock = db.withLeagueLock;
  // The engine as cards.ts and due-moves.ts read it (their jiti's): a late window only in a game marked ztLate, and the runner's to-dos
  // failing (`standIn.commish`) when commissionerItems asks RevealLogic.
  const engine = jiti("../../src/lib/game/state-logic.js");
  const G = engine.GhostLogic;
  const R = engine.RevealLogic;
  const catchingUp = R.isCatchingUp;
  R.isCatchingUp = function (...a) {
    if (standIn.commish && /\bcommissionerItems\b/.test(new Error().stack ?? "")) standIn.commish();
    return catchingUp.apply(this, a);
  };
  const ghost = { plays: G.playsOwnPace, window: G.lateWindow, copy: G.lateCopy };
  G.playsOwnPace = (s, ...a) => (s.ztLate ? true : ghost.plays.call(G, s, ...a));
  G.lateWindow = (s, ...a) => (s.ztLate ? { episode: 999, epId: null, until: null } : ghost.window.call(G, s, ...a));
  G.lateCopy = (s, ...a) => {
    if (s.ztLate) throw new Error("zt: late moves that can't be worked out");
    return ghost.copy.call(G, s, ...a);
  };
  const standIn = { settle: null, stamp: null, commish: null, states: null, schedule: null, sheets: 0 };
  // The review of the speed fixes' sheet: a game marked ztSheet keeps answers, is scored by a sport's stats, counts games being played
  // for its seat, and has its sheet's move counted (cards.ts reads each through its module).
  const answerPoints = jiti("../../src/lib/server/answer-points.ts");
  const seasonGamesModule = jiti("../../src/lib/server/season-games.ts");
  const answersModule = jiti("../../src/lib/server/answers.ts");
  const sheetReal = { keeps: answerPoints.keepsAnswers, liveAt: seasonGamesModule.liveAt, said: answersModule.homeSheetOf, stats: engine.StatsLogic.on };
  answerPoints.keepsAnswers = (s, ...a) => (s?.ztSheet ? true : sheetReal.keeps(s, ...a));
  seasonGamesModule.liveAt = (s, ...a) => (s?.ztSheet ? true : sheetReal.liveAt(s, ...a));
  answersModule.homeSheetOf = (...a) => {
    if (!a[2]?.state?.ztSheet) return sheetReal.said(...a);
    standIn.sheets++;
    return Promise.resolve(null);
  };
  engine.StatsLogic.on = function (s, ...a) {
    return s?.ztSheet ? true : sheetReal.stats.call(this, s, ...a);
  };
  // The hub's review's failures: a Home-only part (isCatchingUp asked by homeList itself) in a game marked ztHomeOnly, and the hub's part
  // (movesOf asked from homeList) in one marked ztHubOnly. Today's reads ask them too, and stand.
  const fromCard = (own) => {
    const frames = (new Error().stack ?? "").split("\n");
    return own ? (frames[3] ?? "").includes("homeList") : frames.some((f) => f.includes("homeList"));
  };
  const caughtUp = G.isCatchingUp;
  G.isCatchingUp = function (s, ...a) {
    if (s?.ztHomeOnly && fromCard(true)) throw new Error("zt: a part only Home reads that fails");
    return caughtUp.call(this, s, ...a);
  };
  hubStanding.movesOf = (s, ...a) => {
    if (s?.ztHubOnly && fromCard(false)) throw new Error("zt: the hub's part that fails");
    return movesOfHub(s, ...a);
  };
  leagueRead.settleLeague = (...a) => (standIn.settle ?? settleLeague)(...a);
  airTimes.stampAirTimes = (...a) => (standIn.stamp ?? stampAirTimes)(...a);
  statesModule.leagueStates = (...a) => (standIn.states ?? readStates)(...a);
  // A season's schedule that can't be read (the second review of the rebuild fix, finding 5: the warm-up's marks), through schedule.ts.
  const scheduleModule = jiti("../../src/lib/server/schedule.ts");
  const readSchedules = scheduleModule.seasonSchedules;
  scheduleModule.seasonSchedules = (...a) => (standIn.schedule ?? readSchedules)(...a);
  // Every game write, counted: how many run at once, at most (`hold`: each held that long first, so two side by side overlap).
  const writing = { now: 0, most: 0, done: 0, hold: 0 };
  db.withLeagueLock = async (...a) => {
    writing.now++;
    writing.most = Math.max(writing.most, writing.now);
    try {
      if (writing.hold) await new Promise((r) => setTimeout(r, writing.hold));
      return await withLeagueLock(...a);
    } finally {
      writing.now--;
      writing.done++;
    }
  };
  const failures = [];
  const check = (ok, what) => {
    log(`${ok ? "ok" : "FAILS"}  ${what}`);
    if (!ok) failures.push(what);
  };
  await down(pool);
  const w = await up(pool);
  try {
    const written = (id) =>
      pool
        .query("SELECT md5(l.state::text) AS state, l.updated_at::text AS at, COALESCE(v.v, 0)::text AS v FROM leagues l LEFT JOIN league_versions v ON v.league_id = l.id WHERE l.id = $1", [id])
        .then((r) => JSON.stringify(r.rows[0]));
    const before = await written(w.games.deleted);
    // Cards first, as the shadow reads: a miss settles what's due in a game it may settle, and today's read then sees the same games.
    let viaCards = null;
    let home = null;
    try {
      home = await readHome(w.user);
      viaCards = await movesOf(home);
    } catch (e) {
      check(false, `Home's moves through cards answer (${e.message})`);
    }
    check((await written(w.games.deleted)) === before, `a deleted game isn't settled by a look (game ${w.games.deleted}: its state, updated_at and version as they were)`);
    const today = await dueMoves(w.user);
    check(today.items.some((it) => it.leagueId === w.games.live), "today's moves have the live game's lineup (the comparison has something in it)");
    if (viaCards) check(JSON.stringify(viaCards) === JSON.stringify(today), "Home's moves through cards are today's, byte for byte (the deleted game's included, as dueMoves reads it)");
    check(!today.items.some((it) => it.leagueId === w.games.broken) && !today.commish.some((it) => it.leagueId === w.games.broken), "today's moves leave out the game whose moves fail (the comparison has the failure in it)");
    const kept = new Set((await pool.query("SELECT league_id FROM game_cards WHERE league_id = ANY($1::uuid[])", [Object.values(w.games)])).rows.map((r) => r.league_id));
    check(kept.has(w.games.live), `the live game's card is kept (game ${w.games.live})`);
    check(!kept.has(w.games.broken), `the card of the game whose moves fail isn't kept, so the next look makes it again (game ${w.games.broken})`);

    // A card that can't be made at all is left out, and the others are made and kept.
    const [fine, failing] = w.others;
    let got = null;
    try {
      got = await homeCards([
        { leagueId: w.games.live, seat: fine, markOf: () => 0 },
        { leagueId: w.games.live, seat: failing, markOf: () => { throw new Error("zt: a seat whose mark can't be worked out"); } },
      ]);
    } catch (e) {
      check(false, `cards for two seats, one failing, answer (${e.message})`);
    }
    if (got) check(got.has(`${w.games.live}|${fine}`) && !got.has(`${w.games.live}|${failing}`), "a card that can't be made is left out, the other seat's made");
    const seats = new Set((await pool.query("SELECT seat FROM game_cards WHERE league_id = $1", [w.games.live])).rows.map((r) => r.seat));
    check(seats.has(fine) && !seats.has(failing), `the other seat's card is kept, the failing one's isn't (game ${w.games.live})`);

    // A server remembers a seat's lists at its two latest marks, whichever screen asked, however many marks it's served it at
    // (production is a 1 GB machine; Home and the hub can ask a seat at two).
    for (let mark = 1; mark <= MARKS; mark++) await homeCards([{ leagueId: w.games.live, seat: fine, markOf: () => mark }]);
    const held = remembered(w.games.live, fine);
    check(held.seat === 2, `a seat served at ${MARKS + 1} marks has two lists remembered (${held.seat})`);

    // A seat whose watch mark can't be read leaves that game's moves out (dueMoves' catch), and the others' stand.
    if (home && viaCards) {
      // And a card whose runner's moves failed alone (its results item: no state here reaches it) gives whoever runs it nothing.
      const bad = "zt-cm-not-a-game";
      const runFailed = "zt-cm-run-failed";
      const stand = (id) => ({ ...home.memberships[0], id, name: "zt cm stand-in", role: "commissioner" });
      const live = home.lists.get(w.games.live);
      const marked = {
        ...home,
        memberships: [stand(bad), stand(runFailed), ...home.memberships],
        lists: new Map([...home.lists, [bad, { ...live, late: { at: 0, items: [] } }], [runFailed, { ...live, runFailed: true }]]),
      };
      let moves = null;
      try {
        moves = await movesOf(marked);
      } catch (e) {
        check(false, `Home's moves with a seat whose mark can't be read answer (${e.message})`);
      }
      if (moves) check(JSON.stringify(moves) === JSON.stringify(viaCards), "a seat whose mark can't be read, or whose runner's moves failed, has no moves or to-dos, and the other games' are as they were");
    }

    const keptFor = (id, seat) => pool.query("SELECT 1 FROM game_cards WHERE league_id = $1 AND seat = $2", [id, seat]).then((r) => r.rowCount > 0);
    // A game whose settle fails: its card is made (and served) but not kept, so the next look tries the settle again; once it settles,
    // the card is kept.
    await pool.query("DELETE FROM game_cards WHERE league_id = $1", [w.games.live]);
    standIn.settle = (id, state) => (id === w.games.live ? Promise.reject(new Error("zt: a settle that fails")) : settleLeague(id, state));
    try {
      got = await homeCards([{ leagueId: w.games.live, seat: fine, markOf: () => 0 }]);
      check(got.get(`${w.games.live}|${fine}`)?.made === true, "a card whose game's settle failed is made and served");
    } catch (e) {
      check(false, `cards for a game whose settle fails answer (${e.message})`);
    } finally {
      standIn.settle = null;
    }
    check(!(await keptFor(w.games.live, fine)), `a card made after its game's settle failed isn't kept, so the next look settles it again (game ${w.games.live})`);
    await homeCards([{ leagueId: w.games.live, seat: fine, markOf: () => 0 }]);
    check(await keptFor(w.games.live, fine), `once the game settles, its card is kept (game ${w.games.live})`);

    // Air times that can't be stamped: no card is kept, with a seat or without one.
    const state = (await leagueStates([w.games.live])).get(w.games.live);
    standIn.stamp = (db, s, id) => (id === w.games.live ? Promise.reject(new Error("zt: air times that can't be stamped")) : stampAirTimes(db, s, id));
    try {
      const o = { runnerIds: [], holders: {}, now: Date.now(), seasonId: null, couchId: null, since: 0 };
      const seated = await homeList(w.games.live, state, fine, () => ALL, o);
      const seatless = await homeList(w.games.live, state, "", () => ALL, o);
      check(!seated.kept && !seatless.kept, `a card whose air times couldn't be stamped isn't kept, with a seat (${seated.kept}) or without (${seatless.kept})`);
    } catch (e) {
      check(false, `a card whose air times can't be stamped is made (${e.message})`);
    } finally {
      standIn.stamp = null;
    }

    // A game hard-deleted between its state's read and the keeping (stood in by deleting it as its card is made): only its card is
    // lost, the others' are kept, and everything made is answered.
    const gone = (
      await pool.query("INSERT INTO leagues (name, slug, join_code, state, created_by) SELECT 'zt cm gone', $2, $3, state, created_by FROM leagues WHERE id = $1 RETURNING id", [
        w.games.live,
        `${w.slug}-gone`,
        `ZTCM${w.tag}G`.toUpperCase(),
      ])
    ).rows[0].id;
    await pool.query("INSERT INTO league_memberships (league_id, user_id, player_id, role) VALUES ($1, $2, $3, 'member')", [gone, w.user, w.seat]);
    await pool.query("DELETE FROM game_cards WHERE league_id = $1", [w.games.live]);
    standIn.settle = async () => false;
    standIn.stamp = async (db, s, id) => {
      if (id === gone) await pool.query("DELETE FROM leagues WHERE id = $1", [gone]);
      return stampAirTimes(db, s, id);
    };
    try {
      got = await homeCards([
        { leagueId: w.games.live, seat: fine, markOf: () => 0 },
        { leagueId: gone, seat: w.seat, markOf: () => 0 },
      ]);
      check(got.has(`${w.games.live}|${fine}`) && got.has(`${gone}|${w.seat}`), "cards made beside a game hard-deleted while they were made are answered, its own too");
    } catch (e) {
      check(false, `cards beside a game hard-deleted while they're made answer (${e.message})`);
    } finally {
      standIn.settle = standIn.stamp = null;
      await pool.query("DELETE FROM leagues WHERE id = $1", [gone]);
      await pool.query("DELETE FROM league_versions WHERE league_id = $1", [gone]);
    }
    check(await keptFor(w.games.live, fine), `the other game's card is kept (game ${w.games.live})`);

    // Two games with a write due (their next episode: every episode has its results), their cards made together: the writes go one at a
    // time, and both are done.
    const due = [];
    for (const k of [1, 2]) {
      const { rows } = await pool.query("INSERT INTO leagues (name, slug, join_code, state, created_by) VALUES ('zt cm due', $1, $2, $3, $4) RETURNING id", [
        `${w.slug}-due-${k}`,
        `ZTCM${w.tag}D${k}`.toUpperCase(),
        JSON.stringify(w.due),
        w.user,
      ]);
      await pool.query("INSERT INTO league_memberships (league_id, user_id, player_id, role) VALUES ($1, $2, $3, 'member')", [rows[0].id, w.user, w.seat]);
      due.push(rows[0].id);
    }
    const before2 = await Promise.all(due.map(written));
    Object.assign(writing, { most: 0, done: 0, hold: 100 });
    try {
      await homeCards(due.map((id) => ({ leagueId: id, seat: w.seat, markOf: () => 0 })));
    } catch (e) {
      check(false, `cards for two games with a write due answer (${e.message})`);
    } finally {
      writing.hold = 0;
    }
    const after2 = await Promise.all(due.map(written));
    check(writing.done === 2 && due.every((_, i) => after2[i] !== before2[i]), `both games with a write due are settled (${writing.done} writes)`);
    check(writing.most === 1, `a person's games' settles write one at a time (${writing.most} at once)`);

    // Whoever runs it's to-dos failing: a seat nobody running it holds (`fine`: the live game's runner is the world's seat) never works
    // them out, so its card is kept and nothing's logged of them.
    const logged = [];
    const logError = console.error;
    await pool.query("DELETE FROM game_cards WHERE league_id = $1", [w.games.live]);
    standIn.commish = () => {
      throw new Error("zt: to-dos that can't be worked out");
    };
    console.error = (...a) => logged.push(a.map(String).join(" "));
    try {
      await homeCards([{ leagueId: w.games.live, seat: fine, markOf: () => 0 }]);
    } catch (e) {
      check(false, `a card for a seat nobody runs, its runner's to-dos failing, answers (${e.message})`);
    } finally {
      console.error = logError;
      standIn.commish = null;
    }
    check(await keptFor(w.games.live, fine), `a card for a seat nobody running the game holds is kept when its runner's to-dos fail (game ${w.games.live})`);
    check(!logged.some((l) => l.includes(`[actions] league ${w.games.live}`)), `and nothing's logged of them for that seat (${logged.length} lines)`);

    // Late moves that can't be worked out, at a mark they aren't for (the world's seat's watch mark isn't 998): today's moves and the
    // to-dos of the game it runs stand, and so do the card's.
    const late = (
      await pool.query("INSERT INTO leagues (name, slug, join_code, state, created_by) SELECT 'zt cm late', $2, $3, jsonb_set(state, '{ztLate}', 'true'), created_by FROM leagues WHERE id = $1 RETURNING id", [
        w.games.live,
        `${w.slug}-late`,
        `ZTCM${w.tag}L`.toUpperCase(),
      ])
    ).rows[0].id;
    await pool.query("INSERT INTO league_memberships (league_id, user_id, player_id, role) VALUES ($1, $2, $3, 'commissioner')", [late, w.user, w.seat]);
    const lateToday = await dueMoves(w.user, { leagueId: late });
    check(lateToday.items.some((it) => it.leagueId === late), "today's moves have the game whose late moves fail at another mark (the comparison has something in it)");
    console.error = (...a) => logged.push(a.map(String).join(" "));
    let lateCards = null;
    try {
      lateCards = await movesOf(await readHome(w.user));
    } catch (e) {
      check(false, `Home's moves through cards with late moves that fail answer (${e.message})`);
    } finally {
      console.error = logError;
    }
    if (lateCards) {
      const of = (m) => JSON.stringify({ items: m.items.filter((it) => it.leagueId === late), commish: m.commish.filter((it) => it.leagueId === late) });
      check(of(lateCards) === of(lateToday), "late moves that fail at a mark they aren't for leave Home's moves and to-dos through cards as today's");
    }

    // A kept mark whose save fails (a person who isn't there: its row's key to "user" fails) is logged, and the mark is answered.
    const nobody = `${w.slug}-nobody`;
    logged.length = 0;
    console.error = (...a) => logged.push(a.map(String).join(" "));
    let marks = null;
    try {
      marks = await seasonMarks(nobody, [w.season], new Map());
    } catch (e) {
      check(false, `a mark whose save fails is still answered (${e.message.split("\n")[0]})`);
    } finally {
      console.error = logError;
    }
    if (marks) check(marks.has(w.season), "a mark whose save fails is still answered");
    check(logged.some((l) => l.startsWith("[cards] keeping marks:")), `and its failure is logged (${logged.length} lines)`);

    // A read-only look (an admin's, as someone): a game with a write due (its next episode) is answered, but neither settled nor kept;
    // nor is the person's mark.
    const ro = (
      await pool.query("INSERT INTO leagues (name, slug, join_code, state, created_by) VALUES ('zt cm read only', $1, $2, $3, $4) RETURNING id", [
        `${w.slug}-read-only`,
        `ZTCM${w.tag}R`.toUpperCase(),
        JSON.stringify(w.due),
        w.user,
      ])
    ).rows[0].id;
    await pool.query("INSERT INTO league_memberships (league_id, user_id, player_id, role) VALUES ($1, $2, $3, 'member')", [ro, w.user, w.seat]);
    await pool.query("DELETE FROM season_marks WHERE user_id = $1", [w.user]);
    const roBefore = await written(ro);
    // Every screen's setting on: a read-only miss makes only the asking screen's part (and Home's), never another screen's, whose making
    // writes what that screen's read writes (the Games tab's review, finding 1).
    const roFlags = ["CARDS_HUB", "CARDS_SPORTS", "CARDS_GAMES", "CARDS_EPISODES"].map((k) => [k, process.env[k]]);
    for (const [k] of roFlags) process.env[k] = "on";
    const roParts = (got) => ["hub", "sport", "games", "episodes"].filter((p) => got?.list[p] !== undefined).join(",") || "none";
    try {
      const looked = await homeCards([{ leagueId: ro, seat: w.seat, markOf: () => 0 }], { readOnly: true });
      check(looked.get(`${ro}|${w.seat}`)?.made === true, "a read-only look answers a game's card");
      check(roParts(looked.get(`${ro}|${w.seat}`)) === "none", `a read-only Home miss makes no other screen's part (${roParts(looked.get(`${ro}|${w.seat}`))})`);
      const looks = await seasonMarks(w.user, [w.season], new Map(), { readOnly: true });
      check(looks.has(w.season), "and the person's mark");
    } catch (e) {
      check(false, `a read-only look answers (${e.message.split("\n")[0]})`);
    }
    check((await written(ro)) === roBefore, `a read-only look settles nothing (game ${ro}: its state, updated_at and version as they were)`);
    try {
      const { gamesCards } = jiti("../../src/lib/server/cards.ts");
      const looked = await gamesCards([{ leagueId: ro, seat: w.seat, markOf: () => 0 }], { readOnly: true });
      check(roParts(looked.get(`${ro}|${w.seat}`)) === "games", `a read-only Games tab miss makes its own part alone (${roParts(looked.get(`${ro}|${w.seat}`))})`);
      // The release review's finding 2: the archive looked at read only reads today's way, never making the Games tab's view of every game
      // on the season (the live one is running: today's archive never reads it in full).
      const { seasonArchiveViaCards } = jiti("../../src/lib/server/season-games.ts");
      const where = new Map();
      await seasonArchiveViaCards({ id: w.user, name: "zt cm", email: `${w.user}@zt.invalid` }, w.season, w.couch, { record: true }, { readOnly: true, where });
      check(where.size === 0, `a read-only archive look reads today's way, making no game's card (${where.size} served from cards)`);
    } catch (e) {
      check(false, `a read-only Games tab look answers (${e.message.split("\n")[0]})`);
    } finally {
      for (const [k, v] of roFlags) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
    check(!(await keptFor(ro, w.seat)), `a read-only look keeps no card (game ${ro})`);
    check(!(await pool.query("SELECT 1 FROM season_marks WHERE user_id = $1", [w.user])).rowCount, "nor the person's mark");

    // The review of `episodes` and a game's page, finding 3: keeping a seat's card lets go of its cards at other marks a week old only
    // where they no longer hold. A final one that holds (a seat is read at its own mark and the season's, and a final card is never made
    // again) stays; one whose next moment has passed goes.
    {
      const held = { leagueId: w.games.live, seat: w.seat };
      const marksOf = async () => (await pool.query("SELECT mark FROM game_cards WHERE league_id = $1 AND seat = $2 ORDER BY mark", [w.games.live, w.seat])).rows.map((r) => r.mark);
      await pool.query("DELETE FROM game_cards WHERE league_id = $1 AND seat = $2", [w.games.live, w.seat]);
      await homeCards([{ ...held, markOf: () => ALL }]);
      const holds = () =>
        pool.query(
          `UPDATE game_cards c SET final = true, next_at = NULL, made_at = now() - interval '8 days',
                  league_v = COALESCE((SELECT v FROM league_versions WHERE league_id = c.league_id), 0), season_v = COALESCE((SELECT v FROM season_versions WHERE season_id = c.season_id), 0)
            WHERE league_id = $1 AND seat = $2 AND mark = $3`,
          [w.games.live, w.seat, ALL]
        );
      await holds();
      await homeCards([{ ...held, markOf: () => 0 }]);
      check(JSON.stringify(await marksOf()) === JSON.stringify([0, ALL]), `a seat's final card at another mark, a week old and still holding, stays when another mark's is kept (game ${w.games.live}: marks ${(await marksOf()).join(",")})`);
      await pool.query("UPDATE game_cards SET final = false, next_at = now() - interval '1 hour' WHERE league_id = $1 AND seat = $2 AND mark = $3", [w.games.live, w.seat, ALL]);
      await pool.query("DELETE FROM game_cards WHERE league_id = $1 AND seat = $2 AND mark = 0", [w.games.live, w.seat]);
      await homeCards([{ ...held, markOf: () => 0 }]);
      check(JSON.stringify(await marksOf()) === JSON.stringify([0]), `one whose next moment has passed goes (game ${w.games.live}: marks ${(await marksOf()).join(",")})`);
    }

    // The hub's review: the live game's two failing copies on the couch, Home's and the hub's misses each failing alone.
    const copyOf = async (key, flag) => {
      const { rows } = await pool.query(
        "INSERT INTO leagues (name, slug, join_code, state, created_by, couch_id) SELECT $2, $3, $4, jsonb_set(state, $5::text[], 'true'), created_by, $6 FROM leagues WHERE id = $1 RETURNING id",
        [w.games.live, `zt cm ${key}`, `${w.slug}-${key}`, `ZTCM${w.tag}${key.slice(0, 3)}`.toUpperCase(), `{${flag}}`, w.couch]
      );
      await pool.query("INSERT INTO league_memberships (league_id, user_id, player_id, role) VALUES ($1, $2, $3, 'commissioner')", [rows[0].id, w.user, w.seat]);
      return rows[0].id;
    };
    const homeOnly = await copyOf("homeonly", "ztHomeOnly");
    const hubOnly = await copyOf("hubonly", "ztHubOnly");
    const couchGames = [w.games.live, homeOnly, hubOnly];
    const hubFlag = process.env.CARDS_HUB;
    const hubUser = { id: w.user, name: "zt cm", email: `${w.user}@zt.invalid` };
    logged.length = 0;
    console.error = (...a) => logged.push(a.map(String).join(" "));
    try {
      // CARDS_HUB off: Home's misses make no hub's part, and the hub's look at such a kept card is a miss that makes one.
      delete process.env.CARDS_HUB;
      await pool.query("DELETE FROM game_cards WHERE league_id = ANY($1::uuid[])", [couchGames]);
      const offHome = (await homeCards([{ leagueId: w.games.live, seat: w.seat, markOf: () => ALL }])).get(`${w.games.live}|${w.seat}`);
      // (A card first: no card at all has no hub's part either, and would pass for nothing.)
      check(!!offHome?.made && offHome.list.hub === undefined, `with CARDS_HUB off, a Home miss makes a card with no hub's part (${offHome ? "made" : "no card"})`);
      const offHub = await hubCards([{ leagueId: w.games.live, seat: w.seat, markOf: () => ALL }]);
      const hubGot = offHub.get(`${w.games.live}|${w.seat}`);
      check(hubGot?.made === true && !!hubGot.list.hub, "and the hub's look at that kept card is a miss that makes one");

      // CARDS_HUB on: Home's misses make Home's parts alone (each screen makes its own part on its own miss), and the hub's miss at
      // those kept cards makes the hub's. The game whose hub's part fails is kept, with Home's parts a working game's.
      process.env.CARDS_HUB = "on";
      await pool.query("DELETE FROM game_cards WHERE league_id = ANY($1::uuid[])", [couchGames]);
      const homeMade = await homeCards(couchGames.map((id) => ({ leagueId: id, seat: w.seat, markOf: () => ALL })));
      check(!homeMade.get(`${homeOnly}|${w.seat}`), `a game whose Home-only part fails has no card (game ${homeOnly})`);
      const onHome = homeMade.get(`${w.games.live}|${w.seat}`);
      check(!!onHome?.made && onHome.list.hub === undefined, `with CARDS_HUB on, a Home miss makes a card with no hub's part either (${onHome ? "made" : "no card"})`);
      const made = await hubCards(couchGames.map((id) => ({ leagueId: id, seat: w.seat, markOf: () => ALL })));
      const of = (id) => made.get(`${id}|${w.seat}`);
      check(of(hubOnly)?.list.hub?.today === "failed", `a game whose hub's part fails has its card, its hub's part failed (game ${hubOnly})`);
      check(await keptFor(hubOnly, w.seat), `and it's kept (game ${hubOnly})`);
      const homeParts = (l) => l && JSON.stringify({ ...l, hub: undefined, sport: undefined });
      check(!!of(hubOnly) && homeParts(of(hubOnly).list) === homeParts(of(w.games.live).list), "its Home parts are a working game's");
      check(logged.some((l) => l.startsWith(`[cards] the hub's part of ${hubOnly}`)), "and its failure is logged");

      // Each screen's miss keeps what the others made of the card (cards.ts keptParts): the Games tab's miss at the card the hub's made
      // makes the Games tab's part and keeps the hub's, so the hub's next look and the Games tab's are hits, and Home's too.
      const gamesFlag = process.env.CARDS_GAMES;
      process.env.CARDS_GAMES = "on";
      try {
        const { gamesCards: gamesOf } = jiti("../../src/lib/server/cards.ts");
        const liveWant = () => [{ leagueId: w.games.live, seat: w.seat, markOf: () => ALL }];
        const pair = `${w.games.live}|${w.seat}`;
        const g1 = (await gamesOf(liveWant())).get(pair);
        check(g1?.made === true && !!g1.list.games && !!g1.list.hub && !!g1.view, "the Games tab's miss at a card the hub made makes its own part and keeps the hub's");
        const kept = (await pool.query("SELECT list->'hub' IS NOT NULL AS hub, list->'games' IS NOT NULL AS games FROM game_cards WHERE league_id = $1 AND seat = $2 AND mark = $3", [w.games.live, w.seat, ALL])).rows[0];
        check(kept?.hub === true && kept?.games === true, "and the card kept has both");
        const [h2, g2, m2] = [(await hubCards(liveWant())).get(pair), (await gamesOf(liveWant())).get(pair), (await homeCards(liveWant())).get(pair)];
        check(h2?.made === false && g2?.made === false && m2?.made === false, `so the hub's, the Games tab's and Home's next looks are hits (${[h2, g2, m2].map((x) => x?.made).join(", ")})`);
      } finally {
        if (gamesFlag === undefined) delete process.env.CARDS_GAMES;
        else process.env.CARDS_GAMES = gamesFlag;
      }

      // The hub through cards is today's hub: each failing game read today's way.
      await pool.query("DELETE FROM game_cards WHERE league_id = ANY($1::uuid[])", [couchGames]);
      const viaCards = await couchHub(hubUser, w.couch, { cards: {}, quiet: true });
      const today = await couchHub(hubUser, w.couch);
      const ids = new Set(today.games.map((g) => g.leagueId));
      check(couchGames.every((id) => ids.has(id)), `today's hub has all three games (${ids.size}: the comparison has the failures in it)`);
      check(JSON.stringify(viaCards) === JSON.stringify(today), "the hub through cards is today's, byte for byte, the failing games read today's way");
    } catch (e) {
      check(false, `the hub's review's checks answer (${e.message.split("\n")[0]})`);
    } finally {
      console.error = logError;
      if (hubFlag === undefined) delete process.env.CARDS_HUB;
      else process.env.CARDS_HUB = hubFlag;
    }

    // A game's page and `episodes` (PLAN-settle-once step 3): a game whose episodes part fails (db.ts fillPeople asked by its making,
    // marked ztEpisodesOnly) keeps its card, that part `failed`, and is read today's way; the episodes read and a game's page through
    // cards are today's, byte for byte; and the show's two screens asked in one request (the Games tab and the episodes read, both
    // missing) make each card once.
    const episodesOnly = await copyOf("episodesonly", "ztEpisodesOnly");
    const flags = { CARDS_EPISODES: process.env.CARDS_EPISODES, CARDS_GAMES: process.env.CARDS_GAMES, CARDS_HUB: process.env.CARDS_HUB };
    const fill = db.fillPeople;
    db.fillPeople = (pg, s, ...a) => {
      if (s?.ztEpisodesOnly && /\bepisodesCard\b/.test(new Error().stack ?? "")) return Promise.reject(new Error("zt: the episodes' part that fails"));
      return fill(pg, s, ...a);
    };
    const { seasonEpisodes, seasonEpisodesViaCards } = jiti("../../src/lib/server/season-episodes.ts");
    const { seasonGames, seasonGamesViaCards, seasonArchive, seasonArchiveViaCards } = jiti("../../src/lib/server/season-games.ts");
    const { episodesCards, gamesCards, dropOldViews } = jiti("../../src/lib/server/cards.ts");
    const { inRequest } = jiti("../../src/lib/server/request-once.ts");
    logged.length = 0;
    console.error = (...a) => logged.push(a.map(String).join(" "));
    try {
      process.env.CARDS_EPISODES = "on";
      process.env.CARDS_GAMES = "on";
      delete process.env.CARDS_HUB;
      const games = [...couchGames, episodesOnly];
      await pool.query("DELETE FROM game_cards WHERE league_id = ANY($1::uuid[])", [games]);
      const made = await episodesCards([w.games.live, episodesOnly].map((id) => ({ leagueId: id, seat: w.seat, markOf: () => ALL })));
      const of = (id) => made.get(`${id}|${w.seat}`);
      check(of(episodesOnly)?.list.episodes?.today === "failed", `a game whose episodes part fails has its card, that part failed (game ${episodesOnly})`);
      check(of(w.games.live)?.list.episodes?.today === null && !!of(w.games.live)?.view, "a working game's episodes part is carded, its episodes seen in its column");
      check(await keptFor(episodesOnly, w.seat), `and it's kept (game ${episodesOnly})`);
      const homeParts = (l) => l && JSON.stringify({ ...l, episodes: undefined, games: undefined, sport: undefined });
      check(!!of(episodesOnly) && homeParts(of(episodesOnly).list) === homeParts(of(w.games.live).list), "its Home parts are a working game's");
      check(logged.some((l) => l.startsWith(`[cards] the episodes' part of ${episodesOnly}`)), "and its failure is logged");

      await pool.query("DELETE FROM game_cards WHERE league_id = ANY($1::uuid[])", [games]);
      // Seen through the season, so the episodes have lines.
      await pool.query("UPDATE league_memberships SET results_seen_through = 99 WHERE user_id = $1", [w.user]);
      await pool.query(
        "INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, 99) ON CONFLICT (user_id, season_id) DO UPDATE SET seen_through = 99",
        [w.user, w.season]
      );
      await pool.query("DELETE FROM season_marks WHERE user_id = $1", [w.user]);
      const viaCards = await seasonEpisodesViaCards(hubUser, w.season, w.couch, {});
      const today = await seasonEpisodes(hubUser, w.season, w.couch);
      check(today.episodes.some((e) => e.status === "seen" && e.lines?.length), `today's episodes have lines (${today.episodes.length} episodes: the comparison has games in it)`);
      check(JSON.stringify(viaCards) === JSON.stringify(today), "the episodes read through cards is today's, byte for byte, the failing game read today's way");
      const kept = await seasonEpisodesViaCards(hubUser, w.season, w.couch, {});
      check(JSON.stringify(kept) === JSON.stringify(today), "and again from the kept cards");
      const only = new Set([w.games.live]);
      const page = await seasonGamesViaCards(hubUser, w.season, w.couch, { only }, {});
      const pageToday = await seasonGames(hubUser, w.season, w.couch, null, { only });
      check(page.games.length === 1 && JSON.stringify(page) === JSON.stringify(pageToday), "a game's page through cards is today's, byte for byte");

      // BACKLOG 511: a finished game's card made more than 30 days ago lets go of its column (dropOldViews), this server's memory of it
      // too; Home's look at it is still a hit (its list stays), and the screens that need the column miss and make it again.
      const cardOf = async (id) =>
        (await pool.query("SELECT mark, view IS NOT NULL AS view, made_at > now() - interval '1 hour' AS fresh FROM game_cards WHERE league_id = $1 AND seat = $2", [id, w.seat])).rows;
      const [was] = await cardOf(w.games.live);
      const want = [{ leagueId: w.games.live, seat: w.seat, markOf: () => was.mark }];
      const pair = `${w.games.live}|${w.seat}`;
      const age = () => pool.query("UPDATE game_cards SET final = true, next_at = NULL, made_at = now() - interval '31 days' WHERE league_id = $1 AND seat = $2", [w.games.live, w.seat]);
      await age();
      check((await gamesCards(want)).get(pair)?.made === false, "a finished game's card a month old is a hit for the Games tab, column and all (remembered here)");
      const dropped = await dropOldViews({ leagues: games });
      const aged = await cardOf(w.games.live);
      check(dropped === aged.length && dropped > 0 && aged.every((c) => !c.view), `it lets go of its column (${dropped} of ${aged.length} cards)`);
      check((await cardOf(hubOnly)).some((c) => c.view), `a card made today keeps its column (game ${hubOnly})`);
      check((await dropOldViews({ leagues: games })) === 0, "and a card is let go of once");
      check((await homeCards(want)).get(pair)?.made === false, "Home's look at it is still a hit");
      const remade = (await gamesCards(want)).get(pair);
      check(remade?.made === true && !!remade.view, "the Games tab's look misses and makes it again, column and all (this server's memory let go too)");
      check((await cardOf(w.games.live)).every((c) => c.view && c.fresh), "and keeps it with its column");
      await age();
      await dropOldViews({ leagues: games });
      const pageDropped = await seasonGamesViaCards(hubUser, w.season, w.couch, { only }, {});
      check(JSON.stringify(pageDropped) === JSON.stringify(await seasonGames(hubUser, w.season, w.couch, null, { only })), "a game's page with its card's column let go is today's, byte for byte");
      await age();
      await dropOldViews({ leagues: games });
      const episodesDropped = await seasonEpisodesViaCards(hubUser, w.season, w.couch, {});
      check(JSON.stringify(episodesDropped) === JSON.stringify(await seasonEpisodes(hubUser, w.season, w.couch)), "so is the episodes read");
      check((await cardOf(w.games.live)).every((c) => c.view && c.fresh), "each made the card again, column and all");

      // The Games tab's review, finding 3: the archive with a game at its own pace (listed first, today's way) beside one with no card
      // (its Home part fails: listed second) and a carded one, each over after episode 1 (no waiver open past it, as a read leaves it),
      // reads the two listings as one, and is today's.
      const spanned = [await copyOf("paced", "ztPaced"), await copyOf("uncarded", "ztHomeOnly"), await copyOf("carded", "ztSpan")];
      const [paced, uncarded, carded] = spanned;
      await pool.query("UPDATE leagues SET state = jsonb_set(jsonb_set(state, '{settings,endEpisode}', '1'), '{midSeason,waivers,periods}', '[]') WHERE id = ANY($1::uuid[])", [spanned]);
      await pool.query("UPDATE leagues SET state = jsonb_set(state, '{settings,ownPace}', 'true') WHERE id = $1", [paced]);
      const where = new Map();
      const archived = await seasonArchiveViaCards(hubUser, w.season, w.couch, { record: true }, { where });
      const archiveToday = await seasonArchive(hubUser, w.season, w.couch, { record: true });
      const inArchive = spanned.filter((id) => archiveToday.games.some((g) => g.leagueId === id)).length;
      check(inArchive === 3, `today's archive has the three games over after episode 1 (${inArchive}: the comparison has them in it)`);
      check(where.has(carded) && !where.has(paced) && !where.has(uncarded), "one of them served from its card, the others read today's way");
      check(JSON.stringify(archived) === JSON.stringify(archiveToday), "the archive with a game at its own pace through cards is today's, byte for byte");

      // One request, both screens missing: each game's card made once (one settle each), and both answered from it. The game whose
      // Home-only part fails has no card, and the second screen takes that as the answer (the review's finding 4: no second settle).
      await pool.query("DELETE FROM game_cards WHERE league_id = ANY($1::uuid[])", [games]);
      let settles = 0;
      standIn.settle = (...a) => {
        settles++;
        return settleLeague(...a);
      };
      const wants = () => games.map((id) => ({ leagueId: id, seat: w.seat, markOf: () => ALL }));
      const [e, g] = await inRequest(() => Promise.all([episodesCards(wants()), gamesCards(wants())]));
      standIn.settle = null;
      check(settles === games.length, `two screens in one request make each card once (${settles} settles for ${games.length} games, one with no card)`);
      check(games.filter((id) => id !== homeOnly).every((id) => e.get(`${id}|${w.seat}`)?.list.episodes !== undefined && g.get(`${id}|${w.seat}`)?.list.games !== undefined), "and each screen's answer has its part");

      // The review's finding 2: a game whose settle ends it under the making (a stand-in settle writing its end, over after episode 1):
      // the Games tab's part catches it (the state today's read finds isn't the one it reads) and is `failed`, and the card isn't kept;
      // the next look, with nothing left to settle, makes it carded and keeps it.
      const ended = await copyOf("ended", "ztEnded");
      standIn.settle = (id, ...a) =>
        id === ended
          ? pool
              .query("UPDATE leagues SET state = jsonb_set(jsonb_set(state, '{settings,endEpisode}', '1'), '{midSeason,waivers,periods}', '[]'), updated_at = now() WHERE id = $1", [id])
              .then(() => true)
          : settleLeague(id, ...a);
      const endedWant = [{ leagueId: ended, seat: w.seat, markOf: () => ALL }];
      const caughtCard = (await gamesCards(endedWant)).get(`${ended}|${w.seat}`);
      standIn.settle = null;
      check(caughtCard?.list.games?.today === "failed", `a game ended by the settle under its making has its Games tab part failed (game ${ended})`);
      check(!(await keptFor(ended, w.seat)), `and its card isn't kept, so the next look makes it again (game ${ended})`);
      const settled = (await gamesCards(endedWant)).get(`${ended}|${w.seat}`);
      check(settled?.list.games?.today === null && (await keptFor(ended, w.seat)), `the next look makes it carded and keeps it (game ${ended})`);
    } catch (e) {
      check(false, `the episodes' and a game's page's checks answer (${e.message.split("\n")[0]})`);
    } finally {
      standIn.settle = null;
      console.error = logError;
      db.fillPeople = fill;
      for (const [k, v] of Object.entries(flags)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }

    // The release review (the main session's, of the branch through 9734d0e1), on copies of the live game on the couch.
    const { seasonGames: seasonGamesToday, seasonGamesViaCards: seasonGamesCards } = jiti("../../src/lib/server/season-games.ts");
    const release = Object.fromEntries(["CARDS_HUB", "CARDS_SPORTS", "CARDS_GAMES", "CARDS_EPISODES", "CARDS_PAGE"].map((k) => [k, process.env[k]]));
    logged.length = 0;
    console.error = (...a) => logged.push(a.map(String).join(" "));
    try {
      for (const k of Object.keys(release)) delete process.env[k];
      // Finding 4: a settle under the making that changes whether the seat counts games live (a late join still catching up, written by a stand-in settle)
      // costs a card of Home's parts alone nothing (it reads no game readied): kept. With the Games tab's part made (which does), not.
      const liveChange = await copyOf("livechange", "ztLiveChange");
      const lcWant = [{ leagueId: liveChange, seat: w.seat, markOf: () => ALL }];
      const joinLate = (id) =>
        pool.query(`UPDATE leagues SET state = jsonb_set(state, '{players,0,lateJoin}', '{"startEpisode": 1, "catchingUp": true}'), updated_at = now() WHERE id = $1`, [id]).then(() => true);
      standIn.settle = (id, ...a) => (id === liveChange ? joinLate(id) : settleLeague(id, ...a));
      const lcCard = (await homeCards(lcWant)).get(`${liveChange}|${w.seat}`);
      // Home's parts read nothing readied only where the game has no sheet the card says (homeList's sheetHolder readies it): this one is
      // a Weekly Lineup's, so the premise is checked, not assumed (the review of the CPU pass, finding 6).
      check(!!lcCard && !lcCard.list.sheet.keeps && lcCard.list.sheetMove === undefined, `the live-change game has no sheet, so Home's parts ready nothing (game ${liveChange})`);
      check(await keptFor(liveChange, w.seat), `a Home-only card whose settle changed whether the seat counts games live is kept (game ${liveChange})`);
      await pool.query("UPDATE leagues SET state = state #- '{players,0,lateJoin}', updated_at = now() WHERE id = $1", [liveChange]);
      await pool.query("DELETE FROM game_cards WHERE league_id = $1", [liveChange]);
      process.env.CARDS_GAMES = "on";
      await gamesCards(lcWant);
      standIn.settle = null;
      delete process.env.CARDS_GAMES;
      check(!(await keptFor(liveChange, w.seat)), `with the Games tab's part made, it isn't (game ${liveChange})`);

      // Finding 3: a finished game whose hub's part throws keeps its card, but never final, made again within ten minutes; the same game
      // with nothing throwing is final (the comparison has a final card in it).
      process.env.CARDS_HUB = "on";
      const fineFinal = await copyOf("finefinal", "ztFine");
      const hubFinal = await copyOf("overhub", "ztHubOnly");
      await pool.query("UPDATE leagues SET state = jsonb_set(jsonb_set(state, '{settings,endEpisode}', '1'), '{midSeason,waivers,periods}', '[]') WHERE id = ANY($1::uuid[])", [[fineFinal, hubFinal]]);
      const made = await hubCards([fineFinal, hubFinal].map((id) => ({ leagueId: id, seat: w.seat, markOf: () => ALL })));
      check(made.get(`${hubFinal}|${w.seat}`)?.list.hub?.today === "failed", `a finished game whose hub's part throws has it failed (game ${hubFinal})`);
      const cardRow = async (id) =>
        (await pool.query("SELECT final, extract(epoch FROM next_at - now()) AS secs FROM game_cards WHERE league_id = $1 AND seat = $2", [id, w.seat])).rows[0];
      const fine = await cardRow(fineFinal);
      check(fine?.final === true, `the same game with nothing throwing is kept final (game ${fineFinal}: ${fine ? `final ${fine.final}` : "no card"})`);
      const failed = await cardRow(hubFinal);
      // Within ten minutes and a second: the database's clock can be a moment behind this process's.
      check(!!failed && failed.final === false && failed.secs !== null && Number(failed.secs) <= 601, `its card is kept, not final, made again within ten minutes (game ${hubFinal}: ${failed ? `final ${failed.final}, next in ${failed.secs === null ? "never" : Math.round(Number(failed.secs))} s` : "no card"})`);
      delete process.env.CARDS_HUB;

      // Finding 1: a season added to the show after a look (0482 moves the cards) changes the default for a moment the show adds
      // mid-season (a show's first season counts it from the start, a later one from the next episode). The card made again says so at
      // once, never the ten minutes' default today's reads remember, and today's read then agrees.
      process.env.CARDS_GAMES = "on";
      const ruled = await copyOf("rulebook", "ztRulebook");
      await pool.query(`UPDATE leagues SET state = jsonb_set(state, '{settings,rulebook}', '{"reader": "zt"}') WHERE id = $1`, [ruled]);
      // A made format (a show's format default is Survivor's, which counts from the next episode on whatever its seasons).
      await pool.query("UPDATE shows SET format = 'zt-made' WHERE id = $1", [w.show]);
      const only = new Set([ruled]);
      const rulesOf = (r) => JSON.stringify(r.games[0]?.rules ?? null);
      const pageToday = await seasonGamesToday(hubUser, w.season, w.couch, null, { only });
      const first = await seasonGamesCards(hubUser, w.season, w.couch, { only }, {});
      check(rulesOf(first) === rulesOf(pageToday) && /from the start/.test(rulesOf(first)), `a game with a rulebook counts a moment the show adds from the start on the show's first season (${rulesOf(first).match(/mid-season[^"]*/)?.[0] ?? "no rule"}; today ${rulesOf(pageToday) === rulesOf(first) ? "the same" : "differs"})`);
      await pool.query("INSERT INTO show_seasons (show_id, season_number) VALUES ($1, 2)", [w.show]);
      const where = new Map();
      const after = await seasonGamesCards(hubUser, w.season, w.couch, { only }, { where });
      check(where.has(ruled) && /from the next/.test(rulesOf(after)), `with a second season added, its card made again counts it from the next episode (game ${ruled}: carded ${where.has(ruled)})`);
      check(JSON.stringify(after) === JSON.stringify(await seasonGamesToday(hubUser, w.season, w.couch, null, { only })), "and today's read agrees, byte for byte");
    } catch (e) {
      check(false, `the release review's checks answer (${e.message.split("\n")[0]})`);
    } finally {
      standIn.settle = null;
      console.error = logError;
      for (const [k, v] of Object.entries(release)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }

    // The first looks after a release (production, 2026-12-18 10:09 PM: four requests made the same 29 Home cards side by side, and the
    // phone asked again for some): a card is made by one making at a time, whichever request asks (cards.ts madeShared), and the cards a
    // release made stale are made again in the background before anyone looks (cards-warm.ts). On a copy of the live game; each making
    // counted where homeList stamps its air times (the stand-in, held a moment so a second request comes while the first is making).
    const { lookStarted, inBackground, QUIET_MS } = jiti("../../src/lib/server/looks.ts");
    const { warmCards } = jiti("../../src/lib/server/cards-warm.ts");
    try {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const until = async (ok) => {
        for (let i = 0; i < 400 && !ok(); i++) await sleep(5);
      };
      const shared = await copyOf("shared", "ztShared");
      const sWant = () => [{ leagueId: shared, seat: w.seat, markOf: () => ALL }];
      const pairS = `${shared}|${w.seat}`;
      let stamps = 0;
      const counting = (hold) => {
        standIn.stamp = async (...a) => {
          // homeList's own stamp, called from it (a settle stamps too, and so does a part that readies the game: homeList is further
          // down their stacks).
          if (/\bhomeList\b/.test((new Error().stack ?? "").split("\n")[3] ?? "")) {
            stamps++;
            if (hold) await sleep(hold);
          }
          return stampAirTimes(...a);
        };
      };
      // Two requests missing the same card at once (a second tab, or the phone asking again after it gave up): one making, the second
      // waits for it.
      counting(300);
      const a = inRequest(() => homeCards(sWant()));
      await until(() => makingNow() > 0);
      const b = await inRequest(() => homeCards(sWant()));
      const first = (await a).get(pairS);
      check(stamps === 1, `two requests missing one card at once make it once (${stamps} makings)`);
      check(first?.made === true && !first.joined && b.get(pairS)?.joined === true, "the first made it, the second waited for its making and took its card");
      check(!!first && JSON.stringify(first.list) === JSON.stringify(b.get(pairS)?.list), "the same card, byte for byte");
      check(makingNow() === 0, "nothing is left as being made");
      check((await homeCards(sWant())).get(pairS)?.made === false, "and the next look is a hit");

      // Requests for other screens' parts of a card being made for Home wait for that making, then each screen's part is made once, one
      // making after another, however many there are: the cold-start proof's first run had both hub requests after a release make 15
      // of their cards each, after waiting on Home's making, then the Games tab's, then sports results' (each wait counted as a round,
      // and past three a request made its card without looking).
      const { gamesCards: gamesOfShared, sportsCards: sportsOfShared } = jiti("../../src/lib/server/cards.ts");
      await pool.query("DELETE FROM game_cards WHERE league_id = $1", [shared]);
      stamps = 0;
      counting(250);
      const homeFirst = inRequest(() => homeCards(sWant()));
      await until(() => makingNow() > 0);
      const others = [inRequest(() => gamesOfShared(sWant())), inRequest(() => sportsOfShared(sWant()))];
      await sleep(20);
      const [h1, h2] = await Promise.all([inRequest(() => hubCards(sWant())), inRequest(() => hubCards(sWant()))]);
      await Promise.all([homeFirst, ...others]);
      check(stamps === 4, `Home's making, then the Games tab's, sports results' and the hub's, each once (${stamps} makings; two requests wanted the hub's)`);
      check(h1.get(pairS)?.list.hub !== undefined && JSON.stringify(h1.get(pairS)?.list.hub) === JSON.stringify(h2.get(pairS)?.list.hub), "both hub requests have its part, the same");

      // The review of the speed fixes, findings 1 and 2, on homeList itself, a copy of the live game whose sheet is stood in (marked
      // ztSheet: it keeps answers, it's scored by a sport's stats, its seat counts games being played, and its sheet's move is counted).
      // While a sports game on its season is being played, Home's card leaves out a sheet that reads it and is kept (said, the card wasn't
      // kept and every look made it again whole); another screen's making says the sheet only at the mark Home reads the seat at.
      const sheetGame = await copyOf("sheet", "ztSheet");
      const sState = (await leagueStates([sheetGame])).get(sheetGame);
      const sheetOf = { runnerIds: [], holders: { [w.seat]: [w.user] }, marked: { [w.seat]: null }, immediate: { [w.seat]: true }, now: Date.now(), seasonId: w.season, couchId: w.couch, since: 0, name: "zt cm sheet", solo: null, gameType: "classic-draft", gameName: "zt", parts: new Set(["home"]), seasonMark: async () => ALL };
      standIn.sheets = 0;
      const played = await homeList(sheetGame, sState, w.seat, () => ALL, { ...sheetOf, sheet: "home", live: true });
      check(played.list.sheetMove === undefined && !played.readsLive && played.kept && standIn.sheets === 0, `Home's card leaves out a sheet that reads a game being played, and is kept (said ${played.list.sheetMove !== undefined}, reads live ${played.readsLive}, kept ${played.kept})`);
      const between = await homeList(sheetGame, sState, w.seat, () => ALL, { ...sheetOf, sheet: "home", live: false });
      check(between.list.sheetMove !== undefined && standIn.sheets === 1, `with none being played it says the sheet (said ${between.list.sheetMove !== undefined})`);
      standIn.sheets = 0;
      const atSeason = await homeList(sheetGame, sState, w.seat, () => 4, { ...sheetOf, sheet: "kept", live: false });
      check(atSeason.list.sheetMove === undefined && standIn.sheets === 0, `another screen's making at a mark Home doesn't read the seat at says no sheet (said ${atSeason.list.sheetMove !== undefined})`);
      const atHome = await homeList(sheetGame, sState, w.seat, () => ALL, { ...sheetOf, sheet: "kept", live: false });
      check(atHome.list.sheetMove !== undefined && standIn.sheets === 1, `at Home's mark it says it (said ${atHome.list.sheetMove !== undefined})`);

      // A write landing after the making read the game (a move made while the card was being made): the request that waited on that
      // making finds the game's version moved and makes the card again, so a look after your own move never shows the game before it.
      await pool.query("DELETE FROM game_cards WHERE league_id = $1", [shared]);
      stamps = 0;
      counting(300);
      const before = inRequest(() => homeCards(sWant()));
      await until(() => stamps > 0);
      await pool.query("UPDATE leagues SET name = name || ' moved' WHERE id = $1", [shared]);
      const after = (await inRequest(() => homeCards(sWant()))).get(pairS);
      await before;
      check(stamps === 2 && after?.made === true && !after.joined, `a request that waited on a making the game moved under makes the card again (${stamps} makings; joined ${!!after?.joined})`);

      // A making that fails whole (its games' states can't be read): its own request fails (that screen reads today's way), it's let go,
      // and the request that waited on it makes the card itself; the next look is a hit.
      await pool.query("DELETE FROM game_cards WHERE league_id = $1", [shared]);
      stamps = 0;
      counting(0);
      standIn.states = async () => {
        standIn.states = null;
        await sleep(300);
        throw new Error("zt: a making that fails whole");
      };
      const failing = inRequest(() => homeCards(sWant())).then(
        () => "answered",
        (e) => e.message
      );
      await until(() => makingNow() > 0);
      const retried = (await inRequest(() => homeCards(sWant()))).get(pairS);
      check(/fails whole/.test(await failing), "a making that fails whole fails the request that made it");
      check(retried?.made === true && !retried.joined && stamps === 1, `the request that waited on it makes the card itself (${stamps} makings; joined ${!!retried?.joined})`);
      check(makingNow() === 0, "the failed making isn't left as one in flight");
      check((await homeCards(sWant())).get(pairS)?.made === false, "and the next look is a hit");

      // The warm-up: a release made the card and the person's marks stale (another engine made them). It waits while a request is in
      // flight, then makes them again, and a look after it is a hit.
      await pool.query("INSERT INTO user_last_seen (user_id, last_seen_at) VALUES ($1, now()) ON CONFLICT (user_id) DO UPDATE SET last_seen_at = now()", [w.user]);
      await pool.query("UPDATE game_cards SET engine = 'zt-before' WHERE league_id = $1", [shared]);
      const staleMarks = (await pool.query("UPDATE season_marks SET engine = 'zt-before' WHERE user_id = $1", [w.user])).rowCount;
      stamps = 0;
      counting(0);
      const look = lookStarted();
      const warming = warmCards({ leagues: [shared] });
      await sleep(400);
      check(stamps === 0, "the warm-up waits while a request is in flight");
      look();
      const warmed = await warming;
      check(warmed.made === 1 && warmed.kept === 1 && stamps === 1 && warmed.failed === 0, `then it makes the stale card again and keeps it (${warmed.made} made, ${warmed.kept} kept, ${stamps} makings, ${warmed.failed} failed)`);
      check(warmed.marks === (staleMarks ? 1 : 0), `and the person's stale marks (${warmed.marks} people, ${staleMarks} marks stale)`);
      check(warmed.pausedMs >= QUIET_MS, `it waited ${warmed.pausedMs} ms for the look (at least ${QUIET_MS} after it)`);
      check((await homeCards(sWant())).get(pairS)?.made === false, "Home's look after it is a hit");
      check((await warmCards({ leagues: [shared] })).made === 0, "and a second warm-up finds nothing stale");

      // A look that asks for a card the warm-up is making waits for that making, which then runs at once rather than pausing for the
      // look that waits on it (it would wait forever): made once.
      await pool.query("UPDATE game_cards SET engine = 'zt-before' WHERE league_id = $1", [shared]);
      stamps = 0;
      const look2 = lookStarted();
      const bg = { promoted: false, pausedMs: 0 };
      const warmingOne = inBackground(bg, () => warmCard(shared, w.seat, ALL, new Set()));
      await until(() => makingNow() > 0);
      await sleep(300);
      check(stamps === 0, "the warm-up's making pauses while a request is in flight");
      const asked = await Promise.race([inRequest(() => homeCards(sWant())), sleep(10_000).then(() => null)]);
      check(asked?.get(pairS)?.joined === true && bg.promoted && stamps === 1, `a look asking for it waits for that making, which runs at once (joined ${!!asked?.get(pairS)?.joined}, ${stamps} makings)`);
      look2();
      check((await warmingOne) === "kept" && makingNow() === 0, "and the warm-up's making ends made and kept");

      // The review of the first look after a release. Finding 1: a release that bumps CARDS_FORMAT leaves every card of the format before,
      // which the warm-up asked for none of ("0 cards made"); a finished game's card with Home's part alone is made again too (Home serves
      // it whatever engine made it, never another format's), but not one of this format another engine made.
      await pool.query("UPDATE game_cards SET format = format - 1 WHERE league_id = $1", [shared]);
      stamps = 0;
      const bumped = await warmCards({ leagues: [shared] });
      check(bumped.made === 1 && stamps === 1, `a release that bumps the format: the warm-up makes the card of the format before (${bumped.made} made, ${stamps} makings)`);
      const homeAlone = "list = (list::jsonb - 'hub' - 'sport' - 'games' - 'episodes')::json, final = true, next_at = NULL";
      await pool.query(`UPDATE game_cards SET format = format - 1, ${homeAlone} WHERE league_id = $1`, [shared]);
      check((await warmCards({ leagues: [shared] })).made === 1, "and a finished game's card with Home's part alone, of the format before");
      await pool.query(`UPDATE game_cards SET engine = 'zt-before', ${homeAlone} WHERE league_id = $1`, [shared]);
      check((await warmCards({ leagues: [shared] })).made === 0, "but not one of this format another engine made (Home serves it)");

      // Finding 2: while a sports game on its season is being played, the warm-up's making leaves out the hub's part of a game whose
      // questions are graded on the live feed (the part reads it: made, the card wasn't kept). On homeList, the game's spec stood in with
      // a part of a game (state-logic.js gameOf, for a state marked ztFed).
      const realGameOf = engine.gameOf;
      try {
        engine.gameOf = (st, ...a) => (st?.ztFed ? { ...realGameOf(st, ...a), part: { from: { kind: "start" }, to: { kind: "end" } } } : realGameOf(st, ...a));
        const fed = { ...JSON.parse(JSON.stringify(sState)), ztFed: true };
        const hubOf = { ...sheetOf, parts: new Set(["hub"]), sheet: false, live: true };
        const asLook = await homeList(sheetGame, fed, w.seat, () => ALL, hubOf);
        check(asLook.list.hub !== undefined && asLook.readsLive, `a look's making makes that hub's part, which reads the live feed (made ${asLook.list.hub !== undefined}, reads live ${asLook.readsLive})`);
        const asWarm = await homeList(sheetGame, fed, w.seat, () => ALL, { ...hubOf, leaveLive: true });
        check(asWarm.list.hub === undefined && !asWarm.readsLive && asWarm.kept, `the warm-up's leaves it out, and the card is kept (made ${asWarm.list.hub !== undefined}, reads live ${asWarm.readsLive})`);
        const between = await homeList(sheetGame, fed, w.seat, () => ALL, { ...hubOf, live: false, leaveLive: true });
        check(between.list.hub !== undefined, "with none being played, the warm-up's makes it");
      } finally {
        engine.gameOf = realGameOf;
      }

      // Finding 3: a request that joined a making whose card it can't check (the versions' read fails) makes the card again, rather than
      // failing the screen: here it finds the card the making kept.
      await pool.query("DELETE FROM game_cards WHERE league_id = $1", [shared]);
      const realQuery = pool.query;
      let failVersions = false;
      pool.query = function (text, ...a) {
        if (failVersions && typeof text === "string" && text.includes("WITH ORDINALITY AS k(league_id, season_id, i)")) {
          failVersions = false;
          return Promise.reject(new Error("zt: the versions can't be read"));
        }
        return realQuery.call(this, text, ...a);
      };
      try {
        stamps = 0;
        counting(300);
        const making = inRequest(() => homeCards(sWant()));
        await until(() => makingNow() > 0);
        failVersions = true;
        const joiner = await inRequest(() => homeCards(sWant())).then(
          (m) => m.get(pairS),
          (e) => e
        );
        await making;
        check(!!joiner && !(joiner instanceof Error) && !failVersions && stamps === 1, `a joined card whose versions can't be read is looked for again, not a failed screen (${joiner instanceof Error ? "failed" : joiner ? "served" : "none"}, ${stamps} makings)`);
      } finally {
        pool.query = realQuery;
        failVersions = false;
      }

      // Finding 4: the routes outside apiRoute are counted as requests too (the session's read on every page load, sign-in's), so the
      // warm-up waits for them.
      try {
        const { GET } = jiti("../../src/app/api/auth/[...all]/route.ts");
        const looks = globalThis.__gysLooks;
        const was = looks.inFlight;
        const answering = GET(new Request("http://localhost:3000/api/auth/get-session"));
        const during = looks.inFlight;
        await answering;
        check(during === was + 1 && looks.inFlight === was, `the session's read is counted while it's answered (${during - was} in flight, ${looks.inFlight - was} after)`);
      } catch (e) {
        check(false, `the session's read answers (${e.message.split("\n")[0]})`);
      }

      // Finding 5: the warm-up's making remembers nothing (its bundle's copy of the memory, which no look reads), and keeps the card.
      const warmMem = await copyOf("warmmem", "ztWarmMem");
      const memMade = await inBackground({ promoted: false, pausedMs: 0 }, () => warmCard(warmMem, w.seat, ALL, new Set()));
      const keptMem = (await pool.query("SELECT 1 FROM game_cards WHERE league_id = $1 AND seat = $2", [warmMem, w.seat])).rowCount;
      check(memMade === "kept" && keptMem === 1 && remembered(warmMem, w.seat).seat === 0, `the warm-up's making keeps the card and remembers nothing (${memMade}, ${keptMem} kept, ${remembered(warmMem, w.seat).seat} remembered)`);

      // Finding 6: a look making a seat's card at one mark (Home's, its own) doesn't make the warm-up skip that seat's card at another (the
      // season's): it waits for the look's making, then makes its own; at the same mark, the look's is the one.
      await pool.query("DELETE FROM game_cards WHERE league_id = $1", [shared]);
      stamps = 0;
      counting(300);
      const lookAll = inRequest(() => homeCards(sWant()));
      await until(() => makingNow() > 0);
      const otherMark = await inBackground({ promoted: false, pausedMs: 0 }, () => warmCard(shared, w.seat, 4, new Set(), Date.now()));
      await lookAll;
      check(otherMark === "kept" && stamps === 2, `a look making the seat at another mark: the warm-up makes its own after it (${otherMark}, ${stamps} makings)`);
      await pool.query("DELETE FROM game_cards WHERE league_id = $1", [shared]);
      stamps = 0;
      const lookSame = inRequest(() => homeCards(sWant()));
      await until(() => makingNow() > 0);
      const sameMark = await inBackground({ promoted: false, pausedMs: 0 }, () => warmCard(shared, w.seat, ALL, new Set(), Date.now()));
      await lookSame;
      check(sameMark === "busy" && stamps === 1, `at the same mark it takes the look's (${sameMark}, ${stamps} makings)`);

      // The second review of the rebuild fix. Finding 1: a look that kept the card since the warm-up read its list, with Home's part
      // alone (a person's first look after a release: Home's miss makes its own part), doesn't make the warm-up skip it: it's made again
      // with the parts it had (here the hub's). And a look's making that wasn't kept (its settle failed) doesn't either.
      const rowOf = async () =>
        (await pool.query("SELECT engine = $3 AS now, (list -> 'hub') IS NOT NULL AS hub FROM game_cards WHERE league_id = $1 AND seat = $2 AND mark = $4", [shared, w.seat, ENGINE, ALL])).rows[0];
      await pool.query("DELETE FROM game_cards WHERE league_id = $1", [shared]);
      await inRequest(() => hubCards(sWant()));
      check(!!(await rowOf())?.hub, "the hub's look keeps a card with its part");
      await pool.query("UPDATE game_cards SET engine = 'zt-before' WHERE league_id = $1", [shared]);
      stamps = 0;
      counting(0);
      const look3 = lookStarted();
      const warming3 = warmCards({ leagues: [shared] });
      await sleep(300);
      await inRequest(() => homeCards(sWant()));
      const homeOnlyRow = await rowOf();
      look3();
      const warmed3 = await warming3;
      const afterWarm = await rowOf();
      check(!!homeOnlyRow?.now && !homeOnlyRow.hub, `Home's look kept the card with its part alone (this engine ${!!homeOnlyRow?.now}, the hub's ${!!homeOnlyRow?.hub})`);
      check(
        warmed3.made === 1 && warmed3.fresh === 0 && !!afterWarm?.hub && stamps === 2,
        `the warm-up makes it again with the hub's part (${warmed3.made} made, ${warmed3.fresh} fresh, the hub's ${!!afterWarm?.hub}, ${stamps} makings)`
      );
      await pool.query("UPDATE game_cards SET engine = 'zt-before' WHERE league_id = $1", [shared]);
      const since3 = Date.now();
      standIn.settle = (id, ...a) => (id === shared ? Promise.reject(new Error("zt: a settle that fails (the warm-up's check)")) : settleLeague(id, ...a));
      try {
        await inRequest(() => homeCards(sWant()));
      } finally {
        standIn.settle = null;
      }
      const unkept = await inBackground({ promoted: false, pausedMs: 0 }, () => warmCard(shared, w.seat, ALL, new Set(["hub"]), since3));
      check(unkept === "kept" && !!(await rowOf())?.now, `a look's making that wasn't kept doesn't make the warm-up skip the card (${unkept})`);

      // Finding 2: a card merged with a kept part (keptParts) is checked by a request that joined its making at the merged card's next
      // moment, the earlier of the two, not the made part's alone. A card kept with the hub's part, its next moment an hour off.
      await pool.query("DELETE FROM game_cards WHERE league_id = $1", [shared]);
      await inRequest(() => hubCards(sWant()));
      await pool.query("UPDATE game_cards SET next_at = now() + interval '1 hour' WHERE league_id = $1", [shared]);
      const {
        rows: [kr],
      } = await pool.query(
        "SELECT mark, season_id, league_v::text AS league_v, season_v::text AS season_v, next_at, (list::jsonb - 'hub')::json AS list FROM game_cards WHERE league_id = $1 AND seat = $2 AND mark = $3",
        [shared, w.seat, ALL]
      );
      const farOff = Date.now() + 86_400_000;
      const madeOne = new Map([[pairS, { mark: kr.mark, list: kr.list, made: true, of: { league_v: kr.league_v, season_v: kr.season_v, season_id: kr.season_id, nextAt: farOff } }]]);
      await keptParts(
        [{ league_id: shared, seat: w.seat, mark: kr.mark, season_id: kr.season_id, league_v: kr.league_v, season_v: kr.season_v, next_at: new Date(farOff).toISOString(), final: false, list: JSON.stringify(kr.list), view: null }],
        madeOne
      );
      const merged = madeOne.get(pairS);
      const nextSaid = merged?.of?.nextAt === farOff ? "the made part's" : merged?.of?.nextAt === kr.next_at.getTime() ? "the merged one" : "another";
      check(merged?.list.hub !== undefined && nextSaid === "the merged one", `the merged card's next moment is what a joiner checks (the hub's merged ${merged?.list.hub !== undefined}, ${nextSaid})`);

      // Finding 3: Home's own making, of a game whose sheet reads a game being played while one is (the sheet left out), isn't caught
      // when this making's settle changed whether the seat counts games being played: no part that reads the game was made. On homeList,
      // the sheet game (ztSheet: its seat counts them) graded on the live feed (ztFed), the state before the settle a copy whose seat
      // doesn't count them (ztWasNot, through the stand-in's own liveAt).
      const gameOfReal = engine.gameOf;
      const liveAtReal = sheetReal.liveAt;
      try {
        sheetReal.liveAt = (st, ...a) => (st?.ztWasNot ? false : liveAtReal(st, ...a));
        engine.gameOf = (st, ...a) => (st?.ztFed ? { ...gameOfReal(st, ...a), part: { from: { kind: "start" }, to: { kind: "end" } } } : gameOfReal(st, ...a));
        const fedSheet = { ...JSON.parse(JSON.stringify(sState)), ztFed: true };
        const wasNot = { ...JSON.parse(JSON.stringify(sState)), ztWasNot: true };
        delete wasNot.ztSheet;
        // As cards.ts's liveAt answers (the stand-in above; this module's export reads back the first value it gave).
        const counts = (st) => (st?.ztSheet ? true : sheetReal.liveAt(st, w.seat, null));
        const flips = counts(wasNot) !== counts(fedSheet);
        standIn.sheets = 0;
        const flipped = await homeList(sheetGame, fedSheet, w.seat, () => ALL, { ...sheetOf, sheet: "home", live: true, was: wasNot });
        check(
          flips && flipped.list.sheetMove === undefined && standIn.sheets === 0 && flipped.kept,
          `Home's card whose sheet is left out is kept though the settle changed what counts (changed ${flips}, said ${flipped.list.sheetMove !== undefined}, kept ${flipped.kept})`
        );
      } finally {
        engine.gameOf = gameOfReal;
        sheetReal.liveAt = liveAtReal;
      }

      // Finding 4: a request whose own making fails whole makes nothing more after it: what it waited on another's making for (the hub's
      // part of a card Home's look is making) isn't made for a response that already failed.
      await pool.query("DELETE FROM game_cards WHERE league_id = ANY($1::uuid[])", [[shared, warmMem]]);
      stamps = 0;
      counting(300);
      const homeMaking = inRequest(() => homeCards(sWant()));
      await until(() => makingNow() > 0);
      standIn.states = (ids, ...a) => (ids.includes(warmMem) ? Promise.reject(new Error("zt: a making that fails whole (finding 4)")) : readStates(ids, ...a));
      const hubFails = await inRequest(() => hubCards([...sWant(), { leagueId: warmMem, seat: w.seat, markOf: () => ALL }])).then(
        () => "answered",
        (e) => e.message
      );
      standIn.states = null;
      await homeMaking;
      await sleep(600);
      await until(() => makingNow() === 0);
      check(/finding 4/.test(hubFails) && stamps === 1, `a request whose own making failed makes nothing it waited for after it (${/finding 4/.test(hubFails) ? "failed" : hubFails}, ${stamps} makings)`);

      // Finding 5: a season whose marks throw costs the warm-up that one alone: the person's others are made.
      const extra = `00000000-0000-4000-8000-${crypto.randomBytes(6).toString("hex")}`;
      await pool.query("INSERT INTO show_seasons (id, show_id, season_number) VALUES ($1, $2, 99)", [extra, w.show]);
      await pool.query("INSERT INTO season_marks (user_id, season_id, mark, engine, format, user_v, season_v, games) VALUES ($1, $2, 0, 'zt-before', 0, 0, 0, '')", [w.user, extra]);
      await pool.query("UPDATE season_marks SET engine = 'zt-before' WHERE user_id = $1", [w.user]);
      standIn.schedule = (ids, ...a) => (ids.includes(extra) ? Promise.reject(new Error("zt: a season whose schedule can't be read")) : readSchedules(ids, ...a));
      let marksWarmed;
      try {
        marksWarmed = await warmCards({ leagues: [shared] });
      } finally {
        standIn.schedule = null;
      }
      const theirs = (await pool.query("SELECT engine = $3 AS now FROM season_marks WHERE user_id = $1 AND season_id = $2", [w.user, w.season, ENGINE])).rows[0];
      check(marksWarmed.failed === 1 && !!theirs?.now, `a season whose marks throw costs the person's others nothing (${marksWarmed.failed} failed, the other season's made ${!!theirs?.now})`);

      // The third review of the rebuild fix, finding 1: the warm-up's making runs outside any request, where Next's after() throws. A draft
      // whose computer player is on the clock: its settle picks (committed), the turn passes to you, and you're told (push-targets.ts
      // notifyAfter sends at once there: the bell's row is the sender's own record), the game settled and its card kept.
      const draftState = S.defaultState();
      Object.assign(draftState.settings, { leagueTypeId: "classic-draft", teamSize: 2, activeSlots: 2, benchSlots: 1, setupComplete: true, showId: w.slug, wikiSeason: 1 });
      draftState.tribes = [{ id: "A", name: "A", color: "#f00" }];
      draftState.castaways = ["a1", "a2", "a3", "a4"].map((id) => ({ id, name: id, tribeId: "A", ownerIds: [], status: "active", exitEpisodeId: null }));
      draftState.players = [
        { id: w.seat, name: "zt cm", color: "#f00", active: true, disabled: false },
        { id: "ztbot", name: "zt bot", color: "#00f", active: true, disabled: false, automated: true },
      ];
      draftState.draftOrder = ["ztbot", w.seat];
      draftState.episodes = [];
      S.ensureNextEpisode(draftState);
      draftState.draftForceStarted = true;
      const draftGame = (
        await pool.query("INSERT INTO leagues (name, slug, join_code, state, created_by) VALUES ('zt cm draft', $1, $2, $3, $4) RETURNING id", [
          `${w.slug}-draft`,
          `ZTCM${w.tag}DR`.toUpperCase(),
          JSON.stringify(draftState),
          w.user,
        ])
      ).rows[0].id;
      await pool.query("INSERT INTO league_memberships (league_id, user_id, player_id, role) VALUES ($1, $2, $3, 'commissioner')", [draftGame, w.user, w.seat]);
      const told = async () => (await pool.query("SELECT 1 FROM notifications WHERE user_id = $1 AND type = 'draftTurn'", [w.user])).rowCount;
      const drafted = await inBackground({ promoted: false, pausedMs: 0 }, () => warmCard(draftGame, w.seat, ALL, new Set()));
      for (let i = 0; i < 100 && !(await told()); i++) await sleep(20);
      const picked = (await pool.query("SELECT (state->>'draftPicksMade')::int AS n FROM leagues WHERE id = $1", [draftGame])).rows[0]?.n ?? 0;
      const keptDraft = (await pool.query("SELECT 1 FROM game_cards WHERE league_id = $1 AND seat = $2", [draftGame, w.seat])).rowCount;
      check(picked >= 1 && (await told()) === 1 && keptDraft === 1 && drafted === "kept", `a draft whose turn moves in the warm-up's making tells the next drafter and keeps the card (game ${draftGame}: ${picked} picked, ${await told()} told, ${keptDraft} kept, ${drafted})`);

      // Finding 3: the warm-up's line counts the cards it kept apart from those it made: one whose settle failed is made, not kept.
      const stale = () => pool.query("UPDATE game_cards SET engine = 'zt-before' WHERE league_id = $1", [draftGame]);
      await stale();
      standIn.settle = (id, state) => (id === draftGame ? Promise.reject(new Error("zt: a settle that fails")) : settleLeague(id, state));
      let unsettledWarm;
      try {
        unsettledWarm = await warmCards({ leagues: [draftGame] });
      } finally {
        standIn.settle = null;
      }
      check(unsettledWarm.made === 1 && unsettledWarm.kept === 0, `the warm-up counts a card it made and didn't keep apart (${unsettledWarm.made} made, ${unsettledWarm.kept} kept)`);
      await stale();
      const settledWarm = await warmCards({ leagues: [draftGame] });
      check(settledWarm.made === 1 && settledWarm.kept === 1, `and one it kept as kept (${settledWarm.made} made, ${settledWarm.kept} kept)`);
    } catch (e) {
      check(false, `the shared makings' and the warm-up's checks answer (${e.message.split("\n")[0]})`);
    } finally {
      standIn.stamp = null;
      standIn.states = null;
    }
  } finally {
    G.isCatchingUp = caughtUp;
    hubStanding.movesOf = movesOfHub;
    leagueRead.settleLeague = settleLeague;
    airTimes.stampAirTimes = stampAirTimes;
    statesModule.leagueStates = readStates;
    scheduleModule.seasonSchedules = readSchedules;
    answerPoints.keepsAnswers = sheetReal.keeps;
    seasonGamesModule.liveAt = sheetReal.liveAt;
    answersModule.homeSheetOf = sheetReal.said;
    engine.StatsLogic.on = sheetReal.stats;
    db.withLeagueLock = withLeagueLock;
    R.isCatchingUp = catchingUp;
    Object.assign(G, { playsOwnPace: ghost.plays, lateWindow: ghost.window, lateCopy: ghost.copy });
    await down(pool);
  }
  return failures;
}

/** The connection the checks used, closed (a test's process ends only then). */
const close = () => jiti("../../src/lib/server/db.ts").pool.end();

module.exports = { up, down, checkMisses, close };

if (require.main === module) {
  (async () => {
    const { pool } = jiti("../../src/lib/server/db.ts");
    if (process.argv[2] === "down") {
      await down(pool);
      console.log("[cards-misses] removed");
    } else {
      const failures = await checkMisses((line) => console.log(`[cards-misses] ${line}`));
      console.log(`[cards-misses] ${failures.length ? `${failures.length} failed` : "all passed"}`);
      process.exitCode = failures.length ? 1 : 0;
    }
    await close();
  })().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
