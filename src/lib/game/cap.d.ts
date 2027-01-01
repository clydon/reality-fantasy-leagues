/** Somebody on a team, and what was paid for them. `fresh`: they came in for the next episode. */
export interface Held {
  id: string;
  paid: number;
  fresh?: boolean;
}
export interface Shelf {
  /** Today's prices, the dearest first. */
  prices: Map<string, number>;
  total: number;
  places: number;
  team: Held[];
  /** The team as the last episode left it: whoever's been taken out of it isn't for sale. */
  since?: Held[];
}
export interface Shop {
  money: number;
  need: number;
  /** What each of whoever they could have costs this team. */
  offer: Map<string, number>;
}
export function offers(all: Map<string, number>, have: string[], money: number, need: number): Map<string, number>;
export function affords(offer: Map<string, number>, id: string, money: number, need: number): boolean;
export function shop(at: Shelf): Shop;
export function can(now: Shop, id: string): boolean;
export function dearest(now: Shop): string | null;
export function bought(at: Shelf, ids: string[]): Held[] | null;
export function filled(at: Shelf): Held[];
export function dice(...of: (string | number)[]): () => number;
export function best(o: { cast: { id: string; points: number[] }[]; prices: Map<string, number>; total: number; places: number; team: Held[]; changes: number; mind: number; luck: () => number }): Held[];
export const MINDS: { fade: number; off: number }[];
export const LOYAL: number;
