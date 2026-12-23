// Dev-only world for the game-type plan (docs/PLAN-game-types.md, "The coverage plan"): a witness game at a lifecycle state, on the
// real routes, with real pictures, so game-types-shots.js can shoot every view a game appears in. Lane 1's witnesses are the couch's
// three real-shaped games on new-fixture.js's zt_nd couch (ZT Survivor 51, 13 episodes): W1 Lineup League (Weekly Lineup), W2 Pool
// Party (Survival Pool), W3 Couch Cup (Outlast); lane 2 adds W4 Rivals (head to head, five with a computer player: a bye, playoffs;
// every state but the draft); lane 3 adds W5 Best Ball Bash (an auction, best 2 of 3, waivers; every state but the draft; `bestBall: false` leaves it out, as check-moves-run's three due moves need). alex, riley, jordan and sam play all three (alex runs them); sam watches two episodes
// behind; casey is on the couch and plays none of it (a watcher). Each state is the same couch at a different point in its life:
//   before    results through Ep 5, but every game starts at Ep 6 (its span's start): joined, nothing counted yet
//   draft     Couch Cup and Lineup League not drafted yet, Couch Cup's snake draft on with alex up (draft-fixture.js's zt_dr couch,
//             --live=6: its own people, alex, riley, jordan, sam, dressed with the same made-up faces), Pool Party beside them
//   mid       results through Ep 5, Ep 6 in three days (new-fixture's default); `--through=N` stops it after Ep N instead (2 to 11)
//   final     results through Ep 12 of 13: the finale next
//   end       results through Ep 13: the winner crowned, everyone but sam revealed it
//   archived  the end, every game archived (settings.archivedAt)
// --pairwise (lane 2, its tier-3 witnesses, shot on the page and Tonight at mid-season): W15 Weeks Won (a lineup won by episodes won;
// objectives' card needs moments the fixture's picks don't score: a gap, BACKLOG) and W20 Tribe Lineup (Lineup League's lineup with a slot a tribe, a captain counted ×2, double
// points on Ep 6 and two couch teams); lane 3 adds W14 Race to 50 (a race with a bounty), W14b Secret Roles (one Traitor, the top
// scorer's twist), W17 Guillotine (the bottom seat cut every two episodes) and W18 The Market (an auction that trades, ranked by
// worth); lane 4 adds W16 Together (co-op: the couch's 3 lives against "Who goes home?", nobody right in Ep 3 and Ep 9). Off by
// default, so the other frames keep the witnesses they were taken with.
// --pools (lane 4, its tier-2 witnesses; off by default so other lanes' frames and check-moves-run's three due moves keep theirs): W6
// Pick Two (Weekly Picks, two a night, the first and the finale double) and W7 Nine Lives (a pool on 3 lives, a mulligan, a buyback,
// a second pick), every state but the draft; picks written by hand (handPicks).
// --bets (lane 5, BACKLOG 607): W1 carries side bets as a game made before they were dropped holds them (two settled on Ep 4, one
// open on the next episode), for the history they leave (check-side-bets.js); off by default so W1's totals stay as other frames have them.
// --predict (lane 5, its tier-2 witnesses and W13; off by default so other frames keep theirs): W8 Called It (the Prediction sheet,
// immunity only-right, "Who will most of us say goes home?"), W9 Long Game (Season predictions and the boot order, asked once),
// W10 Weekly Calls, W11 Bingo Night (Weekly Bingo), W12 Bank Night (the Betting pool: a bank, bonus bets, split bets, a ticket,
// a pot that rolls over) and W13 Sure Thing (Confidence picks); every state but the draft (predictGames).
// --goals (lane 7 part 13; off by default): the survival pool's two options no world had: W19 Weekly Goals (three picks a night, a point
// for each of the card's five moments they hit, the most episodes won) and W21 Duel Picks (one pick who stays, head to head).
// --short (lane 7 part 5; mid only): W4, W5, W6, W8, W10, W12, W13, W15, W16, W18, W20 and W19 end with Ep 5's results (a short game), and
// W17r's last stage does (lane 8 part 3), so Ep 6's watch along reads them over: the end cells of a game that ends before the season does.
// --real: Survivor 51 as it happened (its cast, exits, finalists and winner) from the Tonight round's local snapshot (realSeason).
// --rules (lane 8 part 1, with --pairwise --pools): the reveal's rule witnesses, on the real season's own votes and tribes
// (.ui-atlas/tonight-round/real-votes.json, local only: who voted for whom, each episode's tribes): W14 runs to 85 so the race lasts to
// the finale, its bounties read those votes; W14b's top scorer plays Double points on Ep 5, 6, 12 and 13; W15 starts two of its three, so a
// bench lasts to the end; W17 cuts every four (Ep 12's is the last); W20's seats each hold a tribe; W19 Weekly Goals (the objectives base: five goals an
// episode, three picks, most episodes won) and W22 One From Each (an Outlast that takes at least one from each starting tribe).
// --eve (lane 7 part 14, with --pools): what the finale's eve and the end had no witness for: W1 Lineup League starts two of its people
// every episode, alex's best left on the bench in Ep 12 and alex 2nd by less than that (their bench's pass, and a 2nd place it cost them at the end), and W7 Nine Lives
// has alex's one miss in Ep 12, so the mulligan is spent the night before the finale.
// --auction (lane 7 part 15; the draft state only): Auction League beside the other two, its bidding open with riley's sheet in
// (draft-fixture.js `auction`), so Home and the Games row show a budget still to spend (check-auction.js plays
// the rest of it through the app).
// --trivia (lane 7 part 17; every state but the draft): W24 Quiz Night, Start a game's Trivia (a round before each episode about the one
// before it), its questions written from the season's results. --captainless: alex's captain in W20 has gone home, none named since.
// --lines (lane 7 part 15; every state but the draft): W23 Over or Under, Start a game's one season question ("Idols played this
// season: over or under 6.5?"), alex and sam over, riley and jordan under, on the season's own moments.
// --people=12 (lane 7 part 18): every game's four seats made that many (more-people.js), for each view's look with twelve.
// --people=1 (lane 7 part 19): alex alone in every game one person can play, the games that need two taken away.
// --twist (lane 7 part 19, with --pairwise): W14b's next twist still to choose, whoever scored most to choose it (the up line says who).
// --through=7: the state's shape with results through another episode (a night whose votes research is sure of, for the bounty).
// --held: alex one episode short of the latest results (the bell, the push and Home must say only "Episode N results are ready").
// Real pictures (the user, 2026-12-19): real-pictures.js's made-up profile pictures, first names, the couch's league art and the
// show's art (new-fixture's cast already wears the mock's real photos; --art dresses the show in the real Survivor's art). Local
// database, zt rows only; never committed.
//
//   node scripts/dev-test/game-types-world.js up --state=mid [--held] [--out=.ui-atlas/game-types/world.json]
//   node scripts/dev-test/game-types-world.js down
//   const w = require("./game-types-world"); const info = await w.up(pool, { state: "final" }); ... await w.down(pool);
//
//   BASE=http://localhost:3027 node scripts/dev-test/game-types-world.js notices
//   BASE=http://localhost:3027 node scripts/dev-test/game-types-world.js moves [--call=Linnea]
//
// `moves` (lane 3 part 2): alex's sooner moves done through the app (a claim in each waiver week alex owes a replacement in), then
// alex's "Who wins?" in Couch Cup through the answers route when it's open (the final state: Lewis, Linnea, Maggie, Mike, Ori or
// Sharonda), so the glance views show the call as the move (no --call) or as a mark (--call). The end and archived states carry the
// call already: alex said Linnea, riley Sharonda (who won).
//
//   BASE=http://localhost:3027 node scripts/dev-test/game-types-world.js settle [--who=alex]
//   node scripts/dev-test/game-types-world.js only --w=W17,W16,W20      (only --w=all puts every game back)
// `only` (lane 7 part 13): just those witnesses on the couch's screens, as a real person has 3 to 5 games (Home's plate names three at
// most, so a world of 20 can't show the rest there): the others are archived with a mark of ours, and `--w=all` lifts it. A stage
// goes with its game (W17r). Not for the archived state. game-types-shots.js --groups does it a group at a time.
//
// `settle` (lane 7 part 3): every move Home lists for that person made through the app's routes (a pool's pick, a lineup as last
// episode's, a claim where a replacement is owed, each open question answered with its first choice), so Home shows the set plate
// with nothing due. What a route refuses is said and left due.
//
//   BASE=http://localhost:3027 node scripts/dev-test/game-types-world.js waivers      (after settle: alex's claims are in)
//   BASE=http://localhost:3027 node scripts/dev-test/game-types-world.js draft --picks=3      (the draft state; `all` finishes it)
// `waivers` (lane 7 part 14): the bell's waiver lines by the app's own writers: the reminder six hours before (waiver-pushes.js, for whoever
// owes a replacement and has no claim in), then each open week run by alex through the app ("You got Ori"). `draft`: the next picks of Couch
// Cup's draft through the app, each by whoever is up (the best free by the cast's order), so the next one hears it's their turn; `all` ends
// it and locks everyone's blind picks in Lineup League too, so both say they're drafted.
//
// `notices` (lane 2, l2-shape.md A6): the bell's real lines, written by the app's own writer. Each zt player who has seen the latest
// results is put one episode back and reveals it again through the reveal route (POST /api/seasons/<id>/reveal), so the finale's
// "Finale next in Lineup League" (the final state) and the end's "You won Lineup League" (the end state) land in their bell as they
// would. Needs the world up and the app at BASE; zt people only.
// Writes { state, held, couchId, seasonId, leagues: { W1, W2, W3 }, users, people: { you, watcher, behind }, urls } to --out for the
// shots. Sign in as zt_nd_<who> (zt_dr_<who> in the draft state), password zt-pass-12345. One check at a time on the zt_nd couch.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const Ways = require("./game-ways");
const nf = require("./new-fixture");
const S = require("../../src/lib/game/state-logic.js");
const rp = require("./real-pictures");

const DB = process.env.AUTH_DATABASE_URL || "";
const STATES = ["before", "draft", "mid", "final", "end", "archived"];
const THROUGH = { before: 5, draft: 5, mid: 5, final: 12, end: 13, archived: 13 };
/** The witnesses by their slug on the zt_nd couch. */
// `--short`'s witnesses: the pools', the question games' and the team games' whose end the watch along reads (lane 7 part 5).
const SHORT = ["W4", "W5", "W6", "W8", "W10", "W12", "W13", "W15", "W16", "W18", "W20", "W19"];
const WITNESS = { W19: "zt-nd-goals", W23: "zt-nd-line", W24: "zt-nd-trivia", W21: "zt-nd-duels", W6: "zt-nd-picks", W7: "zt-nd-lives", W1: "zt-nd-lineup", W2: "zt-nd-pool", W3: "zt-nd-outlast", W4: "zt-nd-h2h", W5: "zt-nd-bestball", W14: "zt-nd-race", W14b: "zt-nd-roles", W15: "zt-nd-weeks", W17: "zt-nd-guillotine", W18: "zt-nd-market", W20: "zt-nd-tribes", W17r: "zt-nd-stages", W17r1: "zt-nd-stage-cut", W17r2: "zt-nd-stage-redraft", W16: "zt-nd-together", W8: "zt-nd-sheet", W9: "zt-nd-season", W10: "zt-nd-calls", W11: "zt-nd-bingo", W12: "zt-nd-bank", W13: "zt-nd-confidence" };

async function setState(pool, id, edit) {
  const { rows } = await pool.query("SELECT state, settings FROM leagues WHERE id = $1", [id]);
  const state = rows[0].state;
  edit(state);
  await pool.query("UPDATE leagues SET state = $2, updated_at = now() WHERE id = $1", [id, JSON.stringify(state)]);
}

/** Each game's waiver week on the season's clock, as every app write leaves it (db.ts stamps the air times, WaiverLogic.refresh): the
 *  fixture writes its states directly, so a week's stored claim time was its opening plus a day, where the app's says the day before
 *  the next episode (lane 2 part 3: the Games row and the waivers page disagreed). Only the stored week's times change. */
async function stampWaiverClocks(pool, ids) {
  const Air = require("../../src/lib/game/air-schedule.js");
  for (const id of ids) {
    const { rows } = await pool.query(
      `SELECT l.state, to_char(ss.premiere_date, 'YYYY-MM-DD') AS premiere_date, to_char(ss.air_time, 'HH24:MI') AS air_time, ss.air_tz, sad.air_dates
         FROM leagues l JOIN shows s ON s.slug = l.state->'settings'->>'showId'
         JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.state->'settings'->>'wikiSeason'
         LEFT JOIN season_air_dates sad ON sad.season_id = ss.id WHERE l.id = $1`,
      [id]
    );
    if (!rows.length) continue;
    const r = rows[0];
    const state = S.migrateLeagueState(r.state);
    if (!S.WaiverLogic.supported(state) || !S.WaiverLogic.current(state)) continue;
    const season = { premiereDate: r.premiere_date, airTime: r.air_time, airTz: r.air_tz };
    const stamped = structuredClone(state);
    for (const ep of stamped.episodes) {
      const at = Air.episodeAirTime(season, ep.number, r.air_dates || {});
      if (at) ep.airsAt = at.toISOString();
    }
    S.WaiverLogic.refresh(stamped);
    const was = S.WaiverLogic.current(state);
    const now = S.WaiverLogic.current(stamped);
    await setState(pool, id, (s) => {
      const p = S.WaiverLogic.current(s);
      if (!p || p.id !== was.id) return;
      if (p.phase === "open") p.processAt = now.processAt;
      p.closesAt = now.closesAt;
    });
  }
}

