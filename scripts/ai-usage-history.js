/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// The bot's real run history, totals only (docs/AI-USAGE.md, "What it costs today"): how many times each kind of research run
// asked, for how long and how much it stored, by show-season, episode and kind, from production's bot_research_runs. The report
// in that doc was rebuilt from schedules, because no backup before 2026-12-21 holds the runs; this counts them.
//
// Read-only and totals only: one BEGIN READ ONLY transaction with a statement timeout, two grouped queries. The text a run holds
// (its answer, its message) is measured by the database and never sent here; nor is anyone's name or id, a couch or a game. What
// comes back is a show's name and season number, an episode, a kind, and counts.
//
//   AI_HISTORY_DATABASE_URL=<production>  node scripts/ai-usage-history.js [--out=<file.json>]
//     Run through .session-loop/ai-usage-history-window.ps1, which takes the string from the clipboard; never put it in a file.
//     Any database that isn't production's compute is refused before connecting.
//   node scripts/ai-usage-history.js --local-test=restore_<name> [--out=<file.json>]
//     A restore on the local server instead (AUTH_DATABASE_URL's login), for scripts/dev-test/check-ai-usage-history.js. The saved
//     totals say they're a test's.
//
// The saved file feeds the cost report: node scripts/dev-test/ai-baseline.js --db=restore_<name> --from=<file.json>.
//
// What it counts, for a kind on an episode:
//   runs         every try
//   failed       tries that ended without what they were for (asked again later, mostly); some of them did get an answer
//   unfinished   tries that never ended (still going, or cut off)
//   noAnswer     failed tries that stored nothing: the bot was down or busy, the answer couldn't be read, or it was too early to ask
//   missing      full runs asked for just what's missing (their result lists the questions asked: `only`). One that failed outright
//                stored no result, so it can't be told apart and isn't counted here
//   nothingAsked runs that asked the AI nothing: every question had an answer, or the squares, card or calls were there already
//   seconds      how long they took, summed
//   resultChars, messageChars   what they stored, summed: the parsed answer, and the line said about it
//   answers, answerChars        the runs that asked and stored an answer, and those answers alone, summed. A full run stores only
//                counts, its answer being the episode's research (researchChars)
const fs = require("fs");
const { Pool } = require("pg");

const PRODUCTION = "ep-empty-star-b42m1jue";
const TIMEOUT_MS = 30_000;
const COUNTS = ["runs", "failed", "unfinished", "noAnswer", "missing", "nothingAsked", "seconds", "resultChars", "messageChars", "answers", "answerChars"];

/** The connection string this may read, or a refusal that never repeats the string. Pure. */
function target(raw, localTest = null, localBase = "") {
  let url;
  try {
    url = new URL(localTest === null ? raw : localBase);
  } catch {
    throw new Error(localTest === null ? "that isn't a connection string: nothing ran" : "AUTH_DATABASE_URL isn't set (.env.local)");
  }
  // pg lets a string's own ?host= win over its host: one that names another isn't read.
  for (const k of ["host", "hostaddr", "port", "user", "password", "options"]) if (url.searchParams.has(k)) throw new Error(`refused: the connection string sets its own ${k}`);
  if (localTest !== null) {
    if (!/^restore_[a-z0-9_]+$/.test(localTest)) throw new Error("--local-test takes a local restore's name: restore_<name>");
    if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(url.hostname)) throw new Error("--local-test runs on the local server only");
    url.pathname = `/${localTest}`;
    return { url: url.toString(), source: `test:${localTest}` };
  }
  const compute = url.hostname.split(".")[0].replace(/-pooler$/, "");
  if (!/^postgres(ql)?:$/.test(url.protocol) || compute !== PRODUCTION || !url.hostname.endsWith(".neon.tech")) throw new Error(`refused: ${compute || "that"} isn't production's compute. Nothing ran`);
  // What pg does with Neon's own sslmode=require today, said in full (else it prints a page of warning).
  url.searchParams.set("sslmode", "verify-full");
  return { url: url.toString(), source: "production" };
}

