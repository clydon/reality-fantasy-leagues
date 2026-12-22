import { calledOf } from "@/lib/game/cast-name.js";
import { momentName } from "@/lib/game/moment-names";
import crypto from "crypto";
import StateLogic from "@/lib/game/state-logic.js";
import { applyDecision, orderPlacementsByEpisode, undoDetail, type DecisionFact, type LedgerDetail } from "@/lib/game/decision-apply";
import { publicMediaSrc } from "@/lib/game/selectors";
import { previewLines, type PreviewLine } from "@/lib/game/results-changes";
import type { LeagueState } from "@/lib/game/types";
import type { BackstageScope } from "./backstage";
import { pool, withLeagueLock, HttpError } from "./db";
import { leagueStates, readStates } from "./league-states";
import { notifyResultsChanged, type ChangedGame } from "./push-events";
import { finalAtOf, seasonSchedules } from "./schedule";
import { seasonCastRefs, syncLeagueDecisions, type CorrectedFact } from "./season-decisions";

// Corrections and house rulings (docs/PLAN-new-design.md step 6b). When the shared check takes a result out of a game
// (or changes it), the season sync leaves a line in that game's Recent changes (kind results.correction) with what changed
// and each player's points. These read them back for a couch: the episode's plate, the line in Episodes, and Backstage ›
// Results' Corrections, where whoever runs the games may keep the old result as a HOUSE RULING (league_rulings): previewed
// first (tier 2), for every game of theirs it reached at once (linked leagues rule together), shown to their players on the
// episode, and never in the shared facts or stats. Dropping it lets the correction apply. A correction that ADDS (a result
// the shared check confirmed after the episode's results were in, step 6b part 3) is refused the same way: the ruling
// keeps it out (`keeps.absent`).

export interface Correction {
  episode: number;
  at: string;
  decisionId: string;
  name: string;
  /** "Found an idol", "Voted Out". */
  label: string;
  change: "removed" | "changed" | "added";
  /** What it says now, when it changed ("Brady Booker · Quit"). */
  to: string | null;
  /** Your points in each game it changed. */
  you: { game: string; delta: number }[];
  /** Each game it reached, with everyone whose points moved. */
  games: { leagueId: string; name: string; deltas: { name: string; delta: number }[] }[];
  /** The house ruling that keeps the old result, if one does. */
  ruling: { by: string | null; at: string } | null;
  /** What was changed in one go shares it: a page says it once, with the one total. */
  batch: string | null;
  /** Whoever made it, by first name: someone on one of these couches, else null. */
  who: string | null;
  /** Whether a ruling can keep the old result: not for a game's own result that Make every game match took out. */
  keepable: boolean;
  /** Nothing was corrected: someone changed it in these games only (fix-here.ts). */
  hereOnly?: true;
}

// A correction's fact is a season decision (its id), or a game's own result that Make every game match took out
// (`own:<kind>:<id>`, season-decisions.ts): no decision to read, and nothing a ruling can keep.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isDecision = (id: string) => UUID.test(id);

interface CorrectionRow {
  league_id: string;
  league_name: string;
  episode: number;
  batch: string | null;
  created_at: Date;
  detail: { facts: CorrectedFact[]; deltas: Record<string, number> };
}

/**
 * The corrections that reached these games, newest first, for episodes up to `seen` (they name who and what), or for one
 * `episode` only (its page). Only one still true: a result taken out that hasn't come back, or one changed that hasn't
 * changed again.
 */
