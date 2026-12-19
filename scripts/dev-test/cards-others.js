// The Games tab's cards and the others' marks (docs/PLAN-settle-once.md step 3, "as built for the Games tab and the archive"): a live
// game's view says who it's waiting on (a seat behind the latest aired episode with no move for it), which reads the other people's
// marks, and their spoiler settings move only their own person, never the game. So a card keeps who could be waited on and who was,
// and the Games tab's read checks those seats' marks before serving it (season-games.ts cardsHere). This flips each such other
// person's "show results straight away" (their mark: everything, or their follow's), asks the viewer's Games tab through cards and
// today's way, and checks the two still answer the same, byte for byte, and that the flip changed today's answer somewhere (else the
// check saw nothing). Puts each setting back. Prints game ids and counts only, never a value (real people's games are on the copy).
//
// CLAUDE.md's one exception to its testing rule ("Testing: build for reuse", "The exception": a proof that has to read production's own
// games): it writes real people's settings and a session each on the copy (put back and deleted after), so it refuses any database but
// a throwaway copy made for the run, restore_cards_<name> (CREATE DATABASE restore_cards_<name> TEMPLATE rfl_nights, dropped after):
// never rfl_nights, restore_prod or another lane's copy. Its two servers are cards-proof.js's (its header says how): production builds
// on that copy (AUTH_DATABASE_URL), ONCE_FREEZE=1, with VAPID_PRIVATE_KEY, the AI keys and the outside APIs blank (a look can settle a
// game, and its pushes would reach real people's phones); cards off on --port, CARDS_GAMES=on on --with. It refuses to start unless
// both answer the viewers' sessions it made on the copy (a server on another database knows none of them), and counts any answer but
// a 200 as a failure, never as two answers the same.
//   node scripts/dev-test/cards-others.js --db=restore_cards_proof --port=3021 --with=3022
// Exits 1 on any difference.
require("dotenv").config({ path: require("path").join(__dirname, "..", "..", ".env.local"), quiet: true });
const crypto = require("crypto");
const { Client } = require("pg");

const opt = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("cards-others.js runs on a database on this machine only");
const dbName = opt("db", "");
if (!/^restore_cards_\w+$/.test(dbName)) throw new Error("--db must be a throwaway copy made for this run (restore_cards_<name>): it writes real people's settings there");
url.pathname = `/${dbName}`;
const TODAY = opt("port", "3021");
const CARDS = opt("with", "3022");

(async () => {
  const db = new Client({ connectionString: url.toString() });
  await db.connect();
  // Each kept Games tab card that could be waiting on a seat another account holds: the viewer, the season, and those others.
  const { rows } = await db.query(
    `SELECT DISTINCT m.user_id AS viewer, ss.id AS season, o.user_id AS other
       FROM game_cards c JOIN leagues l ON l.id = c.league_id
       JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
       JOIN league_memberships m ON m.league_id = c.league_id AND m.player_id = c.seat
       CROSS JOIN LATERAL json_array_elements(c.list->'games'->'waits'->'could') w
       JOIN league_memberships o ON o.league_id = c.league_id AND o.player_id = w->>0 AND o.user_id <> m.user_id
      WHERE c.view IS NOT NULL`
  );
  const people = [...new Set(rows.flatMap((r) => [r.viewer, r.other]))];
  const tokens = [];
  const cookie = new Map();
  for (const id of people) {
    const token = crypto.randomBytes(24).toString("base64url");
    await db.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '1 hour', now(), now())`, [crypto.randomUUID(), token, id]);
    tokens.push(token);
    cookie.set(id, `better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}`);
  }
  const ask = async (port, user, season) => {
    const res = await fetch(`http://localhost:${port}/api/seasons/${season}/games?running=1`, { headers: { cookie: cookie.get(user) } });
    if (res.status !== 200) throw new Error(`[cards-others] the server on ${port} answered ${res.status} for season ${season}`);
    return res.text();
  };
  // Both servers on the copy: each knows a session made there (before anything of anyone's is written).
  if (rows.length) {
    for (const port of [TODAY, CARDS]) {
      const res = await fetch(`http://localhost:${port}/api/seasons/${rows[0].season}/games?running=1`, { headers: { cookie: cookie.get(rows[0].viewer) } });
      if (res.status !== 200) {
        await db.query("DELETE FROM session WHERE token = ANY($1::text[])", [tokens]);
        await db.end();
        throw new Error(`[cards-others] the server on ${port} doesn't know a session made on ${dbName} (${res.status}): it must run on that copy`);
      }
    }
  }
  let cases = 0;
  let differ = 0;
  let moved = 0;
  try {
    for (const { viewer, season, other } of rows) {
      const had = (await db.query("SELECT show_results_immediately FROM user_settings WHERE user_id = $1", [other])).rows[0];
      // The card made and kept, as the viewer's look leaves it.
      await ask(CARDS, viewer, season);
      const before = await ask(TODAY, viewer, season);
      try {
        await db.query(
          `INSERT INTO user_settings (user_id, show_results_immediately) VALUES ($1, true)
           ON CONFLICT (user_id) DO UPDATE SET show_results_immediately = NOT COALESCE(user_settings.show_results_immediately, false)`,
          [other]
        );
        const viaCards = await ask(CARDS, viewer, season);
        const today = await ask(TODAY, viewer, season);
        cases++;
        if (today !== before) moved++;
        if (viaCards !== today) {
          differ++;
          console.log(`[cards-others] DIFFERS: a viewer's Games tab on season ${season} after another person's setting flipped`);
        }
      } finally {
        if (had) await db.query("UPDATE user_settings SET show_results_immediately = $2 WHERE user_id = $1", [other, had.show_results_immediately]);
        else await db.query("DELETE FROM user_settings WHERE user_id = $1", [other]);
      }
    }
  } finally {
    await db.query("DELETE FROM session WHERE token = ANY($1::text[])", [tokens]);
    await db.end();
  }
  console.log(`[cards-others] ${cases} flips of another person's setting (${moved} changed today's answer), ${differ} answers through cards different`);
  if (!moved && cases) console.log("[cards-others] no flip changed today's answer: nothing here exercised the check");
  process.exitCode = differ ? 1 : 0;
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
