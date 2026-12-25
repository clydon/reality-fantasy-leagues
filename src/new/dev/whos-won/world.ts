// Made-up couches for Who's won (docs/design-round/whos-won.md), a case each: tables only, turned into the page's read by the app's own rule
// (server/whos-won.ts, lib/game/whos-won.ts), so a number here is the number the page would say. The people and the results are made up.
import { wonAgain, type GameStanding, type StandingRow } from "@/lib/game/couch-standings";
import { wonOf } from "@/lib/game/whos-won";
import type { CouchHub, Home } from "../../data";
import type { SeasonHeader } from "@/lib/server/show-space";
import { wonInOf } from "@/lib/server/whos-won";

export const CASES = ["five", "two", "three", "six", "eight", "none", "sports", "weeks", "tie", "level", "left", "guest", "bots", "behind", "team", "one", "all", "long", "empty"] as const;
export type CaseKey = (typeof CASES)[number];

interface Pal {
  id: string;
  name: string;
  face: string;
  colour: string;
}
const PALS: Pal[] = [
  { id: "alex", name: "Alex", face: "fox", colour: "#8db85e" },
  { id: "riley", name: "Riley", face: "owl", colour: "#5089c9" },
  { id: "jordan", name: "Jordan", face: "panda", colour: "#e86f9a" },
  { id: "sam", name: "Sam", face: "tiger", colour: "#f2804b" },
  { id: "casey", name: "Casey", face: "koala", colour: "#a76bb0" },
  { id: "morgan", name: "Morgan", face: "rabbit", colour: "#cfc8bb" },
  { id: "taylor", name: "Taylor", face: "penguin", colour: "#5089c9" },
  { id: "jamie", name: "Jamie", face: "bear", colour: "#f2804b" },
];
/** Two with long names, for the couch called `long`. */
const LONG: Pal[] = [
  { id: "max", name: "Maximilian", face: "lion", colour: "#5089c9" },
  { id: "chris", name: "Christopher", face: "cow", colour: "#a76bb0" },
];
const EVERY = [...PALS, ...LONG];

interface Season {
  id: string;
  name: string;
  art: string | null;
  wide?: string;
  ended: string;
  year: number;
  next?: string;
  league?: string;
  slate?: boolean;
  part?: [string, string];
}
const SEASONS: Season[] = [
  { id: "nfl", name: "NFL 2026", art: null, ended: "2027-01-10", year: 2026, league: "football/nfl", slate: true, part: ["Week", "weeks"] },
  { id: "challenge", name: "The Challenge 42", art: "art/challenge-season.jpg", wide: "art/challenge-back.jpg", ended: "2026-12-23", year: 2026 },
  { id: "deck", name: "Below Deck 13", art: "art/belowdeck-season.jpg", wide: "art/belowdeck-back.jpg", ended: "2026-12-21", year: 2026 },
  { id: "s51", name: "Survivor 51", art: "art/survivor-season.jpg", wide: "art/survivor-back.jpg", ended: "2026-12-16", year: 2026, next: "Survivor 52" },
  { id: "bb28", name: "Big Brother 28", art: "art/big-brother.jpg", wide: "art/big-brother-back.jpg", ended: "2026-09-27", year: 2026 },
  { id: "s50", name: "Survivor 50", art: "art/survivor-50.jpg", wide: "art/survivor-50-back.jpg", ended: "2026-05-20", year: 2026 },
  { id: "t4", name: "The Traitors 4", art: "art/traitors-poster.jpg", wide: "art/traitors-back.jpg", ended: "2026-03-05", year: 2026 },
  { id: "s49", name: "Survivor 49", art: "art/survivor-poster.jpg", wide: "art/survivor-back.jpg", ended: "2025-12-17", year: 2025 },
  { id: "tar38", name: "The Amazing Race 38", art: "art/race-poster.jpg", ended: "2025-12-10", year: 2025 },
  { id: "bb27", name: "Big Brother 27", art: "art/big-brother.jpg", ended: "2025-09-28", year: 2025 },
  { id: "s48", name: "Survivor 48", art: "art/survivor-poster.jpg", ended: "2025-05-21", year: 2025 },
  { id: "t3", name: "The Traitors 3", art: "art/traitors-poster.jpg", ended: "2025-03-06", year: 2025 },
  { id: "ch40", name: "The Challenge 40", art: "art/challenge-poster.jpg", ended: "2025-01-22", year: 2025 },
  { id: "s47", name: "Survivor 47", art: "art/survivor-poster.jpg", ended: "2024-12-18", year: 2024 },
];
const seasonOf = (id: string) => SEASONS.find((s) => s.id === id)!;

