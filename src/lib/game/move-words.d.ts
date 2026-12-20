export function pickAsk(x?: { each?: number; second?: boolean; stays?: boolean }): string;
export function pickSet(names: (string | null | undefined)[] | null | undefined): string;
export function pickAskOf(game: { get?: { by?: string; each?: number; second?: unknown } | null; score?: { by?: string } | null } | null | undefined): string;
