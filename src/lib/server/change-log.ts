import type { BotSeatSnapshot } from "@/lib/game/computer-players";
import crypto from "crypto";
import type { Pool, PoolClient } from "pg";
import { type ResultsUndo } from "@/lib/game/results-changes";
import type { LeagueState } from "@/lib/game/types";
import type { KeptUndo } from "./game-kept";
import type { SeatAsItWas } from "./seat-back";
import type { SeatMoveKind } from "./shared-seats";

// Writing Recent changes (docs/PLAN-new-design.md step 5; db/migrations/0111): every change someone makes to a game for
// others appends a line in the same transaction as the change: withLeagueLock's `change` (db.ts), or recordChange with
// the write's own client. Reading them and Undo are league-changes.ts. Guards by blast radius: tier 1 (affects others,
// reversible) and tier 2 (moves standings) carry their undo, open until the next episode airs; tier 3 (hard to undo:
// someone taken out of the games, or leaving them; a game deleted) is restorable for 30 days. A player's own moves (their lineup, their pick) are tier 0 and aren't logged. Lines are written to give nothing
// away: "Applied Episode 6's results to 3 games", never who went home. Kept apart from db.ts's imports' other way round.

export type Tier = 0 | 1 | 2 | 3;

/** A settings field put back (tier 1): only fields whose change does nothing else (SIDE_EFFECTS). */
export interface SettingsUndo {
  type: "settings";
  field: string;
  before: unknown;
  after: unknown;
}

/** A role handed back (tier 1). */
export interface RoleUndo {
  type: "role";
  userId: string;
  before: string;
  after: string;
}

/** Several settings put back at once (a waiver feel, Reset to recommended, Fine-tune). A field absent before is removed. */
export interface SettingsSetUndo {
  type: "settingsSet";
  before: Record<string, unknown>;
  after: Record<string, unknown>;
  /** What the change took from people with it: lineups cut to fewer, a week of replacements shut (game-kept.ts). */
  kept?: KeptUndo;
}

/** A waiver run taken back (tier 2), while its free agency is still open (WaiverLogic.undo). */
export interface WaiverRunUndo {
  type: "waivers";
  periodId: string;
}

/** Somebody picked for a friend, in a game that replaces as you go (replace.ts): whoever came in for them after that episode goes back. */
export interface ReplaceUndo {
  type: "replace";
  playerId: string;
  episode: number;
}

/** Someone taken out of a game, or who left it (tier 3): their seat and membership come back. */
export interface MemberUndo {
  type: "member";
  userId: string;
  playerId: string;
  name: string;
  role: string;
  seen: number | null;
  /** Before the draft the seat went entirely (it comes back as `seat` has it); after it, it was disabled and is reclaimed. */
  removed: boolean;
  /** A seat that went entirely, as it was (seat-back.ts). None on lines from before December 24, 2026. */
  seat?: SeatAsItWas;
  /** A10 part 4b: a team they shared stayed with the others on it (neither removed nor disabled): they come back to it. */
  shared?: boolean;
}

/** An answer someone sent taken back (step 6b): it stops counting as a source, and every league follows. */
export interface SubmissionUndo {
  type: "submission";
  researchId: string;
  episode: number;
}

/** A house ruling dropped (step 6b): the shared result applies in this league again. */
export interface RulingUndo {
  type: "ruling";
  decisionId: string;
  episode: number;
}

/** A result changed in one couch's games only (fix-here.ts): each ruling as it was (null: none), and the game's own results it took out. */
export interface RulingsUndo {
  type: "rulings";
  episode: number;
  was: { decisionId: string; keeps: unknown }[];
  own: unknown[];
}

/**
 * The couch's own rulebook (step 6b part 3), taken back in each game it reached: made ours (the games follow the
 * season's again), followed again (the copy comes back), its blocks changed (what counts, a moment of its own: the base
 * as it was, while the copy is still at `version`), or a show change added or skipped (the edit's status back).
 */
export interface RulebookUndo {
  type: "rulebook";
  action: "ours" | "follow" | "blocks" | "edit";
  rulebookId: string;
  before?: unknown;
  version?: number;
  editId?: string;
  status?: { before: string; after: string };
}

/** A draft pick made for someone (step 7), taken back while it's still the draft's last: they're on the clock again. */
export interface DraftPickUndo {
  type: "draftPick";
  castawayId: string;
  playerId: string;
  n: number;
}

/**
 * A game deleted (step 10 part 2b, tier 3): restorable for 30 days by whoever ran it. Its people's memberships as they were
 * (whole rows), and the linked group it left.
 */
export interface GameUndo {
  type: "game";
  memberships: unknown[];
  groupId: string | null;
  groupPosition: number | null;
  /** Its Commissioners when it was deleted: who may bring it back. */
  commissioners: string[];
}

