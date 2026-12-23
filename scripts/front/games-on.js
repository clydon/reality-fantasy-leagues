/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// The football games still to come, for the front page's one line on a night there's one (src/front2/yours/line.js): when each starts and whose it is, by
// city. From ESPN's scoreboard, a week at a time. Games move, so the phone asks ESPN too, but only while this says one's on. Run it with the list of shows.
//
//   node scripts/front/games-on.js        writes src/front2/football.json: [[minutes since 1970, away, home], ...]
const fs = require("fs");
const path = require("path");

/** Two teams in one city are told apart by their letters. */
const TWO = new Set(["New York", "Los Angeles"]);

(async () => {
  const games = new Map();
  const ask = async (q) => {
    const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard${q}`);
    if (!r.ok) throw new Error(`ESPN answered ${r.status}`);
    return r.json();
  };
  // The season's own calendar: every week of it that isn't over.
  const now = await ask("");
  const weeks = now.leagues[0].calendar.flatMap((part) => (part.entries ?? []).map((w) => ({ part: part.value, week: w.value, to: Date.parse(w.endDate) }))).filter((w) => w.to > Date.now() && (w.part === "2" || w.part === "3"));
  for (const w of weeks) {
    for (const e of (await ask(`?dates=${now.leagues[0].season.year}&seasontype=${w.part}&week=${w.week}`)).events ?? []) {
      const of = (k) => e.competitions[0].competitors.find((c) => c.homeAway === k)?.team;
      const [away, home] = [of("away"), of("home")];
      // The all-star night isn't a game between two cities. A play-off nobody's in yet is only when it is: the phone finds out whose.
      if (/^[AN]FC$/i.test(away?.abbreviation ?? "")) continue;
      const known = away?.location && home?.location && !/TBD/i.test(`${away.abbreviation}${home.abbreviation}${away.location}`);
      const said = (t) => (TWO.has(t.location) ? t.abbreviation : t.location);
      games.set(e.id, [Math.round(Date.parse(e.date) / 6e4), known ? said(away) : null, known ? said(home) : null]);
    }
  }
  const list = [...games.values()].sort((a, b) => a[0] - b[0]);
  fs.writeFileSync(path.join(__dirname, "..", "..", "src", "front2", "football.json"), `[\n${list.map((g) => JSON.stringify(g)).join(",\n")}\n]\n`);
  console.log(`${list.length} games, ${list.length ? `${new Date(list[0][0] * 6e4).toISOString()} to ${new Date(list.at(-1)[0] * 6e4).toISOString()}` : "none"}`);
})();
