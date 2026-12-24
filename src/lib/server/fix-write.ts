import type { Pool, PoolClient } from "pg";
import { heldChanges, type Touched } from "@/lib/game/result-fix";
import { lockEpisode, placedBy, submitIn, turnExits, type SubmittedFact } from "./community-results";
import type { WholeBefore } from "./desk-facts";
import { HttpError } from "./http-error";

// The one write a correction to an episode's results makes (docs/PLAN-episodes-tab.md part 2), whether the desk makes it (Check the results:
// results-check.ts fixResults) or a fix sent from the Episodes tab does (result-fixes.ts): what goes in is filed as an answer by hand, then
// decided (canonical, locked), what comes out is decided out, what changes keeps its row. In the caller's transaction, under the episode's
// lock; the caller then keeps what `undoOf` says for its Undo (results-check.ts restoreFix), in the same transaction, and runs one season sync.
//
// A fix changes what it says and nothing else (docs/PLAN-episodes-tab.md, part 2's rules): the episode isn't settled again by it, nor by its Undo
// (only what it touched), and nothing it leaves there, its answer or its locks, is read as more: as the episode having had its results (fact-status.ts
// hadResultsBy), as a new question for the tie-break (db/bot-research.js), or as the full results being in (season-decisions.ts momentsFixed).

export interface FixWrite {
  seasonId: string;
  episode: number;
  /** Results to put in. */
  add: SubmittedFact[];
  /** Results in the games to take out (their ids). */
  remove: string[];
  /** Results that stay with another way out, tribe or count. */
  change: { id: string; method?: string | null; units?: number | null }[];
  /** Who decided: a person, or null for our bot and an answer someone carried. */
  by: string | null;
  /** Whoever's answer what goes in is filed as. */
  sender: { userId: string | null; couchId: string | null };
  provenance: Record<string, unknown>;
  /** Pages that say so, kept on what goes in. */
  pages?: string[];
}

export interface FixWritten {
  researchId: string | null;
  addIds: string[];
  /** Every result it touched, as it was; `made`, those of them that weren't there at all. */
  list: { id: string; before: WholeBefore }[];
  made: string[];
  /** The flags it answered ("Something wrong?"). */
  flags: string[];
}

/** How a fix is taken back, as its line in the desk's History keeps it. */
export const undoOf = (w: FixWritten) => ({ type: "fix", researchId: w.researchId, list: w.list, made: w.made, flags: w.flags });

/** Everything a result says, its times to the microsecond, so put back it's the row it was. */
const SNAP = `SELECT id, status, fact_status, to_json(locked_at)#>>'{}' AS locked_at, locked_by, applied, to_json(decided_at)#>>'{}' AS decided_at, decided_by,
                     method, post_merge, confidence, from_research, sources, units, jury_votes FROM season_decisions WHERE id = ANY($1::uuid[])`;
const DECIDED = "locked_at = now(), locked_by = $2, decided_at = clock_timestamp(), decided_by = $2";

