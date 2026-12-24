// Step 3's first proof (docs/PLAN-settle-once.md): a screen read through cards answers exactly as today's read, for every seat of every
// game on a copy of production, at every mark: Home (/api/me/home), or the screen --path names (the hub's standings:
// --path=/api/couches/<couch>/hub, asked for each couch the person is on, everyone on a couch then asked too, a seat or none; the Games tab
// and the archive: --path=/api/seasons/<season>/games?running=1 or /api/seasons/<season>/archive?record=1, asked for each season the
// person has a seat in a game on; the episodes read: /api/seasons/<season>/episodes; a game's page: /api/seasons/<season>/games?only=<game>,
// asked for each game the person has a seat in). At the end it counts the cards kept on the copy by how each part says it's served
// (`today`: null is carded), so a proof that read everything today's way says so. Each person's marks (their follows' seen_through and every seat's results_seen_through) are
// set to each episode from 0 to one past their last, then to "everything as it comes" (results straight away), and at each:
//   today       the read with cards off (--port), twice: before and after the rest, which must agree (a read that writes, or the data
//               moving under it, shows here and is said, not counted as the cards' difference)
//   made        the cards server (--with): a miss, each card made and kept
//   kept        a second cards server (--kept), which never made them: each card served from the database
//   memory      the first cards server again: each card served from what it remembers
//   also        (--also, optional) more servers whose read must equal today's: a build of other code with cards off, say, to prove a
//               change to today's read against the code before it (BACKLOG 506: --port that code's build, --also and --with this one's)
// Each must equal today's. Only paths, game ids, seats and marks are printed, never a value (real people's games are in
// the copy).
//
// A deliberate exception to CLAUDE.md's testing rule (a check writes only zt- rows of its own): the plan's proof is Home on production's
// own games, so it writes real people's rows on the copy (their follows' marks, their seats' results_seen_through, their settings, and
// a session each), and puts them back in a finally. So it refuses any database but a throwaway copy made for the run, named
// restore_cards_<name> (CREATE DATABASE restore_cards_<name> TEMPLATE rfl_nights, dropped after): never rfl_nights, restore_prod or
// another lane's copy.
//
// Needs three servers on that copy (cpu-cost.js's header says how to build one), the screen's setting off, on and on, ONCE_FREEZE=1,
// the warm-up off (it is on a local database unless CARDS_WARM=on: cards-warm-start.ts warmsHere; CARDS_WARM=off says so as well),
// each with VAPID_PRIVATE_KEY, the AI keys (ANTHROPIC_API_KEY, LLM_BROWSER_API_URL, LLM_BROWSER_API_KEY) and the outside APIs' blank: a
// look can settle a game on the copy, and its pushes would go to real people's phones. --with and --kept are always a build of the code
// being proved. --port is the same build, to prove its cards against today's read; or, to prove a change to today's read itself, a
// build of the code before the change (cards off), with --also the new build with cards off: a change proved against its own build
// proves nothing.
//   node scripts/dev-test/cards-proof.js --db=restore_cards_proof --port=3021 --with=3022 --kept=3023 [--also=3024,...] [--users=<id,id>] [--marks=0,3,9999]
//     [--path=/api/couches/<couch>/hub | --path=/api/sports/results?league=<league> | --path=/api/seasons/<season>/games?running=1
//      | --path=/api/seasons/<season>/episodes | --path=/api/seasons/<season>/games?only=<game>] [--hidden=both]
// Without --users, everyone with a seat (with <couch> in the path, everyone on a couch; with <league>, everyone with a seat in a sport's
// game, asked of each sports league they play in). --hidden=both asks at each mark with sports scores hidden and shown (by default
// they're hidden at a mark and shown for everything as it comes). The servers' setting is the screen's (CARDS_HOME, CARDS_HUB,
// CARDS_SPORTS, CARDS_GAMES, CARDS_EPISODES, CARDS_PAGE). In Git Bash, MSYS_NO_PATHCONV=1 keeps --path as it's written. Exits 1 on any difference.
//   --here     no servers: today's read and the cards' both run in this process, by this tree's own code (route-here.js), each card made, then served
//              from what's remembered. For a change to what a card says, on a PC with no room for three servers. With --port, today's read is
//              that server's (a package of the code before, cards off: a change to today's read), and this tree's own is compared with it too.
//   --but=<words>  leaves out the paths with these words in them ("seasons[].league": a field one of the builds hasn't got), each index said as []
require("dotenv").config({ path: require("path").join(__dirname, "..", "..", ".env.local"), quiet: true });
const crypto = require("crypto");
const { Client } = require("pg");