/** An auction settled by the engine before the season (W5 and W18): everyone in, nobody on a team, the spec set, then sealed sheets
 *  (AuctionLogic.settle: ownership, the draft's log with each price, state.auction) from a pre-season favourite order (how many of
 *  W1's blind drafts took them) dealt so each seat chases its own, each seat spreading its $100 its own way (a big spender, an even
 *  one, a saver and one in between), so prices differ and value for money tells. Dealt from the last seat, so alex's three hold
 *  the one who goes home latest by mid-season (Carter, Ep 5). Settled the day before the premiere. */
function settleAuction(s, spec, tag) {
  const each = spec.get.each;
  const fav = new Map(s.castaways.map((c) => [c.id, s.players.filter((p) => S.originalDraftPicks(s, p.id).some((x) => x.id === c.id)).length]));
  const statuses = new Map(s.castaways.map((c) => [c.id, { status: c.status, placementOrder: c.placementOrder }]));
  for (const c of s.castaways) Object.assign(c, { ownerIds: [], status: "active" });
  // No lineups: the copy's were Lineup League's simulated ones (Tonight's card read Eric "+1 bench" off them, someone else's).
  for (const ep of s.episodes) for (const k of ["lineups", "lineupsLocked", "captains"]) delete ep[k];
  s.draftPicksMade = 0;
  s.draftLog = [];
  if (s.midSeason) s.midSeason.log = [];
  const problems = S.setGame(s, spec, {});
  if (problems.length) throw new Error(`${tag}: ${JSON.stringify(problems)}`);
  const order = [...s.castaways].sort((a, b) => fav.get(b.id) - fav.get(a.id) || a.name.localeCompare(b.name)).map((c) => c.id);
  const seats = s.players.map((p) => p.id).reverse();
  const mine = Object.fromEntries(seats.map((id) => [id, []]));
  order.slice(0, seats.length * each).forEach((cid, i) => mine[seats[Math.floor(i / seats.length) % 2 ? seats.length - 1 - (i % seats.length) : i % seats.length]].push(cid));
  const SPLITS = [[58, 26, 12], [38, 34, 24], [27, 13, 4], [46, 30, 16]];
  const bids = Object.fromEntries(seats.map((id, j) => [id, mine[id].map((cid, k) => ({ castawayId: cid, bid: SPLITS[j % SPLITS.length][k] ?? 1 }))]));
  if (!S.AuctionLogic.settle(s, bids, `zt-${tag.toLowerCase()}-auction`)) throw new Error(`${tag}'s auction didn't settle`);
  for (const c of s.castaways) Object.assign(c, statuses.get(c.id));
  const at = new Date(Date.parse(s.episodes.find((e) => e.number === 1)?.airsAt ?? new Date().toISOString()) - 864e5).toISOString();
  s.draftLog.forEach((e) => (e.at = at));
  s.auction.at = at;
}

/** W17r (lane 3 part 4): a game in stages, made as the engine lab makes one (engine-lab.ts makeStages): the game's own league, its
 *  spec the stages and the overall by points, and a league a stage tied to it (leagues.stage_of, stage_key) under the same seats.
 *  The first stage (W17r1) a guillotine over Ep 1 to 4 (the bottom seat cut after Ep 2 and Ep 4); the second (W17r2) "New draft"
 *  from Ep 5. Each stage is a snake draft of three each (one team each) with its own draft log, made the day before its first
 *  episode aired from who was still in, the first two picks started every episode: the first stage's picks by a pre-season
 *  favourite order (how many of Lineup League's blind drafts took them), the second's by points through Ep 4, in the first's order
 *  turned round. The server reads the game's table from its stages (answer-points.ts stageWalk). Results through Ep 5 or later
 *  (every state the pairwise witnesses are made in but the draft). `from` (lane 8 part 3): the game's first episode (6 before the start: the
 *  second stage, from Ep 10, isn't drafted yet); `to`: its last (a short game). */
async function redraftStages(pool, through, { from: start = 1, to: end = null } = {}) {
  const lineup = S.migrateLeagueState((await pool.query("SELECT state FROM leagues WHERE slug = 'zt-nd-lineup'")).rows[0].state);
  const g = S.gameOf(lineup);
  const draft = { get: { by: "draft", each: 3, order: "snake", own: "exclusive" }, count: { start: 2 }, extras: {} };
  const STAGES = [
    { id: "cut", name: "Guillotine", from: start, to: start + 3, game: { ...g, ...draft, rank: { by: "standing", cut: [{ at: { every: 2 } }] }, span: { from: start, to: start + 3 } } },
    { id: "redraft", name: "New draft", from: start + 4, to: end, game: { ...g, ...draft, span: { from: start + 4, ...(end ? { to: end } : {}) } } },
  ];
  const spec = { stages: STAGES.map(({ id, name, game }) => ({ id, name, game })), overall: { by: "points" } };
  const people = ["alex", "riley", "jordan", "sam"];
  const [W17r] = await nf.moreGames(pool, [{ slug: "zt-nd-stages", name: "Cut & Redraft", type: "pickem", players: people, commissioner: "alex" }]);
  await setState(pool, W17r, (s) => {
    const problems = S.setGame(s, spec, {});
    if (problems.length) throw new Error(`W17r: ${JSON.stringify(problems)}`);
  });
  const ids = await nf.moreGames(pool, STAGES.map((st) => ({ slug: `zt-nd-stage-${st.id}`, name: `Cut & Redraft · ${st.name}`, type: "active-roster", players: people, commissioner: "alex" })));
  for (const [i, st] of STAGES.entries()) {
    await setState(pool, ids[i], (s) => {
      const fav = new Map(s.castaways.map((c) => [c.id, s.players.filter((p) => S.originalDraftPicks(s, p.id).some((x) => x.id === c.id)).length]));
      const problems = S.setGame(s, st.game, {});
      if (problems.length) throw new Error(`W17r's ${st.name}: ${JSON.stringify(problems)}`);
      // A stage's own league says it is one (makeStages), and the game's league is its parent.
      s.settings.stageOf = W17r;
      // Its draft: everyone's team let go, then a snake draft of three each from who was still in, logged as DraftLogic.pick logs
      // one (state.draftLog), the first two picks still in started each episode of the stage.
      const epOf = new Map(s.episodes.map((e) => [e.id, e.number]));
      const outAt = (c) => (c.status === "eliminated" ? (epOf.get(c.exitEpisodeId) ?? null) : null);
      const inAt = (c, n) => outAt(c) == null || outAt(c) >= n;
      const rank = st.from === start ? fav : S.PriceLogic.points(s, st.from - 1);
      for (const c of s.castaways) {
        c.ownerIds = [];
        for (const k of ["formerOwnerId", "acquiredVia", "replenishClaimed"]) delete c[k];
      }
      s.midSeason = { ...(s.midSeason || {}), log: [] };
      if (st.from > through + 1) {
        // Not drafted yet: its stage hasn't come.
        s.draftLog = [];
        s.draftPicksMade = 0;
        for (const ep of s.episodes) ep.lineups = {};
        return;
      }
      const free = s.castaways.filter((c) => inAt(c, st.from)).sort((a, b) => (rank.get(b.id) ?? 0) - (rank.get(a.id) ?? 0) || a.name.localeCompare(b.name));
      const order = s.players.map((p) => p.id);
      if (i % 2) order.reverse();
      s.draftOrder = order;
      const first = s.episodes.find((e) => e.number === st.from);
      const at = new Date(Date.parse(first?.airsAt ?? new Date().toISOString()) - 864e5).toISOString();
      s.draftLog = [];
      const team = Object.fromEntries(order.map((pid) => [pid, []]));
      for (let r = 0; r < 3; r++)
        for (const pid of r % 2 ? [...order].reverse() : order) {
          const c = free.shift();
          if (!c) continue;
          c.ownerIds = [pid];
          team[pid].push(c);
          s.draftLog.push({ n: s.draftLog.length + 1, playerId: pid, castawayId: c.id, at });
        }
      s.draftPicksMade = s.draftLog.length;
      for (const ep of s.episodes)
        if (ep.number >= st.from && (st.to == null || ep.number <= st.to))
          ep.lineups = Object.fromEntries(order.map((pid) => [pid, team[pid].filter((c) => inAt(c, ep.number)).slice(0, 2).map((c) => c.id)]));
    });
    await pool.query("UPDATE leagues SET stage_of = $2, stage_key = $3 WHERE id = $1", [ids[i], W17r, st.id]);
  }
  return { W17r, W17r1: ids[0], W17r2: ids[1] };
}

/** Lane 4's pools (`--pools`): each seat's pick an episode written by hand, so a season tells: `wrong` the episodes a seat picks the
 *  castaway who goes home that night (the fixture's cast leaves in order, cast[i] in Ep i+1), every other episode the castaway with the
 *  latest exit still in that the seat hasn't picked yet (a repeat only once everyone still in is used). `more` picks that many more a
 *  night the same way (Weekly Picks' two), `second` a second pick (a pool's), wrong on the seat's `wrongSecond` episodes. The episode
 *  after the latest results gets picks from `ahead` (sealed until it locks; alex's is left to make). */
function handPicks(s, through, plan, { more = 0, second = false, ahead = [], scored = false } = {}) {
  const epOf = new Map(s.episodes.map((e) => [e.id, e.number]));
  const exit = (c) => (c.status === "eliminated" ? (epOf.get(c.exitEpisodeId) ?? 99) : 99);
  const cast = [...s.castaways].sort((a, b) => exit(a) - exit(b) || (a.placementOrder ?? 0) - (b.placementOrder ?? 0) || a.name.localeCompare(b.name));
  for (const ep of s.episodes) delete ep.picks;
  // `scored` (W6, a picks game scored by moments): each person leans to who scored that night, each from a different place in the
  // list, so the four don't hold the same two and the race isn't flat.
  const pts = (id, n) => (s.episodes.find((e) => e.number === n)?.scoringEvents ?? []).filter((e) => e.castawayId === id).length;
  for (const [k, [who, p]] of Object.entries(plan).entries()) {
    const pid = s.players.find((x) => x.name.toLowerCase() === who)?.id;
    if (!pid) continue;
    const used = new Set();
    const best = (n, not) => {
      // The finale sends everyone home (the winner too, by placementOrder), so its picks come from who's in it, the winner first.
      let live = cast.filter((c) => exit(c) > n && !not.includes(c.id)).reverse();
      if (!live.length) live = cast.filter((c) => exit(c) === n && !not.includes(c.id)).reverse();
      if (scored) {
        live = [...live].sort((a, b) => pts(b.id, n) - pts(a.id, n));
        live = [...live.slice(k % 3), ...live.slice(0, k % 3)];
      }
      const c = live.find((x) => !used.has(x.id)) ?? live[0];
      if (c) used.add(c.id);
      return c?.id;
    };
    const goes = (n) => cast.find((c) => exit(c) === n)?.id;
    for (const ep of [...s.episodes].sort((a, b) => a.number - b.number)) {
      const n = ep.number;
      if (n > through + 1 || (n === through + 1 && !ahead.includes(who))) continue;
      const first = (p.wrong ?? []).includes(n) && n <= through ? goes(n) : best(n, []);
      if (!first) continue;
      const pick = { playerId: pid, castawayId: first };
      const extra = [];
      for (let k = 0; k < more; k++) extra.push(best(n, [first, ...extra]));
      if (extra.filter(Boolean).length) pick.more = extra.filter(Boolean);
      if (second) pick.second = (p.wrongSecond ?? []).includes(n) && n <= through ? (goes(n) === first ? best(n, [first]) : goes(n)) : best(n, [first]);
      (ep.picks = ep.picks || []).push(pick);
    }
  }
}

/** The season's scored moments as another game (`L`, Lineup League) holds them, into a picks game's state, by castaway name. */
function seasonsMoments(s, L) {
  const idOf = new Map(s.castaways.map((c) => [c.name, c.id]));
  const nameOf = new Map(L.castaways.map((c) => [c.id, c.name]));
  for (const ep of s.episodes) {
    const from = L.episodes.find((e) => e.number === ep.number);
    if (from?.scoringEvents?.length) ep.scoringEvents = from.scoringEvents.map((e) => ({ ...e, castawayId: idOf.get(nameOf.get(e.castawayId)) })).filter((e) => e.castawayId);
  }
}

/** Lane 5's witnesses (`--predict`): W8 to W12 and, with them, W13 (pairwise), each a Start a game base on the zt_nd couch. Every
 *  question game's answers are written as the answers route stores them (game_answers), each checked first by the engine's own
 *  answerProblem (one it refuses is left out and said): alex mostly right, riley about half, jordan seldom, sam in between; the
 *  episode after the latest results answered by riley and sam only (sealed until it airs; alex's due). W10's calls and W11's
 *  cards go through the server's own writers (calls.ts callEpisode, bingo.ts episodeBingo and tickBingo) at a clock set to just
 *  before (calls) or during (cards) each episode's airing, so the server checks them as it would have then. */
