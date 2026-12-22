import crypto from "crypto";
import type { PoolClient } from "pg";
import { ownResults, removeOwn, type LedgerDetail } from "@/lib/game/decision-apply";
import { isExit, isGroup, type FixChange } from "@/lib/game/result-fix";
import type { LeagueState } from "@/lib/game/types";
import type { SessionUser } from "./auth-helpers";
import type { RulingsUndo } from "./change-log";
import { withLeagueLock } from "./db";
import { deltasOf, tellRuling, totals, type Moved } from "./rulings";
import { ownRow, syncLeagueDecisions, type KeptFact } from "./season-decisions";

// "Change it only in Lineup League" (docs/PLAN-episodes-tab.md part 2): a result put right in one couch's games and nowhere else, as a house
// ruling (league_rulings), the same one Games you run › Results keeps and drops. What the season has and this game shouldn't is ruled out
// (`keeps.absent`); what it should have and the season hasn't is ruled in, on a season result that's there and removed, so an answer that
// reports it later finds it. One only this game ever had is simply taken out. Undone from Recent changes.

/** A change as the season stores it. */
export interface StoredFact {
  kind: "event" | "elimination" | "group" | "exiled";
  name: string;
  /** The event's id; "" for a way out, a new tribe and exile. */
  eventType: string;
  /** How they left, or the tribe they joined. */
  method: string;
}
export function storedOf(c: Pick<FixChange, "name" | "type">, exileType: string | null): StoredFact {
  if (isExit(c.type)) return { kind: "elimination", name: c.name, eventType: "", method: c.type.slice(4) };
  if (isGroup(c.type)) return { kind: "group", name: c.name, eventType: "", method: c.type.slice(6) };
  if (exileType && c.type === exileType) return { kind: "exiled", name: c.name, eventType: "", method: "" };
  return { kind: "event", name: c.name, eventType: c.type, method: "" };
}

export interface HereFix {
  seasonId: string;
  episode: number;
  takes: FixChange[];
  puts: FixChange[];
  exileType: string | null;
  postMerge: boolean;
}

type Row = { id: string; status: string; keeps: KeptFact };
const KEEPS = "episode_number, post_merge, kind, castaway_name, method, event_type, jury_votes, units, applied";
const row = ({ id, status, ...keeps }: KeptFact & { id: string; status: string }): Row => ({ id, status, keeps });

