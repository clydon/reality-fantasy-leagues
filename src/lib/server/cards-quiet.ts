import { askAhead } from "./ask-ahead";
import { versionsOn } from "./card-switch";
import { CARDS_FORMAT, ENGINE, SIX_HOURS } from "./cards";
import { nothingYet, piece, remake, STALE_COLUMNS, type Stale } from "./cards-warm";
import { pool } from "./db";
import { keptMarks, seasonMarks } from "./marks";
import { seasonSchedules } from "./schedule";

// Whoever opens Home first never pays for what moved while nobody was on (BACKLOG 742). A kept card goes stale when its game or its season is written
// (migration 0480's versions) or its moment comes, and until 2026-12-24 the next look made it again: the user's first Home, 55 minutes after release
// 5.12, made five (the hub seven) that the hourly job had put out 16 minutes before, and took about 10 s. So the server makes them itself, once it's quiet:
//   - when: half a minute after anything that could have moved one (looks.ts `stirred`: a look, a write, an import, the hourly job's knock), or as the
//     next card's moment comes (cards-warm-start.ts keepQuiet, which asks the database nothing till then: Neon sleeps, and is paid for by the hour awake);
//   - whose: people here in the last DAYS days, the latest first, PEOPLE at most;
//   - what: their kept marks and cards that no longer hold, or that are about to lapse by age alone; each made again as cards-warm.ts makes one, one at a
//     time, after two quiet seconds each, giving way to anybody who's on. What no kept card names (a mark that moved, a new game) is found by asking for
//     that person's first screens, as after a release (ask-ahead.ts);
//   - how much: nothing's begun after WORK_MS, and the passes have three minutes' work an hour between them (cards-warm-start.ts `rested`), so on a night when
//     everything keeps moving they have about a twentieth of the one core.
// What's still stale after a pass (a seat's card at a mark left behind, one that can't be kept) is remembered, and isn't a reason for the next one till it
// moves again. One line logged a pass, none where there was nothing to do. CARDS_QUIET=off turns it off (and CARDS_WARM=off with the rest).

const DAYS = 14;
const PEOPLE = 40;
const WORK_MS = 4 * 60_000;
/** A card kept for its age alone (cards.ts heldFor's six hours) is made again this long before it lapses: the database is awake now, and somebody could
 *  come between then and the next thing that stirs. A little over the hour between two of the hourly job's runs. */
const EARLY_MS = 70 * 60_000;
/** A moment nearer than this to its making is a part's retry (cards.ts PART_RETRY_MS), not something that happens: it wakes nobody. */
const RETRY_MS = 20 * 60_000;

type Queryable = { query: typeof pool.query };
type Why = "another build" | "its game moved" | "its season moved" | "its moment came" | "nearly six hours old" | "never made" | "a mark";

/** Something of somebody's that isn't ready for them: a card, a mark, or a game with no card at the marks they'd read it at. */
export interface Due {
  /** What it is, and as it stood: the same again after a pass means the pass couldn't mend it. */
  key: string;
  as: string;
  why: Why;
  users: string[];
}

/** The mark a kept card is at is one its seat's people read it at: everything, their own, a late joiner's, or the season's kept for one of them. */
const IN_USE = `(c.mark = 9999 OR c.mark = COALESCE(s.seen, 0) OR c.mark = (c.list -> 'lj' ->> 'start')::int - 1
                 OR EXISTS (SELECT 1 FROM season_marks k WHERE k.user_id = s.user_id AND k.season_id = c.season_id AND k.mark = c.mark))`;

/**
 * What isn't ready for the people here lately, and when the next of the rest comes due (a moment, never a card's age). One read, of versions and times
 * alone.
 */
