// Dev-only world: a couch where sports have piled up (the user, 2026-12-06: "sports to be less noisy on the couch ... with sports it's
// much easier to make a ton of minigames, and if we have a lot (including ones started only intended to be solo) it muddies up the
// views"). For walkthrough.js's `busy` world and the couch-quiet design round's story.
//
// On pickem-week-world.js (new-fixture's zt_nd couch on ZT Survivor 51, the stand-in football league mid-week, Week 12; alex follows the
// Eagles, riley the Jets, sam the Cowboys, jordan the Giants; alex's week Pick'em) it adds, through the real routes:
//   riley   Squares on Eagles at Jets (the couch told), and a Pick'em on tonight's Bills at Chiefs (the Chiefs picked)
//   sam     a Pick'em on Cowboys at Giants, and a Pick'em on every Cowboys game left, alone (meant solo)
//   jordan  Pick a few on Giants at Eagles (next week), and a rivalry with alex on it
//   alex    A draft on Bills at Chiefs alone (meant solo), on top of the week's Pick'em (alone too); he joins Pick a few and starts a
//           Pick'em on Giants at Eagles alone, joins Sam's Cowboys season, starts Squares on Cowboys at Giants and a Pick'em on Bears
//           at Lions alone: nine games on four matchups still to come and two longer games
//   joins   the couch's games get takers (Squares four, the Pick'ems two or three); the solo ones stay one person's
//   chat    words in the Squares' and the Pick'ems' game chats, and Survivor's on the couch
//   casey   on the couch too (Joanna's seat: Survivor only, no team, no sports game), the hub opening on it
// then puts Bills at Chiefs on now (the stand-in's game begun 40 minutes ago) and riley says they're watching it (I'm watching).
// Every row is the zt worlds' (zt_nd people, ZT leagues); down() takes the sports world's rows away (new-fixture's couch stays up, as
// pickem-week-world leaves it; `node scripts/dev-test/new-fixture.js down` takes it).
//
//   const busy = require("./busy-couch-world");
//   const w = await busy.up(pool);          // { ...pickem-week-world's, games: { [key]: { seasonId, leagueId, name } }, live: "96281" }
//   await w.down({ keep });
//   node scripts/dev-test/busy-couch-world.js up|down   (up leaves the stand-in ESPN running until Ctrl+C, printing its headers)
//
// Needs the app (BASE) and the local database. One check at a time on the zt_nd couch.
require("dotenv").config({ path: ".env.local", quiet: true });
const pw = require("./pickem-week-world");
const { E, C, G, J, B, KC } = require("./league-story-world");

const FB = pw.FB;
// pickem-week-world's games: Eagles at Jets (Tue), Cowboys at Giants (Wed), Giants at Eagles (next week), Bills at Chiefs (tonight).
const EJ = "96250";
const CG = "96251";
const GE = "96260";
const BK = "96281";
const BL = "96252";

