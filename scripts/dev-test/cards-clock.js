// Step 3's clock check (docs/PLAN-settle-once.md 3c): a card is served until its next moment (`next_at`), so nothing it says may change
// before then with nothing written. For every game on a database, every seat (and no seat) at a few marks (0, the last with results, and
// everything as it comes), each Home card (cards.ts homeList) is made now and again at moments before its next one: a minute, ten,
// an hour, halfway, a second before, and five more at random. The engine's clock is moved by a stand-in Date (Date.now and new Date());
// what the database works out with its own now() isn't moved (a sports game's lock read in SQL), so this checks the engine's clock.
// Prints the game, seat, mark, how far ahead and the first path that changed; never a value. Exits 1 on any.
//
// A deliberate exception to CLAUDE.md's testing rule (a check writes only zt- rows of its own): it checks every real game on a copy of
// production, and making a card's parts reads as a read does, which can write (air times' stamps deal secret roles, say). So it refuses
// any database but a throwaway copy made for the run, named restore_cards_<name> (CREATE DATABASE restore_cards_<name> TEMPLATE
// rfl_nights, dropped after): never rfl_nights, restore_prod or another lane's copy.
//   node scripts/dev-test/cards-clock.js --db=restore_cards_clock [--games=<id,id>] [--seed=1] [--past]
// --past also looks a day and a week past each next moment, to show the check sees the clock at all (some cards change there).
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", "..", ".env.local"), quiet: true });
const opt = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("cards-clock.js runs on a database on this machine only");
if (!/^restore_cards_\w+$/.test(opt("db", ""))) throw new Error("--db must be a throwaway copy made for this run (restore_cards_<name>): making a card can write");
url.pathname = `/${opt("db")}`;
process.env.AUTH_DATABASE_URL = url.toString();

// The engine's clock, held where the check puts it.
const Real = Date;
let held = null;
class Held extends Real {
  constructor(...a) {
    if (a.length === 0 && held !== null) super(held);
    else super(...a);
  }
  static now() {
    return held ?? Real.now();
  }
}
globalThis.Date = Held;

const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
const { homeList, ALL } = jiti("../../src/lib/server/cards.ts");
const { leagueStates } = jiti("../../src/lib/server/league-states.ts");
const { pool } = jiti("../../src/lib/server/db.ts");
const StateLogic = require("../../src/lib/game/state-logic.js");

let seed = Number(opt("seed", "1"));
const random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

function firstDifference(a, b, at = "") {
  if (a === b) return null;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return at || "(top)";
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const d = firstDifference(a[k], b[k], at ? `${at}.${k}` : k);
    if (d) return d;
  }
  return null;
}

(async () => {
  const only = opt("games") ? opt("games").split(",") : null;
  const { rows: games } = await pool.query(
    `SELECT l.id, COALESCE(json_agg(m.player_id) FILTER (WHERE m.player_id IS NOT NULL), '[]') AS seats,
            ARRAY(SELECT rm.player_id FROM league_memberships rm WHERE rm.league_id = l.id AND rm.role = 'commissioner' AND rm.player_id IS NOT NULL ORDER BY rm.player_id) AS runner_ids,
            COALESCE((SELECT json_agg(json_build_array(x.player_id, x.user_id) ORDER BY x.seat_slot, x.created_at) FROM league_memberships x
                       WHERE x.league_id = l.id AND x.player_id IS NOT NULL), '[]') AS holders
       FROM leagues l LEFT JOIN league_memberships m ON m.league_id = l.id WHERE l.deleted_at IS NULL ${only ? "AND l.id = ANY($1::uuid[])" : ""}
      GROUP BY l.id ORDER BY l.id`,
    only ? [only] : []
  );
  const states = await leagueStates(games.map((g) => g.id));
  let cards = 0;
  let checks = 0;
  let bad = 0;
  const capped = { yes: 0, no: 0 };
  let past = 0;
  for (const g of games) {
    const state = states.get(g.id);
    if (!state) continue;
    const holders = {};
    for (const [p, u] of g.holders) (holders[p] ??= []).push(u);
    const latest = StateLogic.SpoilerLogic.latestWithResults(state);
    for (const seat of ["", ...new Set(g.seats)]) {
      for (const mark of seat ? [...new Set([0, latest, ALL])] : [ALL]) {
        const now = Real.now();
        held = now;
        const first = await homeList(g.id, state, seat, () => mark, { runnerIds: g.runner_ids ?? [], holders, now });
        cards++;
        if (first.nextAt === null) {
          capped.no++;
          continue;
        }
        capped.yes++;
        const span = first.nextAt - now;
        const at = [60_000, 600_000, 3_600_000, span / 2, span - 1000, ...Array.from({ length: 5 }, () => random() * span)].filter((d) => d > 0 && d < span).sort((a, b) => a - b);
        for (const d of at) {
          held = now + d;
          const later = await homeList(g.id, state, seat, () => mark, { runnerIds: g.runner_ids ?? [], holders, now: now + d });
          checks++;
          const where = firstDifference(JSON.parse(JSON.stringify(first.list)), JSON.parse(JSON.stringify(later.list)));
          if (where) {
            bad++;
            console.log(`[cards-clock] CHANGED game=${g.id} seat=${seat || "-"} mark=${mark === ALL ? "all" : mark} at +${Math.round(d / 60000)} min of ${Math.round(span / 60000)}: ${where}`);
            break;
          }
        }
        // --past: the check can see a change at all: past the next moment (a day, a week), some cards say something else.
        if (process.argv.includes("--past")) {
          for (const d of [span + 86_400_000, span + 7 * 86_400_000]) {
            held = now + d;
            const later = await homeList(g.id, state, seat, () => mark, { runnerIds: g.runner_ids ?? [], holders, now: now + d });
            if (firstDifference(JSON.parse(JSON.stringify(first.list)), JSON.parse(JSON.stringify(later.list)))) {
              past++;
              break;
            }
          }
        }
        held = null;
      }
    }
  }
  if (process.argv.includes("--past")) console.log(`[cards-clock] past their next moment (a day or a week on), ${past} of ${capped.yes} cards say something else`);
  console.log(`[cards-clock] ${cards} cards, ${capped.yes} with a next moment (${capped.no} without: nothing to come), ${checks} later moments checked, ${bad} changed early`);
  await pool.end();
  process.exitCode = bad ? 1 : 0;
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