export async function couchCorrections(leagueIds: string[], seen: number, viewerId: string, episode?: number): Promise<Correction[]> {
  if (!leagueIds.length) return [];
  const [{ rows }, here] = await Promise.all([
    pool.query<CorrectionRow>(
      `SELECT c.league_id, l.name AS league_name, c.episode, c.batch, c.created_at, c.detail
         FROM league_changes c JOIN leagues l ON l.id = c.league_id
        WHERE c.league_id = ANY($1::uuid[]) AND c.kind = 'results.correction' AND c.episode <= $2 AND ($3::int IS NULL OR c.episode = $3)
        ORDER BY c.created_at DESC LIMIT 100`,
      [leagueIds, Number.isFinite(seen) ? seen : 100000, episode ?? null]
    ),
    keptHere(leagueIds, seen, episode),
  ]);
  if (!rows.length) return hereOnly(here, new Set());
  const ids = [...new Set(rows.flatMap((r) => r.detail.facts.map((f) => f.id)))].filter(isDecision);
  const [{ rows: now }, { rows: rulings }, { rows: seats }, states] = await Promise.all([
    pool.query<{ id: string; status: string; method: string; castaway_name: string; who: string | null }>(
      `SELECT d.id, d.status, COALESCE(d.applied->>'method', d.method) AS method, COALESCE(d.applied->>'castawayName', d.castaway_name) AS castaway_name,
              CASE WHEN EXISTS (SELECT 1 FROM couch_members m JOIN leagues l ON l.couch_id = m.couch_id WHERE l.id = ANY($2::uuid[]) AND m.user_id = u.id)
                   THEN left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) END AS who
         FROM season_decisions d LEFT JOIN "user" u ON u.id = d.decided_by WHERE d.id = ANY($1::uuid[])`,
      [ids, leagueIds]
    ),
    pool.query<{ league_id: string; decision_id: string; created_at: Date; who: string | null }>(
      `SELECT r.league_id, r.decision_id, r.created_at, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS who FROM league_rulings r LEFT JOIN "user" u ON u.id = r.ruled_by
        WHERE r.league_id = ANY($1::uuid[]) AND r.decision_id = ANY($2::uuid[])`,
      [leagueIds, ids]
    ),
    pool.query<{ league_id: string; player_id: string }>("SELECT league_id, player_id FROM league_memberships WHERE league_id = ANY($1::uuid[]) AND user_id = $2 AND player_id IS NOT NULL", [leagueIds, viewerId]),
    readStates(leagueIds),
  ]);
  const current = new Map(now.map((d) => [d.id, d]));
  const mine = new Map(seats.map((s) => [s.league_id, s.player_id]));
  const playerName = (leagueId: string, playerId: string) => (states.get(leagueId) as LeagueState | undefined)?.players.find((p) => p.id === playerId)?.name ?? "someone";

  // Each result's corrections in each game, newest first. One put in and taken out again, or out and back in, is as it was before the two: what's
  // left says what the older ones said, or nothing.
  const each = new Map<string, { r: CorrectionRow; f: CorrectedFact }[]>();
  for (const r of rows) for (const f of r.detail.facts) each.set(`${r.league_id}|${f.id}`, [...(each.get(`${r.league_id}|${f.id}`) ?? []), { r, f }]);
  const stands = new Set<CorrectedFact>();
  for (const list of each.values()) {
    let at = 0;
    while (list[at + 1] && [list[at].f.change, list[at + 1].f.change].sort().join() === "added,removed") at += 2;
    if (list[at]) stands.add(list[at].f);
  }

  const out = new Map<string, Correction>();
  for (const r of rows) {
    for (const f of r.detail.facts) {
      // One game's newest correction of a result is the one that counts there.
      if (!stands.has(f)) continue;
      const d = current.get(f.id);
      // One changed and since changed back says what it always did.
      const asItWas = f.change === "changed" && !!d && !!f.was && (f.was.applied?.method ?? f.was.method ?? "") === (d.method ?? "") && (f.was.applied?.castawayName || f.was.castaway_name) === d.castaway_name && f.was.kind !== "event";
      const stillTrue = f.change === "removed" ? d?.status !== "accepted" : d?.status === "accepted" && !asItWas;
      // An addition is still true while the result is in; a later answer can only take it out again.
      if (!stillTrue) continue;
      const key = `${r.episode}|${f.id}`;
      let c = out.get(key);
      if (!c) {
        const ruled = rulings.find((x) => x.decision_id === f.id);
        c = {
          episode: r.episode,
          at: r.created_at.toISOString(),
          decisionId: f.id,
          name: f.name,
          label: f.label,
          change: f.change,
          to: f.to,
          you: [],
          games: [],
          ruling: ruled ? { by: ruled.who, at: ruled.created_at.toISOString() } : null,
          batch: r.batch,
          who: d?.who ?? null,
          keepable: isDecision(f.id),
        };
        out.set(key, c);
      }
      const deltas = Object.entries(r.detail.deltas ?? {}).map(([p, delta]) => ({ name: playerName(r.league_id, p), delta, player: p }));
      c.games.push({ leagueId: r.league_id, name: r.league_name, deltas: deltas.map(({ name, delta }) => ({ name, delta })) });
      const me = deltas.find((x) => x.player === mine.get(r.league_id));
      if (me) c.you.push({ game: r.league_name, delta: me.delta });
    }
  }
  return [...out.values(), ...(await hereOnly(here, new Set([...out.values()].map((c) => c.decisionId))))].sort((a, b) => b.at.localeCompare(a.at));
}