const PREDICT = { W8: "zt-nd-sheet", W9: "zt-nd-season", W10: "zt-nd-calls", W11: "zt-nd-bingo", W12: "zt-nd-bank", W13: "zt-nd-confidence" };
const HOW = { alex: 0.8, riley: 0.5, jordan: 0.2, sam: 0.4 };
async function predictGames(pool, made, leagues, through, ended, real = false) {
  const G = require("../../src/lib/game/game-spec");
  const raw = require("../../src/lib/game/start-gallery/bases.json");
  const bases = Array.isArray(raw) ? raw : raw.bases || Object.values(raw);
  const base = (id) => JSON.parse(JSON.stringify(bases.find((b) => b.id === id).spec));
  const book = await require("../../db/rulebooks.js").seasonRulebook(pool, made.seasonId);
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
  const ctx = jiti("../../src/lib/game/question-choices.ts").contextOf({ blocks: book.blocks, aliases: book.aliases ?? null });
  const people = ["alex", "riley", "jordan", "sam"];
  const ids = await nf.moreGames(pool, [
    { slug: PREDICT.W8, name: "Called It", type: "pickem", players: people, commissioner: "alex" },
    { slug: PREDICT.W9, name: "Long Game", type: "pickem", players: people, commissioner: "alex" },
    { slug: PREDICT.W10, name: "Weekly Calls", type: "pickem", players: people, commissioner: "alex" },
    { slug: PREDICT.W11, name: "Bingo Night", type: "pickem", players: people, commissioner: "alex" },
    { slug: PREDICT.W12, name: "Bank Night", type: "pickem", players: people, commissioner: "alex" },
    { slug: PREDICT.W13, name: "Sure Thing", type: "pickem", players: people, commissioner: "alex" },
  ]);
  const [W8, W9, W10, W11, W12, W13] = ids;
  Object.assign(leagues, { W8, W9, W10, W11, W12, W13 });
  // W8: the Prediction sheet (who goes home, who wins immunity, an idol), immunity only-right (only the only one right scores), and
  // "Who will most of us say goes home?" (the majority of the boot answers).
  const sheet = base("sheet");
  const imm = sheet.ask.find((q) => q.id === "imm");
  if (imm) imm.share = "only";
  sheet.ask.push({ id: "herd", ask: "Who will most of us say goes home?", answer: "person", points: 1, asked: "each", settle: { by: "players", take: "majority", of: "boot" } });
  // W9: Season predictions (the winner, the final three) and the boot order, all asked once before the start.
  const season = base("seasonpred");
  season.ask.push(...base("bootorder").ask);
  // W12: the Betting pool (a bank of 500, 100 bonus bets an episode, split bets, a ticket), with Split the pot's question rolling over
  // when nobody's right.
  const bank = base("bank");
  bank.ask.push({ ...base("pot").ask[0], id: "pot", rollover: true });
  const SPECS = [
    [W8, "questions", sheet],
    [W9, "questions", season],
    [W10, "weekly-calls", { preset: "weekly-calls" }],
    [W11, "weekly-bingo", { preset: "weekly-bingo" }],
    [W12, "questions", bank],
    [W13, "questions", base("confidence")],
  ];
  const states = {};
  for (const [id, type, spec] of SPECS)
    await setState(pool, id, (s) => {
      for (const ep of s.episodes) delete ep.picks;
      S.updateSettings(s, "leagueTypeId", type);
      const problems = S.setGame(s, spec, { ctx });
      if (problems.length) throw new Error(`${Object.keys(leagues).find((k) => leagues[k] === id)}: ${JSON.stringify(problems)}`);
      states[id] = S.migrateLeagueState(JSON.parse(JSON.stringify(s)));
    });
  // On the real season, the games of questions hold its moments too (a questions build carries none, so "Who wins immunity?" and "Is an
  // idol found?" never settled, or settled against the show: lane 8 part 1), copied from Lineup League by castaway name.
  if (real) {
    const L = S.migrateLeagueState((await pool.query("SELECT state FROM leagues WHERE id = $1", [leagues.W1])).rows[0].state);
    const nameOf = new Map(L.castaways.map((c) => [c.id, c.name]));
    for (const id of [W8, W9, W12, W13])
      await setState(pool, id, (s) => {
        const idOf = new Map(s.castaways.map((c) => [c.name, c.id]));
        for (const ep of s.episodes) {
          const from = L.episodes.find((e) => e.number === ep.number);
          if (from?.scoringEvents?.length) ep.scoringEvents = from.scoringEvents.map((e) => ({ ...e, castawayId: idOf.get(nameOf.get(e.castawayId)) })).filter((e) => e.castawayId);
        }
        states[id] = S.migrateLeagueState(JSON.parse(JSON.stringify(s)));
      });
  }
  await rp.load(pool, made.couchId);
  // Answers, by the question's kind, right with each person's chance (seeded by name, episode and question, so a run repeats).
  const roll = (...k) => parseInt(require("crypto").createHash("sha1").update(k.join("|")).digest("hex").slice(0, 8), 16) / 0xffffffff;
  const out = [];
  for (const id of [W8, W9, W12, W13]) {
    const s = states[id];
    const epOf = new Map(s.episodes.map((e) => [e.id, e.number]));
    const exitOf = (c) => (c.status === "eliminated" ? (epOf.get(c.exitEpisodeId) ?? 99) : 99);
    const byExit = [...s.castaways].sort((a, b) => exitOf(a) - exitOf(b) || a.name.localeCompare(b.name));
    const goes = (n) => byExit.find((c) => exitOf(c) === n)?.id ?? null;
    const imm = (n) => (s.episodes.find((e) => e.number === n)?.scoringEvents ?? []).find((e) => e.type === "individualImmunity")?.castawayId ?? null;
    const happened = (n, m) => (s.episodes.find((e) => e.number === n)?.scoringEvents ?? []).some((e) => e.type === m);
    for (const q of S.AnswerLogic.questions(s)) {
      const once = q.asked === "once";
      for (const who of people) {
        const pid = s.players.find((p) => p.name.toLowerCase() === who)?.id;
        const last = once ? 0 : Math.min(through + (["riley", "sam"].includes(who) && !ended ? 1 : 0), 13);
        for (let n = once ? 0 : 1; n <= last; n++) {
          const right = roll(who, n, q.id) < HOW[who];
          // Who it offered then: the league as that person saw it before the episode (the runtime's GhostLogic view, as answers.ts).
          const faces = S.AnswerLogic.faces(S.GhostLogic.viewFor(s, pid, Math.max(0, n - 1)), q, { playerId: pid }).map((c) => c.id);
          const still = faces.filter((x) => once || exitOf(s.castaways.find((c) => c.id === x)) >= n);
          const wrong = (not) => still.filter((x) => x !== not)[Math.floor(roll(who, n, q.id, "w") * Math.max(1, still.length - 1))] ?? still[0];
          let answer = null;
          const truth = q.settle?.take === "out" ? goes(n) : q.id === "imm" ? imm(n) : null;
          if (q.answer === "person") {
            const pick = q.pick ?? 1;
            if (q.settle?.take === "winner") answer = right ? byExit.at(-1).id : byExit.at(-3).id;
            else if (q.settle?.take === "top") answer = (right ? byExit.slice(-pick) : byExit.slice(-pick - 2, -2)).map((c) => c.id);
            else if (q.settle?.by === "players") answer = roll(who, n, "herd") < 0.6 ? goes(n) ?? still[0] : wrong(goes(n));
            else answer = right && truth && still.includes(truth) ? truth : wrong(truth);
            if (pick > 1 && !Array.isArray(answer)) answer = [answer, ...still.filter((x) => x !== answer).slice(0, pick - 1)];
          } else if (q.answer === "yesNo") answer = (right ? happened(n, q.settle?.moment) : !happened(n, q.settle?.moment)) ? "yes" : "no";
          else if (q.answer === "order") answer = (right ? byExit : [...byExit].sort((a, b) => roll(who, a.id) - roll(who, b.id))).map((c) => c.id).filter((x) => faces.includes(x)).slice(0, q.pick ?? faces.length);
          else if (q.answer === "confidence") answer = [...still].sort((a, b) => (right && a === goes(n) ? -1 : right && b === goes(n) ? 1 : roll(who, n, a) - roll(who, n, b))).slice(0, q.pick ?? still.length);
          else if (q.answer === "ticket") answer = { legs: (G.ticketOf(q)?.of ?? []).slice(0, 2), stake: 20 };
          if (answer === null || answer === undefined) continue;
          // A stake on a bet (a wager): a split bet on two when it offers one (riley's and sam's), else one pick; 10 to 60 points.
          if (q.wager !== undefined && q.answer !== "ticket") {
            const split = G.splitBet ? G.splitBet(q) : null;
            const stake = 10 * (1 + Math.floor(roll(who, n, "stake") * 6));
            const each = split ? (split.step ?? 10) * 2 : 10;
            answer = split && ["riley", "sam"].includes(who) ? { answer: [answer, wrong(answer)], stake: Math.max(each, Math.ceil(stake / each) * each) } : { answer, stake };
            // sam behind (his mark two short) bets the episodes he hasn't caught up to from his bonus bets only, as the bet route holds
            // him (lane 5's choice 5): 20 a bet, inside the episode's 100.
            if (who === "sam" && n >= through && S.gameOf(s).score?.bank?.bonus) answer.stake = Math.min(answer.stake, each > 20 ? each : 20);
          }
          const problem = G.answerProblem(q, answer, new Set(faces), undefined);
          if (problem) {
            out.push(`${who}'s ${q.id} for Ep ${n} left out: ${problem}`);
            continue;
          }
          await pool.query(
            "INSERT INTO game_answers (league_id, player_id, question, episode, answer, answered_by, late, changes) VALUES ($1, $2, $3, $4, $5::jsonb, $6, 0, 0) ON CONFLICT DO NOTHING",
            [id, pid, q.id, n, JSON.stringify(answer), made.users[who]]
          );
        }
      }
    }
  }
  // W10 and W11 through the server's writers, at the episode's own time.
  const Air = require("../../src/lib/game/air-schedule.js");
  const { rows: sr } = await pool.query(
    `SELECT to_char(ss.premiere_date, 'YYYY-MM-DD') AS premiere_date, to_char(ss.air_time, 'HH24:MI') AS air_time, ss.air_tz, sad.air_dates
       FROM show_seasons ss LEFT JOIN season_air_dates sad ON sad.season_id = ss.id WHERE ss.id = $1`,
    [made.seasonId]
  );
  const airAt = (n) => Air.episodeAirTime({ premiereDate: sr[0].premiere_date, airTime: sr[0].air_time, airTz: sr[0].air_tz }, n, sr[0].air_dates || {});
  // (desk-bingo.ts first: bingo.ts and it import each other, and jiti's CommonJS reads bingo's FLAGGED_OUT before it's set otherwise.)
  jiti("../../src/lib/server/desk-bingo.ts");
  const Calls = jiti("../../src/lib/server/calls.ts");
  const Bingo = jiti("../../src/lib/server/bingo.ts");
  const user = (who) => ({ id: made.users[who], name: who[0].toUpperCase() + who.slice(1) });
  const s10 = states[W10];
  const epOf10 = new Map(s10.episodes.map((e) => [e.id, e.number]));
  const goneName = (n) => s10.castaways.find((c) => c.status === "eliminated" && epOf10.get(c.exitEpisodeId) === n)?.name ?? null;
  const momentOn = (n, m) => (s10.episodes.find((e) => e.number === n)?.scoringEvents ?? []).some((e) => e.type === m);
  for (let n = 1; n <= Math.min(through + 1, 13); n++) {
    const at = airAt(n);
    if (!at) continue;
    const before = new Date(at.getTime() - 3600e3);
    for (const who of people) {
      if (n === through + 1 && !["riley", "sam"].includes(who)) continue;
      try {
        const read = await Calls.episodeCalls(user(who), made.seasonId, made.couchId, n, before);
        const calls = {};
        for (const q of read.questions ?? []) {
          const right = roll(who, n, q.key) < HOW[who];
          if (q.kind === "cast") {
            const out = q.options.find((o) => o.label === goneName(n) || o.name === goneName(n));
            calls[q.key] = (right && out ? out : q.options[Math.floor(roll(who, n, q.key, "w") * q.options.length)]).key;
          } else {
            const yes = momentOn(n, q.moment ?? q.key.replace(/^m:/, ""));
            calls[q.key] = (right ? yes : !yes) ? "yes" : "no";
          }
        }
        if (Object.keys(calls).length) await Calls.callEpisode(user(who), made.seasonId, made.couchId, n, { calls }, before);
      } catch (e) {
        out.push(`${who}'s calls for Ep ${n}: ${e.message}`);
      }
    }
  }
  // Bingo: each person's card dealt as they open it twenty minutes in and ticked as they watch (sam two behind: his last two not yet).
  const s11 = states[W11];
  for (let n = 1; n <= through; n++) {
    const at = airAt(n);
    if (!at) continue;
    const during = new Date(at.getTime() + 20 * 60e3);
    const done = new Set((s11.episodes.find((e) => e.number === n)?.scoringEvents ?? []).map((e) => e.type));
    for (const who of people) {
      if (n > through - 2 && who === "sam") continue;
      try {
        const card = await Bingo.episodeBingo(user(who), made.seasonId, made.couchId, n, during);
        for (const [i, sq] of (card.squares ?? card.card?.squares ?? []).entries()) {
          const key = sq.key ?? "";
          // A moment's square when it happened (one in five missed); a bank's (new-fixture's season bank of eight: the honour
          // system, a tick is your say) as often as the person's eye for it.
          const seen = key.startsWith("m:") ? done.has(key.slice(2)) && roll(who, n, key) >= 0.2 : key.startsWith("b:") && roll(who, n, key) < 0.35 + HOW[who] * 0.4;
          if (!seen) continue;
          await Bingo.tickBingo(user(who), made.seasonId, made.couchId, n, { square: i, ticked: true }, new Date(during.getTime() + 15 * 60e3));
        }
        // On a bank's card only a called line counts (bingo.ts callBingo; it counts once two people's ticks agree on its squares):
        // BINGO called on every full line (the server refuses the rest).
        for (let line = 0; line < 8; line++)
          await Bingo.callBingo(user(who), made.seasonId, made.couchId, n, { call: line }, new Date(during.getTime() + 20 * 60e3)).catch(() => {});
      } catch (e) {
        out.push(`${who}'s card for Ep ${n}: ${e.message}`);
      }
    }
  }
  return out;
}

