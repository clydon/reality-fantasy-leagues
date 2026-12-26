/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: what a change to how answers are read into results would do, were every season worked out again under this tree's rules: every rulebook
// compiled again, every stored answer read again (community-results.ts restageSeason), on a throwaway copy. Nothing asks for this by itself: results
// that are in stay as they are.
//
//   node scripts/restore-leagues.js <backup> --into=restore_fix_<name>
//   node scripts/dev-test/worked-out-again.js --db=restore_fix_<name> [--shows=survivor,the-traitors] [--season=51] [--types=zeroVotesSafe,...] [--names]
//
// Twice for each season, each time put back: once with its rules as they're stored (so what reading an answer again does anyway isn't put down to the
// change), once compiled again. What's said is the second less the first: which moments go in or come out, in the last episode and before it, by season,
// and what it moves in each game that plays it (ids and seats). --names says who. A season with neither is counted only.
require("dotenv").config({ path: require("path").join(__dirname, "..", "..", ".env.local"), quiet: true });
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? null;
const DB = arg("db") ?? "";
if (!/^restore_fix_\w+$/.test(DB)) throw new Error("--db is a copy made for this (restore_fix_<name>)");
const u = new URL(process.env.AUTH_DATABASE_URL);
if (!/^(localhost|127\.0\.0\.1)$/.test(u.hostname)) throw new Error("only on a database on this machine");
u.pathname = `/${DB}`;
for (const k of ["ANTHROPIC_API_KEY", "NEXT_PUBLIC_VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "RESEND_API_KEY", "LLM_BROWSER_API_URL", "LLM_BROWSER_API_KEY"]) process.env[k] = "";
process.env.AUTH_DATABASE_URL = u.toString();
globalThis.fetch = async () => {
  throw new Error("nothing is asked of the outside here");
};
require("./next-after-stub.js").after = () => {};
const print = console.log.bind(console);
console.log = console.warn = console.info = () => {};
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src"), "@db": path.join(ROOT, "db"), "next/server": path.join(__dirname, "next-after-stub.js") } });
const S = require("../../src/lib/game/state-logic.js");
const Books = require("../../db/rulebooks.js");
const round = (n) => Math.round(Number(n) * 100) / 100;

(async () => {
  const { pool } = jiti("../../src/lib/server/db.ts");
  const { restageSeason } = jiti("../../src/lib/server/community-results.ts");
  const q = async (sql, p) => (await pool.query(sql, p)).rows;
  const shows = arg("shows")?.split(",");
  const only = arg("season");
  const types = arg("types")?.split(",");
  const seasons = (
    await q(
      `SELECT ss.id, s.slug, ss.season_number AS n, ss.rulebook_id, ss.status, (SELECT max(episode_number) FROM season_decisions d WHERE d.season_id = ss.id AND d.status = 'accepted') AS last
         FROM show_seasons ss JOIN shows s ON s.id = ss.show_id JOIN rulebooks r ON r.id = ss.rulebook_id
        WHERE r.blocks->'segments' @> '[{"decidedBy":"vote","voters":"cast"}]' AND EXISTS (SELECT 1 FROM season_decisions d WHERE d.season_id = ss.id) ORDER BY 2, 3`
    )
  ).filter((s) => (!shows || shows.includes(s.slug)) && (!only || String(s.n) === only));
  const picture = async (s) => {
    const rows = await q("SELECT episode_number AS e, kind, COALESCE(applied->>'castawayName', castaway_name) AS name, COALESCE(applied->>'eventType', event_type) AS type FROM season_decisions WHERE season_id = $1 AND status = 'accepted'", [s.id]);
    const games = await q(`SELECT id, state FROM leagues WHERE settings->>'showId' = $1 AND settings->>'wikiSeason' = $2 AND deleted_at IS NULL ORDER BY id`, [s.slug, String(s.n)]);
    return {
      results: new Set(rows.map((r) => `${r.e}|${r.kind === "event" ? r.type : r.kind}|${r.name}`)),
      games: games.map((g) => {
        const st = S.migrateLeagueState(structuredClone(g.state));
        const scored = S.computeScores(st);
        return { id: g.id, seats: st.players.map((p) => round(scored.find((r) => r.playerId === p.id)?.total ?? 0)) };
      }),
    };
  };
  // Each try in a copy of its own rows: what restaging touches is put back from what was there.
  const KEPT = ["season_decisions", "fact_sources", "episode_research", "leagues", "league_applied_decisions", "league_changes", "rulebooks", "admin_changes", "notifications"];
  await pool.query("CREATE SCHEMA IF NOT EXISTS was");
  const tables = (await q("SELECT table_name AS t FROM information_schema.tables WHERE table_schema = 'public' AND table_name = ANY($1)", [KEPT])).map((r) => r.t);
  for (const t of tables) await pool.query(`DROP TABLE IF EXISTS was.${t}; CREATE TABLE was.${t} AS SELECT * FROM public.${t}`);
  const back = async () => {
    const c = await pool.connect();
    try {
      await c.query("BEGIN; SET LOCAL session_replication_role = replica");
      for (const t of tables) await c.query(`DELETE FROM public.${t}`);
      for (const t of tables) {
        const cols = (await c.query("SELECT string_agg(quote_ident(column_name), ', ' ORDER BY ordinal_position) AS c FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1 AND is_generated = 'NEVER'", [t])).rows[0].c;
        await c.query(`INSERT INTO public.${t} (${cols}) SELECT ${cols} FROM was.${t}`);
      }
      await c.query("COMMIT");
    } catch (e) {
      await c.query("ROLLBACK");
      throw e;
    } finally {
      c.release();
    }
  };
  const tally = { seasons: 0, finales: 0, before: 0, anyway: 0, failed: [] };
  const now = new Map();
  const [asStored, again] = [new Map(), new Map()];
  for (const s of seasons) now.set(s.id, await picture(s));
  const all = async (into) => {
    for (const s of seasons)
      try {
        await restageSeason(s.id, 1, null);
        into.set(s.id, await picture(s));
      } catch (e) {
        tally.failed.push(`${s.slug} ${s.n}: ${e.message}`);
      }
  };
  await all(asStored);
  await back();
  let compiled = 0;
  for (const s of seasons) {
    const row = await Books.getRulebook(pool, s.rulebook_id);
    const r = Books.compileChain(row, row.blocks, await Books.inForceEdits(pool, row.id), row.phaseStarts || {});
    if (!r.data) tally.failed.push(`${s.slug} ${s.n}: its rulebook doesn't compile: ${r.problems[0]}`);
    else if (!Books.sameData(r.data, row.compiled)) {
      compiled++;
      await pool.query("UPDATE rulebooks SET compiled = $2::jsonb, version = version + 1 WHERE id = $1", [row.id, JSON.stringify(r.data)]);
    }
  }
  await all(again);
  await back();
  const less = (a, b) => [...a].filter((x) => !b.has(x));
  const say = (xs) => {
    const by = {};
    for (const x of xs) (by[x.split("|")[1]] ??= []).push(x);
    return Object.entries(by).map(([t, l]) => `${t} ${l.length}${process.argv.includes("--names") ? ` (${l.map((x) => `E${x.split("|")[0]} ${x.split("|")[2]}`).join(", ")})` : ""}`).join(", ");
  };
  for (const s of seasons) {
    const [a, b] = [asStored.get(s.id), again.get(s.id)];
    if (!a || !b) continue;
    tally.seasons++;
    const pick = (xs) => xs.filter((x) => !types || types.includes(x.split("|")[1]));
    const [into, out] = [pick(less(b.results, a.results)), pick(less(a.results, b.results))];
    const last = (x) => Number(x.split("|")[0]) === s.last;
    const other = less(a.results, now.get(s.id).results).length + less(now.get(s.id).results, a.results).length;
    if (other) tally.anyway++;
    if (into.some(last)) tally.finales++;
    if (into.some((x) => !last(x))) tally.before++;
    const games = b.games.flatMap((g, i) => g.seats.flatMap((p, seat) => (p !== a.games[i].seats[seat] ? [`${g.id.slice(0, 8)} seat ${seat}: ${round(p - a.games[i].seats[seat])}`] : [])));
    if (into.length || out.length || games.length || b.games.length)
      print(`${s.slug} ${s.n}${b.games.length ? ` (${b.games.length} games)` : ""}: finale in: ${say(into.filter(last)) || "none"}; earlier in: ${say(into.filter((x) => !last(x))) || "none"}; out: ${say(out) || "none"}${games.length ? `; games: ${games.join(", ")}` : b.games.length ? "; no game moves" : ""}${other ? `; reading it again changes ${other} anyway` : ""}`);
  }
  print(`\n${tally.seasons} seasons with a vote by the cast, ${compiled} rulebooks that compile to something new. The change puts something in the last episode of ${tally.finales}, and in an earlier one of ${tally.before}. Reading the answers again changes something by itself in ${tally.anyway}.`);
  for (const f of tally.failed) print(`FAILED ${f}`);
  await pool.query("DROP SCHEMA was CASCADE");
  await pool.end();
})().catch((e) => {
  process.stderr.write(`${e.stack}\n`);
  process.exitCode = 1;
});
