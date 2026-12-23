// Dev-only: what a rule about how results settle does to real answers (docs/PLAN-results-settle.md; the couldn't-tell change of 2026-12-23). Every episode
// of a copy of production is played again from nothing, its own answers filed one after another as if they came in tonight, through the app's own code
// (community-results.ts submitIn: filed, settled, every game on the season brought along), by this build and by another. Each episode is a transaction
// that's rolled back, so the copy is as it was after.
//
//   node scripts/restore-leagues.js <backup> --into=restore_replay
//   node scripts/dev-test/replay-answers.js --copy=restore_replay --against=<folder of another build> [--season=survivor:51,the-traitors:5] [--names]
//        [--blank=0.3 [--seed=1]] [--silent]
//
//   what stands  the results in the games at the end that only one of the builds has, by season, episode and moment, and how many of the ones each has.
//                The tie-break's answer is filed only where it would have been asked for: a question open once the others are in
//   nothing else whatever's filed on an episode, no other episode's results move, nor any game's but on that one
//   --blank      then again with that share of each answer's yes, no, counts and names put to "couldn't tell" (never who left), the same ones for both
//                builds: what stands against what the whole answers settled by this build. Lost: a result a look that couldn't tell put out. Let in: one the whole ones had out
//
//   --silent     instead: each episode as it stands, and three new answers on it, from our bot's run, the catch-up and the tie-break, that agree on everything but
//                its moments and couldn't tell any of those. This build moves nothing, in any game, but ends a question that was open and out (the tie-break's
//                look does); what the other moves is told
//
// It needs no server, reaches nothing outside this machine, and prints no name (but with --names, for reading a list by eye: never into the repo). Exits 1
// when anything else moved.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
require("dotenv").config({ path: path.join(ROOT, ".env.local"), quiet: true });
const arg = (k, d = "") => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const names = process.argv.includes("--names");
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname) || !/^restore_\w+$/.test(arg("copy"))) throw new Error("--copy=restore_<name>, on this machine");
url.pathname = `/${arg("copy")}`;
process.env.AUTH_DATABASE_URL = url.toString();
for (const k of ["ANTHROPIC_API_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY", "XAI_API_KEY", "LLM_BROWSER_API_URL", "LLM_BROWSER_API_KEY", "VAPID_PRIVATE_KEY"]) process.env[k] = "";
globalThis.fetch = () => Promise.reject(new Error("nothing outside this machine"));

const TIEBREAK = "tiebreak";
const add = (o, k, n) => (o[k] = (o[k] ?? 0) + n);
/** A build's own code: this one's, or another folder's. */
function build(root) {
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src"), "@db": path.join(root, "db"), "next/server": path.join(__dirname, "next-after-stub.js") } });
  const lib = (f) => jiti(path.join(root, "src", f));
  return { C: lib("lib/server/community-results.ts"), B: lib("lib/server/bot-results.ts"), D: lib("lib/server/season-decisions.ts"), db: lib("lib/server/db.ts"), S: jiti(path.join(root, "src/lib/game/state-logic.js")), Rules: jiti(path.join(root, "db/season-rule-changes.js")) };
}

/** The same numbers every run. */
const dice = (seed) => () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const KEEP = new Set(["name", "leftTheGame", "exitMethod", "sources", "confidence", "notableTwist", "newGroup"]);
function blanked(payload, share, seed) {
  const roll = dice(seed);
  const castaways = (payload.castaways ?? []).map((c) =>
    Object.fromEntries(Object.entries(c).map(([k, v]) => (KEEP.has(k) || v == null || v === "unknown" || roll() >= share ? [k, v] : [k, v === "yes" || v === "no" ? "unknown" : null])))
  );
  return { ...payload, castaways };
}