interface KeptHere {
  decision_id: string;
  league_id: string;
  league_name: string;
  created_at: Date;
  who: string | null;
  keeps: DecisionFact & { absent?: boolean };
}
/** Every house ruling in these games, newest first, for episodes up to `seen` or one `episode`'s. */
async function keptHere(leagueIds: string[], seen: number, episode: number | undefined): Promise<KeptHere[]> {
  const { rows } = await pool.query<KeptHere>(
    `SELECT r.decision_id, r.league_id, l.name AS league_name, r.created_at, r.keeps, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS who
       FROM league_rulings r JOIN leagues l ON l.id = r.league_id LEFT JOIN "user" u ON u.id = r.ruled_by
      WHERE r.league_id = ANY($1::uuid[]) AND (r.keeps->>'episode_number')::int <= $2 AND ($3::int IS NULL OR (r.keeps->>'episode_number')::int = $3) ORDER BY r.created_at DESC`,
    [leagueIds, Number.isFinite(seen) ? seen : 100000, episode ?? null]
  );
  return rows;
}

/** The house rulings that answer no correction (fix-here.ts): what these games count, or don't, that the season never changed. Said as the
 *  correction each one keeps out: one the season has reads as added, one it hasn't as taken out. */
async function hereOnly(rulings: KeptHere[], listed: Set<string>): Promise<Correction[]> {
  const mine = rulings.filter((r) => !listed.has(r.decision_id));
  if (!mine.length) return [];
  const states = await readStates([...new Set(mine.map((r) => r.league_id))]);
  const out = new Map<string, Correction>();
  for (const r of mine) {
    const k = r.keeps;
    const state = states.get(r.league_id) as LeagueState | undefined;
    const c = out.get(r.decision_id) ?? {
      episode: k.episode_number,
      at: r.created_at.toISOString(),
      decisionId: r.decision_id,
      name: k.applied?.castawayName || k.castaway_name,
      label: k.kind === "event" ? (state ? momentName(state, k.applied?.eventType || k.event_type) : k.event_type) : k.kind === "group" ? `Joined ${k.applied?.method ?? k.method}` : (k.applied?.method ?? k.method) || (k.kind === "exiled" ? "Exiled" : k.kind),
      change: k.absent ? ("added" as const) : ("removed" as const),
      to: null,
      you: [],
      games: [],
      ruling: { by: r.who, at: r.created_at.toISOString() },
      batch: null,
      who: null,
      keepable: true,
      hereOnly: true as const,
    };
    c.games.push({ leagueId: r.league_id, name: r.league_name, deltas: [] });
    out.set(r.decision_id, c);
  }
  return [...out.values()];
}

/** The result as it was before the correction, in the games of yours it reached: what a ruling keeps. */
async function kept(scope: BackstageScope, decisionId: string) {
  const ids = scope.games.map((g) => g.leagueId);
  const { rows } = await pool.query<CorrectionRow & { batch: string }>(
    `SELECT DISTINCT ON (c.league_id) c.league_id, l.name AS league_name, c.episode, c.created_at, c.detail, c.batch
       FROM league_changes c JOIN leagues l ON l.id = c.league_id
      WHERE c.league_id = ANY($1::uuid[]) AND c.kind = 'results.correction' AND c.detail->'facts' @> $2::jsonb
      ORDER BY c.league_id, c.created_at DESC`,
    [ids, JSON.stringify([{ id: decisionId }])]
  );
  if (!rows.length) throw new HttpError(404, "That correction didn't reach your games");
  const fact = rows[0].detail.facts.find((f) => f.id === decisionId)!;
  return { rows, fact, episode: rows[0].episode };
}

/**
 * Keeps the old result as a house ruling, in every game of yours the correction reached (tier 2): `preview` says what it
 * does to each game first and writes nothing.
 */