const opt = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const ALL = 9999;
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("cards-proof.js runs on a database on this machine only");
const dbName = opt("db", "");
if (!/^restore_cards_\w+$/.test(dbName)) throw new Error("--db must be a throwaway copy made for this run (restore_cards_<name>): the proof writes real people's marks there");
url.pathname = `/${dbName}`;
const PORTS = { today: opt("port", "3021"), made: opt("with", "3022"), kept: opt("kept", "3023") };
const ALSO = opt("also", "").split(",").map((p) => p.trim()).filter(Boolean);
if (ALSO.some((p) => !/^\d+$/.test(p))) throw new Error("--also is a list of ports (--also=3024,3025)");
const HERE = process.argv.includes("--here") ? require("./route-here").on(url.toString()) : null;
const PATH = opt("path", "/api/me/home?tz=America%2FNew_York");
const PER_COUCH = PATH.includes("<couch>");
const PER_LEAGUE = PATH.includes("<league>");
const PER_SEASON = PATH.includes("<season>");
const PER_GAME = PATH.includes("<game>");
const HIDDEN = opt("hidden", "") === "both" ? [true, false] : [null];
// A person's sports leagues ("football/nfl"), as sports/results.ts seasonsIn reads a league.
const SPORTS = `FROM league_memberships m JOIN leagues l ON l.id = m.league_id AND l.deleted_at IS NULL
  JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
  WHERE s.kind = 'sport' AND m.player_id IS NOT NULL`;

/** Where two answers differ: paths, each with the game it's inside where there's one. Never a value. */
function differences(a, b, path = "", game = "") {
  if (a === b) return [];
  const at = () => [`${path || "(top)"}${game ? ` game=${game}` : ""}`];
  if (typeof a !== typeof b || a === null || b === null || typeof a !== "object" || Array.isArray(a) !== Array.isArray(b)) return at();
  const g = (x) => (x && typeof x === "object" && typeof x.leagueId === "string" ? x.leagueId : "");
  if (Array.isArray(a)) {
    if (a.length !== b.length) return [`${path}.length${game ? ` game=${game}` : ""}`];
    return a.flatMap((x, i) => differences(x, b[i], `${path}[${i}]`, g(x) || g(b[i]) || game));
  }
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => differences(a[k], b[k], path ? `${path}.${k}` : k, game));
}