/** `--rules` (see the header): the reveal's rule witnesses, on the season's real votes and tribes where the snapshot has them. */
async function ruleWitnesses(pool, made, leagues, through, before = false) {
  const SNAP = path.join(".ui-atlas", "tonight-round", "real-votes.json");
  if (!fs.existsSync(SNAP)) throw new Error(`--rules needs ${SNAP}`);
  const snap = JSON.parse(fs.readFileSync(SNAP, "utf8"));
  const people = ["alex", "riley", "jordan", "sam"];
  await pool.query("UPDATE leagues SET name = 'Race to 85' WHERE id = $1", [leagues.W14]);
  // Who voted for whom, as research says it (vote-records.ts reads it for W14's bounty).
  const { rows: show } = await pool.query("SELECT show_id, season_number FROM show_seasons WHERE id = $1", [made.seasonId]);
  for (const [n, payload] of Object.entries(snap.votes))
    if (Number(n) <= through)
      await pool.query("INSERT INTO episode_research (show_id, season_number, episode_number, payload, provenance, source) VALUES ($1, $2, $3, $4::jsonb, '{}'::jsonb, 'combined')", [show[0].show_id, show[0].season_number, Number(n), JSON.stringify(payload)]);
  // The top scorer's Double points on three nights, filed as the server files a choice (twists.ts).
  let who = null;
  await setState(pool, leagues.W14b, (s) => (who = s.players.find((p) => p.name.toLowerCase() === "jordan").id));
  for (const n of [5, 6, 12, 13]) await pool.query("INSERT INTO twist_choices (league_id, episode, player_id, twist, filed, how) VALUES ($1, $2, $3, 'double', true, 'chosen') ON CONFLICT (league_id, episode) DO NOTHING", [leagues.W14b, n, who]);
  // The real tribes, an episode at a time (the swap in Ep 4).
  const tribed = (s) => {
    s.tribes = snap.tribes.map((t, i) => ({ id: `zt_t${i}`, name: t.name, color: t.color }));
    const idOf = (name) => s.tribes.find((t) => t.name === name)?.id ?? null;
    for (const ep of s.episodes) ep.groups = [];
    for (const c of s.castaways) {
      let at = snap.at[0][c.name] ?? null;
      c.startTribeId = idOf(at);
      for (const ep of [...s.episodes].sort((a, b) => a.number - b.number)) {
        const now = snap.at[ep.number]?.[c.name] ?? at;
        if (now !== at) ep.groups.push({ castawayId: c.id, tribeId: idOf(now) });
        at = now;
      }
      c.tribeId = idOf(at);
    }
  };
  // W20's seats each hold a tribe from the swap on, taken from who was with whom as the season's research has it (the server writes the
  // same records on the league: group-slots.ts); an unsure episode carries on.
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
  const { slotRecordsFor } = jiti("../../src/lib/server/group-slots.ts");
  let w20 = null;
  await setState(pool, leagues.W20, (s) => {
    tribed(s);
    const g = S.gameOf(s);
    const problems = S.setGame(s, { ...g, get: { ...g.get, groups: { ...g.get.groups, fallback: "carry-on" } } }, {});
    if (problems.length) throw new Error(`W20's slots: ${JSON.stringify(problems)}`);
    w20 = JSON.parse(JSON.stringify(s));
  });
  const records = await slotRecordsFor(pool, S.migrateLeagueState(w20));
  const on = records?.get(4)?.end.groups ?? [];
  const e5 = on.length ? w20.episodes.find((e) => e.number === 5) : null;
  // And for the next episode, from the groups going into it, while the show is still in them (the watch along's slot, lane 8 part 3).
  const next = records?.get(through)?.end;
  if (next?.divided && next.groups.length)
    await setState(pool, leagues.W20, (s) => {
      const ep = s.episodes.find((e) => e.number === through + 1);
      if (ep) ep.groupSlots = Object.fromEntries(people.map((w, i) => [s.players.find((p) => p.name.toLowerCase() === w).id, { 0: next.groups[i % next.groups.length] }]));
    });
  if (e5) await setState(pool, leagues.W20, (s) => (s.episodes.find((e) => e.number === 5).groupSlots = Object.fromEntries(people.map((w, i) => [s.players.find((p) => p.name.toLowerCase() === w).id, { 0: on[i % on.length] }]))));
  // W19 (unless --goals makes it), the objectives base as Start a game makes it, on Lineup League's own moments: each seat's three picks lean to who did the most.
  const raw = require("../../src/lib/game/start-gallery/bases.json");
  const base = (Array.isArray(raw) ? raw : raw.bases || Object.values(raw)).find((b) => b.id === "objectives").spec;
  const lineup = S.migrateLeagueState((await pool.query("SELECT state FROM leagues WHERE id = $1", [leagues.W1])).rows[0].state);
  const goalsHere = !leagues.W19;
  if (goalsHere) [leagues.W19] = await nf.moreGames(pool, [{ slug: "zt-nd-goals", name: "Weekly Goals", type: "pickem", players: people, commissioner: "alex" }]);
  if (goalsHere) await setState(pool, leagues.W19, (s) => {
    const problems = S.setGame(s, JSON.parse(JSON.stringify(base)), {});
    if (problems.length) throw new Error(`W19: ${JSON.stringify(problems)}`);
    const idOf = new Map(s.castaways.map((c) => [c.name, c.id]));
    const nameOf = new Map(lineup.castaways.map((c) => [c.id, c.name]));
    for (const ep of s.episodes) {
      const from = lineup.episodes.find((e) => e.number === ep.number);
      if (from?.scoringEvents?.length) ep.scoringEvents = from.scoringEvents.map((e) => ({ ...e, castawayId: idOf.get(nameOf.get(e.castawayId)) })).filter((e) => e.castawayId);
    }
    handPicks(s, through, { alex: {}, riley: {}, jordan: {}, sam: {} }, { more: 2, ahead: ["riley", "jordan"], scored: true });
  });
  // W22: an Outlast that takes one from each tribe.
  const cup = (await pool.query("SELECT state FROM leagues WHERE id = $1", [leagues.W3])).rows[0].state;
  [leagues.W22] = await nf.moreGames(pool, [{ slug: "zt-nd-each", name: "One From Each", type: "classic", players: people, commissioner: "alex" }]);
  await setState(pool, leagues.W22, (s) => {
    tribed(s);
    // Three each, at least one from each of the two starting tribes: a snake down each tribe's cast, the longest lasting first.
    const epOf = new Map(s.episodes.map((e) => [e.id, e.number]));
    const lasts = (c) => (c.status === "eliminated" ? (epOf.get(c.exitEpisodeId) ?? 99) : 99);
    // (A game that starts at Ep 6 is drafted from the tribes as they are then: the season's three, one of each.)
    const then = (name) => (before ? Array.from({ length: through + 1 }, (_, i) => snap.at[through - i]?.[name]).find((t) => t !== undefined) : snap.at[0][name]);
    const down = (tribe) => s.castaways.filter((c) => then(c.name) === tribe && !(before && c.status === "eliminated")).sort((a, b) => lasts(b) - lasts(a) || a.name.localeCompare(b.name));
    const pools = before ? [...new Set(s.castaways.filter((c) => c.status !== "eliminated").map((c) => then(c.name)))].filter(Boolean).map(down).sort((a, b) => a.length - b.length) : [down("Toka"), down("Savu")];
    for (const c of s.castaways) c.ownerIds = [];
    const seats = people.map((w) => s.players.find((p) => p.name.toLowerCase() === w).id);
    for (let r = 0; r < 3; r++) for (const [i, pid] of (r % 2 ? [...seats].reverse() : seats).entries()) {
      const from = pools[pools.length > 2 ? r : r === 2 ? i % 2 : r];
      // (Savu is down to three by Ep 6, for four seats: the last takes from the biggest, as the engine's spread falls back.)
      (from.length ? from : pools.at(-1)).shift().ownerIds = [pid];
    }
    const g = S.gameOf(s);
    const problems = S.setGame(s, { ...g, get: { ...g.get, across: { of: "group" } } }, {});
    if (problems.length) throw new Error(`W22: ${JSON.stringify(problems)}`);
    s.draftPicksMade = cup.draftPicksMade;
  });
}

