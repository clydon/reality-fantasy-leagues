// Dev-only: a made-up daily league (the NBA's, MLB's or the NHL's), as fake-espn.js's input, for nfl-slate-fixture.js to run a season on
// (ZT_SLATE=basketball/nba|baseball/mlb|hockey/nhl): eight teams of sixteen to twenty-eight made-up players on the sport's positions, three or four games a day for
// six weeks from Monday 2 November 2026, a playoffs to come, each game final with a plain box score. What the recorded NFL season can't show: a week
// of twenty-odd games with one starting every day. Nobody and nothing in it is real.
const HOUR = 3600_000, DAY = 24 * HOUR;
const START = Date.parse("2026-11-02T05:00:00Z"); // Monday, midnight in the East
const PLACES = ["Harbor", "Summit", "River", "Canyon", "Prairie", "Coast", "Forest", "Delta"];
const CREATURES = ["Hawks", "Bears", "Foxes", "Owls", "Wolves", "Herons", "Elks", "Cranes"];
const FIRST = ["Ari", "Ben", "Cole", "Dev", "Eli", "Finn", "Gabe", "Hugo", "Ivan", "Jack", "Kai", "Leo", "Max", "Nico", "Omar", "Pete"];
const LAST = ["Abbott", "Brandt", "Castle", "Dorsey", "Ellery", "Farrow", "Garrity", "Holt", "Ingram", "Jessup", "Kessler", "Lomax", "Mercer", "Norwood", "Osgood", "Pruitt"];
const SPORTS = {
  "basketball/nba": {
    positions: [["Guard", "G"], ["Guard", "G"], ["Forward", "F"], ["Forward", "F"], ["Center", "C"]],
    box: (who, k) => ({ labels: ["MIN", "FG", "3PT", "FT", "REB", "AST", "STL", "BLK", "TO", "PTS"], rows: who.map((p, i) => ({ id: p.id, name: p.name, position: p.abbr, stats: ["30", "5-10", "1-3", "2-2", String(3 + ((i + k) % 6)), String((i + k) % 7), "1", "0", "1", String(8 + ((i * 3 + k) % 17))] })) }),
    score: (k) => [98 + (k % 13), 95 + ((k * 7) % 15)],
  },
  "baseball/mlb": {
    positions: [["Catcher", "C"], ["First Base", "1B"], ["Second Base", "2B"], ["Third Base", "3B"], ["Shortstop", "SS"], ["Left Field", "LF"], ["Center Field", "CF"], ["Right Field", "RF"], ["Starting Pitcher", "SP"], ["Starting Pitcher", "SP"], ["Starting Pitcher", "SP"], ["Relief Pitcher", "RP"], ["Relief Pitcher", "RP"], ["Outfielder", "OF"], ["First Base", "1B"], ["Shortstop", "SS"]],
    box: (who, k) => ({ tables: [{ name: "batting", labels: ["H-AB", "AB", "R", "H", "RBI", "HR", "BB", "K"], rows: who.filter((p) => !/P$/.test(p.abbr)).map((p, i) => ({ id: p.id, name: p.name, position: p.abbr, stats: [`${(i + k) % 4}-4`, "4", String((i + k) % 2), String((i + k) % 4), String((i + k) % 3), String((i + k) % 5 === 0 ? 1 : 0), "0", "1"] })) }, { name: "pitching", labels: ["IP", "H", "R", "ER", "BB", "K", "HR"], rows: who.filter((p) => /P$/.test(p.abbr)).slice(0, 2).map((p) => ({ id: p.id, name: p.name, position: p.abbr, stats: ["5.0", "4", "2", "2", "1", "6", "1"] })) }] }),
    score: (k) => [2 + (k % 6), 1 + ((k * 5) % 6) + (2 + (k % 6) === 1 + ((k * 5) % 6) ? 1 : 0)],
  },
  "hockey/nhl": {
    positions: [["Center", "C"], ["Center", "C"], ["Left Wing", "LW"], ["Left Wing", "LW"], ["Right Wing", "RW"], ["Right Wing", "RW"], ["Defense", "D"], ["Defense", "D"], ["Defense", "D"], ["Goalie", "G"], ["Goalie", "G"], ["Center", "C"], ["Left Wing", "LW"], ["Right Wing", "RW"], ["Defense", "D"], ["Defense", "D"]],
    box: (who, k) => ({ tables: [{ name: "forwards", labels: ["G", "A", "S", "+/-", "PIM", "HT", "BS"], rows: who.filter((p) => !/^[DG]$/.test(p.abbr)).map((p, i) => ({ id: p.id, name: p.name, position: p.abbr, stats: [String((i + k) % 5 === 0 ? 1 : 0), String((i + k) % 3 === 0 ? 1 : 0), "2", "0", "0", "1", "0"] })) }, { name: "defenses", labels: ["G", "A", "S", "+/-", "PIM", "HT", "BS"], rows: who.filter((p) => p.abbr === "D").map((p, i) => ({ id: p.id, name: p.name, position: p.abbr, stats: ["0", String((i + k) % 3 === 0 ? 1 : 0), "1", "0", "0", "2", "2"] })) }, { name: "goalies", labels: ["GA", "SA", "SV", "SV%"], rows: who.filter((p) => p.abbr === "G").slice(0, 1).map((p) => ({ id: p.id, name: p.name, position: p.abbr, stats: ["2", "30", "28", ".933"] })) }] }),
    score: (k) => [2 + (k % 4), 1 + ((k * 3) % 4) + (2 + (k % 4) === 1 + ((k * 3) % 4) ? 1 : 0)],
  },
};

