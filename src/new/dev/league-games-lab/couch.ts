// The made-up couch of the league Games tab's round (docs/design-round/league-games-spec.md): who they are, what they picked, what else they play, at the
// moments the round is judged at. The games, their finals and their lines are the real season's, read from a file git ignores
// (scripts/dev-test/league-games-season.js); every person, pick and point is made up, and so are the finals of games not played yet (marked below).
import type { Ended, Night, Person, Pick, Playing, RealGame, Round, Team, World } from "./model";

export interface Season {
  mlb: { teams: Record<string, Team>; games: RealGame[] };
  nfl: { teams: Record<string, Team>; games: RealGame[] };
  nba: { teams: Record<string, Team>; games: RealGame[] };
}

const YOU: Person = { id: "you", name: "You", face: "tiger", colour: "#5089c9", you: true, team: "17" };
const RILEY: Person = { id: "riley", name: "Riley", face: "panda", colour: "#f2804b", team: "20" };
const MO: Person = { id: "mo", name: "Mo", face: "fox", colour: "#8db85e", team: "6" };
const SAM: Person = { id: "sam", name: "Sam", face: "frog", colour: "#e86f9a", team: "21" };
const CASEY: Person = { id: "casey", name: "Casey", face: "rabbit", colour: "#a76bb0" };
const MORE: Person[] = [
  { id: "dana", name: "Dana", face: "owl", colour: "#cfc8bb", team: "12" },
  { id: "priya", name: "Priya", face: "cat", colour: "#5089c9", team: "25" },
  { id: "theo", name: "Theo", face: "bear", colour: "#f2804b", team: "9" },
  { id: "nia", name: "Nia", face: "koala", colour: "#8db85e", team: "3" },
  { id: "ola", name: "Ola", face: "penguin", colour: "#e86f9a", team: "2" },
  { id: "bea", name: "Bea", face: "wolf", colour: "#a76bb0", team: "8" },
  { id: "kit", name: "Kit", face: "otter", colour: "#cfc8bb", team: "26" },
];
/** How each of them picks: how often they go with the favorite, and how often they forget a game. */
const HABITS: Record<string, [fav: number, skip: number]> = { you: [0.74, 0.05], riley: [0.82, 0.02], mo: [0.9, 0.01], sam: [0.62, 0.1], dana: [0.85, 0.04], priya: [0.7, 0.03], theo: [0.66, 0.08], nia: [0.78, 0.02], ola: [0.72, 0.12], bea: [0.88, 0.02], kit: [0.58, 0.05] };

/** The same numbers every time. */
function dice(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const seedOf = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);
/** Somebody's picks on some games: their own team always, else the favorite as often as they do. */
function picksOf(p: Person, games: RealGame[], never?: string): Pick[] {
  const [fav, forgets] = HABITS[p.id] ?? [0.75, 0.05];
  return games.flatMap((g) => {
    const roll = dice(seedOf(p.id + g.id));
    const [a, b] = [roll(), roll()];
    // The round they've sat down to pick (`never`): none forgotten.
    const skip = g.round === never ? 0 : forgets;
    if (p.team && [g.away, g.home].includes(p.team)) return [{ who: p.id, game: g.id, side: p.team }];
    if (b < skip) return [];
    const by = g.fav?.by ?? 0;
    const first = g.fav?.team ?? g.home;
    const other = first === g.home ? g.away : g.home;
    return [{ who: p.id, game: g.id, side: a < Math.min(0.97, fav + (by - 5) * 0.012) ? first : other }];
  });
}

const NFL = { id: "football/nfl", name: "NFL", art: "/art/generated/league/football-night-v1-wide.webp", unit: "week" as const, end: "Week 18" };
/** Weeks 1 to `n`, with what a friend calls the last two. */
const weeks = (n: number, thisWeek: number | null): Round[] =>
  Array.from({ length: n }, (_, i) => i + 1).map((k) => ({ key: String(k), label: `Week ${k}`, short: String(k), said: k === thisWeek ? "This week" : k === (thisWeek ?? n + 1) - 1 ? "Last week" : `Week ${k}` }));
const col = (key: string, label: string, rounds: string[] | null) => ({ key, label, rounds });
const SEASON = col("season", "Season", null);

/** The game of a round between two teams, by their letters. */
const find = (s: Season["nfl"], round: string, away: string, home: string) => s.games.find((g) => g.round === round && s.teams[g.away].abbr === away && s.teams[g.home].abbr === home)!;