export async function keepOldResult(scope: BackstageScope, decisionId: string, opts: { preview?: boolean } = {}): Promise<{ lines: PreviewLine[]; games: number } | { games: number; batch: string }> {
  const { rows, fact, episode } = await kept(scope, decisionId);
  const { rows: already } = await pool.query("SELECT 1 FROM league_rulings WHERE decision_id = $1 AND league_id = ANY($2::uuid[])", [decisionId, rows.map((r) => r.league_id)]);
  if (already.length) throw new HttpError(409, "Your games already keep the old result");
  const keeps = fact.was as DecisionFact;
  if (opts.preview) {
    const states = await leagueStates(rows.map((r) => r.league_id));
    const { rows: seats } = await pool.query("SELECT player_id, user_id FROM league_memberships WHERE league_id = ANY($1::uuid[]) AND player_id IS NOT NULL", [rows.map((r) => r.league_id)]);
    const users = new Map(seats.map((s) => [s.player_id, s.user_id]));
    const client = await pool.connect();
    try {
      const refs = await seasonCastRefs(client, scope.seasonId);
      // First the result itself, as your games will count it again (or, for one the check added, won't).
      const any = states.get(rows[0].league_id) as LeagueState | undefined;
      const who = any?.castaways.find((c) => c.name === fact.name);
      const absent = (keeps as { absent?: boolean }).absent === true;
      const lines: PreviewLine[] = [{ face: { kind: "castaway", name: fact.name, photo: publicMediaSrc(who?.photoUrl) }, label: `${calledOf(who ?? { name: fact.name })} · ${fact.label} · Episode ${episode}`, change: absent ? "Not counted here" : "Counts here", dir: null }];
      const { rows: ledger } = absent
        ? await client.query("SELECT league_id, detail FROM league_applied_decisions WHERE decision_id = $1 AND league_id = ANY($2::uuid[])", [decisionId, rows.map((r) => r.league_id)])
        : { rows: [] as { league_id: string; detail: LedgerDetail }[] };
      for (const r of rows) {
        const before = states.get(r.league_id) as LeagueState | undefined;
        if (!before) continue;
        const after = structuredClone(before);
        if (absent) {
          const entry = ledger.find((x) => x.league_id === r.league_id);
          if (entry) undoDetail(after, entry.detail);
        } else applyDecision(after, keeps, refs);
        if (keeps.kind === "elimination") orderPlacementsByEpisode(after);
        const game = scope.games.find((g) => g.leagueId === r.league_id);
        lines.push(...previewLines(before, after, game?.gameName ?? r.league_name, (p) => users.get(p) ?? null));
      }
      return { lines, games: rows.length };
    } finally {
      client.release();
    }
  }
  const batch = crypto.randomUUID();
  const moved: Moved[] = [];
  for (const r of rows) {
    await withLeagueLock(
      r.league_id,
      async (s, client) => {
        const before = totals(s);
        await client.query("INSERT INTO league_rulings (league_id, decision_id, keeps, ruled_by) VALUES ($1, $2, $3::jsonb, $4) ON CONFLICT DO NOTHING", [
          r.league_id,
          decisionId,
          JSON.stringify(keeps),
          scope.user.id,
        ]);
        await syncLeagueDecisions(client, r.league_id, s, { noCorrections: true });
        moved.push({ leagueId: r.league_id, name: scope.games.find((g) => g.leagueId === r.league_id)?.name ?? r.league_name, state: s, deltas: deltasOf(before, s) });
      },
      {
        userId: scope.user.id,
        kind: "results.ruling",
        tier: 2,
        episode,
        text: (keeps as { absent?: boolean }).absent ? `House ruling: Episode ${episode}'s added result doesn't count here` : `House ruling: kept Episode ${episode}'s old result`,
        batch,
        detail: { decisionId, name: fact.name, label: fact.label },
        undo: { type: "ruling", decisionId, episode },
      }
    );
  }
  await tellRuling(scope, batch, episode, moved, `Whoever runs your game kept the old result for ${fact.name}: ${fact.label}`);
  return { games: rows.length, batch };
}