/** `of`: whose shape ("basketball/nba"); `as`: the stand-in's own league ("basketball/zt-slate"). */
function dailyLeague(of, as) {
  const sport = SPORTS[of];
  if (!sport) throw new Error(`daily-league makes ${Object.keys(SPORTS).join(", ")}`);
  const teams = PLACES.map((place, t) => ({
    id: String(901 + t), name: `ZT ${place} ${CREATURES[t]}`, short: CREATURES[t], location: `ZT ${place}`, abbreviation: `Z${place.slice(0, 2).toUpperCase()}`, league: as, color: "334455",
    roster: Array.from({ length: of === "basketball/nba" ? 16 : 28 }, (_, i) => {
      const [position, abbr] = sport.positions[i % sport.positions.length];
      return { id: String(90000 + t * 100 + i), name: `${FIRST[(i + t) % 16]} ${LAST[(i * 3 + t * 5) % 16]}`, position, abbr, headshot: "https://a.espncdn.com/i/headshots/nophoto.png", jersey: String(1 + i), status: "active" };
    }),
  }));
  const events = [], days = [];
  let k = 0;
  for (let d = 0; d < 42; d++) {
    const from = START + d * DAY;
    days.push(new Date(from + 2 * HOUR).toISOString());
    // A round robin, a team off now and then: four games most days, three on the others, from 7 PM in the East.
    const rest = [1, 2, 3, 4, 5, 6, 7].map((_, i) => 1 + ((i + d) % 7)), order = [0, ...rest];
    for (let j = 0; j < (d % 3 === 2 ? 3 : 4); j++, k++) {
      const [home, away] = [teams[order[j]], teams[order[7 - j]]];
      events.push({
        league: as, id: String(9_000_000 + k), at: new Date(from + (19 + (j % 4)) * HOUR).toISOString(), home: home.id, away: away.id, state: "post", stage: "regular", season: 2026,
        name: `${away.abbreviation} @ ${home.abbreviation}`, score: sport.score(k), box: { [home.id]: sport.box(home.roster, k), [away.id]: sport.box(away.roster, k + 3) },
      });
    }
  }
  const iso = (t) => new Date(t).toISOString();
  const end = START + 42 * DAY;
  return {
    teams, leagues: [{ league: as, name: `ZT ${of.split("/")[1].toUpperCase()}`, short: `ZT ${of.split("/")[1].toUpperCase()}` }], events,
    calendars: { [as]: { season: 2026, label: "2026", now: iso(START), stages: [{ type: 2, name: "Regular Season", from: iso(START), to: iso(end - 60_000) }, { type: 3, name: "Postseason", from: iso(end), to: iso(end + 21 * DAY) }], days } },
  };
}

/** Its weeks (Monday to Sunday), as nfl-slate-fixture.js weeksOf gives a recording's. */
const dailyWeeks = (events) =>
  Array.from({ length: 6 }, (_, i) => {
    const [from, to] = [START + i * 7 * DAY, START + (i + 1) * 7 * DAY];
    const games = events.filter((e) => Date.parse(e.at) >= from && Date.parse(e.at) < to).sort((a, b) => a.at.localeCompare(b.at));
    return { n: i + 1, label: `Week ${i + 1}`, from: new Date(from).toISOString(), to: new Date(to).toISOString(), first: games[0].at, last: games.at(-1).at, games };
  });

module.exports = { dailyLeague, dailyWeeks, START };
