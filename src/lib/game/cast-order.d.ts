export function castOrder(c?: string): string;
export function byName<T>(list: readonly T[], of?: (x: T) => { name?: string | null; goesBy?: string | null }): T[];
