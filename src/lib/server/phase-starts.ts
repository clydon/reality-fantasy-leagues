import type { Pool, PoolClient } from "pg";
import StateLogic from "@/lib/game/state-logic.js";
import { rulebookFor } from "@/lib/game/formats/blocks/index.js";
import { phaseRanges } from "@/lib/game/formats/rulebook-compile.js";
import type { RulebookBlocks } from "@/lib/game/formats/rulebook-schema";
import { epName, showWords } from "@/lib/game/show-words";
import type { GameLabel } from "@/lib/game/show-words";
import type { LeagueState } from "@/lib/game/types";
import { ensureSeasonRulebook, seasonRulebook } from "@db/rulebooks.js";
import { resolveFormat } from "@db/show-formats.js";
import { asKnown } from "./known-rules";
import { recordChange } from "./change-log";
import { pool, withLeagueLock } from "./db";
import { latestAired, seasonSchedules, type SeasonSchedule } from "./schedule";
import { sportsGameNames } from "./sports/game-names";

// Games that start when a phase of the season starts (docs/PLAN-start-a-game-gpt.md step A3 part 2, "The phase start,
// decided"): "When Merged starts" on Start a game and Game settings. The game's span starts at the phase ({ phase } in its
// spec, settings.startPhase) and waits for it; where it plays from (`at`, settings.startEpisode) is settled from data, never
// guessed: the phase's first episode by the rulebook the league plays by (its couch's own copy, else the season's), as
// rulebook-compile.js phaseRanges reads it -- a start a person confirmed on the desk (from research's phaseStarted, results or
// "when N are left" cues) or one the rulebook fixes at an episode. The same start the scoring's phase gates use.
//
// It plays from the later of that and the first episode still open for moves (StateLogic.settleStart), and never moves once
// that's aired. Settled at Start a game when the start is known and ahead, when the desk confirms, corrects or clears a phase
// start (desk-rulebooks.ts writePhase: every league on the season), and after every result as a backstop (season-decisions.ts
// syncSeasonLeagues).

export interface SeasonPhase {
  id: string;
  name: string;
  summary: string | null;
  /** Its first episode, when it's known (confirmed on the desk, or fixed by the rulebook); else null. */
  from: number | null;
  /** The season's first phase: it starts with Episode 1, so it's never a game's start. */
  first: boolean;
}

/** A rulebook's phases, in order, with where each starts (rulebook-compile.js phaseRanges). */
export function phasesOf(blocks: RulebookBlocks | null | undefined, phaseStarts: Record<string, number> | null | undefined): SeasonPhase[] {
  const list = blocks?.season?.phases ?? [];
  const ranges = blocks ? phaseRanges(blocks, phaseStarts ?? {}) : {};
  return list.map((p, i) => ({ id: p.id, name: p.name || p.id, summary: p.summary ?? null, from: ranges[p.id]?.from ?? null, first: i === 0 }));
}

/** A season's rules as blocks, with the phase starts confirmed for it. */
export interface SeasonBook {
  /** Its rulebook's, where it has one. */
  id?: string;
  blocks: RulebookBlocks;
  compiled: { events?: unknown[]; winnerExitMethod?: string | null } | null;
  phaseStarts: Record<string, number>;
}

/** The season's rules as blocks: its rulebook (with its confirmed phase starts), else its show's format read back as blocks. `told`: the last episode
 *  whoever it's for has seen (known-rules.ts); Infinity where it only settles something. */
export async function seasonBlocks(seasonId: string, told: number): Promise<SeasonBook> {
  const whole = await seasonRules(seasonId);
  return whole.id ? asKnown({ ...whole, id: whole.id }, told) : whole;
}
/** The same as its row has them, with nothing said of who may know what: for whoever asks asKnown of them (season-stats.ts blocksOf). */
export async function seasonRules(seasonId: string): Promise<SeasonBook> {
  const row = await seasonRulebook(pool, seasonId);
  if (row?.blocks) return { id: row.id, blocks: row.blocks as RulebookBlocks, compiled: row.compiled ?? null, phaseStarts: row.phaseStarts ?? {} };
  const { rows } = await pool.query("SELECT s.format FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1", [seasonId]);
  const format = await resolveFormat(pool, rows[0]?.format ?? null);
  return { blocks: rulebookFor(format.id, format.data).blocks as RulebookBlocks, compiled: format.data, phaseStarts: {} };
}

/**
 * The phases a game plays by: its own rulebook's (a couch's copy, Make it ours), with the season's confirmed starts under the
 * copy's own (the desk confirms them on the season's, and a copy keeps the ones it was made with), else the season's.
 */
export function phasesFrom(season: SeasonBook, own: { blocks: unknown; phaseStarts?: Record<string, number> | null } | null): SeasonPhase[] {
  if (own?.blocks) return phasesOf(own.blocks as RulebookBlocks, { ...season.phaseStarts, ...(own.phaseStarts ?? {}) });
  return phasesOf(season.blocks, season.phaseStarts);
}

