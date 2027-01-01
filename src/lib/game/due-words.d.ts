// Types for due-words.js (plain CommonJS so the hourly job can require it under bare node).
/** What's asked, as what you do about it: "Who wins? · +3" is "Pick who wins"; anything else as it is. */
export function asDoing(text: string): string;
/** The move as an action, from its item's text: "Set your lineup". */
export function dueTitle(text: string): string;
/** What's missing, for the quiet line: "1 place empty"; null when the move says it all. */
export function dueNote(text: string): string | null;
/** An episode closed with nothing of yours in: what happened and what's next. `name`: the game's, left out on its own page. */
export function missedMove(m: { kind: string; ep: string; name?: string; by?: "air" | "watching"; last?: boolean; /** The game guesses for whoever forgets. */ guessed?: boolean }): { title: string; line: string };
/** Said where a move is, before it closes, in a game that guesses for whoever leaves one (extras.forgot). */
export const FORGET: string;
/** Said of a guess that went in for you, wherever it's shown. */
export const WE_GUESSED: string;
/** "8 PM tonight", "Wed 8 PM", "Wed, Dec 30, 8 PM", in `tz` (the reader's own; this machine's left out). */
export function sayTime(t: number, now: number, tz?: string | null): string;