/** One episode played again by a build: what's in the games after, and what else moved. */
async function play(X, s, n, answers, change = (p) => p) {
  const { pool } = X.db;
  const client = await pool.connect();
  const q = async (sql, p) => (await client.query(sql, p)).rows;
  const at = [s.show_id, s.season_number, n];
  const others = () => q("SELECT id, status, fact_status, method FROM season_decisions WHERE season_id = $1 AND episode_number <> $2 ORDER BY id", [s.id, n]).then(JSON.stringify);
  try {
    await client.query("BEGIN");
    const was = await others();
    await client.query("DELETE FROM season_decisions WHERE season_id = $1 AND episode_number = $2", [s.id, n]);
    await client.query("DELETE FROM episode_research WHERE show_id = $1 AND season_number = $2 AND episode_number = $3 AND source <> 'combined'", at);
    const games = [];
    for (const l of await q(`SELECT l.id, l.state FROM leagues l WHERE l.settings->>'showId' = $1 AND l.settings->>'wikiSeason' = $2 AND l.deleted_at IS NULL AND COALESCE(l.settings->>'archivedAt', '') = ''`, [s.slug, String(s.season_number)])) {
      const state = X.S.migrateLeagueState(l.state);
      delete state.settings.revealedThroughEpisode;
      await X.D.syncLeagueDecisions(client, l.id, state, {});
      games.push({ id: l.id, state });
    }
    const format = await X.Rules.seasonFormat(pool, s.id, { episode: n });
    const strays = new Set();
    for (const [i, a] of answers.entries()) {
      const open = await q("SELECT 1 FROM season_decisions WHERE season_id = $1 AND episode_number = $2 AND (fact_status = 'disputed' OR (fact_status = 'reported' AND status = 'pending')) LIMIT 1", [s.id, n]);
      if (a.source === TIEBREAK && !open.length) continue;
      // One transaction is one moment: what came before is moved back, so each is the newest as it's filed.
      await client.query("UPDATE episode_research SET researched_at = researched_at - interval '2 hours' WHERE show_id = $1 AND season_number = $2 AND episode_number = $3 AND source <> 'combined'", at);
      const run = { showId: s.show_id, season: s.season_number, episodeNumber: n, format, castNames: a.covers.people, submitted: a.covers.kinds ? a.payload : change(a.payload, i), provenance: {} };
      const quick = !!a.covers.kinds;
      const facts = quick ? a.exits : await X.B.factsOfRun(s.id, run);
      const covers = quick ? a.covers : X.C.fullCovers ? X.C.fullCovers(run, run.submitted) : { people: run.castNames, kinds: null };
      await X.C.submitIn(client, { seasonId: s.id, episode: n, source: a.source, userId: a.submitted_by, couchId: a.couch_id, covers, facts, payload: {} });
      for (const g of games) for (const e of (await X.D.syncLeagueDecisions(client, g.id, g.state, {})).episodes) if (e !== n) strays.add(e);
    }
    const rows = await q("SELECT kind, castaway_name AS name, event_type AS event, status, fact_status FROM season_decisions WHERE season_id = $1 AND episode_number = $2 AND fact_status IS NOT NULL", [s.id, n]);
    const key = (r) => `${r.kind === "event" ? r.event : r.kind}|${r.name}`;
    return { in: new Set(rows.filter((r) => r.status === "accepted").map(key)), all: new Set(rows.map(key)), open: rows.filter((r) => r.fact_status === "disputed" || (r.fact_status === "reported" && r.status === "pending")).length, clean: (await others()) === was && !strays.size };
  } finally {
    await client.query("ROLLBACK");
    client.release();
  }
}

