import type { Base } from "./index.js";

export type GameState = "plays" | "small" | "needs" | "coming" | "off";
export interface MenuOpts {
  bases: Base[];
  state: (id: string) => GameState | undefined;
}
export const TILE_GROUPS: { id: string; name: string; tiles: string[] }[];
export const TILES: string[];
export const FOLDS: Record<string, { into: string; as: string }>;
/** The name a game made from an option carries (its option's, less a leading "A"/"An"); null for a base that isn't one. */
export function wayName(id: string): string | null;
export const MOVED: Record<string, "watch" | "tonight" | "dropped">;
export function tileOf(id: string): string | null;
/** Every kind there is, each in one group, once, by what a person would say they want to do; and the ones that can start here. */
export const KIND_GROUPS: { id: string; name: string; kinds: string[] }[];
export function kindGroups(o: MenuOpts): { id: string; name: string; bases: Base[] }[];
/** A kind's one plain line wherever it's drawn small. */
export const KIND_LINES: Record<string, string>;
