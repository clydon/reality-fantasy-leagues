import type { BellAct } from "@/lib/game/bell-row";
import StateLogic from "@/lib/game/state-logic.js";
import { pool } from "./db";
import { readStates } from "./league-states";
import { PERSON_NAME_SQL } from "./person-name";

// What each of the bell's notices is about (docs/design-round/look-couch-spec.md): who did it, for their face, and what there is to do about it, as
// it stands now, so the row itself does it and says when it's done. A notice keeps only its words and its key; everything here is looked up by the
// ids in the key, one small read a kind, asked together and only for the kinds in the list. A key nothing here knows has its words alone.

export interface Asked {
  /** `couchId`: they've come to that couch, and the row opens them on it. */
  who?: { userId: string; name: string; couchId?: string };
  act?: BellAct;
  /** It's yours to do: first in the bell, whatever you've seen, till it's done. */
  needs?: boolean;
  /** How it came out, in the button's place; `did`: you did it (a tick). */
  done?: { said: string; did: boolean };
  /** A game's night: how many play it. */
  of?: number;
}

const UUID = "([0-9a-f]{8}-[0-9a-f-]{27})";
const KINDS = {
  request: new RegExp(`^asks:${UUID}$`),
  letIn: new RegExp(`^letin:${UUID}$`),
  plan: new RegExp(`^planned:${UUID}$`),
  game: new RegExp(`^started:${UUID}$`),
  poll: new RegExp(`^poll:${UUID}$`),
  opinion: new RegExp(`^opinion:${UUID}:(?:ask|answer)$`),
  points: new RegExp(`^points:${UUID}$`),
  night: new RegExp(`^(?:night|finale|end|stage):${UUID}(?::.*)?$`),
} as const;
/** A key that ends in whoever did it: they came to the couch, or called a line. */
const PERSON = new RegExp(`^(?:couch-joined:${UUID}|bingo:${UUID}:\\d+):(.+)$`);
/** How long after its start a planned night is still one to come to. */
const NIGHT_MS = 3 * 3600_000;

type Row = { id: string; key: string | null; link: string; season_id: string | null };