/** An episode as it stands, and new answers on it that couldn't tell any of its moments: which of them moved, and the games' episodes that did. */
async function silent(X, s, n, people) {
  const client = await X.db.pool.connect();
  const q = async (sql, p) => (await client.query(sql, p)).rows;
  const rows = () => q("SELECT id, kind, castaway_name, event_type, method, units, jury_votes, post_merge, status, fact_status FROM season_decisions WHERE season_id = $1 ORDER BY id", [s.id]);
  // A moment's whole standing; of anything else whether it's in, and what it says if it is (another that agrees confirms it).
  const as = (r) => JSON.stringify(r.kind === "event" || r.kind === "exiled" ? r : { ...r, fact_status: null, ...(r.status === "accepted" ? {} : { method: null }) });
  const ended = (r, to) => (r.fact_status === "disputed" || r.fact_status === "reported") && r.status === "pending" && to.fact_status === "removed";
  try {
    await client.query("BEGIN");
    await X.C.settleIn(client, s.id, n);
    const games = [];
    for (const l of await q(`SELECT l.id, l.state FROM leagues l WHERE l.settings->>'showId' = $1 AND l.settings->>'wikiSeason' = $2 AND l.deleted_at IS NULL AND COALESCE(l.settings->>'archivedAt', '') = ''`, [s.slug, String(s.season_number)])) {
      const state = X.S.migrateLeagueState(l.state);
      delete state.settings.revealedThroughEpisode;
      await X.D.syncLeagueDecisions(client, l.id, state, {});
      games.push({ id: l.id, state });
    }
    const was = await rows();
    const facts = (await q("SELECT kind, castaway_name, method, event_type, units, jury_votes, post_merge FROM season_decisions WHERE season_id = $1 AND episode_number = $2 AND status = 'accepted' AND kind NOT IN ('event', 'exiled')", [s.id, n])).map((f) => ({
      kind: f.kind, castawayName: f.castaway_name, method: f.method, eventType: f.event_type, units: f.units === null ? null : Number(f.units), juryVotes: f.jury_votes, postMerge: f.post_merge, confidence: "high",
    }));
    const asked = [...new Set(was.filter((r) => r.kind === "event").map((r) => r.event_type)), "exiled"];
    const covers = { people, kinds: null, ...(X.C.fullCovers ? { moments: { asked, unsure: Object.fromEntries(people.map((p) => [p.toLowerCase(), asked])) } } : {}) };
    let touched = 0;
    for (const source of ["autopilot", "catchup", TIEBREAK]) {
      await client.query("UPDATE episode_research SET researched_at = researched_at - interval '1 minute' WHERE show_id = $1 AND season_number = $2 AND episode_number = $3 AND source <> 'combined'", [s.show_id, s.season_number, n]);
      await X.C.submitIn(client, { seasonId: s.id, episode: n, source, userId: null, couchId: null, covers, facts, payload: {} });
      for (const g of games) touched += (await X.D.syncLeagueDecisions(client, g.id, g.state, {})).episodes.length;
    }
    const now = new Map((await rows()).map((r) => [r.id, r]));
    const moved = {};
    let questions = 0;
    for (const r of was) if (ended(r, now.get(r.id))) questions++;
    else if (as(now.get(r.id)) !== as(r)) add(moved, `${r.kind} ${r.status}/${r.fact_status} -> ${now.get(r.id).status}/${now.get(r.id).fact_status}`, 1);
    if (now.size !== was.length) moved["new ones"] = now.size - was.length;
    return { moved: Object.values(moved).reduce((t, k) => t + k, 0), what: moved, touched, questions };
  } finally {
    await client.query("ROLLBACK");
    client.release();
  }
}