/** The phases of the rulebook a league plays by (phasesFrom); `season`: its season's book, when it's been read already. `told`: for somebody who's seen
 *  through it, so a phase the show sprang later isn't among them; all of them where a game only settles by them. */
export async function leaguePhases(db: Pool | PoolClient, leagueId: string, seasonId: string, season?: SeasonBook, told = Infinity): Promise<SeasonPhase[]> {
  const { rows } = await db.query(
    "SELECT r.id, r.blocks, r.phase_starts, COALESCE(r.compiled ? 'told', false) AS sprung FROM rulebooks r JOIN leagues l ON l.rulebook_id = r.id WHERE l.id = $1 AND r.status <> 'archived'",
    [leagueId]
  );
  const own = rows[0] ? await asKnown({ id: rows[0].id as string, blocks: rows[0].blocks as unknown, phaseStarts: rows[0].phase_starts as Record<string, number> | null, compiled: rows[0].sprung ? { told: [] } : null }, told, db as never) : null;
  return phasesFrom(season ?? (await seasonBlocks(seasonId, told)), own);
}

/** The first episode still open for moves: the one after the latest that's aired (by the schedule) or has results. */
export function openEpisode(state: LeagueState, schedule: SeasonSchedule | undefined, now = new Date()): number {
  return Math.max(StateLogic.SpoilerLogic.latestWithResults(state), latestAired(schedule, now)) + 1;
}

/**
 * Settles where a game that starts at a phase plays from, on a league being written (inside its lock): StateLogic.settleStart
 * with the phase's start from `phases`. What changed ({ from, to }: the episode it plays from, null while it waits), or null.
 */
export function settleIn(state: LeagueState, phases: SeasonPhase[], schedule: SeasonSchedule | undefined, now = new Date()): { from: number | null; to: number | null } | null {
  const phase = StateLogic.startPhase(state);
  // Step A12 part 1: a game that ends before a phase settles its last episode the same way.
  const endPhase = StateLogic.endPhase(state);
  // A game that asks by phase (step A7) records the phases' starts and its windows (StateLogic.settlePhases), after its own start.
  const questions = () => StateLogic.settlePhases(state, { phases: phases.map((p) => ({ id: p.id, from: p.from })), open: openEpisode(state, schedule, now) });
  if (!phase && !endPhase) {
    questions();
    return null;
  }
  const before = { from: StateLogic.startEpisode(state), to: StateLogic.endEpisode(state) };
  const p = phase ? phases.find((x) => x.id === phase && !x.first) : undefined;
  const e = endPhase ? phases.find((x) => x.id === endPhase && !x.first) : undefined;
  const problems = StateLogic.settleStart(state, { from: p?.from ?? null, end: e?.from ?? null, open: openEpisode(state, schedule, now) });
  if (problems.length) {
    console.error(`[phase-starts] couldn't settle where a game starts or ends: ${problems.map((x) => x.problem).join("; ")}`);
    return null;
  }
  questions();
  const after = { from: StateLogic.startEpisode(state), to: StateLogic.endEpisode(state) };
  return after.from === before.from && after.to === before.to ? null : after;
}

/** Recent changes' line for a settled start: "Starts with Merged, at Episode 9" (whether that's aired or still to come), or
 *  "Waits for Merged to start again"; a team's game by its name (epName). */
export function settledLine(state: LeagueState, phases: SeasonPhase[], episodeWord: string, names?: Record<number, GameLabel> | null): string {
  const ep = (n: number) => epName({ episode: episodeWord, names }, n);
  const nameOf = (id: string | null) => phases.find((p) => p.id === id)?.name ?? "its phase";
  const out: string[] = [];
  const id = StateLogic.startPhase(state);
  if (id) {
    const at = StateLogic.startEpisode(state);
    out.push(at === null ? `Waits for ${nameOf(id)} to start again` : `Starts with ${nameOf(id)}, at ${ep(at)}`);
  }
  // Step A12 part 1: an end at a phase: "Ends before Merged, with Episode 8".
  const end = StateLogic.endPhase(state);
  if (end) {
    const last = StateLogic.endEpisode(state);
    out.push(last === null ? `Runs until ${nameOf(end)} starts` : `Ends before ${nameOf(end)}, with ${ep(last)}`);
  }
  return out.join("; ");
}

/**
 * A season's rulebook brought up to date before its games settle after results (db/rulebooks.js ensureSeasonRulebook, as the
 * desk's pages do): a phase start its accepted results already confirm (knownPhaseStarts: a clean switch to post-merge
 * results) is written there, so the season sync settles from it the same time. Failing is logged; the row as it stands still
 * settles.
 */
export async function freshStarts(seasonId: string): Promise<void> {
  try {
    await ensureSeasonRulebook(pool, seasonId);
  } catch (e) {
    console.error(`[phase-starts] season ${seasonId}'s rulebook:`, e);
  }
}