(async () => {
  const db = new Client({ connectionString: url.toString() });
  await db.connect();
  const users = opt("users")
    ? opt("users").split(",")
    : (
        await db.query(
          PER_LEAGUE
            ? `SELECT DISTINCT m.user_id ${SPORTS} ORDER BY m.user_id`
            : `SELECT DISTINCT user_id FROM league_memberships WHERE player_id IS NOT NULL
           ${PER_COUCH ? "UNION SELECT m.user_id FROM couch_members m JOIN couches c ON c.id = m.couch_id WHERE c.deleted_at IS NULL" : ""} ORDER BY user_id`
        )
      ).rows.map((r) => r.user_id);
  // A session for each, as the browser's cookie (deleted at the end).
  const tokens = [];
  const cookie = new Map();
  for (const id of users) {
    const token = crypto.randomBytes(24).toString("base64url");
    await db.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '3 hours', now(), now())`, [crypto.randomUUID(), token, id]);
    tokens.push(token);
    cookie.set(id, `better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}`);
  }
  // A person's paths: the one, or one a couch they're on.
  const pathsOf = async (user) =>
    PER_COUCH
      ? (await db.query("SELECT m.couch_id FROM couch_members m JOIN couches c ON c.id = m.couch_id WHERE m.user_id = $1 AND c.deleted_at IS NULL ORDER BY m.couch_id", [user])).rows.map((r) => PATH.replace("<couch>", r.couch_id))
      : PER_GAME
        ? (
            await db.query(
              `SELECT DISTINCT ss.id AS season, l.id AS game FROM league_memberships m JOIN leagues l ON l.id = m.league_id AND l.deleted_at IS NULL
                 JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
                WHERE m.user_id = $1 AND m.player_id IS NOT NULL ORDER BY ss.id, l.id`,
              [user]
            )
          ).rows.map((r) => PATH.replace("<season>", r.season).replace("<game>", r.game))
      : PER_LEAGUE
        ? (await db.query(`SELECT DISTINCT regexp_replace(s.sports_league, '^[a-z]+:', '') AS league ${SPORTS} AND m.user_id = $1 ORDER BY 1`, [user])).rows.map((r) => PATH.replace("<league>", encodeURIComponent(r.league)))
        : PER_SEASON
          ? (
              await db.query(
                `SELECT DISTINCT ss.id FROM league_memberships m JOIN leagues l ON l.id = m.league_id AND l.deleted_at IS NULL
                   JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
                  WHERE m.user_id = $1 AND m.player_id IS NOT NULL ORDER BY ss.id`,
                [user]
              )
            ).rows.map((r) => PATH.replace("<season>", r.id))
          : [PATH];
  const ask = async (port, user, path) => {
    const r = HERE && (port !== PORTS.today || !opt("port")) ? await HERE.get(path, cookie.get(user), { cards: port === PORTS.made }) : await fetch(`http://localhost:${port}${path}`, { headers: { cookie: cookie.get(user) } });
    const text = await r.text();
    return { status: r.status, text, json: (() => { try { return JSON.parse(text); } catch { return text; } })() };
  };
  let compared = 0;
  let different = 0;
  let moved = 0;
  let identical = 0;
  try {
    for (const [ui, user] of users.entries()) {
      const name = `person ${ui + 1}`;
      // Their marks as they are, put back at the end.
      const follows = (await db.query("SELECT season_id, seen_through, keep_up, results FROM show_follows WHERE user_id = $1", [user])).rows;
      const seats = (await db.query("SELECT league_id, player_id, results_seen_through FROM league_memberships WHERE user_id = $1", [user])).rows;
      const settings = (await db.query("SELECT show_results_immediately, hide_sports_scores FROM user_settings WHERE user_id = $1", [user])).rows[0] ?? null;
      const last = Number(
        (await db.query(
          // Their games' episodes (and on a screen of couches, their couches' games').
          `SELECT COALESCE(max((e->>'number')::int), 0) AS n FROM leagues l, jsonb_array_elements(l.state->'episodes') e
            WHERE l.id IN (SELECT league_id FROM league_memberships WHERE user_id = $1
                           ${PER_COUCH ? "UNION SELECT g.id FROM leagues g JOIN couch_members cm ON cm.couch_id = g.couch_id WHERE cm.user_id = $1" : ""})`,
          [user]
        )).rows[0].n
      );
      const marks = opt("marks") ? opt("marks").split(",").map(Number) : [...Array.from({ length: last + 2 }, (_, i) => i), ALL];
      const seatOf = new Map(seats.map((s) => [s.league_id, s.player_id ?? "-"]));
      const paths = await pathsOf(user);
      console.log(`[cards-proof] ${name}: ${seats.length} seats, ${follows.length} follows, ${paths.length} ${PER_COUCH ? "couches" : PER_GAME ? "games" : PER_LEAGUE ? "leagues" : PER_SEASON ? "seasons" : "path"}, marks 0 to ${last + 1} and all`);
      try {
        for (const m of marks)
        for (const hide of HIDDEN) {
          const now = m === ALL;
          await db.query("BEGIN");
          await db.query("UPDATE show_follows SET seen_through = $2, keep_up = 'off', results = $3 WHERE user_id = $1", [user, now ? 0 : m, now ? "now" : null]);
          await db.query("UPDATE league_memberships SET results_seen_through = $2 WHERE user_id = $1", [user, now ? null : m]);
          await db.query(
            `INSERT INTO user_settings (user_id, show_results_immediately, hide_sports_scores) VALUES ($1, $2, $3)
             ON CONFLICT (user_id) DO UPDATE SET show_results_immediately = $2, hide_sports_scores = $3`,
            [user, now, hide ?? !now]
          );
          await db.query("COMMIT");
          for (const [pi, path] of paths.entries()) {
            const where = PER_COUCH ? ` couch ${pi + 1}` : PER_GAME ? ` game ${pi + 1}` : PER_LEAGUE ? ` league ${pi + 1}` : PER_SEASON ? ` season ${pi + 1}` : "";
            const today = await ask(PORTS.today, user, path);
            const made = await ask(PORTS.made, user, path);
            const kept = HERE ? made : await ask(PORTS.kept, user, path);
            const memory = await ask(PORTS.made, user, path);
            const also = [];
            if (HERE && opt("port")) also.push(["today's, here", await ask(null, user, path)]);
            for (const port of ALSO) also.push([`also ${port}`, await ask(port, user, path)]);
            const again = await ask(PORTS.today, user, path);
            const markWord = `${now ? "all" : m}${hide === null ? "" : hide ? " hidden" : " shown"}`;
            if (today.text !== again.text) {
              moved++;
              console.log(`[cards-proof] ${name}${where} mark ${markWord}: today's read moved under the proof (${differences(today.json, again.json).slice(0, 3).join("; ")}): compared with the second`);
            }
            for (const [what, got] of [["made", made], ["kept", kept], ["memory", memory], ...also]) {
              compared++;
              if (got.text === again.text) {
                identical++;
                continue;
              }
              const diff = got.status !== again.status ? [`status ${again.status} -> ${got.status}`] : differences(again.json, got.json).filter((d) => !opt("but") || !d.replace(/\[\d+\]/g, "[]").includes(opt("but")));
              if (!diff.length) continue; // the same answer, its keys in another order
              different++;
              for (const w of diff.slice(0, 8)) {
                const game = / game=(\S+)/.exec(w)?.[1];
                console.log(`[cards-proof] DIFFERS ${name}${where} mark ${markWord} ${what}: ${w}${game ? ` seat=${seatOf.get(game) ?? "-"}` : ""}`);
              }
            }
          }
        }
      } finally {
        await db.query("ROLLBACK").catch(() => {});
        for (const f of follows) await db.query("UPDATE show_follows SET seen_through = $3, keep_up = $4, results = $5 WHERE user_id = $1 AND season_id = $2", [user, f.season_id, f.seen_through, f.keep_up, f.results]);
        for (const s of seats) await db.query("UPDATE league_memberships SET results_seen_through = $3 WHERE user_id = $1 AND league_id = $2", [user, s.league_id, s.results_seen_through]);
        if (settings) await db.query("UPDATE user_settings SET show_results_immediately = $2, hide_sports_scores = $3 WHERE user_id = $1", [user, settings.show_results_immediately, settings.hide_sports_scores]);
        else await db.query("DELETE FROM user_settings WHERE user_id = $1", [user]);
      }
    }
    // What was carded: the cards kept on the copy, by each screen's part and how it says it's served (null: from the card; else the
    // reason it's read today's way; "none": the part wasn't made). Counts only.
    const { rows: parts } = await db.query(
      `SELECT p.part, COALESCE(c.list::jsonb->p.part->>'today', CASE WHEN c.list::jsonb->p.part = 'null'::jsonb THEN 'no seat' WHEN c.list::jsonb ? p.part THEN 'carded' ELSE 'none' END) AS how,
              count(*)::int AS n
         FROM game_cards c, unnest(ARRAY['hub', 'sport', 'games', 'episodes']) AS p(part) GROUP BY 1, 2 ORDER BY 1, 2`
    );
    const by = new Map();
    for (const r of parts) by.set(r.part, [...(by.get(r.part) ?? []), `${r.how} ${r.n}`]);
    for (const [part, ns] of by) console.log(`[cards-proof] cards kept, ${part}: ${ns.join(", ")}`);
  } finally {
    await db.query("DELETE FROM session WHERE token = ANY($1::text[])", [tokens]);
    await db.end();
  }
  console.log(`[cards-proof] ${compared} answers compared (${users.length} people), ${identical} byte for byte, ${different} different; today's read moved under it ${moved} times`);
  const none = require("./proved").nothing(compared, "answers");
  if (none) console.log(`[cards-proof] FAILED: ${none}`);
  process.exitCode = different || none ? 1 : 0;
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