/** Settings Round 3b (typed undos, rule 6): an episode's lock as it was (game-set.ts applyLock). */
export interface EpisodeLockUndo {
  type: "episodeLock";
  episodeId: string;
  before: LockFlags;
  after: LockFlags;
}
export interface LockFlags {
  lineupsLocked: boolean;
  openPastAir: boolean;
}

/** A game of questions' own as they were (game-board.ts), by id; `whole`: the questions themselves, so one of its own that was taken off comes back as it was. */
export interface QuestionsUndo {
  type: "questionList";
  before: string[];
  after: string[];
  whole?: unknown[];
}

/** Computer players (computer-players.ts changeBots): one added (it goes), a level (back), or seats taken out (they come back, with
 *  whoever they'd drafted while nobody else holds them). */
export interface BotUndo {
  type: "bot";
  action: "add" | "level" | "remove";
  playerId?: string;
  before?: string;
  after?: string;
  seats?: BotSeatSnapshot[];
}

export type ChangeUndo = ResultsUndo | SettingsUndo | RoleUndo | SettingsSetUndo | WaiverRunUndo | ReplaceUndo | MemberUndo | SubmissionUndo | RulingUndo | RulingsUndo | RulebookUndo | DraftPickUndo | GameUndo | EpisodeLockUndo | QuestionsUndo | BotUndo;

export interface ChangeSpec {
  /** Who did it; null when it applied on its own. */
  userId: string | null;
  /** results.quick (who went home), results.full, results (entered another way), settings, role, waivers, ... */
  kind: string;
  tier: Tier;
  /** The line everyone on the couch reads: names nobody who went home. */
  text: string;
  episode?: number | null;
  detail?: Record<string, unknown> | null;
  undo?: ChangeUndo | null;
  /** One action across several games shares a batch (one line on the page). */
  batch?: string;
  /** Until when Undo is open, when it isn't the next episode's airtime (tier 3: 30 days). */
  undoUntil?: Date;
}

/** A change worked out once the write has run, from the league before and after it; null when there's nothing to log. */
export type ChangeOf = ChangeSpec | (((before: LeagueState, after: LeagueState) => ChangeSpec | null) & { seatMove?: SeatMove });

/** A10 part 4b: a move someone made for their own seat, recorded where the seat is shared (shared-seats.ts recordSeatMove: a team
 *  two people share, who made each of its moves). Carried by a ChangeOf to withLeagueLock, which writes it in the move's own
 *  transaction. */
export interface SeatMove {
  userId: string;
  playerId: string;
  kind: SeatMoveKind;
  /** The episode it was for ('' or left out: a move that isn't an episode's). */
  episodeId?: string;
}

const WEEK_MS = 7 * 24 * 3600 * 1000;

/** Until when a change can be undone: the next episode's airtime (after `episode`, else the next to air), else a week. */
function undoUntil(state: Pick<LeagueState, "episodes"> | null, episode: number | null | undefined): Date {
  const now = Date.now();
  const airs = (state?.episodes ?? [])
    .filter((e) => e.airsAt && (episode != null ? e.number > episode : Date.parse(e.airsAt) > now))
    .map((e) => Date.parse(e.airsAt!))
    .filter((t) => t > now);
  return new Date(airs.length ? Math.min(...airs) : now + WEEK_MS);
}

/**
 * Appends one change, inside the write's own transaction. Its own savepoint: a line that can't be written is logged and
 * left out, and never takes the write down with it (the classic app's writes go through here too).
 */
export async function recordChange(client: PoolClient, leagueId: string, state: Pick<LeagueState, "episodes"> | null, spec: ChangeSpec): Promise<void> {
  await client.query("SAVEPOINT league_change");
  try {
    await client.query(
      `INSERT INTO league_changes (batch, league_id, user_id, kind, tier, episode, text, detail, undo, undo_until)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9::jsonb, $10)`,
      [
        spec.batch ?? crypto.randomUUID(),
        leagueId,
        spec.userId,
        spec.kind,
        spec.tier,
        spec.episode ?? null,
        spec.text,
        spec.detail ? JSON.stringify(spec.detail) : null,
        spec.undo ? JSON.stringify(spec.undo) : null,
        spec.undo ? (spec.undoUntil ?? undoUntil(state, spec.episode)) : null,
      ]
    );
    await client.query("RELEASE SAVEPOINT league_change");
  } catch (e) {
    await client.query("ROLLBACK TO SAVEPOINT league_change");
    console.error(`[league-changes] league ${leagueId}: couldn't log "${spec.text}":`, e);
  }
}

// ---- what the routes pass ----

