// Dev-only: what each possible finale does to every game on a season, on a restored copy of production (restore-leagues.js
// --into=restore_<name>), through the app's own results path. For each finishing order of whoever is still in, it files the
// finale as accepted results (season_decisions, the shape a taped Survivor finale has: the last one standing "Sole Survivor",
// the next two "Lost Final Tribal (Jury Vote)", the next "Lost Fire-Making", the rest "Voted Out"), runs syncSeasonLeagues (what
// accepting results runs), reads every game's table as its screens do (league-states.ts, answer-points.ts asItStands, then
// StateLogic.computeScores), then takes the finale out again the same way (deleting the rows and syncing undoes them) and checks
// every game's state is byte for byte where it started. Nothing is left behind; a run that stops part way is undone by `--undo`.
//
//   node scripts/dev-test/finale-scenarios.js --db=restore_finale --season=<season id> --ep=13 [--all | --order=W,2nd,3rd,...]
//        [--votes=5,3,0] [--games=CODE,CODE] [--out=.ui-atlas/finale/scenarios.md]
//   node scripts/dev-test/finale-scenarios.js --db=restore_finale --season=<id> --ep=13 --undo   takes out any finale it left
//   --order=… --keep   leaves that one finale filed, for the screens (finale-looks.js night); --undo takes it out
//
//   --all       every order of who's still in (5 left: 120 orders), summarized by who wins the show: each game's winner(s) under
//               every order with that winner, and each player's best and worst total and place.
//   --order     one order, winner first; prints each game's whole table.
//   --votes     jury votes for the winner, 2nd, 3rd (the jury-vote moments: a vote's points, zero votes).
//   --games     join codes to report (default: every game on the season with a seat).
// No moments besides the exits are filed (no immunity, fire-making win or idol): a lineup game that scores those can add their points
// on top; the report says which moments its scoring counts.
//
// Needs: a restore_* database on the local server (AUTH_DATABASE_URL's login; only the database name changes). Refuses any other.
// Names in its output are the copy's (real people's): it writes only to the terminal and .ui-atlas (gitignored), never commit it.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const path = require("path");
const fs = require("fs");
const { Pool } = require("pg");

const arg = (k, d = null) => {
  const a = process.argv.find((x) => x.startsWith(`--${k}=`));
  return a ? a.slice(k.length + 3) : process.argv.includes(`--${k}`) ? true : d;
};
const dbName = arg("db");
if (!dbName || !/^restore_[a-z0-9_]+$/.test(dbName)) throw new Error("--db=restore_<name>: a restored copy only");
const base = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(base)) throw new Error("the local database server only");
const DB = base.replace(/\/[^/?]+(\?|$)/, `/${dbName}$1`);
process.env.AUTH_DATABASE_URL = DB; // the server modules below read it on load
const S = require("../../src/lib/game/state-logic.js");
const jiti = require("jiti")(__filename, {
  alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db"), "next/server": path.join(__dirname, "next-after-stub.js") },
});

const season = arg("season");
const ep = Number(arg("ep"));
if (!season || !Number.isInteger(ep)) throw new Error("--season=<id> --ep=<finale episode>");
const votes = String(arg("votes", "5,3,0")).split(",").map(Number);
const TAG = "zt-finale-scenario"; // the rows this tool files carry it in sources

const first = (n) => String(n || "").split(/\s+/)[0];
function permutations(xs) {
  if (xs.length <= 1) return [xs];
  return xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p]));
}
function methodFor(place, left) {
  if (place === 1) return "Sole Survivor";
  if (place <= 3 && left >= 3) return "Lost Final Tribal (Jury Vote)";
  if (place === 4 && left >= 4) return "Lost Fire-Making";
  return "Voted Out";
}

