import type { Pool, PoolClient } from "pg";
import StateLogic from "@/lib/game/state-logic.js";
import { settleCouchMoment, type CouchLook, type CouchPick, type CouchSettled } from "@/lib/game/couch-answers";
import type { LeagueState } from "@/lib/game/types";

// How a couch's own moments stand, and into its games (2026-12-23; couch-answers.ts is a person's answer, own-looks.ts our AI's): what
// people said (couch_answers, 0114) over what our AI found (couch_moment_looks, 0506), settled by couch-answers.ts's rule and written into
// each game on the couch's copy as that moment's results (scoring events marked `couch`). One place, so an answer, a look and every season
// sync (season-decisions.ts, its last step: a reveal, a new game, results landing) leave a game the same. It reads by whatever `db` it's
// given and imports nothing that reaches back to the sync.

type Db = Pick<Pool | PoolClient, "query">;

/** How often our AI is asked about one episode before the couch is (own-looks.ts asks again after a failed try). */
export const LOOK_TRIES = 3;

/** One of a copy's own moments, as its blocks have it (rulebook-schema.js customMoments, answeredBy 'league'). */
export interface OwnOn {
  id: string;
  label: string;
  counted: "yesNo" | "eachTime";
  question: string | null;
  /** Our AI looks for it from this episode on; null: the couch's word alone. */
  aiFrom: number | null;
}

/** A copy's own moments that count, from its blocks. */
export function ownOf(blocks: { customMoments?: unknown; momentNotes?: unknown } | null | undefined): OwnOn[] {
  const notes = (blocks?.momentNotes ?? {}) as Record<string, { off?: boolean }>;
  return (Array.isArray(blocks?.customMoments) ? (blocks.customMoments as Record<string, unknown>[]) : [])
    .filter((m) => m?.answeredBy === "league" && typeof m.id === "string" && !notes[m.id]?.off)
    .map((m) => ({
      id: m.id as string,
      label: String(m.label ?? m.id),
      counted: m.counted === "eachTime" ? "eachTime" : "yesNo",
      question: typeof m.question === "string" && m.question.trim() ? m.question.trim() : null,
      aiFrom: Number.isInteger(m.aiFrom) ? (m.aiFrom as number) : null,
    }));
}

export interface OwnCopy {
  copyId: string;
  couchId: string;
  seasonId: string;
  moments: OwnOn[];
}

const copyRow = (r: { id: string; couch_id: string | null; season_id: string | null; customs: unknown; notes: unknown }): OwnCopy | null =>
  r.couch_id && r.season_id ? { copyId: r.id, couchId: r.couch_id, seasonId: r.season_id, moments: ownOf({ customMoments: r.customs, momentNotes: r.notes }) } : null;
const COPY = "r.id, r.provenance->>'couchId' AS couch_id, r.provenance->>'seasonId' AS season_id, r.blocks->'customMoments' AS customs, r.blocks->'momentNotes' AS notes";
const OURS = "r.owner_kind = 'league' AND r.status <> 'archived' AND r.provenance->>'ours' = 'true'";

/** The couch's copy a game plays by, with its own moments; null for a game on the season's rules, or a copy with none. */
async function copyOfLeague(db: Db, leagueId: string): Promise<OwnCopy | null> {
  const { rows } = await db.query(`SELECT ${COPY} FROM leagues l JOIN rulebooks r ON r.id = l.rulebook_id WHERE l.id = $1 AND ${OURS}`, [leagueId]);
  const c = rows[0] ? copyRow(rows[0]) : null;
  return c?.moments.length ? c : null;
}

/** The copies some game still going plays by whose moments our AI looks for, on a season or everywhere. */
export async function lookedCopies(db: Db, o: { seasonId?: string | null; couchId?: string | null } = {}): Promise<OwnCopy[]> {
  const { rows } = await db.query(
    `SELECT ${COPY} FROM rulebooks r
      WHERE ${OURS} AND jsonb_path_exists(r.blocks, '$.customMoments[*] ? (exists(@.aiFrom))')
        AND ($1::text IS NULL OR r.provenance->>'seasonId' = $1) AND ($2::text IS NULL OR r.provenance->>'couchId' = $2)
        AND EXISTS (SELECT 1 FROM leagues l WHERE l.rulebook_id = r.id AND l.deleted_at IS NULL AND COALESCE(l.settings->>'archivedAt', '') = '')
      ORDER BY r.created_at`,
    [o.seasonId ?? null, o.couchId ?? null]
  );
  return rows.map(copyRow).filter((c): c is OwnCopy => !!c && c.moments.some((m) => m.aiFrom !== null));
}

export interface OwnStands extends CouchSettled {
  /** What our AI found; null when it hasn't looked. A look that kept failing is one it couldn't tell. */
  look: (CouchLook & { source: string | null }) | null;
  answers: { userId: string; runs: boolean; picks: CouchPick[]; at: number }[];
}
const key = (n: number, id: string) => `${n}|${id}`;

