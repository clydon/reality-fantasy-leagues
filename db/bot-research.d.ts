// Types for the part of bot-research.js the Next app calls (the cron tick and the admin season routes).
import type { Pool } from "pg";

/** quick: who left and the headline; full: every result, staged for review; schedule: when the next episode airs
 *  and how long it runs (season_episodes), nothing to review; trivia: questions about it and the season so far, checked
 *  (trivia_questions, 0140); bingo: the squares for the episode coming up, checked (bingo_squares, 0146); facts: the episode
 *  facts its stored answer isn't sure of, asked on their own and filed into it (db/facts-research.js, A13 part 2b). */
export type BotKind = "quick" | "full" | "schedule" | "trivia" | "bingo" | "facts";
/** A run row's kind: a schedule's, or a tie-break (the full research again, when a result's been disputed a day; the
 *  desk's switch) or a rulebook check (a show change the couches confirmed). */
export type RunKind = BotKind | "tiebreak" | "rulebook" | "card" | "call";
/** Every kind a schedule's run can be, and a run's slot ("full@60") as the schedule writes it. */
export const KINDS: BotKind[];
export const SLOT_RE: RegExp;
export interface BotScheduleRun {
  kind: BotKind;
  /** Minutes after the episode ends (its air time plus the season's episode length); trivia's, before the next one airs;
   *  bingo's, before this one airs. */
  after: number;
  on: boolean;
  /** The slots it was before it moved (retimed, or our usual moved it): their tries count as its own. */
  was?: string[];
}
export interface QuickAnswer {
  found: boolean;
  episodeTitle: string | null;
  left: { name: string; how: string | null; matched: boolean }[];
  headline: string | null;
  sources: string[];
}
/** What the quick check's prompt reads of a research context (episode-research.js resolveResearchContext). */
export interface QuickContext {
  showName: string;
  season: number;
  episodeNumber: number;
  castNames: string[];
  /** What the show calls them, where it isn't their first name (cast-listed.js). */
  called?: Record<string, string>;
  terms?: { castaways?: string; castaway?: string };
  format?: { exitMethods?: string[] };
}
/** The quick check's question: who left in this episode, and the headline, as a small fixed JSON. Backstage (step 5)
 *  hands it to Ask an AI; the bot asks it on its schedule. */
export function buildQuickPrompt(ctx: QuickContext, airedAt: Date | null, tz: string): string;
/** The quick check's answer, each name (or what the show calls them) matched to `castNames` where it can be. Throws when it isn't JSON. */
export function parseQuickAnswer(text: string, castNames: string[], called?: Record<string, string>): QuickAnswer;

/** An asked episode's run that ended its ask (it worked, or was its last try): whoever asked, to tell. */
export interface SettledAsk {
  userId: string | null;
  askedAt: Date;
  ok: boolean;
  /** How many results reached the season (when it worked). */
  found: number | null;
  message: string | null;
  /** Getting it ready's own ask (0161): no notification of its own. */
  quiet: boolean;
}
export interface BotRunOutcome {
  ok: boolean;
  message: string;
  result: Record<string, unknown> | null;
  seconds: number;
  runId: string | null;
  /** An asked episode's run (slot ASKED_SLOT) that ended its ask. */
  asked?: SettledAsk;
}
/** How far an answer has got, as the bot streams it (src/lib/server/ask-bot.ts BotProgress). */
type AskProgress = { stage: "waiting" | "opening" | "sending" | "asking" | "writing"; chars: number; matches?: number };
/** `budgetMs`: how long this ask may take (a trivia run's two share the route's budget). `progress`: hear how the answer is
 *  going (`pattern` counted in what's written so far); a stand-in may ignore it. */
