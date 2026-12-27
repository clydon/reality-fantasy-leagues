// A day with no hour. A listing that only knows the day, as most streaming services' do, stamps it noon UTC, which is nobody's air time: 7 AM in New York,
// said as if somebody knew it (the user, 2026-12-25, on Harry Potter), and thirteen hours before it was on. Such an episode is kept as that, a day with no
// hour (season_episodes.no_hour, 0538), and everything that asks when it is gets one start for it, which does three jobs:
//
//   it says there's no hour   it's a millisecond past a whole minute, which no real start ever is (dayOnly), so whatever says a time says the day instead
//                             (dayPoint: noon that day, the same day wherever you're reading it)
//   it's when it's out        9 PM Eastern, the evening of that day: nobody's told it's out, offered it or asked how it went in the morning
//   it's when a day begins    somebody may well have seen it by then (a streamer's three in the morning), so what's kept from people who haven't, and
//                             what somebody may say they've seen, goes from that day's midnight (seenFrom)
//
// A season that all came out at once is out in the morning, as its listing says, and an episode that came out before any of this stays where it was: both are
// the listing's noon, marked the same (dayNoon). What an episode's moves close by is its own: midnight as its day begins (air-schedule.js dayLock).
//
// Pure, and plain CommonJS so the hourly jobs can require it under bare node: tests/day-only.test.js.

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const EASTERN = "America/New_York";
/** Nobody having said its hour, an episode's out from then on its day, by the clock in New York. */
const EVENING = 21;
const intoDay = (t) => ((t % DAY) + DAY) % DAY;
const dateOf = (t) => new Date(t).toISOString().slice(0, 10);

let clock = null;
/** What New York's clock says then, the hour alone. */
function hourThere(t) {
  clock ??= new Intl.DateTimeFormat("en-US", { timeZone: EASTERN, hour: "numeric", hourCycle: "h23" });
  return Number(clock.format(t));
}
/** An hour of a day ("2027-01-03") on New York's clock, summer time and all. */
function eastern(day, hour) {
  const at = Date.parse(`${day}T00:00:00Z`) + hour * HOUR;
  return [4, 5].map((behind) => at + behind * HOUR).find((t) => hourThere(t) === hour);
}

/** Whether it's one that's out in the evening of its day: 9 PM in New York, which is 1 or 2 in the morning by UTC, and never an hour after one. */
const evening = (t) => [HOUR + 1, 2 * HOUR + 1].includes(intoDay(t)) && hourThere(t) === EVENING;
/** Whether a start is a day alone, its hour not known to anybody: that, its listing's own noon, or (two past, not one) its midnight for somebody who's seen it. */
const dayOnly = (t) => intoDay(t) === 12 * HOUR + 1 || evening(t) || [4 * HOUR + 2, 5 * HOUR + 2].includes(intoDay(t));

/** The day a start with no hour is: "2027-01-03". */
const dayOf = (t) => dateOf(evening(t) ? t - DAY : t);
/** That day at noon UTC, for whatever names a day: the same one from Honolulu to Tokyo. Any other start, as it is. */
const dayPoint = (t) => (dayOnly(t) ? Date.parse(`${dayOf(t)}T12:00:00.001Z`) : t);

/** A day's start, with no hour: its evening, marked. `day`: "2027-01-03". */
const dayStart = (day) => new Date(eastern(day.slice(0, 10), EVENING) + 1);
/** The same for one that's out in the morning (a whole season at once), or that was before anybody kept them apart: its listing's noon, marked. */
const dayNoon = (day) => new Date(Date.parse(`${day.slice(0, 10)}T12:00:00.001Z`));
/** As that day begins, marked: when it's out for somebody who's seen it already. */
const dayBegun = (day) => new Date(eastern(day.slice(0, 10), 0) + 2);

/** The first moment anybody could have seen it: as it starts, or as its day begins where nobody has said its hour. */
const seenFrom = (t) => (evening(t) ? dayBegun(dayOf(t)).getTime() : t);

const times = (starts) => starts.flatMap((s) => (s ? [Date.parse(s)] : [])).filter((t) => !Number.isNaN(t));
/** Whether a season's hour is nobody's to say: none set for it, and a start of its is a day alone (`starts`, as season_air_dates marks them). */
const saysNoHour = (airTime, starts) => !airTime && times(starts).some(dayOnly);
/** The same of the moment a whole season drops, which is kept as its listing gave it. */
const dropNoHour = (airTime, dropAt) => !airTime && times([dropAt]).some((t) => intoDay(t) === 12 * HOUR || dayOnly(t));

module.exports = { dayOnly, dayOf, dayPoint, dayStart, dayNoon, dayBegun, seenFrom, saysNoHour, dropNoHour };