(async () => {
  const pool = new Pool({ connectionString: DB });
  const { syncSeasonLeagues } = jiti("../../src/lib/server/season-decisions.ts");
  const { leagueStates } = jiti("../../src/lib/server/league-states.ts");
  const { asItStands } = jiti("../../src/lib/server/answer-points.ts");
  const q = (sql, p) => pool.query(sql, p);

  // Taken out as the app takes a result out: rejected, then synced (each game undoes what it applied), then deleted. Deleting
  // first would take each game's ledger of it too (league_applied_decisions cascades), leaving the exits in every state.
  const undo = async () => {
    const { rowCount } = await q(`UPDATE season_decisions SET status='rejected', decided_at=now() WHERE season_id=$1 AND episode_number=$2 AND $3 = ANY(sources)`, [season, ep, TAG]);
    if (rowCount) await syncSeasonLeagues(season, null, { noCorrections: true });
    await q(`DELETE FROM season_decisions WHERE season_id=$1 AND episode_number=$2 AND $3 = ANY(sources)`, [season, ep, TAG]);
    return rowCount;
  };
  try {
    if (arg("undo")) {
      console.log(`took out ${await undo()} finale row(s)`);
      return;
    }
    const left = await stillIn(q, season);
    if (left.length < 2) throw new Error(`only ${left.length} still in`);
    const games = await gamesOn(q, season, arg("games"));
    const hashes = async () => new Map((await q("SELECT id, md5(state::text) h FROM leagues WHERE id = ANY($1::uuid[])", [games.map((g) => g.id)])).rows.map((r) => [r.id, r.h]));
    await syncSeasonLeagues(season, null, { noCorrections: true }); // whatever's pending first, so 'before' is a settled state
    const before = await hashes();
    const baseline = await tablesOf(games, leagueStates, asItStands);
    const orders = arg("order") ? [String(arg("order")).split(",").map((x) => matchName(x, left))] : arg("all") ? permutations(left) : null;
    if (!orders) throw new Error("--all or --order=W,2nd,...");
    console.log(`${left.length} still in: ${left.join(", ")}. ${orders.length} order(s); games: ${games.map((g) => `${g.code} ${g.name}`).join(" · ")}`);
    const results = [];
    for (const order of orders) {
      // Filed in the order they go out: the last place first, the winner last.
      const n = order.length;
      for (let place = n; place >= 1; place--) {
        const name = order[place - 1];
        const jv = place <= 3 && n >= 3 ? (votes[place - 1] ?? 0) : null;
        await q(
          `INSERT INTO season_decisions (season_id, episode_number, kind, castaway_name, method, event_type, status, from_research, decided_at, created_at, post_merge, jury_votes, sources)
           VALUES ($1,$2,'elimination',$3,$4,'','accepted',true, now(), now() + ($5 || ' milliseconds')::interval, true, $6, ARRAY[$7]::text[])`,
          [season, ep, name, methodFor(place, n), String(n - place), jv, TAG]
        );
      }
      await syncSeasonLeagues(season, null, { noCorrections: true });
      results.push({ order, tables: await tablesOf(games, leagueStates, asItStands) });
      if (!(arg("keep") && orders.length === 1)) await undo();
    }
    if (arg("keep") && orders.length === 1) console.log("kept: the finale stays filed (take it out with --undo)");
    const after = arg("keep") && orders.length === 1 ? before : await hashes();
    const moved = games.filter((g) => before.get(g.id) !== after.get(g.id));
    console.log(moved.length ? `WARNING: ${moved.length} game(s) not back where they started: ${moved.map((g) => g.code).join(", ")}` : "every game back where it started (state hashes equal)");
    const md = report(results, games, left, baseline);
    console.log(md);
    const out = arg("out");
    if (out) {
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, md);
      console.log(`written to ${out}`);
    }
  } catch (e) {
    console.error(e);
    await undo().catch(() => {});
    process.exitCode = 1;
  } finally {
    await pool.end();
    const { pool: serverPool } = jiti("../../src/lib/server/db.ts");
    await serverPool?.end?.().catch(() => {});
  }
})();