async function up(pool, { state = "mid", held = false, art = false, pairwise = false, bestBall = true, pools = false, bets = false, predict = false, goals = false, short = false, rules = false, eve = false, auction = false, lines = false, trivia = false, captainless = false, through: at = null, real = null } = {}) {
  if (!STATES.includes(state)) throw new Error(`--state is one of ${STATES.join(", ")}`);
  await down(pool);
  // `--through=N` (the Impeccable-only Tonight pass, 2026-12-21): the mid state stopped after another episode (2 to 11), the season's
  // middle after an episode as Tonight's second stage reads it. Other states keep their own. A real season (`real`, either loader:
  // new-fixture's realSeason) takes any episode of its own, 0 to its last (the Tonight round's premiere, double boot and finale).
  real = nf.realSeason(real);
  if (at != null && (real ? !(at >= 0 && at <= real.episodes) : state !== "mid" || !(at >= 2 && at <= 11))) throw new Error(real ? `--through is 0 to ${real.episodes}` : "--through is the mid state's, 2 to 11");
  const through = at ?? THROUGH[state];
  const seen = { alex: held ? through - 1 : through, riley: through, jordan: through, sam: Math.max(0, through - 2) };
  // `real`: the couch plays that season as it happened (new-fixture.js's `real`, from either loader).
  const made = await nf.up(pool, { art, episodes: 13, through, seen, real });
  const leagues = { W1: made.leagues.lineup, W2: made.leagues.pool, W3: made.leagues.outlast };
  // W4 (lane 2): head to head, five of us (alex, riley, jordan, sam and a computer player, Ada): one sits out each week (a bye), the
  // top four in the playoffs at the season's end (Episodes 12 and 13). A Weekly Lineup made head to head as the engine writes it.
  if (state !== "draft") {
    [leagues.W4] = await nf.moreGames(pool, [{ slug: "zt-nd-h2h", name: "Rivals", type: "active-roster", players: ["alex", "riley", "jordan", "sam"], commissioner: "alex", bots: 1 }]);
    await setState(pool, leagues.W4, (s) => {
      const problems = S.setGame(s, { ...S.gameOf(s), rank: { by: "matchups", odd: "bye", playoffs: { teams: 4 } } }, {});
      if (problems.length) throw new Error(`W4's head to head: ${JSON.stringify(problems)}`);
    });
  }
  // W5 (lane 3): Best Ball with an auction and waivers, every state but the draft. alex, riley, jordan and sam each bid $100 in
  // private for three castaways, the best two count every episode, one team each, and waivers replace whoever goes home. The
  // auction is settled by the engine (AuctionLogic.settle: ownership, the draft's log with each price, state.auction) from sealed
  // sheets the fixture writes: a pre-season favourite order (how many of W1's blind drafts took them), dealt so each seat chases
  // its own three, each seat spreading its money its own way, so prices differ and value for money tells.
  if (state !== "draft" && bestBall) {
    [leagues.W5] = await nf.moreGames(pool, [{ slug: "zt-nd-bestball", name: "Best Ball Bash", type: "active-roster", players: ["alex", "riley", "jordan", "sam"], commissioner: "alex" }]);
    await setState(pool, leagues.W5, (s) => {
      const g = S.gameOf(s);
      settleAuction(s, { ...g, get: { by: "draft", each: 3, order: "auction", budget: { total: 100 }, own: "exclusive" }, count: { best: 2 }, extras: { ...g.extras, waivers: { ...g.extras.waivers, replace: "always", short: null, order: "mostPoints" } } }, "W5");
      // Each week's waivers ran: whoever went home before the latest episode is replaced for their holder by the free castaway with
      // the most points then (as a run with no claim fills it: autoFill), logged as the app logs it (midSeason.log's replenish).
      const epOf = new Map(s.episodes.map((e) => [e.id, e.number]));
      const outAt = (c) => (c.status === "eliminated" ? (epOf.get(c.exitEpisodeId) ?? null) : null);
      s.midSeason = s.midSeason || {};
      s.midSeason.log = [];
      for (let e = 1; e < through; e++) {
        const pts = S.PriceLogic.points(s, e);
        for (const lost of s.castaways.filter((c) => outAt(c) === e && (c.ownerIds ?? []).length)) {
          const pid = lost.ownerIds[0];
          const free = s.castaways.filter((c) => !(c.ownerIds ?? []).length && !c.replenishClaimed && (outAt(c) == null || outAt(c) > e)).sort((a, b) => pts.get(b.id) - pts.get(a.id) || a.name.localeCompare(b.name))[0];
          if (!free) continue;
          Object.assign(lost, { ownerIds: [], formerOwnerId: pid, replenishClaimed: true });
          Object.assign(free, { ownerIds: [pid], acquiredVia: "replenish" });
          const ep = s.episodes.find((x) => x.number === e);
          const aired = Date.parse(ep?.airsAt ?? "");
          s.midSeason.log.push({ at: new Date((Number.isFinite(aired) ? aired : Date.now()) + 864e5).toISOString(), id: `zt_w5_tx_${s.midSeason.log.length}`, type: "replenish", episode: e, playerId: pid, addedCastawayId: free.id, droppedCastawayId: lost.id });
        }
      }
    });
  }
  // Lane 4 (`--pools`, every state but the draft): W6 Weekly Picks (two a night scored by their moments, the first episode and the
  // finale count double) and W7 Lives Pool (pick who stays, 3 lives, one mulligan, one buyback for 2 points, a second pick that
  // counts every night; ranked by who's still standing). Picks by hand (handPicks), so mid-season has a mulligan spent (alex, sam),
  // a life lost (riley), a buyback (jordan: three lives gone by Ep 5, back in from Ep 6) and sealed picks for Ep 6 (riley, sam).
  if (pools && state !== "draft") {
    const lineup = (await pool.query("SELECT state FROM leagues WHERE id = $1", [leagues.W1])).rows[0].state;
    const points = S.gameOf(S.migrateLeagueState(lineup)).score.points;
    [leagues.W6, leagues.W7] = await nf.moreGames(pool, [
      { slug: "zt-nd-picks", name: "Pick Two", type: "pickem", players: ["alex", "riley", "jordan", "sam"], commissioner: "alex" },
      { slug: "zt-nd-lives", name: "Nine Lives", type: "pickem", players: ["alex", "riley", "jordan", "sam"], commissioner: "alex" },
    ]);
    await setState(pool, leagues.W6, (s) => {
      const g = S.gameOf(s);
      const problems = S.setGame(s, { ...g, get: { by: "pick", each: 2 }, count: { pick: true }, score: { by: "moments", points, times: [{ times: 2, episode: 1 }, { times: 2, finale: true }] }, rank: { by: "total" } }, {});
      if (problems.length) throw new Error(`W6: ${JSON.stringify(problems)}`);
      // A picks game's build carries no scored moments (only the lineup's does), so its picks scored 0 most nights (lane 4, part 3):
      // the season's own moments, as Lineup League has them (the season's accepted results are its), by castaway name.
      seasonsMoments(s, S.migrateLeagueState(lineup));
      handPicks(s, through, { alex: {}, riley: {}, jordan: { wrong: [3] }, sam: { wrong: [2, 5] } }, { more: 1, ahead: ["riley", "jordan"], scored: true });
    });
    await setState(pool, leagues.W7, (s) => {
      const g = S.gameOf(s);
      const problems = S.setGame(s, { ...g, get: { ...g.get, second: { fallback: "counts" } }, score: { ...g.score, lives: 3, mulligans: 1, buyback: { times: 1, before: null, cost: 2 } }, rank: { by: "standing" } }, {});
      if (problems.length) throw new Error(`W7: ${JSON.stringify(problems)}`);
      handPicks(s, through, { alex: { wrong: eve ? [12] : [4, 10] }, riley: { wrong: [2, 5, 9], wrongSecond: [11] }, jordan: { wrong: [1, 3, 4, 5, 8] }, sam: { wrong: [3, 7], wrongSecond: [6, 12] } }, { second: true, ahead: ["riley", "sam"] });
    });
  }
  // Lane 7 part 13 (`--goals`): Start a game's Weekly goals and Head-to-head picks (start-gallery/bases.json objectives, h2hpicks).
  if (goals && state !== "draft") {
    const L = S.migrateLeagueState((await pool.query("SELECT state FROM leagues WHERE id = $1", [leagues.W1])).rows[0].state);
    const bases = require("../../src/lib/game/start-gallery/bases.json");
    const base = (id) => (bases.bases ?? bases).find((b) => b.id === id).spec;
    // --rules makes Weekly Goals too: one of it.
    const goalsHere = !leagues.W19;
    const seats = { type: "pickem", players: ["alex", "riley", "jordan", "sam"], commissioner: "alex" };
    if (goalsHere) [leagues.W19] = await nf.moreGames(pool, [{ slug: "zt-nd-goals", name: "Weekly Goals", ...seats }]);
    [leagues.W21] = await nf.moreGames(pool, [{ slug: "zt-nd-duels", name: "Duel Picks", ...seats }]);
    if (goalsHere) await setState(pool, leagues.W19, (s) => {
      const problems = S.setGame(s, { ...S.gameOf(s), ...structuredClone(base("objectives")) }, {});
      if (problems.length) throw new Error(`W19: ${JSON.stringify(problems)}`);
      seasonsMoments(s, L);
      handPicks(s, through, { alex: {}, riley: {}, jordan: {}, sam: { wrong: [2, 5] } }, { more: 2, ahead: ["riley", "jordan"], scored: true });
    });
    await setState(pool, leagues.W21, (s) => {
      const problems = S.setGame(s, { ...S.gameOf(s), rank: { by: "matchups" } }, {});
      if (problems.length) throw new Error(`W21: ${JSON.stringify(problems)}`);
      handPicks(s, through, { alex: { wrong: [3, 9] }, riley: { wrong: [2, 5, 8] }, jordan: { wrong: [1, 4, 6, 10] }, sam: { wrong: [2, 3, 7, 11] } }, { ahead: ["riley", "sam"] });
    });
  }
  if (pairwise && state !== "draft") {
    const lineup = (await pool.query("SELECT state FROM leagues WHERE id = $1", [leagues.W1])).rows[0].state;
    const points = S.gameOf(S.migrateLeagueState(lineup)).score.points;
    [leagues.W15, leagues.W20] = await nf.moreGames(pool, [
      { slug: "zt-nd-weeks", name: "Weeks Won", type: "active-roster", players: ["alex", "riley", "jordan", "sam"], commissioner: "alex" },
      { slug: "zt-nd-tribes", name: "Tribe Lineup", type: "active-roster", players: ["alex", "riley", "jordan", "sam"], commissioner: "alex" },
    ]);
    // Still being run on the finale's eve (part 13: to 50 it was over by then, so no frame had a race at its final).
    const RACE = state === "final" ? 95 : 50;
    // Lane 3's tier-3 witnesses. The engine refuses a race beside secret roles or the top twist (a seat past the line, or knocked out,
    // would still score or choose: schema.js), so the catalog's W14 is two games: W14 the race (to 50, about where a good lineup
    // ends the season) with a bounty, and W14b secret roles (one Traitor, 2 points each time someone a Faithful holds goes home,
    // revealed at the end) with the top scorer's twist.
    [leagues.W14, leagues.W14b, leagues.W17, leagues.W18] = await nf.moreGames(pool, [
      { slug: "zt-nd-race", name: `Race to ${RACE}`, type: "active-roster", players: ["alex", "riley", "jordan", "sam"], commissioner: "alex" },
      { slug: "zt-nd-roles", name: "Secret Roles", type: "active-roster", players: ["alex", "riley", "jordan", "sam"], commissioner: "alex" },
      { slug: "zt-nd-guillotine", name: "Guillotine", type: "active-roster", players: ["alex", "riley", "jordan", "sam"], commissioner: "alex" },
      { slug: "zt-nd-market", name: "The Market", type: "active-roster", players: ["alex", "riley", "jordan", "sam"], commissioner: "alex" },
    ]);
    const TWISTS = { of: [{ id: "double", name: "Double points", times: 2 }, { id: "half", name: "Half points", times: 0.5 }] };
    await setState(pool, leagues.W14, (s) => {
      const g = S.gameOf(s);
      const problems = S.setGame(s, { ...g, rank: { by: "total", race: { to: rules ? 85 : RACE } }, score: { ...g.score, bounty: { points: 2 } } }, {});
      if (problems.length) throw new Error(`W14: ${JSON.stringify(problems)}`);
    });
    await setState(pool, leagues.W14b, (s) => {
      const g = S.gameOf(s);
      const problems = S.setGame(s, { ...g, score: { ...g.score, roles: { count: 1, points: 2, on: "out" }, twist: TWISTS } }, {});
      if (problems.length) throw new Error(`W14b: ${JSON.stringify(problems)}`);
    });
    // W17: the guillotine, the bottom seat by points cut every two episodes (after Ep 2 and Ep 4: two left at mid-season).
    await setState(pool, leagues.W17, (s) => {
      const problems = S.setGame(s, { ...S.gameOf(s), rank: { by: "standing", cut: [{ at: { every: rules ? 4 : 2 } }] } }, {});
      if (problems.length) throw new Error(`W17: ${JSON.stringify(problems)}`);
    });
    // W18: a stock market, an auction of $100 for three each, then buying and selling at the data's prices; ranked by worth (cash
    // plus the team at today's prices).
    await setState(pool, leagues.W18, (s) => {
      const g = S.gameOf(s);
      settleAuction(s, { ...g, get: { by: "draft", each: 3, order: "auction", own: "exclusive", budget: { total: 100, trade: {} } }, rank: { by: "worth" } }, "W18");
    });
    // W15: a lineup won by the most episodes won.
    await setState(pool, leagues.W15, (s) => {
      const g = S.gameOf(s);
      const problems = S.setGame(s, { ...g, ...(rules ? { count: { ...g.count, start: 2 } } : {}), score: { by: "moments", points }, rank: { by: "weeks" } }, {});
      if (problems.length) throw new Error(`W15: ${JSON.stringify(problems)}`);
      if (rules) for (const ep of s.episodes) for (const pid of Object.keys(ep.lineups ?? {})) ep.lineups[pid] = ep.lineups[pid].slice(0, 2);
    });
    // W20: a slot a tribe, a captain ×2 (each seat's first starter, named in Ep 1 and carried), double points on Ep 6, two teams.
    await setState(pool, leagues.W20, (s) => {
      const g = S.gameOf(s);
      const problems = S.setGame(s, { ...g, get: { ...g.get, groups: { slots: 1 } }, score: { ...g.score, captain: { times: 2 }, times: [{ times: 2, episode: through + 1 }] }, rank: { by: "total", teams: { of: 2 } } }, {});
      if (problems.length) throw new Error(`W20: ${JSON.stringify(problems)}`);
      const first = [...s.episodes].sort((a, b) => a.number - b.number)[0];
      first.captains = Object.fromEntries(s.players.map((p) => [p.id, first.lineups?.[p.id]?.[0]]).filter(([, c]) => c));
      // --captainless (lane 7 part 17): alex's went home, so nobody of theirs counts double until they name another.
      if (captainless) {
        const alex = s.players.find((p) => p.name.toLowerCase().startsWith("alex")).id;
        const out = s.castaways.filter((c) => c.status === "eliminated" && s.episodes.some((e) => e.lineups?.[alex]?.includes(c.id))).at(-1);
        first.captains[alex] = out?.id ?? null;
      }
    });
    Object.assign(leagues, await redraftStages(pool, through, { from: state === "before" ? through + 1 : 1, to: short && state === "mid" ? through : null }));
  }
  if (eve && state !== "draft") await setState(pool, leagues.W1, (s) => eveBench(s));
  if (rules && pairwise && pools && state !== "draft") await ruleWitnesses(pool, made, leagues, through, state === "before");
  // --eve with --rules: alex's W14 team without Brady, whom everyone holds, so Ep 7's bounty on Brady pays alex and costs the rest.
  if (rules && eve && leagues.W14) await setState(pool, leagues.W14, (s) => {
    const alex = s.players.find((p) => p.name.toLowerCase() === "alex").id;
    const brady = s.castaways.find((c) => c.name.startsWith("Brady"));
    brady.ownerIds = brady.ownerIds.filter((id) => id !== alex);
    for (const ep of s.episodes) if (ep.lineups?.[alex]) ep.lineups[alex] = ep.lineups[alex].filter((id) => id !== brady.id);
  });
  // Lane 5 (`--bets`, BACKLOG 607: side bets dropped, their history kept): W1 carries the side bets posted before the release, two
  // settled on Ep 4 (alex and riley right on the first, nobody on the second) and, from mid-season on, one posted on the next episode
  // with alex's call, so the page shows what stays (each episode's points) and what goes (posting, calling, the row and its sheet).
  // Written straight into the state, as a game that had them holds them; off by default so other frames keep W1's totals.
  if (bets && !["before", "draft"].includes(state)) {
    await setState(pool, leagues.W1, (s) => {
      const g = S.gameOf(s);
      if (!g.extras.bets) S.setGame(s, { ...g, extras: { ...g.extras, bets: { points: 1 } } }, {});
      const seat = (n) => s.players.find((p) => p.name.toLowerCase().startsWith(n)).id;
      const ep = (n) => s.episodes.find((e) => e.number === n);
      const call = (id, who, guess, correct) => ({ id: `zt_pred_${id}_${who}`, playerId: seat(who), guess, correct });
      ep(4).bets = [
        { id: "zt_bet_idol", label: "Will anyone play an idol?", points: 2, createdByPlayerId: seat("riley"), ai: true, predictions: [call("idol", "alex", "Yes", true), call("idol", "riley", "Yes", true), call("idol", "jordan", "No", false)] },
        { id: "zt_bet_tears", label: "Who cries at Tribal?", points: 1, createdByPlayerId: seat("alex"), ai: true, predictions: [call("tears", "alex", "Sharonda", false), call("tears", "riley", "Ori", false)] },
      ];
      const next = ep(through + 1);
      if (next) next.bets = [{ id: "zt_bet_next", label: "Does the merge come tonight?", points: 1, createdByPlayerId: seat("jordan"), predictions: [call("next", "alex", "No", null)] }];
    });
  }
  // casey: on the couch, in none of its games (a watcher), watched as far as the others.
  await pool.query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'member') ON CONFLICT DO NOTHING", [made.couchId, made.users.casey]);
  await pool.query("UPDATE show_follows SET seen_through = $3 WHERE user_id = $1 AND season_id = $2", [made.users.casey, made.seasonId, through]);
  if (state === "before")
    for (const [w, id] of Object.entries(leagues))
      // (A game in stages keeps its stages' own episodes: redraftStages.)
      if (!w.startsWith("W17r")) await setState(pool, id, (s) => {
        // Its start (game-spec/settings.js spanOf), and the stored spec's span where the league carries one.
        s.settings.startEpisode = through + 1;
        if (s.settings.game?.span) s.settings.game.span = { ...s.settings.game.span, from: through + 1 };
      });
  // Archived (step 10 part 2b): settings.archivedAt in the league's state (leagues.settings is generated from it).
  if (state === "archived") for (const id of Object.values(leagues)) await setState(pool, id, (s) => (s.settings.archivedAt = new Date().toISOString()));
  await stampWaiverClocks(pool, Object.values(leagues));
  await rp.load(pool, made.couchId);
  // The season's rulebook (as the walker's route w makes it): Score it, the watch along's cast card and its game rows need one.
  await require("../../db/rulebooks.js").ensureSeasonRulebook(pool, made.seasonId);
  // Its merge, confirmed on the desk once the results are past it, as the real season's is (rulebooks.phase_starts).
  const { rows: [merged] } = await pool.query("SELECT min(episode_number) AS n FROM season_decisions WHERE season_id = $1 AND status = 'accepted' AND post_merge", [made.seasonId]);
  if (merged?.n) await pool.query("UPDATE rulebooks SET phase_starts = phase_starts || jsonb_build_object('merged', $2::int), updated_at = now() WHERE owner_kind = 'season' AND season_id = $1", [made.seasonId, merged.n]);
  // W3 (lane 3): the real Couch Cup's shape. Its draft as the app logs it (state.draftLog: each pick in snake order, as
  // DraftLogic.pick writes it; the fixture sets owners only), so the board kept after the draft has its rounds; and its one
  // finale question, "Who wins?", open for the season's last episode (finale-winner-only.js's, 3 points).
  if (state !== "draft") {
    // A game's questions are checked against what the season's rulebook can settle (answers.ts questionContext, from the rules).
    const Schema = require("../../src/lib/game/game-spec/schema.js");
    const book = await require("../../db/rulebooks.js").seasonRulebook(pool, made.seasonId);
    const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
    const ctx = jiti("../../src/lib/game/question-choices.ts").contextOf({ blocks: book.blocks, aliases: book.aliases ?? null });
    await setState(pool, leagues.W3, (s) => {
      const problems = S.setGame(s, { ...S.gameOf(s), ask: [{ ...Schema.finaleQuestions({ top3: 0, winner: 3 })[1], opens: { last: 1 } }] }, { ctx });
      if (problems.length) throw new Error(`W3's finale call: ${JSON.stringify(problems)}`);
      const order = s.draftOrder.filter((id) => s.players.some((p) => p.id === id));
      // Each seat's picks best first (still in, then the latest out), as a draft's rounds tend to read; the fixture holds no order.
      const lasts = (c) => (c.status === "active" ? 1e3 : (c.placementOrder ?? 0));
      const cols = order.map((id) => S.originalDraftPicks(s, id).sort((a, b) => lasts(b) - lasts(a)).map((c) => c.id));
      const rounds = Math.max(0, ...cols.map((c) => c.length));
      const at = new Date(Date.parse(s.episodes.find((e) => e.number === 1)?.airsAt ?? new Date().toISOString()) - 3 * 864e5).toISOString();
      s.draftLog = [];
      for (let r = 0; r < rounds; r++)
        for (const j of r % 2 ? [...order.keys()].reverse() : [...order.keys()])
          if (cols[j][r]) s.draftLog.push({ n: s.draftLog.length + 1, playerId: order[j], castawayId: cols[j][r], at });
    });
  }
  // W16 (lane 4, `--pairwise`): Together, the couch against the show (rank.by coop, 3 lives shared, a night saved when one of them is
  // right): "Who goes home?" every episode. Answers as the answers route stores them (game_answers): through the latest results two of
  // the four right most nights, nobody in Ep 3 and Ep 9 (a life each), and the next episode's in for riley and sam only (sealed for the
  // others until it airs; alex's due).
  if (pairwise && state !== "draft") {
    const book = await require("../../db/rulebooks.js").seasonRulebook(pool, made.seasonId);
    const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
    const ctx = jiti("../../src/lib/game/question-choices.ts").contextOf({ blocks: book.blocks, aliases: book.aliases ?? null });
    [leagues.W16] = await nf.moreGames(pool, [{ slug: "zt-nd-together", name: "Together", type: "pickem", players: ["alex", "riley", "jordan", "sam"], commissioner: "alex" }]);
    const BOOT = { id: "boot", ask: "Who goes home?", answer: "person", points: 1, asked: "each", settle: { by: "results", take: "out" } };
    let s16 = null;
    await setState(pool, leagues.W16, (s) => {
      for (const ep of s.episodes) delete ep.picks;
      S.updateSettings(s, "leagueTypeId", "questions");
      const problems = S.setGame(s, { ...S.gameOf(s), get: { by: "none" }, count: null, score: { by: "answers", lives: 3, saves: "one" }, rank: { by: "coop" }, ask: [BOOT] }, { ctx });
      if (problems.length) throw new Error(`W16: ${JSON.stringify(problems)}`);
      if (state === "before") s.settings.startEpisode = through + 1;
      s16 = s;
    });
    const epOf = new Map(s16.episodes.map((e) => [e.id, e.number]));
    const goes = (n) => s16.castaways.find((c) => c.status === "eliminated" && epOf.get(c.exitEpisodeId) === n) ?? null;
    const still = (n) => s16.castaways.filter((c) => c.status !== "eliminated" || (epOf.get(c.exitEpisodeId) ?? 99) > n);
    const who = ["alex", "riley", "jordan", "sam"];
    const pid = (w) => s16.players.find((p) => p.name.toLowerCase() === w)?.id;
    const answer = async (w, n, cid) =>
      pool.query("INSERT INTO game_answers (league_id, player_id, question, episode, answer, answered_by, late, changes) VALUES ($1, $2, 'boot', $3, $4::jsonb, $5, 0, 0) ON CONFLICT DO NOTHING", [leagues.W16, pid(w), n, JSON.stringify(cid), made.users[w]]);
    for (let n = state === "before" ? through + 1 : 1; n <= through; n++) {
      const out = goes(n);
      // The finale: everyone leaves in it, so a wrong answer is anyone there but the one who went (lane 7 part 2: the end state).
      const others = still(n).filter((c) => c.id !== out?.id).concat(still(n).length > 1 ? [] : s16.castaways.filter((c) => epOf.get(c.exitEpisodeId) === n && c.id !== out?.id));
      for (const [k, w] of who.entries()) {
        const right = n !== 3 && n !== 9 && (k === n % 4 || k === (n + 2) % 4);
        await answer(w, n, right && out ? out.id : others[(n + k) % others.length].id);
      }
    }
    // Before the start it hasn't begun either (made after the others, whose start is set above).
    if (state === "before") await setState(pool, leagues.W16, (s) => { s.settings.startEpisode = through + 1; if (s.settings.game?.span) s.settings.game.span = { ...s.settings.game.span, from: through + 1 }; });
    if (state === "archived") await setState(pool, leagues.W16, (s) => (s.settings.archivedAt = new Date().toISOString()));
    if (through < 13) for (const [k, w] of ["riley", "sam"].entries()) await answer(w, through + 1, still(through + 1)[k + 1].id);
    // Its seats wear the couch's first names and faces, as every other witness's (real-pictures.js ran before it was made).
    await rp.load(pool, made.couchId);
  }
  // Lane 5 (`--predict`): W8 to W13, made after the season's rulebook (their questions are checked against it).
  const notes = [];
  if (predict && state !== "draft") {
    const before = new Set(Object.values(leagues));
    notes.push(...(await predictGames(pool, made, leagues, through, through >= 13, !!real)));
    for (const id of Object.values(leagues).filter((x) => !before.has(x)))
      await setState(pool, id, (s) => {
        if (state === "before") s.settings.startEpisode = through + 1;
        if (state === "archived") s.settings.archivedAt = new Date().toISOString();
      });
  }
  // W23 (`--lines`): Start a game's Over or under as it makes it, on Lineup League's moments; each answer as the route stores it.
  if (lines && state !== "draft") {
    const raw = require("../../src/lib/game/start-gallery/bases.json");
    const spec = structuredClone((raw.bases ?? raw).find((b) => b.id === "overunder").spec);
    const book = await require("../../db/rulebooks.js").seasonRulebook(pool, made.seasonId);
    const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
    const ctx = jiti("../../src/lib/game/question-choices.ts").contextOf({ blocks: book.blocks, aliases: book.aliases ?? null });
    const L = S.migrateLeagueState((await pool.query("SELECT state FROM leagues WHERE id = $1", [leagues.W1])).rows[0].state);
    [leagues.W23] = await nf.moreGames(pool, [{ slug: "zt-nd-line", name: "Over or Under", type: "pickem", players: ["alex", "riley", "jordan", "sam"], commissioner: "alex" }]);
    let s23 = null;
    await setState(pool, leagues.W23, (s) => {
      for (const ep of s.episodes) delete ep.picks;
      S.updateSettings(s, "leagueTypeId", "questions");
      const problems = S.setGame(s, spec, { ctx });
      if (problems.length) throw new Error(`W23: ${JSON.stringify(problems)}`);
      seasonsMoments(s, L);
      if (state === "before") s.settings.startEpisode = through + 1;
      if (state === "archived") s.settings.archivedAt = new Date().toISOString();
      s23 = s;
    });
    for (const [who, side] of [["alex", "over"], ["riley", "under"], ["jordan", "under"], ["sam", "over"]])
      await pool.query("INSERT INTO game_answers (league_id, player_id, question, episode, answer, answered_by, late, changes) VALUES ($1, $2, $3, 0, $4::jsonb, $5, 0, 0) ON CONFLICT DO NOTHING", [leagues.W23, s23.players.find((p) => p.name.toLowerCase() === who).id, spec.ask[0].id, JSON.stringify(side), made.users[who]]);
    await rp.load(pool, made.couchId);
  }
  // W24 (`--trivia`): Start a game's Trivia as typing it makes it: a round before each episode about the one before, its key the bot's own
  // rows (trivia_questions; trivia-key.ts), written from the season's results. Right as often as each person is (HOW); the next one's round
  // answered by riley and sam only, so alex's is due.
  if (trivia && state !== "draft") {
    const raw = require("../../src/lib/game/start-gallery/bases.json");
    const spec = structuredClone((raw.bases ?? raw).find((b) => b.id === "trivia").spec);
    const book = await require("../../db/rulebooks.js").seasonRulebook(pool, made.seasonId);
    const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
    const ctx = jiti("../../src/lib/game/question-choices.ts").contextOf({ blocks: book.blocks, aliases: book.aliases ?? null });
    const L = S.migrateLeagueState((await pool.query("SELECT state FROM leagues WHERE id = $1", [leagues.W1])).rows[0].state);
    [leagues.W24] = await nf.moreGames(pool, [{ slug: "zt-nd-trivia", name: "Quiz Night", type: "pickem", players: ["alex", "riley", "jordan", "sam"], commissioner: "alex" }]);
    let s24 = null;
    await setState(pool, leagues.W24, (s) => {
      for (const ep of s.episodes) delete ep.picks;
      S.updateSettings(s, "leagueTypeId", "questions");
      const problems = S.setGame(s, spec, { ctx });
      if (problems.length) throw new Error(`W24: ${JSON.stringify(problems)}`);
      seasonsMoments(s, L);
      if (state === "before") s.settings.startEpisode = through + 1;
      if (state === "archived") s.settings.archivedAt = new Date().toISOString();
      s24 = s;
    });
    const roll = (...k) => parseInt(require("crypto").createHash("sha1").update(k.join("|")).digest("hex").slice(0, 8), 16) / 0xffffffff;
    const epOf = new Map(L.episodes.map((e) => [e.id, e.number]));
    const exit = (c) => (c.status === "eliminated" ? (epOf.get(c.exitEpisodeId) ?? 99) : 99);
    for (let n = 1; n <= Math.min(through, 12); n++) {
      const still = L.castaways.filter((c) => exit(c) > n).map((c) => c.name);
      const others = (not, k) => still.filter((x) => x !== not).sort((a, b) => roll(n, k, a) - roll(n, k, b)).slice(0, 2);
      const immune = (L.episodes.find((e) => e.number === n)?.scoringEvents ?? []).find((e) => e.type === "individualImmunity");
      const winner = immune ? L.castaways.find((c) => c.id === immune.castawayId)?.name : null;
      const gone = L.castaways.find((c) => exit(c) === n)?.name ?? null;
      const asks = [
        gone && ["cast", `Who went home in Episode ${n}?`, gone, [gone, ...others(gone, "gone")]],
        ["number", `How many were left after Episode ${n}?`, String(still.length), [still.length - 1, still.length, still.length + 1].map(String)],
        winner && ["cast", `Who won immunity in Episode ${n}?`, winner, [winner, ...others(winner, "imm")]],
      ].filter(Boolean);
      const rows = [];
      for (const [kind, question, answer, options] of asks)
        rows.push({ answer, options, ...(await pool.query("INSERT INTO trivia_questions (season_id, made_after, episode, kind, question, options, answer, why, source, status, created_at) VALUES ($1, $2, $2, $3, $4, $5::jsonb, $6, NULL, 'zt', 'live', now() - interval '900 days' + $7 * interval '1 second') RETURNING id", [made.seasonId, n, kind, question, JSON.stringify(options), answer, rows.length])).rows[0] });
      if (state === "before" || n + 1 > 13) continue;
      for (const who of ["alex", "riley", "jordan", "sam"]) {
        if (n === through && !["riley", "sam"].includes(who)) continue;
        const said = Object.fromEntries(rows.map((r) => [r.id, roll(who, n, r.answer) < HOW[who] ? r.answer : r.options.find((o) => o !== r.answer)]));
        await pool.query("INSERT INTO game_answers (league_id, player_id, question, episode, answer, answered_by, late, changes) VALUES ($1, $2, $3, $4, $5::jsonb, $6, 0, 0) ON CONFLICT DO NOTHING", [leagues.W24, s24.players.find((p) => p.name.toLowerCase() === who).id, spec.ask[0].id, n + 1, JSON.stringify(said), made.users[who]]);
      }
    }
    await rp.load(pool, made.couchId);
  }
  // W3's "Who wins?" called before the finale, as `moves` writes it through the answers route on the finale's eve (the route
  // refuses once it locks, so the end's are written as it stores them): alex said Linnea, riley Sharonda, the end card's two ways.
  if (state === "end" || state === "archived") {
    const { rows } = await pool.query("SELECT state FROM leagues WHERE id = $1", [leagues.W3]);
    const s = rows[0].state;
    // (On the real season, two of its last five: alex a finalist who lost, riley the winner.)
    const calls = real ? [["alex", real.cast.find((c) => c.place === 2)?.name.split(" ")[0]], ["riley", real.cast.find((c) => c.place === 1)?.name.split(" ")[0]]] : [["alex", "Linnea"], ["riley", "Sharonda"]];
    for (const [who, first] of calls) {
      const pid = s.players.find((p) => p.name.toLowerCase() === who)?.id;
      const cid = s.castaways.find((c) => c.name.startsWith(`${first} `))?.id;
      if (pid && cid)
        await pool.query("INSERT INTO game_answers (league_id, player_id, question, episode, answer, answered_by, late, changes) VALUES ($1, $2, 'winner', 0, $3::jsonb, $4, 0, 0) ON CONFLICT DO NOTHING", [leagues.W3, pid, JSON.stringify(cid), made.users[who]]);
    }
  }
  // `--short` (lane 7 part 5): these witnesses end with the world's last results (a short game, as Start a game's "How long" makes
  // one), so the next episode's watch along reads them over; the end cells of a game that ended before the season did.
  for (const w of short && state === "mid" ? SHORT : []) {
    if (!leagues[w]) continue;
    await setState(pool, leagues[w], (s) => {
      const g = S.gameOf(s);
      const problems = S.setGame(s, { ...g, span: { ...(g.span ?? {}), to: through } }, {});
      if (problems.length) notes.push(`${w} not made short: ${JSON.stringify(problems).slice(0, 160)}`);
    });
  }
  // The games made after the couch's own are the season's people too.
  await nf.linkCast(pool, made.seasonId);
  let draft = null;
  if (state === "draft") {
    // The draft room is draft-fixture.js's couch (its own zt_dr people), with the same made-up faces and first names.
    const df = require("./draft-fixture");
    draft = await df.up(pool, { live: 6, auction });
    const sharp = require("sharp");
    for (const who of df.PEOPLE) {
      const file = path.join(__dirname, "..", "..", ".ui-atlas", "real-pictures", "faces", `${who}.png`);
      if (fs.existsSync(file)) {
        const webp = await sharp(fs.readFileSync(file)).resize(256, 256).webp({ quality: 85 }).toBuffer();
        await pool.query(
          `INSERT INTO user_pictures (user_id, picture, type, updated_at) VALUES ($1, $2, 'image/webp', now())
           ON CONFLICT (user_id) DO UPDATE SET picture = EXCLUDED.picture, type = EXCLUDED.type, updated_at = now()`,
          [draft.users[who], webp]
        );
      }
      await pool.query(`UPDATE "user" SET name = $2 WHERE id = $1`, [draft.users[who], who[0].toUpperCase() + who.slice(1)]);
    }
    // Their seats too, as real people's read ("Waiting for alex": lane 7 part 15).
    for (const id of Object.values(draft.leagues)) await setState(pool, id, (s) => s.players.forEach((p) => (p.name = p.name[0].toUpperCase() + p.name.slice(1))));
  }
  const { rows: season } = await pool.query("SELECT ss.id, sh.slug, ss.season_number FROM show_seasons ss JOIN shows sh ON sh.id = ss.show_id WHERE ss.id = $1", [made.seasonId]);
  const show = `/show/${made.seasonId}`;
  return {
    state,
    held,
    through,
    couchId: made.couchId,
    seasonId: made.seasonId,
    show: season[0],
    leagues,
    users: made.users,
    people: { you: "alex", watcher: "casey", behind: "sam" },
    notes,
    login: (who) => `zt_nd_${who}`,
    draft: draft ? { couchId: draft.couchId, seasonId: draft.seasonId, leagues: draft.leagues, login: "zt_dr_" } : null,
    urls: {
      home: "/",
      tonight: show,
      watch: `${show}/watch`,
      game: Object.fromEntries(Object.entries(leagues).map(([w, id]) => [w, `${show}/game/${id}`])),
    },
  };
}