const KIND_ROWS = `
  WITH o AS (
    SELECT season_id, episode_number, kind, ok, seconds, length(message) AS said, length(result::text) AS size,
           CASE WHEN jsonb_typeof(result) = 'object' THEN result ELSE '{}'::jsonb END AS o
      FROM bot_research_runs),
  r AS (
    SELECT season_id, episode_number, kind, ok, seconds, said, size, o ? 'only' AS missing,
           (o @> '{"kept": true}' OR o @> '{"out": true}' OR coalesce(o->'only' = '[]'::jsonb, false) OR coalesce(o->'asked' = '[]'::jsonb, false)) AS nothing
      FROM o)
  SELECT s.slug, s.name, ss.season_number AS season, r.episode_number AS episode, r.kind,
         count(*)::int AS "runs",
         count(*) FILTER (WHERE r.ok = false)::int AS "failed",
         count(*) FILTER (WHERE r.ok IS NULL)::int AS "unfinished",
         count(*) FILTER (WHERE r.ok = false AND r.size IS NULL)::int AS "noAnswer",
         count(*) FILTER (WHERE r.missing)::int AS "missing",
         count(*) FILTER (WHERE r.nothing)::int AS "nothingAsked",
         round(coalesce(sum(r.seconds), 0))::int AS "seconds",
         coalesce(sum(r.size), 0)::int AS "resultChars",
         coalesce(sum(r.said), 0)::int AS "messageChars",
         count(r.size) FILTER (WHERE NOT r.nothing)::int AS "answers",
         coalesce(sum(r.size) FILTER (WHERE NOT r.nothing), 0)::int AS "answerChars"
    FROM r JOIN show_seasons ss ON ss.id = r.season_id JOIN shows s ON s.id = ss.show_id
   GROUP BY 1, 2, 3, 4, 5 ORDER BY 2, 3, 4, 5`;
// The episode's research as it's kept now: what its full runs' answers came to, merged.
const RESEARCH_ROWS = `
  SELECT s.slug, er.season_number AS season, er.episode_number AS episode, sum(length(er.payload::text))::int AS chars
    FROM episode_research er JOIN shows s ON s.id = er.show_id
   WHERE er.source = 'combined' GROUP BY 1, 2, 3`;
const TABLE_ROW = `
  SELECT count(*)::int AS rows, pg_total_relation_size('bot_research_runs')::int AS bytes,
         to_char(min(started_at), 'YYYY-MM-DD') AS first, to_char(max(started_at), 'YYYY-MM-DD') AS last FROM bot_research_runs`;

const zero = () => Object.fromEntries(COUNTS.map((k) => [k, 0]));
const addTo = (a, b) => {
  for (const k of COUNTS) a[k] += Number(b[k]) || 0;
  return a;
};

/** The totals as saved: each show-season's episodes, each by kind. Only the fields named here are kept from a row. Pure. */
function totalsOf(rows, research = [], table = {}, about = {}) {
  const size = new Map(research.map((r) => [`${r.slug}|${r.season}|${r.episode}`, r.chars]));
  const seasons = new Map();
  for (const r of rows) {
    const key = `${r.slug}|${r.season}`;
    if (!seasons.has(key)) seasons.set(key, { slug: r.slug, name: r.name, season: r.season, episodes: [] });
    const s = seasons.get(key);
    let e = s.episodes.find((x) => x.episode === r.episode);
    if (!e) s.episodes.push((e = { episode: r.episode, researchChars: size.get(`${key}|${r.episode}`) ?? null, kinds: [] }));
    e.kinds.push({ kind: r.kind, ...addTo(zero(), r) });
  }
  return {
    format: 1,
    what: "ai-usage-history",
    source: about.source ?? null,
    at: about.at ?? null,
    table: { rows: table.rows ?? null, bytes: table.bytes ?? null, first: table.first ?? null, last: table.last ?? null },
    seasons: [...seasons.values()],
  };
}

/** Totals by kind, over some episodes. Pure. */
function byKind(episodes) {
  const out = {};
  for (const e of episodes) for (const k of e.kinds) addTo((out[k.kind] ??= zero()), k);
  return out;
}

const n = (v) => Number(v).toLocaleString("en-US");
const s = (count, word) => `${n(count)} ${word}${count === 1 ? "" : "s"}`;
/** A kind's counts in words: "3 full (1 failed, 1 missing kind), 312 s, 1,204 characters". Pure. */
function words(kind, k) {
  const aside = [k.failed && `${n(k.failed)} failed`, k.unfinished && `${n(k.unfinished)} never ended`, k.missing && `${n(k.missing)} 'missing' kind`, k.nothingAsked && `${n(k.nothingAsked)} asked nothing`].filter(Boolean);
  return `${n(k.runs)} ${kind}${aside.length ? ` (${aside.join(", ")})` : ""}, ${n(k.seconds)} s, ${s(k.resultChars, "character")}`;
}