type Ask = (
  prompt: string,
  o?: { budgetMs?: number; progress?: { pattern?: string | null; on: (p: AskProgress) => void }; use?: import("../src/lib/server/ai-usage").AiUse }
) => Promise<{ answer: string }>;
/** Writes a run that asked nothing's row in ai_usage (src/lib/server/ai-usage.ts recordAiUse). */
type RecordUse = (row: import("../src/lib/server/ai-usage").AiUseRow) => Promise<unknown>;
/** Files the bot's answers as sources (src/lib/server/bot-results.ts, docs/PLAN-new-design.md step 6c). */
export interface BotSend {
  /** Who went home: sent when it can be trusted on its own, else kept for a commissioner (`applied: false`). */
  quick(input: { seasonId: string; episode: number; answer: QuickAnswer; castNames: string[]; exitMethods: string[] }): Promise<
    { applied: true; leagues: number; researchId: string } | { applied: false; doubt: string; line: string }
  >;
  /** The full results (researchFromPaste's run): sent as one source, the scheduled runs' (autopilot) or a tie-break's. */
  /** `replaces`: the answer carries everything the bot said about the episode before (asked again, merged): its earlier ones
   *  stop counting. `reached`: only people who have come to the episode are told its results are in (the clock's own look-ups). */
  full(input: { seasonId: string; episode: number; run: unknown; source: "autopilot" | "tiebreak"; replaces?: boolean; reached?: boolean }): Promise<{ researchId: string; facts: number; count: number }>;
  /** The moments couches on the season added of their own, asked once the episode's results are sent (own-looks.ts); `again`: those it
   *  couldn't tell the last time too. Null: none to ask. */
  own?(input: { seasonId: string; episode: number; again: boolean; ask: (prompt: string, o?: { budgetMs?: number; use?: Record<string, unknown> }) => Promise<{ answer: string }> }): Promise<{ asked: number; found: number; line: string } | null>;
  /** The clock's own look-up (watched-results.ts), read with nothing stored yet: whether it's filed; if not, how its run ends, and why. */
  mayFile?(input: { seasonId: string; episode: number; run: unknown }): Promise<{ file: boolean; ok: boolean; message: string }>;
}

export const DEFAULT_SCHEDULE: BotScheduleRun[];
export const MAX_ATTEMPTS: number;
/** A schedule from a request body, cleaned up; throws (with a message for the admin) if malformed. Null: our usual (`usual`,
 *  DEFAULT_SCHEDULE by default). */
export function normalizeSchedule(input: unknown, usual?: BotScheduleRun[]): BotScheduleRun[];
/** Our usual as app_settings keeps it ("Make this our usual"). */
export const USUAL_KEY: string;
/** Our usual runs: the desk's when set and sound, else DEFAULT_SCHEDULE. */
export function usualSchedule(pool: Pool): Promise<BotScheduleRun[]>;
/** `after`'s runs, each moved one (paired by kind, in time order, with one of `before`'s that went) carrying the slots it was. */
export function carryWas(before: BotScheduleRun[], after: BotScheduleRun[]): BotScheduleRun[];
/** One run changed: `from` (a slot) to `to`, `to` added, or `from` taken off; `loose` for an episode's own runs. Throws on a
 *  `to` another run has the slot of (not loose). */
export function changeRun(list: BotScheduleRun[], from: string | null | undefined, to: BotScheduleRun | null | undefined, o?: { loose?: boolean }): BotScheduleRun[];
/** The slots whose tries count as `run`'s in an episode whose runs are `list`: its own, those it moved from, our old usual's;
 *  never one another run in `list` holds now. */
export function triedAs(run: BotScheduleRun, list: BotScheduleRun[]): string[];
/** The episodes' own runs as the column has them, cleaned up: { [n]: runs }. */
export function normalizeEpisodes(input: unknown): Record<number, BotScheduleRun[]>;
export function slotOf(run: { kind: BotKind; after: number }): string;
/** What a writer that isn't told which season it is is told of it (src/lib/server/blind.ts blindThrough): a season's own bingo squares and trivia on an episode with later ones out ask for it. */
type BlindFor = (seasonId: string, through: number) => Promise<import("@/lib/server/blind").BlindSeason>;
/** The earliest due run across every season with bot research on, run; or { job: null }. Either way,
 *  `next`: when the next run comes due (now if one already is), or null when none is left. */
export function runNext(
  pool: Pool,
  opts: { ask: Ask; send?: BotSend; now?: Date; dry?: boolean; seasonId?: string; record?: RecordUse; blind?: BlindFor; held?: Held | null }
): Promise<
  | { job: null; next: Date | null }
  | ({ job: { season: string; seasonNumber: number; seasonId: string; episode: number; slot: string; kind: RunKind }; next: Date | null } & BotRunOutcome)
>;
/** `forSeason`: a bingo job for the season's own bank (slot SEASON_BINGO_SLOT). */
type DueRun = { episode: number; slot: string; kind: RunKind; after: number | null; at: Date; forSeason?: boolean; season: { id: string; slug: string; season_number: number }; leagueId?: string; tries?: number; now?: number };
/** The slot of a season's own bingo bank's scheduled job. */
export const SEASON_BINGO_SLOT: string;
/** What's due now (each with its season row), earliest first. */
export function listDue(pool: Pool, opts?: { now?: Date; seasonId?: string }): Promise<DueRun[]>;
/** What's due now, and when the next run comes due (now if one already is; null when none is left). */
/** The seasons and couches the clock leaves alone for now (src/lib/server/newcomers.ts heldNow). */
export interface Held {
  seasons: Set<string>;
  couches: Set<string>;
  /** Kinds of a season's own runs that wait for the bot's allowance to start again (src/lib/server/bot-month.ts). */
  runs?: ReadonlySet<string>;
}
export function planRuns(pool: Pool, opts?: { now?: Date; seasonId?: string; held?: Held | null }): Promise<{ due: DueRun[]; next: Date | null }>;
/** A full run's ladder (docs/AI-USAGE.md): of `questions`, those asked (`only`; null: all) and those already answered. Pure. */
export function ladderOf(questions: number, only: string[] | null): { questions: number; asked: number; reused: number; reusedBy: { stored: number } };
/** One run, outside the schedule (an admin's "Run now"). */
export function runJob(
  pool: Pool,
  job: { season: unknown; episode: number; kind: BotKind; slot?: string; forSeason?: boolean },
  opts: { ask: Ask; send?: BotSend; dry?: boolean; record?: RecordUse; blind?: BlindFor }
): Promise<BotRunOutcome>;
/** A season row the way runJob wants it (schedule, air clock), or undefined. */
export function loadSeasonForJob(pool: Pool, seasonId: string): Promise<unknown>;