/** The bell's real lines for the world (see the header): each player at the latest results reveals it again through the app. */
async function notices(pool, world) {
  const { api } = require("./browser");
  const n = world.through;
  const ids = Object.values(world.leagues);
  for (const who of ["alex", "riley", "jordan", "sam"]) {
    const userId = world.users[who];
    const { rows } = await pool.query("SELECT seen_through FROM show_follows WHERE user_id = $1 AND season_id = $2", [userId, world.seasonId]);
    if ((rows[0]?.seen_through ?? 0) < n) continue;
    await pool.query("UPDATE show_follows SET seen_through = $3 WHERE user_id = $1 AND season_id = $2", [userId, world.seasonId, n - 1]);
    await pool.query("UPDATE league_memberships SET results_seen_through = $3 WHERE user_id = $1 AND league_id = ANY($2::uuid[]) AND results_seen_through >= $3", [userId, ids, n - 1]);
    const a = await api({ user: `zt_nd_${who}`, pass: "zt-pass-12345" });
    const r = await a.call("POST", `/api/seasons/${world.seasonId}/reveal`, { episode: n, couch: world.couchId });
    if (r.status !== 200) throw new Error(`${who}'s reveal of Ep ${n}: ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`);
    // Their lines are read after the answer, with everyone's marks: the next person isn't put back an episode while they are.
    await new Promise((ok) => setTimeout(ok, 6000));
  }
  // The notices are written after the answer (next/server's after): give them a moment.
  await new Promise((ok) => setTimeout(ok, 3000));
  const { rows } = await pool.query(
    `SELECT u.username, n.title, n.body FROM notifications n JOIN "user" u ON u.id = n.user_id WHERE u.id = ANY($1::text[]) AND n.created_at > now() - interval '3 minutes' ORDER BY u.username, n.created_at DESC`,
    [Object.values(world.users)]
  ).catch(() => ({ rows: [] }));
  return rows;
}

