import type { PoolClient, QueryResult } from "pg";
import StateLogic from "@/lib/game/state-logic.js";
import type { LeagueState } from "@/lib/game/types";
import { syncLeagueFormat } from "@db/show-formats.js";
import { syncLeagueChanges } from "@db/season-rule-changes.js";
import { syncLeagueRulebook } from "@db/rulebooks.js";
import { syncLeagueGame } from "@db/game-specs.js";
import { pool, withLeagueLock, HttpError } from "./db";
import { genJoinCode, slugify } from "./league-codes";
import { once } from "./request-once";
import { approvedCastFor, applyCastToState, approveSportCast } from "./season-cast";
import { seasonCastRefs, syncLeagueDecisions } from "./season-decisions";

// Making a game in the new design (docs/PLAN-new-design.md step 9 part 3's solo games, step 10 part 2b's Start a game): an
// ordinary league, set up as classic's create wizard sets one up (show, type, season, the season's rule changes, its
// rulebook, the approved cast, the shared results), in one go instead of the wizard's steps.

/** The season a game is made on. */
export interface SeasonRef {
  id: string;
  number: number;
  slug: string;
}

export interface MakeOpts {
  name: string;
  createdBy: string | null;
  /** settings.leagueTypeId. */
  type: string;
  /** A game on no couch (0120): a season's public pool, or someone's practice couch; only one of each can be made. */
  solo?: "public" | "practice" | "own" | null;
  /** The couch it's a game on (step 10 part 2b). */
  couchId?: string | null;
  /** A couch's own copy of the season's rulebook (Make it ours, step 6b part 3) that its games play by. */
  rulebookId?: string | null;
  /** Run on the empty state first: its players, added before the results arrive, so nobody's a late joiner. */
  before?: (s: LeagueState) => void;
  /** Its season's part, read already (readSeason). */
  read?: SeasonRead | null;
  /** Run once the cast and results are in, inside the same transaction. */
  after: (s: LeagueState, client: PoolClient, leagueId: string) => void | Promise<void>;
}

/** What a new game takes from its season (its rules, their changes, its cast), read before the game is made: each statement and what it answered. */
export interface SeasonRead {
  row: SeasonRef | null;
  said: Map<string, QueryResult>;
}

const asked = (sql: string, params: unknown[] = []) => `${sql}|${JSON.stringify(params)}`;
/** No game's id: a season's rules read as a game with none of its own would. */
const NO_GAME = "00000000-0000-0000-0000-000000000000";

/**
 * A season's part of a new game, read side by side on the pool while whoever's starting it is still being checked, so the game's own lock takes a few trips
 * and not a dozen more one after another (2026-12-24). The same functions makeLeague calls, on settings nobody keeps, their reads noted; one that has
 * something to write (a season's first rulebook) stops there, and the game does it as it's made: with nothing noted, everything's asked then. Once a
 * request: whoever knows the season first sets it going.
 */
export function readSeason(seasonId: string): Promise<SeasonRead> {
  const reading = once(`season-read:${seasonId}`, () => readAhead(seasonId), true);
  reading.catch(() => {}); // whoever makes the game waits for it, and hears
  return reading;
}

async function readAhead(seasonId: string): Promise<SeasonRead> {
  const said = new Map<string, QueryResult>();
  const { rows } = await pool.query("SELECT ss.season_number, s.slug FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1", [seasonId]);
  if (!rows[0]) return { row: null, said };
  const row: SeasonRef = { id: seasonId, number: rows[0].season_number as number, slug: rows[0].slug as string };
  const db = {
    query: async (sql: string, params?: unknown[]) => {
      if (!/^\s*SELECT\b/i.test(sql)) throw new Error("only reads");
      const r = await pool.query(sql, params);
      said.set(asked(sql, params), r);
      return r;
    },
  } as unknown as PoolClient;
  const settings = () => ({ showId: row.slug, wikiSeason: row.number }) as unknown as LeagueState["settings"];
  await Promise.allSettled([
    syncLeagueFormat(db, settings(), row.slug),
    syncLeagueChanges(db, settings(), { adoptAll: true }),
    syncLeagueRulebook(db, NO_GAME, settings()),
    approvedCastFor(db, row.slug, row.number),
    seasonCastRefs(db, seasonId),
  ]);
  return { row, said };
}

