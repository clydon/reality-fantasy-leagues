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
