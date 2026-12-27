// Types for air-hour.js (plain CommonJS, as the questions beside it).
export function airHourPrompt(o: { show: string; season: string; where?: string | null; episode: number; day: string }): string;
export type AirHour = { time: string; shift: 0 | -1; every: boolean; page: string; says: string };
/** An answer read, or why it has no time we can stand behind. Throws where there's no JSON in it. */
export function readAirHour(answer: string, day: string): AirHour | { why: string };