// Settings Backstage never changes as a set, and the big ones a settings diff shouldn't carry. The game's spec (settings.game,
// the game-specs flag) follows its fields: an Undo puts the fields back and the spec with them (StateLogic.syncGame).
const NOT_A_SETTING = new Set(["showFormat", "showFormatData", "leagueRulesetData", "seasonRuleChanges", "adoptedRuleChanges", "declinedRuleChanges", "rulebook", "eventPoints", "game"]);

type Settings = Record<string, unknown>;
/** The settings that are different, as they were and as they are (one that isn't there: null); null when none is. */
export function settingsDiff(before: Settings, after: Settings): { before: Settings; after: Settings } | null {
  const fields = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((k) => !NOT_A_SETTING.has(k) && JSON.stringify(before[k] ?? null) !== JSON.stringify(after[k] ?? null));
  return fields.length ? { before: Object.fromEntries(fields.map((k) => [k, before[k] ?? null])), after: Object.fromEntries(fields.map((k) => [k, after[k] ?? null])) } : null;
}
/** Several settings changed at once (tier 1): the line, and an Undo that puts every changed field back as it was. */
export function settingsSetChange(userId: string, text: string, opts: { kind?: string; batch?: string } = {}): ChangeOf {
  return (before, after) => {
    const d = settingsDiff(before.settings as unknown as Settings, after.settings as unknown as Settings);
    return d && { userId, kind: opts.kind ?? "settings", tier: 1, text, batch: opts.batch, detail: { fields: Object.keys(d.after) }, undo: { type: "settingsSet", ...d } };
  };
}

/** A change made for the game that isn't results or settings: the line only (`tier` 1 unless it moves standings). */
export function plainChange(userId: string, kind: string, text: string, tier: Tier = 1): ChangeSpec {
  return { userId, kind, tier, text };
}

/** Something done for one player (their lineup, their pick, their draft pick): a change only when it's someone else's seat. */
export function forPlayerChange(
  userId: string,
  actorPlayerId: string | null,
  playerId: string,
  kind: string,
  text: (name: string) => string,
  move?: { kind: SeatMoveKind; episodeId?: string }
): ChangeOf {
  const own = !!actorPlayerId && actorPlayerId === playerId;
  const fn = (_before: LeagueState, after: LeagueState): ChangeSpec | null => {
    if (own) return null;
    const name = after.players.find((p) => p.id === playerId)?.name ?? "someone";
    return { userId, kind, tier: 1, text: text(name) };
  };
  // Their own seat's move isn't logged; on a team they share, who made it is recorded (seatMoveOf).
  return own && move ? Object.assign(fn, { seatMove: { userId, playerId, ...move } }) : fn;
}

/** A10 part 4b: a move with no change line of its own (finale picks, a blind sheet, a draft pick), recording who made it when it's
 *  for the actor's own seat and the seat is shared (withLeagueLock: shared-seats.ts recordSeatMove). Undefined otherwise. */
export function seatMoveOf(userId: string, actorPlayerId: string | null, playerId: string | null | undefined, move: { kind: SeatMoveKind; episodeId?: string }): ChangeOf | undefined {
  if (!actorPlayerId || !playerId || actorPlayerId !== playerId) return undefined;
  return Object.assign(() => null, { seatMove: { userId, playerId, ...move } });
}

const ROLE_WORDS: Record<string, string> = { commissioner: "a Commissioner", admin: "a Helper", member: "a player" };

/** A role change (tier 1), written inside setLeagueRole's transaction, with Undo that hands the old role back. */
export async function roleChange(client: PoolClient, leagueId: string, actorId: string, userId: string, before: string, after: string, batch?: string): Promise<void> {
  if (before === after) return;
  const { rows } = await client.query(
    `SELECT left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS name, (SELECT state->'episodes' FROM leagues WHERE id = $1) AS episodes FROM "user" u WHERE u.id = $2`,
    [leagueId, userId]
  );
  await recordChange(client, leagueId, { episodes: rows[0]?.episodes ?? [] }, {
    userId: actorId,
    kind: "role",
    tier: 1,
    text: `Made ${rows[0]?.name ?? "someone"} ${ROLE_WORDS[after] ?? after}`,
    undo: { type: "role", userId, before, after },
    batch,
  });
}

/**
 * A change made outside withLeagueLock (scoring rules, the game's name, the cast from the season, linking games): its
 * line in a transaction of its own, right after the write. Best effort, as recordChange.
 */
export async function logChange(db: Pool, leagueId: string, spec: ChangeSpec): Promise<void> {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query("SELECT state->'episodes' AS episodes FROM leagues WHERE id = $1", [leagueId]);
    await recordChange(client, leagueId, { episodes: rows[0]?.episodes ?? [] }, spec);
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    console.error(`[league-changes] league ${leagueId}: couldn't log "${spec.text}":`, e);
  } finally {
    client.release();
  }
}