// ---------- the owner's own moment: two of you, one week of hers ----------

/** Week 15: [away, home, Riley's pick, yours (null: not picked)]. She took the Lions with the week and the Vikings on their own; the week's counts. */
const WEEK15: [string, string, string, string | null][] = [
  ["SF", "LAC", "SF", "SF"],
  ["SEA", "PHI", "SEA", "PHI"],
  ["CHI", "BUF", "CHI", "BUF"],
  ["MIA", "GB", "GB", "GB"],
  ["IND", "TEN", "IND", null],
  ["CLE", "NYG", "NYG", "CLE"],
  ["BAL", "PIT", "BAL", "BAL"],
  ["NO", "TB", "TB", null],
  ["ATL", "WSH", "WSH", null],
  ["CIN", "CAR", "CAR", null],
  ["JAX", "HOU", "JAX", "HOU"],
  ["NYJ", "ARI", "ARI", null],
  ["DEN", "LV", "DEN", "DEN"],
  ["DAL", "LAR", "LAR", null],
  ["DET", "MIN", "DET", "DET"],
  ["NE", "KC", "KC", "KC"],
];
/** Yours before that: [week, away, home, yours]. */
const EARLIER: [string, string, string, string][] = [
  ["12", "SEA", "SF", "SEA"],
  ["12", "LV", "CLE", "CLE"],
  ["13", "KC", "LAR", "LAR"],
  ["13", "MIA", "DEN", "DEN"],
  ["13", "PHI", "ARI", "PHI"],
  ["13", "CAR", "MIN", "MIN"],
  ["13", "BUF", "NE", "BUF"],
  ["13", "HOU", "PIT", "PIT"],
  ["13", "DAL", "SEA", "SEA"],
  ["14", "MIN", "NE", "NE"],
  ["14", "HOU", "WSH", "HOU"],
  ["14", "ATL", "CLE", "ATL"],
  ["14", "BUF", "GB", "GB"],
  ["14", "PIT", "JAX", "JAX"],
];

function tonight(s: Season): World {
  const n = s.nfl;
  const id = (abbr: string) => Object.values(n.teams).find((t) => t.abbr === abbr)!.id;
  const picks: Pick[] = [];
  for (const [a, h, hers, yours] of WEEK15) {
    const g = find(n, "15", a, h);
    picks.push({ who: "riley", game: g.id, side: id(hers) });
    if (yours) picks.push({ who: "you", game: g.id, side: id(yours) });
  }
  for (const [w, a, h, yours] of EARLIER) picks.push({ who: "you", game: find(n, w, a, h).id, side: id(yours) });
  const g = find(n, "16", "HOU", "PHI");
  return {
    key: "tonight",
    league: { ...NFL, sub: "Week 16 · 2026" },
    now: "2026-12-24T00:43:00-05:00",
    you: "you",
    people: [YOU, RILEY],
    watching: [CASEY],
    teams: n.teams,
    rounds: weeks(16, 16),
    games: n.games.filter((x) => Number(x.round) >= 12 && Number(x.round) <= 16),
    picks,
    cols: [col("last", "Last week", ["15"]), SEASON],
    due: { round: "16", by: "8:15 PM tonight" },
    nights: [{ id: "tnf", game: g.id, when: "8:15 PM tonight", state: "before", in: ["riley"], code: "KQRM" }],
    playing: [],
    ended: [{ id: "calls", icon: "overunder", name: "Three questions on Steelers at Jaguars", round: "14", says: "You got 2 of 3" }],
    held: [],
  };
}

// ---------- the regulars ----------

