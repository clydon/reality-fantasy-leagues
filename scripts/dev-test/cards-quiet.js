// What the hourly job, an import, a write or the clock puts out is made again before anybody looks (BACKLOG 742; src/lib/server/cards-quiet.ts), on real
// games: a throwaway copy of production's backup, no server, everything in this process (route-here.js).
//
//   node scripts/dev-test/cards-quiet.js --db=restore_<name> [--people=3]
//
// Each person's first screens are looked at, so their cards are kept; then each thing that puts cards out is done as it's really done (a season's version
// moved, a game's, a card's moment come, one nearly six hours old, a game made that has no cards), a pass is run, and every person's Home and hub are asked
// for again: none may have a card to make, and what they say must be what they said. And a pass with nothing to do must do nothing.
// A restore_ copy on this machine alone: it writes sessions (taken out after), versions and what a look writes. Prints counts and times: nobody's name.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: require("path").join(__dirname, "..", "..", ".env.local"), quiet: true });
const crypto = require("crypto");
const opt = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^restore_\w+$/.test(opt("db", "")) || !/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("--db=restore_<name>, on this machine");
url.pathname = `/${opt("db")}`;
const { pool, get, cookieOf, load } = require("./route-here").on(url.toString());

let bad = 0;
const check = (ok, what) => {
  if (!ok) bad++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};
const said = [];
const log = console.log;
console.log = (...a) => (String(a[0]).startsWith("[cards]") || String(a[0]).startsWith("[timing]") ? said.push(String(a[0])) : log(...a));