/** An asked episode's run rows carry this slot (db/migrations/0152); two tries each. */
export const ASKED_SLOT: string;
export const ASKED_TRIES: number;
/** The clock's own look-ups' (src/lib/server/watched-results.ts): one try each. */
export const WATCHED_SLOT: string;
/** When a season's own schedule next asks about one episode's results, or null when it won't. `season`: loadSeasonForJob's; `history`: its
 *  runs; `usual`: usualSchedule's. Pure. */
export function resultsAhead(
  season: unknown,
  episode: number,
  history: { episode_number: number; slot: string; started_at: Date | string; ok: boolean | null }[],
  now: Date,
  usual?: BotScheduleRun[]
): Date | null;
type RunTry = { started_at: Date | string; ok: boolean | null };
/** One season's next asked run (each episode's full results in order), a hold, or null. */
export function seasonAskNext(
  asks: { episode_number: number; asked_at: Date | string; tries: RunTry[] }[],
  now: Date
): { episode: number; kind: "full"; slot: string; at: Date } | { hold: Date } | null;
/** A run still marked running after this long was cut off: it counts as a failed try. */
export const RUNNING_STALE_MS: number;
/** When an asked episode's next try may start (its runs since it was asked), or null for never. */
export function askedNext(askedAt: Date, tries: { started_at: Date | string; ok: boolean | null }[], now: Date): Date | null;
/** The asked episodes due now (one at a time per season, in order) and when the next comes due. */
export function planAsks(pool: Pool, now: Date, seasonId?: string | null): Promise<{ due: DueRun[]; next: Date | null }>;

/** How long a result stays disputed before its tie-break run. */
export const TIEBREAK_AFTER_MS: number;
export interface TiebreakQuestion {
  seasonId: string;
  episode: number;
  flags: Date[];
  disputed: boolean;
  newest: Date | null;
  tries: { started_at: Date; ok: boolean | null }[];
}
/** When an episode's tie-break comes due (`next`: its next try), or null when it has none to come. */
export function tiebreakNext(q: Omit<TiebreakQuestion, "seasonId" | "episode">): { since: Date; due: Date; next: Date } | null;
/** Whether the desk's tie-break switch is on. */
export function tiebreakOn(pool: Pool): Promise<boolean>;
/** Every episode with a question open on a shared result (or one season's), with its tie-break history. */
export function tiebreakQuestions(pool: Pool, seasonId?: string | null): Promise<TiebreakQuestion[]>;

// The desk's Research and the bot (docs/PLAN-desk-parity.md part 4a) draws the next episode's night from these.
/** When one run of an episode is due (ms in, Date out): from its end, trivia's back from the next one, bingo's back from its
 *  start; null when it never is. */
export function dueAt(run: { kind: BotKind; after: number }, ends: number, nextAt: Date | null, starts?: number | null): Date | null;
/** dueAt's time on the schedule: the facts run's no later than an hour before the episode's final results (`tz`, the season's). */
export function dueFor(run: { kind: BotKind; after: number }, ends: number, nextAt: Date | null, starts?: number | null, tz?: string | null): Date | null;
/** When each episode of a season (loadSeasonForJob's) airs, and its own length when research confirmed it. */
export function episodeAirTimes(season: unknown): { episode: number; at: Date; minutes?: number }[];
/** How long a season's episodes run, in minutes: its own setting, else an hour. */
export function episodeMinutesOf(season: unknown): number;
export const DEFAULT_EPISODE_MINUTES: number;
/** A trivia run waits at least this long (minutes) after its episode ends. */
export const TRIVIA_AFTER_END: number;
/** The schedule check's question: when the next episode airs, and how long it runs. */
export function buildSchedulePrompt(showName: string, season: number | string, episode: number, airedAt: Date | null, tz: string): string;
