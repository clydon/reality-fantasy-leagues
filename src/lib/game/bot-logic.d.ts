// Types for bot-logic.js (plain CommonJS, like action-items.js).
import type { LeagueState, Player, WaiverClaim, WaiverPeriod } from "./types";

export interface BotRating {
  /** How likely they are to survive the next vote. */
  safety: number;
  /** What they're likely to score next episode (Active Roster). */
  points: number;
  /** What they're worth holding on a roster under this league's scoring. */
  value: number;
}

export type BotLevel = "casual" | "solid" | "sharp";
export interface BotLevelWeights {
  read: number;
  gut: number;
  swap: number;
}
/** The guesses due now for people who left an episode, drawn from what could be seen before it (GuessLogic); changes nothing. */
export function guesses(
  state: LeagueState,
  rows: { playerId: string; question: string; episode: number; answer?: unknown }[],
  o?: { now?: number; seats?: Set<string> }
): { picks: { playerId: string; epId: string; pick: import("./types").PickEmPick }[]; answers: { playerId: string; question: string; episode: number; answer: unknown }[] };
/** The guess that goes in for a seat at one question if they leave it, before it has; null in a game that doesn't guess. */
export function guessAhead(state: LeagueState, q: import("./game-spec/index.js").Question, episode: number, playerId: string): unknown;
export const LEVELS: Record<BotLevel, BotLevelWeights>;
export const DEFAULT_LEVEL: BotLevel;

/** Whether a roster's injury code rules a player out of a game (O, IR, PUP, SUSP, baseball's IL). */
export function ruledOut(code: string | null | undefined): boolean;
export function isBot(player: Player | null | undefined): boolean;
export function botIds(state: LeagueState): string[];
export function ratings(state: LeagueState, level?: BotLevelWeights): Record<string, BotRating>;
/** Applies every waiting bot move to `state` in place; returns how many were made. */
export function run(state: LeagueState): number;
/** BACKLOG 469 (h): each person's first lineup filled from their draft while they've set none (ep.draftFilled marks it, until
 *  they set one; filled again until the episode's first game starts). Returns how many it set. */
export function draftFill(state: LeagueState, now?: number): number;
/** Whether any bot has a move waiting (including a blind-draft lock-in), without touching `state`. */
export function hasWork(state: LeagueState): boolean;
/** A game at your own pace: every catching-up bot plays each week up to episode `n` on its own copy, then its mark is `n`.
 *  Returns how many moves were made. */
export function catchUpTo(state: LeagueState, n: number): number;
/** A game at your own pace, someone starting to watch episode `n`: every catching-up bot one behind it makes its moves for `n` on
 *  its own copy now, its mark left where it is. Returns how many moves were made. */
export function readyFor(state: LeagueState, n: number): number;
/** A game at your own pace with teams: each computer player with none picks its own from who was in before its start. */
export function paceTeams(state: LeagueState): number;
/** What each bot would lock in for an open blind draft that's waiting on it. */
export function blindSubmissions(state: LeagueState): { playerId: string; castawayIds: string[] }[];
/** What each bot would bid in an open auction that's waiting on it (step A10 part 3b). */
export function auctionBids(state: LeagueState): { playerId: string; bids: { castawayId: string; bid: number }[] }[];
/** What a bot claims for a waiver week, asked for when the week processes (claims live outside state). */
export function waiverClaim(state: LeagueState, playerId: string, period: WaiverPeriod | null): WaiverClaim;
/** Whoever a computer player would have in an empty place of its, best first, on its own copy after episode `after` (AsYouGoLogic.settle's `choose`). */
export function placeChoice(state: LeagueState, playerId: string, after: number): string[];
/** Fills each bot's empty group slots for the current episode (step A10 part 1, since A11 part 5c); returns how many it filled. */
export function groupSlotPicks(state: LeagueState): number;

/** E1b: the answer kinds computer players give (start-gallery/index.js botsFit keeps the same list). */
export const ANSWERS: string[];
/** Whether a computer player answers this question. */
export function answersQuestion(q: unknown): boolean;
/** Whether computer players play every question this game asks. */
export function answersAll(state: LeagueState): boolean;
/** The questions a computer player answers into game_answers. */
export function answeredQuestions(state: LeagueState): import("./game-spec/index.js").Question[];
/** The answers computer players would give now (the server writes them into game_answers: bots.ts). */
/** What the server's facts say, for a question about each game, trivia, a side or a bracket (bots.ts reads it): the facts, the faces
 *  answers.ts checks each window's answer against ("question|episode"), and the time. */
export type FactContext = { facts: unknown; faces: Map<string, unknown>; now?: number };
export function answers(state: LeagueState, stored: { playerId: string; question: string; episode: number }[], o?: { now?: number; finale?: number | null; rooms?: Map<string, StakeRoom>; ctx?: FactContext }): { playerId: string; question: string; episode: number; answer: unknown }[];
/** At your own pace: the answers each catching-up computer player gives as it reaches each week, through the week after `n` (null:
 *  its own mark), each on its own copy before that week (call before catchUpTo). */
export function catchUpAnswers(state: LeagueState, stored: { playerId: string; question: string; episode: number }[], n: number | null, rooms?: Map<string, StakeRoom>, only?: { playerId: string; week: number }, ctx?: FactContext, finale?: number | null): { playerId: string; question: string; episode: number; answer: unknown }[];
/** Whether any question computer players answer needs the server's facts (about each game, trivia, a side, a bracket). */
export function needsFacts(state: LeagueState): boolean;
/** Whether a seat (null: any computer player playing live) has a question from the server's facts still to answer in an open window. */
export function factsDue(state: LeagueState, stored: { playerId: string; question: string; episode: number }[], playerId: string | null, week: number | null, now?: number): boolean;
/** Whether a seat has a question staked from its points or a bank still to answer (`week`: a catching-up seat's; null: live). */
export function needsRoom(state: LeagueState, stored: { playerId: string; question: string; episode: number }[], playerId: string, week: number | null): boolean;
/** A seat's room to stake (answer-points.ts seatStakeRoom), keyed "seat|live" or "seat|mark". Round e3b: `covered`, what its bonus
 *  bets have covered so far by episode (a bank with them). */
export type StakeRoom = { points: number; held: Map<string, number>; covered?: Map<number, number> };
/** The weeks each catching-up computer player answers for, through the week after `n` (null: its own mark). */
export function catchUpWeeks(state: LeagueState, n: number | null): { playerId: string; week: number }[];
/** Whether any question computer players answer is staked from points or a bank (the server reads their rooms for those). */
export function stakesPoints(state: LeagueState): boolean;
/** The lines a computer player writes on its turn to host a card: the card's `each` moments from its list, by its taste. */
export function hostLines(state: LeagueState, playerId: string, n: number): string[];