async function up(pool, o = {}) {
  const w = await pw.up(pool, { pictures: true, fixture: true, ...o });
  const games = { week: w.game };
  const start = async (who, key, body) => {
    let r = await (await w.call(who)).call("POST", `/api/sports/start?couch=${w.couch}`, { league: FB, ...body });
    // A dev server's first compile of a route can answer 500 once: one more try.
    if (r.status >= 500) r = await (await w.call(who)).call("POST", `/api/sports/start?couch=${w.couch}`, { league: FB, ...body });
    if (r.status !== 200) throw new Error(`${who}'s ${key} didn't start: ${r.status} ${JSON.stringify(r.body).slice(0, 300)}`);
    games[key] = r.body;
    return r.body;
  };
  await start("riley", "squares", { team: J, games: [EJ], game: "squares" });
  await start("sam", "pickemCG", { team: C, games: [CG], game: "pickem" });
  await start("jordan", "pickAFew", { team: G, games: [GE], game: "pickAFew" });
  await start("alex", "draftBK", { team: KC, games: [BK], game: "short" });
  await start("riley", "pickemBK", { team: KC, games: [BK], game: "pickem", another: true });
  // The stand-in's rosters are too small for a draft of the week, so sam's game for one is a Pick'em on every Cowboys game left.
  await start("sam", "seasonC", { team: C, whole: "season", game: "pickem" });
  // Who else plays: the couch's games get takers; the ones meant solo (alex's draft and week Pick'em, sam's Cowboys season) don't.
  const join = async (who, key) => {
    const { rows } = await pool.query("SELECT join_code FROM leagues WHERE id = $1", [games[key].leagueId]);
    const r = await (await w.call(who)).call("POST", "/api/leagues/join", { code: rows[0].join_code });
    if (r.status !== 200) console.warn(`(${who} didn't join ${key}: ${r.status} ${JSON.stringify(r.body).slice(0, 160)})`);
  };
  for (const [who, key] of [["jordan", "squares"], ["alex", "squares"], ["sam", "squares"], ["alex", "pickemCG"], ["jordan", "pickemCG"], ["riley", "pickAFew"], ["sam", "pickemBK"]]) await join(who, key);
  // Conor's pile grows past the front page's five: he takes Pick a few too, and a Pick'em on next week's Giants at Eagles alone.
  await join("alex", "pickAFew");
  await start("alex", "pickemGE", { team: E, games: [GE], game: "pickem", another: true });
  await join("alex", "seasonC");
  await start("alex", "squaresCG", { team: C, games: [CG], game: "squares", another: true });
  // A fourth matchup of his to come (Bears at Lions), past the front page's three cards.
  await start("alex", "pickemBL", { team: B, games: [BL], game: "pickem", another: true });
  // A rivalry: jordan's Giants at alex's Eagles next week (src/lib/sports/rivalry.ts; sides public), his side picked.
  const riv = await start("jordan", "rivalry", { team: G, games: [GE], game: "rivalry", only: true });
  const side = await (await w.call("jordan")).call("POST", `/api/seasons/${riv.seasonId}/answers?league=${riv.leagueId}`, { episode: riv.from, answers: { winner: G } });
  if (side.status !== 200) console.warn(`(the rivalry's side didn't take: ${side.status} ${JSON.stringify(side.body).slice(0, 200)})`);
  // Words in the games' chats and the couch's: what a game night's feed fills with.
  const say = async (who, leagueId, text) => {
    const r = await (await w.call(who)).call("POST", `/api/leagues/${leagueId}/chat`, { text });
    if (r.status !== 200) console.warn(`(${who} couldn't say "${text}": ${r.status} ${JSON.stringify(r.body).slice(0, 160)})`);
  };
  await say("riley", games.squares.leagueId, "Squares are up, grab a box before Tuesday");
  await say("jordan", games.squares.leagueId, "took 7-4 obviously");
  await say("sam", games.pickemCG.leagueId, "Giants by a field goal, calling it now");
  await say("riley", games.pickemBK.leagueId, "Chiefs are cooked tonight");
  // Survivor's chat on the couch: the show's talk, to weigh against the sports'.
  const survivor = (await pool.query("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.name = 'ZT Survivor' AND ss.season_number = 51 LIMIT 1")).rows[0]?.id;
  for (const [who, text] of [["jordan", "who's around Wednesday for the episode?"], ["riley", "that tribal was unreal"]]) {
    const r = survivor ? await (await w.call(who)).call("POST", `/api/seasons/${survivor}/chat?couch=${w.couch}`, { text }) : { status: 0 };
    if (r.status !== 200) console.warn(`(Survivor's chat didn't take ${who}'s line: ${r.status})`);
  }
  // Joanna's seat: casey (new-fixture's, on Survivor through Episode 5, no team, no sports game) on the couch as if from its start,
  // the hub opening on it (casey's other couch is ZT Extra).
  await pool.query(
    `INSERT INTO couch_members (couch_id, user_id, role, joined_at) SELECT c.id, u.id, 'member', c.created_at FROM couches c, "user" u
      WHERE c.id = $1 AND u.username = $2 AND NOT EXISTS (SELECT 1 FROM couch_members m WHERE m.couch_id = c.id AND m.user_id = u.id)`,
    [w.couch, "zt_nd_casey"]
  );
  const hub = await (await w.call("casey")).call("PUT", "/api/me/profile", { hubCouch: w.couch });
  if (hub.status !== 200) console.warn(`(casey's hub couch didn't take: ${hub.status})`);
  // Riley picks the Chiefs in his Pick'em on tonight's game (before it starts): On now's line says it.
  {
    const g = games.pickemBK;
    const me = await w.call("riley");
    const url = `/api/seasons/${g.seasonId}/answers?league=${g.leagueId}`;
    const q = ((await me.call("GET", url)).body?.questions ?? [])[0];
    const r = q ? await me.call("POST", url, { answers: { [q.id]: q.each === "game" ? { [BK]: KC } : KC } }) : { status: 0 };
    if (r.status !== 200) console.warn(`(riley's pick didn't save: ${r.status} ${JSON.stringify(r.body ?? {}).slice(0, 160)})`);
  }
  // Tonight's game on now, and riley watching it.
  await w.kickoff(BK, 40);
  const watching = await (await w.call("riley")).call("POST", `/api/sports/watching?couch=${w.couch}`, { league: FB, game: BK, on: true });
  if (watching.status !== 200) console.warn(`(riley's I'm watching didn't take: ${watching.status} ${JSON.stringify(watching.body).slice(0, 160)})`);
  return { ...w, games, live: BK, events: { EJ, CG, GE, BK }, teams: { E, C, G, J, KC } };
}

module.exports = { up, FB, EJ, CG, GE, BK, BL };

if (require.main === module) {
  const { Pool } = require("pg");
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const cmd = process.argv[2];
  (async () => {
    if (cmd === "down") {
      await require("./check-sports-couch").cleanup(pool);
      await pool.end();
      return;
    }
    const w = await up(pool);
    console.log(JSON.stringify({ headers: w.headers, couch: w.couch, games: Object.fromEntries(Object.entries(w.games).map(([k, g]) => [k, g.leagueId])) }, null, 2));
    console.log("Up. Ctrl+C ends the stand-in (rows stay until `down`).");
  })().catch(async (e) => {
    console.error(e);
    await pool.end();
    process.exit(1);
  });
}