/** `client`, but for what `read` has already asked of the season. */
const withRead = (client: PoolClient, read: SeasonRead | null) =>
  !read ? client : ({ query: async (sql: string, params?: unknown[]) => read.said.get(asked(sql, params)) ?? client.query(sql, params) } as unknown as PoolClient);

/** The solo game of this kind already made (the season's pool, or your practice couch there), or null. */
export async function existingSolo(solo: "public" | "practice", seasonId: string, createdBy: string | null): Promise<string | null> {
  const { rows } =
    solo === "public"
      ? await pool.query("SELECT id FROM leagues WHERE solo = 'public' AND solo_season_id = $1", [seasonId])
      : await pool.query("SELECT id FROM leagues WHERE solo = 'practice' AND solo_season_id = $1 AND created_by = $2", [seasonId, createdBy]);
  return (rows[0]?.id as string | undefined) ?? null;
}

/**
 * A new league on `row`'s season, set up and ready to play. Null when a solo game's insert lost a race (the season's pool,
 * or your practice couch here, already exists).
 */
export async function makeLeague(row: SeasonRef, opts: MakeOpts): Promise<string | null> {
  const state = StateLogic.defaultState();
  StateLogic.ensureNextEpisode(state);
  opts.before?.(state);
  let id: string | null = null;
  for (let attempt = 0; attempt < 5 && !id; attempt++) {
    const { rows } = await pool.query(
      `INSERT INTO leagues (name, slug, join_code, state, created_by, solo, solo_season_id, couch_id, rulebook_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT DO NOTHING RETURNING id`,
      [opts.name, slugify(opts.name), genJoinCode(), JSON.stringify(state), opts.createdBy, opts.solo ?? null, opts.solo ? row.id : null, opts.couchId ?? null, opts.rulebookId ?? null]
    );
    if (rows.length) id = rows[0].id as string;
    else if ((opts.solo === "public" || opts.solo === "practice") && (await existingSolo(opts.solo, row.id, opts.createdBy))) return null; // made by someone else meanwhile
    // Otherwise the join code was taken: try another.
  }
  if (!id) throw new HttpError(500, "Couldn't make the game, try again");
  const leagueId = id;
  await withLeagueLock(leagueId, async (s, client) => {
    const season = withRead(client, opts.read ?? null);
    StateLogic.updateSettings(s, "showId", row.slug);
    await syncLeagueFormat(season, s.settings, row.slug);
    StateLogic.updateSettings(s, "leagueTypeId", opts.type);
    StateLogic.updateSettings(s, "revealedThroughEpisode", null);
    StateLogic.updateSettings(s, "wikiSeason", row.number);
    await syncLeagueChanges(season, s.settings, { adoptAll: true });
    await syncLeagueRulebook(season, leagueId, s.settings);
    // A sport's people, filled before they were approved as they're filled (BACKLOG 220), approved now so the game takes them.
    // (Its cast is read again where that approved it just now.)
    const approvedNow = await approveSportCast(client, row.id);
    const approved = await approvedCastFor(approvedNow ? client : season, row.slug, row.number);
    if (approved) applyCastToState(s, approved.cast, approved.tribesFromEpisode);
    await syncLeagueDecisions(season, leagueId, s);
    await opts.after(s, client, leagueId);
    StateLogic.updateSettings(s, "setupComplete", true);
    // Made while the game-specs flag is on: it carries its spec from the start (db/game-specs.js).
    await syncLeagueGame(client, s.settings);
  });
  return leagueId;
}