export async function dueNow(db: Queryable = pool): Promise<{ due: Due[]; next: number | null }> {
  const { rows } = await db.query(
    `WITH here AS (SELECT user_id FROM user_last_seen WHERE last_seen_at > now() - make_interval(days => $1) ORDER BY last_seen_at DESC LIMIT $2),
          seats AS (
            SELECT m.league_id, COALESCE(m.player_id, '') AS seat, h.user_id, m.results_seen_through AS seen
              FROM here h JOIN league_memberships m ON m.user_id = h.user_id JOIN leagues l ON l.id = m.league_id AND l.deleted_at IS NULL
            UNION ALL
            SELECT l.id, '', h.user_id, 9999
              FROM here h JOIN couch_members cm ON cm.user_id = h.user_id JOIN leagues l ON l.couch_id = cm.couch_id AND l.deleted_at IS NULL
             WHERE NOT EXISTS (SELECT 1 FROM league_memberships m WHERE m.league_id = l.id AND m.user_id = h.user_id)
          ),
          said AS (
            SELECT concat_ws('|', 'c', s.league_id, s.seat, c.mark) AS key, s.user_id, c.next_at, c.made_at,
                   concat_ws('|', COALESCE(lv.v, 0), COALESCE(sv.v, 0), extract(epoch FROM c.made_at)) AS as_it_is,
                   CASE WHEN c.league_id IS NULL THEN 'never made'
                        WHEN c.format <> $4 OR (c.engine <> $3 AND NOT c.final) THEN 'another build'
                        WHEN c.league_v <> COALESCE(lv.v, 0) THEN 'its game moved'
                        WHEN c.season_v <> COALESCE(sv.v, 0) THEN 'its season moved' END AS moved
              FROM seats s
              LEFT JOIN game_cards c ON c.league_id = s.league_id AND c.seat = s.seat AND ${IN_USE}
              LEFT JOIN league_versions lv ON lv.league_id = s.league_id
              LEFT JOIN season_versions sv ON sv.season_id = c.season_id
            UNION ALL
            SELECT concat_ws('|', 'm', k.season_id, k.user_id), k.user_id, k.next_at, k.made_at,
                   concat_ws('|', COALESCE(uv.v, 0), COALESCE(sv.v, 0), extract(epoch FROM k.made_at)),
                   CASE WHEN k.format <> $4 OR k.engine <> $3 OR k.user_v <> COALESCE(uv.v, 0) OR k.season_v <> COALESCE(sv.v, 0) THEN 'a mark' END
              FROM here h JOIN season_marks k ON k.user_id = h.user_id
              LEFT JOIN user_versions uv ON uv.user_id = k.user_id
              LEFT JOIN season_versions sv ON sv.season_id = k.season_id
          ),
          weighed AS (
            SELECT key, user_id, next_at, made_at, as_it_is, next_at - made_at BETWEEN $5::interval - interval '2 minutes' AND $5::interval + interval '2 minutes' AS by_age,
                   COALESCE(moved, CASE WHEN next_at <= now() THEN 'its moment came'
                                        WHEN next_at - made_at BETWEEN $5::interval - interval '2 minutes' AND $5::interval + interval '2 minutes' AND next_at <= now() + $6::interval THEN 'nearly six hours old' END) AS why
              FROM said
          )
     SELECT (SELECT COALESCE(json_agg(json_build_array(key, as_it_is, why, users) ORDER BY key), '[]') FROM (SELECT key, as_it_is, why, array_agg(DISTINCT user_id) AS users FROM weighed WHERE why IS NOT NULL GROUP BY 1, 2, 3) x) AS due,
            (SELECT min(next_at) FROM weighed WHERE why IS NULL AND NOT by_age AND next_at - made_at > $7::interval) AS next`,
    [DAYS, PEOPLE, ENGINE, CARDS_FORMAT, `${SIX_HOURS} milliseconds`, `${EARLY_MS} milliseconds`, `${RETRY_MS} milliseconds`]
  );
  const r = rows[0] as { due: [string, string, Why, string[]][]; next: Date | null };
  return { due: r.due.map(([key, as, why, users]) => ({ key, as, why, users })), next: r.next ? new Date(r.next).getTime() : null };
}

/** Of what's due, what a pass hasn't already tried and left: `left`, each thing as it stood then. */
export const fresh = (due: Due[], left: ReadonlyMap<string, string>) => due.filter((d) => left.get(d.key) !== d.as);

/** What a pass leaves: still due as it stood when the pass began, or before. What moved while it worked isn't left, it's next. */
export const leftOf = (after: Due[], before: Due[]): Map<string, string> => {
  const was = new Map(before.map((d) => [d.key, d.as]));
  return new Map(after.filter((d) => was.get(d.key) === d.as).map((d) => [d.key, d.as]));
};

