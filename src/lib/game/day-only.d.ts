// Types for day-only.js (plain CommonJS so the hourly jobs can require it under bare node).
/** Whether a start is a day alone, its hour not known to anybody. */
export function dayOnly(t: number): boolean;
/** The day a start with no hour is: "2027-01-03". */
export function dayOf(t: number): string;
/** That day at noon UTC, for whatever names a day: the same one wherever it's read. Any other start, as it is. */
export function dayPoint(t: number): number;
/** A day's start, with no hour: its evening, marked. `day`: "2027-01-03". */
export function dayStart(day: string): Date;
/** The same for one that's out in the morning (a whole season at once): its listing's noon, marked. */
export function dayNoon(day: string): Date;
/** As that day begins, marked: when it's out for somebody who's seen it already. */
export function dayBegun(day: string): Date;
/** The first moment anybody could have seen it: as it starts, or as its day begins where nobody has said its hour. */
export function seenFrom(t: number): number;
/** Whether a season's hour is nobody's to say: none set for it, and a start of its is a day alone. */
export function saysNoHour(airTime: string | null | undefined, starts: (string | null | undefined)[]): boolean;
/** The same of the moment a whole season drops, which is kept as its listing gave it. */
export function dropNoHour(airTime: string | null | undefined, dropAt: string | null | undefined): boolean;