export async function askedOf(userId: string, rows: Row[], now = new Date()): Promise<Map<string, Asked>> {
  const out = new Map<string, Asked>();
  const by = (re: RegExp) => rows.flatMap((r) => ((m) => (m ? [{ id: r.id, on: m[1] }] : []))(re.exec(r.key ?? "")));
  const [requests, letIns, plans, started, polls, opinions, points, nights] = [KINDS.request, KINDS.letIn, KINDS.plan, KINDS.game, KINDS.poll, KINDS.opinion, KINDS.points, KINDS.night].map(by);
  const people = rows.flatMap((r) => ((m) => (m ? [{ id: r.id, on: m[3], couchId: m[1] }] : []))(PERSON.exec(r.key ?? "")));
  const ask = <T extends object>(xs: { on: string }[], sql: string, ...more: unknown[]) => (xs.length ? pool.query<T>(sql, [[...new Set(xs.map((x) => x.on))], ...more]).then((q) => q.rows) : Promise.resolve([] as T[]));
  const put = (xs: { id: string; on: string }[], on: string, of: (r: Row) => Asked) => xs.filter((x) => x.on === on).forEach((x) => out.set(x.id, of(rows.find((r) => r.id === x.id)!)));
  const named = (id: string | null, name: string | null) => (id && name ? { who: { userId: id, name } } : {});

  const [rq, li, pl, gm, po, op, pt, pp, ng] = await Promise.all([
    ask<{ id: string; user_id: string; name: string; couch_id: string | null; outcome: string | null; runs: boolean }>(
      requests,
      `SELECT r.id, r.user_id, ${PERSON_NAME_SQL("u")} AS name, l.couch_id, r.outcome, m.role IN ('commissioner', 'admin') AS runs
         FROM game_join_requests r JOIN "user" u ON u.id = r.user_id JOIN leagues l ON l.id = r.league_id
         LEFT JOIN league_memberships m ON m.league_id = r.league_id AND m.user_id = $2
        WHERE r.id = ANY($1::uuid[]) AND l.deleted_at IS NULL`,
      userId
    ),
    ask<{ id: string; league_id: string; decided_by: string | null; name: string | null; plays: boolean }>(
      letIns,
      `SELECT r.id, r.league_id, r.decided_by, ${PERSON_NAME_SQL("u")} AS name, EXISTS (SELECT 1 FROM league_memberships m WHERE m.league_id = r.league_id AND m.user_id = $2) AS plays
         FROM game_join_requests r JOIN leagues l ON l.id = r.league_id LEFT JOIN "user" u ON u.id = r.decided_by WHERE r.id = ANY($1::uuid[]) AND l.deleted_at IS NULL`,
      userId
    ),
    ask<{ id: string; created_by: string | null; name: string | null; starts_at: Date; cancelled_at: Date | null; answer: string | null }>(
      plans,
      `SELECT p.id, p.created_by, ${PERSON_NAME_SQL("u")} AS name, p.starts_at, p.cancelled_at, x.answer
         FROM watch_plans p LEFT JOIN "user" u ON u.id = p.created_by LEFT JOIN watch_plan_people x ON x.plan_id = p.id AND x.user_id = $2
        WHERE p.id = ANY($1::uuid[])`,
      userId
    ),
    ask<{ id: string; created_by: string | null; name: string | null; plays: boolean }>(
      started,
      `SELECT l.id, l.created_by, ${PERSON_NAME_SQL("u")} AS name, EXISTS (SELECT 1 FROM league_memberships m WHERE m.league_id = l.id AND m.user_id = $2) AS plays
         FROM leagues l LEFT JOIN "user" u ON u.id = l.created_by WHERE l.id = ANY($1::uuid[]) AND l.deleted_at IS NULL`,
      userId
    ),
    ask<{ id: string; created_by: string | null; name: string | null; closes_at: Date; voted: boolean }>(
      polls,
      `SELECT p.id, p.created_by, ${PERSON_NAME_SQL("u")} AS name, p.closes_at, EXISTS (SELECT 1 FROM couch_poll_votes v WHERE v.poll_id = p.id AND v.user_id = $2) AS voted
         FROM couch_polls p LEFT JOIN "user" u ON u.id = p.created_by WHERE p.id = ANY($1::uuid[])`,
      userId
    ),
    ask<{ id: string; other: string; name: string; mine: boolean }>(
      opinions,
      `SELECT o.id, u.id AS other, ${PERSON_NAME_SQL("u")} AS name, o.asked_of = $2 AS mine
         FROM result_opinions o JOIN "user" u ON u.id = CASE WHEN o.asked_of = $2 THEN o.asked_by ELSE o.asked_of END WHERE o.id = ANY($1::uuid[])`,
      userId
    ),
    // A game's points, changed or put back (one line in Recent changes either way): whoever did the last of it.
    ask<{ id: string; user_id: string | null; name: string | null }>(
      points,
      `SELECT DISTINCT ON (c.batch) c.batch AS id, u.id AS user_id, ${PERSON_NAME_SQL("u")} AS name
         FROM league_changes c LEFT JOIN "user" u ON u.id = COALESCE(c.undone_by, c.user_id) WHERE c.batch = ANY($1::uuid[]) ORDER BY c.batch, c.created_at DESC`
    ),
    ask<{ id: string; name: string }>(people, `SELECT u.id, ${PERSON_NAME_SQL("u")} AS name FROM "user" u WHERE u.id = ANY($1::text[])`),
    ask<{ id: string; n: number }>(nights, `SELECT id, (SELECT count(*)::int FROM jsonb_array_elements(state->'players') p WHERE COALESCE(p->>'disabled', 'false') <> 'true') AS n FROM leagues WHERE id = ANY($1::uuid[])`),
  ]);
  for (const g of ng) if (g.n > 1) put(nights, g.id, () => ({ of: g.n }));
  for (const r of rq)
    put(requests, r.id, () => ({
      ...named(r.user_id, r.name),
      ...(r.outcome === "let-in" || r.outcome === "joined" ? { done: { said: "Let in", did: true } } : r.outcome === "withdrawn" ? { done: { said: "Taken back", did: false } } : r.outcome ? { done: { said: "Not let in", did: false } } : {}),
      ...(!r.outcome && r.runs && r.couch_id ? { needs: true, act: { do: "letIn" as const, couchId: r.couch_id, requestId: r.id, name: r.name } } : {}),
    }));
  // Let in, and still to pick where you start: the game's own page has it. Not for somebody who asked by its link from outside the couch: that page isn't theirs
  // to open till they're in, so theirs goes back to the link (push-events.ts notifyLetIn; docs/PLAN-ways-in.md).
  for (const l of li)
    put(letIns, l.id, (row) => ({ ...named(l.decided_by, l.name), ...(l.plays ? { done: { said: "You’re in", did: true } } : { needs: true, act: { do: "go" as const, label: "Join", href: row.season_id && !/^\/join\//.test(row.link ?? "") ? `/show/${row.season_id}/game/${l.league_id}` : row.link } }) }));
  for (const p of pl) {
    const open = !p.cancelled_at && new Date(p.starts_at).getTime() + NIGHT_MS > now.getTime();
    put(plans, p.id, () => ({
      ...named(p.created_by, p.name),
      ...(p.cancelled_at ? { done: { said: "Called off", did: false } } : p.answer === "in" ? { done: { said: "You’re in", did: true } } : p.answer === "out" ? { done: { said: "Can’t make it", did: false } } : {}),
      ...(open && p.answer === "invited" ? { needs: true, act: { do: "imIn" as const, planId: p.id } } : {}),
    }));
  }
  // A game you're not in: its own page has the way in, first thing. Only one that still takes somebody new.
  const states = await readStates(gm.filter((g) => !g.plays).map((g) => g.id));
  for (const g of gm) {
    const s = states.get(g.id);
    const mode = s && !StateLogic.gameOver(s) ? StateLogic.GhostLogic.joinMode(s) : "locked";
    put(started, g.id, (row) => ({
      ...named(g.created_by, g.name),
      ...(g.plays ? { done: { said: "You’re in", did: true } } : mode === "locked" ? {} : { act: { do: "go" as const, label: mode === "ask" ? "Ask to join" : "Join", href: row.season_id ? `/show/${row.season_id}/game/${g.id}` : row.link } }),
    }));
  }
  for (const p of po) put(polls, p.id, (row) => ({ ...named(p.created_by, p.name), ...(p.voted ? { done: { said: "Voted", did: true } } : new Date(p.closes_at) > now ? { act: { do: "go" as const, label: "Vote", href: row.link } } : {}) }));
  for (const o of op) put(opinions, o.id, (row) => ({ ...named(o.other, o.name), ...(o.mine ? { needs: true, act: { do: "go" as const, label: "Answer", href: row.link } } : {}) }));
  for (const p of pt) put(points, p.id, () => named(p.user_id, p.name));
  for (const p of pp) for (const x of people) if (x.on === p.id) out.set(x.id, { who: { userId: p.id, name: p.name, ...(x.couchId ? { couchId: x.couchId } : {}) } });
  return out;
}
