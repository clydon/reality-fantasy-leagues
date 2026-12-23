// What makes everybody's cards stale between visits (BACKLOG 742): the version counters and a fingerprint of each table they follow, a season at a time, taken
// twice and compared. Reads only (one read-only transaction); prints table and column names, season numbers and counts: nobody's names, answers or ids.
//
//   AUTH_DATABASE_URL=... node scripts/dev-test/what-moved.js take <file>        before the hourly job, then again after it into another
//   node scripts/dev-test/what-moved.js diff <before> <after>
const fs = require("fs");
const [cmd, a, b] = process.argv.slice(2);

// Each table that moves a season's version (migration 0480), by its season; the sports ones a column at a time, to name the one that changed.
const BY_SEASON = ["season_cast", "season_episodes", "season_events", "season_rule_changes", "season_decisions", "sports_matchups", "sports_slates", "trivia_questions", "outside_numbers", "card_choices"];

async function take() {
  const { Client } = require("pg");
  const c = new Client({ connectionString: process.env.AUTH_DATABASE_URL });
  await c.connect();
  const out = { at: new Date().toISOString(), seasons: {}, games: {}, people: 0, tables: {}, events: {} };
  try {
    await c.query("BEGIN READ ONLY");
    const q = async (s) => (await c.query(s)).rows;
    for (const r of await q("SELECT v.season_id AS id, v.v::int AS v, s.kind, ss.season_number AS n FROM season_versions v JOIN show_seasons ss ON ss.id = v.season_id JOIN shows s ON s.id = ss.show_id")) out.seasons[r.id] = [r.v, `${r.kind} ${r.n}`];
    for (const r of await q("SELECT league_id AS id, v::int AS v FROM league_versions")) out.games[r.id] = r.v;
    out.people = (await q("SELECT COALESCE(sum(v), 0)::int AS v FROM user_versions"))[0].v;
    const cols = {};
    for (const r of await q("SELECT table_name AS t, column_name AS c FROM information_schema.columns WHERE table_schema = 'public'")) (cols[r.t] ??= []).push(r.c);
    for (const t of BY_SEASON) {
      if (!cols[t]?.includes("season_id")) continue;
      out.tables[t] = {};
      for (const r of await q(`SELECT season_id AS id, ${cols[t].map((c) => `md5(string_agg(md5(COALESCE("${c}"::text, '')), '' ORDER BY md5(x::text))) AS "${c}"`).join(", ")} FROM ${t} x WHERE season_id IS NOT NULL GROUP BY season_id`)) out.tables[t][r.id] = r;
    }
    for (const t of ["sports_events", "sports_plays"])
      if (cols[t]) for (const r of await q(`SELECT ${cols[t].map((c) => `md5("${c}"::text) AS "${c}"`).join(", ")}, league || ' ' || event_id AS id FROM ${t} WHERE (provider, league, event_id) IN (SELECT provider, league, event_id FROM season_events)`)) out.events[`${t} ${r.id}`] = r;
    await c.query("ROLLBACK");
  } finally {
    await c.end();
  }
  fs.writeFileSync(a, JSON.stringify(out));
  console.log(`taken ${out.at}: ${Object.keys(out.seasons).length} seasons, ${Object.keys(out.games).length} games`);
}

function diff() {
  const [x, y] = [a, b].map((f) => JSON.parse(fs.readFileSync(f, "utf8")));
  console.log(`${x.at} to ${y.at}`);
  const moved = Object.entries(y.seasons).filter(([id, [v]]) => (x.seasons[id]?.[0] ?? 0) !== v);
  console.log(`${moved.length} seasons moved: ${moved.map(([id, [v, n]]) => `${n} by ${v - (x.seasons[id]?.[0] ?? 0)}`).join(", ") || "none"}`);
  console.log(`${Object.entries(y.games).filter(([id, v]) => (x.games[id] ?? 0) !== v).length} games moved; people's versions by ${y.people - x.people}`);
  const say = (what, was, is) => {
    const cols = {};
    for (const [id, r] of Object.entries(is)) for (const k of Object.keys(r)) if (k !== "id" && was[id]?.[k] !== r[k]) cols[was[id] ? k : "(a new row)"] = (cols[was[id] ? k : "(a new row)"] ?? 0) + 1;
    if (Object.keys(cols).length) console.log(`  ${what}: ${Object.entries(cols).map(([k, n]) => `${k} ×${n}`).join(", ")}`);
  };
  for (const t of Object.keys(y.tables)) say(t, x.tables[t] ?? {}, y.tables[t]);
  for (const t of ["sports_events", "sports_plays"]) say(t, ...[x, y].map((z) => Object.fromEntries(Object.entries(z.events).filter(([k]) => k.startsWith(`${t} `)))));
}

if (cmd === "take" && a) take().catch((e) => { console.error(e.message); process.exit(1); });
else if (cmd === "diff" && a && b) diff();
else throw new Error("take <file>, or diff <before> <after>");