/** alex's moves done through the app (lane 3 part 2, the season call on the glance views once a sooner move is done): a claim in every
 *  waiver week alex owes a replacement in (the free castaway with the most points for each, through PUT .../waivers/claims), then
 *  `call` (a first name) as alex's "Who wins?" in Couch Cup through the answers route, when its question is open. */
async function moves(pool, world, { call = null } = {}) {
  const { api } = require("./browser");
  const a = await api({ user: "zt_nd_alex", pass: "zt-pass-12345" });
  const out = [];
  for (const [w, id] of Object.entries(world.leagues)) {
    const { rows } = await pool.query("SELECT state FROM leagues WHERE id = $1", [id]);
    const s = S.migrateLeagueState(rows[0].state);
    const me = s.players.find((p) => p.name === "Alex")?.id;
    const p = me && S.WaiverLogic.current(s);
    if (!p || p.phase !== "open") continue;
    const owed = S.WaiverLogic.replacementsOwed(s, me, p);
    if (!owed.count) continue;
    const pts = S.PriceLogic.points(s);
    const free = S.MidSeasonLogic.availableFor(s, me, "replace").map((c) => (typeof c === "string" ? c : c.id)).sort((x, y) => (pts.get(y) ?? 0) - (pts.get(x) ?? 0));
    const pairs = owed.lossIds.map((dropId, k) => ({ addId: free[k], dropId })).filter((x) => x.addId);
    const r = await a.call("PUT", `/api/leagues/${id}/waivers/claims`, { pairs });
    if (r.status !== 200) throw new Error(`alex's claim in ${w}: ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`);
    out.push(`${w}: claimed ${pairs.length}`);
  }
  if (call && world.leagues.W3) {
    const q = await a.call("GET", `/api/seasons/${world.seasonId}/answers?league=${world.leagues.W3}`);
    const winner = (q.body.questions ?? []).find((x) => x.id === "winner" && x.status === "open");
    const face = winner?.faces?.find((f) => f.name.split(" ")[0] === call);
    if (face) {
      const r = await a.call("POST", `/api/seasons/${world.seasonId}/answers?league=${world.leagues.W3}`, { episode: q.body.episode, answers: { winner: face.id } });
      if (r.status !== 200) throw new Error(`alex's call: ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`);
      out.push(`W3: alex calls ${face.name}`);
    }
  }
  return out;
}

/** `--eve`'s Lineup League: two start of three, everyone's best two each episode, but alex leaves the best one out in Ep 12, and one or two other
 *  nights go the same way so alex is 2nd by less than that. */
function eveBench(s) {
  const g = S.gameOf(s);
  const problems = S.setGame(s, { ...g, count: { ...g.count, start: 2 } }, {});
  if (problems.length) throw new Error(`W1 --eve: ${JSON.stringify(problems)}`);
  const alex = s.players.find((p) => p.name.toLowerCase() === "alex").id;
  const eps = s.episodes.filter((e) => Object.keys(e.lineups ?? {}).length).sort((a, b) => b.number - a.number);
  const worth = (ep, id) => (ep.scoringEvents ?? []).filter((e) => e.castawayId === id).reduce((t, e) => t + (S.ActiveRosterLogic.eventPoints(s, e, ep.number) || 0), 0);
  const full = new Map(eps.map((ep) => [ep.id, Object.fromEntries(Object.entries(ep.lineups).map(([pid, ids]) => [pid, [...ids].sort((a, b) => worth(ep, b) - worth(ep, a))]))]));
  for (const ep of eps) for (const [pid, ids] of Object.entries(full.get(ep.id))) ep.lineups[pid] = ids.slice(0, 2);
  const leave = (ep, pid) => {
    const ids = full.get(ep.id)[pid] ?? [];
    if (ids.length < 3) return 0;
    ep.lineups[pid] = ids.slice(1, 3);
    return worth(ep, ids[0]) - worth(ep, ids[2]);
  };
  const last = eps.find((e) => e.number === 12);
  const cost = last ? leave(last, alex) : 0;
  const near = () => {
    const [a, b, c] = S.computeScores(s).sort((x, y) => y.total - x.total);
    return b.playerId === alex && a.total > b.total && a.total - b.total < cost && b.total > c.total;
  };
  // One or two more nights, alex's or another's, until alex is 2nd by less than Ep 12's bench had.
  const nights = eps.filter((e) => e.number < 12).flatMap((ep) => Object.keys(full.get(ep.id)).map((pid) => [ep, pid]));
  const back = ([ep, pid]) => (ep.lineups[pid] = full.get(ep.id)[pid].slice(0, 2));
  const found = () => {
    if (near()) return true;
    for (const x of nights) {
      leave(...x);
      if (near()) return true;
      for (const y of nights) {
        if (y === x) continue;
        leave(...y);
        if (near()) return true;
        back(y);
      }
      back(x);
    }
    return false;
  };
  if (last && !found()) throw new Error("W1 --eve: no lineups put alex 2nd by less than the bench had");
}

/** `waivers`: see the header. */
async function waivers(pool, world) {
  const { api } = require("./browser");
  const WP = require("../../src/lib/server/waiver-pushes.js");
  const a = await api({ user: "zt_nd_alex", pass: "zt-pass-12345" });
  const out = [];
  for (const [w, id] of Object.entries(world.leagues)) {
    const { rows } = await pool.query("SELECT name, state FROM leagues WHERE id = $1", [id]);
    const state = S.migrateLeagueState(rows[0].state);
    const p = S.WaiverLogic.enabled(state) ? S.WaiverLogic.current(state) : null;
    if (!p || p.phase !== "open" || !p.processAt) continue;
    const sent = await WP.remindWaivers(pool, { id, name: rows[0].name, state }, Date.parse(p.processAt) - 3 * 3600_000);
    const r = await Ways.runWaivers(a, id);
    out.push(`${w} ${rows[0].name}: ${sent} reminded, run ${r.status}${r.status === 200 ? "" : ` ${JSON.stringify(r.body).slice(0, 120)}`}`);
  }
  await new Promise((ok) => setTimeout(ok, 3000));
  return out;
}

/** `draft`: see the header. */
async function draftOn(pool, world, picks) {
  const { api } = require("./browser");
  if (!world.draft) throw new Error("draft: up --state=draft first");
  const url = `/api/seasons/${world.draft.seasonId}/draft`;
  const as = {};
  const me = async (who) => (as[who] ??= await api({ user: `${world.draft.login}${who}`, pass: "zt-pass-12345" }));
  const out = [];
  for (let k = 0; picks === "all" || k < Number(picks); k++) {
    const s = S.migrateLeagueState((await pool.query("SELECT state FROM leagues WHERE id = $1", [world.draft.leagues.outlast])).rows[0].state);
    const turn = S.currentDraftTurn(s);
    if (!turn || turn.isComplete) break;
    const who = s.players.find((p) => p.id === turn.playerId).name.toLowerCase();
    const free = s.castaways.find((c) => !(c.ownerIds ?? []).length);
    const r = await (await me(who)).call("POST", url, { leagueId: world.draft.leagues.outlast, action: "pick", castawayId: free.id, n: turn.overallPickNumber });
    out.push(`${who} picks ${free.name}: ${r.status}`);
    if (r.status !== 200) break;
  }
  if (picks === "all") {
    const s = S.migrateLeagueState((await pool.query("SELECT state FROM leagues WHERE id = $1", [world.draft.leagues.lineup])).rows[0].state);
    if (!S.isDraftStarted(s)) out.push(`start: ${(await (await me("alex")).call("POST", url, { leagueId: world.draft.leagues.lineup, action: "start" })).status}`);
    for (const [i, p] of s.players.entries()) {
      const who = p.name.toLowerCase();
      const team = s.castaways.filter((_, j) => j % 4 === i || j % 5 === i).slice(0, S.rosterSize(s)).map((c) => c.id);
      const r = await (await me(who)).call("POST", url, { leagueId: world.draft.leagues.lineup, action: "lock", castawayIds: team });
      out.push(`${who} locks ${team.length}: ${r.status}${r.status === 200 ? "" : ` ${JSON.stringify(r.body).slice(0, 120)}`}`);
    }
  }
  await new Promise((ok) => setTimeout(ok, 3000));
  return out;
}

