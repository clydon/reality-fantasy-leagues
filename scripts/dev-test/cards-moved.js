// A card kept a week (cards.ts atRest) that should have changed: looked for on purpose, on a local copy of production's backup.
//
//   node scripts/dev-test/cards-moved.js reads --db=restore_<name>
//       every table read while the cards of the games at rest are made, against those whose writes make a card stale (0480's triggers): what's read and
//       not watched is named, with how many cards read it. Somebody has to say why each is safe
//   node scripts/dev-test/cards-moved.js writes --db=restore_<name>
//       for each thing that happens to a finished game, written as the app writes it: every seat's card on that game kept, the write, and whether the next
//       look makes them again, and says what the same card made from scratch does; and that no other season's cards went with it. Exits 1 on a card served as it was
//
// It writes on the copy, so it refuses any database but a throwaway restore_ one on this machine; prints game ids, tables and counts, never a value.
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", "..", ".env.local"), quiet: true });
const [cmd] = process.argv.slice(2);
const opt = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const url = new URL(process.env.AUTH_DATABASE_URL);
const db = opt("db", "");
if (!/^restore_\w+$/.test(db) || !/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("--db=restore_<name>, on this machine");
url.pathname = `/${db}`;
process.env.AUTH_DATABASE_URL = url.toString();
for (const k of ["VAPID_PRIVATE_KEY", "ANTHROPIC_API_KEY", "LLM_BROWSER_API_URL", "LLM_BROWSER_API_KEY"]) process.env[k] = "";
const { Client, Pool } = require("pg");
const read = new Map();
let now = null;
// Every query the app's own code sends, by the tables it names, while a card is being made.
for (const C of [Client, Pool]) {
  const was = C.prototype.query;
  C.prototype.query = function (q, ...rest) {
    const text = typeof q === "string" ? q : (q?.text ?? "");
    if (now) for (const m of text.matchAll(/\b(?:FROM|JOIN)\s+"?([a-z_]+)"?/gi)) read.set(m[1].toLowerCase(), (read.get(m[1].toLowerCase()) ?? new Set()).add(now));
    return was.call(this, q, ...rest);
  };
}
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db"), "next/server": path.join(__dirname, "..", "..", "db", "after-now.js") } });
const S = require("../../src/lib/game/state-logic.js");
const { pool } = jiti("../../src/lib/server/db.ts");
const { cardsFor, ALL, seasonClocks, atRest, heldFor } = jiti("../../src/lib/server/cards.ts");
const { inRequest } = jiti("../../src/lib/server/request-once.ts");
const SCREENS = ["home", "hub", "sports", "games", "episodes"];
const DAY = 86_400_000;

async function resting() {
  const { rows } = await pool.query(
    `SELECT l.id, l.state, l.couch_id, ss.id AS season, COALESCE((SELECT array_agg(m.player_id) FROM league_memberships m WHERE m.league_id = l.id AND m.player_id IS NOT NULL), '{}') AS seats
       FROM leagues l JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
      WHERE l.deleted_at IS NULL AND s.kind = 'sport' ORDER BY l.id`
  );
  const clocks = await seasonClocks([...new Set(rows.map((r) => r.season))]);
  return rows.filter((r) => heldFor(atRest(clocks.get(r.season), S.endEpisode(r.state)), Date.now()) > DAY);
}
/** Every seat's card on a game, each screen's part, as a look asks for it: how many were made. */
async function looked(g, seats = ["", ...g.seats]) {
  let made = 0;
  for (const seat of seats) for (const screen of SCREENS) made += [...(await inRequest(() => cardsFor([{ leagueId: g.id, seat, markOf: () => ALL }], {}, screen))).values()].filter((x) => x.made).length;
  return made;
}

/** Whether each seat's card as it's served now says what the same card made from scratch does, by seat and screen: where it doesn't. */
async function wrong(g) {
  const out = [];
  for (const seat of ["", ...g.seats])
    for (const screen of SCREENS) {
      const want = { leagueId: g.id, seat, markOf: () => ALL };
      const one = [...(await inRequest(() => cardsFor([want], {}, screen))).values()][0];
      const two = [...(await inRequest(() => cardsFor([{ ...want, remake: true }], { readOnly: true }, screen))).values()][0];
      // (A kept card holds whatever other screens' parts were made with it: this screen's, and Home's, are what's served.)
      const said = (x) => JSON.stringify(Object.fromEntries(Object.keys(two?.list ?? {}).map((k) => [k, x?.list?.[k]])));
      if (said(one) !== said(two)) out.push(`${seat ? "a seat" : "a watcher"}, ${screen}: ${Object.keys(two.list).filter((k) => JSON.stringify(one.list[k]) !== JSON.stringify(two.list[k])).join(", ")}`);
    }
  return out;
}

async function reads() {
  const games = await resting();
  for (const g of games)
    for (const seat of ["", ...g.seats])
      for (const screen of SCREENS) {
        now = `${g.id}|${seat}|${screen}`;
        await inRequest(() => cardsFor([{ leagueId: g.id, seat, markOf: () => ALL, remake: true }], { readOnly: true }, screen));
      }
  now = null;
  const watched = new Set((await pool.query("SELECT DISTINCT c.relname AS t FROM pg_trigger g JOIN pg_class c ON c.oid = g.tgrelid WHERE g.tgname LIKE 'cards\\_bump%'")).rows.map((r) => r.t));
  // How: a trigger on some columns alone, or one that moves only the person's version (their marks, not the game's cards), watches less than it looks.
  const how = new Map((await pool.query("SELECT c.relname AS t, string_agg(pg_get_triggerdef(g.oid), ' ; ') AS d FROM pg_trigger g JOIN pg_class c ON c.oid = g.tgrelid WHERE g.tgname LIKE 'cards\_bump%' GROUP BY 1")).rows.map((r) => [r.t, r.d]));
  const tables = new Set((await pool.query("SELECT tablename AS t FROM pg_tables WHERE schemaname = 'public'")).rows.map((r) => r.t));
  const real = [...read].filter(([t]) => tables.has(t));
  console.log(`${games.length} games; ${real.length} tables read, ${real.filter(([t]) => watched.has(t)).length} of them watched. Not watched:`);
  for (const [t, by] of real.filter(([t]) => !watched.has(t)).sort((a, b) => b[1].size - a[1].size)) console.log(`  ${t}: ${by.size} makings`);
  console.log("Watched, but in part:");
  for (const [t, by] of real.filter(([t]) => watched.has(t))) {
    const d = how.get(t);
    const part = /UPDATE OF|WHEN \(\(old\./i.test(d) ? "some columns" : /cards_bump_row\('user'/.test(d) ? "the person's version alone" : null;
    if (part) console.log(`  ${t}: ${part}, ${by.size} makings`);
  }
}

async function writes() {
  const games = await resting();
  let bad = 0;
  for (const g of games) bad += await writesOn(g, games);
  console.log(bad ? `${bad} wrong` : `${games.length} games, every write right`);
  if (bad) process.exitCode = 1;
}

/** Each write on one game (above), said in full where it isn't right, and in a line where all of them are. */
async function writesOn(g, games) {
  const end = S.endEpisode(g.state);
  const [ev] = (await pool.query("SELECT provider, league, event_id, episode FROM season_events WHERE season_id = $1 AND ($2::int IS NULL OR episode <= $2) ORDER BY episode DESC LIMIT 1", [g.season, end])).rows;
  const [member] = (await pool.query("SELECT user_id, player_id FROM league_memberships WHERE league_id = $1 AND player_id IS NOT NULL ORDER BY user_id LIMIT 1", [g.id])).rows;
  const key = [ev.provider, ev.league, ev.event_id];
  // A game it has nothing to do with: another season's, without this football game on it (two teams' seasons share the ones they play each other).
  const sharing = new Set((await pool.query("SELECT season_id FROM season_events WHERE provider = $1 AND league = $2 AND event_id = $3", key)).rows.map((x) => x.season_id));
  const far = games.find((x) => x.season !== g.season && !sharing.has(x.season));
  const [stranger] = (await pool.query('SELECT id FROM "user" u WHERE NOT EXISTS (SELECT 1 FROM league_memberships m WHERE m.league_id = $1 AND m.user_id = u.id) LIMIT 1', [g.id])).rows;
  const q = (s, p) => () => pool.query(s, p);
  const EV = "provider = $1 AND league = $2 AND event_id = $3";
  const state = async (f) => {
    const { rows } = await pool.query("SELECT state FROM leagues WHERE id = $1", [g.id]);
    f(rows[0].state);
    await pool.query("UPDATE leagues SET state = $2 WHERE id = $1", [g.id, rows[0].state]);
  };
  const things = [
    ["a stat corrected on a final (its box)", q(`UPDATE sports_events SET lines = jsonb_set(COALESCE(lines, '{}'::jsonb), '{zt}', to_jsonb(clock_timestamp())), checked_at = now() WHERE ${EV}`, key)],
    ["the final's score corrected", q(`UPDATE sports_events SET teams = teams || jsonb_build_array(jsonb_build_object('zt', clock_timestamp())) WHERE ${EV}`, key)],
    ["the game put off: not final, another day", async () => (await q(`UPDATE sports_events SET final = false, state = 'pre', called = 'postponed' WHERE ${EV}`, key)(), await q(`UPDATE season_events SET starts_at = now() + interval '3 days' WHERE ${EV} AND season_id = $4`, [...key, g.season])())],
    ["and played after all", async () => (await q(`UPDATE sports_events SET final = true, state = 'post', called = NULL WHERE ${EV}`, key)(), await q(`UPDATE season_events SET starts_at = now() - interval '9 days' WHERE ${EV} AND season_id = $4`, [...key, g.season])())],
    ["another game linked to the season", q("INSERT INTO season_events (season_id, episode, provider, league, event_id, name, starts_at) SELECT $1, max(number), 'espn', $2, $3, 'zt', now() + interval '5 days' FROM season_episodes WHERE season_id = $1", [g.season, ev.league, `zt-moved-${g.id}`])],
    ["the week turning: a seat's results shown by their age", q("UPDATE league_memberships SET results_seen_through = COALESCE(results_seen_through, 0) + 1 WHERE league_id = $1 AND user_id = $2", [g.id, member.user_id])],
    ["how far they are on the season moving", q("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, 1) ON CONFLICT (user_id, season_id) DO UPDATE SET seen_through = show_follows.seen_through + 1", [member.user_id, g.season])],
    ["somebody joining", q("INSERT INTO league_memberships (league_id, user_id, role, player_id) VALUES ($1, $2, 'member', 'zt-moved')", [g.id, stranger?.id])],
    ["somebody leaving", q("DELETE FROM league_memberships WHERE league_id = $1 AND user_id = $2", [g.id, stranger?.id])],
    ["a score they'd hidden shown", q("INSERT INTO sports_shown (user_id, league, event_id) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", [member.user_id, ev.league, ev.event_id])],
    ["and hidden again", q("DELETE FROM sports_shown WHERE user_id = $1 AND league = $2 AND event_id = $3", [member.user_id, ev.league, ev.event_id])],
    ["a score fixed by hand in the game", () => state((s) => (s.ztFixed = Date.now()))],
    ["an answer put right", async () => { const r = await pool.query("UPDATE game_answers SET answer = to_jsonb(clock_timestamp()::text) WHERE ctid = (SELECT ctid FROM game_answers WHERE league_id = $1 LIMIT 1)", [g.id]).catch((e) => ({ rowCount: 0, e })); if (!r.rowCount) return r.e ? `not tried: ${r.e.message}` : "no answers in this game"; }],
    ["the game renamed", q("UPDATE leagues SET name = name || ' zt' WHERE id = $1", [g.id])],
  ];
  let bad = 0;
  const lines = [];
  for (const [what, write] of things) {
    await looked(g);
    if (far) await looked(far);
    const still = await looked(g);
    if (still) { console.log(`LOOK  before "${what}": ${still} cards made though nothing moved`); bad++; }
    const why = await write();
    if (typeof why === "string") { lines.push(`-     ${what}: ${why}`); continue; }
    // As a person's next look is: another request, its games' versions read again.
    const made = await looked(g);
    const others = far ? await looked(far) : 0;
    const want = 1 + g.seats.length;
    const off = await wrong(g);
    const ok = !off.length && !others;
    if (!ok) bad++;
    lines.push(`${ok ? "PASS " : "FAIL "} ${what}: ${made ? `${made} parts made again on ${want} seats` : "nothing made again, and nothing it says is different"}${off.length ? `; SERVED WRONG: ${off.join(" / ")}` : ""}${others ? `, and ${others} on a game it has nothing to do with` : ""}`);
  }
  const same = lines.filter((l) => /nothing made again, and nothing/.test(l)).length;
  console.log(`game ${g.id.slice(0, 8)}: ${g.seats.length} seats, over since its week ${end}: ${lines.filter((l) => l.startsWith("PASS")).length} right (${same} with nothing to make again), ${bad} wrong${lines.some((l) => l.startsWith("-")) ? `, ${lines.filter((l) => l.startsWith("-")).map((l) => l.slice(1).trim()).join("; ")}` : ""}`);
  for (const l of lines.filter((x) => x.startsWith("FAIL"))) console.log(`  ${l}`);
  return bad;
}

const run = { reads, writes }[cmd];
if (!run) throw new Error("reads or writes");
run().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => pool.end());
