// Which sport goes first, by the date (the user, 2026-12-23: "The first will show during the peak of whatever season"). One table, never a hand: football from
// August to its last game, baseball while it's summer, basketball and hockey turn about by the day between, and a league's finals ahead of everything.
// tests/front-seasons.test.js walks two years of it.
const day = (y, m, d) => new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);
/** Football's last game: the second Sunday of February. */
export const lastGame = (y) => day(y, 2, 14 - ((new Date(Date.UTC(y, 1, 7)).getUTCDay() + 7) % 7));
const between = (md, a, b) => (a <= b ? md >= a && md <= b : md >= a || md <= b);

/** When each is played, month and day, and what's said of one that's away. */
const PLAYED = {
  nfl: { on: (t, md) => md >= "09-08" || t <= lastGame(+t.slice(0, 4)), back: "Back in September" },
  nba: { on: (_, md) => between(md, "10-20", "06-20"), back: "Back in October" },
  nhl: { on: (_, md) => between(md, "10-07", "06-20"), back: "Back in October" },
  mlb: { on: (_, md) => between(md, "03-27", "11-03"), back: "Back in April" },
};

/** The four, first to last: [{ league, on, says }]. `today`: "2026-12-23". */
export function sports(today) {
  const md = today.slice(5);
  const n = Math.round(Date.parse(`${today}T12:00:00Z`) / 864e5);
  const turn = n % 2 ? ["nba", "nhl"] : ["nhl", "nba"];
  const football = md >= "08-01" || today <= lastGame(+today.slice(0, 4));
  const finals = between(md, "10-23", "11-03") ? ["mlb"] : between(md, "06-01", "06-20") ? turn : [];
  const order = [...finals, ...(football ? ["nfl", ...(md >= "08-01" && md <= "11-03" ? ["mlb"] : []), ...turn] : md <= "03-31" ? turn : ["mlb", ...turn]), "nfl", "nba", "nhl", "mlb"];
  const list = [...new Set(order)].map((league) => {
    const on = PLAYED[league].on(today, md);
    return { league, on, says: on ? (finals.includes(league) ? "The finals are on" : "In season") : PLAYED[league].back };
  });
  // One that isn't playing is last, and says when it's back. (Football leads August: everybody's getting ready.)
  return [list[0], ...list.slice(1).filter((x) => x.on), ...list.slice(1).filter((x) => !x.on)];
}