/** The totals as printed. Pure. */
function linesOf(t) {
  const out = [];
  const all = byKind(t.seasons.flatMap((x) => x.episodes));
  const total = Object.values(all).reduce(addTo, zero());
  for (const x of t.seasons) {
    const kinds = byKind(x.episodes);
    const sum = Object.values(kinds).reduce(addTo, zero());
    out.push(`${x.name} ${x.season}: ${s(sum.runs, "run")} over ${s(x.episodes.length, "episode")}, ${n(sum.seconds)} s`);
    for (const [kind, k] of Object.entries(kinds)) out.push(`  ${words(kind, k)}`);
    for (const e of x.episodes) {
      out.push(`    Episode ${e.episode}: ${e.kinds.map((k) => words(k.kind, k)).join("; ")}${e.researchChars === null ? "" : `; its research ${s(e.researchChars, "character")}`}`);
    }
    out.push("");
  }
  out.push(`All: ${s(total.runs, "run")} on ${s(t.seasons.length, "show-season")}${t.table.first ? `, ${t.table.first} to ${t.table.last}` : ""}`);
  for (const [kind, k] of Object.entries(all)) out.push(`  ${words(kind, k)}`);
  out.push(`  The 'missing' kind (asked only for what had no answer): ${n(total.missing)} of ${n(total.runs)}`);
  out.push(`  Failed with nothing stored: ${n(total.noAnswer)}`);
  if (t.table.bytes !== null) out.push(`  The run log takes ${n(Math.round(t.table.bytes / 1024))} KB; its stored answers are ${n(Math.round(total.resultChars / 1024))} KB of text`);
  return out;
}

/**
 * One show-season's counted runs for the cost report (scripts/dev-test/ai-baseline.js --from), or null when it has none that got an
 * answer: `perEpisode`, each kind's runs an episode that an AI answered (not the ones that asked nothing, never ended or stored
 * nothing), averaged over the episodes that have a run; `answers`, each kind's mean stored answer. Pure.
 */
function countedFor(t, slug, season) {
  const x = t.seasons.find((y) => y.slug === slug && Number(y.season) === Number(season));
  if (!x) return null;
  const kinds = byKind(x.episodes);
  const perEpisode = {};
  const answers = {};
  const total = Object.values(kinds).reduce(addTo, zero());
  for (const [kind, k] of Object.entries(kinds)) {
    const answered = k.runs - k.unfinished - k.noAnswer - k.nothingAsked;
    if (answered > 0) perEpisode[kind] = answered / x.episodes.length;
    // A full run (and a tie-break, the same research) stores its counts, not its answer.
    if (k.answers && kind !== "full" && kind !== "tiebreak") answers[kind] = k.answerChars / k.answers;
  }
  return Object.keys(perEpisode).length ? { episodes: x.episodes.length, perEpisode, answers, runs: total.runs, missing: total.missing } : null;
}

/** A saved file of totals, checked. */
function readTotals(file) {
  const t = JSON.parse(fs.readFileSync(file, "utf8"));
  if (t.what !== "ai-usage-history" || t.format !== 1 || !Array.isArray(t.seasons)) throw new Error(`${file} isn't ai-usage-history.js's saved totals`);
  return t;
}

async function main() {
  const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? null;
  const localTest = arg("local-test");
  const out = arg("out");
  if (localTest !== null) require("dotenv").config({ path: ".env.local", quiet: true });
  if (localTest === null && !process.env.AI_HISTORY_DATABASE_URL) throw new Error("AI_HISTORY_DATABASE_URL isn't set: run it through .session-loop/ai-usage-history-window.ps1");
  const { url, source } = target(process.env.AI_HISTORY_DATABASE_URL, localTest, process.env.AUTH_DATABASE_URL);
  console.log(`[ai-usage-history] reading ${source === "production" ? "production" : `a test copy (${localTest})`}, read-only, totals only`);
  const pool = new Pool({ connectionString: url, max: 1, connectionTimeoutMillis: TIMEOUT_MS });
  // A dropped connection between queries is the next query's error, not a crash with the connection's details.
  pool.on("error", () => {});
  let totals;
  try {
    const db = await pool.connect();
    try {
      await db.query("BEGIN READ ONLY");
      await db.query(`SET LOCAL statement_timeout = ${TIMEOUT_MS}`);
      const { rows } = await db.query(KIND_ROWS);
      const { rows: research } = await db.query(RESEARCH_ROWS);
      const { rows: table } = await db.query(TABLE_ROW);
      totals = totalsOf(rows, research, table[0], { source, at: new Date().toISOString() });
    } finally {
      await db.query("ROLLBACK").catch(() => {});
      db.release();
    }
  } finally {
    await pool.end();
  }
  console.log("");
  for (const l of linesOf(totals)) console.log(l);
  if (out) {
    fs.writeFileSync(out, JSON.stringify(totals, null, 1) + "\n", "utf8");
    console.log(`\n[ai-usage-history] saved to ${out}`);
  }
}

module.exports = { target, totalsOf, linesOf, byKind, countedFor, readTotals, PRODUCTION };

if (require.main === module)
  main().catch((e) => {
    console.error(`[ai-usage-history] ${e.message}`);
    process.exitCode = 1;
  });
