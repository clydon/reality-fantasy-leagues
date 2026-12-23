// Types for auction-team.js (a sport's auction by position: worth, prices, a whole sheet).
export interface AuctionPlayer {
  id: string;
  /** Points a game this season at the game's table, times how often his position plays (playsOf); null with none. */
  value: number | null;
  pos: string;
  /** The lineup's places he can start in, by index into the labels. */
  kind: number[];
}
export interface PlacedBid {
  castawayId: string;
  bid: number;
  /** The place on the team it's for: one win a place, so a lower bid there is the backup. */
  place?: number;
}
export type SheetBid = PlacedBid & { place: number };
export interface AuctionTable {
  labels: string[];
  by: Map<string, AuctionPlayer>;
  worth: Map<string, number>;
  types: { label: string; at: number[]; starters: AuctionPlayer[]; over: number }[];
  bench: Map<string, { weight: number; top: number; list: AuctionPlayer[] }>;
  seats: number;
}
/** The money and the places a sheet is made with. */
export interface SheetMoney {
  size: number;
  total: number;
  floor: number;
  /** The most one bid can be. */
  max: number;
  /** The most bids a sheet holds. */
  most: number;
}
export interface BidOffer {
  bid: number;
  /** The money cut it: what's left can't reach his price. */
  cut?: boolean;
  place: number;
  /** He'd go behind someone (`over`): in only if that bid is lost. */
  backup: boolean;
  over: string | null;
}
/** How much of a season each position plays, against the one that plays the most (1). */
export function playsOf(people: { pos: string; games: number }[]): Map<string, number>;
export function spare(rows: PlacedBid[], m: SheetMoney): number;
export function offerFor(t: AuctionTable, rows: SheetBid[], id: string, m: SheetMoney, prices: Map<string, number> | null, under?: string | null): BidOffer | null;
export function withBid(t: AuctionTable, rows: SheetBid[], id: string, offer: BidOffer): SheetBid[];
export function moved(t: AuctionTable, rows: SheetBid[], id: string, to: number, m: SheetMoney): SheetBid[];
export function stepUp(bid: number, step: number): number;
export function stepDown(bid: number, step: number): number;
export function without(t: AuctionTable, rows: SheetBid[], id: string): SheetBid[];
export function auctionTable(o: { labels: string[]; free: AuctionPlayer[]; also?: AuctionPlayer[]; seats: number }): AuctionTable;
export function keepsRoom(t: AuctionTable, mine: string[], id: string, left: number, ids?: string[]): boolean;
export function nextFor(t: AuctionTable, mine: string[], ids: string[]): string | null;
export function openOf(t: AuctionTable, ids: string[]): number;
export function pricesOf(t: AuctionTable, m: { size: number; total: number; floor: number; max: number }): Map<string, number> | null;
export function placesOf<T extends PlacedBid>(rows: T[]): T[][];
export function arranged(t: AuctionTable, rows: PlacedBid[]): SheetBid[];
export function costOf(rows: PlacedBid[]): number;
export function wholeSheet(
  t: AuctionTable,
  o: { rows?: PlacedBid[]; size: number; total: number; floor: number; max: number; most: number; prices: Map<string, number> | null; seat?: number; roll?: ((key: string) => number) | null }
): SheetBid[];
export function behind(t: AuctionTable, id: string, place: number, not: Set<string>): string | null;
export function backupBid(over: number, id: string, prices: Map<string, number> | null, floor: number): number;
