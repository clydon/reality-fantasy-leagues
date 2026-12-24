import type { Pool, PoolClient } from "pg";
import StateLogic from "@/lib/game/state-logic.js";
import * as Formats from "@/lib/game/formats/index.js";
import type { GameFormat } from "@/lib/game/formats/index.js";
import type { LeagueState } from "@/lib/game/types";

// A bounty (docs/PLAN-start-a-game-gpt.md step A14 part 3; game-spec schema.js's score.bounty): who voted for whom in each episode,
// as the season's stored research says it (its combined answer's castaways, each one's vote and the votes against them: the
// format's own rules say which answers those are, formats/votes.js), stamped on the league's episodes as their record
// (`episode.voteRecord`) with the air times (air-times.ts stampAirTimes), so the draft's walk reads it on the server and in the
// browser alike: on every read and every write, so research that lands, or a correction, is read at once. Only on an episode whose
// exits this league has (who voted for whom says who went home: never ahead of the league's own results, and the spoiler view
// takes it off with them), and only for a game with a bounty: one query for such a game, none for any other (a stale stamp is only
// taken off).
//
// Read with the caller's `db`, in a savepoint inside a write, as card-choices.ts is.

/** What of a person's answer their episode's votes are read from (formats/votes.js): the rest of it is nine tenths of the answer. */
export const voteFields = (format: GameFormat, defs = Formats.votesOf(format)): string[] => ["name", "leftTheGame", "exitMethod", ...defs.flatMap((v) => (v.count ? [v.key, v.count] : [v.key]))];
/** An answer's castaways with only those fields (`$n`: a text[]), in its order; as it is where someone in it isn't an object. */
export const votesSql = (payload: string, fields: string) =>
  `(SELECT jsonb_agg(CASE WHEN jsonb_typeof(x.c) = 'object' THEN (SELECT jsonb_object_agg(e.key, e.value) FROM jsonb_each(x.c) e WHERE e.key = ANY(${fields}::text[])) ELSE x.c END ORDER BY x.o)
      FROM jsonb_array_elements(CASE WHEN jsonb_typeof(${payload}->'castaways') = 'array' THEN ${payload}->'castaways' ELSE '[]'::jsonb END) WITH ORDINALITY AS x(c, o))`;

/** Stamps a league's episodes with their records of who voted for whom. A failure is logged and leaves the stamps it had. */
/** `always`: stamp a state that has no bounty too (the season's stats read: Start a game's votes line draws the last five, B2). */
export async function stampVoteRecords(db: Pool | PoolClient, state: LeagueState, opts: { always?: boolean; show?: string; season?: number } = {}): Promise<void> {
  const episodes = state.episodes ?? [];
  const clear = () => episodes.forEach((ep) => delete ep.voteRecord);
  if (!opts.always && !StateLogic.BountyLogic.of(state)) return clear();
  const st = state.settings ?? {};
  // A season's facts carry no show: its slug and number come with them (`show`, `season`).
  const s = { showId: opts.show ?? st.showId, wikiSeason: opts.season ?? st.wikiSeason };
  if (!s.showId || s.wikiSeason == null || !Number.isFinite(Number(s.wikiSeason))) return clear();
  const format = StateLogic.formatOf(state);
  if (!Formats.votesOf(format).length) return clear();
  // Only the episodes this league has exits for.
  const numbers = episodes.filter((ep) => (ep.events ?? []).length).map((ep) => ep.number);
  if (!numbers.length) return clear();
  const inWrite = "release" in db && typeof db.release === "function";
  let said: Map<number, unknown>;
  try {
    if (inWrite) await db.query("SAVEPOINT vote_records");
    const { rows } = await db.query(
      `SELECT er.episode_number, ${votesSql("er.payload", "$4")} AS castaways
         FROM episode_research er JOIN shows sh ON sh.id = er.show_id
        WHERE sh.slug = $1 AND er.season_number = $2 AND er.source = 'combined' AND er.episode_number = ANY($3::int[])`,
      [s.showId, Number(s.wikiSeason), numbers, voteFields(format)]
    );
    if (inWrite) await db.query("RELEASE SAVEPOINT vote_records");
    said = new Map(rows.map((r) => [Number(r.episode_number), r.castaways]));
  } catch (e) {
    if (inWrite) await db.query("ROLLBACK TO SAVEPOINT vote_records").catch(() => {});
    console.error("[vote-records] couldn't read the season's votes:", e);
    return;
  }
  // No query from here on: an answer the record can't be read from is logged and that episode left without one.
  const resolve = (name: string) => StateLogic.Core.findCastawayByName(state, name).castaway?.id ?? null;
  for (const ep of episodes) {
    const castaways = said.get(ep.number);
    let rec = null;
    try {
      rec = Array.isArray(castaways) ? Formats.voteRecordOf({ castaways }, format, resolve) : null;
    } catch (e) {
      console.error(`[vote-records] couldn't read Episode ${ep.number}'s votes:`, e);
    }
    if (rec) ep.voteRecord = rec;
    else delete ep.voteRecord;
  }
}