/** A game: its table, best first ("riley=alex" are level; "*Ada" a computer player, "-Dana" somebody who's left), and how the engine says it was won. */
interface G {
  id: string;
  season: string;
  name: string;
  order: string[];
  how?: string;
  over?: Partial<GameStanding>;
}
const g = (id: string, season: string, name: string, order: string, how?: string, over?: Partial<GameStanding>): G => ({ id, season, name, order: order.split(" "), how, over });
const FIVE: G[] = [
  g("s51-cup", "s51", "Couch Cup", "riley sam alex casey jordan", "won by 4 points"),
  g("s51-out", "s51", "Outlast", "jordan alex riley casey sam", "won with 1 life left"),
  g("bb28", "bb28", "House Rules", "riley alex casey jordan sam", "won by 11 points"),
  g("s50-cup", "s50", "Couch Cup", "riley alex sam jordan casey", "won by 9 points"),
  g("t4", "t4", "Round Table", "alex jordan casey riley", "won by 3 points"),
  g("s49-cup", "s49", "Couch Cup", "alex riley sam jordan casey", "won by 1 point"),
  g("s49-out", "s49", "Outlast", "riley sam casey alex jordan", "won with 2 lives left"),
];
const swap = (id: string, to: Partial<G>) => FIVE.map((x) => (x.id === id ? { ...x, ...to } : x));
const ON = (through: number): Partial<GameStanding> => ({ ended: false, through });
/** A season of one-week games, whoever won each. */
const weekly = (season: string, name: string, winners: string[], all: string[]): G[] =>
  winners.map((w, i) => ({ id: `${season}-w${i + 1}`, season, name, order: [w, ...all.filter((p) => !w.split("=").includes(p))], over: { from: i + 1, through: i + 1, span: { from: i + 1, to: i + 1, name: `Week ${i + 1}` } } }));
const five = ["alex", "riley", "jordan", "sam", "casey"];
const SEVENTEEN = ["riley", "alex", "sam=jordan", "riley", "casey", "riley", "alex", "sam", "jordan", "riley", "alex", "sam", "riley", "casey", "sam", "alex", "riley"];

/** Thirty-odd games among eight people, the same every time: a few better than the rest, a few not in every one. */
function many(): G[] {
  const who = PALS.map((p) => p.id);
  const edge: Record<string, number> = { riley: 0.3, alex: 0.18, morgan: 0.12, jordan: 0.05 };
  let seed = 20;
  const roll = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  const NAMES: Record<string, string[]> = { s: ["Couch Cup", "Outlast", "Avoid Elimination Streak"], b: ["House Rules", "Last Key", "Veto Club"], t: ["Round Table", "Pit Stop"], c: ["Gauntlet", "Elimination"] };
  return SEASONS.filter((s) => !s.league && s.id !== "deck" && s.id !== "challenge").flatMap((s) =>
    NAMES[s.id[0]].map((name, i): G => {
      const inIt = who.filter((p) => p === "alex" || p === "riley" || roll() > 0.14);
      const order = inIt.map((p) => ({ p, at: roll() - (edge[p] ?? 0) })).sort((a, b) => a.at - b.at).map((x) => x.p);
      return { id: `${s.id}-${i}`, season: s.id, name, order: i === 1 && s.id === "bb28" ? [`${order[0]}=${order[1]}`, ...order.slice(2)] : order, how: `won by ${1 + Math.floor(roll() * 12)} points` };
    })
  );
}

