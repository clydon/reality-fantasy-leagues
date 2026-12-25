// A day with no hour. A listing that only knows the day, as most streaming services' do, gives noon UTC, which is nobody's air time: 7 AM in New York,
// said as if somebody knew it (the user, 2026-12-25, on Harry Potter). The schedule (server/schedule.ts) moves such a start on by one millisecond, so
// whatever says a time can see that there's none to say, and whatever compares two goes on as before. Pure: tests/day-only.test.js.

const DAY = 86_400_000;
const NOON = DAY / 2;

/** Whether a start is a day alone, its hour not known to anybody. */
export const dayOnly = (t: number): boolean => ((t % DAY) + DAY) % DAY === NOON + 1;

/** Whether every start a season's listing gives is the noon that stands for no hour. One that says its hour anywhere says it for all of them. */
export const saysNoHour = (airTime: string | null | undefined, starts: (string | null | undefined)[]): boolean => {
  const said = starts.flatMap((s) => (s ? [Date.parse(s)] : [])).filter((t) => !Number.isNaN(t));
  return !airTime && said.length > 0 && said.every((t) => ((t % DAY) + DAY) % DAY === NOON);
};

/** That day's start, marked as a day alone. `day`: "2027-01-03". */
export const dayStart = (day: string): Date => new Date(Date.parse(`${day.slice(0, 10)}T12:00:00.001Z`));
