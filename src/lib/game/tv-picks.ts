// What the TV guide on Home puts first (docs/design-round/home-below.md, "What's worth it"; the user, 2026-12-26: "there's too much junk in the tv guide. We should prioritize competition, reality
// tv, award shows, and trending shows"). TVmaze's own popularity can't say: it gives Svengoolie 95 of 100 and Below Deck 99. TMDB's can (server/tv-fame.ts, read once a day): how many people look
// a show up, how many have ever rated it, and what everybody's watching this week. Everything else on is still there, under what's worth it. Pure; tests/tv-picks.test.js, on a real week.

/** What TMDB says of a show: how much it's looked up now, how many have rated it, what it is, and its place among this week's most watched (null: not among them). */
export interface Fame {
  popularity: number;
  votes: number;
  genres: number[];
  trend: number | null;
}
export type PickKind = "competition" | "reality" | "award" | "holiday" | "trending";
/** Why it's in the row, and how it stands among its own kind. `thin`: only on a day with little else worth it. */
export interface TvPick {
  kind: PickKind;
  rank: number;
  thin?: true;
}
export interface Pickable {
  name: string;
  type: string | null;
  competition: boolean;
  season: number | null;
  numbers: number[];
  weight: number;
}

/** TMDB's own numbers for reality, and for a documentary (border patrols and gold prospectors are both). */
const REALITY = 10764;
const FACTUAL = 99;
/** Followed: looked up a fair amount now, or rated by a fair few over the years. */
const LOOKED_UP = 5;
const RATED = 20;
/** Reality a few people look up: a new spin-off, a smaller home show. Worth it only where a day has little else. */
const SOME = 2;
/** This far down the week's most watched is still trending. */
const TREND = 100;
/** One nobody lists as trending, that a great many look up and have rated all the same. */
const BIG = { popularity: 60, votes: 100 };
/** Wrestling is listed as reality, and is a sport's to show. */
const RING = /\b(?:wwe|aew|tna|wrestling)\b/i;
const HONORS = /\b(?:awards?|honou?rs)\b/i;
/** A holiday's own night of TV (New Year's Eve and its countdowns), which is what people put on that night. */
const HOLIDAY = /\b(?:new year[\u2019']?s|christmas|thanksgiving|halloween|fourth of july|4th of july)\b/i;
const is = (x: Pickable, type: string) => (x.type ?? "").trim().toLowerCase() === type;
/** Its first episode ever. */
const brandNew = (x: Pickable) => x.season === 1 && x.numbers.includes(1);

/**
 * Whether a listing's worth a place in the row, and as what: an award show; a competition; reality people follow; or whatever's trending, a brand-new series among it. Null: it's in the day's list,
 * under those. `fame`: null for a show TMDB hasn't got; undefined for one nobody's looked up yet (the job hasn't been), which goes by its listing alone.
 */
export function pickOf(x: Pickable, fame: Fame | null | undefined): TvPick | null {
  if (RING.test(x.name) || is(x, "news") || is(x, "sports")) return null;
  const starts = x.numbers.includes(1);
  const rank = (fame?.popularity ?? (fame === undefined ? x.weight / 5 : 0)) + (starts ? 10 : 0);
  if (is(x, "award show") || (is(x, "variety") && HONORS.test(x.name))) return { kind: "award", rank };
  if (is(x, "variety") && HOLIDAY.test(x.name)) return { kind: "holiday", rank };
  const followed = !!fame && (fame.popularity >= LOOKED_UP || fame.votes >= RATED);
  if (x.competition && (starts || fame === undefined || (!!fame && (followed || fame.popularity >= 3)))) return { kind: "competition", rank };
  // (TVmaze calls a horror host's film night reality. TMDB's word for what it is goes before that, where it has one.)
  if (is(x, "reality") && (fame === undefined ? x.weight >= 98 : followed && (!fame!.genres.length || fame!.genres.includes(REALITY)))) return { kind: "reality", rank };
  if (fame?.trend != null && fame.trend <= TREND) return { kind: "trending", rank: 1000 - fame.trend };
  if (fame && fame.popularity >= BIG.popularity && fame.votes >= BIG.votes && !is(x, "talk show")) return { kind: "trending", rank: fame.popularity };
  if (is(x, "reality") && fame && fame.popularity >= SOME && !fame.genres.includes(FACTUAL) && (!fame.genres.length || fame.genres.includes(REALITY))) return { kind: "reality", rank: x.weight / 100, thin: true };
  // (Nobody's had the chance to look up one that starts tonight.)
  if (brandNew(x) && x.weight >= 97 && (is(x, "scripted") || is(x, "animation"))) return { kind: "trending", rank: x.weight / 10 };
  return null;
}

/** The order they stand in, and how many of each have a place before any kind has more. */
const ORDER: [PickKind, number][] = [["competition", 2], ["reality", 1], ["award", 1], ["holiday", 1], ["trending", 1]];
/** A day with fewer than this is filled up to it with what's `thin`. */
const LEAST = 3;
const byRank = (a: { pick?: TvPick | null }, b: { pick?: TvPick | null }) => (b.pick?.rank ?? 0) - (a.pick?.rank ?? 0);
/** A day's row: up to `n` of them, a place for every kind that's on before a second helping of any, best first within each. */
export function picksIn<T extends { pick?: TvPick | null }>(all: T[], n: number): T[] {
  const sure = all.filter((x) => x.pick && !x.pick.thin);
  const few = [...sure, ...all.filter((x) => x.pick?.thin).sort(byRank).slice(0, Math.max(0, LEAST - sure.length))];
  const by = ORDER.map(([kind]) => few.filter((x) => x.pick!.kind === kind).sort(byRank));
  const first = by.flatMap((xs, i) => xs.slice(0, ORDER[i][1]));
  const second = by.flatMap((xs, i) => xs.slice(ORDER[i][1]));
  const chosen = new Set([...first, ...second].slice(0, n));
  return by.flat().filter((x) => chosen.has(x));
}
