// Types for action-items.js (plain CommonJS so db/reminders.js can require it under bare node).
import type { Episode, LeagueState } from "./types";
import type { LineupNeed } from "../sports/lineup-due";

export type ActionKind = "notifications" | "invite" | "lateJoin" | "draftStart" | "draftTurn" | "blindDraft" | "lineup" | "pick" | "results" | "pickup" | "squares" | "twist";

/** A game's draft as the draft room runs it; null for a game with nothing to draft. */
export type DraftKindOf = "snake" | "blind" | "draw" | "auction";

export interface ActionItem {
  kind: ActionKind;
  /** Short, imperative: what to do. The league's name is shown alongside it, not in it. */
  text: string;
  /** Weekly items (lineup, pick, results): the episode number it's for. */
  episode?: number;
  /** "pickup": who left, whose place it is to fill (a castaway's id). */
  drop?: string;
  /** As you go: everybody it asks somebody new for. */
  drops?: string[];
  /** "pickup" in a game that replaces as you go (AsYouGoLogic): a tap and it's done. `watch`: it closes as you start watching `episode`, whatever `by` says. */
  asYouGo?: true;
  watch?: boolean;
  /** "pickup": the deadline (ISO), shown in the viewer's own time ("by Tue 8 PM"); null when there's none. */
  by?: string | null;
  /** When it's due (ISO): a lineup or pick locks at air time, a claim at its deadline, a guess before the
   *  episode airs. Null for "now" (a draft turn, results) or when nothing says. From actionItems only. */
  deadline?: string | null;
  /** Whose job: "you" (your own move, Up next) or "commish" (the league's results, the control room). From actionItems only. */
  who?: "you" | "commish";
  /** "pickup": a few words after the league's name ("claim up to 3"). "twist": why it's theirs ("You scored most in Ep 8"). */
  detail?: string;
  /** "invite" only (from /api/me/actions, not actionItems): which invite, and who sent it. */
  inviteId?: string;
  invitedBy?: string | null;
  /** "lineup" in a sport's season only: what it needs (sports/lineup-due.js), for the words (sports/lineup-words.ts). */
  needs?: LineupNeed[];
  /** "draftStart" (runnerItems) and an auction's "blindDraft": the draft's kind, for which room it opens. */
  draft?: DraftKindOf | null;
  /** An auction's "blindDraft": what there is to bid with, and for how many. */
  budget?: { total: number; each: number };
  /** "lineup" only: everyone's in, and nobody of theirs is the captain (the one they had went home, or none picked yet). */
  captain?: boolean;
  /** What a reminder says in place of `text` (what not making it costs). */
  remind?: string;
  /** "draftStart" only: its time is set at or after the game's first episode airs (that's `episode`): move it, or start it now. */
  draftLate?: boolean;
}

/** Whoever runs the game's own moves (a Commissioner's): starting a draft that waits for them. Not in actionItems. */
export function runnerItems(state: LeagueState): ActionItem[];

/** The draft is its Commissioner's to start now: no time set, not started, not waiting on results, a cast and two seats. */
export function draftStartDue(state: LeagueState): boolean;

/** What a draft needs before it can start ("cast", "players"), or why it isn't its runner's to start ("started", "waits"), or null. */
export function draftNeeds(state: LeagueState): "cast" | "players" | "started" | "waits" | null;

/** A draft time set at or after the game's first episode airs: that episode, else null. */
export function draftLate(state: LeagueState): number | null;

/** The game's draft as the draft room runs it (turn-based, blind, a draw, an auction), or null. */
export function draftKindOf(state: LeagueState): DraftKindOf | null;

/** Whether it asks you something an episode ("each"), only at the finale, or never (best ball, Outlast after its draft). */
export function asksOf(state: LeagueState): "each" | "finale" | null;

/** Whether the game can still move for a seat, as far as it has watched: not over, and not one they're out of. */
export function playsOn(state: LeagueState, playerId: string | null, seen?: number | null): boolean;

/** `seenThrough`: the player's results-seen mark, which a late joiner catching up needs for their own week's alerts. */
/** `opts.commissioner`: add the commissioner's own to-do, an aired episode's results to fill in. */
export function actionItems(
  state: LeagueState,
  playerId: string,
  seenThrough?: number | null,
  opts?: { commissioner?: boolean; now?: number; twists?: { episode: number; playerId: string | null; filed: boolean }[] }
): ActionItem[];

/** The ended, in-play episode with no results that a commissioner should fill in next, if any. */
export function resultsDueEpisode(state: LeagueState, now?: number): Episode | null;

/** When an episode's results become its commissioner's (resultsDueBy's moment, ms), or null with no air time. */
export function resultsDueAt(state: LeagueState, ep: Episode): number | null;

/** When an item is due, for sorting: -Infinity for "now" (a draft turn, results, choosing where to start), Infinity for no deadline. */
export function dueAt(item: ActionItem): number;
