// Types for the wallet (./index.js): a seat's money in any game that stakes: a balance, bonus bets each period that lapse, and a
// limit on what one period draws from the balance. Pure; it knows nothing of questions, shows or sports.

/** A wallet's terms: what every seat begins with, the bonus bets each period (0: none) and the most one period may draw from the
 *  balance (null: no limit). */
export interface WalletTerms {
  start: number;
  bonus: number;
  most: number | null;
  /** The most bonus bets one stake may use (null: any of them); past it, the stake is the balance's. */
  one: number | null;
}
/** Anything shaped like a wallet's terms: a spec's score.bank, game-spec bankOf's read of it, terms already. */
export type WalletLike = { start?: number; bonus?: number | null; most?: number | null; one?: number | null } | null | undefined;

/** What a seat has down in one period besides the stake being sized (`period` null: outside any period). */
export interface WalletPeriod<P = number | string> {
  period: P | null;
  /** Its stakes still to settle. */
  staked: number;
  /** Its stakes that counted and have settled already (a game whose stakes in one period settle at different times). */
  settled?: number;
  /** What the period's bonus bets have covered of its losing stakes already. */
  covered?: number;
  /** The bonus share of `staked` (share's: each stake held to the terms' `one`); left out, all of it. */
  share?: number;
  /** The bonus share of `settled`; left out, all of it. */
  settledShare?: number;
}

/** One stake of a period and what it did by itself: more than 0 its winnings, less than 0 the stake lost, 0 or left out nothing
 *  either way (it didn't count, or it's still to settle). */
export interface WalletStake {
  stake: number;
  net?: number | null;
}
/** A period in numbers: its stakes, how many of its bonus bets they used and what they drew from the balance, the bonus bets never
 *  used, the winnings, the losing stakes, what the bonus bets covered of them, and what the period did to the balance. */
export interface WalletNight {
  staked: number;
  bonusUsed: number;
  fromBank: number;
  lapsed: number;
  won: number;
  lost: number;
  covered: number;
  net: number;
}

/** A wallet's terms, read the one way: bonus 0 when it has none, most null when one period may draw any of the balance. */
export function terms(bank: WalletLike): WalletTerms;
/** What of the balance is at risk in one period with `staked` still on the line there: what its bonus bets don't cover (`covered`:
 *  what they've covered there already). */
export function exposure(staked: number, terms: WalletLike, covered?: number, share?: number | null): number;
/** What a period's bonus bets cover of its losing stakes (`lost`: their sum; `share`: their bonus share): up to the bonus. */
export function covered(lost: number, terms: WalletLike, share?: number | null): number;
/** What bonus bets some stakes could use, each held to the terms' `one` (not yet held to the bonus). */
export function share(stakes: number | number[], terms: WalletLike): number;
/** The most a new stake can be in `period` (null: outside any), whole and at least 0: its bonus bets first, then the balance up to
 *  the limit, less what's down there already; the balance less what's at risk elsewhere. */
export function room<P = number | string>(o: { terms: WalletLike; balance: number; period: P | null; periods?: WalletPeriod<P>[] }): number;
/** room's answer and what it's made of: the bonus bets the stake can still use, what it can draw from the balance (most - bonus),
 *  and what holds that part: the period's limit, or what's free of the balance. */
export interface WalletRoom {
  most: number;
  bonus: number;
  bank: number;
  by: "limit" | "balance";
}
export function roomParts<P = number | string>(o: { terms: WalletLike; balance: number; period: P | null; periods?: WalletPeriod<P>[] }): WalletRoom;
/** A period in numbers, for a read. */
export function night(o: { terms: WalletLike; stakes: WalletStake[] }): WalletNight;