/** The rulings one league needs, written, and the league brought in line; inside its lock. Answers how to take it back. */
export async function ruleHere(client: PoolClient, leagueId: string, state: LeagueState, fix: HereFix, by: string): Promise<RulingsUndo> {
  const own: KeptFact[] = [];
  /** What each season result should be here: kept as this, kept out, or simply the season's. */
  const want = new Map<string, KeptFact | "shared">();
  const ids = fix.takes.map((t) => t.id).filter((id): id is string => !!id && !id.startsWith("own:"));
  const { rows: theirs } = await client.query(`SELECT id, status, ${KEEPS} FROM season_decisions WHERE id = ANY($1::uuid[]) AND season_id = $2 AND episode_number = $3`, [ids, fix.seasonId, fix.episode]);
  // Out of this game: the season's is ruled out; one a ruling kept here goes back to the season's (which hasn't got it).
  for (const r of theirs.map(row)) want.set(r.id, r.status === "accepted" ? { ...r.keeps, absent: true } : "shared");
  const mine = fix.takes.filter((t) => t.id?.startsWith("own:"));
  if (mine.length) {
    const { rows } = await client.query<{ detail: LedgerDetail }>("SELECT detail FROM league_applied_decisions WHERE league_id = $1", [leagueId]);
    const nameOf = (id: string) => state.castaways.find((c) => c.id === id)?.name ?? "";
    for (const t of mine) {
      const f = storedOf(t, fix.exileType);
      const o = ownResults(state, rows.map((r) => r.detail), fix.episode).find((x) => x.kind === f.kind && nameOf(x.castawayId).toLowerCase() === f.name.toLowerCase() && (x.kind !== "event" || x.eventType === f.eventType));
      if (!o) continue;
      own.push({ ...ownRow(state, fix.episode, o), castaway_name: nameOf(o.castawayId) });
      removeOwn(state, fix.episode, o);
    }
  }
  for (const p of fix.puts) {
    const f = storedOf(p, fix.exileType);
    // The season's row for it, made if there isn't one: there and removed, as something nobody has reported.
    await client.query(
      `INSERT INTO season_decisions (season_id, episode_number, post_merge, kind, castaway_name, method, event_type, confidence, from_research, status, fact_status, decided_at, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'low', false, 'rejected', 'removed', clock_timestamp(), clock_timestamp())
       ON CONFLICT (season_id, episode_number, kind, castaway_name, event_type) DO NOTHING`,
      [fix.seasonId, fix.episode, fix.postMerge, f.kind, f.name, f.method, f.eventType]
    );
    const { rows } = await client.query(`SELECT id, status, ${KEEPS} FROM season_decisions WHERE season_id = $1 AND episode_number = $2 AND kind = $3 AND lower(castaway_name) = lower($4) AND event_type = $5`, [fix.seasonId, fix.episode, f.kind, f.name, f.eventType]);
    const r = row(rows[0]);
    const now = r.keeps.applied?.method ?? r.keeps.method;
    const itself = (!r.keeps.applied?.castawayName || r.keeps.applied.castawayName.toLowerCase() === f.name.toLowerCase()) && (now ?? "") === f.method;
    want.set(r.id, r.status === "accepted" && itself ? "shared" : { ...r.keeps, castaway_name: f.name, method: f.method, applied: null });
  }
  const { rows: before } = await client.query<{ decision_id: string; keeps: KeptFact }>("SELECT decision_id, keeps FROM league_rulings WHERE league_id = $1 AND decision_id = ANY($2::uuid[])", [leagueId, [...want.keys()]]);
  const had = new Map(before.map((b) => [b.decision_id, b.keeps]));
  for (const [id, keeps] of want) {
    await client.query("DELETE FROM league_rulings WHERE league_id = $1 AND decision_id = $2", [leagueId, id]);
    if (keeps !== "shared") await client.query("INSERT INTO league_rulings (league_id, decision_id, keeps, ruled_by) VALUES ($1, $2, $3::jsonb, $4)", [leagueId, id, JSON.stringify(keeps), by]);
  }
  await syncLeagueDecisions(client, leagueId, state, { noCorrections: true });
  return { type: "rulings", episode: fix.episode, was: [...want.keys()].map((id) => ({ decisionId: id, keeps: had.get(id) ?? null })), own };
}

/** Changed in these games only, each with its line in Recent changes; players hear of it once the episode's results are final (as any ruling). */
export async function changeHere(user: SessionUser, games: { leagueId: string; name: string }[], fix: HereFix): Promise<{ batch: string; games: number }> {
  const batch = crypto.randomUUID();
  const moved: Moved[] = [];
  for (const g of games) {
    let undo: RulingsUndo | null = null;
    await withLeagueLock(
      g.leagueId,
      async (state, client) => {
        const before = totals(state);
        undo = await ruleHere(client, g.leagueId, state, fix, user.id);
        moved.push({ leagueId: g.leagueId, name: g.name, state, deltas: deltasOf(before, state) });
      },
      () => ({ userId: user.id, kind: "results.ruling", tier: 2, episode: fix.episode, text: `House ruling: a result changed in Episode ${fix.episode}, here only`, batch, detail: { fix: true }, undo })
    );
  }
  await tellRuling({ seasonId: fix.seasonId, user }, batch, fix.episode, moved, "Whoever runs your game changed a result here only");
  return { batch, games: moved.length };
}
