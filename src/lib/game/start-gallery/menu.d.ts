import type { Base, Cat } from "./index.js";

export type GameState = "plays" | "small" | "needs" | "coming" | "off";
export interface MenuOpts {
  bases: Base[];
  cats: Cat[];
  state: (id: string) => GameState | undefined;
  story?: boolean;
  sport?: boolean;
}
export const SHOW_CHIPS: { id: string; name: string; cats?: string[] }[];
export const SPORT_CHIPS: { id: string; name: string; lens?: string[]; also?: string[] }[];
export const NOW: { cats: string[]; first?: string[] }[];
export function chipBases(chipId: string, o: MenuOpts): Base[];
export function chipsFor(o: MenuOpts): { id: string; name: string; n: number | null }[];
export function everyKind(o: Omit<MenuOpts, "sport">): { id: string; name: string; bases: Base[] }[];
export function everyCount(o: Pick<MenuOpts, "bases" | "state">): number;
export const TILE_GROUPS: { id: string; name: string; tiles: string[] }[];
export const TILES: string[];
export const FOLDS: Record<string, { into: string; as: string }>;
/** A tile's one plain line on the first view. */
export const TILE_LINES: Record<string, string>;
/** The name a game made from an option carries (its option's, less a leading "A"/"An"); null for a base that isn't one. */
export function wayName(id: string): string | null;
export const MOVED: Record<string, "watch" | "tonight" | "dropped">;
/** A tile's own game where this season can show it, else null. */
export function tileBase(tileId: string, o: Pick<MenuOpts, "bases" | "state">): Base | null;
export function tileGroups(o: Pick<MenuOpts, "bases" | "state">): { id: string; name: string; bases: Base[] }[];
export function foldsOf(tileId: string, o: Pick<MenuOpts, "bases" | "state">): { base: Base; as: string }[];
export function tileOf(id: string): string | null;
/** Every kind there is, each in one group, once, by what a person would say they want to do; and the ones that can start here. */
export const KIND_GROUPS: { id: string; name: string; kinds: string[] }[];
export function kindGroups(o: Pick<MenuOpts, "bases" | "state">): { id: string; name: string; bases: Base[] }[];
/** A kind's one plain line wherever it's drawn small. */
export const KIND_LINES: Record<string, string>;