async function tablesOf(games, leagueStates, asItStands) {
  const states = await leagueStates(games.map((g) => g.id));
  const tables = {};
  for (const g of games) {
    const st = states.get(g.id);
    if (!st) continue;
    const { state } = await asItStands(g.id, st);
    tables[g.code] = S.computeScores(state).map((r) => ({ id: r.playerId, name: first(state.players.find((p) => p.id === r.playerId)?.name), total: r.total, key: JSON.stringify(S.rankKey(state, r)) }));
  }
  return tables;
}

async function stillIn(q, seasonId) {
  const { rows } = await q(
    `SELECT c.name FROM season_cast c WHERE c.season_id=$1 AND NOT EXISTS (
       SELECT 1 FROM season_decisions d WHERE d.season_id=$1 AND d.castaway_name=c.name AND d.kind='elimination' AND d.status='accepted')
     ORDER BY c.name`,
    [seasonId]
  );
  return rows.map((r) => r.name);
}
async function gamesOn(q, seasonId, codes) {
  const { rows: s } = await q("SELECT sh.slug, s.season_number FROM show_seasons s JOIN shows sh ON sh.id=s.show_id WHERE s.id=$1", [seasonId]);
  const { rows } = await q(
    `SELECT id, join_code AS code, name FROM leagues WHERE deleted_at IS NULL AND state->'settings'->>'showId'=$1 AND state->'settings'->>'wikiSeason'=$2
       AND jsonb_array_length(coalesce(state->'players','[]'::jsonb)) > 0 ORDER BY created_at`,
    [s[0].slug, String(s[0].season_number)]
  );
  const want = codes ? String(codes).split(",") : null;
  return rows.filter((r) => !want || want.includes(r.code));
}
function matchName(x, left) {
  const hit = left.find((n) => n.toLowerCase().startsWith(String(x).toLowerCase().trim()));
  if (!hit) throw new Error(`${x}: not still in (${left.join(", ")})`);
  return hit;
}

function report(results, games, left, baseline) {
  const lines = ["# Finale scenarios", "", "Before the finale (through the last episode with results):", ""];
  for (const g of games) if (baseline[g.code]) lines.push(`- ${g.code} ${g.name}: ${baseline[g.code].map((x) => `${x.name} ${x.total}`).join(" · ")}`);
  lines.push("");
  if (results.length === 1) {
    const r = results[0];
    lines.push(`Order: ${r.order.map((n, i) => `${i + 1}. ${n}`).join(" · ")}`, "");
    for (const g of games) {
      const t = r.tables[g.code];
      if (!t) continue;
      lines.push(`## ${g.code} ${g.name}`, "", ...t.map((x, i) => `${i + 1}. ${x.name} ${x.total}`), "");
    }
    return lines.join("\n");
  }
  for (const g of games) {
    lines.push(`## ${g.code} ${g.name}`, "", "| Show's winner | Game won by (orders) | Totals, lowest to highest |", "|---|---|---|");
    for (const w of left) {
      const mine = results.filter((r) => r.order[0] === w && r.tables[g.code]);
      if (!mine.length) continue;
      const winners = new Map();
      const span = new Map();
      for (const r of mine) {
        const t = r.tables[g.code];
        const top = t.filter((x) => x.key === t[0].key).map((x) => x.name).join(" + ");
        winners.set(top, (winners.get(top) ?? 0) + 1);
        for (const x of t) {
          const s = span.get(x.name) ?? { lo: Infinity, hi: -Infinity };
          s.lo = Math.min(s.lo, x.total);
          s.hi = Math.max(s.hi, x.total);
          span.set(x.name, s);
        }
      }
      const won = [...winners].sort((a, b) => b[1] - a[1]).map(([who, n]) => `${who} (${n} of ${mine.length})`).join(", ");
      const totals = [...span].map(([n, s]) => `${n} ${s.lo === s.hi ? s.lo : `${s.lo} to ${s.hi}`}`).join(" · ");
      lines.push(`| ${w} | ${won} | ${totals} |`);
    }
    lines.push("");
  }
  return lines.join("\n");
}
