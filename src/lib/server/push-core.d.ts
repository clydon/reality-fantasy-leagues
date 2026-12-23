// Types for push-core.js (plain CommonJS so the hourly jobs can require it too).
import type { Pool } from "pg";
import type { ChatMode } from "@/lib/moments";

export type NotificationType =
  | "draftTurn"
  | "waivers"
  | "waiverReminder"
  | "reminder"
  | "resultsDue"
  | "episodeResults"
  | "finalScores"
  | "newBet"
  | "betResult"
  | "chat"
  | "invite"
  | "memberJoined"
  | "couchJoined"
  | "gameStarted"
  | "planned"
  | "planOff"
  | "poll"
  | "opinion"
  | "liveCall"
  | "bingoLine"
  | "flagSettled"
  | "researchDone"
  | "resultsChanged"
  | "arrival";

/** Someone a notice is for: what decides their words (the guard is the caller's) and where it opens. */
export interface PushReader {
  userId: string;
  /** Their phone's time zone (user_settings.tz), else null: say a time in the season's own zone. */
  tz: string | null;
  /** Couch chat: every message, skip possible spoilers, or never (the chat's couch's own choice, when it has one). */
  chat: ChatMode;
}

export interface PushMessage {
  title: string;
  body: string;
  /** Where tapping it goes (and the bell's row). Defaults to "/home". */
  next?: string;
  /** Collapses repeats on the device; defaults to the type. */
  tag?: string;
  /** Once per person: a notice whose key someone already has isn't kept or pushed again. */
  key?: string;
  /** A notice that gathers: its key's row takes these words and is pushed again (BACKLOG 471: one "joined" notice, never three). */
  fold?: boolean;
  /** The season it's about (the bell's art; a show's own switches). */
  seasonId?: string | null;
  /** The episode whose results the words give away, and the words for someone not past it (the bell reads rows back through
   *  the guard). */
  spoils?: number | null;
  /** `until` (lane 6 part 34, Squares' pays): the bell leaves the notice out while your own clock on `event` is short of `at` (a
   *  moment on the game's clock: its period's end), then shows it, new from when your clock got there. `wait` (part 65, a final): kept
   *  out too while you're behind on any of `events`, till `morning` at the latest (moment-table.ts waitedAt). */
  safe?: { title: string; body: string; events?: string[]; until?: { event: string; at: number }; wait?: { events: string[]; morning: number } } | null;
  /** Push the safe words, not the result (a sports game's held result: lane 6, sports/game-pushes.ts). With `safe.events`, the bell
   *  shows the result once every one of those games is shown (sports_shown) or the season's scores aren't held. */
  pushSafe?: boolean;
  /** Kept in the bell, never pushed (a pay held for someone behind on their own clock: a push can't wait for their clock). */
  bellOnly?: boolean;
  /** What the phone says instead, and where it opens (one push for several finals on one matchup: sports/bell-fold.ts). */
  push?: { title: string; body: string; next?: string };
  /** An alert that grew: on the phone it takes the place of the one with its tag, without buzzing again. */
  quiet?: boolean;
  /** Any of these types being on is enough to push it. */
  anyOf?: NotificationType[];
}

export type PushWords = PushMessage | ((reader: PushReader) => PushMessage | null | Promise<PushMessage | null>);

export const TYPE_IDS: Set<NotificationType>;
export function momentOf(type: string): string | null;
/** A loopback push service in development (scripts/dev-test/fake-push.js); never in production. */
export function loopback(endpoint: string): boolean;

/**
 * Never throws. Call it after the real write has committed (via push-targets.ts's notifyAfter). Takes the POOL, not a
 * transaction client: it sends to devices in parallel, and a single client can't run concurrent queries.
 */
export function sendPush(
  pool: Pool,
  userIds: (string | null | undefined)[],
  type: NotificationType,
  message: PushWords,
  opts?: { ignorePrefs?: boolean; seasonId?: string | null; couchId?: string | null; bell?: boolean; push?: boolean }
): Promise<{ sent: number; removed: number; kept: number }>;
