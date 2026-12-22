// Step 3's clock check (docs/PLAN-settle-once.md 3c): a card is served until its next moment (`next_at`), so nothing it says may change
// before then with nothing written, nor may anything come due that a look would settle (a miss settles its game first: league-read.ts
// settleLeague; a card served instead settles nothing). For every game on a database, every seat (and no seat) at a few marks (0, the
// last with results, and everything as it comes), each card, Home's part, the hub's, the sports results', the Games tab's and the episodes read's with its column (cards.ts homeList, with what its making
// reads beside the state: cardContexts) is made now
// and again at moments before its next one: a minute, ten, an hour, halfway, a second before, and five more at random; and at each,
// whether the game has anything to settle (settleDue), where it had nothing now. The engine's clock is moved by a stand-in Date
// (Date.now and new Date()); what the database works out with its own now() isn't moved (a sports game's lock read in SQL), so this
// checks the engine's clock. A card with no next moment (final, or nothing to come) is looked at a day and a week on the same way: it's
// kept until something's written, so nothing it says may change by the clock alone. Prints the game, seat, mark, how far ahead and the
// first path that changed (or "settle"); never a value. Exits 1 on any. It adds games of its own first (clock-world.js: the fourth review's, a moment no state holds a few hours off, as an
// own-pace sports floor's and a results' turn), says how they fared, and removes them after.
//
// A deliberate exception to CLAUDE.md's testing rule (a check writes only zt- rows of its own): it checks every real game on a copy of
// production, and making a card's parts reads as a read does, which can write (air times' stamps deal secret roles, say). So it refuses
// any database but a throwaway copy made for the run, named restore_cards_<name> (CREATE DATABASE restore_cards_<name> TEMPLATE
// rfl_nights, dropped after): never rfl_nights, restore_prod or another lane's copy.
//   node scripts/dev-test/cards-clock.js --db=restore_cards_clock [--games=<id,id>] [--seed=1] [--past] [--parts=home,games,episodes]
// --past also looks a day and a week past each next moment, to show the check sees the clock at all (some cards change there).
// --parts makes each card with those screens' parts alone (cards.ts partsFor: a screen whose setting is off has none), as a server
// with the others off makes it (Home's are every card's); by default every screen's. A card's next moment mustn't hang on another
// screen's part being made (the review of `episodes` and a game's page, finding 1: --parts=home,games,episodes).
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
const { homeList, cardContexts, ALL } = jiti("../../src/lib/server/cards.ts");
const { settleDue } = jiti("../../src/lib/server/league-read.ts");
const { leagueStates } = jiti("../../src/lib/server/league-states.ts");
const { pool } = jiti("../../src/lib/server/db.ts");
const world = require("./clock-world");
const StateLogic = require("../../src/lib/game/state-logic.js");

