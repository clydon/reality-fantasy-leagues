// What the TV guide on Home puts first (docs/design-round/home-below.md, "What's worth it"): only what a great many people know and are watching now. The user asked twice: 2026-12-26 ("there's
// too much junk in the tv guide. We should prioritize competition, reality tv, award shows, and trending shows") and 2026-12-28 ("still too... irrelevant... competitions, popular reality,
// award shows, very trending shows"). TVmaze's own popularity can't say who's well known: it gives Svengoolie 95 of 100 and Below Deck 99. TMDB's can (server/tv-fame.ts, read once a day),
// and of what it says it's how many people have ever rated a show that tells one everybody knows from one a few love: what's looked up swings from week to week, for a small show as much as a
// big one. The bars below were set on four real weeks and tried on four others (scripts/dev-test/tv-weeks.js: every evening, name by name). A thin night isn't filled up: everything else on
// is a tap away. Pure; tests/tv-picks.test.js, on real weeks.

/** What TMDB says of a show: how much it's looked up now, how many have rated it, what it is, and its place among this week's most watched (null: not among them). */
export interface Fame {
  popularity: number;
  votes: number;
  genres: number[];
  trend: number | null;
  /** The day its latest came out, as far as it knows ("2026-12-21"). */
  aired?: string | null;
}
export type PickKind = "competition" | "reality" | "award" | "holiday" | "trending";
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
  airAt?: string;
}

/** TMDB's own number for reality; and for what it calls kids' and soaps, a small child's cartoon or a daily serial, which are big and aren't anybody's night. */
const REALITY = 10764;
const NOBODYS_NIGHT = [10762, 10766];
/** A competition or reality that people know: this many have rated it, and it's looked up now. (Few who watch reality rate it: The Traitors has 77 and Below Deck 72, where a panel show on a small
 *  service has 21 and a cabin-repair show 7.) */
const KNOWN = { votes: 45, popularity: 8 };
/** Anything else that a great many know, and are looking up now: the few dramas and comedies everybody's heard of. */
const BIG = { votes: 300, popularity: 60 };
/** One that's just taken off: this high among the week's most watched, however few have rated it yet. */
export const TREND = 40;
/** A night of its own (an awards show, a New Year's countdown) is once a year, so hardly anybody rates one: TVmaze's word will do, or that it's looked up. */
const EVENT = { weight: 85, popularity: 5 };
/** With no word from TMDB on it yet, only the very best known by TVmaze's. */
const UNASKED = 98;
/** Its latest this long before tonight, and tonight's its first season: an old show going round again. */
const YEAR = 366 * 86_400_000;
/** Wrestling is listed as reality, and is a sport's to show. */
const RING = /\b(?:wwe|aew|tna|wrestling)\b/i;
const HONORS = /\b(?:awards?|honou?rs)\b/i;
/** A holiday's own night of TV (New Year's Eve and its countdowns), which is what people put on that night. */
const HOLIDAY = /\b(?:new year[\u2019']?s|christmas|thanksgiving|halloween|fourth of july|4th of july)\b/i;
const is = (x: Pickable, type: string) => (x.type ?? "").trim().toLowerCase() === type;
const over = (f: Fame, bar: { votes: number; popularity: number }) => f.votes >= bar.votes && f.popularity >= bar.popularity;
const oldShow = (x: Pickable, f: Fame) => x.season === 1 && !!f.aired && !!x.airAt && Date.parse(x.airAt) - Date.parse(f.aired) > YEAR;

/**
 * Whether a listing's worth a place in the row, and as what: an award show; a competition or reality people know; or what's trending, a drama everybody's heard of among it. Null: it's in the
 * day's list, under those. `fame`: null for a show TMDB hasn't got; undefined for one nobody's looked up yet (the job hasn't been), which goes by its listing alone.
 */
export function pickOf(x: Pickable, fame: Fame | null | undefined): TvPick | null {
  if (RING.test(x.name) || is(x, "news") || is(x, "sports") || is(x, "talk show")) return null;
  // (Among the ones that are known, a season that starts goes before one that's under way.)
  const rank = (fame?.popularity ?? (fame === undefined ? x.weight / 5 : 0)) + (x.numbers.includes(1) ? 10 : 0);
  const event = is(x, "award show") || (is(x, "variety") && HONORS.test(x.name)) ? "award" : is(x, "variety") && HOLIDAY.test(x.name) ? "holiday" : null;
  if (event) return x.weight >= EVENT.weight || (fame?.popularity ?? 0) >= EVENT.popularity ? { kind: event, rank: rank + x.weight / 100 } : null;
  // (TVmaze calls a horror host's film night reality. TMDB's word for what it is goes before that, where it has one.)
  const kind = x.competition ? "competition" : is(x, "reality") && (!fame?.genres.length || fame.genres.includes(REALITY)) ? "reality" : null;
  if (!fame) return kind && fame === undefined && x.weight >= UNASKED ? { kind, rank } : null;
  if (oldShow(x, fame)) return null;
  const trending = fame.trend != null && fame.trend <= TREND;
  if (kind && (trending || over(fame, KNOWN))) return { kind, rank };
  if (trending) return { kind: "trending", rank: 1000 - fame.trend! };
  return over(fame, BIG) && !fame.genres.some((g) => NOBODYS_NIGHT.includes(g)) ? { kind: "trending", rank: Math.min(fame.popularity, 900) } : null;
}

/** What's only there because everybody's watching it, at the most, in one night: the night's own shows are what the row's for. */
export const TRENDING_MOST = 2;
/** The order they stand in; how many of each have a place before any kind has more; and how many it may have in all. */
const ORDER: [PickKind, number, number][] = [["competition", 2, 6], ["reality", 1, 6], ["award", 1, 6], ["holiday", 1, 6], ["trending", 1, TRENDING_MOST]];
const byRank = (a: { pick?: TvPick | null }, b: { pick?: TvPick | null }) => (b.pick?.rank ?? 0) - (a.pick?.rank ?? 0);
/** A day's row: up to `n` of them, a place for every kind that's on before a second helping of any, best first within each. Two that are worth it are two: nothing's put in to make a row. */
export function picksIn<T extends { pick?: TvPick | null }>(all: T[], n: number): T[] {
  const by = ORDER.map(([kind, , most]) => all.filter((x) => x.pick?.kind === kind).sort(byRank).slice(0, most));
  const first = by.flatMap((xs, i) => xs.slice(0, ORDER[i][1]));
  const second = by.flatMap((xs, i) => xs.slice(ORDER[i][1]));
  const chosen = new Set([...first, ...second].slice(0, n));
  return by.flat().filter((x) => chosen.has(x));
}