/** "5 its season moved, 2 never made": each reason once, the commonest first. */
export function whyDue(due: Due[]): string {
  const by = new Map<Why, number>();
  for (const d of due) by.set(d.why, (by.get(d.why) ?? 0) + 1);
  return [...by].sort((a, b) => b[1] - a[1]).map(([why, n]) => `${n} ${why}`).join(", ");
}

let left = new Map<string, string>();

/** What's due as the server's own start leaves it (cards-warm.ts and ask-ahead.ts have just been through everything): not a reason for a pass. */
export async function quietFromHere(): Promise<number | null> {
  const { due, next } = await dueNow();
  left = new Map(due.map((d) => [d.key, d.as]));
  return next;
}

/** A pass (see above; `ask`: a check's own way to ask for people's screens): how long it worked (its pauses for looks aside), 0 where there was nothing to do, and when the next moment is. */
export async function quietPass(o: { ask?: (users: string[]) => Promise<{ calls: number; failed: number }> } = {}): Promise<{ worked: number; next: number | null }> {
  const first = await dueNow();
  const todo = fresh(first.due, left);
  if (!todo.length || !(await versionsOn({ fresh: true }))) return { worked: 0, next: first.next };
  const from = Date.now();
  const did = nothingYet();
  const until = from + WORK_MS;
  const people = [...new Set(todo.flatMap((d) => d.users))];

  // What's kept for its age alone lapses now, so the making below sees it's to be made (somebody who looks meanwhile makes it, as they would have).
  const old = todo.filter((d) => d.why === "nearly six hours old").map((d) => d.key);
  if (old.length) {
    await pool.query("UPDATE game_cards SET next_at = now() WHERE concat_ws('|', 'c', league_id, seat, mark) = ANY($1::text[])", [old]);
    await pool.query("UPDATE season_marks SET next_at = now() WHERE concat_ws('|', 'm', season_id, user_id) = ANY($1::text[])", [old]);
  }

  // The marks first, a season at a time (cards-warm.ts says why): whose moved is asked for by their own screens below.
  const ask = new Set<string>(todo.filter((d) => d.why === "never made").flatMap((d) => d.users));
  for (const user of people) {
    try {
      const { rows } = await pool.query<{ id: string }>("SELECT season_id AS id FROM season_marks WHERE user_id = $1", [user]);
      const now = Date.now();
      for (const k of await keptMarks(user, rows.map((r) => r.id))) {
        if (Date.now() > until) break;
        if (k.current && (k.next_at === null || new Date(k.next_at).getTime() > now)) continue;
        const is = (await piece(did, () => seasonSchedules([k.season_id]).then((s) => seasonMarks(user, [k.season_id], s)))).get(k.season_id);
        did.marks++;
        if (k.mark !== null && (Number.isFinite(is) ? is : 9999) !== k.mark) ask.add(user);
      }
    } catch (e) {
      console.error("[cards] in the quiet, a person's marks:", e);
      did.failed++;
    }
  }

  // Then the cards, by the marks as they are now.
  const cards = fresh((await dueNow()).due, left).filter((d) => d.key.startsWith("c|") && d.why !== "never made");
  if (cards.length) {
    const { rows } = await pool.query<Stale>(
      `SELECT ${STALE_COLUMNS}, false AS home_holds FROM game_cards c WHERE concat_ws('|', 'c', c.league_id, c.seat, c.mark) = ANY($1::text[]) ORDER BY c.made_at DESC, c.league_id, c.seat, c.mark`,
      [cards.map((d) => d.key)]
    );
    await remake(rows, did, pool, until);
  }

  // Then whoever has something no kept card named.
  let calls = 0;
  if (ask.size && Date.now() < until) {
    const a = await (o.ask ?? ((only) => askAhead({ only })))([...ask]);
    calls = a.calls;
    did.failed += a.failed;
  }

  const last = await dueNow();
  left = leftOf(last.due, [...first.due, ...cards]);
  const took = Date.now() - from;
  const s = (ms: number) => (ms / 1000).toFixed(1);
  console.log(
    `[cards] in the quiet: ${whyDue(todo)}; ${did.made} cards made (${did.kept} kept), ${did.marks} marks, ${calls} calls for ${calls ? ask.size : 0} people, in ${s(took)} s` +
      ` (${s(did.pausedMs)} s of it waiting for looks; ${did.failed} failed)`
  );
  return { worked: Math.max(1, took - did.pausedMs), next: last.next };
}
