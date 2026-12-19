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
//   to come      Cowboys at Giants (tomorrow): a Call it (sam the Cowboys, jordan the Giants; alex not yet: his move); 49ers at Rams,
//                Packers at Steelers, Bears at Lions and next week's Giants at Eagles with no couch game (games to find and join)
//   the week     alex's Pick'em: riley, jordan and sam join; everyone picks every game before kickoff (each their own way)
//   a season     a Season league on the slate (lineups, head to head) when the stand-in can hold one (--season; see the run's notes)
//   casey        on the couch (Joanna's seat: Survivor and Below Deck, no team, no sports game), the hub opening on it
// The people keep new-fixture's usernames (zt_nd_alex, ...) as their names: never rename them through the profile route, which renames
// the account's username (the sign-in and the zt key) and every seat and chat line with it.
// Everything is made before its game starts; finals are played as results-world.js plays them (playFinals: the stand-in's final and
// box, then kept as the hourly job keeps it). Nothing is written to a game's answers or results by hand.
//
//   node scripts/dev-test/redesign-map-world.js up [--out=.ui-atlas/redesign-map/world.json] [--season]
//        leaves the stand-in ESPN running until Ctrl+C (the browser's requests carry its x-gys-sports header: the file says it)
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
const rw = require("./results-world");
const world = require("./check-sports-couch");
const { at, D, HR, KC, BUF, BAL, CIN, E, C, G, J } = require("./league-story-world");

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

async function up(pool, o = {}) {
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("redesign-map-world runs against a local database only");
  const w = await pw.up(pool, { pictures: true, fixture: true });
  const notes = [];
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
  for (const [who, how] of Object.entries(ways)) {
    const picks = Object.fromEntries(open.map((g, i) => [g.id, g.id === BK ? (who === "riley" || who === "sam" ? BUF : KC) : g.id === CB ? (who === "alex" ? CIN : BAL) : side(g, how, i)]));
    await w.pick(who, picks);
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
  const played = await rw.playFinals(pool, w, [
    [LAST, [23, 20], 7 * D],
    [BK, [24, 27], 4 * HR],
    [CB, [23, 20], 3.5 * HR],
  ]);
  await w.kickoff(EJ, 40);
  const watching = await (await w.call("riley")).call("POST", `/api/sports/watching?couch=${w.couch}`, { league: FB, game: EJ, on: true });
  if (watching.status !== 200) notes.push(`riley's I'm watching didn't take: ${watching.status}`);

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

  const downAll = w.down;
  return {
    ...w,
    games,
    played,
    notes,
    belowDeck: bd ?? null,
    events: { LAST, BK, CB, EJ, CG, BL, GE },
    live: EJ,
    async down(opts = {}) {
      if (bd) await pool.query(`DELETE FROM show_follows WHERE season_id = $1 AND user_id IN (SELECT id FROM "user" WHERE username LIKE 'zt\\_nd\\_%')`, [bd]);
      await downAll(opts);
    },
  };
}

module.exports = { up, FB, PEOPLE, EJ, CG, BL, GE, BK, CB, LAST };

if (require.main === module) {
  const { Pool } = require("pg");
  const pool = new Pool({ connectionString: DB });
  const args = process.argv.slice(2);
  const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
  (async () => {
    if (args[0] === "down") {
      await pool.query(
        `DELETE FROM show_follows WHERE season_id IN (SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = 'below-deck')
          AND user_id IN (SELECT id FROM "user" WHERE username LIKE 'zt\\_nd\\_%')`
      );
      await world.cleanup(pool);
      await pool.end();
      return;
    }
    const w = await up(pool, { season: args.includes("--season") });
    const out = arg("out", path.join(".ui-atlas", "redesign-map", "world.json"));
    fs.mkdirSync(path.dirname(out), { recursive: true });
    const info = {
      at: new Date().toISOString(),
      headers: w.headers,
      couch: w.couch,
      belowDeck: w.belowDeck,
      events: w.events,
      games: Object.fromEntries(Object.entries(w.games).map(([k, g]) => [k, { leagueId: g.leagueId, seasonId: g.seasonId, name: g.name ?? g.season ?? null }])),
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
