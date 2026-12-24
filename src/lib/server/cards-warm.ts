import { CARDS_FORMAT, ENGINE, cardContexts, cardsFlag, liveFor, warmCard, type Screen } from "./cards";
import { versionsOn } from "./card-switch";
import { pool } from "./db";
import { readStates } from "./league-states";
import { inBackground, untilQuiet, type Background } from "./looks";
import { seasonMarks } from "./marks";
import { inRequest } from "./request-once";
import { seasonSchedules } from "./schedule";

// The cards a release made stale, made again before anyone looks (the cards lane, 2026-12-18). Every release whose engine hash moves (any
// change to the 400-odd files a card is made with: scripts/cards-engine.js; five of the six releases on 2026-12-17 and 18 moved it) makes
// every running game's card stale, and every part but Home's of a finished one, and so every kept mark (marks.ts). Production's first
// looks after the 10:07 PM release paid for all of it at once: Home's 29 cards, the hub's 39 and sports results' 16, a minute on the micro.
// So as the server starts (instrumentation.ts, once the versions' switch has landed), it makes them itself, in the background:
//   - whose: the people seen in the last WARM_DAYS days (user_last_seen, which every signed-in request stamps), and for each, only what a
//     look of theirs read before: their kept marks (season_marks) and the kept cards of their seats (a card with no seat, '', of anyone on
//     its game's couch), never anything else of theirs;
//   - which: a card or mark whose versions still hold but which this engine or format didn't make, or (a card) whose next moment has
//     passed: a look would make it again. A finished game's card with Home's part alone is left: Home serves it whatever engine made it
//     (not another format's: a release that bumps CARDS_FORMAT makes it again too).
//     Its mark is the one it was kept at (a mark moving moves the game's version, so one that holds is still the mark a look reads it at),
//     its parts the ones it had (Home's, and each other screen's it had), less what reads a sports game being played (such a part isn't
//     kept while one is: cards.ts `live`);
//   - how: one at a time, newest first, each made as a look makes it (settled first, kept: cards.ts warmCard), after no request has been
//     in flight for looks.ts QUIET_MS, and each making pauses between its steps while one is; a look that asks for a card being made waits
//     for that making instead of making it again (and it runs at once). A card a look has kept since, with every part it would make, is
//     skipped. Then it stops.
// One line logged at the end: how many made (and of those, kept) and how long, and how much of it waited for looks. CARDS_WARM=off turns
// it off; it runs only on production (`next start` on a database that isn't on this machine) unless CARDS_WARM=on, and only where a
// screen reads cards; it loads only once the start has been quiet a moment (cards-warm-start.ts).

/** How far back someone's last look counts. */
const WARM_DAYS = 14;

/** What a warm-up did. */
export interface Warmed {
  marks: number;
  /** Cards made, kept or not; `kept`, those kept (one that isn't is made again by the next look: its settle failed, a part caught). */
  made: number;
  kept: number;
  busy: number;
  fresh: number;
  leftOut: number;
  failed: number;
  ms: number;
  pausedMs: number;
}

type Queryable = { query: typeof pool.query };

/** One piece of work as background work of its own (a look that waits on one promotes that one alone), with a request's store, so what it reads
 *  twice it reads once (request-once.ts). Started once it's quiet. */
export async function piece<T>(did: { pausedMs: number }, fn: () => Promise<T>): Promise<T> {
  const from = Date.now();
  await untilQuiet();
  did.pausedMs += Date.now() - from;
  const b: Background = { promoted: false, pausedMs: 0 };
  try {
    return await inBackground(b, () => inRequest(fn));
  } finally {
    did.pausedMs += b.pausedMs;
  }
}

/** A kept card to make again: which, the parts it has, and whether Home would serve it as it is (`home_holds`). */
export interface Stale {
  league_id: string;
  seat: string;
  mark: number;
  hub: boolean;
  sport: boolean;
  games: boolean;
  episodes: boolean;
  home_holds: boolean;
}
/** The columns of `c` (game_cards) a Stale is read by. */
export const STALE_COLUMNS = `c.league_id, c.seat, c.mark, (c.list -> 'hub') IS NOT NULL AS hub, (c.list -> 'sport') IS NOT NULL AS sport,
            (c.list -> 'games') IS NOT NULL AS games, (c.list -> 'episodes') IS NOT NULL AS episodes`;

