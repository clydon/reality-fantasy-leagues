// Dev-only world for a show's Episodes tab and Castaways' Stats (docs/PLAN-episodes-tab.md, PLAN-every-stat.md): tonight-lab-world.js's stage
// (Survivor 51 as it happened on the zt_nd couch, The Traitors 5, Below Deck 13), then what a record needs that Tonight didn't: each
// accepted result's sources (the pages that reported it), the real tribe changes (Dina, Ep 4), who was sent to Exile, who voted for
// whom, and the season's own rulebook, copied from the same local database onto the zt season.
//
//   node scripts/dev-test/episodes-lab-world.js up --stage=after|complete|traitors|below-deck [--source=restore_finale, or 5432/restore_finale on another local server]
//   node scripts/dev-test/tonight-lab-world.js down
//
// Then the server on the stage's clock (tonight-lab-world.js's header) and episodes-lab-shots.js. Reads only the show's own tables from
// --source, never a person's; writes only the zt season's rows. Local database only.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { Pool } = require("pg");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("a local database only");

(async () => {
  if (args[0] !== "up") throw new Error("usage: up --stage=after|complete|traitors|below-deck");
  const source = arg("source", "restore_finale");
  execFileSync(process.execPath, [path.join(__dirname, "tonight-lab-world.js"), "up", `--stage=${arg("stage", "complete")}`, `--source=${source}`], { stdio: "inherit" });
  const w = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "world.json"), "utf8"));
  const pool = new Pool({ connectionString: DB });
  // Another local server's by its port ("5432/restore_finale"), as real-season.js reads one.
  const from = new URL(DB);
  const [name, port] = source.split("/").reverse();
  from.pathname = `/${name}`;
  if (port) from.port = port;
  const src = new Pool({ connectionString: from.toString() });
  try {
    const zt = w.survivorSeasonId;
    const [{ id: real, rulebook_id: book }] = (await src.query("SELECT ss.id, ss.rulebook_id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = 'survivor' AND ss.season_number = 51")).rows;
    // The tribe changes: the research's, with their episode. (Ep 7's merge is the fixture's own.)
    const { rows: groups } = await src.query("SELECT episode_number, castaway_name, method FROM season_decisions WHERE season_id = $1 AND kind = 'group' AND status = 'accepted' AND episode_number < 7", [real]);
    await pool.query("DELETE FROM season_decisions WHERE season_id = $1 AND kind = 'group'", [zt]);
    for (const g of groups)
      await pool.query("INSERT INTO season_decisions (season_id, episode_number, kind, castaway_name, method, status, from_research, decided_at) VALUES ($1, $2, 'group', $3, $4, 'accepted', true, now())", [zt, g.episode_number, g.castaway_name, g.method]);
    // Who was sent to Exile, which the fixture leaves out (each episode it holds).
    await pool.query("DELETE FROM season_decisions WHERE season_id = $1 AND kind = 'exiled'", [zt]);
    const { rows: exiled } = await src.query("SELECT episode_number, castaway_name FROM season_decisions WHERE season_id = $1 AND kind = 'exiled' AND status = 'accepted' AND episode_number <= $2", [real, w.through]);
    for (const x of exiled)
      await pool.query("INSERT INTO season_decisions (season_id, episode_number, kind, castaway_name, status, from_research, decided_at) VALUES ($1, $2, 'exiled', $3, 'accepted', true, now())", [zt, x.episode_number, x.castaway_name]);
    // Who voted for whom (vote-records.ts reads it from the research's combined answer), on Survivor and on the show copied beside it.
    const copies = [["survivor", 51, zt], ...({ traitors: [["the-traitors", 5, w.seasonId]] }[w.stage] ?? [])];
    for (const [slug, n, season] of copies) {
      const { rows: [to] } = await pool.query("SELECT show_id, season_number FROM show_seasons WHERE id = $1", [season]);
      const { rows: answers } = await src.query("SELECT er.episode_number, er.payload, er.provenance FROM episode_research er JOIN shows s ON s.id = er.show_id WHERE s.slug = $1 AND er.season_number = $2 AND er.source = 'combined'", [slug, n]);
      await pool.query("DELETE FROM episode_research WHERE show_id = $1 AND season_number = $2 AND source = 'combined'", [to.show_id, to.season_number]);
      for (const a of answers)
        await pool.query("INSERT INTO episode_research (show_id, season_number, episode_number, payload, provenance, source) VALUES ($1, $2, $3, $4, $5, 'combined')", [to.show_id, to.season_number, a.episode_number, JSON.stringify(a.payload), JSON.stringify(a.provenance ?? {})]);
      console.log(`[episodes-world] ${answers.length} episodes' votes on ${slug}, ${exiled.length} sent to Exile`);
    }
    // Dina, the tribe the swap made, in each game's tribes with its colour (the site has it; the fixture starts with two).
    await pool.query(`UPDATE leagues SET state = jsonb_set(state, '{tribes}', state->'tribes' || '[{"id":"zt_dina","name":"Dina","color":"#f3214a"}]'::jsonb) WHERE state->'settings'->>'showId' = $1 AND NOT (state->'tribes' @> '[{"name":"Dina"}]'::jsonb)`, [w.show.slug]);
    // The season's own rulebook (its moments' names: "Played a Shot in the Dark", never the event's code name).
    const { rows: [rb] } = await src.query("SELECT * FROM rulebooks WHERE id = $1", [book]);
    if (rb) {
      const cols = new Map((await pool.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'rulebooks'")).rows.map((r) => [r.column_name, /json/.test(r.data_type)]));
      const row = { ...rb, season_id: zt, league_id: null, created_by: null, approved_by: null, locked_by: null };
      const entries = Object.entries(row).filter(([k]) => cols.has(k) && k !== "id" && !(/_by$/.test(k) && row[k] != null));
      await pool.query("DELETE FROM rulebooks WHERE season_id = $1 AND owner_kind = 'season'", [zt]);
      const { rows: [{ id }] } = await pool.query(
        `INSERT INTO rulebooks (${entries.map(([k]) => `"${k}"`).join(", ")}) VALUES (${entries.map((_, i) => `$${i + 1}`).join(", ")}) RETURNING id`,
        entries.map(([k, v]) => (cols.get(k) && v != null && typeof v !== "string" ? JSON.stringify(v) : v))
      );
      await pool.query("UPDATE show_seasons SET rulebook_id = $2 WHERE id = $1", [zt, id]);
      // Its in-force edits (a moment added mid-season: the Shot in the Dark).
      const { rows: edits } = await src.query("SELECT * FROM rulebook_edits WHERE rulebook_id = $1", [book]).catch(() => ({ rows: [] }));
      console.log(`[episodes-world] rulebook v${rb.version}, ${edits.length} edits`);
    }
    // Each result's sources, onto the same result.
    const { rows: facts } = await src.query("SELECT episode_number e, kind k, castaway_name n, COALESCE(event_type, '') t, sources, confidence FROM season_decisions WHERE season_id = $1 AND status = 'accepted' AND kind IN ('event', 'elimination')", [real]);
    let n = 0;
    for (const f of facts)
      n += (await pool.query("UPDATE season_decisions SET sources = $5, confidence = $6 WHERE season_id = $1 AND episode_number = $2 AND kind = $3 AND castaway_name = $4 AND ($3 <> 'event' OR event_type = $7)", [zt, f.e, f.k, f.n, f.sources, f.confidence, f.t])).rowCount;
    console.log(`[episodes-world] ${groups.length} tribe changes, sources on ${n} results`);
    // The games' results as the season gave them, never their own: the fixture starts with them in, so the first sync would mark each one the
    // game's already, and taking one out of the season would leave it there (a fix has to move it).
    const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
    const { applyDecision } = jiti("../../src/lib/game/decision-apply.ts");
    const { rows: cast } = await pool.query("SELECT id, name FROM season_cast WHERE season_id = $1", [zt]);
    const { rows: results } = await pool.query("SELECT * FROM season_decisions WHERE season_id = $1 AND status = 'accepted' ORDER BY episode_number, (kind = 'elimination') DESC, created_at", [zt]);
    const { rows: leagues } = await pool.query("SELECT id, state FROM leagues WHERE settings->>'showId' = $1", [w.show.slug]);
    let given = 0;
    for (const l of leagues) {
      for (const f of results) {
        const { detail } = applyDecision(l.state, f, cast);
        if (!detail?.preexisting) continue;
        const { preexisting, ...row } = detail;
        given += (await pool.query("INSERT INTO league_applied_decisions (league_id, decision_id, decided_at, detail) VALUES ($1, $2, $3, $4) ON CONFLICT (league_id, decision_id) DO UPDATE SET detail = EXCLUDED.detail, decided_at = EXCLUDED.decided_at", [l.id, f.id, f.decided_at, JSON.stringify(row)])).rowCount;
      }
    }
    console.log(`[episodes-world] ${given} results the games have from the season, ${leagues.length} games`);
  } finally {
    await pool.end();
    await src.end();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
