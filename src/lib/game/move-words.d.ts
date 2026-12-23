export function pickAsk(x?: { each?: number; second?: boolean; stays?: boolean }): string;
export function pickSet(names: (string | null | undefined)[] | null | undefined): string;
export function twistWhy(cfg: { who?: string; by?: string } | null | undefined, n: number, name?: string | null, tied?: boolean): string;
export function pickAskOf(game: { get?: { by?: string; each?: number; second?: unknown } | null; score?: { by?: string } | null } | null | undefined): string;
