export interface FewCount {
  id: string;
  /** As it's chosen: "Fantasy points", "Receiving yards". */
  label: string;
  /** In the question: "their receiving yards add up". */
  said: string;
  points: Record<string, number>;
  byPosition?: Record<string, Record<string, number>>;
}
export const KINDS: [string, string, number][];
export function fewCounts(sport: string): FewCount[];
export function fewCountOf(sport: string, points: Record<string, number> | null | undefined): FewCount | null;
export function addsUp(q: unknown): boolean;
export function fewAsk(sport: string, points: Record<string, number> | null | undefined, pick: number): string;
