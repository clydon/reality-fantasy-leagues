// Home's shadow (docs/PLAN-settle-once.md step 3, CARDS_HOME=shadow), checked on a copy of production: a server reading every look both
// ways (CARDS_SHADOW_EVERY=1) logs nothing for everyone's Home as they stand, read twice each; then one kept card is tampered with by hand
// (its first move's words and deadline, its made_at a microsecond on, so the server reads its list again rather than what it remembers),
// and the next look at its person's Home must log `[cards] differs` naming that game, seat and mark, each path, and no value. The card is
// let go after (the next look makes it again). Reads the server's log from the file its output goes to (--log). Prints counts and paths
// only: real people's games are on the copy.
//
// It writes a session for each person and one card (both let go in a finally), so it runs only on a throwaway copy made for it,
// restore_cards_<name> (CREATE DATABASE restore_cards_<name> TEMPLATE rfl_nights, dropped after), as cards-proof.js does.
//
// Needs one server of a production build on that copy, its output to --log, with CARDS_HOME=shadow CARDS_SHADOW_EVERY=1 ONCE_FREEZE=1
// and VAPID_PRIVATE_KEY, the AI keys and the outside APIs blank (a look can settle a game on the copy):
//   node scripts/dev-test/cards-shadow.js --db=restore_cards_shadow --port=3024 --log=<the server's output file> [--users=<id,id>]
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
    : (await db.query("SELECT DISTINCT user_id FROM league_memberships WHERE player_id IS NOT NULL ORDER BY user_id")).rows.map((r) => r.user_id);
  const tokens = [];
  const cookie = new Map();
  for (const id of users) {
    const token = crypto.randomBytes(24).toString("base64url");
    await db.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '3 hours', now(), now())`, [crypto.randomUUID(), token, id]);
    tokens.push(token);
    cookie.set(id, `better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}`);
  }
  const ask = async (user) => {
    const r = await fetch(`http://localhost:${PORT}${PATH}`, { headers: { cookie: cookie.get(user) } });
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
      for (let i = 0; i < 2; i++) {
        const status = await ask(user);
        reads++;
        if (status !== 200) {
          failed++;
          console.log(`[cards-shadow] FAIL a person's Home answered ${status}`);
        }
      }
    // The server logs as it answers; give its last lines a moment to land.
    await new Promise((r) => setTimeout(r, 500));
    const clean = differsSince(at);
    at = clean.end;
    if (clean.lines.length) failed++;
    console.log(`[cards-shadow] ${clean.lines.length ? "FAIL" : "PASS"}  ${reads} clean reads (${users.length} people, twice each): ${clean.lines.length} differences logged`);
    for (const l of clean.lines.slice(0, 10)) console.log(`  ${l.slice(l.indexOf("[cards]"))}`);

    // Tampered: a kept card with a move, its first move's words and deadline changed.
    const { rows } = await db.query(
      `SELECT c.league_id, c.seat, c.mark, m.user_id FROM game_cards c JOIN league_memberships m ON m.league_id = c.league_id AND COALESCE(m.player_id, '') = c.seat
        WHERE m.user_id = ANY($1::text[]) AND json_array_length(c.list->'moves') > 0 AND c.list->'moves'->0->>'deadline' IS NOT NULL
        ORDER BY c.made_at DESC LIMIT 1`,
      [users]
    );
    if (!rows.length) {
      console.log("[cards-shadow] no kept card with a move and a deadline among these people: the tamper check didn't run");
    } else {
      tampered = rows[0];
      await db.query(
        `UPDATE game_cards SET made_at = made_at + interval '1 microsecond',
                list = jsonb_set(jsonb_set(list::jsonb, '{moves,0,text}', '"zt tampered"'), '{moves,0,deadline}', '"2001-01-01T00:00:00.000Z"')::json
          WHERE league_id = $1 AND seat = $2 AND mark = $3`,
        [tampered.league_id, tampered.seat, tampered.mark]
      );
      await ask(tampered.user_id);
      await new Promise((r) => setTimeout(r, 500));
      const seen = differsSince(at).lines.map((l) => l.slice(l.indexOf("[cards]")));
      const named = seen.filter((l) => l.includes(`game=${tampered.league_id} seat=${tampered.seat || "-"} mark=${tampered.mark === 9999 ? "all" : tampered.mark}`));
      const paths = named.map((l) => /path=(\S+)/.exec(l)?.[1]).sort();
      const ok = paths.includes("moves[0].text") && paths.includes("moves[0].deadline") && !seen.some((l) => l.includes("zt tampered") || l.includes("2001-01-01"));
      if (!ok) failed++;
      console.log(`[cards-shadow] ${ok ? "PASS" : "FAIL"}  a tampered card: ${seen.length} lines, ${named.length} naming its game, seat and mark, paths ${paths.join(", ") || "none"}; no value in any`);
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
