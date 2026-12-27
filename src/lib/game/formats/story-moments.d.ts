import type { RulebookBlocks, RulebookCustomMoment } from "./rulebook-schema";
import type { Moment } from "./rulebook-moments";
import type { FunCount } from "./fun-counts";

/** Whether a rulebook is a story's: a scripted series. */
export function isStory(blocks: unknown): boolean;
/** Got together, Broke up: what a story's rulebook asks of two people. */
export const TOGETHER: RulebookCustomMoment[];
export const WATCH_MOST: number;
export const WATCH_LETTERS: number;
/** A story's rulebook as our AI is to have it, in place; what was left out, by name. */
export function tidyStory(blocks: RulebookBlocks, opts?: { keep?: string[]; names?: string[] }): string[];
/** Whether a moment added to a rulebook is a person's, not our AI's. */
export function byHand(m: Moment): boolean;
/** Whether a moment a story's rulebook builds is one our AI is believed on, or a person's own. */
export function holdsOnStory(m: Moment, blocks: RulebookBlocks): boolean;
/** What a story's rules have for whoever's watching to count by eye, up to three. */
export function watchOf(blocks: unknown): FunCount[];
/** The middle number of what several people counted; the higher of two in the middle. */
export function middleOf(counts: number[]): number;
export function pares(blocks: unknown): boolean;
/** The ids results are recorded under of what a story's rulebook has that doesn't hold; empty for any other show. */
export function goneIds(blocks: unknown, aliases?: unknown): Set<string>;
/** Rules compiled before, with only what holds. */
export function heldData<T>(data: T, blocks: unknown, aliases?: unknown): T;
