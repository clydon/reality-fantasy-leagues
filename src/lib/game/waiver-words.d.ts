// Types for waiver-words.js (plain CommonJS so the server's push code can require it).
import type { LeagueState, WaiverPeriod } from "./types";

/** "1 add/drop" / "Up to 2 add/drops" / "Add/drop any" ("" for none). */
export function swapPhrase(n: number, roster: number): string;
/** "Replace who's out · Up to 2 add/drops": what a waiver window allows, with no names. */
export function windowLine(state: LeagueState, period: Pick<WaiverPeriod, "swaps" | "replace" | "window">): string;