const parts = opt("parts") ? new Set(opt("parts").split(",")) : undefined;
// Home's sheet move (cards.ts HomeList sheetMove) said too, at the card's own mark (its account's season mark taken as the card's): it's
// Home's part, so every card with a sheet still asking says it, and it mustn't change before the card's next moment either.
const sheetAt = (mark) => ({ sheet: "home", seasonMark: () => Promise.resolve(mark === ALL ? Number.POSITIVE_INFINITY : mark) });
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
  await world.down(pool);
  const w = await world.up(pool);
  const ours = new Map(Object.entries(w.games).map(([k, id]) => [id, k]));
  const fared = new Map([...ours.values()].map((k) => [k, { cards: 0, early: 0, nextIn: [] }]));
  const only = opt("games") ? [...opt("games").split(","), ...ours.keys()] : null;
  const { rows: games } = await pool.query(
    `SELECT l.id, COALESCE(json_agg(m.player_id) FILTER (WHERE m.player_id IS NOT NULL), '[]') AS seats
       FROM leagues l LEFT JOIN league_memberships m ON m.league_id = l.id WHERE l.deleted_at IS NULL ${only ? "AND l.id = ANY($1::uuid[])" : ""}
      GROUP BY l.id ORDER BY l.id`,
    only ? [only] : []
  );
  const states = await leagueStates(games.map((g) => g.id));
  // What a card's making reads of each game beside its state (cards.ts cardContexts: its runners, holders, season clock, couch, when it
  // was made), as makeCards reads it.
  const contexts = await cardContexts(games.map((g) => g.id));
  // Whether a look would settle anything in a game at a moment (by game and moment: a game's cards share most of their moments).
  const dues = new Map();
  const dueAt = async (id, state, at) => {
    const k = `${id}|${at}`;
    if (!dues.has(k)) {
      held = at;
      dues.set(k, await settleDue(id, state));
    }
    return dues.get(k);
  };
  let cards = 0;
  // What a card says: its list, and its own column (the Games tab's view, the episodes seen).
  const said = (made) => JSON.parse(JSON.stringify({ list: made.list, view: made.view ? JSON.parse(made.view) : null }));
  let checks = 0;
  let bad = 0;
  let settling = 0;
  const capped = { yes: 0, no: 0 };
  let past = 0;
  for (const g of games) {
    const state = states.get(g.id);
    const ctx = contexts.get(g.id);
    if (!state || !ctx) continue;
    const latest = StateLogic.SpoilerLogic.latestWithResults(state);
    for (const seat of ["", ...new Set(g.seats)]) {
      for (const mark of seat ? [...new Set([0, latest, ALL])] : [ALL]) {
        const now = Real.now();
        // Something already due now (nobody's looked since it came due): a miss settles it first, so it's no moment of this card's.
        const dueNow = await dueAt(g.id, state, now);
        if (dueNow) settling++;
        held = now;
        const first = await homeList(g.id, state, seat, () => mark, { ...ctx.of, now, parts, ...sheetAt(mark) });
        cards++;
        const mine = fared.get(ours.get(g.id));
        if (mine) mine.cards++;
        if (first.nextAt === null) {
          capped.no++;
          // Kept until something's written: a day and a week on, it says the same and nothing's come due.
          for (const d of [86_400_000, 7 * 86_400_000]) {
            held = now + d;
            const later = await homeList(g.id, state, seat, () => mark, { ...ctx.of, now: now + d, parts, ...sheetAt(mark) });
            checks++;
            const where = firstDifference(said(first), said(later)) ?? (!dueNow && (await dueAt(g.id, state, now + d)) ? "settle" : null);
            if (where) {
              bad++;
              if (mine) mine.early++;
              console.log(`[cards-clock] CHANGED game=${g.id}${mine ? ` (${ours.get(g.id)})` : ""} seat=${seat || "-"} mark=${mark === ALL ? "all" : mark} at +${Math.round(d / 86_400_000)} days with no next moment: ${where}`);
              break;
            }
          }
          held = null;
          continue;
        }
        capped.yes++;
        const span = first.nextAt - now;
        if (mine) mine.nextIn.push(Math.round(span / 60000));
        const at = [60_000, 600_000, 3_600_000, span / 2, span - 1000, ...Array.from({ length: 5 }, () => random() * span)].filter((d) => d > 0 && d < span).sort((a, b) => a - b);
        for (const d of at) {
          held = now + d;
          const later = await homeList(g.id, state, seat, () => mark, { ...ctx.of, now: now + d, parts, ...sheetAt(mark) });
          checks++;
          const changed = firstDifference(said(first), said(later));
          const where = changed ?? (!dueNow && (await dueAt(g.id, state, now + d)) ? "settle" : null);
          if (where) {
            bad++;
            if (mine) mine.early++;
            console.log(`[cards-clock] CHANGED game=${g.id}${mine ? ` (${ours.get(g.id)})` : ""} seat=${seat || "-"} mark=${mark === ALL ? "all" : mark} at +${Math.round(d / 60000)} min of ${Math.round(span / 60000)}: ${where}`);
            break;
          }
        }
        // --past: the check can see a change at all: past the next moment (a day, a week), some cards say something else.
        if (process.argv.includes("--past")) {
          for (const d of [span + 86_400_000, span + 7 * 86_400_000]) {
            held = now + d;
            const later = await homeList(g.id, state, seat, () => mark, { ...ctx.of, now: now + d, parts, ...sheetAt(mark) });
            if (firstDifference(said(first), said(later))) {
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
  for (const [k, f] of fared) console.log(`[cards-clock] its own ${k}: ${f.cards} cards, next moments in ${[...new Set(f.nextIn)].join(", ")} min, ${f.early} changed early`);
  console.log(`[cards-clock] ${cards} cards (${settling} of games with something already due to settle), ${capped.yes} with a next moment (${capped.no} without: nothing to come), ${checks} later moments checked, ${bad} changed early`);
  held = null;
  const gone = await world.down(pool);
  if (gone.leagues !== Object.keys(w.games).length) console.log(`[cards-clock] removed ${gone.leagues} of its own games, not ${Object.keys(w.games).length}`);
  await pool.end();
  const none = require("./proved").nothing(checks, "later moments", "no card has a next moment");
  if (none) console.log(`[cards-clock] FAILED: ${none}`);
  process.exitCode = bad || none ? 1 : 0;
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