const WORLDS: Record<CaseKey, { me: string; pals: string[]; games: G[] }> = {
  five: { me: "alex", pals: five, games: FIVE },
  two: {
    me: "alex",
    pals: ["alex", "riley"],
    games: [g("a", "s51", "Couch Cup", "riley alex", "won by 4 points"), g("b", "bb28", "House Rules", "alex riley", "won by 11 points"), g("c", "s50", "Couch Cup", "alex riley", "won by 9 points"), g("d", "t4", "Round Table", "riley alex", "won by 3 points"), g("e", "s49", "Couch Cup", "alex riley", "won by 1 point")],
  },
  // The shape of a real one: three people, three games with long names, all on one season, and two seasons still on.
  three: {
    me: "alex",
    pals: ["alex", "riley", "jordan"],
    games: [
      g("a", "s51", "Avoid Elimination Streak", "alex riley jordan", "won with 12 right in a row"),
      g("b", "s51", "Last Survivor Standing", "alex jordan riley", "won by 7 points"),
      g("c", "s51", "Weekly Start/Bench", "jordan alex riley", "won by 44 points"),
      g("d", "challenge", "Weekly Lineup", "riley alex jordan", undefined, ON(4)),
      g("e", "deck", "Crew Cup", "alex riley jordan", undefined, ON(4)),
      g("f", "deck", "Tip Meeting", "jordan riley alex", undefined, ON(4)),
      g("h", "deck", "Charter Bingo", "alex jordan riley", undefined, ON(4)),
    ],
  },
  six: { me: "alex", pals: [...five, "morgan"], games: FIVE.map((x, i) => (i === 4 ? x : { ...x, order: [...x.order.slice(0, 1 + (i % 4)), "morgan", ...x.order.slice(1 + (i % 4))] })) },
  eight: { me: "alex", pals: PALS.map((p) => p.id), games: many() },
  none: { me: "alex", pals: five, games: [g("x", "challenge", "Gauntlet", "riley casey alex sam jordan", undefined, ON(4)), g("y", "deck", "Crew Cup", "alex riley jordan casey sam", undefined, ON(4)), g("z", "nfl", "Sunday League", "riley sam casey alex jordan", undefined, ON(15))] },
  sports: { me: "alex", pals: five, games: [g("league", "nfl", "Sunday League", "casey alex riley jordan sam", "won by 31 points", { through: 17 }), ...weekly("nfl", "Weekly Pick’em", SEVENTEEN, five), ...FIVE] },
  weeks: { me: "alex", pals: five, games: weekly("nfl", "Weekly Pick’em", SEVENTEEN, five) },
  // The newest shared, and so the most.
  tie: { me: "alex", pals: five, games: swap("s51-cup", { order: ["riley=alex", "sam", "casey", "jordan"], how: undefined }).map((x) => (x.id === "s49-out" ? { ...x, order: "sam riley casey alex jordan".split(" ") } : x)) },
  level: { me: "alex", pals: ["alex", "riley", "sam"], games: [g("a", "s51", "Couch Cup", "riley alex sam", "won by 4 points"), g("b", "s50", "Couch Cup", "sam riley alex", "won by 2 points"), g("c", "s49", "Couch Cup", "alex riley sam", "won by 1 point")] },
  left: { me: "alex", pals: five, games: swap("s49-out", { order: "-Dana sam casey alex riley jordan".split(" ") }) },
  // Theo's in one game with them and not on the couch ("Just this game"): he won it.
  guest: { me: "alex", pals: five, games: swap("t4", { order: "+Theo alex jordan casey riley".split(" ") }) },
  bots: { me: "alex", pals: ["alex", "riley"], games: [g("a", "s51", "Couch Cup", "*Ada alex riley *Bix", "won by 4 points"), g("b", "s50", "Outlast", "alex *Bix riley *Ada", "won with 1 life left"), g("c", "t4", "Round Table", "*Bix riley alex *Ada", "won by 2 points"), g("d", "s49", "Couch Cup", "alex=*Ada riley *Bix")] },
  // The same couch as `five`, on Casey's phone: four episodes behind on Survivor 51, which everybody else has finished.
  behind: { me: "casey", pals: five, games: FIVE.map((x) => (x.id === "s51-cup" ? { ...x, order: "riley casey alex sam jordan".split(" "), how: undefined, over: ON(9) } : x.id === "s51-out" ? { ...x, order: "alex jordan casey riley sam".split(" "), how: undefined, over: ON(9) } : x)) },
  team: {
    me: "alex",
    pals: ["alex", "riley", "jordan", "sam"],
    games: [
      g("a", "s51", "Couch Teams", "alex riley jordan sam", "won by 6 points", { teams: true }),
      g("b", "s50", "Together", "alex=riley=jordan=sam", undefined, { coop: { result: "won", lives: 2, of: 3 } }),
      g("c", "t4", "Round Table", "sam alex riley jordan", "won by 3 points"),
      g("d", "s49", "Long Game", "alex=riley=jordan=sam", undefined, { rows: [] }),
    ],
  },
  one: { me: "alex", pals: ["alex", "riley", "jordan"], games: [g("a", "s51", "Couch Cup", "riley alex jordan", "won by 4 points")] },
  all: { me: "alex", pals: ["alex", "riley", "jordan"], games: FIVE.map((x) => ({ ...x, order: ["alex", ...x.order.filter((p) => p === "riley" || p === "jordan")] })) },
  // Long games, and two people with long names side by side.
  long: {
    me: "alex",
    pals: ["alex", "max", "chris", "sam", "casey"],
    games: FIVE.map((x, i) => ({
      ...x,
      name: ["Who Wins the Whole Championship", "Avoid Elimination Streak", "Maximilian’s Extraordinarily Long Survivor Game"][i] ?? x.name,
      order: x.order.map((p) => ({ riley: "max", jordan: "chris" })[p] ?? p),
    })),
  },
  empty: { me: "alex", pals: five, games: [] },
};