/** How each of a copy's own moments stands in each episode anyone, or our AI, has said something about (`episode`: that one alone). */
export async function standsOf(db: Db, c: OwnCopy, episode: number | null = null): Promise<{ at: (n: number, id: string) => OwnStands; episodes: number[] }> {
  const { rows: said } = await db.query(
    `SELECT a.episode_number AS n, a.moment_id, a.user_id, a.picks, a.updated_at,
            -- (ran: they ran it as their account was deleted, and what they'd said goes on settling it: gone.ts.)
            a.ran OR EXISTS (SELECT 1 FROM league_memberships m JOIN leagues l ON l.id = m.league_id WHERE l.rulebook_id = $4 AND m.user_id = a.user_id AND m.role IN ('commissioner', 'admin')) AS runs
       FROM couch_answers a WHERE a.couch_id = $1 AND a.season_id = $2 AND ($3::int IS NULL OR a.episode_number = $3)`,
    [c.couchId, c.seasonId, episode, c.copyId]
  );
  const { rows: looks } = await db.query(
    "SELECT episode_number AS n, moment_id, happened, picks, source, tries, asked_at FROM couch_moment_looks WHERE couch_id = $1 AND season_id = $2 AND ($3::int IS NULL OR episode_number = $3)",
    [c.couchId, c.seasonId, episode]
  );
  const moments = new Map(c.moments.map((m) => [m.id, m]));
  const answers = new Map<string, OwnStands["answers"]>();
  for (const r of said) {
    const k = key(r.n, r.moment_id);
    answers.set(k, [...(answers.get(k) ?? []), { userId: r.user_id, runs: r.runs, picks: r.picks as CouchPick[], at: new Date(r.updated_at).getTime() }]);
  }
  const found = new Map(
    looks.map((r) => [
      key(r.n, r.moment_id),
      { happened: (r.happened ?? (r.tries >= LOOK_TRIES && Date.now() - new Date(r.asked_at).getTime() > LOOKING_MS ? "unknown" : null)) as CouchLook["happened"], picks: r.picks as CouchPick[], source: (r.source as string | null) ?? null },
    ])
  );
  const at = (n: number, id: string): OwnStands => {
    const a = answers.get(key(n, id)) ?? [];
    const look = found.get(key(n, id)) ?? null;
    const m = moments.get(id);
    return { ...settleCouchMoment(a, m?.counted ?? "yesNo", look, m?.aiFrom != null), look, answers: a };
  };
  return { at, episodes: [...new Set([...said, ...looks].map((r) => Number(r.n)))].sort((a, b) => a - b) };
}

/** A look still without an answer after this long was cut off. */
export const LOOKING_MS = 10 * 60_000;

const said = (list: { name: string; times?: number }[]) => JSON.stringify(list.map((p) => [p.name, p.times ?? 1]).sort());

/**
 * A game's own moments as they're settled, into its state (locked by the caller): each episode the game has results for gets exactly who
 * did it, and one nobody has settled gets nothing. What changed, for the caller's line; nothing for a game on no copy. An episode whose
 * results aren't in waits: the next sync (they land in one) brings it, so a couch's word never makes an episode look finished.
 */
export async function applyOwnMoments(db: Db, leagueId: string, state: LeagueState, only: { episode?: number; moment?: string } = {}): Promise<{ episode: number; id: string; label: string }[]> {
  const copy = await copyOfLeague(db, leagueId);
  if (!copy) return [];
  const stands = await standsOf(db, copy, only.episode ?? null);
  const gate = StateLogic.RevealLogic.revealedThrough(state);
  const changed: { episode: number; id: string; label: string }[] = [];
  const names = new Map(state.castaways.map((c) => [c.id, c.name]));
  for (const n of stands.episodes) {
    if (gate !== null && n > gate) continue;
    const ep = state.episodes.find((e) => e.number === n);
    if (!ep || !StateLogic.episodeHasResults({ ...ep, scoringEvents: (ep.scoringEvents ?? []).filter((e) => !e.couch) })) continue;
    for (const m of copy.moments) {
      if (only.moment && m.id !== only.moment) continue;
      const settled = stands.at(n, m.id).settled;
      const had = (ep.scoringEvents ?? []).filter((e) => e.type === m.id && e.couch);
      if (said(had.map((e) => ({ name: names.get(e.castawayId) ?? "", times: e.units }))) === said(settled)) continue;
      ep.scoringEvents = (ep.scoringEvents ?? []).filter((e) => !(e.type === m.id && e.couch));
      for (const p of settled) {
        const c = state.castaways.find((x) => x.name === p.name) ?? StateLogic.Core.findCastawayByName(state, p.name).castaway;
        const ev = c ? StateLogic.ActiveRosterLogic.addEvent(state, ep.id, m.id, c.id, p.times) : null;
        if (ev) ev.couch = true;
      }
      changed.push({ episode: n, id: m.id, label: m.label });
    }
  }
  return changed;
}

/**
 * For a game a question on one of its couch's own moments settles (`asked`: the moments its questions read): each episode through `last`
 * where nobody, nor our AI, has said, so the question counts for nobody there until it's known (answers.js's unsureMoments, as a season's
 * added moments: added-moments.ts unsureMomentsFor). Undefined for a game on no copy, or one that asks none of them.
 */
export async function unsureOwnFor(db: Db, state: LeagueState, asked: Set<string>, last: number): Promise<Map<number, Set<string>> | undefined> {
  const id = (state.settings as { rulebook?: { id?: string } }).rulebook?.id;
  if (!id || !asked.size) return undefined;
  const { rows } = await db.query(`SELECT ${COPY} FROM rulebooks r WHERE r.id::text = $1 AND ${OURS}`, [id]);
  const copy = rows[0] ? copyRow(rows[0]) : null;
  const mine = copy?.moments.filter((m) => asked.has(m.id)) ?? [];
  if (!copy || !mine.length) return undefined;
  const stands = await standsOf(db, copy);
  const out = new Map<number, Set<string>>();
  for (let n = 1; n <= last; n++) {
    const unsure = mine.filter((m) => stands.at(n, m.id).by === null).map((m) => m.id);
    if (unsure.length) out.set(n, new Set(unsure));
  }
  return out;
}
