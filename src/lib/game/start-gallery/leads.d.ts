export interface Lead {
  id: string;
  /** Who it's for, in a few words. */
  why: string;
}
/** The places a show leads with, in order, each the kinds that could take it, the best first; and the order of everything after. */
export interface Leads {
  leads: Lead[][];
  order: string[];
}
export function leadsOf(o: { scores?: boolean; goes?: number; most?: boolean; pool?: number | null; people?: number; nights?: number | null; picks?: 1 | 2; part?: string }): Leads;
export const GOES: number;
export const NIGHT_ORDER: string[];