export const nothingYet = (): Warmed => ({ marks: 0, made: 0, kept: 0, busy: 0, fresh: 0, leftOut: 0, failed: 0, ms: 0, pausedMs: 0 });

/** The parts a kept card had, as its making's parts (Home's are every card's). */
const PARTS: [string, Screen][] = [
  ["hub", "hub"],
  ["sport", "sports"],
  ["games", "games"],
  ["episodes", "episodes"],
];
/** The parts that read a sports game being played (cards.ts homeList's `partsLive`), left out here while one is. The hub's reads it only
 *  for a game whose questions are graded on it (`fedLive`), which takes the game's state: its making leaves it out (`leaveLive`). */
const LIVE: ReadonlySet<Screen> = new Set(["sports", "games", "episodes"]);

/**
 * The stale kept cards and marks of the people seen in the last `days`, made again one at a time (see above). `leagues`: the checks' own
 * games (their people's marks too), never anyone else's.
 */
export async function warmCards(o: { db?: Queryable; days?: number; leagues?: string[] } = {}): Promise<Warmed> {
  const db = o.db ?? pool;
  const days = o.days ?? WARM_DAYS;
  const leagues = o.leagues ?? null;
  const t0 = Date.now();
  const did = nothingYet();

  // The marks first: a look reads its marks before its cards (the hub's, the Games tab's), and a sheet's mark is one of them.
  const { rows: people } = await db.query<{ user_id: string; seasons: string[] }>(
    `SELECT k.user_id, array_agg(k.season_id ORDER BY k.season_id) AS seasons
       FROM season_marks k JOIN user_last_seen s ON s.user_id = k.user_id AND s.last_seen_at > now() - make_interval(days => $3)
      WHERE (k.engine <> $1 OR k.format <> $2)
        AND ($4::uuid[] IS NULL OR k.user_id IN (SELECT m.user_id FROM league_memberships m WHERE m.league_id = ANY($4::uuid[])))
      GROUP BY k.user_id ORDER BY max(s.last_seen_at) DESC`,
    [ENGINE, CARDS_FORMAT, days, leagues]
  );
  // A season at a time: one person's marks on every season at once read every game of theirs, a piece too big to wait behind. One that
  // throws is logged and the person's others made all the same (the second review of the rebuild fix, finding 5).
  for (const p of people) {
    let failed = false;
    for (const season of p.seasons) {
      try {
        await piece(did, () => seasonSchedules([season]).then((s) => seasonMarks(p.user_id, [season], s)));
      } catch (e) {
        console.error(`[cards] warming a person's marks on ${season}:`, e);
        failed = true;
      }
    }
    if (failed) did.failed++;
    else did.marks++;
  }

  // Home serves a final card whatever engine made it, but only of this format (cards.ts keptCards): `home_holds`. A release that bumps
  // CARDS_FORMAT makes every card stale, Home's alone of a finished game too (the review of the first look after a release, finding 1:
  // this asked for this format's cards alone, and such a release warmed none).
  const { rows: cards } = await db.query<Stale>(
    `SELECT ${STALE_COLUMNS},
            (c.final AND c.format = $2 AND (c.next_at IS NULL OR c.next_at > now())) AS home_holds
       FROM game_cards c
       JOIN leagues l ON l.id = c.league_id AND l.deleted_at IS NULL
       LEFT JOIN league_versions lv ON lv.league_id = c.league_id
       LEFT JOIN season_versions sv ON sv.season_id = c.season_id
      WHERE c.league_v = COALESCE(lv.v, 0) AND c.season_v = COALESCE(sv.v, 0)
        AND (c.engine <> $1 OR c.format <> $2 OR (c.next_at IS NOT NULL AND c.next_at <= now()))
        AND NOT (c.final AND c.format = $2 AND (c.next_at IS NULL OR c.next_at > now()) AND (c.list -> 'hub') IS NULL AND (c.list -> 'sport') IS NULL
                 AND (c.list -> 'games') IS NULL AND (c.list -> 'episodes') IS NULL)
        AND EXISTS (SELECT 1 FROM user_last_seen s
                     WHERE s.last_seen_at > now() - make_interval(days => $3)
                       AND s.user_id IN (SELECT m.user_id FROM league_memberships m WHERE m.league_id = c.league_id AND COALESCE(m.player_id, '') = c.seat
                                         UNION ALL SELECT cm.user_id FROM couch_members cm WHERE c.seat = '' AND cm.couch_id = l.couch_id))
        AND ($4::uuid[] IS NULL OR c.league_id = ANY($4::uuid[]))
      ORDER BY c.made_at DESC, c.league_id, c.seat, c.mark`,
    [ENGINE, CARDS_FORMAT, days, leagues]
  );
  await remake(cards, did, db);
  did.ms = Date.now() - t0;
  return did;
}

