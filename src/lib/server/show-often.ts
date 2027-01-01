import { oftenFrom, type Counted, type Often } from "@/lib/game/show-often";
import { upTo, SHOWN } from "./came-in";
import { pool } from "./db";

/** How many of a show's seasons it goes by, the latest before this one. */
const SEASONS = 5;
/** A season with fewer episodes of results than this isn't one to count. */
const WHOLE = 6;
const KEEP_MS = 60 * 60_000;
const kept = new Map<string, { at: number; often: Promise<Often | null> }>();

/**
 * How often things happen on a season's show (lib/game/show-often.ts): its last five seasons before this one that we have whole. A show with none: this one, as far as `mark` (what whoever's asking has
 * seen), which nothing after it changes. Null where that's too little to say. Kept an hour: it's the same for everybody at the same mark.
 */
export function oftenOn(seasonId: string, mark: number): Promise<Often | null> {
  const key = `${seasonId}|${upTo(mark)}`;
  const was = kept.get(key);
  if (was && Date.now() - was.at < KEEP_MS) return was.often;
  const often = read(seasonId, mark);
  kept.set(key, { at: Date.now(), often });
  if (kept.size > 500) for (const [k, x] of kept) if (Date.now() - x.at >= KEEP_MS || kept.size > 500) kept.delete(k); else break;
  often.catch(() => kept.delete(key));
  return often;
}

async function read(seasonId: string, mark: number): Promise<Often | null> {
  const { rows: before } = await pool.query<{ id: string }>(
    `SELECT b.id FROM show_seasons a JOIN show_seasons b ON b.show_id = a.show_id AND b.season_number < a.season_number JOIN rulebooks r ON r.id = b.rulebook_id AND r.blocks IS NOT NULL
      WHERE a.id = $1 AND (SELECT max(d.episode_number) FROM season_decisions d WHERE d.season_id = b.id AND d.status = 'accepted' AND d.kind IN ('event', 'elimination')) >= $2
        -- (One that's still on has no last episode to leave out, and might have its biggest still to come.)
        AND (b.status = 'completed' OR b.finale_date < now() - interval '3 days')
      ORDER BY b.season_number DESC LIMIT ${SEASONS}`,
    [seasonId, WHOLE]
  );
  const ids = before.length ? before.map((x) => x.id) : [seasonId];
  const through = before.length ? null : upTo(mark);
  const [{ rows: books }, { rows: cast }, { rows }, { rows: aired }] = await Promise.all([
    pool.query<{ id: string; blocks: unknown; aliases: unknown; implied: unknown }>("SELECT b.id, r.blocks, r.aliases, r.compiled->'rules'->'implied' AS implied FROM show_seasons b JOIN rulebooks r ON r.id = b.rulebook_id WHERE b.id = ANY($1) AND r.blocks IS NOT NULL", [ids]),
    pool.query<{ id: string; name: string }>(`SELECT season_id AS id, name FROM season_cast c WHERE season_id = ANY($1) AND ${through === null ? "true" : SHOWN("c", "$2")}`, through === null ? [ids] : [ids, through]),
    pool.query<{ id: string } & Counted["rows"][number]>(
      `SELECT season_id AS id, episode_number AS n, kind, COALESCE(applied->>'castawayName', castaway_name) AS name, COALESCE(applied->>'method', method, '') AS method, COALESCE(applied->>'eventType', event_type, '') AS event
         FROM season_decisions WHERE season_id = ANY($1) AND status = 'accepted' AND kind IN ('event', 'elimination') AND (units IS NULL OR units > 0) AND ($2::int IS NULL OR episode_number <= $2)`,
      [ids, through]
    ),
    pool.query<{ id: string; n: number; at: Date }>("SELECT season_id AS id, number AS n, air_at AS at FROM season_episodes WHERE season_id = ANY($1) AND air_at IS NOT NULL AND ($2::int IS NULL OR number <= $2)", [ids, through]),
  ]);
  return oftenFrom(
    books.map((b) => ({
      book: { blocks: b.blocks, aliases: b.aliases, implied: b.implied },
      cast: cast.filter((c) => c.id === b.id).map((c) => c.name),
      rows: rows.filter((r) => r.id === b.id),
      on: Object.fromEntries(aired.filter((a) => a.id === b.id).map((a) => [a.n, a.at.getTime()])),
      // (Seen as far as its results go, which may be short of the mark: an episode that's aired with nothing said of it yet counts for nothing.)
      ...(through === null ? {} : { through: Math.min(through, Math.max(0, ...rows.map((r) => r.n))) }),
    }))
  );
}