/** A season's schedule, for openEpisode. */
export async function scheduleOf(seasonId: string, now = new Date()): Promise<SeasonSchedule | undefined> {
  return (await seasonSchedules([seasonId], now)).get(seasonId);
}

/**
 * Settles one game that starts at a phase, on a league being written (inside its lock, on its client), with a line in its
 * Recent changes when it moved. True when it did.
 */
export async function settleLeague(client: PoolClient, leagueId: string, state: LeagueState, seasonId: string, schedule: SeasonSchedule | undefined, episodeTerm: string | null, now = new Date(), season?: SeasonBook): Promise<boolean> {
  if (!StateLogic.startPhase(state) && !StateLogic.endPhase(state) && !StateLogic.readsPhases(state)) return false;
  const phases = await leaguePhases(client, leagueId, seasonId, season);
  if (!settleIn(state, phases, schedule, now)) return false;
  // Read only when a game moved (rare): a team's season names its games.
  const names = (await sportsGameNames([seasonId])).get(seasonId) ?? null;
  await recordChange(client, leagueId, state, { userId: null, kind: "game.settled", tier: 1, text: settledLine(state, phases, showWords({ episode: episodeTerm }).episode, names) });
  return true;
}

/**
 * Settles every game on a season that starts at a phase (each in its own lock, with a line in its Recent changes when it
 * moved): after the desk confirms, corrects or clears a phase start. Only games whose start could still move: waiting, or
 * settled to an episode that hasn't aired (one that has never moves, so it isn't locked and written for nothing). One league
 * failing is logged and never stops the rest. How many moved.
 */
export async function settleSeasonStarts(seasonId: string, now = new Date()): Promise<number> {
  // Games that start at a phase, games of questions that ask by phase (step A7: their phase starts and windows), drafts
  // whose points multiply in a phase (A9 part 2: settings.pointsTimes, their phase starts), pools whose buyback lasts until a
  // phase (A10 part 2: settings.poolBuyback, their phase starts), drafts that cut players before a phase (A11 part 1:
  // settings.draftCut, their phase starts), and drafts whose waivers start when a phase does (settings.waiverStartPhase).
  const byPhase = `(l.settings->'questions' @> '[{"asked":"phase"}]'::jsonb OR l.settings->'questions' @> '[{"settle":{"by":"phase"}}]'::jsonb
                    OR COALESCE(jsonb_path_exists(l.settings->'pointsTimes', '$[*].phase'), false)
                    OR COALESCE(jsonb_path_exists(l.settings->'poolBuyback', '$.before.phase'), false)
                    OR COALESCE(jsonb_path_exists(l.settings->'draftCut', '$[*].at.phase'), false)
                    OR COALESCE(l.settings->>'waiverStartPhase', '') <> '')`;
  const { rows: leagues } = await pool.query(
    `SELECT l.id, s.episode_term, l.settings->'startEpisode' AS start_episode, ${byPhase} AS by_phase,
            l.settings->>'endPhase' AS end_phase, l.settings->'endEpisode' AS end_episode
       FROM leagues l
       JOIN shows s ON s.slug = l.settings->>'showId'
       JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
      WHERE ss.id = $1 AND l.deleted_at IS NULL AND COALESCE(l.settings->>'archivedAt', '') = ''
        AND (COALESCE(l.settings->>'startPhase', '') <> '' OR COALESCE(l.settings->>'endPhase', '') <> '' OR ${byPhase})`,
    [seasonId]
  );
  if (!leagues.length) return 0;
  const schedule = await scheduleOf(seasonId, now);
  const aired = latestAired(schedule, now);
  const season = await seasonBlocks(seasonId, Infinity);
  let moved = 0;
  for (const l of leagues) {
    const startAired = Number.isInteger(l.start_episode) && l.start_episode <= aired;
    // Step A12 part 1: an end at a phase can still move until the episode after it has aired.
    const endMoves = !!l.end_phase && !(Number.isInteger(l.end_episode) && l.end_episode + 1 <= aired);
    if (!l.by_phase && startAired && !endMoves) continue;
    if (l.by_phase) {
      // Locked and written only when something would change: its start, or its phases (tried on a copy first).
      const { rows } = await pool.query("SELECT state FROM leagues WHERE id = $1", [l.id]);
      const copy = rows[0]?.state as LeagueState | undefined;
      if (!copy) continue;
      const startMoves = !!StateLogic.startPhase(copy) && !startAired;
      const phases = (await leaguePhases(pool, l.id, seasonId, season)).map((p) => ({ id: p.id, from: p.from }));
      if (!startMoves && !endMoves && (StateLogic.gameOver(copy) || !StateLogic.settlePhases(copy, { phases, open: openEpisode(copy, schedule, now) }))) continue;
    }
    try {
      await withLeagueLock(l.id, async (s, client) => {
        if (await settleLeague(client, l.id, s, seasonId, schedule, l.episode_term, now, season)) moved++;
      });
    } catch (e) {
      console.error(`[phase-starts] league ${l.id}:`, e);
    }
  }
  return moved;
}
