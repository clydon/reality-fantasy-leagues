// A day with no hour. A listing that only knows the day, as most streaming services' do, gives noon UTC, which is nobody's air time: 7 AM in New York,
// said as if somebody knew it (the user, 2026-12-25, on Harry Potter). The schedule (server/schedule.ts) and what the games are stamped from
// (server/air-times.ts, db/reminders.js) move such a start on by one millisecond, so whatever says a time can see that there's none to say, and whatever
// compares two goes on as before. Pure, and plain CommonJS so the hourly jobs can require it under bare node: tests/day-only.test.js.

const DAY = 86_400_000;
const NOON = DAY / 2;
const intoDay = (t) => ((t % DAY) + DAY) % DAY;

/** Whether a start is a day alone, its hour not known to anybody. */
const dayOnly = (t) => intoDay(t) === NOON + 1;

/** Whether every start a season's listing gives is the noon that stands for no hour. One that says its hour anywhere says it for all of them. */
function saysNoHour(airTime, starts) {
  const said = starts.flatMap((s) => (s ? [Date.parse(s)] : [])).filter((t) => !Number.isNaN(t));
  return !airTime && said.length > 0 && said.every((t) => intoDay(t) === NOON);
}

/** That day's start, marked as a day alone. `day`: "2027-01-03". */
const dayStart = (day) => new Date(Date.parse(`${day.slice(0, 10)}T12:00:00.001Z`));

/**
 * A start as a game keeps it, marked where its listing gave the day alone; the moment itself stays where it was, since moves lock by it. `season`:
 * { airTime, sport }, `dates`: every date its listing gives. A sport's games say their own hours, a real noon among them.
 */
function markedStart(at, season, dates) {
  return at && !season.sport && intoDay(at.getTime()) === NOON && saysNoHour(season.airTime, Object.values(dates || {})) ? new Date(at.getTime() + 1) : at;
}

module.exports = { dayOnly, saysNoHour, dayStart, markedStart };