export async function writeFix(client: PoolClient, w: FixWrite): Promise<FixWritten> {
  await lockEpisode(client, w.seasonId, w.episode);
  const befores: (WholeBefore & { id: string })[] = [];
  const snap = async (ids: string[]) => {
    const more = ids.filter((id) => !befores.some((b) => b.id === id));
    if (more.length) befores.push(...(await client.query<WholeBefore & { id: string }>(SNAP, [more])).rows);
  };
  const flags: string[] = [];
  const settleFlags = async (ids: string[], to: "kept" | "upheld") => {
    const { rows } = await client.query<{ id: string }>("UPDATE fact_disputes SET status = $2, settled_at = now() WHERE decision_id = ANY($1::uuid[]) AND status = 'open' RETURNING id", [ids, to]);
    flags.push(...rows.map((r) => r.id));
  };

  if (w.change.length) {
    const ids = w.change.map((c) => c.id);
    await snap(ids);
    for (const c of w.change)
      await client.query(
        `UPDATE season_decisions SET applied = CASE WHEN $3::text IS NULL THEN applied ELSE COALESCE(applied, '{}'::jsonb) || jsonb_build_object('method', $3::text) END, units = COALESCE($4, units),
                status = 'accepted', fact_status = 'canonical', ${DECIDED} WHERE id = $1`,
        [c.id, w.by, c.method ?? null, c.units ?? null]
      );
    await settleFlags(ids, "upheld");
  }

  let researchId: string | null = null;
  let addIds: string[] = [];
  let made: string[] = [];
  if (w.add.length) {
    // The rows these results have already, kept as they are before the answer below is filed on them.
    const said = JSON.stringify(w.add.map((a) => ({ kind: a.kind, name: a.castawayName, event: a.eventType ?? "", method: a.method || null, units: a.units ?? null, jury: a.juryVotes ?? null })));
    const SAID = "jsonb_to_recordset($3::jsonb) AS a(kind text, name text, event text, method text, units numeric, jury int)";
    const SAME = "a.kind = d.kind AND lower(a.name) = lower(d.castaway_name) AND a.event = d.event_type";
    const { rows: there } = await client.query<{ id: string; status: string; now: string | null; other: boolean }>(
      `SELECT d.id, d.status, CASE WHEN lower(d.applied->>'castawayName') <> lower(d.castaway_name) THEN d.applied->>'castawayName' END AS now, COALESCE(d.applied->>'eventType' <> d.event_type, false) AS other
         FROM season_decisions d JOIN ${SAID} ON ${SAME} WHERE d.season_id = $1 AND d.episode_number = $2`,
      [w.seasonId, w.episode, said]
    );
    // A result once corrected to someone else (or, on the desk, to another moment) keeps its own row, so putting it back on the first person takes the
    // correction off; while it's still the other's it can't be both.
    const held = there.find((o) => (o.now || o.other) && o.status === "accepted" && !w.remove.includes(o.id));
    if (held) throw new HttpError(409, held.now ? `That one was put down as ${held.now}'s. Take it off ${held.now} first.` : "That one was put down as something else. Take that off first.");
    await snap(there.map((o) => o.id));
    // An answer by hand of the sender's own, for only what it says (a vouch: it's against nothing).
    const sent = await submitIn(client, { seasonId: w.seasonId, episode: w.episode, source: "hand", userId: w.sender.userId, couchId: w.sender.couchId, covers: { only: true }, facts: w.add, provenance: w.provenance, fix: true });
    researchId = sent.researchId;
    addIds = sent.facts;
    made = addIds.filter((id) => !there.some((o) => o.id === id));
    await snap(made);
    await client.query(`UPDATE season_decisions SET status = 'accepted', fact_status = 'canonical', ${DECIDED} WHERE id = ANY($1::uuid[])`, [addIds, w.by]);
    // A row that was there says what the fix does: how they left, how many times, and no older correction over it.
    if (there.length)
      await client.query(
        `UPDATE season_decisions d SET method = COALESCE(a.method, d.method), units = COALESCE(a.units, d.units), jury_votes = COALESCE(a.jury, d.jury_votes), applied = NULLIF(d.applied - 'castawayName' - 'eventType' - 'method', '{}'::jsonb)
           FROM ${SAID} WHERE ${SAME} AND d.season_id = $1 AND d.episode_number = $2`,
        [w.seasonId, w.episode, said]
      );
    if (w.pages?.length) await client.query("UPDATE season_decisions SET sources = ARRAY(SELECT DISTINCT u FROM unnest(COALESCE(sources, '{}') || $2::text[]) AS u) WHERE id = ANY($1::uuid[])", [addIds, w.pages]);
    await settleFlags(addIds, "kept");
  }

  const remove = w.remove.filter((id) => !addIds.includes(id));
  if (remove.length) {
    await snap(remove);
    await client.query(`UPDATE season_decisions SET status = 'rejected', fact_status = 'removed', ${DECIDED} WHERE id = ANY($1::uuid[])`, [remove, w.by]);
    await settleFlags(remove, "upheld");
  }
  // Nobody leaves twice: an exit nobody decided, in another episode, gives way to this one, or goes in now what it waited behind is out.
  await turnExits(w.seasonId, await placedBy(client, [...w.change.map((c) => c.id), ...addIds, ...remove]), client);
  return { researchId, addIds, list: befores.map(({ id, ...before }) => ({ id, before })), made, flags };
}

/** What an Undo out of turn is answered with. */
export const CHANGED_SINCE = "That result was changed again since: undo the later change first";

/** The season's changes that can't be undone yet, since a later one standing decided some of the same results again (result-fix.ts heldChanges):
 *  fixes, the desk's or the Episodes tab's, and what the desk decided one result or several at a time. */
export async function heldOn(db: Pool | PoolClient, seasonId: string): Promise<Set<string>> {
  const { rows } = await db.query<Touched>(
    `SELECT c.id, CASE WHEN c.entity = 'fact' THEN jsonb_build_array(jsonb_build_object('id', c.entity_id, 'at', c.undo->'before'->'decided_at'))
                       ELSE (SELECT COALESCE(jsonb_agg(jsonb_build_object('id', x->'id', 'at', x->'before'->'decided_at')), '[]'::jsonb) FROM jsonb_array_elements(c.undo->'list') AS x) END AS found
       FROM admin_changes c
      WHERE c.undone_at IS NULL
        AND ((c.entity = 'season' AND c.entity_id = $1 AND c.undo->>'type' IN ('fix', 'facts'))
          OR (c.entity = 'fact' AND c.undo->>'type' = 'fact' AND c.entity_id IN (SELECT d.id::text FROM season_decisions d WHERE d.season_id = $2::uuid)))`,
    [seasonId, seasonId]
  );
  return heldChanges(rows);
}
