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
export type PickKind = "award" | "competition" | "reality" | "trending";
/** Why it's in the row, and how it stands among its own kind. */
export interface TvPick {
  kind: PickKind;
  rank: number;
}
export interface Pickable {
  name: string;
  type: string | null;
  competition: boolean;
  season: number | null;
  numbers: number[];
  weight: number;
}

/** TMDB's own number for reality. */
const REALITY = 10764;
/** Followed: looked up a fair amount now, or rated by a fair few over the years. */
const LOOKED_UP = 5;
const RATED = 20;
/** This far down the week's most watched is still trending. */
const TREND = 100;
/** One nobody lists as trending, that a great many look up and have rated all the same. */
const BIG = { popularity: 60, votes: 100 };
/** Wrestling is listed as reality, and is a sport's to show. */
const RING = /\b(?:wwe|aew|tna|wrestling)\b/i;
const HONORS = /\b(?:awards?|honou?rs)\b/i;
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
  const followed = !!fame && (fame.popularity >= LOOKED_UP || fame.votes >= RATED);
  if (x.competition && (starts || fame === undefined || (!!fame && (followed || fame.popularity >= 3)))) return { kind: "competition", rank };
  // (TVmaze calls a horror host's film night reality. TMDB's word for what it is goes before that, where it has one.)
  if (is(x, "reality") && (fame === undefined ? x.weight >= 98 : followed && (!fame!.genres.length || fame!.genres.includes(REALITY)))) return { kind: "reality", rank };
  if (fame?.trend != null && fame.trend <= TREND) return { kind: "trending", rank: 1000 - fame.trend };
  if (fame && fame.popularity >= BIG.popularity && fame.votes >= BIG.votes && !is(x, "talk show")) return { kind: "trending", rank: fame.popularity };
  // (Nobody's had the chance to look up one that starts tonight.)
  if (brandNew(x) && x.weight >= 97 && (is(x, "scripted") || is(x, "animation"))) return { kind: "trending", rank: x.weight / 10 };
  return null;
}

/** The order they stand in, and how many of each have a place before any kind has more. */
const ORDER: [PickKind, number][] = [["award", 1], ["competition", 2], ["reality", 2], ["trending", 1]];
const byRank = (a: { pick?: TvPick | null }, b: { pick?: TvPick | null }) => (b.pick?.rank ?? 0) - (a.pick?.rank ?? 0);
/** A day's row: up to `n` of them, a place for every kind that's on before a second helping of any, best first within each. */
export function picksIn<T extends { pick?: TvPick | null }>(all: T[], n: number): T[] {
  const by = ORDER.map(([kind]) => all.filter((x) => x.pick?.kind === kind).sort(byRank));
  const first = by.flatMap((xs, i) => xs.slice(0, ORDER[i][1]));
  const second = by.flatMap((xs, i) => xs.slice(ORDER[i][1]));
  const chosen = new Set([...first, ...second].slice(0, n));
  return by.flat().filter((x) => chosen.has(x));
}