interface At {
  key: string;
  now: string;
  week: number;
  sub: string;
  people?: Person[];
  watching?: Person[];
  /** Yours in this week's games still to come that you haven't picked: how many. */
  left?: number;
  cols: World["cols"];
  due?: World["due"];
  quiet?: string;
  nights?: Night[];
  playing?: Playing[];
  ended?: Ended[];
  held?: (g: RealGame) => boolean;
  /** Finals made up for games that hadn't been played on December 24. */
  made?: Record<string, [number, number]>;
}
function regulars(s: Season, o: At): World {
  const n = s.nfl;
  const people = o.people ?? [YOU, RILEY, MO, SAM];
  const now = Date.parse(o.now);
  const games = n.games.filter((g) => Number(g.round) <= o.week).map((g) => (o.made?.[g.id] ? { ...g, score: o.made[g.id] } : g));
  const picks = people.flatMap((p) => picksOf(p, games, p.you ? String(o.week) : undefined));
  // This week you've still some to make: the last ones to be played.
  const toCome = games.filter((g) => g.round === String(o.week) && Date.parse(g.at) > now).sort((a, b) => a.at.localeCompare(b.at));
  const open = new Set((o.left ? toCome.slice(-o.left) : []).map((g) => g.id));
  return {
    key: o.key,
    league: { ...NFL, sub: o.sub },
    now: o.now,
    you: "you",
    people,
    watching: o.watching ?? [],
    teams: n.teams,
    rounds: weeks(o.week, o.week),
    games,
    picks: picks.filter((p) => !(p.who === "you" && open.has(p.game))),
    cols: o.cols,
    due: o.due ?? null,
    quiet: o.quiet,
    nights: o.nights ?? [],
    playing: o.playing ?? [],
    ended: o.ended ?? [],
    held: o.held ? games.filter(o.held).map((g) => g.id) : [],
  };
}
const ALL4 = ["you", "riley", "mo", "sam"];
const FANTASY: Playing = { id: "fantasy", icon: "fantasy", name: "Fantasy football", length: "season", who: ALL4, says: "You’re ahead of Riley, 31 to 22" };
const BLADE: Playing = { id: "blade", icon: "guillotine", name: "Guillotine league", length: "season", who: ["you", "riley", "mo"], says: "Still in: you, Riley and Mo" };
/** What finished in the weeks behind. */
const DONE: Ended[] = [
  { id: "sq14", icon: "s-squares", name: "Squares, Bills at Packers", round: "14", says: "Sam won the half, Riley the game" },
  { id: "three14", icon: "bestball", name: "One-week draft", round: "14", says: "Mo won. You came 3rd" },
  { id: "sq15", icon: "s-squares", name: "Squares, Lions at Vikings", round: "15", says: "You won the game" },
  { id: "three15", icon: "bestball", name: "One-week draft", round: "15", says: "Mo won. You came 2nd, 4 points behind" },
];
const doneBy = (week: number) => DONE.filter((x) => Number(x.round) < week);