/** These kept cards made again, one at a time, each at the mark and with the parts it has; none begun after `until`. */
export async function remake(cards: Stale[], did: Warmed, db: Queryable = pool, until = Infinity): Promise<void> {
  // Whether a sports game of each one's own is being played now, as a making reads it.
  const live = new Set<string>();
  const on = [...(await cardContexts([...new Set(cards.map((c) => c.league_id))])).values()].filter((v) => v.live);
  const states = await readStates(on.map((v) => v.id));
  for (const v of on) if (!states.has(v.id) || liveFor(true, v.of.clock, states.get(v.id)!)) live.add(v.id);
  for (const c of cards) {
    if (Date.now() > until) break;
    const parts = new Set<Screen>(PARTS.filter(([k]) => c[k as "hub" | "sport" | "games" | "episodes"]).map(([, s]) => s));
    if (live.has(c.league_id)) for (const s of LIVE) parts.delete(s);
    // Home's part alone of a finished game: served whatever engine made it, if it's of this format.
    if (c.home_holds && !parts.size) continue;
    try {
      const got = await piece(did, async () => {
        // A look may have made it since this list was read, with every part this would make: looked at once no request is in flight,
        // and a card kept after the look counts too (warmCard's `since`). One a look kept with fewer parts (Home's alone, its first look
        // after a release) is made again with them, as is one a look made and didn't keep (the second review of the rebuild fix, finding 1).
        const since = Date.now();
        const { rows: now } = await db.query(
          `SELECT 1 FROM game_cards c LEFT JOIN league_versions lv ON lv.league_id = c.league_id LEFT JOIN season_versions sv ON sv.season_id = c.season_id
            WHERE c.league_id = $1 AND c.seat = $2 AND c.mark = $3 AND c.engine = $4 AND c.format = $5 AND (c.next_at IS NULL OR c.next_at > now())
              AND c.league_v = COALESCE(lv.v, 0) AND c.season_v = COALESCE(sv.v, 0)
              AND NOT EXISTS (SELECT 1 FROM unnest($6::text[]) p WHERE (c.list -> p) IS NULL)`,
          [c.league_id, c.seat, c.mark, ENGINE, CARDS_FORMAT, PARTS.filter(([, s]) => parts.has(s)).map(([k]) => k)]
        );
        return now.length ? ("fresh" as const) : warmCard(c.league_id, c.seat, c.mark, parts, since);
      });
      if (got === "kept") did.kept++;
      if (got === "made" || got === "kept") did.made++;
      else if (got === "busy") did.busy++;
      else if (got === "fresh") did.fresh++;
      else did.leftOut++;
    } catch (e) {
      console.error(`[cards] warming ${c.league_id} seat ${c.seat || "-"}:`, e);
      did.failed++;
    }
  }
}

let started = false;

/**
 * The warm-up as the server starts (cards-warm-start.ts, once the start is quiet; it says when and whether): once a process, and only where
 * the versions are on and a screen reads cards (on or shadow). Never thrown: logged.
 */
export async function warmAfterStart(): Promise<void> {
  if (started) return;
  started = true;
  try {
    const screens = ["CARDS_HOME", "CARDS_HUB", "CARDS_SPORTS", "CARDS_GAMES", "CARDS_EPISODES", "CARDS_PAGE"];
    if (!screens.some((s) => cardsFlag(s) !== "off") || !(await versionsOn({ fresh: true }))) return;
    const w = await warmCards();
    const s = (ms: number) => (ms / 1000).toFixed(1);
    console.log(
      `[cards] warmed after the start: ${w.made} cards made (${w.kept} kept), ${w.marks} people's marks, in ${s(w.ms)} s (${s(w.pausedMs)} s of it waiting for looks;` +
        ` ${w.fresh} made by a look first, ${w.busy} being made by one, ${w.leftOut} left out, ${w.failed} failed)`
    );
  } catch (e) {
    console.error("[cards] warming after the start:", e);
  }
}
