// ONE-TIME (the user, 2026-12-02, about the couch's Outlast game): a running draft's finale predictions cut to "Who wins?" alone,
// opening late. "Who makes the final three?" is dropped (by the finale you nearly know it), and "Who wins?" becomes the game's own
// question (same points, still locking as the finale starts) that opens only once you've seen the episode before the finale
// (`opens: { last: 1 }`, AnswerLogic.opensAfter). Nothing in Game settings changes a game's questions once it has started, so this
// is a data job, kept in scripts/ beside the other one-offs, not the test bank.
//
//   node scripts/finale-winner-only.js --code=<join code> [--last=1] [--db=<local database>] [--production] [--yes]
//
// Without --yes it's a dry run: what the game asks now, how many finale picks are in (counts only), the questions it would ask,
// and whether the game's own check takes them. --yes writes it through the app's own league write (db.ts withLeagueLock and
// RosterLogic.setGame with the show's ctx), with a line in the game's Recent changes. A "Who wins?" pick already made carries over
// into game_answers; a final-three pick is dropped (no points are given before the finale, so no total moves).
// The database: AUTH_DATABASE_URL (.env.local's, local), or with --db its database name swapped on the same local server. A host
// that isn't local is refused unless --production says so (AUTH_DATABASE_URL set by a clipboard window, never typed on the
// command line: .session-loop/finale-winner-prod.ps1). Prints counts and question words only, never a name or an id.
require("dotenv").config({ path: ".env.local", quiet: true });
const path = require("path");

const args = process.argv.slice(2);
const opt = (k) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || null;
const has = (k) => args.includes(`--${k}`);
const code = opt("code");
const last = Number(opt("last") || 1);
if (!code) throw new Error("--code=<the game's join code> is required");
const LOCAL = /@(localhost|127\.0\.0\.1|\[::1\])[:/]/;
let url = process.env.AUTH_DATABASE_URL || "";
if (opt("db")) {
  if (!LOCAL.test(url)) throw new Error("--db swaps the database on the local server only");
  const u = new URL(url);
  u.pathname = `/${opt("db")}`;
  url = u.toString();
}
if (!url) throw new Error("no AUTH_DATABASE_URL");
if (!LOCAL.test(url) && !has("production")) throw new Error("that database isn't local: say --production to write production");
process.env.AUTH_DATABASE_URL = url;
// Nothing spends or sends: no AI keys, no pushes, no email.
for (const k of ["ANTHROPIC_API_KEY", "OPENAI_API_KEY", "XAI_API_KEY", "GEMINI_API_KEY", "VAPID_PRIVATE_KEY", "NEXT_PUBLIC_VAPID_PUBLIC_KEY", "RESEND_API_KEY", "LLM_BROWSER_API_URL"]) delete process.env[k];

const root = path.join(__dirname, "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src"), "@db": path.join(root, "db") } });
const StateLogic = jiti("../src/lib/game/state-logic.js");
const Spec = jiti("../src/lib/game/game-spec/schema.js");
const { pool, withLeagueLock } = jiti("../src/lib/server/db.ts");
const { questionContext } = jiti("../src/lib/server/answers.ts");
const { plainChange } = jiti("../src/lib/server/change-log.ts");

/** The finale picks as one question: "Who wins?" at the finale predictions' points, open for the last `last` episodes. */
const winnerOnly = (f) => ({ ...Spec.finaleQuestions(f)[1], opens: { last } });

async function main() {
  console.log(`[finale] on ${LOCAL.test(url) ? `local ${new URL(url).pathname.slice(1)}` : "production"}${has("yes") ? "" : " (dry run)"}`);
  const { rows } = await pool.query(
    `SELECT l.id, l.created_by, l.state, ss.id AS season_id FROM leagues l
       LEFT JOIN shows s ON s.slug = l.state->'settings'->>'showId'
       LEFT JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.state->'settings'->>'wikiSeason'
      WHERE l.join_code = $1 AND l.deleted_at IS NULL`,
    [code]
  );
  if (rows.length !== 1) throw new Error(`${rows.length} games have that join code`);
  const { id, created_by: by, state, season_id: seasonId } = rows[0];
  if (!seasonId) throw new Error("the game's season isn't in the catalog");
  const g = StateLogic.gameOf(state);
  const f = StateLogic.finaleOfGame(state);
  console.log(`[finale] a ${g.get.by} game; it asks: ${(g.ask || []).map((q) => `"${q.ask}"`).join(", ") || "nothing"}`);
  if (!f) throw new Error("it has no finale predictions (already changed, or never had them): nothing to do");
  if (g.ask.length !== 2) throw new Error("it asks more than its finale predictions: this job only handles those two");
  const picks = state.finalePredictions || [];
  const top3 = picks.filter((p) => (p.top3 || []).some(Boolean)).length;
  const winners = picks.filter((p) => p.winner);
  const { rows: stored } = await pool.query("SELECT count(*)::int AS n FROM game_answers WHERE league_id = $1 AND question = 'winner'", [id]);
  console.log(`[finale] picks in: ${top3} final-three, ${winners.length} who-wins (carried over); game_answers already: ${stored[0].n}`);
  if (stored[0].n) throw new Error("game_answers already has who-wins answers for this game: look before going on");
  const ask = [winnerOnly(f)];
  console.log(`[finale] it would ask: ${JSON.stringify(ask)}`);
  const ctx = await questionContext(id, seasonId);
  const trial = structuredClone(state);
  const problems = StateLogic.setGame(trial, { ...StateLogic.gameOf(trial), ask }, { ctx });
  if (problems.length) throw new Error(`the game's check refuses it: ${JSON.stringify(problems)}`);
  console.log("[finale] the game's check takes it");
  if (!has("yes")) return;
  const text = `Finale picks: "Who makes the final three?" is off, and "${ask[0].ask}" opens once you've seen the episode before the finale`;
  await withLeagueLock(
    id,
    async (s, client) => {
      const p = StateLogic.setGame(s, { ...StateLogic.gameOf(s), ask }, { ctx });
      if (p.length) throw new Error(`refused under the lock: ${JSON.stringify(p)}`);
      for (const w of winners) {
        await client.query(
          "INSERT INTO game_answers (league_id, player_id, question, episode, answer, answered_by, late, changes) VALUES ($1, $2, 'winner', 0, $3::jsonb, NULL, 0, 0) ON CONFLICT DO NOTHING",
          [id, w.playerId, JSON.stringify(w.winner)]
        );
      }
    },
    () => plainChange(by, "settings", text)
  );
  // Read back as the game reads it (StateLogic.gameOf: a game's spec isn't always stored at settings.game).
  const after = await pool.query("SELECT state FROM leagues WHERE id = $1", [id]);
  console.log(`[finale] written: it asks ${(StateLogic.gameOf(after.rows[0].state).ask || []).map((q) => `"${q.ask}"${q.opens ? ` (opens for the last ${q.opens.last})` : ""}`).join(", ")}`);
}

main()
  .catch((e) => {
    console.error(`[finale] ${e.message}`);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