function sunday(s: Season): World {
  const g = find(s.nfl, "15", "DET", "MIN");
  return regulars(s, {
    key: "sunday",
    now: "2026-12-20T11:40:00-05:00",
    week: 15,
    sub: "Week 15 · 2026",
    left: 6,
    cols: [col("this", "This week", ["15"]), col("last", "Last week", ["14"]), SEASON],
    due: { round: "15", by: "1 PM today" },
    nights: [{ id: "snf", game: g.id, when: "8:20 PM tonight", state: "before", in: ["riley", "mo"], code: "KQRM" }],
    playing: [
      { id: "squares", icon: "s-squares", name: "Squares", length: "night", on: g.id, who: ALL4, says: "You have 25 of them" },
      { id: "three", icon: "bestball", name: "One-week draft", length: "week", who: ALL4, says: "You’re 2nd, 4 points behind Mo" },
      FANTASY,
      BLADE,
    ],
    ended: doneBy(15),
  });
}
function tuesday(s: Season): World {
  const g = find(s.nfl, "16", "HOU", "PHI");
  const w = regulars(s, {
    key: "tuesday",
    now: "2026-12-22T10:00:00-05:00",
    week: 15,
    sub: "Week 15 · 2026",
    cols: [col("this", "This week", ["15"]), col("last", "Last week", ["14"]), SEASON],
    quiet: "Nothing to do. Week 16 starts Thursday at 8:15 PM.",
    nights: [{ id: "tnf", game: g.id, when: "Thursday 8:15 PM", state: "before", in: ["riley"], code: "KQRM" }],
    playing: [
      { ...FANTASY, says: "You lost to Riley, 104 to 118. Sam’s next" },
      BLADE,
    ],
    ended: DONE,
  });
  return { ...w, games: [...w.games, g] };
}
function thanksgiving(s: Season): World {
  const [one, two, three] = [find(s.nfl, "12", "CHI", "DET"), find(s.nfl, "12", "PHI", "DAL"), find(s.nfl, "12", "KC", "BUF")];
  return regulars(s, {
    key: "thanksgiving",
    now: "2026-11-26T11:15:00-05:00",
    week: 12,
    sub: "Week 12 · 2026",
    left: 9,
    cols: [col("this", "This week", ["12"]), col("last", "Last week", ["11"]), SEASON],
    due: { round: "12", by: "1 PM today" },
    nights: [
      { id: "t1", game: one.id, occasion: "Thanksgiving", when: "1:00 PM", state: "before", in: ["mo", "sam"], code: "KQRM" },
      { id: "t2", game: two.id, occasion: "Thanksgiving", when: "4:30 PM", state: "before", in: ALL4, code: "KQRM" },
      { id: "t3", game: three.id, occasion: "Thanksgiving", when: "8:20 PM", state: "before", in: ["riley"], code: "KQRM" },
    ],
    playing: [
      { id: "squares", icon: "s-squares", name: "Squares", length: "night", on: two.id, who: ALL4, says: "You have 25 of them" },
      { ...FANTASY, says: "You face Sam this week" },
      { ...BLADE, who: ALL4, says: "All four of you are still in" },
    ],
  });
}
/** The Super Bowl: who's in it isn't known yet, so the two teams are a guess. */
function superBowl(s: Season): World {
  const n = s.nfl;
  const id = (abbr: string) => Object.values(n.teams).find((t) => t.abbr === abbr)!.id;
  const w = regulars(s, {
    key: "super",
    now: "2027-02-14T14:10:00-05:00",
    week: 15,
    sub: "Super Bowl · 2026 season",
    cols: [SEASON],
    due: { round: "sb", by: "6:30 PM today" },
    watching: [CASEY],
    nights: [{ id: "sb", game: "sb", occasion: "Super Bowl", when: "6:30 PM today", state: "before", in: [...ALL4, "casey"], code: "KQRM" }],
    playing: [
      { id: "squares", icon: "s-squares", name: "Squares", length: "night", on: "sb", who: [...ALL4, "casey"], says: "You have 20 of them. Casey’s in" },
      { ...FANTASY, says: "Mo won it. You came 3rd" },
    ],
    ended: DONE,
  });
  const g: RealGame = { id: "sb", round: "sb", at: "2027-02-14T23:30:00.000Z", away: id("BUF"), home: id("SF"), score: null, fav: { team: id("SF"), by: 2.5 }, net: "ABC" };
  return { ...w, last: true, rounds: [...w.rounds.map((r) => ({ ...r, said: r.label })), { key: "sb", label: "Super Bowl", said: "Super Bowl", short: "SB" }], games: [...w.games, g] };
}

/** The Thursday game while it's on, then the morning after. Its scores are made up. */
function thursday(s: Season, over: boolean): World {
  const g = find(s.nfl, "16", "HOU", "PHI");
  const xmas = find(s.nfl, "16", "GB", "CHI");
  const points = [
    { who: "mo", name: "Mo", n: over ? 340 : 260 },
    { who: "you", name: "You", n: over ? 285 : 240 },
    { who: "guest", name: "Lena", n: over ? 210 : 220 },
    { who: "riley", name: "Riley", n: over ? 150 : 180 },
  ];
  return regulars(s, {
    key: over ? "morning" : "on",
    now: over ? "2026-12-25T09:30:00-05:00" : "2026-12-24T21:20:00-05:00",
    week: 16,
    sub: "Week 16 · 2026",
    left: over ? 6 : 15,
    made: over ? { [g.id]: [20, 24] } : {},
    cols: over ? [col("this", "This week", ["16"]), col("last", "Last week", ["15"]), SEASON] : [col("last", "Last week", ["15"]), SEASON],
    due: { round: "16", by: over ? "1 PM today" : "1 PM tomorrow" },
    nights: over
      ? [
          { id: "tnf", game: g.id, when: "Thursday", state: "over", in: ALL4, points },
          { id: "xmas", game: xmas.id, occasion: "Christmas Day", when: "1:00 PM today", state: "before", in: ["riley", "mo", "casey"], code: "TWBN" },
        ]
      : [{ id: "tnf", game: g.id, when: "8:15 PM tonight", state: "on", in: ["riley", "mo"], points, score: [10, 7], clock: "4:12 left in the 2nd", code: "KQRM" }],
    watching: [CASEY],
    playing: [
      ...(over ? [{ id: "squares", icon: "s-squares", name: "Squares", length: "night" as const, on: xmas.id, who: ["riley", "mo", "casey"], says: "Casey’s in. 40 left", join: true as const }] : []),
      { ...FANTASY, says: over ? "You’re ahead of Sam, 18 to 9" : "You’re ahead of Sam, 12 to 9" },
      BLADE,
    ],
    ended: DONE,
  });
}
/** A Sunday evening for somebody who hides scores: what's been played this week is held. */
function hidden(s: Season): World {
  const w = sunday(s);
  const now = "2026-12-20T19:50:00-05:00";
  const all = regulars(s, { key: "hidden", now, week: 15, sub: "Week 15 · 2026", cols: w.cols, due: null, quiet: "You’ve picked everything. Lions at Vikings is next, 8:20 PM.", nights: w.nights, playing: [{ ...w.playing[0] }, { ...FANTASY, says: "You face Riley this week" }, { ...BLADE }], ended: doneBy(15) });
  return { ...all, held: all.games.filter((g) => g.round === "15" && Date.parse(g.at) <= Date.parse(now)).map((g) => g.id) };
}
function twelve(s: Season): World {
  const w = sunday(s);
  return { ...regulars(s, { key: "twelve", now: w.now, week: 15, sub: w.league.sub, people: [YOU, RILEY, MO, SAM, CASEY, ...MORE].map((p) => (p.id === "casey" ? { ...p, team: "14" } : p)), left: 6, cols: w.cols, due: w.due, nights: w.nights, playing: w.playing, ended: w.ended }) };
}
function alone(s: Season): World {
  const w = tonight(s);
  return { ...w, key: "alone", people: [YOU], watching: [], picks: [], cols: [], nights: [{ ...w.nights[0], in: [] }], ended: [] };
}

