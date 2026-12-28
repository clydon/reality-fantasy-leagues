import { castOrder } from "@/lib/game/cast-order.js";
import { middleOf } from "@/lib/game/formats/story-moments.js";
import { requireCouch } from "./couches";
import { isUuid, type SessionUser } from "./auth-helpers";
import { HttpError, pool } from "./db";
import { seenThrough } from "./guard";
import { holdWatch, watchOn } from "./fun-counts";

// What a story's watchers count by eye (docs/PLAN-story-games.md, "What a story keeps of its people"; migration 0535): up to five things that are fun to count on it ("Used magic"; which: fun-counts.ts), blank until
// somebody taps one. Each person keeps their own tally; a couch's number for somebody in an episode is the middle of what its people who counted that thing there came to, so nobody runs it up.
// Nobody counted: nothing, never a 0. Our AI never fills one in, and a game never scores by one.
//
// SPOILERS. Everybody's are handed out only for the episodes the reader's seen. Of one they haven't (it's on now) they get back only their own.

export interface StoryCounts {
  /** What can be counted, in the show's words. */
  watch: { id: string; label: string }[];
  /** What was before those, where your couch counted any: only ever shown, on Characters, under its own name. */
  was: { id: string; label: string }[];
  /** Yours: [episode, what, who, how many]. */
  mine: [ep: number, what: string, who: string, n: number][];
  /** The couch's (yours, with nobody else on it), the middle of what's been counted, for the episodes you've seen. */
  couch: [ep: number, what: string, who: string, n: number][];
  /** How many people have counted anything in what you've seen; you among them. */
  people: number;
}

/** The most anybody's seen do one thing in an episode. */
const MOST = 99;

async function readCounts(user: SessionUser, seasonId: string, couchId: string | null): Promise<StoryCounts> {
  // (What there is to count is told as far as they've seen, like the rest of the rules: something the show springs later is no news of theirs yet.)
  const seen = await seenThrough(user.id, seasonId);
  const { watch, was } = await watchOn(seasonId, seen);
  if (!watch.length) return { watch, was: [], mine: [], couch: [], people: 0 };
  const { rows } = await pool.query<{ ep: number; what: string; who: string; user_id: string; n: number }>(
    `SELECT c.episode_number AS ep, c.what, sc.name AS who, c.user_id, c.n
       FROM story_counts c JOIN season_cast sc ON sc.id = c.cast_id
      WHERE c.season_id = $1 AND c.n > 0 AND c.what = ANY($4::text[])
        AND (c.user_id = $2 OR (c.episode_number <= $5 AND $3::uuid IS NOT NULL AND EXISTS (SELECT 1 FROM couch_members m WHERE m.couch_id = $3 AND m.user_id = c.user_id)))
      ORDER BY c.episode_number, ${castOrder("sc")}`,
    [seasonId, user.id, couchId, [...watch, ...was].map((w) => w.id), Math.min(seen, 100_000)]
  );
  const past = rows.filter((r) => r.ep <= seen);
  // Whoever counted a thing in an episode counted it for everybody in it: somebody they never tapped, they saw do it no times.
  const by = new Map<string, Map<string, Map<string, number>>>();
  for (const r of past) {
    const night = by.get(`${r.ep}|${r.what}`) ?? new Map<string, Map<string, number>>();
    night.set(r.user_id, (night.get(r.user_id) ?? new Map<string, number>()).set(r.who, r.n));
    by.set(`${r.ep}|${r.what}`, night);
  }
  const couch: StoryCounts["couch"] = [];
  for (const [k, night] of by) {
    const cut = k.indexOf("|");
    for (const who of new Set([...night.values()].flatMap((m) => [...m.keys()]))) {
      const n = middleOf([...night.values()].map((m) => m.get(who) ?? 0));
      if (n > 0) couch.push([Number(k.slice(0, cut)), k.slice(cut + 1), who, n]);
    }
  }
  return { watch, was: was.filter((w) => couch.some((c) => c[1] === w.id)), mine: rows.filter((r) => r.user_id === user.id).map((r) => [r.ep, r.what, r.who, r.n]), couch, people: new Set(past.map((r) => r.user_id)).size };
}

export async function storyCounts(user: SessionUser, seasonId: string, couchId: string | null): Promise<StoryCounts> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  if (couchId) await requireCouch(user, couchId);
  return readCounts(user, seasonId, couchId);
}

/** How many times you saw somebody do it in an episode: the whole number, so a tap sent twice counts once. */
export async function countIt(user: SessionUser, seasonId: string, couchId: string | null, body: { episode?: unknown; what?: unknown; who?: unknown; n?: unknown }): Promise<StoryCounts> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  if (couchId) await requireCouch(user, couchId);
  const [ep, n] = [Number(body.episode), Number(body.n)];
  if (!Number.isInteger(ep) || ep < 1) throw new HttpError(400, "Which episode?");
  if (!Number.isInteger(n) || n < 0 || n > MOST) throw new HttpError(400, `A number from 0 to ${MOST}`);
  const seen = await seenThrough(user.id, seasonId);
  const { watch, was, hold } = await watchOn(seasonId, seen);
  // (One that went while their wall was open is still theirs to count or take back: what they get back has the new ones on it.)
  const what = [...watch, ...was].find((w) => w.id === body.what)?.id;
  if (!what) throw new HttpError(400, "That isn't counted on this show");
  const { rows } = await pool.query<{ cast_id: string | null; out: boolean }>(
    `SELECT (SELECT id FROM season_cast WHERE season_id = $1 AND name = $3) AS cast_id,
            -- (Counted as it's watched, and a day with no hour may be on from as it begins: day-only.js.)
            EXISTS (SELECT 1 FROM season_episodes e WHERE e.season_id = $1 AND e.number = $2
                       AND LEAST(e.air_at, CASE WHEN e.no_hour THEN e.listed_day::timestamp AT TIME ZONE 'America/New_York' END) <= now()) AS out`,
    [seasonId, ep, String(body.who ?? "")]
  );
  if (!rows[0].cast_id) throw new HttpError(404, "They aren't in this season");
  if (!rows[0].out && ep > seen) throw new HttpError(409, `Episode ${ep} isn't out yet`);
  // Somebody's counting: what's counted here is held from now on.
  if (hold) await holdWatch(seasonId, hold);
  await pool.query(
    `INSERT INTO story_counts (season_id, episode_number, what, cast_id, user_id, n) VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (season_id, episode_number, what, cast_id, user_id) DO UPDATE SET n = EXCLUDED.n, updated_at = now()`,
    [seasonId, ep, what, rows[0].cast_id, user.id, n]
  );
  return readCounts(user, seasonId, couchId);
}