/** Drops a house ruling in your games: the correction applies there again. */
export async function dropRuling(scope: BackstageScope, decisionId: string): Promise<{ games: number }> {
  const ids = scope.games.map((g) => g.leagueId);
  const { rows } = await pool.query<{ league_id: string; episode: number }>(
    "SELECT r.league_id, (r.keeps->>'episode_number')::int AS episode FROM league_rulings r WHERE r.decision_id = $1 AND r.league_id = ANY($2::uuid[])",
    [decisionId, ids]
  );
  if (!rows.length) throw new HttpError(404, "There's no ruling on that here");
  const batch = crypto.randomUUID();
  const moved: Moved[] = [];
  for (const r of rows) {
    await withLeagueLock(
      r.league_id,
      async (s, client) => {
        const before = totals(s);
        await client.query("DELETE FROM league_rulings WHERE league_id = $1 AND decision_id = $2", [r.league_id, decisionId]);
        await syncLeagueDecisions(client, r.league_id, s, { noCorrections: true });
        moved.push({ leagueId: r.league_id, name: scope.games.find((g) => g.leagueId === r.league_id)?.name ?? "Your game", state: s, deltas: deltasOf(before, s) });
        // The ruling's own line can't be undone any more: there's nothing left to drop.
        await client.query(
          "UPDATE league_changes SET undone_at = now(), undone_by = $3 WHERE league_id = $1 AND kind = 'results.ruling' AND undone_at IS NULL AND undo->>'decisionId' = $2",
          [r.league_id, decisionId, scope.user.id]
        );
      },
      { userId: scope.user.id, kind: "results.ruling", tier: 2, episode: r.episode, text: `Dropped the house ruling on Episode ${r.episode}`, batch, detail: { decisionId }, undo: null }
    );
  }
  if (rows.length) await tellRuling(scope, batch, rows[0].episode, moved, "Whoever runs your game let a correction count again");
  return { games: rows.length };
}

export type Moved = Omit<ChangedGame, "changes">;

/** Each player's total in a game. */
export const totals = (s: LeagueState) => new Map(StateLogic.computeScores(s).map((r) => [r.playerId, r.total]));

/** How each player's total moved since `before`. */
export const deltasOf = (before: Map<string, number>, s: LeagueState): Record<string, number> =>
  Object.fromEntries([...totals(s)].map(([p, t]) => [p, t - (before.get(p) ?? 0)]).filter(([, d]) => d !== 0));

/**
 * A house ruling after the episode's final results is news for its games' players (docs/PLAN-results-settle.md, the user's
 * 2026-11-20: "if the gamemaker/admin make any overriding changes afterward you will be notified"), one notice a person, never
 * to whoever made it. Before final results it's quiet, as a correction is.
 */
export async function tellRuling(scope: Pick<BackstageScope, "seasonId"> & { user: { id: string } }, batch: string, episode: number, moved: Moved[], line: string): Promise<void> {
  if (!moved.length) return;
  const at = finalAtOf((await seasonSchedules([scope.seasonId])).get(scope.seasonId))(episode);
  if (!at || Date.parse(at) > Date.now()) return;
  notifyResultsChanged({ seasonId: scope.seasonId, batch, games: moved.map((m) => ({ ...m, changes: [{ episode, facts: [], line }] })), actorUserId: scope.user.id });
}

/** A league's rulings for an episode, for its page: "House ruling (alex): Brady's idol still counts here". */
export async function rulingsFor(leagueIds: string[], episode: number): Promise<{ decisionId: string; leagueId: string; by: string | null; name: string; label: string; absent: boolean }[]> {
  if (!leagueIds.length) return [];
  const { rows } = await pool.query(
    `SELECT r.decision_id, r.league_id, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS who, r.keeps
       FROM league_rulings r LEFT JOIN "user" u ON u.id = r.ruled_by
      WHERE r.league_id = ANY($1::uuid[]) AND (r.keeps->>'episode_number')::int = $2`,
    [leagueIds, episode]
  );
  const states = await readStates([...new Set(rows.map((r) => r.league_id as string))]);
  return rows.map((r) => {
    const state = states.get(r.league_id) as LeagueState | undefined;
    const k = r.keeps as DecisionFact;
    const label =
      k.kind === "event"
        ? (state ? momentName(state, k.event_type) : k.event_type)
        : k.kind === "noexit"
          ? "Nobody went home"
          : k.method || k.kind;
    return { decisionId: r.decision_id, leagueId: r.league_id, by: r.who, name: k.castaway_name, label, absent: (r.keeps as { absent?: boolean }).absent === true };
  });
}