const less = (a, b) => [...a].filter((x) => !b.has(x));
(async () => {
  const X = build(ROOT);
  const Y = build(path.resolve(arg("against")));
  const { pool } = X.db;
  const only = arg("season").split(",").filter(Boolean);
  const share = Number(arg("blank", "0"));
  const { rows: seasons } = await pool.query(
    `SELECT ss.id, ss.show_id, ss.season_number, s.slug FROM show_seasons ss JOIN shows s ON s.id = ss.show_id
      WHERE EXISTS (SELECT 1 FROM episode_research er WHERE er.show_id = ss.show_id AND er.season_number = ss.season_number AND er.source <> 'combined' AND er.covers->'kinds' = 'null'::jsonb) ORDER BY s.slug`
  );
  let bad = 0;
  const wrong = (what, more = "") => {
    bad++;
    console.log(`FAIL  ${what}`, more);
  };
  if (process.argv.includes("--silent")) {
    let eps = 0;
    let ended = 0;
    const said = [0, 0, 0, 0];
    for (const s of seasons.filter((x) => !only.length || only.includes(`${x.slug}:${x.season_number}`))) {
      const people = (await pool.query("SELECT name FROM season_cast WHERE season_id = $1", [s.id])).rows.map((r) => r.name);
      for (const { n } of (await pool.query("SELECT DISTINCT episode_number AS n FROM season_decisions WHERE season_id = $1 AND fact_status IS NOT NULL ORDER BY 1", [s.id])).rows) {
        const [x, y] = [await silent(X, s, n, people), await silent(Y, s, n, people)];
        eps++;
        ended += x.questions;
        [x.moved, x.touched, y.moved, y.touched].forEach((k, i) => (said[i] += k));
        if (x.moved || x.touched) wrong(`${s.slug} ${s.season_number} Ep ${n}: ${x.moved} results moved, ${x.touched} times in a game`, x.what);
      }
    }
    console.log(`${bad ? "FAIL" : "PASS"}  ${eps} episodes as they stand, three new answers on each that couldn't tell any of its moments: ${said[0]} results moved, ${said[1]} times a game${ended ? ` (${ended} questions that were open and out are settled out)` : ""}`);
    console.log(`      by the other build, ${said[2]} results moved, ${said[3]} times a game`);
    await pool.end();
    await Y.db.pool.end();
    process.exit(bad ? 1 : 0);
  }
  const all = { eps: 0, both: 0, here: 0, there: 0, open: [0, 0], blank: { whole: 0, lost: [0, 0], letIn: [0, 0] } };
  for (const s of seasons.filter((x) => !only.length || only.includes(`${x.slug}:${x.season_number}`))) {
    const { rows } = await pool.query(
      `SELECT er.episode_number AS n, er.source, er.submitted_by, er.couch_id, er.covers, er.payload,
              COALESCE((SELECT jsonb_agg(jsonb_build_object('kind', d.kind, 'castawayName', d.castaway_name, 'method', f.method, 'confidence', f.confidence)) FROM fact_sources f JOIN season_decisions d ON d.id = f.decision_id WHERE f.research_id = er.id), '[]'::jsonb) AS exits
         FROM episode_research er WHERE er.show_id = $1 AND er.season_number = $2 AND er.source NOT IN ('combined', 'hand') AND er.withdrawn_at IS NULL AND er.covers IS NOT NULL AND NOT (er.covers ? 'only') ORDER BY er.episode_number, er.researched_at`,
      [s.show_id, s.season_number]
    );
    const label = `${s.slug} ${s.season_number}`;
    const moments = { here: {}, there: {} };
    for (const n of [...new Set(rows.map((r) => r.n))]) {
      const answers = rows.filter((r) => r.n === n);
      const [x, y] = [await play(X, s, n, answers), await play(Y, s, n, answers)];
      all.eps++;
      if (!x.clean || !y.clean) wrong(`${label} Ep ${n}: something else moved`);
      const [here, there] = [less(x.in, y.in), less(y.in, x.in)];
      all.both += x.in.size - here.length;
      all.here += here.length;
      all.there += there.length;
      all.open[0] += x.open;
      all.open[1] += y.open;
      for (const [side, list] of [["here", here], ["there", there]]) for (const k of list) (moments[side][`Ep ${n} ${k.split("|")[0]}`] ??= []).push(k.split("|")[1]);
      if (share) {
        const change = (p, i) => blanked(p, share, Number(arg("seed", "1")) * 1000 + n * 10 + i);
        const [bx, by] = [await play(X, s, n, answers, change), await play(Y, s, n, answers, change)];
        all.blank.whole += x.in.size;
        for (const [i, b] of [bx, by].entries()) {
          all.blank.lost[i] += less(x.in, b.in).length;
          all.blank.letIn[i] += less(b.in, x.in).length;
          if (!b.clean) wrong(`${label} Ep ${n}, blanked: something else moved`);
        }
      }
    }
    for (const [side, what] of [["here", "in by this build alone"], ["there", "in by the other alone"]])
      for (const [k, who] of Object.entries(moments[side])) console.log(`${label} ${k}: ${who.length} ${what}${names ? ` (${who.join(", ")})` : ""}`);
  }
  console.log(`${bad ? "FAIL" : "PASS"}  ${all.eps} episodes played again by each build: no other episode's results moved, nor any game's`);
  console.log(`      ${all.both} results stand by both, ${all.here} by this build alone, ${all.there} by the other alone; still open at the end: ${all.open[0]} and ${all.open[1]}`);
  if (share) console.log(`      with ${share * 100}% of each answer put to couldn't tell: of the ${all.blank.whole} the whole answers settled in, lost ${all.blank.lost.join(" and ")}; let in that they had out, ${all.blank.letIn.join(" and ")} (this build, the other)`);
  await pool.end();
  if (Y.db.pool !== pool) await Y.db.pool.end();
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
