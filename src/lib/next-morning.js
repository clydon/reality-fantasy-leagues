/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, as air-schedule.js is, for the tests and the server alike */
const { zonedToUtc } = require("./game/air-schedule.js");

/**
 * When "All off until morning" ends: the next 8 AM where they are, at least three hours off (at 6 AM, tomorrow's: nobody asks for quiet
 * two hours before they're up to have it end as they wake). `tz`: theirs, kept from their phone; Eastern without one.
 */
function nextMorning(tz, now) {
  const at = now == null ? Date.now() : now;
  const zone = tz || "America/New_York";
  for (let day = 0; day < 3; day++) {
    const date = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(at + day * 86_400_000));
    const t = zonedToUtc(date, "08:00", zone).getTime();
    if (t - at >= 3 * 3_600_000) return new Date(t).toISOString();
  }
  return new Date(at + 8 * 3_600_000).toISOString();
}

module.exports = { nextMorning };
