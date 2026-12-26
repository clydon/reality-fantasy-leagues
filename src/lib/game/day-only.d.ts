// Types for day-only.js (plain CommonJS so the hourly jobs can require it under bare node).
/** Whether a start is a day alone, its hour not known to anybody. */
export function dayOnly(t: number): boolean;
/** Whether every start a season's listing gives is the noon that stands for no hour. */
export function saysNoHour(airTime: string | null | undefined, starts: (string | null | undefined)[]): boolean;
/** That day's start, marked as a day alone. `day`: "2027-01-03". */
export function dayStart(day: string): Date;
/** A start as a game keeps it, marked where its listing gave the day alone; the moment itself stays where it was. */
export function markedStart<T extends Date | null>(at: T, season: { airTime?: string | null; sport?: boolean }, dates: Record<string | number, string | null> | null | undefined): T;