function tableOf(x: G): StandingRow[] {
  const at = { n: 0 };
  const rows = x.order.flatMap((slot, k) => {
    const names = slot.split("=");
    const place = at.n + 1;
    at.n += names.length;
    return names.map((raw): StandingRow => {
      const who = raw.replace(/^[*+-]/, "");
      const zero = x.id === "d" && x.name === "Long Game";
      return { userId: raw === who ? who : raw[0] === "+" ? `guest-${who}` : null, name: raw === who ? EVERY.find((p) => p.id === who)!.name : who, place, rank: String(place), total: zero ? 0 : 52 - k * 4, seat: `seat-${who}`, ...(raw[0] === "*" ? { bot: true as const } : raw[0] === "-" ? { left: true as const } : {}) };
    });
  });
  // Two teams of two, the first two the winners.
  return x.over?.teams ? rows.map((r, i) => ({ ...r, side: i < 2 ? "t1" : "t2", sidePoints: i < 2 ? 60 : 54, place: i < 2 ? 1 : 2 })) : rows;
}

export function world(key: string | undefined) {
  const k = (CASES as readonly string[]).includes(key ?? "") ? (key as CaseKey) : "five";
  const w = WORLDS[k];
  const headers = new Map(
    SEASONS.map((s) => {
      const m = /^(.*?)(?: (\d+))?$/.exec(s.name)!;
      return [s.id, { seasonId: s.id, seasonNumber: s.league ? null : Number(m[2]), seasonCalled: null, seasonName: s.league ? s.name : null, episodeCount: s.league ? 17 : 13, premiereDate: `${s.year}-01-01`, show: { name: s.league ? s.name : m[1], artUrl: s.art, backdropUrl: s.wide ?? null, terms: { episode: s.part?.[0] ?? "Episode" } }, ...(s.league ? { sportsLeague: s.league, sportsSlate: true } : {}) } as unknown as SeasonHeader] as const;
    })
  );
  const standings = w.games.map((x): GameStanding => {
    const s = seasonOf(x.season);
    return { leagueId: x.id, name: x.name, gameName: x.name, gameType: x.name, seasonId: s.id, showId: s.name.replace(/ \d+$/, ""), showName: s.name, label: s.name.replace(/^The /, ""), artUrl: s.art, year: s.year, through: 13, from: 1, ended: true, ownPace: false, before: null, ...(s.league ? { part: ["week", "weeks"] as [string, string] } : {}), ...x.over, rows: tableOf(x) };
  });
  const twice = wonAgain(standings.filter((x) => x.ended));
  const people = w.pals.map((id) => ({ userId: id, name: EVERY.find((p) => p.id === id)!.name }));
  const day = (x: GameStanding) => (x.span ? new Date(Date.UTC(2026, 8, 13 + 7 * x.through)).toISOString() : `${seasonOf(x.seasonId).ended}T21:00:00.000Z`);
  const won = wonOf(
    standings.flatMap((x, i) => wonInOf(x, headers.get(x.seasonId)!, { airAt: day(x), how: w.games[i].how ?? null, twice: twice.has(x.leagueId) }) ?? []),
    people
  );
  const again = standings.flatMap((x) => (x.ended && !x.span && seasonOf(x.seasonId).next ? [{ leagueId: x.leagueId, seasonId: "next", label: seasonOf(x.seasonId).next! }] : []));
  const face = (p: Pal) => ({ colour: p.colour, picture: null, face: `animal:${p.face}` });
  const mine = PALS.find((p) => p.id === w.me)!;
  return {
    key: k,
    me: { id: w.me, name: mine.name },
    seasons: [...new Set(w.games.map((x) => x.season))],
    hub: { couchId: "couch", won, again, rankings: null, games: [], accolades: [], feed: [], watching: [], you: {} } as unknown as CouchHub,
    home: { user: { ...mine, ...face(mine) }, couches: [{ id: "couch", name: "The couch", members: EVERY.map((p) => ({ userId: p.id, name: p.name, ...face(p) })), games: [], seasons: [] }], mates: [{ userId: "guest-Theo", name: "Theo", colour: "#8a7fd6", face: "animal:frog" }], shows: [], moves: [] } as unknown as Home,
  };
}