/** `settle`: every move Home lists for `who` made through the app's own routes; returns a line a move (done, or what refused it). */
async function settle(pool, world, { who = "alex" } = {}) {
  const { api } = require("./browser");
  const me = await api({ user: `zt_nd_${who}`, pass: "zt-pass-12345" });
  const home = await me.call("GET", "/api/me/home?tz=America%2FNew_York");
  const out = [];
  const seen = new Set();
  for (const m of home.body.moves ?? []) {
    const key = `${m.leagueId}|${m.kind}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const { rows } = await pool.query("SELECT state FROM leagues WHERE id = $1", [m.leagueId]);
    if (!rows[0]) continue;
    const s = S.migrateLeagueState(rows[0].state);
    const pid = s.players.find((p) => p.name.toLowerCase() === who)?.id;
    const ep = s.episodes.find((e) => e.number === m.episode) ?? null;
    const base = ep ? `/api/leagues/${m.leagueId}/episodes/${encodeURIComponent(ep.id)}` : null;
    let r = null;
    if (m.kind === "pick" && base && pid) {
      const before = s.episodes.filter((e) => e.number < m.episode).flatMap((e) => (e.picks ?? []).filter((p) => p.playerId === pid).flatMap((p) => [p.castawayId, p.second, ...(p.more ?? [])]));
      const live = s.castaways.filter((c) => c.status !== "eliminated");
      for (const c of [...live.filter((c) => !before.includes(c.id)), ...live]) {
        r = await me.call("PUT", `${base}/picks`, { playerId: pid, castawayId: c.id });
        if (r.status === 200) break;
      }
      // Several a night (Pick Two's two, Weekly Goals' three) as one save, or a pool's second pick beside the first (lane 7 part 13).
      const g = S.gameOf(s).get;
      const fresh = [...live.filter((c) => !before.includes(c.id)), ...live.filter((c) => before.includes(c.id))].map((c) => c.id);
      if (g.each > 1) r = await me.call("PUT", `${base}/picks`, { playerId: pid, castawayIds: fresh.slice(0, g.each) });
      else if (g.second && r?.status === 200)
        for (const id of fresh.slice(1)) {
          r = await me.call("PUT", `${base}/picks`, { playerId: pid, castawayId: id, second: true });
          if (r.status === 200 && JSON.stringify(r.body).includes(`"second":"${id}"`)) break;
        }
    } else if (m.kind === "lineup" && base && pid) {
      const last = [...s.episodes].filter((e) => e.number < m.episode).sort((a, b) => b.number - a.number).map((e) => e.lineups?.[pid]).find((l) => l?.length);
      const team = s.castaways.filter((c) => (c.ownerIds ?? []).includes(pid)).map((c) => c.id);
      const out_ = new Set(s.castaways.filter((c) => c.status === "eliminated").map((c) => c.id));
      // Last episode's lineup less who's gone, topped up from the team (the route cuts it to its count below).
      const ids = [...new Set([...(last ?? []), ...team])].filter((id) => !out_.has(id) && (!team.length || team.includes(id)));
      const want = ids.length ? ids : team.filter((id) => !out_.has(id));
      r = await me.call("PUT", `${base}/lineups/${encodeURIComponent(pid)}`, { castawayIds: want });
      // A first lineup (no last one): the team cut to the route's own count ("At most 2 active castaways").
      const most = r.status === 400 && /At most (\d+)/.exec(JSON.stringify(r.body));
      if (most) r = await me.call("PUT", `${base}/lineups/${encodeURIComponent(pid)}`, { castawayIds: want.slice(0, Number(most[1])) });
    } else if (m.kind === "pickup" && pid) {
      const p = S.WaiverLogic.current(s);
      const owed = p && p.phase === "open" ? S.WaiverLogic.replacementsOwed(s, pid, p) : { count: 0 };
      if (owed.count) {
        const pts = S.PriceLogic.points(s);
        const free = S.MidSeasonLogic.availableFor(s, pid, "replace").map((c) => (typeof c === "string" ? c : c.id)).sort((x, y) => (pts.get(y) ?? 0) - (pts.get(x) ?? 0));
        // A market's price may refuse the best one: down the list until one is taken.
        for (let k = 0; k + owed.lossIds.length <= free.length; k++) {
          const pairs = owed.lossIds.map((dropId, j) => ({ addId: free[k + j], dropId })).filter((x) => x.addId);
          r = await me.call("PUT", `/api/leagues/${m.leagueId}/waivers/claims`, { pairs });
          if (r.status === 200) break;
        }
      }
    } else if (m.kind === "calls") {
      const url = `/api/seasons/${world.seasonId}/calls/${m.episode}?couch=${world.couchId}`;
      const q = await me.call("GET", url);
      const calls = Object.fromEntries((q.body.questions ?? []).map((x) => [x.key, x.options?.[0]?.id ?? x.options?.[0]?.key ?? x.options?.[0]?.value ?? "yes"]));
      if (Object.keys(calls).length) r = await me.call("POST", url, { calls });
    } else if (m.kind === "questions") {
      const q = await me.call("GET", `/api/seasons/${world.seasonId}/answers?league=${m.leagueId}`);
      const answers = {};
      for (const x of q.body.questions ?? []) {
        if (x.status !== "open") continue;
        const ids = (x.faces ?? []).map((f) => f.id);
        let c = x.faces?.[0]?.id ?? x.options?.[0]?.id ?? x.options?.[0] ?? null;
        // A ranking is everyone in an order (the faces' own); a bet carries its stake (20, inside any bank's bonus bets).
        if (x.answer === "confidence") c = ids.slice(0, x.pick ?? ids.length);
        else if (x.answer === "ticket") continue;
        else if (x.answer === "yesNo") c = "yes";
        if (c != null && x.wager !== undefined && x.wager !== null) c = { answer: c, stake: 20 };
        if (c != null) answers[x.id] = c;
      }
      if (Object.keys(answers).length) r = await me.call("POST", `/api/seasons/${world.seasonId}/answers?league=${m.leagueId}`, { episode: q.body.episode, answers });
    }
    out.push(`${m.leagueName} ${m.kind}: ${r ? (r.status === 200 ? "made" : `refused ${r.status} ${JSON.stringify(r.body).slice(0, 120)}`) : "not made (no route here)"}`);
  }
  return out;
}

/** `only`: just these witnesses (["W17", "W16"]; null: every one again) on the couch's screens; the rest archived under our mark. */
async function only(pool, world, keep) {
  if (world.state === "archived") throw new Error("only: not in the archived state (its games are archived already)");
  const kept = new Set(keep ?? Object.keys(world.leagues));
  for (const w of keep ?? []) if (!world.leagues[w]) throw new Error(`only: no ${w} in this world`);
  for (const [w, id] of Object.entries(world.leagues)) {
    // A stage (W17r1) goes with its game (W17r).
    const on = kept.has(w) || kept.has(w.replace(/^(W17r)\d$/, "$1"));
    await setState(pool, id, (s) => {
      if (on) {
        if (s.settings.ztOnly) for (const k of ["archivedAt", "ztOnly"]) delete s.settings[k];
      } else Object.assign(s.settings, { archivedAt: new Date().toISOString(), ztOnly: true });
    });
  }
  // The other show riley and jordan follow airs a day sooner, so with nothing due it takes their Home's hero: set aside with the games.
  await pool.query("UPDATE show_follows SET following = $3 WHERE user_id = ANY($1::text[]) AND season_id <> $2", [Object.values(world.users), world.seasonId, !keep]);
}

async function down(pool) {
  await rp.down(pool).catch(() => {});
  await require("./draft-fixture").down(pool).catch(() => {});
  await nf.down(pool);
}

/** `--twist`: W14b's twist for the next episode left to choose, and who by (whoever scored most in the last one). */
async function twistOpen(pool, w) {
  const id = w.leagues.W14b;
  await pool.query("DELETE FROM twist_choices WHERE league_id = $1 AND episode > $2", [id, w.through]);
  const { rows } = await pool.query("SELECT state FROM leagues WHERE id = $1", [id]);
  const { rows: filed } = await pool.query("SELECT episode, player_id, twist, how FROM twist_choices WHERE league_id = $1", [id]);
  const s = S.migrateLeagueState(rows[0].state);
  for (const r of filed) s.episodes.find((e) => e.number === r.episode).twist = { id: r.twist, by: r.player_id, how: r.how };
  const who = S.TwistLogic.chooserAt(s, w.through + 1);
  return s.players.find((p) => p.id === who.playerId)?.name ?? who.why;
}

module.exports = { up, down, notices, moves, settle, waivers, draftOn, only, twistOpen, STATES, WITNESS };

/** `--real` (the main session, 2026-12-21 12:55 PM: real faces get the real season): Survivor 51 as it happened, from the Tonight
 *  round's local snapshot (tonight-round-world.js snapshot; never committed): its cast, who went home when, the finalists and the
 *  winner, the episodes and their air dates. The games' own picks, answers and points stay the fixture's. No chat. */
function realSeason(on) {
  if (!on) return null;
  const SNAP = path.join(".ui-atlas", "tonight-round", "real-seasons.json");
  if (!fs.existsSync(SNAP)) throw new Error(`${SNAP} is missing: run tonight-round-world.js snapshot first`);
  return { ...JSON.parse(fs.readFileSync(SNAP, "utf8")).s51, chat: [] };
}

if (require.main === module) {
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("game-types-world runs against a local database only");
  const args = process.argv.slice(2);
  const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
  const pool = new Pool({ connectionString: DB });
  const cmd = args[0];
  (async () => {
    if (cmd === "up") {
      const w = await up(pool, { state: arg("state", "mid"), held: args.includes("--held"), art: args.includes("--art"), pairwise: args.includes("--pairwise"), pools: args.includes("--pools"), bets: args.includes("--bets"), predict: args.includes("--predict"), goals: args.includes("--goals"), short: args.includes("--short"), rules: args.includes("--rules"), eve: args.includes("--eve"), auction: args.includes("--auction"), lines: args.includes("--lines"), trivia: args.includes("--trivia"), captainless: args.includes("--captainless"), real: realSeason(args.includes("--real")), through: arg("through", null) == null ? null : Number(arg("through", null)) });
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS, as the rest of the file
      if (arg("people", null) === "1") console.log(`[game-types] alone in ${(await require("./more-people").alone(pool, w)).join(", ")}`);
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS, as the rest of the file
      else if (arg("people", null)) Object.assign(w.users, await require("./more-people").add(pool, w, { people: Number(arg("people")) }));
      if (args.includes("--twist")) console.log(`[game-types] W14b: Ep ${w.through + 1}'s twist is ${await twistOpen(pool, w)}'s to choose`);
      const out = arg("out", path.join(".ui-atlas", "game-types", "world.json"));
      fs.mkdirSync(path.dirname(out), { recursive: true });
      for (const n of w.notes ?? []) console.log(`[game-types] ${n}`);
      const save = { ...w, login: undefined };
      fs.writeFileSync(out, JSON.stringify(save, null, 2));
      console.log(`[game-types] ${w.state}${w.held ? " (held)" : ""} up: results through Ep ${w.through}; sign in as zt_nd_alex (in all three), zt_nd_casey (a watcher), zt_nd_sam (behind); ${out}`);
    } else if (cmd === "notices") {
      const world = JSON.parse(fs.readFileSync(arg("out", path.join(".ui-atlas", "game-types", "world.json")), "utf8"));
      for (const r of await notices(pool, world)) console.log(`[game-types] ${r.username}: ${r.title} / ${r.body}`);
    } else if (cmd === "moves") {
      const world = JSON.parse(fs.readFileSync(arg("out", path.join(".ui-atlas", "game-types", "world.json")), "utf8"));
      for (const line of await moves(pool, world, { call: arg("call", null) })) console.log(`[game-types] ${line}`);
    } else if (cmd === "settle") {
      const world = JSON.parse(fs.readFileSync(arg("out", path.join(".ui-atlas", "game-types", "world.json")), "utf8"));
      for (const line of await settle(pool, world, { who: arg("who", "alex") })) console.log(`[game-types] ${line}`);
    } else if (cmd === "waivers" || cmd === "draft") {
      const world = JSON.parse(fs.readFileSync(arg("out", path.join(".ui-atlas", "game-types", "world.json")), "utf8"));
      for (const line of cmd === "waivers" ? await waivers(pool, world) : await draftOn(pool, world, arg("picks", "3"))) console.log(`[game-types] ${line}`);
    } else if (cmd === "only") {
      const world = JSON.parse(fs.readFileSync(arg("out", path.join(".ui-atlas", "game-types", "world.json")), "utf8"));
      const list = arg("w", "all");
      await only(pool, world, list === "all" ? null : list.split(","));
      console.log(`[game-types] only ${list}`);
    } else if (cmd === "down") {
      await down(pool);
      console.log("[game-types] down");
    } else throw new Error("usage: up --state=<before|draft|mid|final|end|archived> [--held] | down");
    await pool.end();
  })().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