/** June: nothing on, last season's table still there. */
function off(s: Season): World {
  const w = regulars(s, { key: "off", now: "2027-06-15T19:00:00-04:00", week: 15, sub: "Off-season · back Sep 9", cols: [col("season", "2026 season", null)], quiet: "The season starts September 9." });
  return { ...w, rounds: w.rounds.map((r) => ({ ...r, said: r.label })), shut: true };
}

// ---------- the NBA, the day after fifteen games ----------

function nba(s: Season): World {
  const b = s.nba;
  const who: Person[] = [{ ...YOU, team: "2" }, { ...RILEY, team: "18" }, { ...MO, team: "6" }];
  const some: Record<string, number> = { you: 0.4, riley: 0.46, mo: 0.3 };
  const nights = ["20261221", "20261222", "20261223"];
  const games = b.games.map((g) => ({ ...g, fav: g.fav ?? { team: g.home, by: 3 } }));
  const picks = who.flatMap((p) => picksOf(p, games.filter((g) => nights.includes(g.round) && ([g.away, g.home].includes(p.team!) || dice(seedOf(`nba${p.id}${g.id}`))() < some[p.id]))));
  const said: [string, string, string][] = [["20261221", "Monday", "Mon"], ["20261222", "Tuesday", "Tue"], ["20261223", "Last night", "Wed"], ["20261225", "Christmas Day", "Fri"]];
  const g = games.filter((x) => x.round === "20261225").sort((x, y) => x.at.localeCompare(y.at))[0];
  return {
    key: "nba",
    league: { id: "basketball/nba", name: "NBA", sub: "Thu, Dec 24 · 2026-27", art: "/art/generated/league/event-night-v1-wide.webp", unit: "night" },
    now: "2026-12-24T12:00:00-05:00",
    you: "you",
    people: who,
    watching: [SAM, CASEY],
    teams: b.teams,
    rounds: said.map(([key, label, short]) => ({ key, label, said: label, short })),
    games,
    picks,
    cols: [col("last", "Last night", ["20261223"]), col("this", "This week", nights), SEASON],
    before: { you: { right: 96, of: 171 }, riley: { right: 122, of: 204 }, mo: { right: 71, of: 118 } },
    due: { round: "20261225", by: "noon tomorrow" },
    nights: [{ id: "xmas", game: g.id, occasion: "Christmas Day", when: "Tomorrow, 12:00 PM", state: "before", in: ["riley"], code: "KQRM" }],
    playing: [{ id: "hoops", icon: "h2h", name: "Season league", length: "season", who: ["you", "riley", "mo", "sam"], says: "You’re ahead of Mo, 412 to 388" }],
    ended: [{ id: "few23", icon: "most", name: "Pick a few, Nuggets at Lakers", round: "20261223", says: "Riley won. You came 2nd" }],
    held: [],
  };
}