async function main() {
  await get("/api/me/home", "").catch(() => {}); // the module that turns the cards on, loaded
  const quiet = load("src/lib/server/cards-quiet.ts");
  await pool.query("INSERT INTO user_last_seen (user_id, last_seen_at) SELECT DISTINCT m.user_id, now() FROM league_memberships m WHERE m.user_id IS NOT NULL ON CONFLICT DO NOTHING");
  const { rows: people } = await pool.query(
    `SELECT m.user_id AS id, count(*)::int AS games, (SELECT cm.couch_id FROM couch_members cm WHERE cm.user_id = m.user_id
              ORDER BY (SELECT count(*) FROM leagues l WHERE l.couch_id = cm.couch_id AND l.deleted_at IS NULL) DESC, 1 LIMIT 1) AS couch
       FROM league_memberships m JOIN leagues l ON l.id = m.league_id AND l.deleted_at IS NULL WHERE m.user_id IS NOT NULL GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT $1`,
    [Number(opt("people", "3"))]
  );
  // Only those people have been here: the pass is for them.
  await pool.query("UPDATE user_last_seen SET last_seen_at = CASE WHEN user_id = ANY($1::text[]) THEN now() ELSE now() - interval '90 days' END", [people.map((p) => p.id)]);
  for (const p of people) {
    const token = crypto.randomBytes(24).toString("base64url");
    p.token = token;
    await pool.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '1 hour', now(), now())`, [crypto.randomUUID(), token, p.id]);
  }
  /** Everybody's first looks: what they say, and how many cards had to be made for them. */
  const look = async (who = people) => {
    said.length = 0;
    const out = [];
    const t = Date.now();
    for (const p of who) for (const at of [`/api/me/home?first=${p.couch ?? 1}`, ...(p.couch ? [`/api/couches/${p.couch}/hub`] : []), "/api/sports/results?league=football/nfl"]) {
      const res = await get(at, cookieOf(p.token));
      if (res.status !== 200) throw new Error(`${res.status} from ${at.split("?")[0]}`);
      out.push(await res.text());
    }
    const made = said.join("\n").matchAll(/(\d+) made\)/g);
    return { out, made: [...made].reduce((n, m) => n + Number(m[1]), 0), ms: Date.now() - t };
  };
  /** What two looks say, less what the clock alone moves between them. */
  const same = (a, b) => a.out.every((x, i) => strip(x) === strip(b.out[i]));
  const strip = (x) => x.replace(/"(now|asOf|serverNow|at)":("[^"]*"|\d+)/g, '"$1":0');
  const ask = async (users) => (await look(people.filter((p) => users.includes(p.id))), { calls: users.length, failed: 0 });
  const pass = async () => {
    said.length = 0;
    const from = Date.now();
    const did = await quiet.quietPass({ ask });
    const line = said.find((l) => l.startsWith("[cards] in the quiet"));
    return { ...did, ms: Date.now() - from, line: line ?? null };
  };

  try {
    const first = await look();
    log(`     the first looks: ${first.made} cards made in ${first.ms} ms, for ${people.map((p) => p.games).join(", ")} games`);
    await look();
    await quiet.quietFromHere();
    const base = await look();
    check(base.made === 0, `looked at again, nothing's to make (${base.made} made, ${base.ms} ms)`);
    check((await pass()).line === null, "and a pass finds nothing to do, and says nothing");

    // Every way a card is put out: each done, then a pass, then everybody looks.
    const seasons = `SELECT DISTINCT c.season_id FROM game_cards c JOIN league_memberships m ON m.league_id = c.league_id AND m.user_id = ANY($1::text[]) JOIN show_seasons ss ON ss.id = c.season_id JOIN shows s ON s.id = ss.show_id`;
    const ids = people.map((p) => p.id);
    const ways = [
      ["the hourly job moves every sport's season", () => pool.query(`UPDATE season_versions SET v = v + 1 WHERE season_id IN (${seasons} WHERE s.kind = 'sport')`, [ids])],
      ["an import moves a show's seasons", () => pool.query(`UPDATE season_versions SET v = v + 1 WHERE season_id IN (${seasons} WHERE s.kind <> 'sport')`, [ids])],
      ["somebody's pick moves five games", () => pool.query("UPDATE league_versions SET v = v + 1 WHERE league_id IN (SELECT league_id FROM league_memberships WHERE user_id = ANY($1::text[]) GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 5)", [ids])],
      ["ten cards' moments come", () => pool.query("UPDATE game_cards SET next_at = now() - interval '1 second' WHERE (league_id, seat, mark) IN (SELECT c.league_id, c.seat, c.mark FROM game_cards c JOIN league_memberships m ON m.league_id = c.league_id AND COALESCE(m.player_id, '') = c.seat AND m.user_id = ANY($1::text[]) ORDER BY 1, 2, 3 LIMIT 10)", [ids])],
      ["every mark kept for its age is under an hour from lapsing", () => pool.query("UPDATE season_marks SET made_at = made_at - interval '5 hours 10 minutes', next_at = next_at - interval '5 hours 10 minutes' WHERE next_at - made_at BETWEEN interval '5 hours 58 minutes' AND interval '6 hours 2 minutes'")],
      ["three games have no card at all", () => pool.query("DELETE FROM game_cards WHERE league_id IN (SELECT m.league_id FROM league_memberships m JOIN leagues l ON l.id = m.league_id AND l.deleted_at IS NULL WHERE m.user_id = $1 ORDER BY l.updated_at DESC LIMIT 3)", [ids[0]])],
    ];
    for (const [what, put] of ways) {
      const { rowCount } = await put();
      const did = await pass();
      const after = await look();
      check(rowCount > 0 && !!did.line && after.made === 0 && same(base, after), `${what} (${rowCount}): a pass, then nothing's to make (${after.made} made, ${after.ms} ms) and everybody's told the same (${same(base, after)})`);
      log(`     ${did.line}`);
      check((await pass()).line === null, "     and the next pass has nothing to do");
    }
    // The clock wakes it for a moment that's coming, never for a card's age.
    const { next } = await quiet.dueNow();
    log(`     the next moment: ${next === null ? "none" : `in ${Math.round((next - Date.now()) / 60_000)} minutes`}`);
    check(next === null || next > Date.now(), "the next moment is still to come");
  } finally {
    await pool.query("DELETE FROM session WHERE token = ANY($1::text[])", [people.map((p) => p.token)]);
  }
  log(bad ? `${bad} FAILED` : "all as it should be");
  process.exit(bad ? 1 : 0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
