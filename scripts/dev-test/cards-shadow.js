// A screen's shadow (docs/PLAN-settle-once.md step 3: Home's, CARDS_HOME=shadow; or the hub's, --screen=hub, CARDS_HUB=shadow, each of
// a person's couches asked, everyone on a couch then asked too), checked on a copy of production: a server reading every look both
// ways (CARDS_SHADOW_EVERY=1) logs nothing for everyone's Home as they stand, read twice each; then one kept card is tampered with by hand
// (its first move's words and deadline, its made_at a microsecond on, so the server reads its list again rather than what it remembers),
// and the next look at its person's Home must log `[cards] differs` naming that game, seat and mark, each path, and no value. The card is
// let go after (the next look makes it again). The hub's tampered card: its standing's episode through and its first row's total, so
// the look at that game's couch, as the seat's person, must name the game, seat and mark. Sports results (--screen=sports,
// CARDS_SPORTS=shadow, each sports league a person plays in asked): the tampered card's sports part says your points and place
// differently, and the look at its league must name the game, seat and mark. The Games tab (--screen=games, CARDS_GAMES=shadow, each
// season a person has a seat in a game on asked, its running games): the tampered card's view says how many play differently, and the
// look at its season must name the game, seat and mark. The episodes read (--screen=episodes, CARDS_EPISODES=shadow, each such season
// asked): the tampered card's first episode's first line (its column's `episodes`) says its night differently, and the look must name
// the game, seat and mark. A game's page (--screen=page, CARDS_PAGE=shadow, each game a person has a seat in asked by `only`): as the
// Games tab's, its column's `games`. Reads the server's log from the file its output goes to (--log). Prints counts and paths
// only: real people's games are on the copy.
//
// It writes a session for each person and one card (both let go in a finally), so it runs only on a throwaway copy made for it,
// restore_cards_<name> (CREATE DATABASE restore_cards_<name> TEMPLATE rfl_nights, dropped after), as cards-proof.js does.
//
// Needs one server of a production build on that copy, its output to --log, with CARDS_HOME=shadow (or CARDS_HUB) CARDS_SHADOW_EVERY=1 ONCE_FREEZE=1
// and VAPID_PRIVATE_KEY, the AI keys and the outside APIs blank (a look can settle a game on the copy):
//   node scripts/dev-test/cards-shadow.js --db=restore_cards_shadow --port=3024 --log=<the server's output file> [--users=<id,id>] [--screen=hub|sports|games|episodes|page]
// Exits 1 when a clean look logs a difference, or the tampered card's doesn't.
require("dotenv").config({ path: require("path").join(__dirname, "..", "..", ".env.local"), quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const { Client } = require("pg");

const opt = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("cards-shadow.js runs on a database on this machine only");
const dbName = opt("db", "");
if (!/^restore_cards_\w+$/.test(dbName)) throw new Error("--db must be a throwaway copy made for this run (restore_cards_<name>): it writes a card and sessions there");
url.pathname = `/${dbName}`;
const PORT = opt("port", "3024");
const LOG = opt("log", "");
if (!LOG || !fs.existsSync(LOG)) throw new Error("--log must be the file the shadow server's output goes to");
const HUB = opt("screen", "home") === "hub";
const SPORTS = opt("screen", "home") === "sports";
const GAMES = opt("screen", "home") === "games";
// The episodes read (CARDS_EPISODES=shadow): each season a person has a seat on; a tampered card's line names its game, seat and mark.
const EPISODES = opt("screen", "home") === "episodes";
// A game's page (CARDS_PAGE=shadow): each game a person has a seat in; a tampered card's view (its column's `games`) as the Games tab's.
const PAGE = opt("screen", "home") === "page";
const SEASONAL = GAMES || EPISODES || PAGE;
// A person's seats in games on a season the catalog has.
const SEASON_SEATS = `FROM league_memberships m JOIN leagues l ON l.id = m.league_id AND l.deleted_at IS NULL
  JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
  WHERE m.player_id IS NOT NULL`;
const gamesPath = (season, game) => (EPISODES ? `/api/seasons/${season}/episodes` : PAGE ? `/api/seasons/${season}/games?only=${game}` : `/api/seasons/${season}/games?running=1`);
// A person's seats in a sport's games, and the league each is in ("football/nfl"), as sports/results.ts seasonsIn reads it.
const SPORT_SEATS = `FROM league_memberships m JOIN leagues l ON l.id = m.league_id AND l.deleted_at IS NULL
  JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
  WHERE s.kind = 'sport' AND m.player_id IS NOT NULL`;
const resultsPath = (league) => `/api/sports/results?league=${encodeURIComponent(league)}`;
const PATH = "/api/me/home?tz=America%2FNew_York";

/** The server's `[cards] differs` lines written since `from` (bytes), and where the log ends now. */
function differsSince(from) {
  const buf = fs.readFileSync(LOG);
  const lines = buf.subarray(from).toString("utf8").split(/\r?\n/).filter((l) => l.includes("[cards] differs"));
  return { lines, end: buf.length };
}

(async () => {
  const db = new Client({ connectionString: url.toString() });
  await db.connect();
  const users = opt("users")
    ? opt("users").split(",")
    : (
        await db.query(
          SPORTS
            ? `SELECT DISTINCT m.user_id ${SPORT_SEATS} ORDER BY m.user_id`
            : `SELECT DISTINCT user_id FROM league_memberships WHERE player_id IS NOT NULL
           ${HUB ? "UNION SELECT m.user_id FROM couch_members m JOIN couches c ON c.id = m.couch_id WHERE c.deleted_at IS NULL" : ""} ORDER BY user_id`
        )
      ).rows.map((r) => r.user_id);
  // Each person's paths: Home, or the hub of each couch they're on.
  const paths = new Map();
  for (const id of users)
    paths.set(
      id,
      HUB
        ? (await db.query("SELECT m.couch_id FROM couch_members m JOIN couches c ON c.id = m.couch_id WHERE m.user_id = $1 AND c.deleted_at IS NULL ORDER BY m.couch_id", [id])).rows.map((r) => `/api/couches/${r.couch_id}/hub`)
        : SPORTS
          ? (await db.query(`SELECT DISTINCT regexp_replace(s.sports_league, '^[a-z]+:', '') AS league ${SPORT_SEATS} AND m.user_id = $1 ORDER BY 1`, [id])).rows.map((r) => resultsPath(r.league))
          : PAGE
            ? (await db.query(`SELECT DISTINCT ss.id, l.id AS game ${SEASON_SEATS} AND m.user_id = $1 ORDER BY 1, 2`, [id])).rows.map((r) => gamesPath(r.id, r.game))
            : SEASONAL
            ? (await db.query(`SELECT DISTINCT ss.id ${SEASON_SEATS} AND m.user_id = $1 ORDER BY 1`, [id])).rows.map((r) => gamesPath(r.id))
            : [PATH]
    );
  const tokens = [];
  const cookie = new Map();
  for (const id of users) {
    const token = crypto.randomBytes(24).toString("base64url");
    await db.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '3 hours', now(), now())`, [crypto.randomUUID(), token, id]);
    tokens.push(token);
    cookie.set(id, `better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}`);
  }
  const ask = async (user, path = PATH) => {
    const r = await fetch(`http://localhost:${PORT}${path}`, { headers: { cookie: cookie.get(user) } });
    await r.text();
    return r.status;
  };
  let failed = 0;
  let tampered = null;
  try {
    // Clean: everyone twice (the first makes their cards, the second reads them kept).
    let at = differsSince(0).end;
    let reads = 0;
    for (const user of users)
      for (const path of paths.get(user))
        for (let i = 0; i < 2; i++) {
          const status = await ask(user, path);
          reads++;
          if (status !== 200) {
            failed++;
            console.log(`[cards-shadow] FAIL a person's ${HUB ? "hub" : SPORTS ? "sports results" : GAMES ? "Games tab" : EPISODES ? "episodes" : PAGE ? "game's page" : "Home"} answered ${status}`);
          }
        }
    // The server logs as it answers; give its last lines a moment to land.
    await new Promise((r) => setTimeout(r, 500));
    const clean = differsSince(at);
    at = clean.end;
    if (clean.lines.length) failed++;
    console.log(`[cards-shadow] ${clean.lines.length ? "FAIL" : "PASS"}  ${reads} clean reads (${users.length} people${HUB ? ", each of their couches" : SPORTS ? ", each of their sports leagues" : PAGE ? ", each of their games" : SEASONAL ? ", each of their seasons" : ""}, twice each): ${clean.lines.length} differences logged`);
    for (const l of clean.lines.slice(0, 10)) console.log(`  ${l.slice(l.indexOf("[cards]"))}`);

    // Tampered: a kept card with a move, its first move's words and deadline changed; the hub's, a standing's through and first total.
    const { rows } = EPISODES
      ? await db.query(
          `SELECT c.league_id, c.seat, c.mark, m.user_id, ss.id AS season ${SEASON_SEATS.replace("WHERE", `JOIN game_cards c ON c.league_id = m.league_id AND c.seat = m.player_id WHERE`)}
              AND m.user_id = ANY($1::text[]) AND c.list->'episodes'->>'today' IS NULL AND c.list->'episodes'->>'skip' = 'false'
              AND json_array_length(c.view->'episodes'->0->'lines') > 0
            ORDER BY c.made_at DESC LIMIT 1`,
          [users]
        )
      : GAMES || PAGE
      ? await db.query(
          `SELECT c.league_id, c.seat, c.mark, m.user_id, ss.id AS season ${SEASON_SEATS.replace("WHERE", `JOIN game_cards c ON c.league_id = m.league_id AND c.seat = m.player_id WHERE`)}
              AND m.user_id = ANY($1::text[]) AND c.view IS NOT NULL
              AND c.view->'games' IS NOT NULL ${PAGE ? "" : "AND (c.list->'games'->'seen'->>'over' = 'false' OR c.list->'games'->'seen'->>'to' IS NULL)"}
            ORDER BY c.made_at DESC LIMIT 1`,
          [users]
        )
      : SPORTS
      ? await db.query(
          `SELECT c.league_id, c.seat, c.mark, m.user_id, regexp_replace(s.sports_league, '^[a-z]+:', '') AS league ${SPORT_SEATS.replace("WHERE", `JOIN game_cards c ON c.league_id = m.league_id AND c.seat = m.player_id WHERE`)}
              AND m.user_id = ANY($1::text[]) AND json_typeof(c.list->'sport'->'part') = 'object'
            ORDER BY c.made_at DESC LIMIT 1`,
          [users]
        )
      : HUB
      ? await db.query(
          `SELECT c.league_id, c.seat, c.mark, m.user_id, l.couch_id FROM game_cards c JOIN league_memberships m ON m.league_id = c.league_id AND COALESCE(m.player_id, '') = c.seat
             JOIN leagues l ON l.id = c.league_id
            WHERE m.user_id = ANY($1::text[]) AND l.couch_id IS NOT NULL AND json_typeof(c.list->'hub'->'standing') = 'object'
              AND json_array_length(c.list->'hub'->'standing'->'rows') > 0
            ORDER BY c.made_at DESC LIMIT 1`,
          [users]
        )
      : await db.query(
          `SELECT c.league_id, c.seat, c.mark, m.user_id FROM game_cards c JOIN league_memberships m ON m.league_id = c.league_id AND COALESCE(m.player_id, '') = c.seat
            WHERE m.user_id = ANY($1::text[]) AND json_array_length(c.list->'moves') > 0 AND c.list->'moves'->0->>'deadline' IS NOT NULL
            ORDER BY c.made_at DESC LIMIT 1`,
          [users]
        );
    if (!rows.length) {
      console.log("[cards-shadow] no kept card to tamper with among these people: the tamper check didn't run");
    } else {
      tampered = rows[0];
      await db.query(
        EPISODES
          ? `UPDATE game_cards SET made_at = made_at + interval '1 microsecond', view = jsonb_set(view::jsonb, '{episodes,0,lines,0,big}', '"zt tampered"')::json
              WHERE league_id = $1 AND seat = $2 AND mark = $3`
          : GAMES || PAGE
          ? `UPDATE game_cards SET made_at = made_at + interval '1 microsecond', view = jsonb_set(view::jsonb, '{games,players}', '77')::json
              WHERE league_id = $1 AND seat = $2 AND mark = $3`
          : SPORTS
          ? `UPDATE game_cards SET made_at = made_at + interval '1 microsecond',
                    list = jsonb_set(jsonb_set(list::jsonb, '{sport,part,you,points}', '12345'), '{sport,part,you,place}', '77')::json
              WHERE league_id = $1 AND seat = $2 AND mark = $3`
          : HUB
          ? `UPDATE game_cards SET made_at = made_at + interval '1 microsecond',
                    list = jsonb_set(jsonb_set(list::jsonb, '{hub,standing,through}', '77'), '{hub,standing,rows,0,total}', '12345')::json
              WHERE league_id = $1 AND seat = $2 AND mark = $3`
          : `UPDATE game_cards SET made_at = made_at + interval '1 microsecond',
                    list = jsonb_set(jsonb_set(list::jsonb, '{moves,0,text}', '"zt tampered"'), '{moves,0,deadline}', '"2001-01-01T00:00:00.000Z"')::json
              WHERE league_id = $1 AND seat = $2 AND mark = $3`,
        [tampered.league_id, tampered.seat, tampered.mark]
      );
      await ask(tampered.user_id, SEASONAL ? gamesPath(tampered.season, tampered.league_id) : SPORTS ? resultsPath(tampered.league) : HUB ? `/api/couches/${tampered.couch_id}/hub` : PATH);
      await new Promise((r) => setTimeout(r, 500));
      const seen = differsSince(at).lines.map((l) => l.slice(l.indexOf("[cards]")));
      const named = seen.filter((l) => l.includes(`game=${tampered.league_id} seat=${tampered.seat || "-"} mark=${tampered.mark === 9999 ? "all" : tampered.mark}`));
      const paths = [...new Set(named.map((l) => /path=(\S+)/.exec(l)?.[1]))].sort();
      const valued = seen.some((l) => ["zt tampered", "2001-01-01", "12345", " 77"].some((x) => l.includes(x)));
      const ok = (EPISODES ? paths.some((x) => /\.lines\[\d+\]\.big$/.test(x)) : GAMES || PAGE ? paths.some((x) => /\.players$/.test(x)) : SPORTS ? paths.some((x) => /\.you\.points$/.test(x)) : HUB ? named.length > 0 : paths.includes("moves[0].text") && paths.includes("moves[0].deadline")) && !valued;
      if (!ok) failed++;
      console.log(`[cards-shadow] ${ok ? "PASS" : "FAIL"}  a tampered card: ${seen.length} lines, ${named.length} naming its game, seat and mark, paths ${paths.slice(0, 12).join(", ") || "none"}; no value in any`);
    }
  } finally {
    if (tampered) await db.query("DELETE FROM game_cards WHERE league_id = $1 AND seat = $2 AND mark = $3", [tampered.league_id, tampered.seat, tampered.mark]).catch(() => {});
    await db.query("DELETE FROM session WHERE token = ANY($1::text[])", [tokens]);
    await db.end();
  }
  process.exitCode = failed ? 1 : 0;
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