/** A World Series, the evening of Game 4: a game a night, and the series. */
function worldSeries(s: Season): World {
  const b = s.mlb;
  const id = (abbr: string) => Object.values(b.teams).find((t) => t.abbr === abbr)!.id;
  const games = [...b.games].sort((x, y) => x.at.localeCompare(y.at)).slice(0, 4);
  const four = games[3];
  const [MIL, TB] = [id("MIL"), id("TB")];
  const who: Person[] = [{ ...YOU, team: "2" }, { ...RILEY, team: "10" }, { ...MO, team: "16" }];
  const took: Record<string, string[]> = { you: [TB, MIL, TB], riley: [TB, TB, MIL], mo: [MIL, MIL, MIL] };
  return {
    key: "series",
    league: { id: "baseball/mlb", name: "MLB", sub: "World Series · 2026", art: "/art/generated/league/event-night-v1-wide.webp", unit: "night" },
    now: "2026-10-27T17:30:00-04:00",
    you: "you",
    people: who,
    watching: [SAM, CASEY],
    teams: b.teams,
    rounds: games.map((g, i) => ({ key: g.round, label: `Game ${i + 1}`, said: i === 2 ? "Last night" : `Game ${i + 1}`, short: String(i + 1) })),
    games,
    picks: who.flatMap((p) => took[p.id].map((side, i) => ({ who: p.id, game: games[i].id, side }))),
    cols: [col("last", "Last night", [games[2].round]), col("series", "The series", games.slice(0, 3).map((g) => g.round)), SEASON],
    before: { you: { right: 214, of: 398 }, riley: { right: 187, of: 341 }, mo: { right: 240, of: 422 } },
    due: { round: four.round, by: "8 PM tonight" },
    nights: [{ id: "ws4", game: four.id, occasion: "World Series, Game 4", when: "8:00 PM tonight", state: "before", in: ["mo", "you"], code: "KQRM", series: { won: [MIL, MIL, MIL, null, null, null, null], says: "Brewers lead, three games to none", took: [{ who: "mo", side: MIL }, { who: "you", side: TB }, { who: "riley", side: TB }] } }],
    playing: [{ id: "few", icon: "most", name: "Pick a few", length: "night", on: four.id, who: ["mo", "riley"], says: "Three hitters each", join: true }],
    ended: [{ id: "few3", icon: "most", name: "Pick a few, Game 3", round: games[2].round, says: "Mo won. You came 2nd" }],
    held: [],
    last: true,
  };
}

export const WORLDS: { key: string; name: string; says: string; make: (s: Season) => World }[] = [
  { key: "tonight", name: "Your moment", says: "Week 16 starts tonight. Two of you pick, Casey doesn’t.", make: tonight },
  { key: "sunday", name: "Sunday, 11:40", says: "Four regulars. Six picks left before 1 PM.", make: sunday },
  { key: "tuesday", name: "Tuesday", says: "The week’s over. Nothing to do.", make: tuesday },
  { key: "thanksgiving", name: "Thanksgiving", says: "Three games. Sam’s Eagles play Mo’s Cowboys.", make: thanksgiving },
  { key: "super", name: "Super Bowl", says: "Everybody’s in, Casey too. The teams are a guess.", make: superBowl },
  { key: "series", name: "World Series", says: "The evening of Game 4.", make: worldSeries },
  { key: "on", name: "Watching now", says: "Thursday’s game is on. Its score is made up.", make: (s) => thursday(s, false) },
  { key: "morning", name: "The morning after", says: "Christmas. Last night’s watch along is one line.", make: (s) => thursday(s, true) },
  { key: "hidden", name: "Scores hidden", says: "Sunday night, for somebody who hasn’t looked.", make: hidden },
  { key: "alone", name: "Just you", says: "Nobody else yet, and nothing picked.", make: alone },
  { key: "off", name: "Out of season", says: "June. Last season’s table, and nothing to start.", make: off },
  { key: "nba", name: "The NBA", says: "The day after fifteen games.", make: nba },
  { key: "twelve", name: "Twelve of you", says: "The same Sunday on a big couch.", make: twelve },
];
