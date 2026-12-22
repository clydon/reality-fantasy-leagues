import type { PoolClient } from "pg";
import { lockEpisode, submitIn, type SubmittedFact } from "./community-results";
import type { Before } from "./desk-facts";
import { HttpError } from "./http-error";

// The one write a correction to an episode's results makes (docs/PLAN-episodes-tab.md part 2), whether the desk makes it (Check the results:
// results-check.ts fixResults) or a fix sent from the Episodes tab does (result-fixes.ts): what goes in is filed as an answer by hand, then
// decided (canonical, locked), what comes out is decided out, what changes keeps its row. In the caller's transaction, under the episode's
// lock; the caller then keeps `list`, `counts` and `researchId` for its Undo (results-check.ts restoreFix) and runs one season sync.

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
  /** Every result it touched, as it was. */
  list: { id: string; before: Before }[];
  counts: { id: string; units: number | null }[];
}

const SNAP = "SELECT id, status, fact_status, locked_at, locked_by, applied, decided_at, decided_by FROM season_decisions WHERE id = ANY($1::uuid[])";
const DECIDED = "locked_at = now(), locked_by = $2, decided_at = clock_timestamp(), decided_by = $2";

export async function writeFix(client: PoolClient, w: FixWrite): Promise<FixWritten> {
  await lockEpisode(client, w.seasonId, w.episode);
  const snap = async (ids: string[]) => (ids.length ? (await client.query<Before & { id: string }>(SNAP, [ids])).rows : []);
  const befores: (Before & { id: string })[] = [];
  const counts: FixWritten["counts"] = [];
  const settleFlags = (ids: string[], to: "kept" | "upheld") => client.query("UPDATE fact_disputes SET status = $2, settled_at = now() WHERE decision_id = ANY($1::uuid[]) AND status = 'open'", [ids, to]);

  if (w.change.length) {
    const ids = w.change.map((c) => c.id);
    befores.push(...(await snap(ids)));
    counts.push(...(await client.query<{ id: string; units: string | null }>("SELECT id, units FROM season_decisions WHERE id = ANY($1::uuid[])", [ids])).rows.map((r) => ({ id: r.id, units: r.units == null ? null : Number(r.units) })));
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
  if (w.add.length) {
    // A result once corrected to someone else keeps its own row, so putting it back on the first person takes the correction off; while it's
    // still the other person's it can't be both.
    const { rows: moved } = await client.query<{ id: string; status: string; now: string }>(
      `SELECT d.id, d.status, d.applied->>'castawayName' AS now FROM season_decisions d
         JOIN jsonb_to_recordset($3::jsonb) AS a(kind text, name text, event text) ON a.kind = d.kind AND lower(a.name) = lower(d.castaway_name) AND a.event = d.event_type
        WHERE d.season_id = $1 AND d.episode_number = $2 AND d.applied ? 'castawayName' AND lower(d.applied->>'castawayName') <> lower(d.castaway_name)`,
      [w.seasonId, w.episode, JSON.stringify(w.add.map((a) => ({ kind: a.kind, name: a.castawayName, event: a.eventType ?? "" })))]
    );
    const held = moved.find((o) => o.status === "accepted" && !w.remove.includes(o.id));
    if (held) throw new HttpError(409, `That one was put down as ${held.now}'s. Take it off ${held.now} first.`);
    befores.push(...(await snap(moved.map((o) => o.id))));
    // An answer by hand of the sender's own, for only what it says (a vouch: it's against nothing).
    const sent = await submitIn(client, { seasonId: w.seasonId, episode: w.episode, source: "hand", userId: w.sender.userId, couchId: w.sender.couchId, covers: { only: true }, facts: w.add, provenance: w.provenance });
    researchId = sent.researchId;
    addIds = sent.facts;
    befores.push(...(await snap(addIds)).filter((b) => !befores.some((x) => x.id === b.id)));
    await client.query(`UPDATE season_decisions SET status = 'accepted', fact_status = 'canonical', ${DECIDED} WHERE id = ANY($1::uuid[])`, [addIds, w.by]);
    if (moved.length) await client.query("UPDATE season_decisions SET applied = applied - 'castawayName' WHERE id = ANY($1::uuid[])", [moved.map((o) => o.id)]);
    if (w.pages?.length) await client.query("UPDATE season_decisions SET sources = ARRAY(SELECT DISTINCT u FROM unnest(COALESCE(sources, '{}') || $2::text[]) AS u) WHERE id = ANY($1::uuid[])", [addIds, w.pages]);
    await settleFlags(addIds, "kept");
  }

  const remove = w.remove.filter((id) => !addIds.includes(id));
  if (remove.length) {
    befores.push(...(await snap(remove)));
    await client.query(`UPDATE season_decisions SET status = 'rejected', fact_status = 'removed', ${DECIDED} WHERE id = ANY($1::uuid[])`, [remove, w.by]);
    await settleFlags(remove, "upheld");
  }
  return { researchId, addIds, list: befores.map(({ id, ...before }) => ({ id, before })), counts };
}
